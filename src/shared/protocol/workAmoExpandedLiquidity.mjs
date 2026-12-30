export const WORK_AMO_EXPANDED_FACE_PROOFS = 250_000;
export const WORK_AMO_TIER_2500000_FACE_PROOFS = 2_500_000;
export const WORK_AMO_FACE_PROOFS = Object.freeze([
  25_000, WORK_AMO_EXPANDED_FACE_PROOFS, WORK_AMO_TIER_2500000_FACE_PROOFS,
]);
export const WORK_AMO_LIQUIDITY_FEE_SATS = 5_460;
export const WORK_AMO_LIQUIDITY_FEE_ADDRESS = "1GrrXUmBftWhGCF7XfVUQENY8Js6vUiueR";
export const WORK_AMO_LIQUIDITY_FEE_SCRIPT = "76a914adf79c55d637a7163c4ac03d771de50e3e5615f088ac";
export const WORK_AMO_LISTING_REGISTRY_SCRIPT = "76a914373fb7e4166289b3e09a82ac74c4d2c4dccdaa0288ac";

export function workAmoExpandedListFeeOutput(outputs, { registryVout, anchorVout }) {
  if (!Array.isArray(outputs) || !Number.isSafeInteger(registryVout) ||
      registryVout < 0 || anchorVout !== 2 || registryVout === anchorVout) return null;
  const registry = outputs.find(output => output.vout === registryVout);
  if (registry?.scriptPubKeyHex !== WORK_AMO_LISTING_REGISTRY_SCRIPT ||
      String(registry.amountSats) !== "546") return null;
  const fees = outputs.filter(output => output.scriptPubKeyHex === WORK_AMO_LIQUIDITY_FEE_SCRIPT &&
    String(output.amountSats) === String(WORK_AMO_LIQUIDITY_FEE_SATS) &&
    Number.isSafeInteger(output.vout) && output.vout >= 0 &&
    output.vout !== registryVout && output.vout !== anchorVout);
  return fees.length === 1 ? fees[0].vout : null;
}

// Every face above the original 25,000 names its own List fees here, in the
// order a wallet adds them. `statusKey` is where that tier's verified
// declaration and admission state live in replay inputs, sealed transitions and
// the API status. A larger face without an entry has no rule: refuse it.
export const WORK_AMO_LIQUIDITY_TIERS = Object.freeze([
  Object.freeze({
    unitFaceProofs: WORK_AMO_EXPANDED_FACE_PROOFS,
    statusKey: "expandedLiquidity",
    fees: Object.freeze([
      Object.freeze({ address: WORK_AMO_LIQUIDITY_FEE_ADDRESS,
        scriptPubKeyHex: WORK_AMO_LIQUIDITY_FEE_SCRIPT, sats: WORK_AMO_LIQUIDITY_FEE_SATS }),
    ]),
    totalFeeSats: WORK_AMO_LIQUIDITY_FEE_SATS,
  }),
  Object.freeze({
    unitFaceProofs: WORK_AMO_TIER_2500000_FACE_PROOFS,
    statusKey: "expandedLiquidityV2",
    fees: Object.freeze([
      Object.freeze({ address: "15uuUe7ZUgHKxEKp2KSXTkSGJr6yoGNvhs",
        scriptPubKeyHex: "76a91435e1f038bdcb9a120596328de860dd9189375a3788ac", sats: 54_600 }),
      Object.freeze({ address: WORK_AMO_LIQUIDITY_FEE_ADDRESS,
        scriptPubKeyHex: WORK_AMO_LIQUIDITY_FEE_SCRIPT, sats: WORK_AMO_LIQUIDITY_FEE_SATS }),
    ]),
    totalFeeSats: 60_060,
  }),
]);

export function workAmoLiquidityTier(unitFaceProofs) {
  return WORK_AMO_LIQUIDITY_TIERS.find(tier => tier.unitFaceProofs === unitFaceProofs) ?? null;
}

// Each fee is exactly one output with the exact script and amount. The registry
// output and the sale ticket never count as a fee. The result keeps the tier's
// fee order, whatever order the outputs have in the transaction.
export function workAmoTierListFeeOutputs(outputs, { unitFaceProofs, registryVout, anchorVout }) {
  const tier = workAmoLiquidityTier(unitFaceProofs);
  if (!tier || !Array.isArray(outputs) || !Number.isSafeInteger(registryVout) ||
      registryVout < 0 || anchorVout !== 2 || registryVout === anchorVout) return null;
  const registry = outputs.find(output => output.vout === registryVout);
  if (registry?.scriptPubKeyHex !== WORK_AMO_LISTING_REGISTRY_SCRIPT ||
      String(registry.amountSats) !== "546") return null;
  const fees = [];
  for (const { address, scriptPubKeyHex, sats } of tier.fees) {
    const matches = outputs.filter(output => output.scriptPubKeyHex === scriptPubKeyHex &&
      String(output.amountSats) === String(sats) && Number.isSafeInteger(output.vout) && output.vout >= 0 &&
      output.vout !== registryVout && output.vout !== anchorVout);
    if (matches.length !== 1) return null;
    fees.push({ address, sats, vout: matches[0].vout });
  }
  return new Set(fees.map(fee => fee.vout)).size === fees.length ? fees : null;
}

// Fees recorded on a verified opening. Null unless they are exactly this tier's
// fees, in its order, on distinct outputs other than the sale ticket.
export function workAmoPaidListFees(recorded, unitFaceProofs) {
  const tier = workAmoLiquidityTier(unitFaceProofs);
  if (!tier || !Array.isArray(recorded) || recorded.length !== tier.fees.length) return null;
  const paid = [];
  for (const [index, { address, sats }] of tier.fees.entries()) {
    const fee = recorded[index];
    if (fee?.address !== address || fee.sats !== sats || !Number.isSafeInteger(fee.vout) ||
        fee.vout < 0 || fee.vout === 2 || paid.some(other => other.vout === fee.vout)) return null;
    paid.push({ address, sats, vout: fee.vout });
  }
  return paid;
}
