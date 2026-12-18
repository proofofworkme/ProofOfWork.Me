export const BUY_BACK_OLDEST_WINDOW_MS: number;
export const BUYER_ARB_DENOMINATOR: bigint;
export type BuyBackCandidate = {
  listingId: string;
  sellerAddress: string;
  unitFaceProofs: 25000 | 250000;
  listingBlockHeight: number;
  listingBlockIndex: number;
  amountSubatoms: bigint;
  priceSats: bigint;
};
export type RankedBuyBack = BuyBackCandidate & { arb: { numerator: bigint; denominator: bigint } };
export function buyBackCandidate(item: unknown, face: 25000 | 250000): BuyBackCandidate | null;
export function buyerArb(candidate: BuyBackCandidate, floorQ8: bigint): { numerator: bigint; denominator: bigint };
export function rankBuyBack(candidates: readonly BuyBackCandidate[], floorQ8: bigint): RankedBuyBack[];
export function oldestWindowCovered(items: readonly unknown[], face: 25000 | 250000, hasMore: boolean): boolean;
export function fillBasisPoints(balanceSats: bigint, targetSats: bigint): number;
