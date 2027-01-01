import { expect, test } from "@playwright/test";
import { WORK_BATCH_TOKEN_ID } from "../../src/shared/protocol/workBatch.mjs";
import { JOBS_WORK_REGISTRY_ADDRESS } from "../../src/shared/protocol/jobs.mjs";
import { WORK_AMO_BUY_BACK_BOOKS } from "../../src/shared/protocol/workAmoBuyBack.mjs";

const HASH = "a".repeat(64);
const id = n => n.toString(16).padStart(64, "0");
const [SMALL, LARGE, LARGEST] = WORK_AMO_BUY_BACK_BOOKS;

function listing(n, face, height, index, subatoms, createdAt, buyerAddress = "", expiresAt = "") {
  const frozenTerms = { version: "pwt-sale-v8", unitFaceProofs: face, unitAmountSubatoms: subatoms,
    unitPriceSats: String(face), listingBlockHeight: height, listingBlockIndex: index };
  return { tokenId: WORK_BATCH_TOKEN_ID, valid: true, confirmed: true, sealConfirmed: true, unspent: true, dropped: false,
    closedConfirmed: false, closeTxid: "", listingId: id(n), sellerAddress: `bc1qseller${n}`, priceSats: face, createdAt,
    saleAuthorization: { version: "pwt-sale-v8", unitFaceProofs: face, buyerAddress, expiresAt }, frozenTerms };
}
// Oldest-first by block time; the second block's timestamp precedes the first.
const BOOKS = {
  25000: [listing(1, 25000, 962_857, 5, "749030366", "2026-08-17T07:40:00.000Z"),
    listing(2, 25000, 962_856, 1_430, "749030366", "2026-08-17T07:42:24.000Z"),
    listing(3, 25000, 962_856, 1_428, "749030366", "2026-08-17T07:42:24.000Z")],
  250000: [],
  2500000: [listing(4, 2500000, 981_000, 7, "74903036600", "2026-12-20T09:00:00.000Z")],
};

async function fixtures(page, { available = true, books = BOOKS, faces = Object.keys(books).map(Number) } = {}) {
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace(/^\/test-api/u, "");
    if (!path.startsWith("/api/")) return ["127.0.0.1", "localhost"].includes(url.hostname) ? route.continue() : route.abort("blockedbyclient");
    if (!available) return route.fulfill({ status: 503, json: { error: "Fixture read unavailable" } });
    if (path === "/api/v1/work-floor") return route.fulfill({ json: { liveFloorQ8: "836197030072411053403" } });
    if (path === "/api/v1/marketplace-browse") {
      const face = Number(url.searchParams.get("unitFaceProofs"));
      if (url.searchParams.get("sort") !== "oldest" || url.searchParams.get("status") !== "sealed") return route.fulfill({ status: 400, json: { error: "Unexpected query" } });
      if (!faces.includes(face)) return route.fulfill({ status: 400, json: { error: "Invalid AMO browse scope, filter, sort or page size.",
        details: { code: "AMO_BROWSE_REQUEST_INVALID" } } });
      const start = Number(url.searchParams.get("cursor") ?? 0);
      const end = start + Number(url.searchParams.get("limit"));
      const hasMore = end < books[face].length;
      return route.fulfill({ json: { contract: "proof-amo-browse-v1", network: "livenet", version: HASH, observedAt: "2026-12-18T12:00:00.000Z",
        checkpoint: { height: 980_692, blockHash: HASH }, book: { items: books[face].slice(start, end), totalCount: books[face].length, hasMore,
          nextCursor: hasMore ? String(end) : null, sort: "oldest", status: "sealed", asset: WORK_BATCH_TOKEN_ID, unitFaceProofs: face } } });
    }
    if (path === `/api/v1/address/${SMALL.address}/utxo`) return route.fulfill({ json: [
      { txid: id(20), vout: 0, value: 6_369, status: { confirmed: true, block_height: 980_658 } },
      { txid: id(21), vout: 0, value: 8_245, status: { confirmed: false, block_height: null } }] });
    if (path === "/api/v1/work-registry-balance") return route.fulfill({ json: { contract: "proof-registry-balance-v1", network: "livenet",
      address: JOBS_WORK_REGISTRY_ADDRESS, confirmedSats: 546, pendingSats: 2_730, outputs: 6, height: 981_612, observedAt: "2026-12-25T12:00:00.000Z" } });
    if (path.endsWith("/utxo")) return route.fulfill({ json: [] });
    if (path === `/api/v1/address/${SMALL.address}/txs`) return route.fulfill({ json: [{ txid: id(21), status: { confirmed: false },
      vin: [{ prevout: { value: 9_000, scriptpubkey_address: "1Other" } }], vout: [{ value: 8_245, scriptpubkey_address: SMALL.address }] }] });
    if (path.endsWith("/txs")) return route.fulfill({ json: [] });
    return route.fulfill({ status: 503, json: { error: "Fixture read unavailable" } });
  });
}

test("Liquidity shows each buy-back address, its fill and the exact next listing", async ({ page }) => {
  await fixtures(page);
  await page.goto("/?liquidity=1");
  const small = page.getByTestId("liquidity-book-25000");
  await expect(small.getByText(SMALL.address, { exact: true })).toBeVisible();
  await expect(small.getByTestId("liquidity-fill")).toHaveText("25.47%");
  await expect(small.getByText("6,369 of 25,000 proofs confirmed", { exact: true })).toBeVisible();
  await expect(small.getByText("8,245 proofs", { exact: true })).toBeVisible();
  // Earliest listing block wins over the earlier block time; position breaks the tie.
  await expect(small.getByText(id(3), { exact: true })).toBeVisible();
  await expect(small.getByText("bc1qseller3", { exact: true })).toBeVisible();
  await expect(small.getByText("962,856 · position 1,428", { exact: true })).toBeVisible();
  await expect(small.getByTestId("liquidity-arb")).toHaveText("601,336.96 proofs");
  await expect(small.getByText("2 listings open to the buy-back address share this block and buyer arb.", { exact: false })).toBeVisible();
  await expect(small.getByText("+8,245 proofs", { exact: true })).toBeVisible();
  const large = page.getByTestId("liquidity-book-250000");
  await expect(large.getByText(LARGE.address, { exact: true })).toBeVisible();
  await expect(large.getByTestId("liquidity-fill")).toHaveText("0.00%");
  await expect(large.getByText("No sealed listing is waiting in this book.", { exact: true })).toBeVisible();
  const largest = page.getByTestId("liquidity-book-2500000");
  await expect(largest.getByRole("heading", { name: "2,500,000-proof book", exact: true })).toBeVisible();
  await expect(largest.getByText(LARGEST.address, { exact: true })).toBeVisible();
  await expect(largest.getByText("Funded by: The 54,600-proof liquidity fee paid by each 2,500,000-proof List.", { exact: true })).toBeVisible();
  await expect(largest.getByText("0 of 2,500,000 proofs confirmed", { exact: true })).toBeVisible();
  await expect(largest.getByText("2,500,546 proofs plus the miner fee", { exact: true })).toBeVisible();
  await expect(largest.getByText(id(4), { exact: true })).toBeVisible();
  await expect(largest.getByText("1 sealed listing", { exact: true })).toBeVisible();
  await expect(page.locator(".liquidity-book")).toHaveCount(3);
  await expect(page.getByTestId("liquidity-registry")).toHaveCount(3);
  await expect(page.getByRole("button", { name: /connect/iu })).toHaveCount(0);
});

test("Liquidity skips a listing that ended or is reserved for another buyer", async ({ page }) => {
  const buyer = "1BoatSLRHtKNngkdXEeobR76b53LETtpyT";
  await fixtures(page, { books: {
    25000: [listing(5, 25000, 962_850, 9, "749030366", "2026-08-17T06:40:00.000Z", buyer),
      listing(8, 25000, 962_851, 9, "749030366", "2026-08-17T06:50:00.000Z", "", "2026-12-01T00:00:00.000Z"), ...BOOKS[25000]],
    // Reserved listings fill the first page. The one on the second is reserved for the buy-back address itself.
    250000: [...Array.from({ length: 100 }, (_, n) => listing(1_000 + n, 250000, 978_912, n, "7490303660", "2026-12-05T09:00:00.000Z", buyer)),
      listing(6, 250000, 978_999, 2_335, "7490303660", "2026-12-06T09:00:00.000Z", LARGE.address)],
    2500000: [listing(7, 2500000, 982_600, 7, "74903036600", "2026-12-31T09:00:00.000Z", buyer)],
  } });
  await page.goto("/?liquidity=1");
  await expect(page.getByText("The oldest confirmed, sealed listing in the book. Listings that ended, end within a day or are reserved for another buyer are skipped.", { exact: true })).toBeVisible();
  const small = page.getByTestId("liquidity-book-25000");
  await expect(small.getByText(id(3), { exact: true })).toBeVisible();
  for (const skipped of [5, 8]) await expect(small.getByText(id(skipped), { exact: true })).toHaveCount(0);
  await expect(small.getByText("5 sealed listings", { exact: true })).toBeVisible();
  const large = page.getByTestId("liquidity-book-250000");
  await expect(large.getByText(id(6), { exact: true })).toBeVisible();
  await expect(large.getByText("101 sealed listings", { exact: true })).toBeVisible();
  const largest = page.getByTestId("liquidity-book-2500000");
  await expect(largest.getByText("1 sealed listing", { exact: true })).toBeVisible();
  await expect(largest.getByText("No sealed listing in this book is open to the buy-back address.", { exact: true })).toBeVisible();
  await expect(largest.getByText("Read at block 980,692. Listings that ended, end within a day or are reserved for another buyer are skipped.", { exact: true })).toBeVisible();
  await expect(largest.getByText("No sealed listing is waiting in this book.", { exact: true })).toHaveCount(0);
  await expect(largest.getByText(id(7), { exact: true })).toHaveCount(0);
  await expect(largest.getByText("0 of 2,500,000 proofs confirmed", { exact: true })).toBeVisible();
});

for (const [width, columns] of [[320, 1], [360, 1], [430, 1], [768, 1], [1080, 1], [1100, 3], [1366, 3]]) {
  test(`Liquidity lays its three books out in ${columns} column${columns === 1 ? "" : "s"} at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await fixtures(page);
    await page.goto("/?liquidity=1");
    await expect(page.getByTestId("liquidity-book-2500000").getByText(id(4), { exact: true })).toBeVisible();
    const layout = await page.locator(".liquidity-books").evaluate(element => ({
      books: element.getBoundingClientRect().toJSON(),
      panels: [...element.children].map(panel => ({ ...panel.getBoundingClientRect().toJSON(),
        contained: panel.scrollWidth <= panel.clientWidth })),
      overflow: document.documentElement.scrollWidth - innerWidth,
      rules: [...document.querySelectorAll(".liquidity-rule li")].map(rule => ["strong", "span"].map(part =>
        Math.round(rule.querySelector(part).getBoundingClientRect().top - rule.getBoundingClientRect().top))),
    }));
    expect(layout.overflow).toBeLessThanOrEqual(1);
    expect(layout.panels.map(panel => panel.contained)).toEqual([true, true, true]);
    expect(new Set(layout.panels.map(panel => Math.round(panel.left))).size).toBe(columns);
    // The panels fill the row: no empty cell beside them.
    expect(Math.abs(Math.max(...layout.panels.map(panel => panel.right)) - layout.books.right)).toBeLessThanOrEqual(1);
    expect(new Set(layout.panels.map(panel => Math.round(panel.width))).size).toBe(1);
    // Each rule's text sits right under its title, also beside a longer one.
    expect(layout.rules).toEqual(Array(3).fill(layout.rules[0]));
  });
}

test("Liquidity reports unavailable reads without showing a zero balance or a listing", async ({ page }) => {
  await fixtures(page, { available: false });
  await page.goto("/?liquidity=1");
  for (const { unitFaceProofs } of WORK_AMO_BUY_BACK_BOOKS) {
    const book = page.getByTestId(`liquidity-book-${unitFaceProofs}`);
    await expect(book.getByText(/^Balance unavailable\./u)).toBeVisible();
    await expect(book.getByText(/^Book unavailable\./u)).toBeVisible();
    await expect(book.getByTestId("liquidity-fill")).toHaveCount(0);
    await expect(book.getByTestId("liquidity-arb")).toHaveCount(0);
  }
  await expect(page.getByRole("button", { name: "Refresh", exact: true })).toBeEnabled();
});

test("Liquidity keeps the older books when the API does not serve the largest one yet", async ({ page }) => {
  await fixtures(page, { faces: [25000, 250000] });
  await page.goto("/?liquidity=1");
  const largest = page.getByTestId("liquidity-book-2500000");
  await expect(largest.getByText("Book unavailable. The API does not serve this size yet.", { exact: true })).toBeVisible();
  await expect(largest.getByText("0 of 2,500,000 proofs confirmed", { exact: true })).toBeVisible();
  await expect(page.getByTestId("liquidity-book-25000").getByText(id(3), { exact: true })).toBeVisible();
  await expect(page.getByTestId("liquidity-book-250000").getByText("No sealed listing is waiting in this book.", { exact: true })).toBeVisible();
});

test("Liquidity says when an empty book is only the last verified read", async ({ page }) => {
  await fixtures(page);
  let served = true;
  await page.route("**/api/v1/marketplace-browse*", route => served ? route.fallback()
    : route.fulfill({ status: 503, json: { error: "Fixture read unavailable" } }));
  await page.goto("/?liquidity=1");
  const empty = page.getByTestId("liquidity-book-250000");
  const refresh = page.getByRole("button", { name: "Refresh", exact: true });
  const notice = empty.getByText(/^\s*Showing the last verified read\./u);
  await expect(empty.getByText("No sealed listing is waiting in this book.", { exact: true })).toBeVisible();
  await expect(empty.getByText("Read at block 980,692. When a listing is signed, AMO checks whether this size is open.", { exact: true })).toBeVisible();
  await expect(refresh).toBeEnabled();
  await expect(notice).toHaveCount(0);
  served = false;
  await refresh.click();
  await expect(notice).toBeVisible();
  await expect(empty.getByText("Read at block 980,692. When a listing is signed, AMO checks whether this size is open.", { exact: true })).toBeVisible();
  await expect(refresh).toBeEnabled();
  served = true;
  await refresh.click();
  await expect(notice).toHaveCount(0);
});

test("Liquidity needs the WORK floor only for a book with a listing", async ({ page }) => {
  const reserved = listing(7, 2500000, 982_600, 7, "74903036600", "2026-12-31T09:00:00.000Z", "1BoatSLRHtKNngkdXEeobR76b53LETtpyT");
  await fixtures(page, { books: { ...BOOKS, 2500000: [reserved] } });
  let floorFailed;
  let sendBooks;
  const floor = new Promise(resolve => { floorFailed = resolve; });
  const books = new Promise(resolve => { sendBooks = resolve; });
  await page.route("**/api/v1/work-floor*", async route => {
    await route.fulfill({ status: 503, json: { error: "Fixture read unavailable" } });
    floorFailed();
  });
  await page.route("**/api/v1/marketplace-browse*", async route => { await books; return route.fallback(); });
  // This balance is sent after the failed floor read, so the page has that error once the balance shows.
  await page.route(`**/api/v1/address/${SMALL.address}/utxo*`, async route => { await floor; return route.fallback(); });
  await page.goto("/?liquidity=1");
  const small = page.getByTestId("liquidity-book-25000");
  const empty = page.getByTestId("liquidity-book-250000");
  await expect(small.getByTestId("liquidity-fill")).toHaveText("25.47%");
  for (const book of [small, empty]) await expect(book.getByText("Reading the oldest sealed listings…", { exact: true })).toBeVisible();
  sendBooks();
  await expect(small.getByText(/^The next listing needs the WORK floor to rank buyer arb\./u)).toBeVisible();
  await expect(empty.getByText("No sealed listing is waiting in this book.", { exact: true })).toBeVisible();
  await expect(empty.getByText(/WORK floor/u)).toHaveCount(0);
  await expect(page.getByTestId("liquidity-book-2500000").getByText("No sealed listing in this book is open to the buy-back address.", { exact: true })).toBeVisible();
});

test("Liquidity shows each part as it arrives and reads the WORK registry last", async ({ page }) => {
  await fixtures(page);
  const balanceReads = [];
  const held = new Map();
  const hold = key => new Promise(resolve => held.set(key, resolve));
  await page.route("**/api/v1/address/*/utxo*", async route => {
    const address = new URL(route.request().url()).pathname.split("/").at(-2);
    balanceReads.push(address);
    if (address === SMALL.address) await hold(address);
    return route.fallback();
  });
  await page.route("**/api/v1/work-registry-balance*", async route => {
    balanceReads.push(JOBS_WORK_REGISTRY_ADDRESS);
    await hold(JOBS_WORK_REGISTRY_ADDRESS);
    return route.fallback();
  });
  await page.goto("/?liquidity=1");
  const small = page.getByTestId("liquidity-book-25000");
  const registries = page.getByTestId("liquidity-registry");
  // The book, floor, activity and other balance do not wait for this balance.
  await expect(small.getByText(id(3), { exact: true })).toBeVisible();
  await expect(small.getByText("+8,245 proofs", { exact: true })).toBeVisible();
  await expect(page.getByTestId("liquidity-book-250000").getByTestId("liquidity-fill")).toHaveText("0.00%");
  await expect(small.getByText("Reading the address balance…", { exact: true })).toBeVisible();
  await expect(small.getByTestId("liquidity-fill")).toHaveCount(0);
  // Registry reads start only after every buy-back address settles.
  expect(new Set(balanceReads)).toEqual(new Set([SMALL.address, LARGE.address, LARGEST.address]));
  held.get(SMALL.address)();
  await expect(small.getByTestId("liquidity-fill")).toHaveText("25.47%");
  await expect(registries.nth(1).getByText("0 proofs", { exact: true })).toBeVisible();
  await expect(registries.nth(2).getByText("0 proofs", { exact: true })).toBeVisible();
  await expect(registries.nth(0).getByText("Reading…", { exact: true })).toBeVisible();
  await expect.poll(() => balanceReads.at(-1)).toBe(JOBS_WORK_REGISTRY_ADDRESS);
  expect(new Set(balanceReads).size).toBe(6);
  held.get(JOBS_WORK_REGISTRY_ADDRESS)();
  await expect(registries.nth(0).getByText("546 proofs", { exact: true })).toBeVisible();
  await expect(registries.nth(0).getByText("2,730 pending · read at block 981,612", { exact: true })).toBeVisible();
  await expect(registries.nth(1).getByText("0 pending", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Refresh", exact: true })).toBeEnabled();
});

test("Liquidity never reads the WORK registry live, even when the shared balance fails", async ({ page }) => {
  await fixtures(page);
  const liveReads = [];
  page.on("request", request => { if (request.url().includes(`/address/${JOBS_WORK_REGISTRY_ADDRESS}/`)) liveReads.push(request.url()); });
  await page.route("**/api/v1/work-registry-balance*", route => route.fulfill({ status: 503, json: { error: "Fixture read unavailable" } }));
  await page.goto("/?liquidity=1");
  await expect(page.getByTestId("liquidity-registry").nth(0).getByText("Balance unavailable", { exact: true })).toBeVisible();
  await expect(page.getByTestId("liquidity-registry").nth(1).getByText("0 proofs", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Refresh", exact: true })).toBeEnabled();
  expect(liveReads).toEqual([]);
});
