import assert from "node:assert/strict";
import test from "node:test";
import { WORK_BATCH_TOKEN_ID } from "../../shared/protocol/workBatch.mjs";
import { WORK_AMO_BUY_BACK_BOOKS } from "../../shared/protocol/workAmoBuyBack.mjs";
import { WORK_AMO_FACE_PROOFS, WORK_AMO_LIQUIDITY_FEE_ADDRESS } from "../../shared/protocol/workAmoExpandedLiquidity.mjs";
import { BUY_BACK_OLDEST_WINDOW_MS, BUYER_ARB_DENOMINATOR, buyBackCandidate, buyerArb, fillBasisPoints,
  oldestWindowCovered, rankBuyBack } from "./liquidityRanking.mjs";

const FLOOR = 836197030072411053403n;
const id = (n) => n.toString(16).padStart(64, "0");
function listing({ n = 1, face = 25_000, height = 962_856, index = 10, subatoms = "749030366", price = face,
  createdAt = "2026-08-17T07:42:24.000Z", buyer = "", expiresAt = "", ...rest } = {}) {
  const terms = { version: "pwt-sale-v8", unitFaceProofs: face, unitAmountSubatoms: subatoms,
    unitPriceSats: String(price), listingBlockHeight: height, listingBlockIndex: index };
  return { tokenId: WORK_BATCH_TOKEN_ID, valid: true, confirmed: true, sealConfirmed: true, unspent: true,
    dropped: false, closedConfirmed: false, closeTxid: "", listingId: id(n), sellerAddress: `seller-${n}`,
    priceSats: price, createdAt, saleAuthorization: { version: "pwt-sale-v8", unitFaceProofs: face, buyerAddress: buyer, expiresAt },
    frozenTerms: terms, ...rest };
}

test("each declared face has one buy-back address", () => {
  assert.deepEqual(WORK_AMO_BUY_BACK_BOOKS.map((book) => book.unitFaceProofs), [...WORK_AMO_FACE_PROOFS]);
  assert.equal(WORK_AMO_BUY_BACK_BOOKS[1].address, WORK_AMO_LIQUIDITY_FEE_ADDRESS);
  assert.equal(WORK_AMO_BUY_BACK_BOOKS[2].address, "15uuUe7ZUgHKxEKp2KSXTkSGJr6yoGNvhs");
  assert.equal(new Set(WORK_AMO_BUY_BACK_BOOKS.map((book) => book.address)).size, 3);
  // The page prints these sentences beside the addresses.
  assert.deepEqual(WORK_AMO_BUY_BACK_BOOKS.map((book) => book.funding), [
    "Sweeps of 546-proof WORK registry fees",
    "The 5,460-proof liquidity fee paid by each 250,000-proof and 2,500,000-proof List",
    "The 54,600-proof liquidity fee paid by each 2,500,000-proof List",
  ]);
});

test("only a confirmed, sealed, unspent listing of the requested book is a candidate", () => {
  assert.deepEqual(buyBackCandidate(listing(), 25_000), { listingId: id(1), sellerAddress: "seller-1",
    unitFaceProofs: 25_000, listingBlockHeight: 962_856, listingBlockIndex: 10, amountSubatoms: 749030366n,
    priceSats: 25_000n });
  assert.equal(buyBackCandidate(listing(), 250_000), null);
  for (const change of [{ valid: false }, { confirmed: false }, { sealConfirmed: false }, { unspent: false },
    { dropped: true }, { closedConfirmed: true }, { closeTxid: id(9) }, { closedTxid: id(9) }, { tokenId: id(7) },
    { priceSats: 24_999 }, { sellerAddress: "" }, { listingId: "abc" }]) {
    assert.equal(buyBackCandidate(listing(change), 25_000), null, JSON.stringify(change));
  }
  assert.equal(buyBackCandidate(listing({ subatoms: "0" }), 25_000), null);
  assert.equal(buyBackCandidate(listing({ subatoms: "1e9" }), 25_000), null);
  assert.equal(buyBackCandidate(listing({ index: -1 }), 25_000), null);
  assert.equal(buyBackCandidate(null, 25_000), null);
});

test("a reserved listing is a candidate only for the buy-back address it names", () => {
  for (const { unitFaceProofs: face, address } of WORK_AMO_BUY_BACK_BOOKS) {
    const others = WORK_AMO_BUY_BACK_BOOKS.map((book) => book.address).filter((other) => other !== address);
    for (const buyer of [address, "", null, undefined]) {
      const item = listing({ face });
      item.saleAuthorization.buyerAddress = buyer;
      assert.equal(buyBackCandidate(item, face)?.listingId, id(1), `${face}: ${buyer}`);
    }
    for (const buyer of ["1BoatSLRHtKNngkdXEeobR76b53LETtpyT", ...others, address.toLowerCase()]) {
      assert.equal(buyBackCandidate(listing({ face, buyer }), face), null, `${face}: ${buyer}`);
    }
  }
});

test("a listing that ended or ends within a day is no candidate", () => {
  const inHours = (hours) => new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
  for (const expiresAt of ["", undefined, inHours(25)]) assert.equal(buyBackCandidate(listing({ expiresAt }), 25_000)?.listingId, id(1));
  for (const expiresAt of [inHours(23), inHours(-1)]) assert.equal(buyBackCandidate(listing({ expiresAt }), 25_000), null);
});

test("buyer arb is the exact floor value received minus the price", () => {
  const candidate = buyBackCandidate(listing(), 25_000);
  const arb = buyerArb(candidate, FLOOR);
  assert.equal(arb.denominator, BUYER_ARB_DENOMINATOR);
  assert.equal(arb.numerator, FLOOR * 749030366n - 25_000n * 10n ** 24n);
  assert.equal(arb.numerator / arb.denominator, 601_336n);
});

test("ranking takes the earliest listing block, then highest arb, then block position", () => {
  const candidates = [
    listing({ n: 1, height: 962_860, index: 1, subatoms: "900000000" }),
    listing({ n: 2, height: 962_856, index: 30, subatoms: "749030366" }),
    listing({ n: 3, height: 962_856, index: 12, subatoms: "749030366" }),
    listing({ n: 4, height: 962_856, index: 40, subatoms: "749030367" }),
    listing({ n: 5, height: 962_856, index: 12, subatoms: "749030366" }),
  ].map((item) => buyBackCandidate(item, 25_000));
  assert.deepEqual(rankBuyBack(candidates, FLOOR).map((entry) => entry.listingId), [id(4), id(3), id(5), id(2), id(1)]);
  assert.deepEqual(rankBuyBack([], FLOOR), []);
  assert.throws(() => rankBuyBack(candidates, 0n), TypeError);
  assert.throws(() => rankBuyBack(candidates, 1), TypeError);
});

test("a lower price in the same block outranks an equal amount at a higher price", () => {
  const candidates = [listing({ n: 1, price: 25_001 }), listing({ n: 2, price: 25_000, index: 99 })]
    .map((item) => buyBackCandidate(item, 25_000));
  assert.equal(rankBuyBack(candidates, FLOOR)[0].listingId, id(2));
});

test("oldest-first reading continues until block-time disorder cannot hide an earlier listing", () => {
  const start = Date.parse("2026-08-17T07:42:24.000Z");
  const at = (ms) => new Date(start + ms).toISOString();
  const first = listing({ n: 1, createdAt: at(0) });
  assert.equal(oldestWindowCovered([], 25_000, false), true);
  assert.equal(oldestWindowCovered([], 25_000, true), false);
  assert.equal(oldestWindowCovered([first, listing({ n: 2, createdAt: at(BUY_BACK_OLDEST_WINDOW_MS) })], 25_000, true), false);
  assert.equal(oldestWindowCovered([first, listing({ n: 2, createdAt: at(BUY_BACK_OLDEST_WINDOW_MS + 1) })], 25_000, true), true);
  // The window starts at the first buyable listing, not at one already being bought or reserved for another buyer.
  const closing = listing({ n: 3, createdAt: at(-BUY_BACK_OLDEST_WINDOW_MS * 2), closeTxid: id(8) });
  assert.equal(oldestWindowCovered([closing, first], 25_000, true), false);
  const reserved = listing({ n: 3, createdAt: at(-BUY_BACK_OLDEST_WINDOW_MS * 2), buyer: "1BoatSLRHtKNngkdXEeobR76b53LETtpyT" });
  assert.equal(oldestWindowCovered([reserved, first], 25_000, true), false);
  assert.equal(oldestWindowCovered([first, listing({ n: 2, createdAt: "unknown" })], 25_000, true), false);
});

test("fill is whole basis points of the target, capped", () => {
  assert.equal(fillBasisPoints(0n, 25_000n), 0);
  assert.equal(fillBasisPoints(6_369n, 25_000n), 2_547);
  assert.equal(fillBasisPoints(240_117n, 250_000n), 9_604);
  assert.equal(fillBasisPoints(386_720n, 250_000n), 10_000);
  assert.equal(fillBasisPoints(1n, 0n), 0);
});
