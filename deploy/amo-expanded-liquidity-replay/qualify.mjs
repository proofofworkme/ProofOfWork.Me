import { createHash } from "node:crypto";
import { isDeepStrictEqual as equal } from "node:util";
import { performance } from "node:perf_hooks";
import { assertReplayMaterializationOnly, compareReplay } from "./records.mjs";
import { restorePrefixClosingFrame } from "./prefix-closing-frame.mjs";
import { MAX_GOVERNED_ROWS_PER_BLOCK, verifyRelationalEvidence } from "./relations.mjs";
import { Block, Transaction } from "bitcoinjs-lib";
import { canonicalRawProtocolRecordSetFromTransaction } from "../../server/canonical-op-return.mjs";
import { expandedLiquidityForReplay, verifyExpandedLiquidityDeclaration } from "../../server/work-amo-expanded-liquidity.mjs";
import {
  workAmoV5CanonicalStateCommitment, workAmoV5CanonicalPayloadCommitment,
  workAmoV5EventSetCommitment,
} from "../../server/work-amo-v5.mjs";
import { WORK_AMO_V8_BLOCK_SEQUENCER_MODEL, WORK_AMO_V8_TOKEN_STATE_PREIMAGE_MODEL } from "../../server/work-amo-v8.mjs";
import { assertBaselineReplay, assertScalarSeal, RESOURCE_LIMITS } from "../work-batch-replay/preflight.mjs";
import { AMO_REPLAY_POLICY, MAX_AMO_RAW_BYTES, MAX_AMO_CONTINUATION_BLOCKS, amoLogicalBytesFit, validAmoReplaySpan } from "./limits.mjs";

import { createQualificationRows, appendQualificationRow, sealQualificationRows } from "./qualification-segments.mjs";

export const DECLARATION_PINS = Object.freeze({
  txid: "57eb549372f2318bfc3ade62c62e9e1092cd42702e9ffb5e2733659acc241f33",
  blockHeight: 977229,
  blockHash: "0000000000000000000113f979011a14bdcecdb509671b763fc60a02ebaccbc9",
  blockTransactionIndex: 591, protocolVout: 1, recordOrdinal: 0, registryPaymentVout: null,
  firstEligibleBlockOffset: 1, firstEligibleTransactionIndex: 0,
});

// Diagnostic-only provenance; never serialize error payloads or alter receipt rows.
const replayFailures = new WeakMap();
export function replayFailureContext(error) {
  const value = error && (typeof error === "object" || typeof error === "function") ? replayFailures.get(error) : undefined;
  return value ? {...value} : null;
}

export const MAX_TIP_REFRESHES = 9;
export const MAX_CATCH_UP_MILLISECONDS = 12 * 60 * 60 * 1000;

function requireEvidence(valid, reason) {
  if (!valid) throw new Error(`AMO expanded replay: ${reason}`);
}

const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const digest = value => workAmoV5CanonicalPayloadCommitment(value).sha256;
const hash = value => typeof value === "string" && /^[0-9a-f]{64}$/u.test(value);
const commit = value => typeof value === "string" && /^[0-9a-f]{40}$/u.test(value);

function rawBytes(hex, label) {
  requireEvidence(typeof hex === "string" && hex.length > 0 && hex.length <= 8_000_000 &&
    hex.length % 2 === 0 && !/[^0-9a-f]/u.test(hex), label);
  return Buffer.from(hex, "hex");
}

function outputs(tx) {
  return tx.outs.map(out => {
    const value = Number(out.value);
    requireEvidence(Number.isSafeInteger(value) && value >= 0, "unrepresentable Bitcoin output");
    return { scriptpubkey: Buffer.from(out.script).toString("hex"), value };
  });
}

function inputs(tx) {
  return tx.ins.map(input => Transaction.isCoinbaseHash(input.hash)
    ? { coinbase: Buffer.from(input.script).toString("hex") }
    : { txid: Buffer.from(input.hash).reverse().toString("hex"), vout: input.index });
}

// Both transaction IDs are recomputed from Core bytes; the prevout and carrier
// used by the ordinary declaration verifier are derived from those bytes.
export function verifyReplayDeclaration(evidence) {
  const tx = Transaction.fromBuffer(rawBytes(evidence?.transaction?.hex, "declaration bytes unavailable"));
  const parent = Transaction.fromBuffer(rawBytes(evidence.prevoutTransactionHex, "declaration parent unavailable"));
  const vin = inputs(tx);
  requireEvidence(evidence.transaction.txid === DECLARATION_PINS.txid && tx.getId() === DECLARATION_PINS.txid &&
    Array.isArray(evidence.canonicalBlock?.tx) && vin.length === 1 &&
    vin[0].txid === parent.getId(), "declaration outpoint differs");
  vin[0].prevout = outputs(parent)[vin[0].vout];
  const verified = verifyExpandedLiquidityDeclaration(DECLARATION_PINS, {
    ...evidence, transaction: { ...evidence.transaction, txid: tx.getId(), vin, vout: outputs(tx) },
  });
  requireEvidence(verified, "canonical declaration or indexed position differs");
  return verified;
}

// Decode the entire Core block before using the index. A transaction can have
// several PWM carriers for a single logical record. Only governed transactions
// need prevouts, but every transaction stays in the canonical block envelope.
// bitcoinjs-lib 7.0.1 Block.fromBuffer copies the unread remainder of the block once per
// transaction, which is quadratic in block size. Delimit each transaction first and decode it
// from an exact view. Every transaction must consume exactly its delimited bytes, and fullBlock
// still requires the decoded block to re-encode to the original serialization.
function decodeBlock(bytes) {
  const framing = "serialized block framing invalid";
  requireEvidence(bytes.length > 80, framing);
  let offset = 80;
  const skip = count => { offset += count; requireEvidence(offset <= bytes.length, framing); };
  const compact = () => {
    const first = bytes[offset++];
    if (first < 0xfd) return first;
    const width = first === 0xfd ? 2 : first === 0xfe ? 4 : 0;
    requireEvidence(width > 0 && offset + width <= bytes.length, framing);
    const value = bytes.readUIntLE(offset, width);
    offset += width;
    return value;
  };
  const block = Block.fromBuffer(bytes.subarray(0, 80));
  const count = compact();
  block.transactions = [];
  for (let index = 0; index < count; index++) {
    const start = offset;
    skip(4);
    const witness = bytes[offset] === 0 && bytes[offset + 1] === 1;
    if (witness) skip(2);
    const inputCount = compact();
    for (let i = 0; i < inputCount; i++) { skip(36); skip(compact()); skip(4); }
    const outputCount = compact();
    for (let i = 0; i < outputCount; i++) { skip(8); skip(compact()); }
    if (witness) for (let i = 0; i < inputCount; i++) {
      const items = compact();
      for (let item = 0; item < items; item++) skip(compact());
    }
    skip(4);
    const transaction = Transaction.fromBuffer(bytes.subarray(start, offset));
    requireEvidence(transaction.byteLength() === offset - start, framing);
    block.transactions.push(transaction);
  }
  requireEvidence(offset === bytes.length, framing);
  const witnessCommit = block.getWitnessCommit();
  if (witnessCommit) block.witnessCommit = witnessCommit;
  return block;
}

export async function fullBlock(raw, height, expectedHash, previousHash, readParentTransaction, budget) {
  const bytes = rawBytes(raw, "serialized block unavailable or too large");
  const block = decodeBlock(bytes);
  requireEvidence(block.getId() === expectedHash && block.toHex() === raw &&
    Buffer.from(block.prevHash).reverse().toString("hex") === previousHash && block.transactions?.length > 0,
    "canonical block bytes or previous hash differ");
  const transactions = [], records = [];
  let candidateOutputs = 0, governedTransactions = 0;
  for (const [index, tx] of block.transactions.entries()) {
    const row = { txid: tx.getId(), hex: tx.toHex(), _powBlockIndex: index, vin: inputs(tx), vout: outputs(tx) };
    transactions.push(row);
    const parsed = canonicalRawProtocolRecordSetFromTransaction(row);
    candidateOutputs += parsed.rawProtocolCandidateCount;
    if (!parsed.records.length) continue;
    budget.records += parsed.records.length;
    requireEvidence(budget.records <= RESOURCE_LIMITS.maxOrdinaryRecords && candidateOutputs <= MAX_GOVERNED_ROWS_PER_BLOCK, "governed record budget exceeded");
    requireEvidence(index > 0 && typeof readParentTransaction === "function", "governed record requires authenticated prevouts");
    governedTransactions++;
    row.status = { confirmed: true, block_height: height, block_hash: expectedHash, block_time: block.timestamp };
    row._powCanonicalRpcHydration = true;
    let inputValue = 0n;
    const parents = new Map();
    for (const [i, input] of row.vin.entries()) {
      requireEvidence(hash(input.txid), "governed input outpoint missing");
      if (!parents.has(input.txid)) {
        const parentBytes = rawBytes(await readParentTransaction(input.txid), "governed parent bytes unavailable");
        budget.parentBytes += parentBytes.length;
        requireEvidence(budget.parentBytes <= MAX_AMO_RAW_BYTES, "governed prevout budget exceeded");
        const parent = Transaction.fromBuffer(parentBytes);
        requireEvidence(parent.getId() === input.txid, "governed parent txid mismatch");
        parents.set(input.txid, outputs(parent));
      }
      input.prevout = parents.get(input.txid)[input.vout];
      requireEvidence(input.prevout, "governed prevout missing");
      input.scriptsig = Buffer.from(tx.ins[i].script).toString("hex");
      input.sequence = tx.ins[i].sequence;
      input.witness = tx.ins[i].witness.map(part => Buffer.from(part).toString("hex"));
      inputValue += BigInt(input.prevout.value);
    }
    const fee = inputValue - row.vout.reduce((sum, output) => sum + BigInt(output.value), 0n);
    requireEvidence(fee >= 0n, "governed transaction fee is negative");
    for (const record of parsed.records) {
      const position = { blockHeight: height, blockHash: expectedHash, blockTransactionIndex: index,
        protocolVout: record.protocolVout, recordOrdinal: record.recordOrdinal };
      records.push({ ...record, position, tx: row, txid: row.txid, transactionMinerFeeSats: fee.toString(),
        transactionProtocolRecordCount: parsed.records.length });
    }
  }
  return { bytes, blockHeaderHex: raw.slice(0, 160), blockTransactions: transactions, records, candidateOutputs, governedTransactions };
}

function nativeSeal(row, decoded, result, height, blockHash, empty) {
  requireEvidence(row?.block_height === height && row.block_hash === blockHash && row.network === "livenet" &&
    row.model === WORK_AMO_V8_BLOCK_SEQUENCER_MODEL && row.work_token_state_model === WORK_AMO_V8_TOKEN_STATE_PREIMAGE_MODEL &&
    row.complete === true && row.fee_once === true && row.invalid_zero === true && row.block_atomic === true &&
    hash(row.current_main_row_sha256) && hash(row.native_sha256) &&
    row.payload?.__powNativeStorage?.model === "proof-indexer-native-transition-chunks-v1" &&
    row.payload.__powNativeStorage.sha256 === row.native_sha256 && result?.sha256 === row.native_sha256 &&
    Number.isSafeInteger(result.bytes) && result.bytes > 0 && result.bytes <= RESOURCE_LIMITS.maxNativePayloadBytesPerBlock &&
    String(result.bytes) === String(row.native_bytes) && !Object.hasOwn(decoded, "expandedLiquidity"),
    "original native row, frame or scalar seal differs");
  assertScalarSeal(row, decoded, workAmoV5CanonicalStateCommitment, workAmoV5CanonicalPayloadCommitment,
    { empty, eventSetCommitment: workAmoV5EventSetCommitment });
  requireEvidence(decoded.openingNetworkValueQ8 === decoded.openingSufficientState.networkValueQ8 &&
    decoded.closingNetworkValueQ8 === decoded.closingSufficientState.networkValueQ8 &&
    decoded.closingSufficientState.throughBlockHeight === height &&
    decoded.closingSufficientState.throughBlockHash === blockHash, "native economic checkpoint differs");
}

export function replayInput(old, prior, core) {
  // Batch gates return a commitment with the authentication flags removed. Its
  // exact historical contents must be reproduced by baseline replay and match
  // the authenticated stored chain commitment before either result is usable.
  const historicalBatch = value => value && { ...value, canonical: true, confirmed: true, evidenceComplete: true };
  return {
    blockHeaderHex: core.blockHeaderHex, blockTransactions: core.blockTransactions, records: core.records,
    inceptionHMinusOneWitness: old.inceptionHMinusOneWitness,
    expectedBlockHeight: old.blockHeight, expectedBlockHash: old.blockHash, expectedPreviousBlockHash: old.previousBlockHash,
    openingEconomicState: prior.closingSufficientState, openingWorkState: prior.closingTokenState,
    openingGenericState: prior.closingGenericTokenState, openingIdState: prior.closingIdState,
    workAmoV6: old.workAmoV6, workAmoV8: old.workAmoV8, referenceBlockWitnesses: old.referenceBlockWitnesses,
    workBatchV1: historicalBatch(old.workBatchV1), workMailBatchV1: historicalBatch(old.workMailBatchV1),
  };
}

const projectionPosition = (txid, p) => [p.blockHash, txid, p.blockTransactionIndex, p.protocolVout, p.recordOrdinal].join(":");

// Only batch containers and their projected transfers retain a replay-chain
// reference across later blocks. Match each differing reference to the exact
// event that both engines reproduced at the same canonical position.
export function verifyWorkProjection(before, after, baseline, candidate, bindings) {
  for (const [i, event] of baseline.events.entries()) {
    if (!event.valid || !["batch", "mail-batch"].includes(event.parsed?.kind)) continue;
    const next = candidate.events[i];
    bindings.set(projectionPosition(event.txid, event.position), {
      key: "transitionChainCommitmentAfter", old: event.transitionChainCommitmentAfter, next: next.transitionChainCommitmentAfter,
    });
    for (const child of event.derived) {
      bindings.set(projectionPosition(event.txid, child.projectionPosition), {
        key: "parentTransitionChainCommitmentAfter", old: event.transitionChainCommitmentAfter, next: next.transitionChainCommitmentAfter,
      });
    }
  }
  const expected = { ...before };
  const patch = {};
  for (const [collection, key] of [["transfers", "parentTransitionChainCommitmentAfter"], ["transferBatches", "transitionChainCommitmentAfter"]]) {
    if (!bindings.size || !Array.isArray(before[collection])) continue;
    const edits = [];
    expected[collection] = before[collection].map((row, index) => {
      const pos = { ...row, blockTransactionIndex: row.blockIndex };
      const bound = bindings.get(projectionPosition(row.txid, pos));
      if (!bound) return row;
      requireEvidence(bound.key === key && equal(row[key], bound.old),
        "incumbent WORK projection provenance differs from its replayed event");
      if (!equal(bound.old, bound.next)) edits.push([index, bound.old, bound.next]);
      return { ...row, [key]: bound.next };
    });
    requireEvidence(edits.length <= MAX_GOVERNED_ROWS_PER_BLOCK, "projection witness count exceeds its budget");
    if (edits.length) patch[collection] = edits;
  }
  requireEvidence(equal(expected, after), "WORK projection or its replay provenance differs");
  return patch;
}

function recoverProjectionBindings(old, replacement, bindings) {
  assertReplayMaterializationOnly(old, replacement);
  const before = old.replayRecords.filter(r => r.rawCandidate === true);
  const after = replacement.replayRecords.filter(r => r.rawCandidate === true);
  function retain(txid, position, key, before, after) {
    const id = projectionPosition(txid, position);
    requireEvidence(!bindings.has(id), "duplicate cached projection event");
    bindings.set(id, { key, old: before, next: after });
  }
  for (const [i, row] of before.entries()) {
    if (!row.outcome.valid || row.outcome.semanticKind !== "token-transfer-batch") continue;
    const next = after[i], a = row.transitionChainCommitmentAfter, b = next.transitionChainCommitmentAfter;
    retain(row.txid, row.position, "transitionChainCommitmentAfter", a, b);
    for (const child of row.derived)
      retain(row.txid, child.projectionPosition, "parentTransitionChainCommitmentAfter", a, b);
  }
}

// Each getter reopens one independently stored row. The snapshot length stays fixed even if
// catch-up later appends to the builder. Callers cannot modify the retained evidence.
function snapshotRows(rows, select) {
  const view = new Array(rows.length);
  for (let index = 0; index < view.length; index++) {
    Object.defineProperty(view, index, { enumerable: true, get: () => select(rows[index]) });
  }
  return Object.freeze(view);
}

function originalWitness(row) {
  return { height: row.height, hash: row.hash, currentMainRowSha256: row.currentMainRowSha256,
    oldNativeSha256: row.oldNativeSha256, oldNativeBytes: row.oldNativeBytes, relationalBindings: row.relationalBindings };
}

// readTransition returns an incumbent native preflight row with its actual
// decoded frame. nativeDigest uses PostgreSQL jsonb_send on this same database.
// sources.readBinding must fence the actually loaded historical and candidate
// import/dependency closures at the beginning and end of the read-only snapshot.
// Authority is fixed by the entry point, never by a caller-controlled option.
export async function qualifyExpandedLiquidityReplay(options) {
  return replayExpandedLiquidity(options, null);
}
export async function measureExpandedLiquidityReplay(options) {
  requireEvidence(typeof options?.readHistoricalBoundary === "function" && options.refreshTip === undefined,
    "fixed historical sizing boundary required");
  return replayExpandedLiquidity(options, options.readHistoricalBoundary);
}
export async function prepareExpandedLiquidityNative(options) {
  requireEvidence(typeof options?.readHistoricalBoundary === "function" && options.refreshTip === undefined,
    "fixed private native preparation boundary required");
  return replayExpandedLiquidity(options, options.readHistoricalBoundary, true);
}
export async function continueExpandedLiquidityNative(options) {
  requireEvidence(typeof options?.readHistoricalBoundary === "function" && options.refreshTip === undefined &&
    options.prefixReceipt === undefined && options.nativePreparationPrefix?.format === "work-amo-private-native-preparation-v2" &&
    options.tip?.height > options.nativePreparationPrefix.selected?.height && typeof options.verifyNativePreparation === "function",
    "fixed private generation continuation required");
  return replayExpandedLiquidity(options, options.readHistoricalBoundary, true, true);
}
async function replayExpandedLiquidity({
  onReplayProgress,
  tip, sources, readTip, refreshTip, readCanonicalHash, readRawBlock, readParentTransaction, readDeclarationEvidence, readTransition, readRelations, nativeDigest,
  // Caller must pin a successful v3 journal, parse the exact
  // matching receipt, and check every physical/relational prefix row.
  prefixReceipt, verifyPrefix, verifyPrefixSource, verifyWindow,
  nativePreparationPrefix, verifyNativePreparation,
}, historicalBoundary, privatePreparation = false, nativePreparationAllowed = false) {
  let operation = null;
  const at = (name, height) => { operation = {operation:name, height}; };
  const parents = (phase,height) => typeof readParentTransaction !== "function" ? readParentTransaction : async txid => {
    at(phase+"-parent-read",height);
    const raw = await readParentTransaction(txid);
    at(phase+"-raw-verify",height);
    return raw;
  };
  try {
  requireEvidence(onReplayProgress === undefined || typeof onReplayProgress === "function", "invalid replay progress observer");
  requireEvidence(nativePreparationAllowed || (nativePreparationPrefix === undefined && verifyNativePreparation === undefined),
    "private native preparation requires the held-only entry");
  requireEvidence(DECLARATION_PINS.blockHeight === AMO_REPLAY_POLICY.anchorHeight, "resource policy declaration differs");
  const from = DECLARATION_PINS.blockHeight + 1;
  function checkedTip(value) {
    requireEvidence(value && Number.isSafeInteger(value.height) && value.height >= from &&
      validAmoReplaySpan(value.height - from + 1) && hash(value.hash), "explicit canonical suffix required");
    return { height: value.height, hash: value.hash };
  }
  let target = checkedTip(tip);
  requireEvidence(refreshTip === undefined || typeof refreshTip === "function", "invalid snapshot refresher");
  requireEvidence(verifyWindow === undefined || typeof verifyWindow === "function", "invalid window verifier");
  const deadline = performance.now() + MAX_CATCH_UP_MILLISECONDS;
  function checkDeadline() {
    requireEvidence(performance.now() <= deadline, "qualification time budget exceeded");
  }
  async function progress(phase, height) {
    checkDeadline();
    if (onReplayProgress) await onReplayProgress({phase, height});
    checkDeadline();
  }
  const sourceBinding = structuredClone(sources.binding);
  requireEvidence(commit(sourceBinding.sourceCommit) && commit(sourceBinding.sourceTree) &&
    hash(sourceBinding.baselineSourceSha256) && hash(sourceBinding.candidateSourceSha256) &&
    sourceBinding.baselineSourceSha256 !== sourceBinding.candidateSourceSha256 && hash(sourceBinding.dependencySha256) &&
    equal(await sources.readBinding(), sourceBinding), "source/dependency bindings unavailable");
  let historicalObservation;
  async function observeHistorical(rows) {
    const observed = await historicalBoundary(rows.map(row => ({height: row.height, hash: row.hash})));
    requireEvidence(observed && equal(observed.selected, target) && observed.publicationAuthority === false,
      "historical sizing boundary differs");
    historicalObservation = structuredClone(observed);
  }
  if (historicalBoundary) await observeHistorical([target]);
  else requireEvidence(equal(await readTip(), target), "initial Core/index tip differs");
  const declaration = verifyReplayDeclaration(await readDeclarationEvidence());
  requireEvidence(await readCanonicalHash(DECLARATION_PINS.blockHeight) === DECLARATION_PINS.blockHash, "declaration reorg");
  const anchorRow = await readTransition(DECLARATION_PINS.blockHeight, DECLARATION_PINS.blockHash);
  let prior = anchorRow.decoded;
  const anchorDigest = await nativeDigest(prior);
  nativeSeal(anchorRow, prior, anchorDigest, DECLARATION_PINS.blockHeight, DECLARATION_PINS.blockHash, false);
  const anchor = { height: DECLARATION_PINS.blockHeight, hash: DECLARATION_PINS.blockHash,
    currentMainRowSha256: anchorRow.current_main_row_sha256, oldNativeSha256: anchorRow.native_sha256 };
  const blocks = createQualificationRows();
  const budget = { records: 0, parentBytes: 0 };
  const projectionBindings = new Map();
  let priorOriginal = prior;
  let totalOld = 0, totalNew = 0, totalRaw = 0;
  // Keep replay states, replacement fields and cumulative resource accounting private to this invocation.
  // A new read-only snapshot gets only the evidence necessary to authenticate the completed prefix.
  const witnessed = new Map([[target.height, target.hash]]);
  let liveHead = target;
  let refreshes = 0;
  function remember(value) {
    requireEvidence(!witnessed.has(value.height) || witnessed.get(value.height) === value.hash,
      "previously observed checkpoint changed");
    witnessed.set(value.height, value.hash);
  }
  function observeTip(value) {
    const head = checkedTip(value);
    requireEvidence(head.height >= liveHead.height, "Core/index tip moved backwards");
    remember(head);
    liveHead = head;
  }
  async function nextTarget() {
    for (;;) {
      checkDeadline();
      let snapshotTip = target;
      if (refreshTip) {
        requireEvidence(++refreshes <= MAX_TIP_REFRESHES, "snapshot refresh budget exceeded");
        const oldestSnapshotHeight = liveHead.height;
        const prefix = structuredClone({ anchor: { ...anchor, oldNativeBytes: anchorDigest.bytes },
          tip: target, declaration, sourceBinding });
        prefix.blocks = snapshotRows(blocks, originalWitness);
        let observing = true;
        try {
          snapshotTip = checkedTip(await refreshTip(prefix, value => {
            requireEvidence(observing, "snapshot observation is closed");
            observeTip(value);
          }, checkDeadline));
        } finally {
          observing = false;
        }
        requireEvidence(snapshotTip.height >= oldestSnapshotHeight, "fresh snapshot moved backwards");
        remember(snapshotTip);
      }
      for (let index = -1; index < blocks.length; index++) {
        const row = index < 0 ? anchor : blocks[index];
        checkDeadline();
        requireEvidence(await readCanonicalHash(row.height) === row.hash, "canonical range changed during replay");
      }
      // A snapshot may have opened before the live head observed in its fresh-session checks.
      // Those intervening checkpoints must still be ancestors, including ones beyond the replayed rows.
      for (const [height, expected] of witnessed) {
        if (height <= target.height) continue;
        checkDeadline();
        requireEvidence(await readCanonicalHash(height) === expected, "observed checkpoint is no longer canonical");
      }
      requireEvidence(equal(verifyReplayDeclaration(await readDeclarationEvidence()), declaration) &&
        equal(await sources.readBinding(), sourceBinding), "final declaration, source or tip changed");
      if (historicalBoundary) {
        await observeHistorical([target]);
        checkDeadline();
        return target;
      }
      const latest = await readTip();
      checkDeadline();
      if (!refreshTip) {
        requireEvidence(equal(latest, target), "final declaration, source or tip changed");
        return target;
      }
      observeTip(latest);
      requireEvidence(liveHead.height >= snapshotTip.height, "Core/index tip behind fresh snapshot");
      if (snapshotTip.height > target.height || equal(snapshotTip, liveHead)) return snapshotTip;
      // No new rows are visible in this snapshot. Rotate before attempting to read the new live head.
    }
  }
  let firstNew = from;
  if (prefixReceipt !== undefined || nativePreparationPrefix !== undefined) {
    const prepared = nativePreparationPrefix !== undefined;
    requireEvidence(!prepared || (nativePreparationAllowed && prefixReceipt === undefined && ((!historicalBoundary && !privatePreparation) ||
      (historicalBoundary && privatePreparation && nativePreparationPrefix.format === "work-amo-private-native-preparation-v2")) && typeof verifyNativePreparation === "function"), "mixed private preparation cache authority");
    const cached = prepared ? nativePreparationPrefix : prefixReceipt;
    const { [prepared ? "nativeRows" : "blocks"]: prefixBlocks, ...header } = cached;
    const p = structuredClone(header), ptip = checkedTip(prepared ? p.selected : p.tip);
    requireEvidence((prepared ? p.qualified === false && p.publicationAuthority === false && p.calibrationOnly === true &&
        ["work-amo-private-native-preparation-v1", "work-amo-private-native-preparation-v2"].includes(p.format) && ptip.height <= target.height &&
        target.height - ptip.height <= MAX_AMO_CONTINUATION_BLOCKS && equal(p.sourceBinding, sourceBinding) :
        typeof verifyPrefix === "function" && p.qualified === true &&
        p.format === "work-amo-expanded-liquidity-replay-qualification-v3" && ptip.height < target.height) &&
      equal(prepared ? p.declarationEvidence : p.declaration, declaration) &&
      equal(prepared ? p.anchorEvidence : p.anchor, anchor) && Array.isArray(prefixBlocks) &&
      prefixBlocks.length === ptip.height - from + 1 && prefixBlocks.at(-1)?.hash === ptip.hash,
      "completed prefix source, anchor or span differs");
    for (const row of prefixBlocks) {
      checkDeadline();
      appendQualificationRow(blocks, row);
    }
    const cachedRows = snapshotRows(blocks, row => row);
    Object.defineProperty(p, prepared ? "nativeRows" : "blocks", { value: cachedRows, enumerable: true });
    requireEvidence(equal(p.sourceBinding, sourceBinding) ||
      (!prepared && typeof verifyPrefixSource === "function" && await verifyPrefixSource(p, sourceBinding) === true),
      "completed prefix source, anchor or span differs");
    checkDeadline();
    requireEvidence(prepared ? await verifyNativePreparation(p, sourceBinding, checkDeadline, "opening") === true :
      await verifyPrefix(p, checkDeadline) === true, "prefix native or relational binding unverified");
    await progress("prefix-recovery-start", from-1);
    let parent = anchor.hash;
    for (const [i, b] of cachedRows.entries()) {
      at("prefix-canonical", b.height);
      checkDeadline();
      requireEvidence(b.height === from+i && b.previousBlockHash === parent &&
        await readCanonicalHash(b.height) === b.hash, "cached block no longer canonical");
      parent = b.hash;
      totalOld += b.oldNativeBytes; totalNew += b.newNativeBytes; totalRaw += b.rawBlockBytes;
      requireEvidence(amoLogicalBytesFit(totalOld, totalNew, totalRaw), "cached prefix exceeds byte budget");
      // A durable v3 receipt deliberately has no cumulative prevout bytes.
      // Remeasure occupied blocks through the actual parser, not new estimates.
      const occupied = b.protocolCounts.protocolRecordCount > 0;
      let row;
      if (occupied || i === cachedRows.length-1) {
        at("prefix-native-read", b.height);
        row = await readTransition(b.height,b.hash);
      }
      if (occupied) {
        at("prefix-raw-read", b.height);
        const raw = await readRawBlock(b.hash);
        at("prefix-raw-verify", b.height);
        const core = await fullBlock(raw,b.height,b.hash,b.previousBlockHash,parents("prefix",b.height),budget);
        requireEvidence(core.bytes.length === b.rawBlockBytes && sha(core.bytes) === b.rawBlockSha256 &&
          core.records.length === b.protocolCounts.protocolRecordCount &&
          core.candidateOutputs === b.protocolCounts.rawProtocolCandidateCount &&
          core.governedTransactions === b.protocolCounts.transactionCount, "cached occupied raw evidence differs");
        at("prefix-payload", b.height);
        requireEvidence(digest(row.decoded) === b.oldPayloadCommitment, "cached occupied original differs");
        at("prefix-projection", b.height);
        recoverProjectionBindings(row.decoded,b.replacementFields,projectionBindings);
      }
      if (i === cachedRows.length-1) {
        at("prefix-closing", b.height);
        const state = await restorePrefixClosingFrame(row.decoded,b,nativeDigest);
        priorOriginal = state.original;
        prior = state.corrected;
      }
      if ((i+1)%16 === 0) await progress("prefix-recovery", b.height);
    }
    await progress("prefix-recovery-complete", ptip.height);
    at("prefix-boundary", ptip.height);
    checkDeadline();
    requireEvidence(!prepared || equal(p.counters, [cachedRows.length, totalOld, totalNew, totalRaw]),
      "private preparation cumulative evidence differs");
    remember(ptip);
    if (historicalBoundary) await observeHistorical([ptip]);
    firstNew = ptip.height + 1;
  }
  // Keep a completed prefix in this snapshot. Each subsequent group is bounded,
  // physically rechecked by the database adapter, and fenced before the next group.
  // A refreshed snapshot still authenticates the entire prefix in nextTarget().
  let windowStart = blocks.length;
  async function closeWindow() {
    const end = blocks.length;
    requireEvidence(end > windowStart && end - windowStart <= MAX_AMO_CONTINUATION_BLOCKS,
      "continuation window exceeds bound");
    const entries = [];
    for (let i = windowStart; i < end; i++) entries.push(originalWitness(blocks[i]));
    const opening = windowStart ? originalWitness(blocks[windowStart - 1]) :
      { ...anchor, oldNativeBytes: anchorDigest.bytes };
    if (verifyWindow) {
      checkDeadline();
      requireEvidence(await verifyWindow(structuredClone({ anchor: opening, blocks: entries,
        tip: { height: entries.at(-1).height, hash: entries.at(-1).hash } }), checkDeadline) === true,
      "continuation window native or relational binding unverified");
    }
    // The source and canonical branch remain independently bound even for callers
    // whose native readers already supply complete physical/relational evidence.
    for (const row of entries) {
      checkDeadline();
      requireEvidence(await readCanonicalHash(row.height) === row.hash, "continuation window changed canonical branch");
    }
    requireEvidence(equal(await sources.readBinding(), sourceBinding), "continuation window source changed");
    if (historicalBoundary) await observeHistorical([opening, ...entries]);
    checkDeadline();
    windowStart = end;
  }
  await progress("suffix-replay-start", firstNew-1);
  for (let height = firstNew; height <= target.height; height++) {
    at("suffix-canonical", height);
    checkDeadline();
    const blockHash = await readCanonicalHash(height);
    requireEvidence(hash(blockHash), "canonical block unavailable");
    if (witnessed.has(height)) requireEvidence(witnessed.get(height) === blockHash, "previously observed checkpoint changed");
    const previousBlockHash = prior.blockHash;
    at("suffix-native-read", height);
    const row = await readTransition(height, blockHash);
    const old = row.decoded;
    at("suffix-native-seal", height);
    const oldNative = await nativeDigest(old);
    nativeSeal(row, old, oldNative, height, blockHash, row.protocol_record_count === 0);
    requireEvidence(old.previousBlockHash === previousBlockHash && equal(old.openingSufficientState, prior.closingSufficientState) &&
      equal(old.openingStateCommitment, prior.closingStateCommitment),
      "discontinuous opening state");
    at("suffix-raw-read", height);
    const raw = await readRawBlock(blockHash);
    at("suffix-raw-verify", height);
    const core = await fullBlock(raw, height, blockHash, previousBlockHash, parents("suffix",height), budget);
    requireEvidence(core.records.length === row.protocol_record_count && core.candidateOutputs === row.raw_protocol_candidate_count &&
      core.governedTransactions === row.transaction_count, "governed record counts differ from Core");
    totalRaw += core.bytes.length; totalOld += oldNative.bytes;
    requireEvidence(amoLogicalBytesFit(totalOld, totalNew, totalRaw), "suffix budget exceeded");
    at("suffix-baseline", height);
    const input = replayInput(old, prior, core);
    // The immutable original commits the oracle as part of the raw transition.
    // Use it only when the historical sequencer requests an authenticated H-1 witness.
    if (old.inceptionHMinusOneWitness) {
      let required = false;
      try { sources.baselineRaw.replayWorkAmoV5RawBlock({ ...input, inceptionHMinusOneWitness: null }); }
      catch (error) {
        if (error.message !== "work-amo-incb-h-minus-one-witness-required") throw error;
        required = true;
      }
      requireEvidence(required, "unexpected stored INCB oracle");
    }
    const baseline = sources.baselineRaw.replayWorkAmoV5RawBlock(input);
    assertBaselineReplay(baseline, old);
    requireEvidence(equal(baseline.workBatchV1, old.workBatchV1) && equal(baseline.workMailBatchV1, old.workMailBatchV1) && equal(baseline.inceptionHMinusOneWitness, old.inceptionHMinusOneWitness),
      "historical batch context differs");
    at("suffix-declaration", height);
    const inherited = await expandedLiquidityForReplay({
      blockHeight: height, previousBlockHash, priorTransition: { payload: prior },
      configuredPins: height === from ? DECLARATION_PINS : null, readBoundary: async () => declaration,
    });
    requireEvidence(equal(inherited, declaration), "previous corrected transition cannot confer the declaration");
    const nextInput = { ...input, expandedLiquidity: inherited };
    at("suffix-candidate", height);
    const next = sources.candidateRaw.replayWorkAmoV5RawBlock(nextInput);
    requireEvidence(equal(next, sources.candidateRaw.replayWorkAmoV5RawBlock(nextInput)), "candidate replay is nondeterministic");
    at("suffix-materialization", height);
    const materialized = compareReplay(baseline, next, declaration, old);
    requireEvidence(equal({ ...old.eventSetCommitment, sha256: materialized.eventSetCommitment.sha256 },
      materialized.eventSetCommitment), "event-set size, count or model differs");
    at("suffix-relations", height);
    const relationalBindings = verifyRelationalEvidence(await readRelations(height, blockHash),
      { height, hash: blockHash, records: core.records, replayRecords: old.replayRecords });
    at("suffix-projection", height);
    const before = sources.baselineRaw.projectWorkAmoV5RawEvents(priorOriginal.closingWorkProjection, baseline.events, baseline.workState);
    requireEvidence(equal(before, old.closingWorkProjection), "incumbent WORK projection differs");
    const after = sources.candidateRaw.projectWorkAmoV5RawEvents(prior.closingWorkProjection, next.events, next.workState);
    const projectionPatch = verifyWorkProjection(before, after, baseline, next, projectionBindings);
    const projectionChanged = Object.keys(projectionPatch).length > 0;
    const replacementFields = { expandedLiquidity: next.expandedLiquidity, transitionChainCommitment: next.transitionChainCommitment,
      ...(core.records.length ? materialized : {}) };
    const corrected = { ...old, ...replacementFields, ...(projectionChanged ? { closingWorkProjection: after } : {}) };
    at("suffix-native-digest", height);
    const proposed = await nativeDigest(corrected);
    totalNew += proposed.bytes;
    requireEvidence(hash(proposed.sha256) && proposed.sha256 !== oldNative.sha256 && Number.isSafeInteger(proposed.bytes) &&
      proposed.bytes > 0 && proposed.bytes <= RESOURCE_LIMITS.maxNativePayloadBytesPerBlock &&
      amoLogicalBytesFit(totalOld, totalNew, totalRaw), "corrected native frame or suffix budget invalid");
    at("suffix-row", height);
    appendQualificationRow(blocks, { height, hash: blockHash, previousBlockHash, currentMainRowSha256: row.current_main_row_sha256,
      oldNativeSha256: oldNative.sha256, newNativeSha256: proposed.sha256, oldNativeBytes: oldNative.bytes, newNativeBytes: proposed.bytes,
      protocolCounts: { protocolRecordCount: core.records.length, rawProtocolCandidateCount: core.candidateOutputs,
        transactionCount: core.governedTransactions, eventCount: old.eventCount },
      oldEventSetCommitment: old.eventSetCommitment, newEventSetCommitment: materialized.eventSetCommitment,
      oldTransitionChainCommitment: baseline.transitionChainCommitment, newTransitionChainCommitment: next.transitionChainCommitment,
      oldPayloadCommitment: digest(old), newPayloadCommitment: digest(corrected), relationalBindings,
      rawBlockSha256: sha(core.bytes), rawBlockBytes: core.bytes.length, replacementFields, ...(projectionChanged ? { projectionPatch } : {}) });
    priorOriginal = old;
    prior = corrected;
    await progress("suffix-replay", height);
    at("suffix-window", height);
    if (blocks.length - windowStart === MAX_AMO_CONTINUATION_BLOCKS || height === target.height) await closeWindow();
    if (height === target.height) {
      requireEvidence(blockHash === target.hash, "last block differs from requested tip");
      at("suffix-boundary", height);
      target = await nextTarget();
    }
  }
  if (nativePreparationPrefix !== undefined) {
    at("prefix-terminal", target.height);
    checkDeadline();
    requireEvidence(await verifyNativePreparation(nativePreparationPrefix, sourceBinding, checkDeadline, "closing") === true,
      "private preparation terminal or source changed at close");
  }
  at("replay-seal", target.height);
  if (privatePreparation) return { format: "work-amo-private-native-preparation-v1", qualified: false,
    publicationAuthority: false, calibrationOnly: true, selected: target, sourceBinding,
    canonicalObservation: historicalObservation, declarationEvidence: declaration, anchorEvidence: anchor,
    nativeRows: sealQualificationRows(blocks), counters: [blocks.length, totalOld, totalNew, totalRaw] };
  if (historicalBoundary) return { format: "work-amo-historical-sizing-replay-v1", qualified: false,
    publicationAuthority: false, tip: target, sourceBinding, observation: historicalObservation,
    counters: [blocks.length, totalOld, totalNew, totalRaw] };
  return { format: "work-amo-expanded-liquidity-replay-qualification-v3", qualified: true, declaration, anchor, tip: target,
    sourceBinding, blocks: sealQualificationRows(blocks) };
  } catch (error) {
    if (operation && error && (typeof error === "object" || typeof error === "function")) replayFailures.set(error, Object.freeze({...operation}));
    throw error;
  }
}
