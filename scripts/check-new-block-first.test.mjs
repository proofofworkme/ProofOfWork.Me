import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import {
  MAX_CONSECUTIVE_PENDING_INTERRUPTS, createWorkerRuntime, runBestEffortPendingBackfill,
  watchWorkerCoreTipAdvance, workerCoreTipAdvanceFromError,
} from "./run-proof-indexer-worker.mjs";

const HASH = "a".repeat(64), NEXT = "b".repeat(64);
const checkpoint = { checkpointHeight: 100, checkpointHash: HASH };
const advance = Object.assign(new Error("tip advanced"), {
  code: "POW_INDEX_WORKER_CORE_TIP_ADVANCED",
  coreTipAdvance: { before: { height: 100, blockHash: HASH }, after: { height: 101, blockHash: NEXT }, phase: "pending-scan", retainedPriorTip: true },
});
const childOptions = { forceKillGraceMs: 100, scriptName: "check-worker-containment.mjs", timeoutMs: 10_000, checkpoint };
const soon = ms => new Promise(resolve => setTimeout(resolve, ms));

test("fixture error is the worker's real tip-advance error", () => assert.ok(workerCoreTipAdvanceFromError(advance)));

test("the watcher ignores the same tip, a reorg and failed polls, then reports an extension", async () => {
  const tips = [{ height: 100, blockHash: HASH }, new Error("rpc"), { height: 101, blockHash: NEXT }, { height: 102, blockHash: NEXT }];
  let polls = 0;
  const result = await watchWorkerCoreTipAdvance(checkpoint, new AbortController().signal, {
    pollMs: 1,
    readTip: async () => { const tip = tips[polls++]; if (tip instanceof Error) throw tip; return tip; },
    // The third poll stands for a reorg: the guarded check returns without a tip-advance error.
    assertNotAdvanced: async (before, after) => {
      assert.deepEqual({ ...before }, { height: 100, blockHash: HASH });
      if (after.height === 102) throw advance;
    },
  });
  assert.equal(result, advance);
  assert.equal(polls, 4);
});

test("the watcher stops at once when the scan ends", async () => {
  const controller = new AbortController();
  const watching = watchWorkerCoreTipAdvance(checkpoint, controller.signal, { pollMs: 60_000, readTip: () => assert.fail("polled") });
  controller.abort();
  assert.equal(await watching, null);
});

for (const fixture of ["plain-wait", "ignore-term"]) {
  test(`a new block stops a pending child (${fixture}) and defers through the tip-advance path`, async () => {
    const runtime = createWorkerRuntime("livenet");
    const started = Date.now();
    await assert.rejects(runBestEffortPendingBackfill({}, runtime, { ...childOptions, args: [`--fixture=${fixture}`],
      watchTipAdvance: async () => { await soon(700); return advance; } }), error => error === advance);
    assert.ok(Date.now() - started < 5_000);
    assert.equal(runtime.activeChild, null);
    assert.equal(runtime.stopping, false);
  });
}

test("a scan that still exits cleanly after the stop request counts as finished", async () => {
  const result = await runBestEffortPendingBackfill({}, createWorkerRuntime("livenet"), { ...childOptions,
    args: ["--fixture=wait-for-stop"], watchTipAdvance: async () => { await soon(700); return advance; } });
  assert.equal(result.ok, true);
});

test("a child that fails by itself stays an ordinary best-effort failure", async () => {
  const result = await runBestEffortPendingBackfill({}, createWorkerRuntime("livenet"), { ...childOptions,
    args: ["--fixture=transient-exit"], watchTipAdvance: (at, signal) => new Promise(resolve => signal.addEventListener("abort", () => resolve(null))) });
  assert.deepEqual([result.ok, result.timedOut], [false, false]);
});

test("close blocks cannot stop the pending scan more than the limit in a row", async () => {
  const runtime = createWorkerRuntime("livenet");
  let watches = 0;
  const run = (fixture, watchTipAdvance) => runBestEffortPendingBackfill({}, runtime, { ...childOptions, args: [`--fixture=${fixture}`],
    timeoutMs: 1_500, watchTipAdvance: (...args) => { watches += 1; return watchTipAdvance(...args); } });
  for (let index = 1; index <= MAX_CONSECUTIVE_PENDING_INTERRUPTS; index += 1) {
    await assert.rejects(run("plain-wait", async () => advance), error => error === advance);
    assert.deepEqual([watches, runtime.pendingInterrupts], [index, index]);
  }
  const protectedScan = await run("plain-wait", async () => advance);
  assert.deepEqual([protectedScan.timedOut, watches, runtime.pendingInterrupts], [true, MAX_CONSECUTIVE_PENDING_INTERRUPTS, 0]);
  await assert.rejects(run("plain-wait", async () => advance), error => error === advance);
});

test("without a checkpoint nothing is watched", async () => {
  const result = await runBestEffortPendingBackfill({}, createWorkerRuntime("livenet"), { ...childOptions, checkpoint: null,
    args: ["--fixture=transient-exit"], watchTipAdvance: () => assert.fail("watched") });
  assert.equal(result.ok, false);
});

const source = readFileSync(new URL("./backfill-proof-indexer.mjs", import.meta.url), "utf8");
function load(names, dependencies) {
  const scope = vm.createContext({ AbortController, clearTimeout, setTimeout, ...dependencies });
  for (const name of names) {
    const match = source.match(new RegExp("^(?:async )?function " + name + "\\([\\s\\S]*?^\\}", "mu"));
    assert.ok(match, name);
    vm.runInContext(match[0], scope);
  }
  return scope;
}

test("the build watch fires only when the exact indexed block has a successor", async () => {
  const run = async (count, hash) => {
    const { watchForNextBlock } = load(["watchForNextBlock"], { bitcoinRpc: () => assert.fail() });
    const watch = watchForNextBlock({ blockHash: HASH, height: 100 }, { pollMs: 1,
      rpc: async method => { if (count instanceof Error) throw count; return method === "getblockcount" ? count : hash; } });
    await soon(40);
    watch.stop();
    return watch.signal.aborted;
  };
  assert.equal(await run(101, HASH), true);
  assert.equal(await run(100, HASH), false, "same tip");
  assert.equal(await run(101, NEXT), false, "reorg");
  assert.equal(await run(new Error("rpc"), HASH), false, "failed poll");
});

test("an abandoned build defers until the tip; an exact-checkpoint build is never watched", async () => {
  const checkpointRow = { height: 100, blockHash: HASH };
  let watches = 0, stops = 0, aborted = true;
  const { storeCanonicalSummarySnapshot } = load(["storeCanonicalSummarySnapshot", "canonicalSummaryRefreshCanDefer",
    "canonicalSummaryRefreshNotAtTip", "canonicalSummaryRefreshCatchupDependency"], {
    CANONICAL_SUMMARY_REFRESH_TIMEOUT_MS: 10, NETWORK: "livenet", URL, console: { error() {} },
    latestBlockScanCheckpoint: async () => checkpointRow, objectPayload: value => value ?? null,
    workProjectionModelAtHeight: async () => "model", publicLogRelationalFingerprint: async () => ({}),
    storedExactEligibleCanonicalSummarySnapshotPayload: async () => null, storedEligibleCanonicalSummarySnapshotPayload: async () => null,
    unpagedEndpoint: path => new URL(path, "http://127.0.0.1"),
    readJson: async (url, options) => { assert.equal(Boolean(options.signal), watches > 0); throw new Error("socket closed"); },
  });
  const options = { watchForNextBlock: at => { watches += 1; assert.deepEqual({ ...at }, { height: 100, blockHash: HASH });
    return { signal: { aborted }, stop() { stops += 1; } }; } };
  const deferred = await storeCanonicalSummarySnapshot({}, options);
  assert.deepEqual([deferred.skipped, deferred.reason, watches, stops], [true, "canonical-summary-deferred-until-tip", 1, 1]);
  aborted = false;
  await assert.rejects(storeCanonicalSummarySnapshot({}, options), /socket closed/u, "a real failure is not hidden");
  assert.equal(stops, 2);
  watches = 0;
  await assert.rejects(storeCanonicalSummarySnapshot({}, { ...options, requiredCheckpoint: checkpointRow }), /socket closed/u);
  assert.equal(watches, 0);
});
