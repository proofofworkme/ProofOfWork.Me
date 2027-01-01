import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";
import {
  expandedLiquidityReadiness,
  expandedLiquidityTransitionMatches,
  normalizeExpandedLiquidityPins,
} from "../server/work-amo-expanded-liquidity.mjs";
import {
  EXPANDED_LIQUIDITY_V2_MODEL,
  expandedLiquidityV2FirstHeight,
  expandedLiquidityV2Readiness,
  expandedLiquidityV2TransitionMatches,
  normalizeExpandedLiquidityV2Pins,
} from "../server/work-amo-expanded-liquidity-v2.mjs";

const load = (path) => {
  const text = readFileSync(new URL(path, import.meta.url), "utf8");
  return ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
};
const reader = load("../server/db/proof-index-reader.mjs");
const api = load("../server/proof-api.mjs");
function source(ast, name) {
  const nodes = ast.statements.filter((node) =>
    ts.isFunctionDeclaration(node) && node.name?.text === name);
  assert.equal(nodes.length, 1, name);
  return nodes[0].getText(ast).replace(/^export\s+/u, "");
}
function constant(ast, name) {
  for (const statement of ast.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const item of statement.declarationList.declarations) {
      if (item.name.getText(ast) === name) return item.initializer.getText(ast);
    }
  }
  return assert.fail(name);
}
const plain = (value) => JSON.parse(JSON.stringify(value));

const LARGE = [
  "openingSufficientState",
  "closingSufficientState",
  "closingTokenState",
  "closingIdState",
  "closingGenericTokenState",
  "closingWorkProjection",
];
const hash = (byte) => byte.repeat(32);
const height = 1_200_001;
const blockHash = hash("62");
const pins = normalizeExpandedLiquidityPins({
  txid: hash("11"), blockHeight: height - 2, blockHash: hash("aa"),
  blockTransactionIndex: 2, protocolVout: 1, registryPaymentVout: 0,
  recordOrdinal: 0, firstEligibleBlockOffset: 1, firstEligibleTransactionIndex: 0,
});
assert.ok(pins);
const pinsV2 = normalizeExpandedLiquidityV2Pins({
  ...pins, txid: hash("21"), blockHeight: height - 3, blockHash: hash("ab"), firstEligibleBlockOffset: 2,
});
assert.ok(pinsV2);
const commitment = (model) => ({ model, payloadBytes: 9, sha256: hash("de") });
const payload = (blockHeight = height, atHash = blockHash) => ({
  bip141Witness: { model: "witness", required: "false" },
  blockAtomic: true, blockDescriptorCommitment: commitment("payload"),
  blockDescriptorModel: "descriptor", blockHash: atHash, blockHeight,
  blockTransactionCount: 3, closingNetworkValueQ8: "7", complete: true,
  expandedLiquidity: pins, expandedLiquidityV2: pinsV2, feeOnce: true, invalidZero: true, network: "livenet",
  transitionChainCommitment: commitment("canonical-work-amo-raw-transition-chain-sha256-v1"),
  transitionChainModel: "canonical-work-amo-raw-transition-chain-sha256-v1",
  workBatchV1: { active: true }, workMailBatchV1: { active: true },
  ...Object.fromEntries(LARGE.map((key) => [key, { large: key }])),
});

// A pool that returns the stored row, dropping exactly the keys the SQL drops.
function transitionReader(row) {
  const calls = [];
  const names = [
    "WORK_AMO_V5_ACTIVATION_HEIGHT", "WORK_AMO_V8_TOKEN_STATE_PREIMAGE_MODEL",
    "WORK_AMO_V8_BLOCK_SEQUENCER_MODEL", "WORK_AMO_V5_BLOCK_SEQUENCER_MODEL",
    "WORK_AMO_V5_STATE_COMMITMENT_MODEL", "WORK_AMO_V5_EVENT_SET_COMMITMENT_MODEL",
  ];
  const context = {
    ...Object.fromEntries(names.map((name) => [name, name])),
    WORK_AMO_V5_ACTIVATION_HEIGHT: 1,
    WORK_AMO_V5_RAW_TRANSITION_CHAIN_MODEL: "canonical-work-amo-raw-transition-chain-sha256-v1",
    WORK_AMO_V5_RAW_BLOCK_DESCRIPTOR_MODEL: "descriptor",
    WORK_AMO_V5_PAYLOAD_COMMITMENT_MODEL: "payload",
    WORK_AMO_V5_RAW_BIP141_WITNESS_MODEL: "witness",
    configuredWorkPrecisionV2ReaderPins: () => ({ activationHeight: 2 }),
    proofIndexWorkAmoV8ActivationLatch: async () => null,
    normalizedWorkAmoV5Bip141Witness: (value) => value,
    proofIndexPool: () => ({
      async query(sql, params) {
        calls.push({ sql, params });
        const dropped = sql.match(/stored\.payload - ARRAY\[([^\]]*)\]::text\[\] AS payload/u);
        const stored = structuredClone(row);
        for (const [, key] of dropped?.[1].matchAll(/'(\w+)'/gu) ?? []) {
          delete stored.payload[key];
        }
        return { rows: [stored] };
      },
    }),
  };
  const read = new vm.Script(`
    const WORK_AMO_BLOCK_TRANSITION_LARGE_STATES =
      ${constant(reader, "WORK_AMO_BLOCK_TRANSITION_LARGE_STATES")};
    ${source(reader, "workAmoBlockTransitionWithoutLargeStatesSql")}
    ${source(reader, "proofIndexWorkAmoBlockTransition")}
    proofIndexWorkAmoBlockTransition
  `).runInNewContext(context);
  return { calls, read };
}
const row = {
  block_height: height, block_hash: blockHash, previous_block_hash: hash("61"),
  work_token_state_model: "v8", payload: payload(),
};

test("the smaller read wraps the complete query and drops only the large states", async () => {
  const { calls, read } = transitionReader(row);
  const full = plain(await read("livenet", height, blockHash));
  const small = plain(await read("livenet", height, blockHash, { withoutLargeStates: true }));
  assert.deepEqual(plain(calls[1].params), plain(calls[0].params));
  assert.equal(calls[1].sql.split(calls[0].sql).length, 2, "same row selection, verbatim");
  assert.ok(full.payload.closingWorkProjection);
  for (const key of LARGE) delete full.payload[key];
  assert.deepEqual(small, full);

  // Every other column passes through under its own name, in the same order.
  const listed = calls[0].sql.slice(0, calls[0].sql.indexOf("FROM proof_indexer.work_amo_block_transitions"));
  const names = listed.split(/,\s*\n/u).map((column) =>
    column.match(/AS (\w+)\s*$/u)?.[1] ?? column.match(/transition\.(\w+)/u)[1]);
  const wrapped = calls[1].sql.slice(0, calls[1].sql.indexOf("stored.payload - ARRAY"));
  assert.deepEqual([...wrapped.matchAll(/stored\.(\w+),/gu)].map((match) => match[1]), names.slice(0, -1));
  assert.equal(names.at(-1), "payload");
});

test("a caller can keep the states it hashes, and only those", async () => {
  const { calls, read } = transitionReader(row);
  const keep = ["closingTokenState", "closingSufficientState"];
  const kept = plain(await read("livenet", height, blockHash,
    { withoutLargeStates: true, keepLargeStates: keep }));
  const want = plain(row.payload);
  for (const key of LARGE) if (!keep.includes(key)) delete want[key];
  assert.deepEqual(kept.payload, want);
  // Names come from the fixed list, never from the caller's text.
  await read("livenet", height, blockHash,
    { withoutLargeStates: true, keepLargeStates: ["x']; --", "blockHash"] });
  await read("livenet", height, blockHash, { withoutLargeStates: true });
  assert.equal(calls[1].sql, calls[2].sql);
});

test("the pending check proves the same closing token commitment", async () => {
  const token = { model: "commitment", payloadBytes: 9, sha256: hash("cd") };
  const transition = {
    blockHeight: height, blockHash, complete: true, model: "sequencer", workTokenStateModel: "token",
    payload: { closingTokenState: { exact: true }, closingSufficientState: { tokenStateCommitment: token } },
  };
  const commit = (change = () => {}) => {
    const stored = structuredClone(transition);
    change(stored);
    return run("pendingWorkVerifierStageConfirmedTransitionCommitment", {
      WORK_AMO_V8_BLOCK_SEQUENCER_MODEL: "sequencer",
      WORK_AMO_V8_TOKEN_STATE_PREIMAGE_MODEL: "token",
      WORK_AMO_V5_PAYLOAD_COMMITMENT_MODEL: "commitment",
      workAmoV8CanonicalTokenStateCommitment: (state) => {
        if (state?.exact !== true) throw new Error("not exact");
        return token;
      },
      pendingWorkVerifierStageError: (code) => new Error(code),
      proofIndexWorkAmoBlockTransition: async (network, at, atHash, options) => {
        assert.deepEqual([network, at, atHash, plain(options)], ["livenet", height, blockHash, {
          withoutLargeStates: true, keepLargeStates: ["closingTokenState", "closingSufficientState"],
        }]);
        const dropped = LARGE.filter((key) => !options.keepLargeStates.includes(key));
        return { ...stored, payload: new Proxy(stored.payload, { get(target, key) {
          assert.equal(dropped.includes(key), false, `reads ${String(key)}`);
          return target[key];
        } }) };
      },
    })("livenet", { height, blockHash });
  };
  assert.deepEqual(plain(await commit()), token);
  for (const change of [
    (value) => { value.payload.closingTokenState.exact = false; },
    (value) => { delete value.payload.closingTokenState; },
    (value) => { delete value.payload.closingSufficientState; },
    (value) => { value.payload.closingSufficientState.tokenStateCommitment.sha256 = hash("ce"); },
    (value) => { value.payload.closingSufficientState.tokenStateCommitment.payloadBytes = 8; },
    (value) => { value.blockHash = hash("99"); },
    (value) => { value.complete = false; },
  ]) {
    await assert.rejects(commit(change), /PENDING_WORK_STAGE_BASE_UNAVAILABLE/u);
  }
});

test("a missing or malformed block is still refused by the smaller read", async () => {
  const options = { withoutLargeStates: true };
  assert.equal(await transitionReader(row).read("livenet", height, "bad", options), null);
  for (const key of ["transitionChainCommitment", "blockDescriptorCommitment", "bip141Witness", "blockTransactionCount"]) {
    const changed = structuredClone(row);
    delete changed.payload[key];
    assert.equal(await transitionReader(changed).read("livenet", height, blockHash, options), null, key);
  }
});

// Fails as soon as a check touches a state that the smaller read leaves out.
const guarded = (transition) => ({
  ...transition,
  payload: new Proxy(transition.payload, {
    get(target, key) {
      assert.equal(LARGE.includes(key), false, `reads ${String(key)}`);
      return target[key];
    },
  }),
});

const first = { height: height - 1, blockHash: hash("61") };
const larger = [
  { declaration: pins, key: "expandedLiquidity", matches: expandedLiquidityTransitionMatches,
    readiness: expandedLiquidityReadiness },
  { declaration: pinsV2, key: "expandedLiquidityV2", matches: expandedLiquidityV2TransitionMatches,
    readiness: expandedLiquidityV2Readiness },
];
test("the Expanded Liquidity checks need none of the states left out", async () => {
  const records = new Map([
    [first.height, { payload: payload(first.height, first.blockHash) }],
    [height, { payload: payload() }],
  ]);
  for (const { declaration, key, matches, readiness } of larger) {
    const run = (change = () => {}) => {
      const stored = structuredClone([...records]);
      change(new Map(stored));
      const byHeight = new Map(stored);
      return readiness({
        declaration, tipHeight: height, tipHash: blockHash,
        baseAdmissionReady: true, writesEnabled: true,
        readCanonicalHash: async () => first.blockHash,
        readTransition: async (at) => guarded(byHeight.get(at)),
        readSchema: async () => true,
        readTip: async () => ({ height, blockHash }),
      });
    };
    const ready = await run();
    assert.equal(ready.replayReady, true, key);
    assert.equal(ready.listingWritesEnabled, true, key);
    for (const at of [first.height, height]) {
      for (const change of [
        (body) => { body[key].txid = hash("12"); },
        (body) => { body.transitionChainCommitment.sha256 = "bad"; },
        (body) => { body.blockHash = hash("99"); },
        (body) => { body.complete = false; },
      ]) {
        const refused = await run((byHeight) => change(byHeight.get(at).payload));
        assert.equal(refused.replayReady, false, key);
        assert.equal(refused.listingWritesEnabled, false, key);
      }
      // The other size's declaration has no say in this one.
      const other = larger.find((size) => size.key !== key).key;
      const apart = await run((byHeight) => { delete byHeight.get(at).payload[other]; });
      assert.equal(apart.listingWritesEnabled, true, key);
    }
    assert.equal(matches(guarded({ payload: payload() }), declaration, height, blockHash), true, key);
  }
});

const run = (name, dependencies) => new vm.Script(`${source(api, name)}; ${name}`)
  .runInNewContext(dependencies);

test("one status reads each sealed block once for every larger size", async () => {
  const reads = [];
  const status = (declarationV2) => {
    reads.length = 0;
    return run("expandedLiquidityMetadata", {
      EXPANDED_LIQUIDITY_V2_MODEL, HEALTH_CHECK_TIMEOUT_MS: 1_000,
      expandedLiquidityReadiness, expandedLiquidityV2Readiness,
      process: { env: { WORK_AMO_EXPANDED_LIQUIDITY_WRITES_ENABLED: "1", WORK_AMO_TIER_2500000_WRITES_ENABLED: "1" } },
      configuredExpandedLiquidityDeclaration: () => pins,
      configuredExpandedLiquidityV2Declaration: () => declarationV2,
      expandedLiquidityReplayContext: async () => pins,
      sharedExpandedLiquidityV2Boundary: async () => { reads.push("declaration-v2"); return pinsV2; },
      proofIndexWorkAmoExpandedLiquiditySchemaReady: async () => { reads.push("schema"); return true; },
      proofIndexWorkAmoExpandedLiquidityV2SchemaReady: async () => { reads.push("schema-v2"); return true; },
      payloadWithFallbackAfterMs: (promise) => promise,
      exactCoreTipFromBlockchainInfo: (value) => value,
      bitcoinRpc: async (method) => method === "getblockhash" ? { result: first.blockHash } : { height, blockHash },
      proofIndexWorkAmoBlockTransition: async (network, at, atHash, options) => {
        assert.deepEqual([network, plain(options)], ["livenet", { withoutLargeStates: true }]);
        reads.push(`${at}:${atHash}`);
        return guarded({ payload: payload(at, atHash) });
      },
    })("livenet", height, blockHash, true);
  };
  const blocks = [`${first.height}:${first.blockHash}`, `${height}:${blockHash}`];
  const both = await status(pinsV2);
  assert.equal(both.expandedLiquidity.listingWritesEnabled, true);
  assert.equal(both.expandedLiquidityV2.listingWritesEnabled, true);
  assert.deepEqual([...reads].sort(), [...blocks, "declaration-v2", "schema", "schema-v2"]);
  // Without a second declaration nothing is read on its behalf.
  const alone = await status(undefined);
  assert.equal(alone.expandedLiquidity.listingWritesEnabled, true);
  assert.equal(alone.expandedLiquidityV2.listingWritesEnabled, false);
  assert.equal(alone.expandedLiquidityV2.reasonCode, "work-amo-expanded-liquidity-v2-declaration-unavailable");
  assert.deepEqual([...reads].sort(), [...blocks, "schema"]);
});

test("both batch statuses and the pending checkpoint use the smaller read as before", async () => {
  const tip = { height, blockHash };
  for (const [name, prefix, key, config] of [
    ["workBatchMetadata", "workBatch", "workBatchV1", "WORK_BATCH_CONFIGURATION"],
    ["workMailBatchMetadata", "workMailBatch", "workMailBatchV1", "WORK_MAIL_BATCH_CONFIGURATION"],
  ]) {
    const activation = {
      active: true, declaration: { txid: hash("11") }, evidenceCommitment: { sha256: hash("22") },
    };
    const configuration = { requested: true, pins: { activationHeight: height - 1 } };
    const status = (persisted) => run(name, {
      [config]: configuration,
      [`${prefix}ReadConfiguration`]: async () => configuration,
      [`${prefix}ReplayContext`]: async () => activation,
      [`${prefix}PublicStatus`]: (value) => value,
      bitcoinRpc: async () => ({}),
      exactCoreTipFromBlockchainInfo: () => tip,
      workAmoV8Metadata: async (network, options) => {
        // A batch never lists anything, so it does not wait for the larger sizes.
        assert.deepEqual([network, plain(options)], ["livenet", { force: true, includeExpandedLiquidity: false }]);
        return { protocolReady: true, evidenceComplete: true, indexReady: true,
          tipHeight: height, tipHash: blockHash, writeAdmission: true };
      },
      proofIndexWorkAmoBlockTransition: async (network, at, atHash, options) => {
        assert.deepEqual([network, at, atHash, plain(options)],
          ["livenet", height, blockHash, { withoutLargeStates: true }]);
        return guarded({ payload: { ...payload(), [key]: persisted } });
      },
    })("livenet");
    const ready = await status(activation);
    assert.equal(ready.replayReady, true, name);
    assert.equal(ready.exactTipReady, true, name);
    assert.equal(ready.reasonCode, null, name);
    for (const persisted of [undefined, { ...activation, evidenceCommitment: { sha256: hash("23") } },
      { ...activation, declaration: { txid: hash("12") } }]) {
      assert.equal((await status(persisted)).replayReady, false, name);
    }
  }

  let checkpointReads = 0;
  const checkpoint = (body) => run("pendingExpandedLiquidityCheckpoint", {
    normalizeExpandedLiquidityPins, expandedLiquidityTransitionMatches,
    normalizeExpandedLiquidityV2Pins, expandedLiquidityV2TransitionMatches, expandedLiquidityV2FirstHeight,
    exactCoreTipFromBlockchainInfo: () => tip,
    bitcoinRpc: async () => ({}),
    canonicalNonNegativeIntegerText: String,
    configuredExpandedLiquidityDeclaration: () => null,
    configuredExpandedLiquidityV2Declaration: () => undefined,
    proofIndexWorkAmoBlockTransition: async (network, at, atHash, options) => {
      checkpointReads += 1;
      assert.deepEqual(plain(options), { withoutLargeStates: true });
      return guarded({ blockHeight: at, blockHash: atHash, payload: body });
    },
  })("livenet", tip);
  assert.deepEqual(plain(await checkpoint(payload())), {
    networkValueQ8: "7",
    expandedLiquidity: { verified: true, beforeBoundary: false },
    expandedLiquidityV2: { verified: true, beforeBoundary: false, undeclared: false },
  });
  assert.equal(checkpointReads, 1);
  const incomplete = await checkpoint({ ...payload(), complete: false });
  const { expandedLiquidityV2: _none, ...withoutV2 } = payload();
  const undeclared = await checkpoint(withoutV2);
  for (const { key } of larger) assert.equal(incomplete[key].verified, false, key);
  assert.equal(undeclared.expandedLiquidity.verified, true);
  assert.deepEqual(plain(undeclared.expandedLiquidityV2), { verified: false, beforeBoundary: false, undeclared: true });
});

test("every smaller read keeps the large states its caller uses", () => {
  const callers = [];
  for (const [ast, name] of [[api, "api"], [reader, "reader"]]) {
    for (const node of ast.statements) {
      if (!ts.isFunctionDeclaration(node)) continue;
      const text = node.getText(ast);
      if (!text.includes("withoutLargeStates: true")) continue;
      callers.push(node.name.text);
      const kept = text.match(/keepLargeStates: \[([^\]]*)\]/u)?.[1] ?? "";
      const body = text.replace(/keepLargeStates: \[[^\]]*\]/u, "");
      for (const key of LARGE) {
        assert.equal(body.includes(key), kept.includes(`"${key}"`), `${name} ${node.name.text} ${key}`);
      }
    }
  }
  assert.deepEqual(callers.sort(), [
    "expandedLiquidityMetadata",
    "pendingExpandedLiquidityCheckpoint",
    "pendingWorkVerifierStageConfirmedTransitionCommitment",
    "workBatchMetadata",
    "workMailBatchMetadata",
  ]);
});
