import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import {
  SUMMARY_SERVE_WHILE_REFRESHING_CEILING_MS,
  builtSummaryServeCheckpoint,
  canServeWhileRefreshing,
  gateServeCheckpoint,
  summaryServeWhileRefreshingMaxAgeMs,
} from "./summary-serve-while-refreshing.mjs";

const source = readFileSync(new URL("./proof-api.mjs", import.meta.url), "utf8");
const HASH_A = "a".repeat(64);
const HASH_B = "b".repeat(64);

function gate(overrides = {}, snapshot = {}) {
  return {
    ok: true, atTip: true, summarySnapshotOk: true,
    storedHash: HASH_A, canonicalHash: HASH_A, indexedThroughBlock: 100, tipHeight: 100,
    summarySnapshot: { blockHash: HASH_A, indexedThroughBlock: 100, snapshotId: "snap-1", ...snapshot },
    ...overrides,
  };
}

function payload(overrides = {}) {
  return {
    value: 1,
    provenance: {
      served: "exact-tip", ready: true, coherent: true, requested: "stable",
      indexedThroughBlock: 100, indexedThroughBlockHash: HASH_A, tipHeight: 100, tipHash: HASH_A,
      ...overrides,
    },
  };
}

test("the age setting defaults on, is capped, and any unreadable value disables it", () => {
  assert.equal(summaryServeWhileRefreshingMaxAgeMs(undefined), 60_000);
  assert.equal(summaryServeWhileRefreshingMaxAgeMs(""), 60_000);
  assert.equal(summaryServeWhileRefreshingMaxAgeMs("30000"), 30_000);
  assert.equal(summaryServeWhileRefreshingMaxAgeMs("600000"), SUMMARY_SERVE_WHILE_REFRESHING_CEILING_MS);
  for (const raw of ["0", "-1", "1.5", "abc", "Infinity", "NaN"]) {
    assert.equal(summaryServeWhileRefreshingMaxAgeMs(raw), 0, raw);
  }
});

test("a gate yields a checkpoint only at the exact tip with a covering snapshot on that block", () => {
  assert.deepEqual(gateServeCheckpoint(gate()), { blockHash: HASH_A, blockHeight: 100, gateSnapshotId: "snap-1" });
  const refused = [
    null, {}, gate({ ok: false }), gate({ atTip: false }), gate({ atTip: "true" }),
    gate({ summarySnapshotOk: false }), gate({ storedHash: "" }), gate({ storedHash: "xyz" }),
    gate({ canonicalHash: HASH_B }), gate({ tipHeight: 101 }), gate({ indexedThroughBlock: 0 }),
    gate({ indexedThroughBlock: "100" }), gate({ summarySnapshot: null }),
    gate({}, { blockHash: HASH_B }), gate({}, { indexedThroughBlock: 99 }),
    gate({}, { snapshotId: "" }), gate({}, { snapshotId: 7 }),
  ];
  for (const value of refused) assert.equal(gateServeCheckpoint(value), null, JSON.stringify(value));
});

test("only an exact-tip, coherent, stable response built under a matching gate is recorded", () => {
  assert.deepEqual(builtSummaryServeCheckpoint(payload(), gate()),
    { blockHash: HASH_A, blockHeight: 100, gateSnapshotId: "snap-1" });
  const refused = [
    [payload({ served: "last-good" }), gate()], [payload({ ready: false }), gate()],
    [payload({ coherent: false }), gate()], [payload({ requested: "fresh" }), gate()],
    [payload({ indexedThroughBlockHash: HASH_B, tipHash: HASH_B }), gate()],
    [payload({ indexedThroughBlock: 101, tipHeight: 101 }), gate()],
    [payload({ tipHash: HASH_B }), gate()], [payload({ tipHeight: 101 }), gate()],
    [payload(), gate({ atTip: false })], [payload(), null], [{ value: 1 }, gate()], [null, gate()],
  ];
  for (const [built, at] of refused) assert.equal(builtSummaryServeCheckpoint(built, at), null);
});

test("serving again needs the age bound, the same block and the same summary snapshot", () => {
  const checkpoint = builtSummaryServeCheckpoint(payload(), gate());
  const base = { builtAtMs: 1_000, checkpoint, gate: gate(), maxAgeMs: 60_000, nowMs: 31_000 };
  assert.equal(canServeWhileRefreshing(base), true);
  assert.equal(canServeWhileRefreshing({ ...base, nowMs: 60_999 }), true);
  const refused = [
    { nowMs: 61_000 }, { nowMs: 999 }, { maxAgeMs: 0 }, { maxAgeMs: Number.NaN },
    { builtAtMs: undefined }, { checkpoint: null }, { gate: null },
    { gate: gate({ atTip: false }) }, { gate: gate({ summarySnapshotOk: false }) },
    { gate: gate({ storedHash: HASH_B, canonicalHash: HASH_B }, { blockHash: HASH_B }) },
    { gate: gate({ indexedThroughBlock: 101, tipHeight: 101 }, { indexedThroughBlock: 101 }) },
    { gate: gate({}, { snapshotId: "snap-2" }) },
  ];
  for (const change of refused) {
    assert.equal(canServeWhileRefreshing({ ...base, ...change }), false, JSON.stringify(change));
  }
});

// The response cache exactly as proof-api.mjs defines it, with a controlled clock.
function extract(start, end) {
  const a = source.indexOf(start), b = source.indexOf(end, a);
  assert.ok(a > 0 && b > a, start);
  return source.slice(a, b);
}

function runtime(maxAgeMs = 60_000) {
  const clock = { now: 0 };
  const errors = [];
  const context = vm.createContext({
    RESPONSE_CACHE: new Map(), Date: { now: () => clock.now }, JSON, Boolean, Promise,
    READ_CACHE_CONTROL: "read", RESPONSE_CACHE_TTL_MS: 15_000, RESPONSE_CACHE_STALE_MS: 600_000,
    SUMMARY_SERVE_WHILE_REFRESHING_MAX_AGE_MS: maxAgeMs,
    builtSummaryServeCheckpoint, canServeWhileRefreshing,
    shouldPersistJsonCache: () => false,
    hydratePersistedJsonCache: async () => { throw new Error("not persisted"); },
    writePersistedJsonCache: async () => { throw new Error("not persisted"); },
    invalidateDerivedCachesForBaseCache: () => {},
    errorSummary: (error) => String(error?.message ?? error),
    console: { error: (line) => errors.push(String(line)) },
    writeJsonBody: (response, status, body, cacheControl, cacheStatus) => {
      Object.assign(response, { status, body, cacheControl, cacheStatus });
    },
  });
  vm.runInContext(
    extract("function cacheJsonBody(", "\nasync function hydratePersistedJsonCache(") +
    extract("async function cachedJsonResponse(", "\nfunction refreshedJsonResponse(") +
    "\nthis.read = cachedJsonResponse;", context);
  const read = async (producer, at = gate(), staleMs = 0) => {
    const response = {};
    await context.read(response, "work-summary:livenet:compact", producer, "read", 15_000, staleMs, at);
    return response;
  };
  return { clock, errors, read, cache: context.RESPONSE_CACHE };
}

const settle = () => new Promise((resolve) => setImmediate(resolve));

test("an expired response on the same tip is answered at once while one refresh runs", async () => {
  const api = runtime();
  let builds = 0, finish;
  const first = await api.read(async () => { builds += 1; return payload({}); });
  assert.equal(first.cacheStatus, "MISS");
  api.clock.now = 14_999;
  assert.equal((await api.read(async () => assert.fail("fresh entry must not rebuild"))).cacheStatus, "HIT");

  api.clock.now = 20_000;
  const slow = () => { builds += 1; return new Promise((resolve) => { finish = resolve; }); };
  const again = await Promise.all([api.read(slow), api.read(slow), api.read(slow)]);
  assert.deepEqual(again.map((r) => r.cacheStatus), ["STALE", "STALE", "STALE"]);
  assert.ok(again.every((r) => r.body === first.body && r.status === 200 && r.cacheControl === "read"));
  assert.equal(builds, 2, "three readers share one refresh");

  const next = { ...payload(), value: 2 };
  finish(next);
  await settle();
  const refreshed = await api.read(async () => assert.fail("refreshed entry must not rebuild"));
  assert.equal(refreshed.cacheStatus, "HIT");
  assert.equal(refreshed.body, JSON.stringify(next));
  api.clock.now = 36_000;
  assert.equal((await api.read(slow)).cacheStatus, "STALE", "the refreshed response is eligible in turn");
});

test("past the age bound a reader waits for the build, as before", async () => {
  const api = runtime();
  await api.read(async () => payload());
  api.clock.now = 60_000;
  const response = await api.read(async () => ({ ...payload(), value: 3 }));
  assert.equal(response.cacheStatus, "MISS");
  assert.equal(JSON.parse(response.body).value, 3);
});

test("a new block, a new summary snapshot, or a gate off the tip all wait for the build", async () => {
  const moved = [
    gate({ storedHash: HASH_B, canonicalHash: HASH_B, indexedThroughBlock: 101, tipHeight: 101 },
      { blockHash: HASH_B, indexedThroughBlock: 101 }),
    gate({}, { snapshotId: "snap-2" }),
    gate({ atTip: false }),
    gate({ summarySnapshotOk: false }),
    null,
  ];
  for (const at of moved) {
    const api = runtime();
    await api.read(async () => payload());
    api.clock.now = 20_000;
    const response = await api.read(async () => ({ rebuilt: true }), at);
    assert.equal(response.cacheStatus, "MISS", JSON.stringify(at));
    assert.deepEqual(JSON.parse(response.body), { rebuilt: true });
  }
});

test("a last-good response, or one built off the gate's block, is never answered again", async () => {
  for (const built of [payload({ served: "last-good", ready: false }),
    payload({ indexedThroughBlockHash: HASH_B, tipHash: HASH_B })]) {
    const api = runtime();
    await api.read(async () => built);
    api.clock.now = 20_000;
    assert.equal((await api.read(async () => payload())).cacheStatus, "MISS");
  }
});

test("a failed refresh keeps the settled response until its bound, then the failure is returned", async () => {
  const api = runtime();
  const first = await api.read(async () => payload());
  api.clock.now = 20_000;
  const failure = new Error("canonical checkpoint changed");
  let attempts = 0;
  const failing = async () => { attempts += 1; throw failure; };
  assert.equal((await api.read(failing)).cacheStatus, "STALE");
  await settle();
  assert.equal(api.errors.length, 1);
  assert.match(api.errors[0], /canonical checkpoint changed/u);
  const retried = await api.read(failing);
  assert.equal(retried.cacheStatus, "STALE");
  assert.equal(retried.body, first.body);
  await settle();
  assert.equal(attempts, 2, "each later reader may start one new refresh");
  api.clock.now = 61_000;
  await assert.rejects(api.read(failing), (error) => error === failure);
});

test("a reader that joins a refresh after the bound receives its result or its failure", async () => {
  for (const fails of [false, true]) {
    const api = runtime();
    await api.read(async () => payload());
    api.clock.now = 20_000;
    let finish, refuse;
    const failure = new Error("refresh failed");
    assert.equal((await api.read(() => new Promise((resolve, reject) => { finish = resolve; refuse = reject; }))).cacheStatus, "STALE");
    api.clock.now = 61_000;
    const joined = api.read(async () => assert.fail("the running refresh is shared"));
    await settle();
    if (fails) {
      refuse(failure);
      await assert.rejects(joined, (error) => error === failure);
    } else {
      finish({ ...payload(), value: 9 });
      const response = await joined;
      assert.equal(response.cacheStatus, "MISS-COALESCED");
      assert.equal(JSON.parse(response.body).value, 9);
    }
  }
});

test("readers arriving during a rebuild wait for it and never receive the previous answer", async () => {
  // With the gate, without it (full reads), and with the setting off.
  for (const [maxAge, at] of [[60_000, gate()], [60_000, null], [0, gate()]]) {
    const api = runtime(maxAge);
    const first = await api.read(async () => payload(), at);
    api.clock.now = 600_000;
    let finish;
    const next = { ...payload({ indexedThroughBlock: 101, tipHeight: 101 }), value: 2 };
    const building = api.read(() => new Promise((resolve) => { finish = resolve; }), at);
    await settle();
    api.clock.now = 601_000;
    const joined = [api.read(async () => assert.fail("one build is shared"), at),
      api.read(async () => assert.fail("one build is shared"), at)];
    await settle();
    finish(next);
    const replies = await Promise.all([building, ...joined]);
    assert.deepEqual(replies.map((r) => r.cacheStatus), ["MISS", "MISS-COALESCED", "MISS-COALESCED"]);
    assert.ok(replies.every((r) => r.body === JSON.stringify(next) && r.body !== first.body));
  }
});

test("readers arriving during a rebuild that fails receive the failure, not the previous answer", async () => {
  const api = runtime();
  await api.read(async () => payload());
  api.clock.now = 600_000;
  const failure = Object.assign(new Error("summary unavailable"), { statusCode: 503 });
  let refuse;
  const building = api.read(() => new Promise((_resolve, reject) => { refuse = reject; }));
  await settle();
  const joined = api.read(async () => assert.fail("one build is shared"));
  await settle();
  refuse(failure);
  const results = await Promise.allSettled([building, joined]);
  assert.ok(results.every((r) => r.status === "rejected" && r.reason === failure));
  assert.equal(api.cache.size, 0);
  assert.equal((await api.read(async () => payload())).cacheStatus, "MISS");
});

test("a caller with a general stale window still answers from its retained body during a rebuild", async () => {
  const api = runtime();
  const first = await api.read(async () => payload(), null, 30_000);
  api.clock.now = 600_000;
  let finish;
  const building = api.read(() => new Promise((resolve) => { finish = resolve; }), null, 30_000);
  await settle();
  const during = await api.read(async () => assert.fail("one build is shared"), null, 30_000);
  assert.equal(during.body, first.body);
  finish({ ...payload(), value: 5 });
  assert.equal((await building).cacheStatus, "MISS");
});

test("setting the age to zero, or passing no gate, leaves the previous behaviour", async () => {
  for (const [maxAge, at] of [[0, gate()], [60_000, null]]) {
    const api = runtime(maxAge);
    await api.read(async () => payload(), at);
    assert.equal(api.cache.get("json:work-summary:livenet:compact").serveCheckpoint, undefined);
    api.clock.now = 20_000;
    assert.equal((await api.read(async () => payload(), at)).cacheStatus, "MISS");
  }
});

test("both summary routes pass the request gate for compact reads only, with no general stale window", () => {
  for (const [key, producer] of [["work-summary", "workSummaryResponsePayload"],
    ["marketplace-summary", "marketplaceSummaryResponsePayload"]]) {
    const call = "`" + key + ':${network}:${compactRead ? "compact" : "full"}`,\n          ' + producer +
      ",\n          READ_CACHE_CONTROL,\n          RESPONSE_CACHE_TTL_MS,\n          0,\n          compactRead ? canonicalReadGate : null,\n        );";
    assert.equal(source.split(call).length, 2, key);
  }
  assert.equal(source.split("canonicalReadGate : null").length, 3, "no other route opts in");
});
