import { WORK_TOKEN_ID } from "./work-units.mjs";
import { WORK_AMO_EXPANDED_FACE_PROOFS, WORK_AMO_LIQUIDITY_FEE_ADDRESS,
  workAmoLiquidityTier, workAmoPaidListFees } from "../src/shared/protocol/workAmoExpandedLiquidity.mjs";
import { workAmoBookFace } from "../src/shared/protocol/workAmoBookFace.mjs";

const TXID_PATTERN = /^[0-9a-f]{64}$/u;

export function tokenListingTransactionCanProjectActive(status) {
  return ["confirmed", "pending"].includes(
    String(status ?? "").trim().toLowerCase(),
  );
}

export function tokenListingCanProjectCloseActivity(listing) {
  const closedTxid = String(listing?.closedTxid ?? "")
    .trim()
    .toLowerCase();
  return (
    listing?.closedConfirmed === true &&
    TXID_PATTERN.test(closedTxid)
  );
}

export function workListingFaceProofs(listing) {
  return listing?.tokenId === WORK_TOKEN_ID ? workAmoBookFace(listing) : undefined;
}

// Read the verified opening event. The amount locked in the sale ticket is
// principal. Only the separately validated payments enter List fee flow: none
// for a 25,000-proof List, one for a 250,000 and two for a 2,500,000.
export function workListingLiquidityFees(listing) {
  const face = workListingFaceProofs(listing);
  if (!workAmoLiquidityTier(face)) return [];
  const paid = workAmoPaidListFees(face === WORK_AMO_EXPANDED_FACE_PROOFS
    ? [{ address: WORK_AMO_LIQUIDITY_FEE_ADDRESS, sats: listing.liquidityFeeSats, vout: listing.liquidityFeeVout }]
    : listing.liquidityFees, face);
  if (!paid) throw new Error("Expanded WORK listing is missing its verified liquidity fee output.");
  return paid;
}

export function workListingLiquidityFeeSats(listing) {
  return workListingLiquidityFees(listing).reduce((total, fee) => total + fee.sats, 0);
}

// The same payment as row fields. A 250,000-proof row keeps its original three.
// The indexer ties those to the first declaration, so no other face carries them.
export function workListingLiquidityPayment(listing) {
  const fees = workListingLiquidityFees(listing);
  if (fees.length === 0) return null;
  if (workListingFaceProofs(listing) !== WORK_AMO_EXPANDED_FACE_PROOFS) return { liquidityFees: fees };
  const [{ sats, vout, address }] = fees;
  return { liquidityFeeSats: sats, liquidityFeeVout: vout, liquidityFeeAddress: address };
}
