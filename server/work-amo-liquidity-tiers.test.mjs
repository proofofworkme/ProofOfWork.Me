import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import * as bitcoin from "bitcoinjs-lib";
import { canonicalProtocolCandidateFromOutput } from "./canonical-op-return.mjs";
import { workListingLiquidityFees, workListingLiquidityFeeSats, workListingLiquidityPayment } from "./token-listing-lifecycle.mjs";
import {
  expandedLiquidityDeclarationRecord, normalizeExpandedLiquidityPins,
} from "./work-amo-expanded-liquidity.mjs";
import {
  expandedLiquidityV2DeclarationRecord, expandedLiquidityV2ForReplay, expandedLiquidityV2PositionEligible,
  expandedLiquidityV2Readiness, expandedLiquidityV2TransitionMatches, normalizeExpandedLiquidityV2Pins,
  verifyExpandedLiquidityV2Declaration,
} from "./work-amo-expanded-liquidity-v2.mjs";
import {
  WORK_AMO_V5_DECLARATION_AUTHORITY_SCRIPT_PUBKEY, WORK_AMO_V5_DECLARATION_REGISTRY_ADDRESS,
} from "./work-amo-v5.mjs";
import {
  WORK_AMO_V8_MODELS, deriveWorkAmoV8FrozenTerms, workAmoV8BroadcastDecision, workAmoV8UnitTerms,
} from "./work-amo-v8.mjs";
import {
  WORK_PRECISION_V2_STATIC_CONSTRAINT_DEFINITIONS, workAmoExpandedLiquiditySchemaReady,
  workAmoExpandedLiquidityV2SchemaReady, workPrecisionV2ConstraintAudit,
} from "./work-precision-v2-schema.mjs";
import { WORK_TOKEN_ID } from "./work-units.mjs";
import {
  WORK_AMO_FACE_PROOFS, WORK_AMO_LIQUIDITY_TIERS, WORK_AMO_LISTING_REGISTRY_SCRIPT, workAmoExpandedListFeeOutput,
  workAmoLiquidityTier, workAmoPaidListFees, workAmoTierListFeeOutputs,
} from "../src/shared/protocol/workAmoExpandedLiquidity.mjs";
import { WORK_AMO_BUY_BACK_BOOKS } from "../src/shared/protocol/workAmoBuyBack.mjs";

const repeat = pair => pair.repeat(32);
const sha256 = value => createHash("sha256").update(value).digest("hex");
const ADDRESS_15UU = "15uuUe7ZUgHKxEKp2KSXTkSGJr6yoGNvhs";
const ADDRESS_1GRR = "1GrrXUmBftWhGCF7XfVUQENY8Js6vUiueR";
const SCRIPT_15UU = "76a91435e1f038bdcb9a120596328de860dd9189375a3788ac";
const SCRIPT_1GRR = "76a914adf79c55d637a7163c4ac03d771de50e3e5615f088ac";

function carrier(record) {
  const data = Buffer.from(record, "utf8");
  return { value: 0, scriptpubkey: Buffer.concat(
    [Buffer.from([0x6a, 0x4d, data.length & 255, data.length >> 8]), data]).toString("hex") };
}

test("the live 250,000-proof declaration keeps its exact bytes and stored fields", () => {
  const record = expandedLiquidityDeclarationRecord({ firstEligibleBlockOffset: 36, firstEligibleTransactionIndex: 0 });
  assert.equal(Buffer.byteLength(record), 1408);
  assert.equal(sha256(record), "c5119c136904c733179772cf304bf30f0856c02f67cbc48f5fe5d32f0ade65f0");
  const live = { txid: "7437212cec947b0fc8d611f4ac79cb95be65179a6463c73ad15c9c6686daa47b", blockHeight: 978854,
    blockHash: repeat("a1"), blockTransactionIndex: 1066, protocolVout: 1, recordOrdinal: 0, registryPaymentVout: 0,
    firstEligibleBlockOffset: 36, firstEligibleTransactionIndex: 0 };
  // Sealed blocks carry these fields. A new or renamed one would break replay.
  assert.deepEqual(normalizeExpandedLiquidityPins(live), { model: "work-amo-expanded-liquidity-v1", ...live,
    recordSha256: "c5119c136904c733179772cf304bf30f0856c02f67cbc48f5fe5d32f0ade65f0" });
  // Neither declaration can stand in for the other.
  assert.equal(normalizeExpandedLiquidityV2Pins(live).model, "work-amo-expanded-liquidity-v2");
  assert.equal(expandedLiquidityV2PositionEligible(normalizeExpandedLiquidityPins(live),
    { blockHeight: 990000, blockHash: repeat("bb"), blockTransactionIndex: 0 }), false);
});

test("every face above 25,000 names its fees, and the scripts pay the named addresses", () => {
  assert.deepEqual(WORK_AMO_FACE_PROOFS, [25_000, 250_000, 2_500_000]);
  assert.deepEqual(WORK_AMO_LIQUIDITY_TIERS.map(tier => tier.unitFaceProofs), WORK_AMO_FACE_PROOFS.filter(face => face > 25_000));
  assert.deepEqual(WORK_AMO_LIQUIDITY_TIERS.map(tier => tier.statusKey), ["expandedLiquidity", "expandedLiquidityV2"]);
  assert.deepEqual(workAmoLiquidityTier(250_000).fees, [{ address: ADDRESS_1GRR, scriptPubKeyHex: SCRIPT_1GRR, sats: 5460 }]);
  assert.deepEqual(workAmoLiquidityTier(2_500_000).fees, [
    { address: ADDRESS_15UU, scriptPubKeyHex: SCRIPT_15UU, sats: 54600 },
    { address: ADDRESS_1GRR, scriptPubKeyHex: SCRIPT_1GRR, sats: 5460 }]);
  for (const tier of WORK_AMO_LIQUIDITY_TIERS) {
    assert.equal(tier.totalFeeSats, tier.fees.reduce((total, fee) => total + fee.sats, 0));
    for (const fee of tier.fees) {
      assert.equal(Buffer.from(bitcoin.address.toOutputScript(fee.address, bitcoin.networks.bitcoin)).toString("hex"), fee.scriptPubKeyHex);
      assert.notEqual(fee.scriptPubKeyHex, WORK_AMO_LISTING_REGISTRY_SCRIPT);
    }
  }
  for (const face of [25_000, 0, 50_000, 2_500_001, 25_000_000, "250000", null, undefined]) assert.equal(workAmoLiquidityTier(face), null);
  assert.deepEqual(WORK_AMO_BUY_BACK_BOOKS.map(book => book.unitFaceProofs), WORK_AMO_FACE_PROOFS);
  assert.deepEqual(WORK_AMO_BUY_BACK_BOOKS.map(book => book.address),
    ["19MXUmBgBN3nJr2V1yvEdysZBB8cYSaHk4", ADDRESS_1GRR, ADDRESS_15UU]);
});

const registry = { vout: 0, amountSats: 546, scriptPubKeyHex: WORK_AMO_LISTING_REGISTRY_SCRIPT };
const ticket = { vout: 2, amountSats: 546, scriptPubKeyHex: "51" };
const pay15uu = { vout: 3, amountSats: 54600, scriptPubKeyHex: SCRIPT_15UU };
const pay1Grr = { vout: 4, amountSats: 5460, scriptPubKeyHex: SCRIPT_1GRR };
const positions = { registryVout: 0, anchorVout: 2 };

test("a 2,500,000-proof List needs both exact fees on their own outputs", () => {
  const read = (outputs, at = positions) => workAmoTierListFeeOutputs(outputs, { unitFaceProofs: 2_500_000, ...at });
  const paid = [{ address: ADDRESS_15UU, sats: 54600, vout: 3 }, { address: ADDRESS_1GRR, sats: 5460, vout: 4 }];
  assert.deepEqual(read([registry, ticket, pay15uu, pay1Grr]), paid);
  assert.deepEqual(read([{ ...registry, amountSats: 546n }, ticket, { ...pay15uu, amountSats: "54600" }, { ...pay1Grr, amountSats: 5460n }]), paid);
  assert.deepEqual(read([registry, ticket, { ...pay1Grr, vout: 3 }, { ...pay15uu, vout: 4 }]).map(fee => [fee.sats, fee.vout]), [[54600, 4], [5460, 3]]);
  // Other outputs, even to the same addresses, are ordinary payments.
  assert.deepEqual(read([registry, ticket, pay15uu, pay1Grr, { ...pay15uu, vout: 5, amountSats: 900 }, { ...pay1Grr, vout: 6, amountSats: 901 }]), paid);
  for (const outputs of [
    [registry, ticket], [registry, ticket, pay15uu], [registry, ticket, pay1Grr],
    [registry, ticket, { ...pay15uu, amountSats: 54599 }, pay1Grr], [registry, ticket, { ...pay15uu, amountSats: 54601 }, pay1Grr],
    [registry, ticket, pay15uu, { ...pay1Grr, amountSats: 5459 }], [registry, ticket, pay15uu, { ...pay1Grr, amountSats: 5461 }],
    [registry, ticket, { ...pay15uu, amountSats: 5460 }, { ...pay1Grr, amountSats: 54600 }],
    [registry, ticket, pay15uu, { ...pay15uu, vout: 5 }, pay1Grr], [registry, ticket, pay15uu, pay1Grr, { ...pay1Grr, vout: 5 }],
    [registry, ticket, { ...pay15uu, amountSats: 60060 }],
    [registry, { ...pay15uu, vout: 2 }, pay1Grr], [{ ...registry, amountSats: 547 }, ticket, pay15uu, pay1Grr],
    [{ ...registry, scriptPubKeyHex: "51" }, ticket, pay15uu, pay1Grr],
  ]) assert.equal(read(outputs), null);
  for (const at of [{ registryVout: 0, anchorVout: 3 }, { registryVout: 2, anchorVout: 2 }, { registryVout: -1, anchorVout: 2 }]) {
    assert.equal(read([registry, ticket, pay15uu, pay1Grr], at), null);
  }
  assert.equal(workAmoTierListFeeOutputs([registry, ticket, pay15uu, pay1Grr], { unitFaceProofs: 25_000, ...positions }), null);
  assert.equal(workAmoTierListFeeOutputs(null, { unitFaceProofs: 2_500_000, ...positions }), null);
});

test("for the 250,000 face the shared reader agrees with the original one on every output set", () => {
  const values = [545, 546, 547, 5459, 5460, 5461, 54600];
  const scripts = [WORK_AMO_LISTING_REGISTRY_SCRIPT, SCRIPT_1GRR, SCRIPT_15UU, "51"];
  let seed = 20261229, accepted = 0;
  const next = limit => {
    seed = (seed + 0x6d2b79f5) | 0;
    let mixed = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) % limit;
  };
  for (let round = 0; round < 20_000; round += 1) {
    const outputs = Array.from({ length: 2 + next(5) }, (_, vout) =>
      ({ vout, amountSats: values[next(values.length)], scriptPubKeyHex: scripts[next(scripts.length)] }));
    if (next(3)) outputs[0] = registry;
    const at = { registryVout: next(4) ? 0 : next(4), anchorVout: next(8) ? 2 : next(4) };
    const original = workAmoExpandedListFeeOutput(outputs, at);
    const shared = workAmoTierListFeeOutputs(outputs, { unitFaceProofs: 250_000, ...at });
    assert.deepEqual(shared, original === null ? null : [{ address: ADDRESS_1GRR, sats: 5460, vout: original }]);
    if (original !== null) accepted += 1;
  }
  assert.ok(accepted > 500, `only ${accepted} accepted sets were compared`);
});

function listing(face, extra = {}) {
  const authorization = { version: "pwt-sale-v8", unitFaceProofs: face };
  return { tokenId: WORK_TOKEN_ID, unitFaceProofs: face, saleAuthorization: authorization, frozenTerms: { ...authorization }, ...extra };
}

test("a listing row states exactly the fees its List paid", () => {
  const fees = [{ address: ADDRESS_15UU, sats: 54600, vout: 3 }, { address: ADDRESS_1GRR, sats: 5460, vout: 4 }];
  const small = listing(25_000);
  assert.deepEqual([workListingLiquidityFees(small), workListingLiquidityFeeSats(small), workListingLiquidityPayment(small)], [[], 0, null]);
  const large = listing(250_000, { liquidityFeeSats: 5460, liquidityFeeVout: 3 });
  assert.deepEqual(workListingLiquidityFees(large), [{ address: ADDRESS_1GRR, sats: 5460, vout: 3 }]);
  assert.equal(workListingLiquidityFeeSats(large), 5460);
  assert.deepEqual(Object.entries(workListingLiquidityPayment(large)),
    [["liquidityFeeSats", 5460], ["liquidityFeeVout", 3], ["liquidityFeeAddress", ADDRESS_1GRR]]);
  const largest = listing(2_500_000, { liquidityFees: fees });
  assert.deepEqual(workListingLiquidityFees(largest), fees);
  assert.equal(workListingLiquidityFeeSats(largest), 60_060);
  assert.deepEqual(workListingLiquidityPayment(largest), { liquidityFees: fees });
  assert.notEqual(workListingLiquidityPayment(largest).liquidityFees, fees);
  // One face's fields never satisfy another's, and an unproven fee is never shown.
  for (const wrong of [
    listing(250_000), listing(250_000, { liquidityFees: fees }), listing(250_000, { liquidityFeeSats: 5460, liquidityFeeVout: 2 }),
    listing(250_000, { liquidityFeeSats: 54600, liquidityFeeVout: 3 }),
    listing(2_500_000), listing(2_500_000, { liquidityFeeSats: 5460, liquidityFeeVout: 3 }),
    listing(2_500_000, { liquidityFees: [] }), listing(2_500_000, { liquidityFees: [fees[0]] }),
    listing(2_500_000, { liquidityFees: [...fees].reverse() }), listing(2_500_000, { liquidityFees: [...fees, fees[1]] }),
    listing(2_500_000, { liquidityFees: [fees[0], { ...fees[1], vout: 3 }] }),
    listing(2_500_000, { liquidityFees: [{ ...fees[0], vout: 2 }, fees[1]] }),
    listing(2_500_000, { liquidityFees: [{ ...fees[0], sats: 54601 }, fees[1]] }),
    listing(2_500_000, { liquidityFees: [{ ...fees[0], address: ADDRESS_1GRR }, fees[1]] }),
    listing(2_500_000, { liquidityFees: [{ ...fees[0], vout: "3" }, fees[1]] }),
  ]) {
    for (const read of [workListingLiquidityFees, workListingLiquidityFeeSats, workListingLiquidityPayment]) {
      assert.throws(() => read(wrong), /missing its verified liquidity fee output/u);
    }
  }
  assert.equal(workAmoPaidListFees(fees, 250_000), null);
  assert.equal(workListingLiquidityPayment({ ...largest, tokenId: repeat("ab") }), null);
});

const boundary = { firstEligibleBlockOffset: 144, firstEligibleTransactionIndex: 0 };
const record = expandedLiquidityV2DeclarationRecord(boundary);
const pins = normalizeExpandedLiquidityV2Pins({ txid: repeat("11"), blockHeight: 1_000_000, blockHash: repeat("a0"),
  blockTransactionIndex: 3, protocolVout: 1, recordOrdinal: 0, registryPaymentVout: 0, ...boundary });
const registryPayment = { value: 546, scriptpubkey: WORK_AMO_LISTING_REGISTRY_SCRIPT };
const evidence = {
  transaction: { txid: pins.txid, status: { confirmed: true, block_hash: pins.blockHash },
    vin: [{ prevout: { scriptpubkey: WORK_AMO_V5_DECLARATION_AUTHORITY_SCRIPT_PUBKEY } }],
    vout: [registryPayment, carrier(record), { value: 6226, scriptpubkey: WORK_AMO_V5_DECLARATION_AUTHORITY_SCRIPT_PUBKEY }] },
  canonicalHash: pins.blockHash,
  canonicalBlock: { hash: pins.blockHash, height: pins.blockHeight, tx: [repeat("01"), repeat("02"), repeat("03"), pins.txid] },
  indexedPosition: { txid: pins.txid, blockHash: pins.blockHash, blockHeight: pins.blockHeight, blockIndex: 3 },
};

test("the saved declaration text is the exact record for a 144-block delay", () => {
  const saved = readFileSync(new URL("../declarations/work-amo-expanded-liquidity-v2.txt", import.meta.url));
  assert.deepEqual(saved, Buffer.from(record, "utf8"));
  assert.equal(saved.length, 1606);
  assert.equal(sha256(saved), "0752736e9094ec12615cce240f202e117aa529aa22a79e5c511bab3b8b5446c4");
  assert.equal(pins.recordSha256, sha256(saved));
  assert.equal(canonicalProtocolCandidateFromOutput(carrier(record)).text, record);
  const lines = record.split("\n");
  for (const line of ["model=work-amo-expanded-liquidity-v2", "network=livenet", `tokenId=${WORK_TOKEN_ID}`, "extends=pwt-sale-v8",
    "addedUnitFaceProofs=2500000", "firstEligibleBlockOffset=144", "firstEligibleTransactionIndex=0",
    `declarationRegistry=${WORK_AMO_V5_DECLARATION_REGISTRY_ADDRESS};minimumSats=546`,
    `liquidityFee1Sats=54600;liquidityFee1Address=${ADDRESS_15UU}`, `liquidityFee2Sats=5460;liquidityFee2Address=${ADDRESS_1GRR}`,
  ]) assert.ok(lines.includes(line), line);
  // Pins cannot be in place before an earlier block than this.
  for (const offset of [0, 1, -1, 1.5, "144", undefined]) {
    assert.equal(expandedLiquidityV2DeclarationRecord({ ...boundary, firstEligibleBlockOffset: offset }), null);
  }
  assert.ok(expandedLiquidityV2DeclarationRecord({ ...boundary, firstEligibleBlockOffset: 2 }));
});

test("only the confirmed, canonical and indexed declaration verifies", () => {
  assert.deepEqual(verifyExpandedLiquidityV2Declaration(pins, evidence), pins);
  const tx = evidence.transaction;
  const withTx = change => ({ ...evidence, transaction: { ...tx, ...change } });
  assert.deepEqual(verifyExpandedLiquidityV2Declaration(pins, withTx({ status: { ...tx.status, block_height: pins.blockHeight } })), pins);
  for (const wrong of [
    {}, withTx({ txid: repeat("12") }), withTx({ status: { confirmed: false } }), withTx({ status: { ...tx.status, block_hash: repeat("de") } }),
    withTx({ status: { ...tx.status, block_height: pins.blockHeight + 1 } }), withTx({ vin: [] }), withTx({ vout: null }),
    withTx({ vin: [{ prevout: { scriptpubkey: "51" } }] }), withTx({ vout: [registryPayment, carrier(`${record}!`)] }),
    withTx({ vout: [registryPayment, carrier(expandedLiquidityV2DeclarationRecord({ ...boundary, firstEligibleBlockOffset: 145 }))] }),
    withTx({ vout: [registryPayment, carrier(expandedLiquidityDeclarationRecord(boundary))] }),
    withTx({ vout: [...tx.vout, carrier(record)] }), withTx({ vout: [...tx.vout, registryPayment] }),
    withTx({ vout: [{ ...registryPayment, value: 545 }, carrier(record)] }), withTx({ vout: [carrier(record), registryPayment] }),
    { ...evidence, canonicalHash: repeat("de") }, { ...evidence, canonicalHash: null }, { ...evidence, canonicalBlock: null },
    { ...evidence, canonicalBlock: { ...evidence.canonicalBlock, height: pins.blockHeight + 1 } },
    { ...evidence, canonicalBlock: { ...evidence.canonicalBlock, tx: [] } },
    { ...evidence, indexedPosition: null }, { ...evidence, indexedPosition: { ...evidence.indexedPosition, blockIndex: 2 } },
    { ...evidence, indexedPosition: { ...evidence.indexedPosition, blockHash: repeat("de") } },
  ]) assert.equal(verifyExpandedLiquidityV2Declaration(pins, wrong), null);
  for (const wrong of [null, {}, { ...pins, txid: "x" }, { ...pins, blockHeight: 0 }, { ...pins, blockTransactionIndex: 0 },
    { ...pins, recordOrdinal: 1 }, { ...pins, registryPaymentVout: null }, { ...pins, registryPaymentVout: 1 },
    { ...pins, firstEligibleBlockOffset: 1 }, { ...pins, firstEligibleTransactionIndex: -1 }]) {
    assert.equal(normalizeExpandedLiquidityV2Pins(wrong), null);
  }
});

const first = pins.blockHeight + 144;

test("Lists become eligible at the declared position and stay so", () => {
  const at = (blockHeight, blockTransactionIndex, context = pins) =>
    expandedLiquidityV2PositionEligible(context, { blockHeight, blockTransactionIndex, blockHash: repeat("bb") });
  assert.deepEqual([at(pins.blockHeight, 4), at(first - 1, 5000), at(first, 0), at(first, 9), at(first + 1, 0)], [false, false, true, true, true]);
  const later = normalizeExpandedLiquidityV2Pins({ ...pins, firstEligibleTransactionIndex: 7 });
  assert.deepEqual([at(first, 6, later), at(first, 7, later), at(first + 1, 0, later)], [false, true, true]);
  for (const context of [null, {}, { ...pins, recordSha256: repeat("00") }, { ...pins, model: "work-amo-expanded-liquidity-v1" }]) {
    assert.equal(at(first + 1, 0, context), false);
  }
  assert.equal(expandedLiquidityV2PositionEligible(pins, { blockHeight: first, blockTransactionIndex: 0 }), false);
});

function transition(blockHeight, blockHash, declaration = pins) {
  return { payload: { network: "livenet", complete: true, blockAtomic: true, invalidZero: true, feeOnce: true, blockHeight, blockHash,
    transitionChainCommitment: { model: "canonical-work-amo-raw-transition-chain-sha256-v1", sha256: repeat("12") },
    ...(declaration ? { expandedLiquidityV2: declaration } : {}) } };
}

test("the indexer stops at the first eligible block unless the pinned declaration verifies", async () => {
  const before = { previousBlockHash: repeat("bc"), priorTransition: transition(first - 1, repeat("bc"), null) };
  const never = async () => assert.fail("the boundary was read too early");
  const replay = options => expandedLiquidityV2ForReplay({ blockHeight: first, configured: pins, readBoundary: async () => pins, ...before, ...options });
  assert.deepEqual(await replay({}), pins);
  assert.deepEqual(await replay({ priorTransition: null }), pins);
  // No pins, or a block on either side of the boundary: nothing to read.
  assert.equal(await replay({ configured: undefined, readBoundary: never }), null);
  assert.equal(await replay({ blockHeight: first - 1, readBoundary: never }), null);
  assert.equal(await replay({ blockHeight: first + 1, readBoundary: never }), null, "pins set too late never open the tier");
  // A read that proves nothing must not seal the block without the tier.
  for (const readBoundary of [async () => null, async () => undefined]) {
    await assert.rejects(replay({ readBoundary }), error => error.code === "WORK_AMO_EXPANDED_LIQUIDITY_V2_REPLAY_STOPPED" &&
      error.message === "work-amo-expanded-liquidity-v2-declaration-unverified");
  }
  await assert.rejects(replay({ readBoundary: async () => { throw new Error("Core is offline"); } }), /Core is offline/u);
  for (const configured of [null, {}, { ...pins, txid: "bad" }, { ...pins, firstEligibleBlockOffset: 1 }]) {
    await assert.rejects(replay({ configured, blockHeight: first - 50, readBoundary: never }), /declaration-pins-invalid/u);
  }

  // Once open, the sealed block before this one carries it, with or without pins.
  const inherit = options => replay({ blockHeight: first + 1, previousBlockHash: repeat("cd"),
    priorTransition: transition(first, repeat("cd")), configured: undefined, readBoundary: never, ...options });
  assert.deepEqual(await inherit({}), pins);
  assert.deepEqual(await inherit({ configured: null }), pins);
  assert.deepEqual(await inherit({ configured: normalizeExpandedLiquidityV2Pins({ ...pins, txid: repeat("77") }) }), pins,
    "other pins never replace an open tier");
  assert.deepEqual(await inherit({ blockHeight: first + 500, priorTransition: transition(first + 499, repeat("cd")) }), pins);
  // An open tier can stop the indexer but never quietly close.
  for (const wrong of [{ previousBlockHash: repeat("ce") }, { blockHeight: first + 2 },
    { priorTransition: transition(first, repeat("cd"), { ...pins, recordSha256: repeat("00") }) },
    { priorTransition: { payload: { ...transition(first, repeat("cd")).payload, expandedLiquidityV2: null } } },
    { priorTransition: { payload: { ...transition(first, repeat("cd")).payload, complete: false } } },
    { blockHeight: first, priorTransition: transition(first - 1, repeat("cd")) }]) {
    await assert.rejects(inherit(wrong), /sealed-declaration-invalid/u);
  }
  assert.equal(expandedLiquidityV2TransitionMatches(transition(first, repeat("cd")), pins, first, repeat("cd")), true);
  assert.equal(expandedLiquidityV2TransitionMatches({ payload: { ...transition(first, repeat("cd"), null).payload, expandedLiquidity: pins } },
    pins, first, repeat("cd")), false, "the 250,000 key cannot carry this declaration");
});

test("the List switch needs the start block, the database check, replay, base admission and the operator", async () => {
  const tip = { height: first + 3, blockHash: repeat("a2") };
  const ready = { declaration: pins, tipHeight: tip.height, tipHash: tip.blockHash, writesEnabled: true, baseAdmissionReady: true,
    readTip: async () => tip, readSchema: async () => true, readCanonicalHash: async () => repeat("a1"),
    readTransition: async (height, hash) => transition(height, hash) };
  const read = async change => {
    const state = await expandedLiquidityV2Readiness({ ...ready, ...change });
    return [state.listingWritesEnabled, state.schemaReady, state.replayReady, state.reasonCode.replace("work-amo-expanded-liquidity-v2-", "")];
  };
  assert.deepEqual(await read({}), [true, true, true, ""]);
  const start = { tipHeight: first, tipHash: repeat("a1"), readTip: async () => ({ height: first, blockHash: repeat("a1") }) };
  assert.deepEqual(await read(start), [true, true, true, ""]);
  assert.deepEqual(await read({ declaration: null }), [false, false, false, "declaration-unavailable"]);
  assert.deepEqual(await read({ tipHeight: first - 1 }), [false, false, false, "before-boundary"]);
  assert.deepEqual(await read({ writesEnabled: false }), [false, true, true, "writes-paused"]);
  assert.deepEqual(await read({ baseAdmissionReady: false }), [false, true, true, "writes-paused"]);
  assert.deepEqual(await read({ readSchema: async () => false }), [false, false, true, "schema-unavailable"]);
  for (const missing of [first, tip.height]) {
    assert.deepEqual(await read({ readTransition: async (height, hash) => height === missing ? null : transition(height, hash) }),
      [false, true, false, "replay-unavailable"]);
  }
  assert.deepEqual(await read({ readTip: async () => ({ ...tip, blockHash: repeat("de") }) }), [false, true, false, "tip-changed"]);
  assert.deepEqual(await read({ readTransition: async () => { throw new Error("offline"); } }), [false, false, false, "readiness-unavailable"]);
});

const authorization = { ...WORK_AMO_V8_MODELS, version: "pwt-sale-v8", tokenId: WORK_TOKEN_ID, ticker: "WORK", unitFaceProofs: 2_500_000,
  network: "livenet", nonce: "tier-terms", buyerAddress: "", expiresAt: "", registryAddress: WORK_AMO_V5_DECLARATION_REGISTRY_ADDRESS,
  sellerAddress: "bc1p0uxp0axptr8rg9dndgtlwxn00j4hq8m88kg80tqd0t6045putwhq5ca7ed", sellerPublicKey: `02${"1".repeat(64)}`,
  anchorVout: 2, anchorValueSats: 546, anchorSigHashType: 0x83, anchorType: "sale-ticket-v1", anchorScriptPubKey: `76a914${"2".repeat(40)}88ac` };

test("a 2,500,000-proof List freezes ten times the WORK of a 250,000 one at the same value", () => {
  const networkValueBeforeQ8 = "7000000000000000";
  const derive = (face, contexts) => deriveWorkAmoV8FrozenTerms({ ...authorization, unitFaceProofs: face }, {
    activationHeight: 900_000, listingBondContributionQ8: "363636000000000", networkValueBeforeQ8, spendableAmountSubatoms: "210000000000000000000000",
    listingPosition: { blockHash: repeat("bb"), blockHeight: first, blockTransactionIndex: 2, protocolVout: 1, recordOrdinal: 0 }, ...contexts });
  const terms = derive(2_500_000, { expandedLiquidityV2: pins });
  assert.equal(terms.valid, true);
  const { unitAmountSubatoms, unitPriceSats, unitMinimumPriceSats, unitFaceProofs } = terms.frozenTerms;
  assert.deepEqual([unitFaceProofs, unitPriceSats, unitMinimumPriceSats], [2_500_000, "2500000", "2500000"]);
  assert.equal(BigInt(unitAmountSubatoms), 2_500_000n * 21_000_000n * 10n ** 16n * 10n ** 8n / BigInt(networkValueBeforeQ8));
  assert.equal(BigInt(unitAmountSubatoms) / 10n, BigInt(workAmoV8UnitTerms({ networkValueBeforeQ8, unitFaceProofs: 250_000 }).unitAmountSubatoms));
  for (const contexts of [{}, { expandedLiquidityV2: null }, { expandedLiquidity: pins }, { expandedLiquidityV2: { ...pins, firstEligibleBlockOffset: 145 } }]) {
    assert.equal(derive(2_500_000, contexts).reasonCode, "work-amo-expanded-liquidity-v2-declaration-unavailable");
  }
  assert.equal(derive(250_000, { expandedLiquidityV2: pins }).reasonCode, "work-amo-expanded-liquidity-declaration-unavailable");
  assert.equal(derive(25_000, {}).valid, true);
});

test("each larger List is admitted by its own switch and its own fees", () => {
  const decide = (face, status, feesValid = true) => {
    const decision = workAmoV8BroadcastDecision([{ action: "list5", authVersion: "pwt-sale-v8", canonicalParsed: true, paysWorkRegistry: true,
      registryAddress: WORK_AMO_V5_DECLARATION_REGISTRY_ADDRESS, saleAuthorization: { ...authorization, unitFaceProofs: face },
      signedShapeValid: true, ticker: "WORK", tokenId: WORK_TOKEN_ID, tokenProtocolMessageCount: 1, expandedLiquidityFeeValid: feesValid }],
    { network: "livenet", metadata: { protocolWritesEnabled: true, listingWritesEnabled: true, activation: { activationHeight: 900_000 }, ...status } });
    return decision.allowed ? "allowed" : `${decision.statusCode} ${decision.reasonCode}`;
  };
  const open = { listingWritesEnabled: true }, shut = { listingWritesEnabled: false };
  const closed = "503 work-amo-expanded-liquidity-admission-unavailable";
  assert.equal(decide(25_000, {}, undefined), "allowed");
  assert.equal(decide(250_000, { expandedLiquidity: open, expandedLiquidityV2: shut }), "allowed");
  assert.equal(decide(250_000, { expandedLiquidity: shut, expandedLiquidityV2: open }), closed);
  assert.equal(decide(2_500_000, { expandedLiquidity: shut, expandedLiquidityV2: open }), "allowed");
  assert.equal(decide(2_500_000, { expandedLiquidity: open, expandedLiquidityV2: shut }), closed);
  assert.equal(decide(2_500_000, { expandedLiquidity: open }), closed);
  assert.equal(decide(2_500_000, { expandedLiquidityV2: open }, false), "400 work-amo-expanded-liquidity-fee-invalid");
  assert.equal(decide(2_500_000, { expandedLiquidityV2: open }, undefined), "allowed", "the helper's default flag");
  assert.equal(decide(5_000_000, { expandedLiquidity: open, expandedLiquidityV2: open }), "400 work-amo-v8-face-unit-invalid");
});

test("the database check widens in exact steps and keeps December's step unchanged", () => {
  const one = WORK_PRECISION_V2_STATIC_CONSTRAINT_DEFINITIONS.v8Values;
  const faces = list => one.replace("(unit_face_proofs = 25000)", `(unit_face_proofs = ANY (ARRAY[${list}]))`);
  const two = faces("25000, 250000"), three = faces("25000, 250000, 2500000");
  assert.deepEqual([one, two, three].map(workAmoExpandedLiquiditySchemaReady), [false, true, true]);
  assert.deepEqual([one, two, three].map(workAmoExpandedLiquidityV2SchemaReady), [false, false, true]);
  const audit = v8Values => workPrecisionV2ConstraintAudit({ ...WORK_PRECISION_V2_STATIC_CONSTRAINT_DEFINITIONS, v8Values }).v8ValuesReady;
  assert.deepEqual([one, two, three].map(audit), [true, true, true]);
  for (const wrong of [null, "", faces("25000, 2500000"), faces("250000, 25000, 2500000"), faces("25000, 250000, 2500000, 25000000"),
    three.replace("unit_price_sats = unit_face_proofs", "true")]) {
    assert.deepEqual([workAmoExpandedLiquiditySchemaReady(wrong), workAmoExpandedLiquidityV2SchemaReady(wrong), audit(wrong)], [false, false, false]);
  }
  const sql = readFileSync(new URL("./sql/proof-indexer-v1.sql", import.meta.url), "utf8");
  const [december] = sql.match(/DO \$expanded_work_face\$\n.*?\n\$expanded_work_face\$;\n/su);
  assert.equal(sha256(december), "7c94c10422f070e31759d1f08d0a7d7c3988f635010138d1eb98834ce33596d9");
  assert.equal(sql.match(/DO \$tier_2500000_work_face\$/gu).length, 1);
  assert.ok(sql.indexOf("$tier_2500000_work_face$") > sql.indexOf(december), "a fresh check passes through December's step first");
  assert.equal(sql.match(/unit_face_proofs IN \(25000, 250000, 2500000\)/gu).length, 2);
});
