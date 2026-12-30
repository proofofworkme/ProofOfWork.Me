import type { WorkBookFace } from "../../shared/protocol/workAmoBookFace.mjs";

export const BUY_BACK_OLDEST_WINDOW_MS: number;
export const BUYER_ARB_DENOMINATOR: bigint;
export type BuyBackCandidate = {
  listingId: string;
  sellerAddress: string;
  unitFaceProofs: WorkBookFace;
  listingBlockHeight: number;
  listingBlockIndex: number;
  amountSubatoms: bigint;
  priceSats: bigint;
};
export type RankedBuyBack = BuyBackCandidate & { arb: { numerator: bigint; denominator: bigint } };
export function buyBackCandidate(item: unknown, face: WorkBookFace): BuyBackCandidate | null;
export function buyerArb(candidate: BuyBackCandidate, floorQ8: bigint): { numerator: bigint; denominator: bigint };
export function rankBuyBack(candidates: readonly BuyBackCandidate[], floorQ8: bigint): RankedBuyBack[];
export function oldestWindowCovered(items: readonly unknown[], face: WorkBookFace, hasMore: boolean): boolean;
export function fillBasisPoints(balanceSats: bigint, targetSats: bigint): number;
