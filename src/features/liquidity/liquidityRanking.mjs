import { saleEndState } from "../../shared/protocol/saleEnd.mjs";
import { WORK_BATCH_TOKEN_ID } from "../../shared/protocol/workBatch.mjs";
import { workAmoBookFace } from "../../shared/protocol/workAmoBookFace.mjs";
import { WORK_AMO_BUY_BACK_BOOKS } from "../../shared/protocol/workAmoBuyBack.mjs";

// The browse snapshot orders "oldest" by block time, which may move backward
// between blocks. Read this much past the first buyable listing, then rank by
// the exact listing position.
export const BUY_BACK_OLDEST_WINDOW_MS = 6 * 60 * 60 * 1000;
// floorQ8 (proofs per WORK, 8 decimals) times Q16 subatoms.
export const BUYER_ARB_DENOMINATOR = 10n ** 24n;

const INTEGER = /^(?:0|[1-9]\d*)$/u;
const TXID = /^[0-9a-f]{64}$/u;

function positiveInteger(value) {
  const text = typeof value === "number" && Number.isSafeInteger(value) ? String(value) : value;
  if (typeof text !== "string" || !INTEGER.test(text)) return null;
  const integer = BigInt(text);
  return integer > 0n ? integer : null;
}

function position(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

/** A listing can name the one buyer it is for. A buy from any other address is refused. */
function reservedForAnother(listing, face) {
  const { buyerAddress } = listing.saleAuthorization;
  return Boolean(buyerAddress) && buyerAddress !== WORK_AMO_BUY_BACK_BOOKS.find((book) => book.unitFaceProofs === face).address;
}

/** A listing the book's buy-back address could buy now, or null. Display evidence only. */
export function buyBackCandidate(item, face) {
  if (!item || item.tokenId !== WORK_BATCH_TOKEN_ID || item.valid !== true || item.confirmed !== true ||
      item.sealConfirmed !== true || item.unspent !== true || item.dropped === true ||
      item.closedConfirmed === true || item.closeTxid || item.closedTxid ||
      !TXID.test(item.listingId ?? "") || typeof item.sellerAddress !== "string" || !item.sellerAddress ||
      workAmoBookFace(item) !== face || reservedForAnother(item, face) ||
      saleEndState(item.saleAuthorization.expiresAt) !== "open") return null;
  const terms = item.frozenTerms;
  const amountSubatoms = positiveInteger(terms?.unitAmountSubatoms);
  const priceSats = positiveInteger(terms?.unitPriceSats);
  const listingBlockHeight = position(terms?.listingBlockHeight);
  const listingBlockIndex = position(terms?.listingBlockIndex);
  if (amountSubatoms === null || priceSats === null || listingBlockHeight === null || listingBlockIndex === null ||
      positiveInteger(item.priceSats) !== priceSats) return null;
  return { listingId: item.listingId, sellerAddress: item.sellerAddress, unitFaceProofs: face,
    listingBlockHeight, listingBlockIndex, amountSubatoms, priceSats };
}

/** Exact buyer arb in proofs: floor value of the WORK received minus the price. */
export function buyerArb(candidate, floorQ8) {
  return { numerator: floorQ8 * candidate.amountSubatoms - candidate.priceSats * BUYER_ARB_DENOMINATOR,
    denominator: BUYER_ARB_DENOMINATOR };
}

/** Earliest listing block, then highest buyer arb, then position in the block. */
export function rankBuyBack(candidates, floorQ8) {
  if (typeof floorQ8 !== "bigint" || floorQ8 <= 0n) throw new TypeError("A positive WORK floor is required to rank buyer arb.");
  return candidates.map((candidate) => ({ ...candidate, arb: buyerArb(candidate, floorQ8) })).sort((a, b) =>
    a.listingBlockHeight - b.listingBlockHeight ||
    (a.arb.numerator === b.arb.numerator ? 0 : a.arb.numerator > b.arb.numerator ? -1 : 1) ||
    a.listingBlockIndex - b.listingBlockIndex ||
    (a.listingId < b.listingId ? -1 : a.listingId > b.listingId ? 1 : 0));
}

/** True once oldest-first pages cover every listing that can precede the first buyable one. */
export function oldestWindowCovered(items, face, hasMore) {
  if (!hasMore) return true;
  const first = items.find((item) => buyBackCandidate(item, face));
  const firstTime = Date.parse(first?.createdAt ?? "");
  const lastTime = Date.parse(items.at(-1)?.createdAt ?? "");
  return Number.isFinite(firstTime) && Number.isFinite(lastTime) && lastTime - firstTime > BUY_BACK_OLDEST_WINDOW_MS;
}

/** Whole basis points of the target already held, capped at 10,000. */
export function fillBasisPoints(balanceSats, targetSats) {
  if (targetSats <= 0n || balanceSats <= 0n) return 0;
  return Number(balanceSats >= targetSats ? 10_000n : balanceSats * 10_000n / targetSats);
}
