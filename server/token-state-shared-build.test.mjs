import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  createSnapshotSharedBuild,
  sharedBuildView,
} from "./db/proof-index-reader.mjs";

const source = await readFile(
  new URL("./db/proof-index-reader.mjs", import.meta.url),
  "utf8",
);
const defer = () => {
  let resolve, reject;
  const promise = new Promise((a, b) => { resolve = a; reject = b; });
  return { promise, reject, resolve };
};
const settle = () => new Promise((resolve) => setImmediate(resolve));

// A stand-in database: every write moves the snapshot, and each build reads
// the value as it was when that build began.
function harness() {
  const shared = createSnapshotSharedBuild();
  const state = { builds: [], snapshot: "10:10:", value: "a" };
  const read = (key = "work") =>
    shared({
      key,
      readSnapshot: async () => state.snapshot,
      build: () => {
        const gate = defer();
        const value = state.value;
        state.builds.push({ key, finish: () => gate.resolve({ value }), gate });
        return gate.promise;
      },
    });
  const write = (value) => { state.value = value; state.snapshot = `${value}:`; };
  return { read, state, write };
}

test("overlapping identical reads run once when nothing was written", async () => {
  const { read, state } = harness();
  const reads = [read(), read()];
  await settle();
  reads.push(read());
  await settle();
  assert.equal(state.builds.length, 1);
  state.builds[0].finish();
  const results = await Promise.all(reads);
  assert.ok(results.every((result) => result.value === "a"));
});

test("a read that arrives after a write never receives the older build", async () => {
  const { read, state, write } = harness();
  const before = read();
  await settle();
  write("b");
  const after = read();
  await settle();
  const alsoAfter = read();
  await settle();
  assert.equal(state.builds.length, 2);
  state.builds[1].finish();
  assert.equal((await after).value, "b");
  assert.equal((await alsoAfter).value, "b");
  state.builds[0].finish();
  assert.equal((await before).value, "a");
});

test("an older build settling does not drop the newer shared build", async () => {
  const { read, state, write } = harness();
  const before = read();
  await settle();
  write("b");
  const after = read();
  await settle();
  state.builds[0].finish();
  await before;
  const joined = read();
  await settle();
  assert.equal(state.builds.length, 2);
  state.builds[1].finish();
  assert.equal((await joined).value, "b");
  await after;
});

test("different scopes never share, and settled builds are not kept", async () => {
  const { read, state } = harness();
  const reads = [read("work"), read("all")];
  await settle();
  assert.deepEqual(state.builds.map((build) => build.key).sort(), ["all", "work"]);
  state.builds.forEach((build) => build.finish());
  await Promise.all(reads);
  const later = read("work");
  await settle();
  assert.equal(state.builds.length, 3);
  state.builds[2].finish();
  await later;
});

test("a failed build fails its joined reads and the next read starts again", async () => {
  const { read, state } = harness();
  const reads = [read(), read()];
  await settle();
  state.builds[0].gate.reject(new Error("read failed"));
  const results = await Promise.allSettled(reads);
  assert.ok(results.every((result) => result.reason?.message === "read failed"));
  const retry = read();
  await settle();
  assert.equal(state.builds.length, 2);
  state.builds[1].finish();
  assert.equal((await retry).value, "a");
});

test("an unreadable snapshot means every read builds for itself", async () => {
  for (const readSnapshot of [
    async () => "",
    async () => { throw new Error("no connection"); },
    () => { throw new Error("no connection"); },
  ]) {
    const shared = createSnapshotSharedBuild();
    let builds = 0;
    const read = () => shared({ key: "k", readSnapshot, build: async () => ++builds });
    await Promise.all([read(), read()]);
    assert.equal(builds, 2);
  }
});

test("each caller owns the top level and lists of a shared result", () => {
  const payload = { holders: [{ balance: "1" }], indexedThroughBlock: 7 };
  const one = sharedBuildView(payload);
  const two = sharedBuildView(payload);
  one.holders.pop();
  one.indexedThroughBlock = 8;
  assert.deepEqual(two, payload);
  assert.equal(two.holders.length, 1);
  assert.equal(sharedBuildView(null), null);
});

test("only ordinary token-state reads share, bound to the database snapshot", () => {
  const body = source.slice(
    source.indexOf("export async function proofIndexTokenPayload("),
  ).split("\n}\n")[0];
  assert.match(
    body,
    /pool !== proofIndexReadPool \|\| walletRequestReadiness\.getStore\(\)\?\.active\s*\? buildCurrentTablePayload\(\)/u,
  );
  assert.match(body, /SELECT pg_current_snapshot\(\)::text AS snapshot/u);
  assert.match(body, /key: JSON\.stringify\(\[network, eligibility\.scope\]\)/u);
  assert.equal(source.match(/currentTokenTableSharedBuild\(/gu).length, 1);
});
