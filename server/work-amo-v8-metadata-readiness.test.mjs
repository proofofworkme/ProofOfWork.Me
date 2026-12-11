import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const apiSource = readFileSync(
  process.env.POW_METADATA_TEST_API_SOURCE ?? new URL("./proof-api.mjs", import.meta.url),
  "utf8",
);

// Extract complete top-level functions, not rewritten copies of their branches.
// These functions use the source's column-zero closing-brace convention; parsing
// the extracted program in vm also rejects an incomplete extraction.
function sourceFunction(name) {
  const match = new RegExp(`^(?:async )?function ${name}\\(`, "mu").exec(apiSource);
  assert.ok(match, `Missing source function: ${name}`);
  const end = apiSource.indexOf("\n}\n", match.index);
  assert.ok(end > match.index, `Missing source function end: ${name}`);
  return apiSource.slice(match.index, end + 2);
}

const functions = [
  "workAmoV8MigrationReadinessIdentity",
  "workAmoV8StatusCacheKey",
  "workAmoV8MetadataSingleFlight",
  "deepFreezeWorkAmoV8StatusSnapshot",
  "workQ16MempoolSnapshot",
  "workQ16PendingMembershipSnapshotReady",
  "workAmoV8ExactLiveProbeKey",
  "workAmoV8ReaderRefusalLabel",
  "workAmoV8SweepMayRepeat",
  "workAmoV8ExactReadinessSweep",
  "workAmoV8Metadata",
].map(sourceFunction).join("\n\n");

const hash = (value) => createHash("sha256").update(value).digest("hex");
const hex = (value) => value.repeat(64);
const NOW = Date.parse("2026-10-25T12:00:00Z");
const DECLARATION = Object.freeze({
  activationHeight: 100,
  authorityScriptPubKey: "51",
  blockHash: hex("b"),
  blockHeight: 90,
  blockTransactionIndex: 1,
  minimumPaymentSats: 546,
  payloadBytes: 80,
  payloadSha256: hex("c"),
  protocolVout: 0,
  recordOrdinal: 0,
  registryAddress: "fixture-registry",
  registryPaymentVout: 1,
  txid: hex("d"),
});

function membership(txids = []) {
  const sorted = [...txids].sort();
  return {
    count: sorted.length,
    model: "canonical-work-q16-pending-membership-v2",
    sha256: hash(`ProofOfWork.Me/WORK-Q16-PENDING-MEMBERSHIP/v1\n${JSON.stringify(sorted)}`),
    txids: sorted,
  };
}

function mempool(txids = []) {
  const sorted = [...txids].sort();
  return {
    count: sorted.length,
    model: "canonical-core-mempool-txid-set-v1",
    sha256: hash(`ProofOfWork.Me/WORK-Q16-PENDING-MEMPOOL/v1\n${JSON.stringify(sorted)}`),
  };
}

function probe(overrides = {}) {
  return {
    liveMempoolSnapshot: mempool(),
    liveMempoolTxids: [],
    tipHash: hex("a"),
    tipHeight: 110,
    workerReadiness: {
      era: "work-q16",
      finishedAt: "2026-10-25T12:00:00Z",
      mempoolCount: 0,
      mempoolSha256: mempool().sha256,
      pendingMembershipCount: 0,
      pendingMembershipSha256: membership().sha256,
      pendingProjectionSha256: hex("e"),
      proofSource: "fixture-worker",
      ready: true,
      state: "ready",
      tipHash: hex("a"),
      tipHeight: 110,
    },
    ...overrides,
  };
}

function readiness(overrides = {}) {
  return {
    activationHeight: 100,
    canonical: true,
    confirmed: true,
    confirmedReplayReady: true,
    constraintsReady: true,
    declarationIndexReady: true,
    definitionReady: true,
    evidenceComplete: true,
    exactTipReady: true,
    legacyProjectionReady: true,
    markerReady: true,
    openingReady: true,
    parityReady: true,
    replayReady: true,
    marker: { status: "complete", relicCutover: { fixture: "verified" } },
    pendingReady: true,
    pendingValidThrough: new Date(NOW + 60_000).toISOString(),
    pendingWitness: { membershipSnapshot: membership() },
    tipHash: hex("a"),
    tipHeight: 110,
    ...overrides,
  };
}

function harness(options = {}) {
  const state = { now: NOW, ...options };
  const calls = { reads: [], probes: 0, identities: 0, keys: 0, snapshots: 0, discovery: [], errors: [], logs: [] };
  const stableReadiness = readiness();
  // Only I/O and protocol-module boundaries are fixtures. The tested metadata,
  // final sweep, probe keys, pending membership/expiry and single-flight are real.
  // Reader fixture epochs model results of the reader's own independent fences;
  // these tests do not replace or claim to exercise those database fences.
  const context = vm.createContext({
    Buffer,
    Date: class extends Date { static now() { return state.now; } },
    calls,
    compareCanonicalUtf8: (a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)),
    sha256Hex: hash,
    console: {
      error: (value) => calls.errors.push(String(value)),
      log: (value) => calls.logs.push(String(value)),
    },
    errorSummary: (error) => error.message,
    freshDataUnavailableError: (message) => new Error(message),
    configuredWorkAmoV8Declaration: () => state.noDeclaration ? null : DECLARATION,
    proofIndexWorkAmoV8ActivationLatch: async () => null,
    workAmoV8DeclarationsEqual: (a, b) => JSON.stringify(a) === JSON.stringify(b),
    discoverExactWorkAmoV8Declaration: async (network, opts) => {
      calls.discovery.push({ network, ...opts });
      if (state.discoveryFailureAt === calls.discovery.length) {
        throw new Error("fixture discovery unavailable");
      }
      return { checked: true, declaration: state.noDeclaration ? null : DECLARATION };
    },
    canonicalWorkMarketOracleNetworkValueQ8: () => "123",
    expandedLiquidityMetadata: async () => ({ listingWritesEnabled: false }),
    workAmoV8Estimates: () => ({}),
    workAmoV8PersistentDeclarationEvidence: () => null,
    workAmoV8StatusFromEvidence: ({ evidence, indexedThroughBlock, precisionMigrationReady }) => ({
      activation: {},
      ready: Boolean(evidence?.confirmed && evidence?.evidenceComplete &&
        indexedThroughBlock >= DECLARATION.activationHeight && precisionMigrationReady),
    }),
    validateWorkAmoV8DeclarationEvidence: (evidence) => ({
      valid: evidence?.confirmed === true && evidence?.evidenceComplete === true,
    }),
    proofIndexWorkPrecisionV2MigrationReadiness: async (network, declaration, opts) => {
      const entry = { number: calls.reads.length + 1, network, declaration, ...opts };
      calls.reads.push(entry);
      return state.onRead ? state.onRead(entry, state, stableReadiness) : stableReadiness;
    },
    workAmoV8ExactLiveProbe: async () => {
      calls.probes += 1;
      const value = state.onProbe ? await state.onProbe(calls.probes, state) : probe();
      return value === null ? null : structuredClone(value);
    },
    fetchTransactionFromBitcoinRpc: async () => {
      if (state.declarationError) throw new Error("fixture declaration RPC unavailable");
      return { blockHash: DECLARATION.blockHash };
    },
    bitcoinRpc: async (method) => {
      assert.equal(method, "getblockhash");
      return { ok: true, result: DECLARATION.blockHash };
    },
    transactionBlockHash: (transaction) => transaction?.blockHash ?? "",
    fetchCoreBlockTxidIndex: async () => new Map([[DECLARATION.txid, DECLARATION.blockTransactionIndex]]),
    workAmoV8DeclarationEvidenceFromTransaction: (_transaction, _index, canonical) => ({
      confirmed: canonical,
      evidenceComplete: canonical,
    }),
    WORK_AMO_V5_DECLARATION_AUTHORITY_SCRIPT_PUBKEY: DECLARATION.authorityScriptPubKey,
    WORK_AMO_V5_DECLARATION_MIN_PAYMENT_SATS: DECLARATION.minimumPaymentSats,
    WORK_AMO_V5_DECLARATION_REGISTRY_ADDRESS: DECLARATION.registryAddress,
    WORK_AMO_V8_DECLARATION_PIN_STATE: "valid",
    WORK_AMO_V8_DECLARATION_PINS_REQUESTED: true,
    WORK_AMO_V8_WRITES_CONFIGURED: true,
  });
  vm.runInContext(`
    let workAmoV8ReachedLatch = ${state.reached === true};
    let workAmoV8DeclarationEmbargoLatch = false;
    let workAmoV8DiscoveredDeclaration = null;
    const workAmoV8MetadataInFlight = new Map();
    const workAmoV8MigrationReadinessIdentities = new WeakMap();
    let workAmoV8MigrationReadinessIdentitySequence = 0;
    const workAmoV8ReadinessDiagnostics = new WeakMap();
    ${functions}
    const actualIdentity = workAmoV8MigrationReadinessIdentity;
    workAmoV8MigrationReadinessIdentity = (...args) => {
      calls.identities += 1; return actualIdentity(...args);
    };
    const actualKey = workAmoV8StatusCacheKey;
    workAmoV8StatusCacheKey = (...args) => {
      calls.keys += 1; return actualKey(...args);
    };
    globalThis.mempoolSnapshot = workQ16MempoolSnapshot;
    const actualSnapshot = workQ16MempoolSnapshot;
    workQ16MempoolSnapshot = (...args) => {
      calls.snapshots += 1; return actualSnapshot(...args);
    };
    globalThis.runMetadata = workAmoV8Metadata;
    globalThis.flightCount = () => workAmoV8MetadataInFlight.size;
    globalThis.readinessDiagnostic = (payload) => workAmoV8ReadinessDiagnostics.get(payload);
  `, context, { timeout: 1000 });
  return {
    calls,
    state,
    run: (opts = {}, network = "livenet") => context.runMetadata(network, opts),
    flights: context.flightCount,
    mempoolSnapshot: context.mempoolSnapshot,
    diagnostic: (payload) => context.readinessDiagnostic(payload),
  };
}

test("healthy recursive owner reads outer identity and final proof exactly once each", async () => {
  const h = harness({ onRead: ({ number }) => readiness({ auditEpoch: number }) });
  const result = await h.run();
  assert.equal(result.ready, true);
  assert.equal(result.indexReady, true);
  assert.equal(result.pendingWitnessReady, true);
  assert.equal(result.migrationReadiness.auditEpoch, 2);
  assert.equal(h.calls.reads.length, 2);
  assert.equal(h.calls.identities, 1);
  assert.equal(h.calls.keys, 1);
  assert.equal(h.calls.probes, 3);
  assert.equal(h.flights(), 0);
  assert.equal("txids" in result.migrationReadiness.pendingWitness.membershipSnapshot, false);
});

test("explicit owner bypass retains the reached latch and only performs the final audit", async () => {
  const h = harness();
  const result = await h.run({ exactReadinessProbe: probe(), singleFlightBypass: true });
  assert.equal(result.ready, true);
  assert.equal(result.activation.reached, true);
  assert.equal(h.calls.reads.length, 1);
  assert.equal(h.calls.probes, 2);
  assert.equal(h.calls.identities, 0);
  assert.equal(h.calls.keys, 0);
});

test("the mempool snapshot keeps the canonical byte order and its refusals", () => {
  const { mempoolSnapshot } = harness();
  const byteOrder = (a, b) => Buffer.compare(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
  const txids = Array.from({ length: 500 }, (_, index) => hash(`mempool-${index}`));
  const expected = {
    count: txids.length,
    model: "canonical-core-mempool-txid-set-v1",
    sha256: hash(`ProofOfWork.Me/WORK-Q16-PENDING-MEMPOOL/v1\n${
      JSON.stringify([...txids].sort(byteOrder))
    }`),
  };
  for (const input of [
    txids,
    [...txids].reverse(),
    [...txids].sort(byteOrder),
    txids.map((txid, index) => index % 2 ? ` ${txid.toUpperCase()}\n` : txid),
  ]) {
    const before = [...input];
    assert.deepEqual({ ...mempoolSnapshot(input) }, expected);
    assert.deepEqual(input, before);
  }
  assert.equal(mempoolSnapshot([]).sha256, mempool().sha256);
  for (const refused of [
    null,
    {},
    [...txids, txids[0]],
    [...txids, txids[0].toUpperCase()],
    [...txids, hex("g")],
    [...txids, "abc"],
    [...txids, null],
  ]) {
    assert.equal(mempoolSnapshot(refused), null);
  }
});

test("the recursive owner reuses its probe's mempool snapshot instead of hashing it again", async () => {
  const txids = ["3", "1", "2"].map(hex);
  const live = () => probe({ liveMempoolTxids: txids, liveMempoolSnapshot: mempool(txids) });
  const healthy = harness({ onProbe: live });
  const result = await healthy.run();
  assert.equal(result.ready, true);
  assert.equal(healthy.calls.snapshots, 0);
  assert.deepEqual({ ...result.liveMempoolSnapshot }, mempool(txids));

  // With the final sweep unavailable the reported snapshot is the carried one.
  const unavailable = harness({ onProbe: (number) => number === 1 ? live() : null });
  const refused = await unavailable.run();
  assert.equal(refused.ready, false);
  assert.equal(unavailable.calls.snapshots, 0);
  assert.deepEqual({ ...refused.liveMempoolSnapshot }, mempool(txids));

  // A probe without a snapshot is still hashed from its own txids.
  const { liveMempoolSnapshot, ...bare } = live();
  const explicit = harness({ onProbe: () => null });
  const computed = await explicit.run({ exactReadinessProbe: bare, singleFlightBypass: true });
  assert.equal(explicit.calls.snapshots, 1);
  assert.deepEqual({ ...computed.liveMempoolSnapshot }, mempool(txids));
});

test("only literal true bypasses preliminary reads and key construction", async () => {
  for (const singleFlightBypass of [false, 1, "true"]) {
    const h = harness();
    assert.equal((await h.run({ singleFlightBypass })).ready, true);
    assert.equal(h.calls.reads.length, 2);
    assert.equal(h.calls.identities, 1);
    assert.equal(h.calls.keys, 1);
  }
});

test("final reader null, rejection, or incomplete proof never reuses outer positive evidence", async () => {
  for (const mode of ["null", "rejection", "incomplete"]) {
    const h = harness({ onRead: ({ number }) => {
      if (number === 1) return readiness({ auditEpoch: "outer" });
      if (mode === "rejection") throw new Error("fixture final audit unavailable");
      return mode === "null" ? null : readiness({ exactTipReady: false, auditEpoch: "changed" });
    } });
    const result = await h.run();
    assert.equal(result.indexReady, false, mode);
    assert.equal(result.ready, false, mode);
    assert.notEqual(result.migrationReadiness?.auditEpoch, "outer");
    assert.equal(h.calls.reads.length, 2);
    assert.equal(h.flights(), 0);
  }
});

test("a rejected preliminary read still allows independently valid final evidence", async () => {
  const h = harness({ onRead: ({ number }) => {
    if (number === 1) throw new Error("fixture preliminary read unavailable");
    return readiness({ auditEpoch: "final" });
  } });
  const result = await h.run();
  assert.equal(result.ready, true);
  assert.equal(result.migrationReadiness.auditEpoch, "final");
  assert.equal(h.calls.reads.length, 2);
  assert.equal(h.calls.discovery.length, 1);
});

test("final probe unavailable or throwing clears readiness rather than retaining preliminary proof", async () => {
  for (const [failureAt, throwing] of [[2, false], [2, true], [3, false], [3, true]]) {
    const h = harness({ onProbe: (number) => {
      if (number !== failureAt) return probe();
      if (throwing) throw new Error("fixture final Core probe unavailable");
      return null;
    } });
    const result = await h.run();
    assert.equal(result.indexReady, false);
    assert.equal(result.activation.tipVerified, false);
    assert.equal(result.migrationReadiness, null);
    assert.equal(result.workerReadiness.state, "exact-readiness-sweep-unavailable");
  }
});

test("actual final sweep rejects changed Core tip and worker authority during an audit", async () => {
  const mutations = [
    (p) => { p.tipHeight += 1; },
    (p) => { p.tipHash = hex("f"); },
    (p) => { p.workerReadiness.ready = false; },
    (p) => { p.workerReadiness.era = "different-era"; },
    (p) => { p.workerReadiness.tipHash = hex("f"); },
    (p) => { p.workerReadiness.tipHeight += 1; },
    (p) => { p.workerReadiness.pendingMembershipSha256 = hex("f"); },
    (p) => { p.workerReadiness.pendingProjectionSha256 = hex("f"); },
  ];
  for (const mutate of mutations) {
    const h = harness({ onProbe: (number) => {
      const value = probe();
      if (number === 3) mutate(value);
      return value;
    } });
    const result = await h.run();
    assert.equal(h.calls.reads.length, 2);
    assert.equal(result.indexReady, false);
    assert.equal(result.activation.tipVerified, false);
    assert.equal(result.migrationReadiness, null);
  }
});

test("an epoch invalidation during the necessary final audit cannot fall back to the outer epoch", async () => {
  const h = harness({ onRead: ({ number }) => number === 1
    ? readiness({ auditEpoch: "before" })
    : readiness({ auditEpoch: "after", constraintsReady: false, confirmedReplayReady: false }) });
  const result = await h.run();
  assert.equal(result.migrationReadiness.auditEpoch, "after");
  assert.equal(result.indexReady, false);
  assert.equal(result.ready, false);
});

test("final exact tip must match final reader proof even when the live sweep is stable", async () => {
  for (const mismatch of [{ tipHeight: 109 }, { tipHash: hex("f") }]) {
    const h = harness({ onRead: ({ number }) => readiness(number === 1 ? {} : mismatch) });
    const result = await h.run();
    assert.equal(result.activation.tipVerified, true);
    assert.equal(result.indexReady, false);
    assert.equal(result.ready, false);
  }
});

test("unrelated mempool and worker publication churn does not alter existing final sweep policy", async () => {
  const h = harness({ onProbe: (number) => {
    const value = probe();
    if (number === 3) {
      value.liveMempoolTxids = [hex("f")];
      value.liveMempoolSnapshot = mempool(value.liveMempoolTxids);
      Object.assign(value.workerReadiness, {
        finishedAt: "2026-10-25T12:00:01Z", proofSource: "next-publication",
        state: "republished", mempoolCount: 1, mempoolSha256: value.liveMempoolSnapshot.sha256,
      });
    }
    return value;
  } });
  const result = await h.run();
  assert.equal(result.indexReady, true);
  assert.equal(result.pendingWitnessReady, true);
  assert.equal(result.liveMempoolSnapshot.count, 1);
});

test("pending expiry is evaluated after the final audit without revoking separate confirmed evidence", async () => {
  const h = harness({ onRead: ({ number }, state, stable) => {
    if (number === 2) state.now = NOW + 60_001;
    return stable;
  } });
  const result = await h.run();
  assert.equal(result.indexReady, true);
  assert.equal(result.pendingMembershipLive, true);
  assert.equal(result.pendingWitnessReady, false);
});

test("pending membership must still be included in the final live mempool", async () => {
  const h = harness({ onRead: () => readiness({
    pendingWitness: { membershipSnapshot: membership([hex("f")]) },
  }) });
  const result = await h.run();
  assert.equal(result.indexReady, true);
  assert.equal(result.pendingMembershipLive, false);
  assert.equal(result.pendingWitnessReady, false);
});

test("force retains its independent forced final audit with and without recursive bypass", async () => {
  for (const singleFlightBypass of [false, true]) {
    const h = harness();
    const result = await h.run({ force: true, singleFlightBypass });
    assert.equal(result.ready, true);
    assert.equal(h.calls.reads.length, 1);
    assert.equal(h.calls.reads[0].force, true);
    assert.equal(h.calls.discovery[0].force, true);
    assert.equal(h.calls.discovery.length, 1);
    assert.equal(h.calls.keys, singleFlightBypass ? 0 : 1);
  }
});

test("below activation does not audit until reached, while an existing reached latch still requires final proof", async () => {
  for (const reached of [false, true]) {
    const h = harness({ reached,
      onProbe: () => probe({ tipHeight: 99 }),
      onRead: () => readiness({ tipHeight: 99, exactTipReady: false }),
    });
    const result = await h.run({ singleFlightBypass: true });
    assert.equal(result.indexReady, false);
    assert.equal(h.calls.reads.length, reached ? 1 : 0);
    assert.equal(result.activation.reached, reached);
  }
});

test("non-livenet and missing declaration remain early non-authoritative returns", async () => {
  for (const [options, network] of [[{}, "testnet"], [{ noDeclaration: true }, "livenet"]]) {
    const h = harness(options);
    const result = await h.run({}, network);
    assert.equal(result.indexReady, false);
    assert.equal(result.activation.tipVerified, false);
    assert.equal(h.calls.reads.length, 0);
    assert.equal(h.calls.probes, 0);
    assert.equal(h.calls.keys, 0);
  }
});

test("declaration RPC failure cannot skip the final sweep after the owner reaches activation", async () => {
  const h = harness({ declarationError: true });
  const result = await h.run({ singleFlightBypass: true });
  assert.equal(result.activation.reached, true);
  assert.equal(h.calls.reads.length, 1);
  assert.equal(h.calls.probes, 3);
  assert.equal(h.calls.errors.length, 1);
  assert.equal(result.ready, false);
  assert.equal(result.activation.tipVerified, true);
});

test("identical concurrent outer callers share one recursive owner and final audit", { timeout: 2000 }, async () => {
  let release;
  let entered;
  const gate = new Promise((resolve) => { release = resolve; });
  const started = new Promise((resolve) => { entered = resolve; });
  const h = harness({ onRead: async ({ number }, _state, stable) => {
    if (number === 3) { entered(); await gate; }
    return stable;
  } });
  const first = h.run();
  const second = h.run();
  await started;
  assert.equal(h.flights(), 1);
  release();
  const results = await Promise.all([first, second]);
  assert.equal(results[0].ready, true);
  assert.equal(results[1].ready, true);
  assert.equal(h.calls.reads.length, 3);
  assert.equal(h.calls.identities, 2);
  assert.equal(h.calls.keys, 2);
  assert.equal(h.flights(), 0);
});

test("a rejected recursive owner clears its single-flight entry and later calls can recover", async () => {
  const h = harness({ discoveryFailureAt: 2 });
  await assert.rejects(h.run(), /fixture discovery unavailable/u);
  assert.equal(h.flights(), 0);
  h.state.discoveryFailureAt = null;
  const result = await h.run();
  assert.equal(result.ready, true);
  assert.equal(h.flights(), 0);
});

test("a forced gate read records why its readiness audit was unusable, beside the payload", async () => {
  const cases = [
    ["healthy", {}, { readinessAudit: "returned", sweep: "complete", readError: "" }],
    ["rejection", { onRead: () => { throw new Error("fixture audit deadline"); } },
      { readinessAudit: "missing", sweep: "readiness-read-failed", readError: "fixture audit deadline" }],
    ["null", { onRead: () => null },
      { readinessAudit: "missing", sweep: "readiness-read-failed", readError: "" }],
    ["incomplete", { onRead: () => readiness({ evidenceComplete: false }) },
      { readinessAudit: "returned", sweep: "complete", readinessAuditEvidenceComplete: false }],
    ["tip moved", { onProbe: (number) => probe(number === 3 ? { tipHash: hex("f") } : {}) },
      { readinessAudit: "missing", sweep: "tip-or-worker-changed-during-read" }],
    ["probe gone", { onProbe: (number) => (number === 2 ? null : probe()) },
      { readinessAudit: "missing", sweep: "live-probe-unavailable" }],
  ];
  for (const [name, options, expected] of cases) {
    const h = harness(options);
    const result = await h.run({ force: true });
    const diagnostic = h.diagnostic(result);
    assert.ok(diagnostic, name);
    for (const [key, value] of Object.entries(expected)) {
      assert.equal(diagnostic[key], value, `${name}: ${key}`);
    }
    assert.equal(diagnostic.declarationEvidence, "live", name);
    assert.equal(name === "healthy", result.ready === true, name);
    assert.ok(!("readiness" in result) && !("readinessDiagnostic" in result), name);
  }
  const refused = (code, stage, value = null) => ({ onRead: (entry) => {
    entry.onUnavailable({ code, stage });
    return typeof value === "function" ? value() : value;
  } });
  const readerCases = [
    ["epoch moved", refused("initial-epoch-changed", "epoch-binding"),
      { readinessAudit: "missing", sweep: "readiness-read-failed", attempts: 2,
        repeatedAfter: "initial-epoch-changed",
        readerCode: "initial-epoch-changed", readerStage: "epoch-binding" }],
    ["not ready", refused("full-proof-not-ready", "result-proof", () => readiness({ parityReady: false })),
      { readinessAudit: "returned", sweep: "complete", attempts: 1, repeatedAfter: "",
        readerCode: "full-proof-not-ready", readerStage: "result-proof" }],
    ["free text", refused("SELECT secret FROM t; x".repeat(9), { stage: 1 }),
      { readinessAudit: "missing", readerCode: "", readerStage: "" }],
    ["healthy", {}, { readinessAudit: "returned", readerCode: "", readerStage: "", attempts: 1, repeatedAfter: "" }],
  ];
  for (const [name, options, expected] of readerCases) {
    const h = harness(options);
    const result = await h.run({ force: true });
    const diagnostic = h.diagnostic(result);
    for (const [key, value] of Object.entries(expected)) {
      assert.equal(diagnostic[key], value, `${name}: ${key}`);
    }
    assert.equal(name === "healthy", result.ready === true, name);
    assert.ok(!("readerCode" in result) && !("readerStage" in result), name);
  }
  const long = harness({ onRead: () => { throw new Error("x".repeat(1000)); } });
  assert.equal(long.diagnostic(await long.run({ force: true })).readError.length, 240);
});

test("a forced gate read repeats its whole sweep once after an epoch refusal, and only then", async () => {
  const refuseOn = (numbers, code, stage = "epoch-binding") => ({ onRead: (entry, _state, stable) => {
    if (!numbers.includes(entry.number)) return stable;
    entry.onUnavailable({ code, stage });
    return null;
  } });
  const baseline = harness();
  assert.equal((await baseline.run({ force: true })).ready, true);
  assert.equal(baseline.calls.logs.length, 0);

  for (const code of ["initial-epoch-changed", "audited-epoch-mismatch"]) {
    const h = harness(refuseOn([1], code));
    const result = await h.run({ force: true });
    const diagnostic = h.diagnostic(result);
    assert.equal(result.ready, true, code);
    assert.equal(h.calls.reads.length, baseline.calls.reads.length + 1, code);
    // The repeat takes its own probe before and after its own read.
    assert.equal(h.calls.probes, baseline.calls.probes + 2, code);
    assert.deepEqual(
      [diagnostic.attempts, diagnostic.repeatedAfter, diagnostic.readerCode, diagnostic.sweep],
      [2, code, "", "complete"], code);
    assert.deepEqual(h.calls.logs, [
      `WORK_AMO_V8_READINESS_SWEEP_REPEATED ${JSON.stringify({ repeatedAfter: code, readerCode: "", sweep: "complete" })}`,
    ], code);
  }

  // A second refusal is final: never a third read.
  const twice = harness(refuseOn([1, 2], "initial-epoch-changed"));
  const refusedTwice = await twice.run({ force: true });
  assert.equal(refusedTwice.ready, false);
  assert.equal(twice.calls.reads.length, 2);
  assert.equal(twice.diagnostic(refusedTwice).attempts, 2);
  assert.equal(twice.calls.logs.length, 1);

  // Other refusals, a thrown read and an unlabelled empty read are not repeated.
  for (const options of [
    refuseOn([1], "pending-witness-expired", "result-proof"),
    refuseOn([1], "compact-contract-unavailable", "initial-compact"),
    refuseOn([1], "read-exception", "full-audit"),
    { onRead: () => null },
    { onRead: () => { throw new Error("fixture audit deadline"); } },
  ]) {
    const h = harness(options);
    const result = await h.run({ force: true });
    assert.equal(result.ready, false);
    assert.equal(h.calls.reads.length, 1);
    assert.equal(h.diagnostic(result).attempts, 1);
    assert.equal(h.diagnostic(result).repeatedAfter, "");
    assert.equal(h.calls.logs.length, 0);
  }

  // An unforced read is never repeated.
  const unforced = harness();
  await unforced.run();
  const unforcedRefused = harness(refuseOn([unforced.calls.reads.length], "initial-epoch-changed"));
  assert.equal((await unforcedRefused.run()).ready, false);
  assert.equal(unforcedRefused.calls.reads.length, unforced.calls.reads.length);
  assert.equal(unforcedRefused.calls.logs.length, 0);

  // The repeat is refused like any sweep when the tip moves during it.
  const moved = harness({
    ...refuseOn([1], "initial-epoch-changed"),
    onProbe: (number) => probe(number === baseline.calls.probes + 2 ? { tipHash: hex("f") } : {}),
  });
  const movedResult = await moved.run({ force: true });
  assert.equal(movedResult.ready, false);
  assert.equal(moved.calls.reads.length, 2);
  assert.equal(moved.diagnostic(movedResult).sweep, "tip-or-worker-changed-during-read");
  assert.equal(moved.diagnostic(movedResult).attempts, 2);
});
