import assert from "node:assert/strict";
import { test } from "node:test";
import { verifySummaryServeWhileRefreshing } from "./check-summary-serve-while-refreshing-live.mjs";

const HASH_A = "a".repeat(64), HASH_B = "b".repeat(64);
const health = (blockHash = HASH_A, height = 100, snapshotId = "snap-1") => ({
  ready: true, tipHeight: height, checks: { node: { bestBlockHash: blockHash }, index: { summarySnapshot: {
    ok: true, blockHash, snapshotId,
    coverageByKey: Object.fromEntries(Array.from({ length: 8 }, (_, index) => ["k" + index, height])),
  } } },
});
const reply = (cache, overrides = {}, elapsedMs = 400) => ({ cache, elapsedMs, body: JSON.stringify({ provenance: {
  contract: "proof-of-work-canonical-summary-v1", served: "exact-tip", ready: true, coherent: true,
  requested: "stable", indexedThroughBlock: 100, indexedThroughBlockHash: HASH_A, ...overrides } }) });

function run(replies, healths = [health(), health()]) {
  const slept = [], reads = [];
  return { slept, reads, result: verifySummaryServeWhileRefreshing({
    read: async (host, route) => { reads.push(`${host}:${route}`); return replies.shift(); },
    health: async () => healths.shift(),
    sleep: async (ms) => { slept.push(ms); },
  }) };
}

test("both routes answered again on the same tip pass, after one expiry wait", async () => {
  const fixture = run([reply("MISS"), reply("HIT"), reply("STALE"), reply("HIT")]);
  const result = await fixture.result;
  assert.deepEqual(fixture.reads, ["work:work-summary", "amo:marketplace-summary", "work:work-summary", "amo:marketplace-summary"]);
  assert.deepEqual(fixture.slept, [16_000]);
  assert.deepEqual(result.routes.map((row) => row.cache), ["STALE", "HIT"]);
  assert.equal(result.checkpoint.blockHash, HASH_A);
});

test("a rebuild wait, a slow reply, a last-good reply or another block each fail", async () => {
  const bad = [
    reply("MISS"), reply("MISS-COALESCED"), reply(""), reply("STALE", {}, 2_500),
    reply("STALE", { served: "last-good" }), reply("STALE", { ready: false }),
    reply("STALE", { indexedThroughBlockHash: HASH_B }), reply("STALE", { indexedThroughBlock: 99 }),
    reply("STALE", { requested: "fresh" }),
  ];
  for (const second of bad) {
    await assert.rejects(run([reply("MISS"), reply("MISS"), second, reply("STALE")]).result, assert.AssertionError);
  }
  await assert.rejects(run([reply("MISS", { indexedThroughBlockHash: HASH_B }), reply("MISS"), reply("STALE"), reply("STALE")]).result,
    /primed on another block/u);
});

test("a block arriving mid-check restarts the attempt, and three such attempts fail", async () => {
  const moved = run(
    [reply("MISS"), reply("MISS"), reply("MISS"), reply("MISS"), reply("MISS"), reply("MISS"), reply("STALE"), reply("STALE")],
    [health(), health(HASH_B, 101), health(), health()]);
  assert.equal((await moved.result).routes.length, 2);
  assert.equal(moved.slept.length, 2);
  const never = run(Array.from({ length: 12 }, () => reply("MISS")),
    [health(), health(HASH_B, 101), health(), health(HASH_B, 101), health(), health(HASH_B, 101)]);
  await assert.rejects(never.result, /No stable canonical checkpoint/u);
});
