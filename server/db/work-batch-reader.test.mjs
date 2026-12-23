import { checkExpandedBatchFamily } from "../../tests/fixtures/expandedBatchParent.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { createHash } from "node:crypto";
import { resolveWorkBatchReadConfiguration } from "../work-batch-runtime.mjs";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { payments, script } from "bitcoinjs-lib";
import { buildWorkBatchPayload, parseWorkBatchPayload, WORK_BATCH_TOKEN_ID } from "../../src/shared/protocol/workBatch.mjs";
import { workBatchDeclarationCommitment, WORK_BATCH_DECLARATION_ORDER_COMPATIBILITY, WORK_BATCH_MIN_DECLARATION_BLOCK_HEIGHT, normalizeWorkBatchDeclarationPins, WORK_BATCH_DECLARATION_COMMITMENT_MODEL, workBatchActivationMarkerFromTransition } from "../work-batch-declaration.mjs";
import { readWorkBatchDiscoveryCheckpoint, assertCanonicalWorkBatchChild, verifiedWorkBatchEventIds as verifiedWorkBatchEventIdsUnkeyed, withSharedWorkBatchEvidence, readWorkBatchDeclarationCandidates, readWorkBatchActivationMarker, assertNoSealedWorkBatchAuthority } from "./work-batch-reader.mjs";
import { rowsWithCanonicalTransferFees as rowsWithCanonicalTransferFeesUnkeyed } from "./proof-index-reader.mjs";

// The readers name each requested family with one indexed key read before
// reading its evidence. These fakes answer that read from the rows the test
// passes in, keyed by the family position each row's payload declares, and
// forward every other query unchanged to the same fake database object.
const familyKeyPools = new WeakMap();
const familyKeyed = (pool, rows) => {
  if (!pool || typeof pool.query !== "function") return pool;
  let entry = familyKeyPools.get(pool);
  if (!entry) {
    const keys = new Map(), query = pool.query;
    entry = { keys };
    pool.query = async (sql, args) => /_family_keys \*\//u.test(sql)
      ? { rows: args[1].filter(id => keys.has(Number(id))).sort((a, b) => Number(a) - Number(b))
        .map(id => ({ event_id: id, ...keys.get(Number(id)) })) }
      : query.call(pool, sql, args);
    familyKeyPools.set(pool, entry);
  }
  // A parent row declares no position of its own; it takes the one container
  // its children name in the same transaction, when that container is unique.
  const list = Array.isArray(rows) ? rows : [];
  const keyOf = row => {
    const value = row?.payload ?? {}, position = value.containerPosition ?? value.position;
    return position && { txid: value.txid ?? row?.txid, block_height: position.blockHeight,
      block_index: position.blockTransactionIndex, op_return_vout: position.protocolVout };
  };
  const containers = new Map();
  for (const row of list) {
    const key = keyOf(row);
    if (key) containers.set(key.txid, [...new Set([...(containers.get(key.txid) ?? []), JSON.stringify(key)])]);
  }
  for (const row of list) {
    const txid = row?.payload?.txid ?? row?.txid, named = containers.get(txid);
    const key = keyOf(row) ?? (named?.length === 1 ? JSON.parse(named[0]) : { txid });
    entry.keys.set(Number(row?.event_id), key);
  }
  return pool;
};
const verifiedWorkBatchEventIds = (pool, rows, ...rest) => verifiedWorkBatchEventIdsUnkeyed(familyKeyed(pool, rows), rows, ...rest);
const rowsWithCanonicalTransferFees = (pool, rows, ...rest) => rowsWithCanonicalTransferFeesUnkeyed(familyKeyed(pool, rows), rows, ...rest);

function fixture(recipientCount = 2) {
  const receiver = n => {
    const hash = Buffer.alloc(20); hash.writeUInt32BE(n, 16);
    return payments.p2pkh({ hash }).address;
  };
  const senderAddress = receiver(3), txid = "a".repeat(64);
  const wire = buildWorkBatchPayload(Array.from({ length: recipientCount }, (_, index) =>
    [receiver(index + 1), index === 1 ? "20000000000000001" : String(index + 1)]));
  const batch = parseWorkBatchPayload(wire);
  const parentPosition = { blockHeight: 1_000_001, blockHash: "b".repeat(64), blockTransactionIndex: 3, protocolVout: 1, recordOrdinal: 0 };
  const commitment = { model: "canonical-work-amo-raw-transition-chain-sha256-v1", payloadBytes: 100, sha256: "c".repeat(64) };
  const batchPayloadCommitment = { model: "canonical-work-amo-v5-payload-sha256-v1", payloadBytes: wire.length, sha256: "d".repeat(64) };
  const derived = batch.recipients.map((recipient, index) => ({
    ...recipient, senderAddress, tokenId: WORK_BATCH_TOKEN_ID, amountStorageModel: "work-subatoms-v2",
    amountVersion: "batch1", transferVersion: "batch1", batchRecipientIndex: index,
    batchRecipientCount: batch.recipientCount, batchTotalAmountSubatoms: batch.totalAmountSubatoms,
    batchPayloadCommitment, kind: "token-transfer", paidSats: 0, registryMutationFeeSats: 0,
    chargesTransactionFee: false, claimsEconomicOutputs: false, economicDelta: false, rawCandidate: false,
    containerPosition: parentPosition, projectionPosition: { ...parentPosition, recordOrdinal: index + 1 },
    parentTransitionChainCommitmentAfter: commitment, derivedId: txid + ":" + (index + 1), derivedIndex: index,
  }));
  const output = { amountSubatoms: batch.totalAmountSubatoms, totalAmountSubatoms: batch.totalAmountSubatoms,
    recipientCount: batch.recipientCount, recipients: batch.recipients, batchPayloadCommitment,
    projection: { kind: "token-transfer-batch" } };
  const record = { derived, rawCandidate: true, outcome: { kind: "pwt1-valid", semanticKind: "token-transfer-batch", valid: true },
    output, position: parentPosition, txid, transitionChainCommitmentAfter: commitment };
  const parent = { kind: "token-transfer-batch", protocol: "pwt1", valid: true, confirmed: true,
    _workAmoV5ReplayBound: true, workAmoV5RawCandidate: true, payload: wire, senderAddress, txid,
    workAmoV5ReplayOutput: output };
  const children = derived.map((descriptor, index) => ({ ...descriptor,
    position: descriptor.projectionPosition, derived: true, txid, protocol: "pwt1",
    valid: true, confirmed: true, _workAmoV5ReplayBound: true, workAmoV5RawCandidate: false,
    workAmoV5ReplayOutcome: { kind: "pwt1-valid", valid: true },
    workAmoV5ReplayRawWitness: { model: "canonical-work-amo-v5-derived-child-v1", descriptor,
      parentPosition, parentProtocol: "pwt1" },
  }));
  const evidence = { parent_event_id: "10", parent_payload: parent, parent_records: [record],
    carrier_output: { value: 0, scriptpubkey: Buffer.from(script.compile([106, Buffer.from(wire)])).toString("hex") },
    siblings: children.map((payload, index) => ({ event_id: String(11 + index), payload, position: payload.position })),
  };
  return { parent, children, evidence, rows: children.map((payload, index) => ({ event_id: 11 + index, payload })) };
}

function indexedBatchFixture() {
  const f = fixture();
  // The writer stores this provenance on every event. The parent-evidence
  // SELECT returns those exact payloads, before display normalization.
  f.parent.indexedFrom = "token-transfer-batches";
  for (const payload of f.children) payload.indexedFrom = "token-transfers";
  f.rows = [{ event_id: 10, status: "confirmed", payload: f.parent },
    ...f.rows.map(row => ({ ...row, status: "confirmed" }))];
  return f;
}

async function measuredBatchReader() {
  const url = new URL("./work-batch-reader.mjs", import.meta.url);
  const source = readFileSync(url, "utf8")
    .replace(/from "(\.[^"]+)"/gu, (_match, path) => `from ${JSON.stringify(new URL(path, url).href)}`)
    .replace("parseWorkBatchPayload,", "parseWorkBatchPayload as originalParseWorkBatchPayload,") + `
      let countedBatchParses = 0;
      function parseWorkBatchPayload(...args) { countedBatchParses++; return originalParseWorkBatchPayload(...args); }
      export function batchParseCount() { return countedBatchParses; }
    `;
  return import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);
}

test("transfer-fee caller qualifies exact indexed batch parent and children before display normalization", async () => {
  for (const indexes of [[0, 1, 2], [0], [1]]) {
    const f = indexedBatchFixture();
    const rows = indexes.map(index => structuredClone(f.rows[index]));
    const before = JSON.stringify({ rows, evidence: f.evidence });
    let calls = 0;
    const pool = { query: async (sql, args) => {
      calls++;
      assert.match(sql, /canonical_work_batch_parent_evidence/u);
      assert.deepEqual(args, ["livenet", [Math.min(...rows.map(row => row.event_id))]], "one id names the whole family");
      return { rows: [f.evidence] };
    } };
    const result = await rowsWithCanonicalTransferFees(pool, rows, "livenet");
    assert.equal(calls, 1, "even a parent-only or single-child request qualifies the whole family");
    assert.equal(result, rows);
    assert.equal(JSON.stringify({ rows, evidence: f.evidence }), before);
    assert.ok(result.every(row => row.payload.indexedFrom ===
      (row.payload.kind === "token-transfer-batch" ? "token-transfer-batches" : "token-transfers")));
    assert.ok(result.filter(row => row.payload.kind === "token-transfer").every(row => row.payload.paidSats === 0));
  }
});

test("transfer-fee caller still rejects indexed payload tampering and incomplete batch siblings", async () => {
  for (const mutate of [
    ({ rows }) => { rows[0].payload.indexedFrom = "different-provenance"; },
    ({ rows }) => { rows[1].payload.indexedFrom = "different-provenance"; },
    ({ rows }) => { rows[1].payload.amountSubatoms = "2"; },
    ({ rows }) => { rows[0].payload.senderAddress = rows[1].payload.recipientAddress; },
    ({ evidence }) => { evidence.siblings.pop(); },
    ({ evidence }) => { evidence.siblings[1].payload.paidSats = 546; },
  ]) {
    const f = indexedBatchFixture();
    const input = { rows: structuredClone(f.rows), evidence: structuredClone(f.evidence) };
    mutate(input);
    await assert.rejects(() => rowsWithCanonicalTransferFees({ query: async () => ({ rows: [input.evidence] }) },
      input.rows, "livenet"), /Canonical WORK batch/u);
  }
  const f = indexedBatchFixture();
  f.evidence.siblings.pop();
  await assert.rejects(() => rowsWithCanonicalTransferFees({ query: async () => ({ rows: [f.evidence] }) },
    [f.rows[0]], "livenet"), /recipient set is incomplete/u);
});

test("indexed batch qualification preserves generic transfer fee recovery in the same result page", async () => {
  const f = indexedBatchFixture();
  const tokenId = "e".repeat(64), txid = "f".repeat(64);
  const senderAddress = f.parent.senderAddress, recipientAddress = f.children[0].recipientAddress;
  const registryAddress = payments.p2pkh({ hash: Buffer.alloc(20, 9) }).address;
  const position = { ...f.children[0].containerPosition, blockTransactionIndex: 4, recordOrdinal: 0 };
  const payload = `pwt1:send:${tokenId}:7:${recipientAddress}`;
  const generic = { event_id: 20, status: "confirmed", payload: {
    indexedFrom: "canonical-raw-block-replay", network: "livenet", txid, tokenId, amount: "7",
    protocol: "pwt1", kind: "token-transfer", confirmed: true, valid: true,
    _workAmoV5ReplayBound: true, workAmoV5RawCandidate: true,
    workAmoV5ReplayOutcome: { kind: "pwt1-valid", valid: true, reasonCode: "" },
    position, payload, senderAddress, recipientAddress,
  } };
  const projection = { txid, tokenId, amount: "7", position, protocol: "pwt1", kind: "token-transfer",
    valid: true, senderAddress, recipientAddress,
    parsed: { kind: "send", tokenId, amount: "7", recipientAddress, payload } };
  const evidence = { event_id: 20, network: "livenet", txid, token_id: tokenId, registry_address: registryAddress,
    block_hash: position.blockHash, block_height: position.blockHeight, block_index: position.blockTransactionIndex,
    op_return_vout: position.protocolVout, record_ordinal: 0, raw_txid: txid,
    raw_marker: { network: "livenet", blockHash: position.blockHash, height: position.blockHeight,
      blockIndex: position.blockTransactionIndex },
    carrier_output: { value: 0, scriptpubkey: Buffer.from(script.compile([106, Buffer.from(payload)])).toString("hex") },
    outputs: [{ vout: 0, address: registryAddress, value_sats: "546" }],
    traces: [{ kind: "protocol-record", valid: true, reasonCode: "", txid, position,
      output: { projection }, transitionChainCommitmentAfter: f.evidence.parent_records[0].transitionChainCommitmentAfter,
      stateDelta: { baseContributions: [{ field: "tokenTransferFlowSats", value: "546" }],
        economicOutputs: [{ role: "pwt-token-registry", vout: 0, address: registryAddress,
          outputSats: "546", attributedSats: "546" }] } }],
  };
  const rows = [...f.rows, generic];
  const before = JSON.stringify(rows);
  const calls = [];
  const pool = { query: async (sql, args) => {
    if (sql.includes("canonical_work_batch_parent_evidence")) {
      calls.push("batch"); assert.deepEqual(args, ["livenet", [10]]);
      return { rows: [f.evidence] };
    }
    assert.match(sql, /canonical_transfer_registry_attribution/u);
    calls.push("generic"); assert.deepEqual(args, ["livenet", [20]]);
    return { rows: [evidence] };
  } };
  const result = await rowsWithCanonicalTransferFees(pool, rows, "livenet");
  assert.deepEqual(calls, ["batch", "generic"]);
  assert.equal(JSON.stringify(rows), before, "stored rows remain untouched");
  for (let index = 0; index < 3; index++) assert.equal(result[index], rows[index]);
  assert.equal(result[3].payload.paidSats, 546);
  assert.equal(result[3].payload.registryMutationFeeSats, 546);
  assert.equal(result[3].payload.registryAddress, registryAddress);
  assert.equal(Object.hasOwn(result[3].payload, "indexedFrom"), false, "generic display projection remains normalized");
  evidence.traces[0].stateDelta.baseContributions[0].value = "1092";
  await assert.rejects(() => rowsWithCanonicalTransferFees(pool, rows, "livenet"), /registry attribution/u);
});

test("confirmed batch receipts require exact accepted descriptor, position and zero economic delta", () => {
  const f = fixture();
  assert.equal(assertCanonicalWorkBatchChild(f.children[0], { ...f.evidence, child_position: f.children[0].position }), true);
  for (const mutate of [
    item => { item.amountSubatoms = "2"; }, item => { item.batchRecipientIndex = 1; },
    item => { item.rawCandidate = true; }, item => { item.economicDelta = true; },
    item => { item.paidSats = 546; }, item => { item.minerFeeSats = 1; },
    item => { item.parentTransitionChainCommitmentAfter.sha256 = "e".repeat(64); },
    item => { item.position.recordOrdinal = 2; }, item => { item.workAmoV5ReplayRawWitness.descriptor.amountSubatoms = "2"; },
  ]) {
    const child = structuredClone(f.children[0]); mutate(child);
    assert.throws(() => assertCanonicalWorkBatchChild(child, { ...f.evidence, child_position: f.children[0].position }));
  }
  const wrongEvidence = structuredClone(f.evidence); wrongEvidence.parent_records[0].output.recipients[0].amountSubatoms = "2";
  assert.throws(() => assertCanonicalWorkBatchChild(f.children[0], { ...wrongEvidence, child_position: f.children[0].position }));
});

test("read qualification verifies every sibling even when only the parent or one recipient is requested", async () => {
  const f = fixture();
  const pool = { query: async (sql, params) => {
    assert.match(sql, /canonical_work_batch_parent_evidence/u);
    assert.equal(params[0], "livenet");
    return { rows: [f.evidence] };
  } };
  assert.deepEqual([...await verifiedWorkBatchEventIds(pool, f.rows, "livenet")], [11, 12]);
  assert.deepEqual([...await verifiedWorkBatchEventIds(pool, [{ event_id: 10, payload: f.parent }], "livenet")], [10]);
  for (const mutate of [
    evidence => { evidence.siblings.pop(); }, evidence => { evidence.siblings = []; },
    evidence => { evidence.siblings[1].payload.batchRecipientIndex = 0; },
    evidence => { evidence.siblings[1].position.recordOrdinal = 1; },
  ]) {
    const evidence = structuredClone(f.evidence); mutate(evidence);
    await assert.rejects(() => verifiedWorkBatchEventIds({ query: async () => ({ rows: [evidence] }) }, f.rows.slice(0, 1), "livenet"));
  }
  await assert.rejects(() => verifiedWorkBatchEventIds({ query: async () => ({ rows: [] }) }, f.rows, "livenet"));
  await assert.rejects(() => verifiedWorkBatchEventIds(pool, f.rows, "testnet"));
});

test("256-recipient read qualifies one complete family across chunks without mutating inputs", async () => {
  // JSON materialization matches PostgreSQL rather than sharing fixture objects
  // that would hide repeated deep comparisons behind reference equality.
  const f = JSON.parse(JSON.stringify(fixture(256)));
  const measured = await measuredBatchReader();
  const rows = structuredClone([{ event_id: 10, payload: f.parent }, ...f.rows]);
  const before = JSON.stringify({ rows, evidence: f.evidence });
  let queries = 0;
  const pool = { query: async (sql, parameters) => {
    queries++;
    assert.match(sql, /canonical_work_batch_parent_evidence/u);
    assert.deepEqual(parameters, ["livenet", [rows[0].event_id]]);
    return { rows: [f.evidence] };
  } };
  assert.deepEqual([...await measured.verifiedWorkBatchEventIds(familyKeyed(pool, rows), rows, "livenet")], rows.map(row => row.event_id));
  assert.equal(queries, 1);
  assert.equal(measured.batchParseCount(), 1, "the complete carrier is decoded and parsed once per qualified family");
  assert.equal(JSON.stringify({ rows, evidence: f.evidence }), before);
});

test("qualified families still reject a forged requested payload in a later chunk", async () => {
  const f = fixture(256);
  for (const index of [100, 200, 255]) {
    const rows = structuredClone(f.rows);
    rows[index].payload.amountSubatoms = "999";
    let queries = 0;
    await assert.rejects(() => verifiedWorkBatchEventIds({ query: async () => {
      queries++; return { rows: [f.evidence] };
    } }, rows, "livenet"), /read differs from its accepted parent/u);
    assert.equal(queries, 1);
  }
});

test("requested batch identities are unique across chunk boundaries before any evidence query", async () => {
  const f = fixture(256);
  for (const id of [f.rows[0].event_id, 0, Number.MAX_SAFE_INTEGER + 1]) {
    const rows = structuredClone(f.rows);
    rows[200].event_id = id;
    let queries = 0;
    await assert.rejects(() => verifiedWorkBatchEventIds({ query: async () => {
      queries++; return { rows: [f.evidence] };
    } }, rows, "livenet"), /no unique event identity/u);
    assert.equal(queries, 0);
  }
});

test("complete family qualification is not reused across independent reads", async () => {
  const f = fixture(256);
  let queries = 0;
  const pool = { query: async () => {
    queries++; return { rows: [f.evidence] };
  } };
  assert.equal((await verifiedWorkBatchEventIds(pool, f.rows, "livenet")).size, 256);
  f.evidence.siblings[255].payload.minerFeeSats = 1;
  await assert.rejects(() => verifiedWorkBatchEventIds(pool, f.rows.slice(0, 1), "livenet"), /exact accepted parent descriptor/u);
  assert.equal(queries, 2);
});

test("a parent-only request rejects every invalid full-family boundary at 256 recipients", async () => {
  const original = fixture(256);
  for (const mutate of [
    evidence => { evidence.siblings.pop(); },
    evidence => { evidence.siblings[255].position.recordOrdinal = 255; },
    evidence => { evidence.siblings[255].payload.batchRecipientIndex = 254; },
    evidence => { evidence.siblings[255].payload.workAmoV5ReplayRawWitness.descriptor.amountSubatoms = "999"; },
    evidence => { evidence.siblings[255].payload.registryMutationFeeSats = 546; },
    evidence => { evidence.siblings[255].event_id = evidence.siblings[0].event_id; },
  ]) {
    const evidence = structuredClone(original.evidence); mutate(evidence);
    await assert.rejects(() => verifiedWorkBatchEventIds({ query: async () => ({ rows: [evidence] }) },
      [{ event_id: 10, payload: original.parent }], "livenet"), /Canonical WORK batch/u);
  }
});

test("standalone and family reads both reject every shared parent and carrier guard", async () => {
  for (const mutate of [
    evidence => { evidence.carrier_output.scriptpubkey = "6a01ff"; },
    evidence => { evidence.parent_payload.kind = "token-transfer"; },
    evidence => { evidence.parent_payload.protocol = "other"; },
    evidence => { evidence.parent_payload.valid = false; },
    evidence => { evidence.parent_payload.confirmed = false; },
    evidence => { evidence.parent_payload._workAmoV5ReplayBound = false; },
    evidence => { evidence.parent_payload.workAmoV5RawCandidate = false; },
    evidence => { evidence.parent_payload.payload += "x"; },
    evidence => { evidence.parent_records = []; },
    evidence => { evidence.parent_records.push(structuredClone(evidence.parent_records[0])); },
    evidence => { evidence.parent_records[0].rawCandidate = false; },
    evidence => { evidence.parent_records[0].outcome.valid = false; },
    evidence => { evidence.parent_records[0].outcome.kind = "invalid"; },
    evidence => { evidence.parent_records[0].outcome.semanticKind = "token-transfer"; },
    evidence => { evidence.parent_records[0].output.projection.kind = "token-transfer"; },
    evidence => { evidence.parent_records[0].derived.pop(); },
    evidence => { evidence.parent_records[0].txid = "f".repeat(64); },
    evidence => { evidence.parent_records[0].position.recordOrdinal = 1; },
    evidence => { evidence.parent_records[0].transitionChainCommitmentAfter.model = "invalid"; },
    evidence => { evidence.parent_records[0].transitionChainCommitmentAfter.payloadBytes = 0; },
    evidence => { evidence.parent_records[0].transitionChainCommitmentAfter.sha256 = "invalid"; },
    evidence => { evidence.parent_payload.workAmoV5ReplayOutput = {}; },
    evidence => { evidence.parent_records[0].output.amountSubatoms = "1"; },
    evidence => { evidence.parent_records[0].output.totalAmountSubatoms = "1"; },
    evidence => { evidence.parent_records[0].output.recipientCount = 1; },
    evidence => { evidence.parent_records[0].output.recipients[1].amountSubatoms = "1"; },
  ]) {
    const f = fixture();
    const evidence = structuredClone(f.evidence); mutate(evidence);
    assert.throws(() => assertCanonicalWorkBatchChild(f.children[0], {
      ...evidence, child_position: f.children[0].position,
    }), /exact accepted parent descriptor/u);
    await assert.rejects(() => verifiedWorkBatchEventIds({ query: async () => ({ rows: [evidence] }) },
      f.rows.slice(0, 1), "livenet"), /Canonical WORK batch/u);
  }
});

test("declaration discovery uses complete historical coverage and reports truncation", async () => {
  const hash = "b".repeat(64), commitment = workBatchDeclarationCommitment();
  const f = discoveryFixture({ coverageHeight: 1_000_050 });
  const base = f.row;
  let calls = 0;
  const pool = { query: async (sql, params) => {
    if (sql.includes("work_batch_discovery_state")) return { rows: [f.state] };
    calls++;
    assert.match(sql, /checkpoint.height <= coverage.height/u);
    assert.doesNotMatch(sql, /JOIN proof_indexer.tx_inputs/u);
    assert.equal(params[1], commitment.protocolRecord);
    assert.equal(params[4], Buffer.from(commitment.protocolRecord).toString("hex"));
    assert.equal(params[6], 2);
    assert.equal(params[15], WORK_BATCH_MIN_DECLARATION_BLOCK_HEIGHT);
    assert.deepEqual(params.slice(17), [WORK_BATCH_DECLARATION_ORDER_COMPATIBILITY.txid, 2, 1, 0]);
    assert.match(sql, /tx.block_height >= \$16/u);
    return { rows: [0, 1].map(index => ({ ...base, txid: String(index + 1).repeat(64), block_height: 1_000_000,
      block_hash: hash, block_index: index, protocol_vout: 1, record_ordinal: 0, registry_payment_vout: 0 })) };
  } };
  const result = await readWorkBatchDeclarationCandidates(pool, "livenet", { expectedTipHeight: 1_000_000, expectedTipHash: hash, limit: 1 });
  assert.equal(result.complete, false); assert.equal(result.overflow, true); assert.equal(result.candidates.length, 1);
  assert.equal(result.scan.indexedThroughBlock, 1_000_000); assert.equal(result.scan.coverageIndexedThroughBlock, 1_000_050);
  assert.equal(await readWorkBatchDeclarationCandidates(pool, "testnet", { expectedTipHeight: 1_000_000, expectedTipHash: hash }), null);
  assert.equal(calls, 1);
});

test("activation marker absence differs from corrupt, orphaned or unsealed persisted authority", async () => {
  const declaration = normalizeWorkBatchDeclarationPins({ txid: "a".repeat(64), blockHeight: 1_000_000,
    blockHash: "b".repeat(64), blockTransactionIndex: 1, protocolVout: 1, recordOrdinal: 0,
    registryPaymentVout: 0, activationHeight: 1_000_001 });
  const context = { activationHeight: declaration.activationHeight, declaration,
    evidenceCommitment: { model: WORK_BATCH_DECLARATION_COMMITMENT_MODEL, payloadBytes: 100, sha256: "c".repeat(64) } };
  const transition = { network: "livenet", complete: true, blockAtomic: true, feeOnce: true, invalidZero: true,
    blockHeight: declaration.activationHeight, blockHash: "d".repeat(64), previousBlockHash: declaration.blockHash,
    transitionChainCommitment: { model: "canonical-work-amo-raw-transition-chain-sha256-v1", payloadBytes: 100, sha256: "e".repeat(64) },
    workBatchV1: context };
  const value = workBatchActivationMarkerFromTransition(transition);
  const row = { value, canonical_block_hash: transition.blockHash, transition_chain_commitment: transition.transitionChainCommitment, batch_context: context };
  assert.deepEqual(await readWorkBatchActivationMarker({ query: async () => ({ rows: [row] }) }, "livenet"), value);
  assert.equal(await readWorkBatchActivationMarker({ query: async () => ({ rows: [] }) }, "livenet"), null);
  await assert.rejects(() => readWorkBatchActivationMarker(null, "livenet"));
  for (const mutate of [
    item => { item.canonical_block_hash = null; }, item => { item.transition_chain_commitment = null; },
    item => { item.batch_context = null; }, item => { item.value.activationHeight++; },
  ]) { const item = structuredClone(row); mutate(item);
    await assert.rejects(() => readWorkBatchActivationMarker({ query: async () => ({ rows: [item] }) }, "livenet")); }
});

test("declaration discovery pages beyond public memo copies without hiding a later authority candidate", async () => {
  const hash = "b".repeat(64);
  const f = discoveryFixture({ coverageHeight: 1_000_050 });
  const base = f.row;
  const records = Array.from({ length: 65 }, (_, index) => ({ ...base, txid: (index + 1).toString(16).padStart(64, "0"),
    block_height: 1_000_000, block_hash: hash, block_index: index, protocol_vout: 1, record_ordinal: 0, registry_payment_vout: 0 }));
  let calls = 0;
  const pool = { query: async (sql, params) => {
    if (sql.includes("work_batch_discovery_state")) return { rows: [f.state] };
    calls++;
    assert.match(sql, /SELECT DISTINCT ON \(tx.txid\)/u);
    assert.match(sql, /tx.block_height, COALESCE\(tx.block_index, -1\), tx.txid/u);
    const cursor = params[9];
    return { rows: records.filter(row => cursor === null || row.block_index > cursor).slice(0, params[6]) };
  } };
  const seen = [];
  let after = null;
  for (let page = 0; page < 3; page++) {
    const result = await readWorkBatchDeclarationCandidates(pool, "livenet", { expectedTipHeight: 1_000_000, expectedTipHash: hash, limit: 32, after });
    seen.push(...result.candidates.map(item => item.txid));
    assert.equal(result.scan.complete, true);
    if (page < 2) {
      assert.equal(result.complete, false); assert.equal(result.overflow, true);
      assert.deepEqual(result.nextCursor, { blockHeight: 1_000_000, blockTransactionIndex: (page + 1) * 32 - 1, txid: seen.at(-1) });
      after = result.nextCursor;
    } else { assert.equal(result.complete, true); assert.equal(result.nextCursor, null); }
  }
  assert.deepEqual(seen, records.map(item => item.txid));
  for (const cursor of [
    { ...after, txid: "A".repeat(64) }, { ...after, blockHeight: 1_000_001 },
    { ...after, blockTransactionIndex: -1 }, { ...after, blockTransactionIndex: 2147483648 }, { ...after, unexpected: true },
  ]) assert.equal(await readWorkBatchDeclarationCandidates(pool, "livenet", { expectedTipHeight: 1_000_000, expectedTipHash: hash, after: cursor }), null);
  assert.equal(calls, 3);
});


function sealedHead(overrides = {}) {
  return { block_height: 1_000_002, block_hash: "f".repeat(64), canonical_block_hash: "f".repeat(64),
    complete: true, block_atomic: true, fee_once: true, invalid_zero: true,
    has_batch_context: false, ...overrides };
}

test("missing marker distinguishes a prebatch seal from established or unavailable authority", async () => {
  const check = rows => readWorkBatchActivationMarker({ query: async sql =>
    ({ rows: sql.includes("work_batch_missing_marker_sealed_head") ? rows : [] }) }, "livenet");
  assert.equal(await check([]), null);
  assert.equal(await check([sealedHead()]), null);
  for (const row of [
    sealedHead({ has_batch_context: true }),
    sealedHead({ canonical_block_hash: null }), sealedHead({ complete: false }),
    sealedHead({ block_atomic: false }), sealedHead({ fee_once: false }),
    sealedHead({ invalid_zero: false }), sealedHead({ has_batch_context: null }),
  ]) await assert.rejects(() => check([row]), /marker.*(?:missing|unavailable|orphaned)/u);
  await assert.rejects(() => check([sealedHead(), sealedHead()]), /unavailable/u);
});

test("marker-loss guard bounds the indexed seal before filtering canonical or batch state", async () => {
  let calls = 0;
  const pool = { query: async (sql, parameters) => {
    calls++;
    const head = sql.slice(sql.indexOf("WITH latest AS MATERIALIZED"), sql.indexOf("SELECT latest.*"));
    assert.match(head, /ORDER BY transition.block_height DESC\s+LIMIT 1/u);
    assert.match(head, /transition.block_height < \$2/u);
    assert.doesNotMatch(head, /AND (?:transition\.)?(?:complete|canonical|has_batch_context)/u);
    assert.match(sql, /LEFT JOIN proof_indexer.blocks canonical/u);
    assert.deepEqual(parameters, ["livenet", 1_000_003]);
    return { rows: [sealedHead({ has_batch_context: true })] };
  } };
  await assert.rejects(() => assertNoSealedWorkBatchAuthority(pool, "livenet", { beforeBlockHeight: 1_000_003 }), /marker is missing/u);
  assert.equal(calls, 1);
  await assert.rejects(() => assertNoSealedWorkBatchAuthority(pool, "livenet", { beforeBlockHeight: 0 }), /boundary/u);
  assert.equal(calls, 1);
});

test("cleared process pins cannot erase read authority when the activation marker is deleted", async () => {
  const source = readFileSync(new URL("../proof-api.mjs", import.meta.url), "utf8");
  const start = source.indexOf("async function workBatchReadConfiguration(");
  const end = source.indexOf("\nasync function workBatchReplayContext(", start);
  assert.ok(start > 0 && end > start);
  const configuration = { requested: false, pins: null, writesEnabled: false };
  let latest = sealedHead({ has_batch_context: true });
  const pool = { query: async sql => ({ rows: sql.includes("work_batch_missing_marker_sealed_head") ? [latest] : [] }) };
  const read = new vm.Script(`${source.slice(start, end)}\nworkBatchReadConfiguration`)
    .runInContext(vm.createContext({ WORK_BATCH_CONFIGURATION: configuration,
      proofIndexWorkBatchActivationMarker: network => readWorkBatchActivationMarker(pool, network),
      resolveWorkBatchReadConfiguration, workBatchDiscoverDeclaration: async () => null }));
  await assert.rejects(() => read("livenet"), /marker is missing/u);
  latest = sealedHead();
  const unconfigured = await read("livenet");
  assert.equal(unconfigured.pins, null); assert.equal(unconfigured.writesEnabled, false);
});


test("native metadata stripping retains the batch era without reconstructing large state", async () => {
  const source = readFileSync(new URL("./fixtures/native-runtime-storage-v2.sql", import.meta.url), "utf8");
  const start = source.indexOf("CREATE FUNCTION proof_indexer.work_transition_metadata_v1(");
  const end = source.indexOf("$$;", start);
  const implementation = source.slice(start, end);
  const removed = implementation.slice(implementation.indexOf("p-ARRAY[") + 8,
    implementation.indexOf("]::text[]")).split(",").map(value => value.trim().slice(1, -1));
  assert.equal(removed.length, 6);
  const payload = { workBatchV1: { activationHeight: 1_000_001 },
    replayRecords: [], transitionChainCommitment: { sha256: "a".repeat(64) },
    ...Object.fromEntries(removed.map(key => [key, { large: "fixture" }])) };
  const metadata = Object.fromEntries(Object.entries(payload).filter(([key]) => !removed.includes(key)));
  assert.ok(Object.hasOwn(metadata, "workBatchV1"));
  assert.ok(Object.hasOwn(metadata, "replayRecords"));
  let calls = 0;
  const pool = { query: async sql => {
    calls++;
    assert.doesNotMatch(sql, /read_work_transition_payload|canonical_work_transition_payload/u);
    return { rows: sql.includes("work_batch_missing_marker_sealed_head") ?
      [sealedHead({ has_batch_context: Object.hasOwn(metadata, "workBatchV1") })] : [] };
  } };
  await assert.rejects(() => readWorkBatchActivationMarker(pool, "livenet"), /marker is missing/u);
  assert.equal(calls, 2);
});


function discoveryFixture({ height = 1_000_000, coverageHeight = height, hash = "b".repeat(64),
  coverageHash = coverageHeight === height ? hash : "c".repeat(64) } = {}) {
  const rebuild = { network: "livenet", status: "active", active: true, complete: false,
    transactionNormalization: "canonical-raw-tx-only", fromHeight: 948_000,
    bootstrapHeight: 947_999, bootstrapHash: "a".repeat(64),
    indexedThroughBlock: coverageHeight, indexedThroughBlockHash: coverageHash };
  const snapshotId = createHash("sha256").update(JSON.stringify({
    indexedThroughBlock: coverageHeight, indexedThroughBlockHash: coverageHash,
    network: "livenet", source: "block-scan",
  })).digest("hex").slice(0, 24);
  return { rebuild, state: { rebuild, fault: null, requested_hash: hash },
    row: { snapshot_id: snapshotId, checkpoint_height: height, checkpoint_hash: hash,
      coverage_height: coverageHeight, coverage_hash: coverageHash } };
}

test("discovery checkpoint uses an exact partial scan and sealed prefix, independently of node tip", async () => {
  const f = discoveryFixture({ coverageHeight: 1_000_050 });
  let calls = 0;
  const pool = { query: async (sql, params) => {
    calls++;
    if (sql.includes("work_batch_discovery_state")) return { rows: [f.state] };
    assert.match(sql, /scan.snapshot_id = \$3/u);
    assert.match(sql, /state.value = \$2::jsonb/u);
    assert.match(sql, /scan.payload->'complete' = 'false'::jsonb/u);
    assert.match(sql, /block-scan-partial/u);
    assert.match(sql, /checkpoint_seal.opening_state_sha256 = checkpoint_parent.closing_state_sha256/u);
    assert.doesNotMatch(sql, /WITH RECURSIVE|count\(\*\)|ORDER BY|read_work_transition_payload/u);
    assert.deepEqual(params.slice(1), [JSON.stringify(f.rebuild), f.row.snapshot_id,
      1_000_050, "c".repeat(64), 1_000_000, "b".repeat(64), null]);
    return { rows: [f.row] };
  } };
  assert.deepEqual(await readWorkBatchDiscoveryCheckpoint(pool, "livenet", { maximumBlockHeight: 1_000_000 }),
    { blockHeight: 1_000_000, blockHash: "b".repeat(64), complete: true,
      source: "proof-indexer-work-batch-discovery-checkpoint" });
  assert.equal(calls, 2);
});

test("discovery cannot turn missing, malformed, faulted or replaced prefix evidence into an empty result", async () => {
  const f = discoveryFixture();
  for (const mutate of [
    value => { value.rebuild = null; },
    value => { value.rebuild.fromHeight = WORK_BATCH_MIN_DECLARATION_BLOCK_HEIGHT + 1; },
    value => { value.rebuild.bootstrapHeight++; },
    value => { value.rebuild.indexedThroughBlock = "1000000"; },
    value => { value.rebuild.indexedThroughBlockHash = "A".repeat(64); },
    value => { value.rebuild.complete = true; },
    value => { value.rebuild.transactionNormalization = "legacy"; },
    value => { value.fault = { network: "livenet", active: true }; },
    value => { value.fault = { network: "livenet" }; },
    value => { value.rebuild.mode = "pwt-range-replay"; value.rebuild.rangeReplayFromHeight = value.rebuild.indexedThroughBlock + 2; },
  ]) {
    const state = structuredClone(f.state); mutate(state);
    let queries = 0;
    await assert.rejects(() => readWorkBatchDiscoveryCheckpoint({ query: async () => {
      queries++; return { rows: [state] };
    } }, "livenet"), /prefix is unavailable/u);
    assert.equal(queries, 1);
  }
  for (const rows of [[], [{ ...f.row, checkpoint_hash: "d".repeat(64) }], [f.row, f.row]]) {
    const pool = { query: async sql => ({ rows: sql.includes("work_batch_discovery_state") ? [f.state] : rows }) };
    await assert.rejects(() => readWorkBatchDiscoveryCheckpoint(pool, "livenet"), /prefix is unavailable/u);
  }
  await assert.rejects(() => readWorkBatchDiscoveryCheckpoint(null, "livenet"), /prefix is unavailable/u);
});

test("discovery floor has an explicit predeclaration boundary and historical range replay retains original coverage", async () => {
  const height = WORK_BATCH_MIN_DECLARATION_BLOCK_HEIGHT - 1;
  const f = discoveryFixture({ height });
  f.rebuild.mode = "pwt-range-replay"; f.rebuild.rangeReplayFromHeight = 958_383;
  f.rebuild.status = "complete"; f.rebuild.active = false; f.rebuild.complete = true;
  const pool = { query: async sql => ({ rows: sql.includes("work_batch_discovery_state") ? [f.state] : [f.row] }) };
  assert.equal((await readWorkBatchDiscoveryCheckpoint(pool, "livenet")).blockHeight, height);
  await assert.rejects(() => readWorkBatchDiscoveryCheckpoint(pool, "livenet", { maximumBlockHeight: height - 1 }), /prefix is unavailable/u);
  assert.equal(await readWorkBatchDiscoveryCheckpoint(pool, "testnet"), null);
});

test("PostgreSQL reader qualifies partial and historical prefixes and rejects missing or reorged anchors",
  { skip: process.env.WORK_BATCH_SQL_FIXTURE_TEST !== "1" }, async () => {
  const { default: pg } = await import("pg");
  const client = new pg.Client({ connectionString: process.env.POW_INDEX_DATABASE_URL,
    connectionTimeoutMillis: 5000, query_timeout: 6500,
    options: "-c default_transaction_read_only=on -c statement_timeout=5000 -c lock_timeout=1000" });
  const floor = WORK_BATCH_MIN_DECLARATION_BLOCK_HEIGHT;
  const blockHash = height => height.toString(16).padStart(64, "0");
  const stateHash = height => (height + 1_000_000).toString(16).padStart(64, "0");
  const schemas = {
    meta: "key text,value jsonb",
    blocks: "network text,height integer,block_hash text,previous_block_hash text,canonical boolean",
    ledger_snapshots: "network text,snapshot_id text,indexed_through_block integer,source_hashes jsonb,metrics jsonb,consistency jsonb,payload jsonb",
    work_amo_block_transitions: "network text,block_height integer,block_hash text,previous_block_hash text,complete boolean,block_atomic boolean,fee_once boolean,invalid_zero boolean,state_commitment_model text,opening_state_sha256 text,closing_state_sha256 text,payload jsonb",
    op_returns: "network text,txid text,protocol text,payload_text text,payload_hex text,data_bytes integer,vout integer,output_index integer",
    transactions: "network text,txid text,block_hash text,block_height integer,block_index integer,status text",
    tx_outputs: "network text,txid text,address text,value_sats numeric,vout integer",
  };
  function rowsFor(coverageHeight = floor) {
    const hash = blockHash(coverageHeight);
    const f = discoveryFixture({ height: floor, hash: blockHash(floor), coverageHeight, coverageHash: hash });
    const data = Object.fromEntries(Object.keys(schemas).map(name => [name, []]));
    data.meta.push({ key: "canonical:rebuild", value: f.rebuild });
    const checkpoint = { complete: false, indexedThroughBlock: coverageHeight, indexedThroughBlockHash: hash,
      tipHeight: coverageHeight + 20 };
    data.ledger_snapshots.push({ network: "livenet", snapshot_id: f.row.snapshot_id,
      indexed_through_block: coverageHeight, source_hashes: { blockScan: hash },
      metrics: { ...checkpoint }, consistency: { ok: false, status: "block-scan-partial" },
      payload: { ...checkpoint, source: "proof-indexer-block-scan", network: "livenet",
        snapshotId: f.row.snapshot_id, rebuild: f.rebuild } });
    for (let height = floor - 1; height <= coverageHeight; height++) {
      data.blocks.push({ network: "livenet", height, block_hash: blockHash(height),
        previous_block_hash: blockHash(height - 1), canonical: true });
      data.work_amo_block_transitions.push({ network: "livenet", block_height: height,
        block_hash: blockHash(height), previous_block_hash: blockHash(height - 1),
        complete: true, block_atomic: true, fee_once: true, invalid_zero: true,
        state_commitment_model: "canonical-work-amo-sufficient-state-sha256-v1",
        opening_state_sha256: stateHash(height - 1), closing_state_sha256: stateHash(height),
        payload: { transitionChainModel: "canonical-work-amo-raw-transition-chain-sha256-v1",
          transitionChainCommitment: { model: "canonical-work-amo-raw-transition-chain-sha256-v1",
            payloadBytes: 100, sha256: stateHash(height) } } });
    }
    const declaration = workBatchDeclarationCommitment();
    for (const height of [floor - 1, floor]) {
      const txid = stateHash(height);
      data.transactions.push({ network: "livenet", txid, block_hash: blockHash(height),
        block_height: height, block_index: 1, status: "confirmed" });
      data.op_returns.push({ network: "livenet", txid, protocol: "pwm1",
        payload_text: declaration.protocolRecord, payload_hex: Buffer.from(declaration.protocolRecord).toString("hex"),
        data_bytes: declaration.protocolRecordBytes, vout: 1, output_index: 0 });
      data.tx_outputs.push({ network: "livenet", txid, address: "1638Vn6KtmK8p5r4oGvAXq9nmZb1emU1DV",
        value_sats: 546, vout: 0 });
    }
    return data;
  }
  function fixturePool(data, beforeQualification = () => {}) {
    return { query: async (sql, parameters) => {
      if (!sql.includes("work_batch_discovery_state")) beforeQualification(data);
      const ctes = [], values = [...parameters];
      for (const [name, columns] of Object.entries(schemas)) {
        values.push(JSON.stringify(data[name]));
        ctes.push(`fixture_${name} AS MATERIALIZED (SELECT * FROM jsonb_to_recordset($${values.length}::jsonb) AS row(${columns}))`);
        sql = sql.replaceAll(`proof_indexer.${name}`, `fixture_${name}`);
      }
      sql = /\bWITH\b/u.test(sql)
        ? sql.replace(/\bWITH\b/u, `WITH ${ctes.join(",")},`) : `WITH ${ctes.join(",")} ${sql}`;
      return client.query(sql, values);
    } };
  }
  try {
    await client.connect(); await client.query("BEGIN READ ONLY");
    for (const coverage of [floor, floor + 2]) {
      const pool = fixturePool(rowsFor(coverage));
      const checkpoint = await readWorkBatchDiscoveryCheckpoint(pool, "livenet", { maximumBlockHeight: floor });
      assert.equal(checkpoint.blockHeight, floor);
      const page = await readWorkBatchDeclarationCandidates(pool, "livenet", {
        expectedTipHeight: floor, expectedTipHash: blockHash(floor) });
      assert.deepEqual(page.candidates.map(row => row.blockHeight), [floor]);
      assert.equal(page.scan.coverageIndexedThroughBlock, coverage);
      const empty = await readWorkBatchDeclarationCandidates(pool, "livenet", {
        expectedTipHeight: floor, expectedTipHash: blockHash(floor),
        after: { blockHeight: floor, blockTransactionIndex: 2147483647, txid: "f".repeat(64) } });
      assert.equal(empty.complete, true); assert.deepEqual(empty.candidates, []);
    }

    // The exception changes only the payment hint for the exact declaration.
    // Candidate authority and unique-payment validity are still checked in Core.
    for (const variant of [
      { txid: WORK_BATCH_DECLARATION_ORDER_COMPATIBILITY.txid, paymentVout: 2, carrierVout: 1, ordinal: 0, expected: 2 },
      { txid: "e".repeat(64), paymentVout: 2, carrierVout: 1, ordinal: 0, expected: null },
      { txid: WORK_BATCH_DECLARATION_ORDER_COMPATIBILITY.txid, paymentVout: 3, carrierVout: 1, ordinal: 0, expected: null },
      { txid: WORK_BATCH_DECLARATION_ORDER_COMPATIBILITY.txid, paymentVout: 2, carrierVout: 0, ordinal: 0, expected: null },
      { txid: WORK_BATCH_DECLARATION_ORDER_COMPATIBILITY.txid, paymentVout: 2, carrierVout: 1, ordinal: 1, expected: null },
    ]) {
      const data = rowsFor();
      for (const row of data.transactions.filter(row => row.block_height === floor)) row.txid = variant.txid;
      Object.assign(data.op_returns.at(-1), { txid: variant.txid, vout: variant.carrierVout, output_index: variant.ordinal });
      Object.assign(data.tx_outputs.at(-1), { txid: variant.txid, vout: variant.paymentVout });
      const page = await readWorkBatchDeclarationCandidates(fixturePool(data), "livenet", {
        expectedTipHeight: floor, expectedTipHash: blockHash(floor) });
      assert.equal(page.candidates.length, 1);
      assert.equal(page.candidates[0].registryPaymentVout, variant.expected);
    }

    // A retained base, rather than the numerical replay start alone, proves
    // coverage when a later suffix replay retains an earlier declaration.
    for (const complete of [false, true]) {
      for (const coverage of [floor + 1, floor + 3]) {
        const data = rowsFor(coverage);
        const rebuild = data.meta[0].value;
        Object.assign(rebuild, { mode: "pwt-range-replay", rangeReplayFromHeight: floor + 2,
          active: !complete, complete, status: complete ? "complete" : "active" });
        const pool = fixturePool(data);
        assert.equal((await readWorkBatchDiscoveryCheckpoint(pool, "livenet")).blockHeight, coverage);
        const page = await readWorkBatchDeclarationCandidates(pool, "livenet", {
          expectedTipHeight: floor, expectedTipHash: blockHash(floor) });
        assert.deepEqual(page.candidates.map(row => row.blockHeight), [floor]);
      }
    }
    for (const mutate of [
      data => { data.work_amo_block_transitions = data.work_amo_block_transitions.filter(row => row.block_height !== floor + 1); },
      data => { data.work_amo_block_transitions.find(row => row.block_height === floor + 2).opening_state_sha256 = "a".repeat(64); },
      data => { data.blocks.find(row => row.height === floor + 1).canonical = false; },
    ]) {
      const data = rowsFor(floor + 4);
      Object.assign(data.meta[0].value, { mode: "pwt-range-replay", rangeReplayFromHeight: floor + 2 });
      mutate(data);
      await assert.rejects(() => readWorkBatchDiscoveryCheckpoint(fixturePool(data), "livenet"), /prefix is unavailable/u);
    }
    const invalid = [
      data => { data.ledger_snapshots = []; },
      data => { data.ledger_snapshots[0].payload.complete = true; },
      data => { data.ledger_snapshots[0].payload.tipHeight = floor - 1; data.ledger_snapshots[0].metrics.tipHeight = floor - 1; },
      data => { data.work_amo_block_transitions = data.work_amo_block_transitions.filter(row => row.block_height !== floor - 1); },
      data => { data.work_amo_block_transitions[0].closing_state_sha256 = "a".repeat(64); },
      data => { data.blocks.at(-1).canonical = false; },
      data => { data.work_amo_block_transitions.at(-1).complete = false; },
      data => { data.work_amo_block_transitions.at(-1).payload.transitionChainCommitment = null; },
      data => { data.meta = []; },
      data => { data.meta.push({ key: "canonical:fault", value: {} }); },
      data => { data.meta[0].value.indexedThroughBlock++; },
    ];
    for (const [index, mutate] of invalid.entries()) {
      const pool = fixturePool(rowsFor(), mutate);
      await assert.rejects(() => readWorkBatchDiscoveryCheckpoint(pool, "livenet"), /prefix is unavailable/u, "invalid SQL anchor " + index);
    }
    const historical = rowsFor(floor + 2);
    historical.blocks.find(row => row.height === floor).canonical = false;
    await assert.rejects(() => readWorkBatchDeclarationCandidates(fixturePool(historical), "livenet",
      { expectedTipHeight: floor, expectedTipHash: blockHash(floor) }), /prefix is unavailable/u);
    await client.query("ROLLBACK");
  } finally {
    await client.query("ROLLBACK").catch(() => {});
    await client.end().catch(() => {});
  }
});

test("expanded native generations bind one complete immutable batch family", async () => {
  const { evidence, rows } = indexedBatchFixture();
  await checkExpandedBatchFamily(verifiedWorkBatchEventIds, evidence, rows);
});

test("one canonical summary build reads each family once for both of its readers", async () => {
  const f = JSON.parse(JSON.stringify(fixture(256)));
  const activity = [{ event_id: 10, payload: f.parent }, ...f.rows];
  const transfers = structuredClone(activity).reverse();
  let queries = 0;
  const pool = { query: async () => { queries++; return { rows: [structuredClone(f.evidence)] }; } };
  const alone = [await verifiedWorkBatchEventIds(pool, activity, "livenet"),
    await verifiedWorkBatchEventIds(pool, transfers, "livenet")];
  assert.equal(queries, 2);
  const build = () => withSharedWorkBatchEvidence(() => Promise.all([
    verifiedWorkBatchEventIds(pool, activity, "livenet"), verifiedWorkBatchEventIds(pool, transfers, "livenet")]));
  queries = 0;
  assert.deepEqual(await build(), alone);
  assert.equal(queries, 1);
  assert.deepEqual(await build(), alone);
  assert.equal(queries, 2, "the next build reads every family again");
});

test("a shared family still refuses any record the second reader saw differently", async () => {
  const f = JSON.parse(JSON.stringify(fixture(256)));
  for (const index of [0, 150, 255]) {
    for (const mutate of [
      rows => { rows[index].payload.amountSubatoms = "999"; },
      rows => { rows[index].payload.recipientAddress = f.rows[(index + 1) % 256].payload.recipientAddress; },
      rows => { rows[index].payload.unexpected = true; },
    ]) {
      const changed = structuredClone(f.rows); mutate(changed);
      const pool = { query: async () => ({ rows: [structuredClone(f.evidence)] }) };
      await withSharedWorkBatchEvidence(async () => {
        await verifiedWorkBatchEventIds(pool, f.rows, "livenet");
        await assert.rejects(() => verifiedWorkBatchEventIds(pool, changed, "livenet"), /read differs from its accepted parent/u);
      });
    }
  }
});

test("a family that grows, vanishes or fails between the two readers is refused", async () => {
  const f = JSON.parse(JSON.stringify(fixture()));
  const extra = { event_id: 99, payload: { ...structuredClone(f.children[0]), batchRecipientIndex: 2 } };
  for (const second of [
    () => ({ rows: [{ ...structuredClone(f.evidence), siblings: [...f.evidence.siblings, { event_id: "99", payload: extra.payload, position: extra.payload.position }] }] }),
    () => ({ rows: [structuredClone(f.evidence)] }),
    () => ({ rows: [] }),
    () => { throw new Error("evidence read failed"); },
  ]) {
    let queries = 0;
    const pool = { query: async () => ++queries === 1 ? { rows: [structuredClone(f.evidence)] } : second() };
    await withSharedWorkBatchEvidence(async () => {
      await verifiedWorkBatchEventIds(pool, f.rows, "livenet");
      await assert.rejects(() => verifiedWorkBatchEventIds(pool, [...f.rows, extra], "livenet"));
    });
    assert.equal(queries, 2);
  }
});

test("a refused family is never lent: the next reader qualifies it again", async () => {
  const f = JSON.parse(JSON.stringify(fixture()));
  const broken = structuredClone(f.evidence); broken.siblings[1].payload.amountSubatoms = "999";
  let queries = 0;
  const pool = { query: async () => ({ rows: [++queries === 1 ? broken : structuredClone(f.evidence)] }) };
  await withSharedWorkBatchEvidence(async () => {
    const [first, second] = await Promise.allSettled([
      verifiedWorkBatchEventIds(pool, f.rows, "livenet"), verifiedWorkBatchEventIds(pool, f.rows, "livenet")]);
    assert.equal(first.status, "rejected");
    assert.deepEqual([...second.value], [11, 12]);
  });
  assert.equal(queries, 2);
});

test("evidence a caller owns is read once, still compared, and never replaces a missing family", async () => {
  const f = JSON.parse(JSON.stringify(fixture()));
  const early = { query: async () => ({ rows: [structuredClone(f.evidence)] }) };
  const evidence = new Map();
  const alone = await verifiedWorkBatchEventIds(early, f.rows, "livenet");
  assert.deepEqual(await verifiedWorkBatchEventIds(early, [{ event_id: 10, payload: f.parent }], "livenet", evidence), new Set([10]));
  const later = { query: async () => { throw new Error("read again"); } };
  assert.deepEqual(await verifiedWorkBatchEventIds(later, f.rows, "livenet", evidence), alone);
  const changed = structuredClone(f.rows); changed[0].payload.amountSubatoms = "999";
  await assert.rejects(() => verifiedWorkBatchEventIds(later, changed, "livenet", evidence), /read differs from its accepted parent/u);
  await assert.rejects(() => verifiedWorkBatchEventIds(later, [...f.rows, { event_id: 99, payload: f.children[0] }], "livenet", evidence), /read again/u);
});

test("the ordinary reader counts each proof page it queries", async () => {
  const f = JSON.parse(JSON.stringify(fixture(256)));
  const pool = { query: async () => ({ rows: [structuredClone(f.evidence)] }) };
  const original = console.log;
  const lines = [];
  console.log = line => { lines.push(line); };
  try {
    await withSharedWorkBatchEvidence(async () => {
      await verifiedWorkBatchEventIds(pool, f.rows, "livenet");
      await verifiedWorkBatchEventIds(pool, f.rows, "livenet");
    });
  } finally {
    console.log = original;
  }
  const timing = JSON.parse(lines.find(line => line.includes("work-batch-proof-timing"))).lanes.batch1;
  assert.equal(timing.reads, 2);
  assert.equal(timing.candidates, 2 * f.rows.length);
  assert.equal(timing.keyQueries, 1);
  assert.equal(timing.families, 1);
  assert.equal(timing.pages, 1);
  assert.equal(timing.queriedIds, 1);
  assert.equal(timing.rows, 1);
});

test("a requested row whose family the key read does not name is refused, not skipped", async () => {
  const f = JSON.parse(JSON.stringify(fixture(4)));
  let evidenceReads = 0;
  const pool = { query: async sql => {
    if (/_family_keys \*\//u.test(sql)) return { rows: [] };
    evidenceReads++;
    return { rows: [structuredClone(f.evidence)] };
  } };
  await assert.rejects(() => verifiedWorkBatchEventIdsUnkeyed(pool, f.rows, "livenet"), /read differs from its accepted parent/u);
  assert.equal(evidenceReads, 0);
});

test("the family key read selects exactly the rows the evidence read names, in id order", async () => {
  const f = JSON.parse(JSON.stringify(fixture()));
  const sql = {};
  const pool = familyKeyed({ query: async text => {
    sql.evidence = text;
    return { rows: [structuredClone(f.evidence)] };
  } }, f.rows);
  const keyed = pool.query;
  pool.query = async (text, args) => { if (/_family_keys \*\//u.test(text)) sql.key = text; return keyed(text, args); };
  await verifiedWorkBatchEventIdsUnkeyed(pool, f.rows, "livenet");
  const squash = text => text.replace(/\s+/gu, " ").trim();
  const keyWhere = sql.key.match(/WHERE ([\s\S]*?)ORDER BY/u)[1];
  const parents = sql.evidence.match(/requested_parents AS MATERIALIZED \(([\s\S]*?)\n      \)/u)[1];
  assert.equal(squash(keyWhere), squash(parents.match(/WHERE ([\s\S]*)$/u)[1]));
  assert.match(sql.key, /ORDER BY child\.event_id\s*$/u);
});
