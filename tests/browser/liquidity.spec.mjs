import { expect, test } from "@playwright/test";
import { WORK_BATCH_TOKEN_ID } from "../../src/shared/protocol/workBatch.mjs";
import { JOBS_WORK_REGISTRY_ADDRESS } from "../../src/shared/protocol/jobs.mjs";
import { WORK_AMO_BUY_BACK_BOOKS } from "../../src/shared/protocol/workAmoBuyBack.mjs";

const HASH = "a".repeat(64);
const id = n => n.toString(16).padStart(64, "0");
const [SMALL, LARGE] = WORK_AMO_BUY_BACK_BOOKS;

function listing(n, face, height, index, subatoms, createdAt) {
  const frozenTerms = { version: "pwt-sale-v8", unitFaceProofs: face, unitAmountSubatoms: subatoms,
    unitPriceSats: String(face), listingBlockHeight: height, listingBlockIndex: index };
  return { tokenId: WORK_BATCH_TOKEN_ID, valid: true, confirmed: true, sealConfirmed: true, unspent: true, dropped: false,
    closedConfirmed: false, closeTxid: "", listingId: id(n), sellerAddress: `bc1qseller${n}`, priceSats: face, createdAt,
    saleAuthorization: { version: "pwt-sale-v8", unitFaceProofs: face }, frozenTerms };
}
// Oldest-first by block time; the second block's timestamp precedes the first.
const BOOKS = {
  25000: [listing(1, 25000, 962_857, 5, "749030366", "2026-08-17T07:40:00.000Z"),
    listing(2, 25000, 962_856, 1_430, "749030366", "2026-08-17T07:42:24.000Z"),
    listing(3, 25000, 962_856, 1_428, "749030366", "2026-08-17T07:42:24.000Z")],
  250000: [],
};

async function fixtures(page, { available = true } = {}) {
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace(/^\/test-api/u, "");
    if (!path.startsWith("/api/")) return ["127.0.0.1", "localhost"].includes(url.hostname) ? route.continue() : route.abort("blockedbyclient");
    if (!available) return route.fulfill({ status: 503, json: { error: "Fixture read unavailable" } });
    if (path === "/api/v1/work-floor") return route.fulfill({ json: { liveFloorQ8: "836197030072411053403" } });
    if (path === "/api/v1/marketplace-browse") {
      const face = Number(url.searchParams.get("unitFaceProofs"));
      if (url.searchParams.get("sort") !== "oldest" || url.searchParams.get("status") !== "sealed") return route.fulfill({ status: 400, json: { error: "Unexpected query" } });
      return route.fulfill({ json: { contract: "proof-amo-browse-v1", network: "livenet", version: HASH, observedAt: "2026-12-18T12:00:00.000Z",
        checkpoint: { height: 980_692, blockHash: HASH }, book: { items: BOOKS[face], totalCount: BOOKS[face].length, hasMore: false,
          nextCursor: null, sort: "oldest", status: "sealed", asset: WORK_BATCH_TOKEN_ID, unitFaceProofs: face } } });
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
  await expect(small.getByText("2 listings share this block and buyer arb.", { exact: false })).toBeVisible();
  await expect(small.getByText("+8,245 proofs", { exact: true })).toBeVisible();
  const large = page.getByTestId("liquidity-book-250000");
  await expect(large.getByText(LARGE.address, { exact: true })).toBeVisible();
  await expect(large.getByTestId("liquidity-fill")).toHaveText("0.00%");
  await expect(large.getByText("No sealed listing is waiting in this book.", { exact: true })).toBeVisible();
  await expect(page.getByTestId("liquidity-registry")).toHaveCount(3);
  await expect(page.getByRole("button", { name: /connect/iu })).toHaveCount(0);
});

test("Liquidity reports unavailable reads without showing a zero balance or a listing", async ({ page }) => {
  await fixtures(page, { available: false });
  await page.goto("/?liquidity=1");
  const small = page.getByTestId("liquidity-book-25000");
  await expect(small.getByText(/^Balance unavailable\./u)).toBeVisible();
  await expect(small.getByText(/^Book unavailable\./u)).toBeVisible();
  await expect(small.getByTestId("liquidity-fill")).toHaveCount(0);
  await expect(small.getByTestId("liquidity-arb")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Refresh", exact: true })).toBeEnabled();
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
  // Registry reads start only after both buy-back addresses settle.
  expect(new Set(balanceReads)).toEqual(new Set([SMALL.address, LARGE.address]));
  held.get(SMALL.address)();
  await expect(small.getByTestId("liquidity-fill")).toHaveText("25.47%");
  await expect(registries.nth(1).getByText("0 proofs", { exact: true })).toBeVisible();
  await expect(registries.nth(2).getByText("0 proofs", { exact: true })).toBeVisible();
  await expect(registries.nth(0).getByText("Reading…", { exact: true })).toBeVisible();
  await expect.poll(() => balanceReads.at(-1)).toBe(JOBS_WORK_REGISTRY_ADDRESS);
  expect(new Set(balanceReads).size).toBe(5);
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
