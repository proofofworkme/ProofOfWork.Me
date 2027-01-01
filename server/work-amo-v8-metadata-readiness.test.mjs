import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import {
  expandedLiquidityReadiness, normalizeExpandedLiquidityPins,
} from "./work-amo-expanded-liquidity.mjs";
import {
  EXPANDED_LIQUIDITY_V2_MODEL, expandedLiquidityV2DeclarationRecord, expandedLiquidityV2FirstHeight,
  expandedLiquidityV2ForReplay, expandedLiquidityV2Readiness, normalizeExpandedLiquidityV2Pins,
  verifyExpandedLiquidityV2Declaration,
} from "./work-amo-expanded-liquidity-v2.mjs";
import { WORK_AMO_V5_DECLARATION_AUTHORITY_SCRIPT_PUBKEY } from "./work-amo-v5.mjs";
import { WORK_AMO_V8_ALLOWED_FACE_PROOFS } from "./work-amo-v8.mjs";
import {
  WORK_AMO_LIQUIDITY_TIERS, WORK_AMO_LISTING_REGISTRY_SCRIPT, workAmoLiquidityTier,
} from "../src/shared/protocol/workAmoExpandedLiquidity.mjs";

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
    active: true,
    ready: true,
    status: "complete",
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
  const calls = { reads: [], probes: 0, identities: 0, keys: 0, snapshots: 0, discovery: [], errors: [], logs: [], tiers: 0 };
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
    WORK_AMO_LIQUIDITY_TIERS,
    WORK_AMO_V8_ALLOWED_FACE_PROOFS,
    expandedLiquidityMetadata: async (_network, _height, _hash, ready, faces) => {
      calls.tiers += 1;
      calls.baseAdmissionReady = ready;
      calls.faces = faces;
      state.onTiers?.(state);
      return Object.fromEntries(WORK_AMO_LIQUIDITY_TIERS.map(({ statusKey, unitFaceProofs }) =>
        [statusKey, faces?.includes(unitFaceProofs) === false ? undefined
          : { listingWritesEnabled: ready && state.openTiers?.includes(statusKey) === true, read: true }]));
    },
    workAmoV8Estimates: (_networkValue, faces = WORK_AMO_V8_ALLOWED_FACE_PROOFS) =>
      Object.fromEntries(faces.map((face) => [face, { unitFaceProofs: face }])),
    workAmoV8PersistentDeclarationEvidence: () => null,
    workAmoV8StatusFromEvidence: ({ evidence, indexedThroughBlock, precisionMigrationReady }) => {
      const ready = Boolean(evidence?.confirmed && evidence?.evidenceComplete &&
        indexedThroughBlock >= DECLARATION.activationHeight && precisionMigrationReady);
      return { activation: {}, ready, listingWritesEnabled: ready };
    },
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

test("larger List decisions require current pending evidence when the tier checks finish", async () => {
  const openTiers = WORK_AMO_LIQUIDITY_TIERS.map(({ statusKey }) => statusKey);
  for (const options of [{}, { force: true, expandedFaces: [250_000] }, { force: true, expandedFaces: [2_500_000] }]) {
    for (const elapsed of [59_999, 60_000, 60_001]) {
      const current = elapsed < 60_000;
      const h = harness({ openTiers, onTiers: state => { state.now = NOW + elapsed; } });
      const result = await h.run(options);
      assert.equal(h.calls.tiers, 1);
      assert.equal(h.calls.baseAdmissionReady, true);
      assert.equal(result.pendingWitnessReady, current);
      for (const key of ["pendingReady", "active", "ready"]) {
        assert.equal(result.migrationReadiness[key], current, key);
      }
      assert.equal(result.migrationReadiness.status, current ? "complete" : "not-ready");
      assert.equal(result.migrationReadiness.marker.status, "complete");
      assert.equal(result.indexReady, true);
      assert.equal(result.ready, true);
      assert.equal(result.migrationReadiness.confirmedReplayReady, true);
      assert.ok(result.estimates[25_000]);
      for (const { statusKey, unitFaceProofs } of WORK_AMO_LIQUIDITY_TIERS) {
        const asked = !options.expandedFaces || options.expandedFaces.includes(unitFaceProofs);
        assert.equal(result[statusKey].listingWritesEnabled, current && asked);
        assert.equal(Object.hasOwn(result.estimates, unitFaceProofs), current && asked);
        if (asked && !current) {
          assert.equal(result[statusKey].reasonCode, unitFaceProofs === 250_000
            ? "work-amo-expanded-liquidity-writes-paused" : "work-amo-expanded-liquidity-v2-writes-paused");
        }
      }
    }
  }
});

test("retained WORK estimates and pending readiness expire together at the exact boundary", () => {
  const retain = vm.runInNewContext([
    sourceFunction("readOnlyRetainedWorkAmoV8Metadata"),
    sourceFunction("retainedExactTipTokenPayloadForRead"),
    "retainedExactTipTokenPayloadForRead",
  ].join("\n"), { Date: { now: () => NOW } });
  for (const both of [false, true]) {
    const open = Object.freeze({ listingWritesEnabled: true, replayReady: true });
    const meta = Object.freeze({
      pendingWitnessReady: true, migrationReadiness: Object.freeze(readiness()),
      ...(both ? { expandedLiquidity: open } : {}), expandedLiquidityV2: open,
      estimates: { 25000: {}, 2500000: {}, ...(both ? { 250000: {} } : {}) },
    });
    const source = { workAmoV8: meta, floor: { workAmoV8: meta }, workFloor: { workAmoV8: meta } };
    assert.equal(retain(source, { ready: true }, { greenUntil: NOW + 1 }), source);
    for (const greenUntil of [NOW, NOW - 1]) {
      const read = retain(source, { ready: true }, { greenUntil });
      for (const { workAmoV8 } of [read, read.floor, read.workFloor]) {
        assert.equal(workAmoV8.pendingWitnessReady, false);
        for (const key of ["pendingReady", "active", "ready"]) {
          assert.equal(workAmoV8.migrationReadiness[key], false, key);
        }
        assert.equal(workAmoV8.migrationReadiness.status, "not-ready");
        assert.equal(workAmoV8.migrationReadiness.marker.status, "complete");
        assert.equal(workAmoV8.expandedLiquidityV2.listingWritesEnabled, false);
        assert.deepEqual(Object.keys(workAmoV8.estimates), ["25000"]);
      }
    }
    assert.equal(meta.pendingWitnessReady, true);
    assert.equal(meta.migrationReadiness.pendingReady, true);
  }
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

test("each larger estimate is released by its own gate and no other", async () => {
  const keys = WORK_AMO_LIQUIDITY_TIERS.map(({ statusKey }) => statusKey);
  for (const openTiers of [[], ...keys.map((key) => [key]), keys]) {
    const result = await harness({ openTiers }).run();
    for (const { statusKey, unitFaceProofs } of WORK_AMO_LIQUIDITY_TIERS) {
      const open = openTiers.includes(statusKey);
      assert.equal(result[statusKey].listingWritesEnabled, open, `${openTiers}: ${statusKey}`);
      assert.equal(Object.hasOwn(result.estimates, unitFaceProofs), open, `${openTiers}: ${unitFaceProofs}`);
    }
    assert.ok(result.estimates[25_000]);
  }
});

test("a status read without the larger sizes is never handed to a caller that needs them", { timeout: 2000 }, async () => {
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  const openTiers = WORK_AMO_LIQUIDITY_TIERS.map(({ statusKey }) => statusKey);
  const h = harness({ openTiers, onRead: async (entry, _state, stable) => {
    if (entry.number > 4) await gate;
    return stable;
  } });
  const calls = [false, true, false, true].map((includeExpandedLiquidity) => h.run({ includeExpandedLiquidity }));
  for (let turn = 0; turn < 200 && h.calls.reads.length < 6; turn += 1) await new Promise(setImmediate);
  assert.equal(h.flights(), 2, "one shared read for each kind of caller");
  release();
  const [without, needs, withoutToo, needsToo] = await Promise.all(calls);
  assert.equal(h.calls.tiers, 1);
  assert.equal(h.flights(), 0);
  for (const result of [needs, needsToo]) {
    for (const key of openTiers) assert.equal(result[key].read, true, key);
  }
  for (const result of [without, withoutToo, await h.run({ force: true, includeExpandedLiquidity: false })]) {
    assert.equal(result.ready, true);
    assert.deepEqual(Object.keys(result.estimates), ["25000"]);
    assert.equal(result.expandedLiquidity.reasonCode, "work-amo-expanded-liquidity-base-unavailable");
    assert.equal(result.expandedLiquidityV2.reasonCode, "work-amo-expanded-liquidity-v2-base-unavailable");
    for (const key of openTiers) assert.equal(result[key].listingWritesEnabled, false, key);
  }
});

const pair = (value) => value.repeat(32);
const TIP = { blockHash: pair("a1"), height: 1_000 };
const tierPins = (normalize, txid) => normalize({
  txid: pair(txid), blockHeight: 800, blockHash: pair(`${txid[0]}0`), blockTransactionIndex: 1, protocolVout: 1,
  recordOrdinal: 0, registryPaymentVout: 0, firstEligibleBlockOffset: 144, firstEligibleTransactionIndex: 0,
});
const pins = tierPins(normalizeExpandedLiquidityPins, "11");
const pinsV2 = tierPins(normalizeExpandedLiquidityV2Pins, "22");

// The real readiness of both larger sizes, on fixture reads. The time limits
// run out only when a test says so.
function tierHarness(options = {}) {
  const calls = [];
  const timers = [];
  const state = {
    env: {
      WORK_AMO_EXPANDED_LIQUIDITY_DECLARATION: JSON.stringify(pins), WORK_AMO_EXPANDED_LIQUIDITY_WRITES_ENABLED: "1",
      WORK_AMO_TIER_2500000_DECLARATION: JSON.stringify(pinsV2), WORK_AMO_TIER_2500000_WRITES_ENABLED: "1",
    },
    ...options,
  };
  const context = vm.createContext({
    EXPANDED_LIQUIDITY_V2_MODEL, HEALTH_CHECK_TIMEOUT_MS: 10_000, expandedLiquidityV2BoundaryInFlight: new Map(),
    clearTimeout() {}, setTimeout: (callback, ms) => { timers.push({ callback, ms }); },
    console: { error() {} }, errorSummary: (error) => error?.message ?? String(error),
    exactCoreTipFromBlockchainInfo: (value) => value, process: state,
    expandedLiquidityReadiness, expandedLiquidityV2Readiness,
    normalizeExpandedLiquidityPins, normalizeExpandedLiquidityV2Pins, verifyExpandedLiquidityV2Declaration, workAmoLiquidityTier,
    expandedLiquidityReplayContext: async () => state.first ? state.first() : pins,
    bitcoinRpc: async (method, params) => {
      calls.push(`${method}:${params.join()}`);
      if (state.core?.[method]) return state.core[method](...params);
      if (method === "getblockchaininfo") return TIP;
      if (method === "getblock") return { ok: true, result: { hash: pinsV2.blockHash, height: 800, tx: ["", pinsV2.txid] } };
      return { ok: true, result: { 800: pinsV2.blockHash, 944: pair("f1"), [TIP.height]: TIP.blockHash }[params[0]] };
    },
    fetchTransactionFromBitcoinRpc: async (txid, network, read) => {
      calls.push(`transaction:${txid}`);
      state.transactionRead = { network, ...read };
      return state.transaction ? state.transaction() : declarationTransaction();
    },
    proofIndexCanonicalTransactionPositionsPayload: async (network, txids) => {
      calls.push(`position:${network}:${txids}`);
      return state.positions ? state.positions()
        : [{ blockHash: pinsV2.blockHash, blockHeight: 800, blockIndex: 1, txid: pinsV2.txid }];
    },
    proofIndexWorkAmoBlockTransition: async (network, blockHeight, blockHash) => {
      calls.push(`transition:${blockHeight}`);
      if (state.transition) await state.transition(blockHeight, calls);
      return { payload: { blockAtomic: true, blockHash, blockHeight, complete: true, expandedLiquidity: pins,
        expandedLiquidityV2: pinsV2, feeOnce: true, invalidZero: true, network,
        transitionChainCommitment: { model: "canonical-work-amo-raw-transition-chain-sha256-v1", sha256: pair("de") } } };
    },
    proofIndexWorkAmoExpandedLiquiditySchemaReady: async () => { calls.push("schema"); return state.schema?.() ?? true; },
    proofIndexWorkAmoExpandedLiquidityV2SchemaReady: async () => { calls.push("schema-v2"); return state.schemaV2?.() ?? true; },
  });
  vm.runInContext([
    "payloadWithFallbackAfterMs", "configuredExpandedLiquidityDeclaration", "configuredExpandedLiquidityV2Declaration",
    "workAmoV8MetadataSingleFlight", "expandedLiquidityV2Boundary", "sharedExpandedLiquidityV2Boundary", "expandedLiquidityMetadata",
  ].map(sourceFunction).join("\n\n"), context, { timeout: 1000 });
  return {
    boundary: (height = TIP.height, blockHash = TIP.blockHash) =>
      context.expandedLiquidityV2Boundary("livenet", pinsV2, height, blockHash),
    calls,
    state,
    status: () => context.expandedLiquidityMetadata("livenet", TIP.height, TIP.blockHash, true),
    shared: (height, blockHash) => context.sharedExpandedLiquidityV2Boundary("livenet", pinsV2, height, blockHash),
    admission: (...faces) => context.expandedLiquidityMetadata("livenet", TIP.height, TIP.blockHash, true, faces),
    timers,
    statusAtLimit: async () => {
      const answer = context.expandedLiquidityMetadata("livenet", TIP.height, TIP.blockHash, true);
      await new Promise(setImmediate);
      assert.deepEqual(timers.slice(0, 2).map(({ ms }) => ms), [10_000, 10_000], "both limits run side by side");
      for (const { callback } of timers) callback();
      return answer;
    },
  };
}

function declarationTransaction() {
  const record = Buffer.from(expandedLiquidityV2DeclarationRecord(pinsV2), "utf8");
  return {
    status: { block_hash: pinsV2.blockHash, confirmed: true },
    txid: pinsV2.txid,
    vin: [{ prevout: { scriptpubkey: WORK_AMO_V5_DECLARATION_AUTHORITY_SCRIPT_PUBKEY } }],
    vout: [
      { scriptpubkey: WORK_AMO_LISTING_REGISTRY_SCRIPT, value: 546 },
      { scriptpubkey: Buffer.concat([Buffer.from([0x6a, 0x4d, record.length & 255, record.length >> 8]), record]).toString("hex"),
        value: 0 },
    ],
  };
}

const down = () => { throw new Error("fixture is down"); };
const hang = () => new Promise(() => {});

test("a larger size that fails or hangs never changes the other size's answer", async () => {
  const healthy = await tierHarness().status();
  for (const key of ["expandedLiquidity", "expandedLiquidityV2"]) {
    assert.equal(healthy[key].listingWritesEnabled, true, key);
    assert.equal(healthy[key].reasonCode, "", key);
  }
  for (const [name, options, broken, reasonCode] of [
    ["first schema down", { schema: down }, "expandedLiquidity", "work-amo-expanded-liquidity-readiness-unavailable"],
    ["first schema hangs", { schema: hang }, "expandedLiquidity", "work-amo-expanded-liquidity-declaration-unavailable"],
    ["first declaration hangs", { first: hang }, "expandedLiquidity", "work-amo-expanded-liquidity-declaration-unavailable"],
    ["second schema down", { schemaV2: down }, "expandedLiquidityV2", "work-amo-expanded-liquidity-v2-readiness-unavailable"],
    ["second schema hangs", { schemaV2: hang }, "expandedLiquidityV2", "work-amo-expanded-liquidity-v2-readiness-unavailable"],
    ["second declaration hangs", { positions: hang }, "expandedLiquidityV2", "work-amo-expanded-liquidity-v2-readiness-unavailable"],
    ["second declaration down", { positions: down }, "expandedLiquidityV2", "work-amo-expanded-liquidity-v2-declaration-unavailable"],
  ]) {
    const answer = await tierHarness(options).statusAtLimit();
    const other = broken === "expandedLiquidity" ? "expandedLiquidityV2" : "expandedLiquidity";
    assert.equal(answer[broken].listingWritesEnabled, false, name);
    assert.equal(answer[broken].reasonCode, reasonCode, name);
    assert.equal(JSON.stringify(answer[other]), JSON.stringify(healthy[other]), name);
  }
  const neither = await tierHarness({ schema: hang, schemaV2: hang }).statusAtLimit();
  for (const key of ["expandedLiquidity", "expandedLiquidityV2"]) assert.equal(neither[key].listingWritesEnabled, false, key);
});

test("a hanging second size holds a status up for 2.5 seconds at most, and a slow first size costs it nothing", { timeout: 10_000 }, async () => {
  for (const options of [{ schemaV2: hang }, { positions: hang }]) {
    const h = tierHarness(options);
    const answer = h.status();
    await new Promise(setImmediate);
    assert.deepEqual(h.timers.map(({ ms }) => ms), [10_000, 10_000, 2_500]);
    h.timers[2].callback();
    const { expandedLiquidity, expandedLiquidityV2 } = await answer;
    assert.equal(expandedLiquidity.listingWritesEnabled, true);
    assert.equal(expandedLiquidityV2.reasonCode, "work-amo-expanded-liquidity-v2-readiness-unavailable");
    assert.equal(expandedLiquidityV2.listingWritesEnabled, false);
  }
  let release;
  const h = tierHarness({ schema: () => new Promise((resolve) => { release = () => resolve(true); }) });
  const answer = h.status();
  await new Promise(setImmediate);
  assert.deepEqual(h.timers.map(({ ms }) => ms), [10_000, 10_000], "the shorter limit starts only with the first answer");
  release();
  for (const status of Object.values(await answer)) assert.equal(status.listingWritesEnabled, true);
});

test("status reads of one tip share one read of the second declaration, and a List reads for itself", { timeout: 10_000 }, async () => {
  const reads = [];
  const h = tierHarness({ positions: () => new Promise((resolve, reject) => {
    reads.push({ reject, resolve: () => resolve([{ blockHash: pinsV2.blockHash, blockHeight: 800, blockIndex: 1, txid: pinsV2.txid }]) });
  }) });
  const begun = async (count) => {
    await new Promise(setImmediate);
    assert.equal(reads.length, count);
  };
  const unproved = "work-amo-expanded-liquidity-v2-declaration-unavailable";
  const together = [h.status(), h.status()];
  await begun(1);
  // While that read is stuck a List still goes out, and one whose own read fails is refused alone.
  const lists = [h.admission(2_500_000), h.admission(2_500_000)];
  await begun(3);
  reads[1].resolve();
  assert.equal((await lists[0]).expandedLiquidityV2.listingWritesEnabled, true);
  reads[2].reject(new Error("fixture is down"));
  assert.equal((await lists[1]).expandedLiquidityV2.reasonCode, unproved);
  // A failed read answers everyone who shares it and is not kept.
  reads[0].reject(new Error("fixture is down"));
  for (const answer of await Promise.all(together)) assert.equal(answer.expandedLiquidityV2.reasonCode, unproved);
  const again = h.status();
  await begun(4);
  reads[3].resolve();
  assert.equal((await again).expandedLiquidityV2.listingWritesEnabled, true);
  // Another tip is another question.
  for (const tip of [[TIP.height, TIP.blockHash], [TIP.height, pair("99")], [TIP.height - 1, TIP.blockHash]]) h.shared(...tip);
  await begun(7);
});

test("a broadcast reads, and waits for, only the size it lists", { timeout: 10_000 }, async () => {
  const own = (call) => call === "schema-v2" || call.includes(pinsV2.txid) ? "second" : call === "schema" ? "first" : "";
  for (const [face, key, options, size] of [
    [250_000, "expandedLiquidity", { positions: hang, schemaV2: hang }, "first"],
    [2_500_000, "expandedLiquidityV2", { first: hang, schema: hang }, "second"],
  ]) {
    const h = tierHarness(options);
    const answer = await h.admission(face);
    assert.deepEqual(Object.keys(answer).filter((name) => answer[name]), [key]);
    assert.equal(answer[key].listingWritesEnabled, true);
    assert.deepEqual([...new Set(h.calls.map(own).filter(Boolean))], [size]);
    assert.deepEqual(h.timers.map(({ ms }) => ms), [10_000]);
  }
  assert.deepEqual({ ...await tierHarness().admission(500_000) }, { expandedLiquidity: undefined, expandedLiquidityV2: undefined });
  assert.equal(Object.values(await tierHarness().admission(250_000, 2_500_000)).every((size) => size.listingWritesEnabled), true);

  // The broadcast check passes its sizes on. A status that callers share answers for every size.
  const h = harness({ openTiers: WORK_AMO_LIQUIDITY_TIERS.map(({ statusKey }) => statusKey) });
  const forced = await h.run({ expandedFaces: [250_000], force: true });
  assert.deepEqual([...h.calls.faces], [250_000]);
  assert.equal(forced.expandedLiquidity.listingWritesEnabled, true);
  assert.deepEqual([forced.expandedLiquidityV2.listingWritesEnabled, forced.expandedLiquidityV2.reasonCode],
    [false, "work-amo-expanded-liquidity-v2-base-unavailable"]);
  assert.deepEqual(Object.keys(forced.estimates), ["25000", "250000"]);
  const shared = await h.run({ expandedFaces: [250_000] });
  assert.equal(h.calls.faces, null);
  assert.equal(shared.expandedLiquidityV2.listingWritesEnabled, true);
});

test("a tip read that failed for one size is read again for the other", async () => {
  let failed = false;
  const h = tierHarness({ transition: (blockHeight) => {
    if (blockHeight !== TIP.height || failed) return;
    failed = true;
    down();
  }, positions: async () => {
    for (let turn = 0; turn < 200 && !failed; turn += 1) await new Promise(setImmediate);
    return [{ blockHash: pinsV2.blockHash, blockHeight: 800, blockIndex: 1, txid: pinsV2.txid }];
  } });
  const answer = await h.status();
  assert.equal(answer.expandedLiquidity.reasonCode, "work-amo-expanded-liquidity-readiness-unavailable");
  assert.equal(answer.expandedLiquidityV2.listingWritesEnabled, true);
  assert.equal(h.calls.filter((call) => call === `transition:${TIP.height}`).length, 2);
});

test("the second larger size reads nothing until its declaration is set", async () => {
  for (const setting of [undefined, "", " ", "{", "{}"]) {
    const h = tierHarness();
    h.state.env.WORK_AMO_TIER_2500000_DECLARATION = setting;
    const { expandedLiquidity, expandedLiquidityV2 } = await h.status();
    assert.equal(expandedLiquidity.listingWritesEnabled, true);
    assert.equal(expandedLiquidityV2.listingWritesEnabled, false);
    assert.equal(expandedLiquidityV2.reasonCode, "work-amo-expanded-liquidity-v2-declaration-unavailable");
    assert.deepEqual(h.calls.filter((call) => call.includes(pinsV2.txid) || call === "schema-v2"), []);
  }
  const switched = tierHarness();
  switched.state.env.WORK_AMO_TIER_2500000_WRITES_ENABLED = "true";
  const paused = await switched.status();
  assert.equal(paused.expandedLiquidityV2.reasonCode, "work-amo-expanded-liquidity-v2-writes-paused");
  assert.equal(paused.expandedLiquidity.listingWritesEnabled, true);
});

test("the second declaration is proved from the index and Core, ending at the block being decided", async () => {
  const h = tierHarness();
  assert.equal(JSON.stringify(await h.boundary()), JSON.stringify(pinsV2));
  assert.deepEqual(h.calls, [
    `position:livenet:${pinsV2.txid}`, `transaction:${pinsV2.txid}`,
    `getblock:${pinsV2.blockHash},1`, "getblockhash:800", `getblockhash:${TIP.height}`,
  ]);
  assert.deepEqual({ ...h.state.transactionRead }, {
    bypassCache: true, cacheResult: false, includeRawHex: true, network: "livenet", requireCanonicalPrevouts: true,
  });

  // Evidence that was read but does not prove the declaration.
  for (const options of [
    { positions: () => [] }, { positions: () => null },
    { positions: () => [{ blockHash: pinsV2.blockHash, blockHeight: 800, blockIndex: 2, txid: pinsV2.txid }] },
    { transaction: () => null },
    { transaction: () => ({ ...declarationTransaction(), vin: [{ prevout: { scriptpubkey: "51" } }] }) },
    { core: { getblockhash: () => ({ ok: true, result: pair("99") }) } },
    { core: { getblock: () => ({ ok: true, result: null }) } },
  ]) assert.equal(await tierHarness(options).boundary(), null);
  assert.equal(await h.boundary(TIP.height, pair("99")), null, "the chain moved while it was read");
});

test("a failed read of the second declaration stops the block, says so and keeps its cause", async () => {
  const readFailed = "work-amo-expanded-liquidity-v2-declaration-read-failed: ";
  const cause = new Error("Bitcoin Core RPC timed out");
  const failed = async () => ({ error: cause, ok: false });
  const replay = (h) => expandedLiquidityV2ForReplay({
    blockHeight: expandedLiquidityV2FirstHeight(pinsV2), configured: pinsV2, previousBlockHash: "",
    priorTransition: { payload: {} }, readBoundary: () => h.boundary(944, pair("f1")),
  });
  assert.equal(JSON.stringify(await replay(tierHarness())), JSON.stringify(pinsV2));
  for (const method of ["getblock", "getblockhash"]) {
    await assert.rejects(replay(tierHarness({ core: { [method]: failed } })), (error) =>
      error.message === `${readFailed}Bitcoin Core ${method}: ${cause.message}` && error.cause.cause === cause, method);
  }
  await assert.rejects(replay(tierHarness({ core: { getblock: async () => null } })),
    { message: `${readFailed}Bitcoin Core getblock: not configured` });
  for (const read of ["positions", "transaction"]) {
    await assert.rejects(replay(tierHarness({ [read]: down })), { message: `${readFailed}fixture is down` }, read);
  }
  await assert.rejects(replay(tierHarness({ positions: () => [] })), /declaration-unverified/u);
});
