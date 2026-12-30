export const WORK_AMO_EXPANDED_FACE_PROOFS: 250000;
export const WORK_AMO_TIER_2500000_FACE_PROOFS: 2500000;
export const WORK_AMO_FACE_PROOFS: readonly [25000, 250000, 2500000];
export const WORK_AMO_LIQUIDITY_FEE_SATS: 5460;
export const WORK_AMO_LIQUIDITY_FEE_ADDRESS: "1GrrXUmBftWhGCF7XfVUQENY8Js6vUiueR";
export const WORK_AMO_LIQUIDITY_FEE_SCRIPT: "76a914adf79c55d637a7163c4ac03d771de50e3e5615f088ac";
export const WORK_AMO_LISTING_REGISTRY_SCRIPT: "76a914373fb7e4166289b3e09a82ac74c4d2c4dccdaa0288ac";
type ListOutput = { vout: number, amountSats: number | string | bigint, scriptPubKeyHex: string };
export function workAmoExpandedListFeeOutput(
  outputs: readonly ListOutput[],
  positions: { registryVout: number, anchorVout: number },
): number | null;
export type WorkAmoLargerFaceProofs = 250000 | 2500000;
export type WorkAmoLiquidityStatusKey = "expandedLiquidity" | "expandedLiquidityV2";
export type WorkAmoLiquidityFee = { readonly address: string, readonly scriptPubKeyHex: string, readonly sats: number };
export type WorkAmoLiquidityTier = {
  readonly unitFaceProofs: WorkAmoLargerFaceProofs,
  readonly statusKey: WorkAmoLiquidityStatusKey,
  readonly fees: readonly WorkAmoLiquidityFee[],
  readonly totalFeeSats: number,
};
export type WorkAmoPaidLiquidityFee = { address: string, sats: number, vout: number };
export const WORK_AMO_LIQUIDITY_TIERS: readonly WorkAmoLiquidityTier[];
export function workAmoLiquidityTier(unitFaceProofs: unknown): WorkAmoLiquidityTier | null;
export function workAmoTierListFeeOutputs(
  outputs: readonly ListOutput[],
  positions: { unitFaceProofs: number, registryVout: number, anchorVout: number },
): WorkAmoPaidLiquidityFee[] | null;
export function workAmoPaidListFees(recorded: unknown, unitFaceProofs: unknown): WorkAmoPaidLiquidityFee[] | null;
