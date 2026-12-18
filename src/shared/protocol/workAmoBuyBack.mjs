import { WORK_AMO_LIQUIDITY_FEE_ADDRESS } from "./workAmoExpandedLiquidity.mjs";

// Buy-back is an operating practice, not a consensus rule. Each address buys
// one sealed listing from its book: earliest listing block, highest buyer arb.
export const WORK_AMO_BUY_BACK_REGISTRY_FEE_SATS = 546;
export const WORK_AMO_BUY_BACK_BOOKS = Object.freeze([
  Object.freeze({ unitFaceProofs: 25_000, address: "19MXUmBgBN3nJr2V1yvEdysZBB8cYSaHk4",
    funding: "Sweeps of 546-proof WORK registry fees" }),
  Object.freeze({ unitFaceProofs: 250_000, address: WORK_AMO_LIQUIDITY_FEE_ADDRESS,
    funding: "The 5,460-proof liquidity fee paid by each 250,000-proof List" }),
]);
