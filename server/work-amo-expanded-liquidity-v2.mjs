// The 2,500,000-proof WORK book. It opens beside the 250,000-proof book under a
// declaration of its own; work-amo-expanded-liquidity.mjs stays as it was sealed.
import { createHash } from "node:crypto";
import { canonicalProtocolCandidateFromOutput } from "./canonical-op-return.mjs";
import { WORK_AMO_V5_DECLARATION_AUTHORITY_SCRIPT_PUBKEY, WORK_AMO_V5_DECLARATION_REGISTRY_ADDRESS } from "./work-amo-v5.mjs";
import { WORK_TOKEN_ID } from "./work-units.mjs";
import {
  WORK_AMO_LISTING_REGISTRY_SCRIPT, WORK_AMO_TIER_2500000_FACE_PROOFS, workAmoLiquidityTier,
} from "../src/shared/protocol/workAmoExpandedLiquidity.mjs";

export const EXPANDED_LIQUIDITY_V2_MODEL = "work-amo-expanded-liquidity-v2";
const [FEE_1, FEE_2] = workAmoLiquidityTier(WORK_AMO_TIER_2500000_FACE_PROOFS).fees;

const hash = value => typeof value === "string" && /^[0-9a-f]{64}$/u.test(value);
const integer = value => Number.isSafeInteger(value) && value >= 0;

// The pins need the confirmed declaration and must be in place before the first
// eligible block is sealed, so an offset below two blocks has no valid record.
export function expandedLiquidityV2DeclarationRecord(boundary) {
  const { firstEligibleBlockOffset: blocks, firstEligibleTransactionIndex: index } = boundary ?? {};
  if (!integer(blocks) || blocks < 2 || !integer(index)) return null;
  return [
    "pwm1:m:ProofOfWork.Me WORK AMO Expanded Liquidity Declaration",
    `model=${EXPANDED_LIQUIDITY_V2_MODEL}`, "network=livenet", `tokenId=${WORK_TOKEN_ID}`,
    "extends=pwt-sale-v8", `addedUnitFaceProofs=${WORK_AMO_TIER_2500000_FACE_PROOFS}`,
    `authorityInputZero=${WORK_AMO_V5_DECLARATION_AUTHORITY_SCRIPT_PUBKEY}`,
    `declarationRegistry=${WORK_AMO_V5_DECLARATION_REGISTRY_ADDRESS};minimumSats=546`,
    "authority=one exact canonical confirmed carrier, one qualifying declaration registry output, and the pinned authority input",
    `firstEligibleBlockOffset=${blocks}`, `firstEligibleTransactionIndex=${index}`,
    "eligibility=height is relative to confirmed declaration block; transaction index is relative to declaration transaction when block offset is zero and absolute otherwise; eligible from that position onward",
    "list=pwt1:list5;version=pwt-sale-v8;registrySats=546;anchorVout=2;anchorSats=546",
    "seal=pwt1:seal5;version=pwt-sale-v8;minimumRegistrySats=546",
    `liquidityFee1Sats=${FEE_1.sats};liquidityFee1Address=${FEE_1.address}`,
    `liquidityFee2Sats=${FEE_2.sats};liquidityFee2Address=${FEE_2.address}`,
    "payment=two exact distinct liquidity fee outputs at List, one to each liquidity fee address; registry and liquidity fees contribute once to marketplace fees after deriving terms; the locked ticket and miner fee remain separate",
    "terms=derive exact WORK subatoms from the signed face using the V8 position-ordered formula; freeze and settle under the same V8 authorization",
    "continuity=the 25000-proof and 250000-proof declarations, pending and confirmed listings, seal, settlement, transfers, precision, and historical terms continue unchanged",
  ].join("\n");
}

export function normalizeExpandedLiquidityV2Pins(value) {
  const record = expandedLiquidityV2DeclarationRecord(value);
  if (!record || !hash(value.txid) || !hash(value.blockHash) ||
      !integer(value.blockHeight) || value.blockHeight < 1 ||
      !integer(value.blockTransactionIndex) || value.blockTransactionIndex < 1 ||
      !integer(value.protocolVout) || value.recordOrdinal !== 0 ||
      !integer(value.registryPaymentVout) || value.protocolVout === value.registryPaymentVout ||
      !integer(value.blockHeight + value.firstEligibleBlockOffset)) return null;
  return {
    model: EXPANDED_LIQUIDITY_V2_MODEL, txid: value.txid, blockHeight: value.blockHeight,
    blockHash: value.blockHash, blockTransactionIndex: value.blockTransactionIndex,
    protocolVout: value.protocolVout, recordOrdinal: 0, registryPaymentVout: value.registryPaymentVout,
    firstEligibleBlockOffset: value.firstEligibleBlockOffset,
    firstEligibleTransactionIndex: value.firstEligibleTransactionIndex,
    recordSha256: createHash("sha256").update(record, "utf8").digest("hex"),
  };
}

function matchesPins(evidence, pins) {
  return Object.entries(pins).every(([key, expected]) => evidence[key] === expected);
}

export function expandedLiquidityV2FirstHeight(pins) {
  return pins.blockHeight + pins.firstEligibleBlockOffset;
}

// The context is the declaration sealed with the block. Nothing else, such as a
// configured txid or an open write switch, makes a position eligible.
export function expandedLiquidityV2PositionEligible(context, position) {
  const pins = normalizeExpandedLiquidityV2Pins(context);
  if (!pins || !matchesPins(context, pins) || !integer(position?.blockHeight) ||
      !integer(position.blockTransactionIndex) || !hash(position.blockHash)) return false;
  const firstHeight = expandedLiquidityV2FirstHeight(pins);
  return position.blockHeight > firstHeight ||
    (position.blockHeight === firstHeight && position.blockTransactionIndex >= pins.firstEligibleTransactionIndex);
}

// The caller resolves the active-chain block, its hash and the indexed position
// on its own. Core's getrawtransaction states no height: the checked block
// membership supplies it, and a height the transaction does state must match.
export function verifyExpandedLiquidityV2Declaration(pinsValue, { transaction, canonicalBlock, canonicalHash, indexedPosition } = {}) {
  const pins = normalizeExpandedLiquidityV2Pins(pinsValue);
  if (!pins || transaction?.txid !== pins.txid || transaction?.status?.confirmed !== true ||
      (transaction.status.block_height !== undefined && transaction.status.block_height !== pins.blockHeight) ||
      transaction.status.block_hash !== pins.blockHash ||
      canonicalHash !== pins.blockHash || canonicalBlock?.hash !== pins.blockHash ||
      canonicalBlock.height !== pins.blockHeight || canonicalBlock.tx?.[pins.blockTransactionIndex] !== pins.txid ||
      indexedPosition?.txid !== pins.txid || indexedPosition.blockHash !== pins.blockHash ||
      indexedPosition.blockHeight !== pins.blockHeight || indexedPosition.blockIndex !== pins.blockTransactionIndex ||
      transaction.vin?.[0]?.prevout?.scriptpubkey !== WORK_AMO_V5_DECLARATION_AUTHORITY_SCRIPT_PUBKEY ||
      !Array.isArray(transaction.vout)) return null;
  const record = expandedLiquidityV2DeclarationRecord(pins);
  const carriers = [], payments = [];
  for (const [vout, output] of transaction.vout.entries()) {
    const candidate = canonicalProtocolCandidateFromOutput(output);
    if (candidate?.decodeValid === true && candidate.text === record) carriers.push(vout);
    if (output?.scriptpubkey === WORK_AMO_LISTING_REGISTRY_SCRIPT &&
        Number.isSafeInteger(output.value) && output.value >= 546) payments.push(vout);
  }
  return carriers.length === 1 && carriers[0] === pins.protocolVout &&
    payments.length === 1 && payments[0] === pins.registryPaymentVout ? pins : null;
}

export function expandedLiquidityV2TransitionMatches(transition, declaration, blockHeight, blockHash) {
  const body = transition?.payload;
  const replayed = body?.expandedLiquidityV2;
  return Boolean(declaration && body?.network === "livenet" && body.complete === true &&
    body.blockAtomic === true && body.invalidZero === true && body.feeOnce === true &&
    body.blockHeight === blockHeight && body.blockHash === blockHash &&
    body.transitionChainCommitment?.model === "canonical-work-amo-raw-transition-chain-sha256-v1" &&
    hash(body.transitionChainCommitment.sha256) && replayed &&
    matchesPins(replayed, declaration));
}

function stop(reason) {
  const error = new Error(`work-amo-expanded-liquidity-v2-${reason}`);
  error.code = "WORK_AMO_EXPANDED_LIQUIDITY_V2_REPLAY_STOPPED";
  return error;
}

// `configured` is undefined when no pins are set, null when they are set but
// malformed. A tier that has started is inherited from the sealed block before
// this one. At the first eligible block the pinned declaration has to be read
// and verified. If that fails the block is not sealed: the worker retries, and
// clearing the pins is the only way to go on without the tier. The live 250k
// tier skips itself in that case, silently and for good.
export async function expandedLiquidityV2ForReplay({ blockHeight, previousBlockHash, priorTransition,
  configured, readBoundary }) {
  const sealed = priorTransition?.payload?.expandedLiquidityV2;
  if (sealed !== undefined) {
    const prior = normalizeExpandedLiquidityV2Pins(sealed);
    if (!prior || blockHeight <= expandedLiquidityV2FirstHeight(prior) ||
        !expandedLiquidityV2TransitionMatches(priorTransition, prior, blockHeight - 1, previousBlockHash)) {
      throw stop("sealed-declaration-invalid");
    }
    return prior;
  }
  if (configured === undefined) return null;
  const pins = normalizeExpandedLiquidityV2Pins(configured);
  if (!pins) throw stop("declaration-pins-invalid");
  if (blockHeight !== expandedLiquidityV2FirstHeight(pins)) return null;
  const verified = await readBoundary(pins);
  if (!verified) throw stop("declaration-unverified");
  return verified;
}

export async function expandedLiquidityV2Readiness({
  declaration, tipHeight, tipHash, baseAdmissionReady, writesEnabled,
  readCanonicalHash, readTransition, readSchema, readTip,
}) {
  const result = { declaration, tipHeight, tipHash, listingWritesEnabled: false, schemaReady: false,
    replayReady: false, reasonCode: "work-amo-expanded-liquidity-v2-declaration-unavailable" };
  if (!declaration || !integer(tipHeight) || !hash(tipHash)) return result;
  const firstHeight = expandedLiquidityV2FirstHeight(declaration);
  if (tipHeight < firstHeight) {
    result.reasonCode = "work-amo-expanded-liquidity-v2-before-boundary";
    return result;
  }
  try {
    const firstHash = firstHeight === tipHeight ? tipHash : await readCanonicalHash(firstHeight);
    const [firstTransition, currentTransition, schemaReady] = await Promise.all([
      readTransition(firstHeight, firstHash),
      firstHeight === tipHeight ? null : readTransition(tipHeight, tipHash),
      readSchema(),
    ]);
    const lastTransition = firstHeight === tipHeight ? firstTransition : currentTransition;
    result.schemaReady = schemaReady === true;
    result.replayReady = expandedLiquidityV2TransitionMatches(firstTransition, declaration, firstHeight, firstHash) &&
      expandedLiquidityV2TransitionMatches(lastTransition, declaration, tipHeight, tipHash);
    const tip = await readTip();
    if (tip?.height !== tipHeight || tip?.blockHash !== tipHash) {
      result.replayReady = false;
      result.reasonCode = "work-amo-expanded-liquidity-v2-tip-changed";
      return result;
    }
    result.listingWritesEnabled = result.schemaReady && result.replayReady &&
      baseAdmissionReady === true && writesEnabled === true;
    result.reasonCode = result.listingWritesEnabled ? "" :
      !result.schemaReady ? "work-amo-expanded-liquidity-v2-schema-unavailable" :
      !result.replayReady ? "work-amo-expanded-liquidity-v2-replay-unavailable" :
      "work-amo-expanded-liquidity-v2-writes-paused";
  } catch {
    result.replayReady = false;
    result.reasonCode = "work-amo-expanded-liquidity-v2-readiness-unavailable";
  }
  return result;
}
