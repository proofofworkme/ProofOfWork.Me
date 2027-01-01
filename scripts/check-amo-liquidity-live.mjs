import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { WORK_TOKEN_ID } from "../server/work-units.mjs";
import { normalizeExpandedLiquidityPins } from "../server/work-amo-expanded-liquidity.mjs";
import { normalizeExpandedLiquidityV2Pins } from "../server/work-amo-expanded-liquidity-v2.mjs";
import { workAmoBookFace } from "../src/shared/protocol/workAmoBookFace.mjs";
import {
  WORK_AMO_FACE_PROOFS, WORK_AMO_LIQUIDITY_TIERS, workAmoPaidListFees,
} from "../src/shared/protocol/workAmoExpandedLiquidity.mjs";
import { checkSummaryTip, readSummary, summaryCheckpoint } from "./check-summary-preview-live.mjs";

const hash = /^[0-9a-f]{64}$/u;
const originalDeclaration = "f90e1faf572ef8253ca5959731b9d9e99c74bced4397380059878936712bee7a";
const origin = host => `https://${host}.proofofwork.me`;
const named = face => `${face.toLocaleString("en-US")}-proof`;
const newestTier = WORK_AMO_LIQUIDITY_TIERS.at(-1);
// How to check each larger face. A declaration txid in `expected` says that face
// must be open; without one it must be closed. `rowDeclaration` is where a row
// keeps the declaration its List was opened under.
const tierRules = {
  250000: { expected: "POW_AMO_EXPECTED_DECLARATION_TXID", normalize: normalizeExpandedLiquidityPins,
    reason: /^work-amo-expanded-liquidity-(?!v2-)/u },
  2500000: { expected: "POW_AMO_EXPECTED_DECLARATION_V2_TXID", normalize: normalizeExpandedLiquidityV2Pins,
    reason: /^work-amo-expanded-liquidity-v2-/u, rowDeclaration: "expandedLiquidityV2Declaration" },
};
const hasStarted = (declaration, height) => Boolean(declaration) &&
  declaration.blockHeight + declaration.firstEligibleBlockOffset <= height;

// The status of each larger face, in table order. Null stands for the newest
// face on a node that still runs the code from before it.
function verifyAdmission(v8, checkpoint, expectedTxids) {
  assert.equal(v8?.activation?.declaration?.txid, originalDeclaration);
  assert.equal(v8.activation.tipVerified, true);
  assert.equal(v8.tipHeight, checkpoint.height);
  assert.equal(v8.tipHash, checkpoint.blockHash);
  for (const key of ["protocolReady", "writeAdmission", "listingWritesEnabled", "settlementWritesEnabled"]) {
    assert.equal(v8[key], true, `Original V8 admission unavailable: ${key}`);
  }
  const open = [25000];
  const tiers = WORK_AMO_LIQUIDITY_TIERS.map(({ unitFaceProofs: face, statusKey }, index) => {
    const expectedTxid = expectedTxids[index], rule = tierRules[face], tier = v8[statusKey];
    assert.ok(rule, `This check has no rule for ${named(face)} Lists`);
    if (tier === undefined && face === newestTier.unitFaceProofs && !expectedTxid) return null;
    assert.ok(tier, `The API does not report ${named(face)} Lists`);
    assert.equal(tier.tipHeight, checkpoint.height);
    assert.equal(tier.tipHash, checkpoint.blockHash);
    assert.equal(tier.listingWritesEnabled, Boolean(expectedTxid), `Unexpected ${named(face)} List admission`);
    const { declaration } = tier;
    if (declaration) assert.deepEqual(declaration, rule.normalize(declaration));
    const started = hasStarted(declaration, checkpoint.height);
    // From its first eligible block on, any wallet can send this List. Only the switch may keep it closed.
    assert.ok(!started || (tier.replayReady === true && tier.schemaReady === true),
      `${named(face)} Lists have started, but their index is not ready: ${tier.reasonCode}`);
    if (!expectedTxid) {
      assert.match(tier.reasonCode, rule.reason);
      // With no declaration the reason has to say just that. Any other means that the API did not find out.
      assert.ok(declaration || tier.reasonCode.endsWith("-declaration-unavailable"),
        `The API gave no state for ${named(face)} Lists: ${tier.reasonCode}`);
    } else {
      open.push(face);
      assert.ok(started, `${named(face)} Lists are open before their first eligible block`);
      assert.equal(v8.pendingWitnessReady, true);
      assert.equal(v8.workerReadiness?.ready, true);
      assert.equal(declaration.txid, expectedTxid);
    }
    return tier;
  });
  assert.deepEqual(Object.entries(v8.estimates ?? {}).map(([face, estimate]) => [face, estimate.unitFaceProofs]),
    open.map(face => [String(face), face]), "Estimates must cover exactly the open faces");
  return tiers;
}

function browsePath(face, params) {
  const query = new URLSearchParams({ asset: WORK_TOKEN_ID, unitFaceProofs: String(face), includeSummary: "0", limit: "1", ...params });
  return `/api/v1/marketplace-browse?${query}`;
}

function verifyPage(page, checkpoint, face, version, limit = 1, start = 0) {
  assert.equal(page.contract, "proof-amo-browse-v1");
  assert.equal(page.state, "last-verified");
  assert.equal(page.displayOnly, true);
  assert.equal(page.provenance.authoritative, false);
  assert.equal(page.provenance.completeAtObservation, true);
  assert.equal(page.checkpoint.height, checkpoint.height);
  assert.equal(page.checkpoint.blockHash, checkpoint.blockHash);
  assert.match(page.version, hash);
  if (version) assert.equal(page.version, version, `The ${named(face)} book comes from another version of the browse data`);
  assert.equal(page.query.unitFaceProofs, face);
  assert.equal(page.book.unitFaceProofs, face);
  assert.equal(page.book.asset, WORK_TOKEN_ID);
  assert.equal(page.book.start, start, `A page of the ${named(face)} book starts at ${page.book.start} instead of ${start}`);
  assert.ok(Number.isSafeInteger(page.book.totalCount) && page.book.totalCount >= 0);
  const due = Math.min(limit, page.book.totalCount - start);
  assert.equal(page.book.items.length, due, `A page of the ${named(face)} book has ${page.book.items.length} of ${due} listings`);
  for (const item of page.book.items) {
    assert.equal(item.confirmed, true);
    assert.equal(item.tokenId, WORK_TOKEN_ID);
    assert.equal(workAmoBookFace(item), face);
    assert.match(item.listingId, hash);
  }
}

// A 250,000-proof row records its one fee as liquidityFeeSats. Every later face lists its fees.
function verifyOpeningFees(row, { unitFaceProofs: face, totalFeeSats }) {
  assert.equal(row.marketplaceMutationFeeSats, 546 + totalFeeSats, `Wrong ${named(face)} opening fees`);
  if (face === 250000) {
    assert.equal(row.liquidityFeeSats, totalFeeSats);
    assert.equal(row.liquidityFees, undefined);
    return;
  }
  const paid = workAmoPaidListFees(row.liquidityFees, face);
  assert.ok(paid, `A ${named(face)} listing lacks its exact liquidity fees`);
  assert.deepEqual(row.liquidityFees, paid);
  assert.equal(row.liquidityFeeSats, undefined);
  assert.equal(row.liquidityFeeVout, undefined);
}

async function verifyExpandedListing(read, tier, txid, checkpoint) {
  const query = new URLSearchParams({ network: "livenet", q: txid, limit: "50" });
  const log = await read("log", `/api/v1/log-history?${query}&snapshot=${encodeURIComponent(checkpoint.snapshotId)}`);
  checkSummaryTip(log, checkpoint);
  const records = log.items.filter(item => item.txid === txid && item.kind === "token-listing");
  assert.equal(records.length, 1, "Expected one confirmed expanded List in Log");
  const [record] = records;
  const openingFees = 546 + tier.totalFeeSats;
  assert.equal(record.confirmed, true);
  const faces = [record.unitFaceProofs, record.saleAuthorization?.unitFaceProofs, record.frozenTerms?.unitFaceProofs]
    .filter(face => face !== undefined);
  assert.ok(faces.length > 0 && faces.every(face => face === tier.unitFaceProofs), "Expanded Log entry lacks a consistent signed face");
  assert.equal(record.amountSats, openingFees);
  verifyOpeningFees(record, tier);
  const search = await read("search", `/api/v1/search?${query}&protocol=pwt1&status=confirmed`);
  assert.equal(search.coverage?.ready, true);
  assert.equal(search.coverage.checkpointHeight, checkpoint.height);
  assert.equal(search.coverage.checkpointHash, checkpoint.blockHash);
  const matches = search.results.filter(item => item.txid === txid && item.kind === "token-listing" && item.source?.type === "event");
  assert.equal(matches.length, 1, "Expected one confirmed expanded List in Search");
  assert.equal(matches[0].canonical, true);
  assert.equal(matches[0].valid, true);
  assert.equal(matches[0].amountSats, String(openingFees));
  assert.match(record.blockHash, hash);
  assert.equal(matches[0].blockHash, record.blockHash);
}

// The expected txids follow the order of WORK_AMO_LIQUIDITY_TIERS.
export async function verifyAmoLiquidity(read, ...expectedTxids) {
  for (const expectedTxid of expectedTxids.filter(Boolean)) {
    assert.match(expectedTxid, hash, "Supply the actual confirmed additive declaration txid");
  }
  const checkpoint = summaryCheckpoint(await read("computer", "/health"));
  assert.match(checkpoint.blockHash, hash);
  assert.ok(Number.isSafeInteger(checkpoint.height) && checkpoint.height > 0 && checkpoint.snapshotId);
  const summaries = await Promise.all([["amo", "marketplace"], ["work", "work"], ["growth", "growth"], ["log", "log"]]
    .map(async ([host, route]) => {
      const summary = await read(host, `/api/v1/${route}-summary?network=livenet&fresh=1&compact=1`);
      checkSummaryTip(summary, checkpoint);
      return summary;
    }));
  const statuses = verifyAdmission(summaries[0].workAmoV8, checkpoint, expectedTxids);
  assert.deepEqual(verifyAdmission(summaries[1].workAmoV8, checkpoint, expectedTxids), statuses,
    "The marketplace and WORK summaries disagree on the larger Lists");
  for (const [index, expectedTxid] of expectedTxids.entries()) {
    if (!expectedTxid) continue;
    const { declaration } = statuses[index];
    const status = await read("computer", `/api/v1/tx/${expectedTxid}/status?network=livenet`);
    assert.equal(status.contract, "proof-of-work-tx-status-v2");
    assert.equal(status.network, "livenet");
    assert.equal(status.txid, expectedTxid);
    assert.equal(status.canonical, true);
    assert.equal(status.confirmed, true);
    assert.equal(status.blockHeight, declaration.blockHeight);
    assert.equal(status.blockHash, declaration.blockHash);
  }
  const served = WORK_AMO_FACE_PROOFS.filter(face => face !== newestTier.unitFaceProofs || statuses.at(-1));
  const books = {}, tiers = {};
  let version, assetCounts;
  for (const face of served) {
    const index = WORK_AMO_LIQUIDITY_TIERS.findIndex(tier => tier.unitFaceProofs === face);
    const { rowDeclaration } = tierRules[face] ?? {}, limit = rowDeclaration ? 100 : 1;
    const page = await read("amo", browsePath(face, { limit: String(limit), ...(version ? { version } : {}) }));
    verifyPage(page, checkpoint, face, version, limit);
    version = page.version;
    const { book } = page;
    // Every row of the newest book is checked, so read on until its last page.
    for (let last = book; rowDeclaration && book.items.length < book.totalCount;) {
      const next = await read("amo", browsePath(face, { limit: String(limit), version, cursor: last.nextCursor }));
      verifyPage(next, checkpoint, face, version, limit, book.items.length);
      assert.equal(next.book.totalCount, book.totalCount, `The count of the ${named(face)} book changed between two of its pages`);
      last = next.book;
      book.items = [...book.items, ...last.items];
    }
    assert.equal(new Set(book.items.map(item => item.listingId)).size, book.items.length, "A listing stands in its book twice");
    assert.deepEqual(Object.keys(book.workFaceCounts).map(Number), served,
      "The summaries and the browse data serve different books: the API or the summary builder still runs older code");
    assert.equal(book.totalCount, book.counts.all);
    assert.equal(book.counts.sealed + book.counts.unsealed, book.counts.all);
    assert.deepEqual(book.counts, book.workFaceCounts[face]);
    if (assetCounts) assert.deepEqual(book.assetCounts[WORK_TOKEN_ID], assetCounts);
    assetCounts = book.assetCounts[WORK_TOKEN_ID];
    assert.ok(book.counts.all <= assetCounts.all);
    books[face] = { counts: book.counts, listingTxid: book.items[0]?.listingId ?? null };
    if (rowDeclaration) {
      // A started declaration lets any wallet list, also while our own List switch is
      // off. Without one there is nothing that could have opened a listing.
      const { reasonCode, declaration } = statuses[index];
      assert.ok(hasStarted(declaration, checkpoint.height) || book.counts.all === 0,
        `The ${named(face)} book holds listings without a verified declaration that has started: ${reasonCode}`);
      for (const item of book.items) {
        verifyOpeningFees(item, WORK_AMO_LIQUIDITY_TIERS[index]);
        assert.deepEqual(item[rowDeclaration], declaration, `A ${named(face)} listing lacks its declaration`);
      }
      books[face].rowsChecked = book.items.length;
    }
    if (!books[face].listingTxid) continue;
    const q = books[face].listingTxid;
    for (const queriedFace of served) {
      const exact = await read("amo", browsePath(queriedFace, { q, version }));
      verifyPage(exact, checkpoint, queriedFace, version);
      assert.equal(exact.book.query, q);
      assert.deepEqual(exact.book.items.map(item => item.listingId), queriedFace === face ? [q] : []);
      assert.equal(exact.book.totalCount, queriedFace === face ? 1 : 0);
    }
  }
  for (const [index, tier] of WORK_AMO_LIQUIDITY_TIERS.entries()) {
    const status = statuses[index], listingTxid = books[tier.unitFaceProofs]?.listingTxid;
    if (listingTxid) await verifyExpandedListing(read, tier, listingTxid, checkpoint);
    tiers[tier.unitFaceProofs] = status ? { list: status.listingWritesEnabled ? "ready" : "closed",
      declaration: status.declaration, reasonCode: status.reasonCode } : { list: "not-installed" };
  }
  for (const key of ["all", "sealed", "unsealed"]) {
    assert.ok(served.reduce((sum, face) => sum + books[face].counts[key], 0) <= assetCounts[key]);
  }
  assert.deepEqual(summaryCheckpoint(await read("computer", "/health")), checkpoint, "Canonical checkpoint changed during verification");
  const { list: expandedList, ...expanded } = tiers[250000];
  const inBooks = served.reduce((sum, face) => sum + books[face].counts.all, 0);
  return { checkpoint, version, books, listingsInNoBook: assetCounts.all - inBooks,
    existingDeclarationTxid: originalDeclaration, expandedList, ...expanded, tiers };
}

// Whether the newest book's tab has to open. The page follows what the API
// serves, but a node release goes live before the page that knows its new book.
export function newestTabOpens(list, tab, pageIsThisCommit) {
  if (list === "not-installed") {
    assert.notEqual(tab, "enabled", "The page offers a book the API does not serve");
    return false;
  }
  if (tab === "missing" && list === "closed" && !pageIsThisCommit) return false;
  assert.equal(tab, "enabled", "The page does not offer a book the API serves");
  return true;
}

// Only the dashboard reads used by this browser check may request a refresh.
const surfaceRefreshes = new Set([
  "/api/v1/growth-summary", "/api/v1/log-summary", "/api/v1/marketplace-summary",
  "/api/v1/powcat-activity", "/api/v1/prices/btc-usd", "/api/v1/work-floor", "/api/v1/work-summary",
]);

export function surfaceReadAllowed(method, href) {
  if (method !== "GET" && method !== "HEAD") return false;
  const { pathname, searchParams } = new URL(href);
  if (pathname === "/api/v1/marketplace-summary" || pathname === "/api/v1/work-summary") {
    if (searchParams.get("compact") !== "1" || searchParams.getAll("compact").length !== 1) return false;
  }
  if (searchParams.has("refresh") || searchParams.has("nocache")) return false;
  const fresh = searchParams.getAll("fresh");
  return fresh.length === 0 || (fresh.length === 1 && fresh[0] === "1" && surfaceRefreshes.has(pathname));
}

async function renderSurfaces(newestList) {
  const commit = spawnSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).stdout?.trim();
  const newestTab = {};
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ channel: process.env.POW_PLAYWRIGHT_CHANNEL || "chrome" });
  try {
    const page = await browser.newPage({ serviceWorkers: "block" });
    let blockedRequests = 0;
    await page.context().route("**/*", route => {
      const request = route.request();
      if (surfaceReadAllowed(request.method(), request.url())) return route.continue();
      blockedRequests++;
      return route.abort();
    });
    const surfaces = [
      ["www", "/", ".landing-app h1"], ["growth", "/", "[aria-label='Growth headline stats']"],
      ["work", "/", ".work-floor-metrics-card"], ["log", "/", "#log-events"],
      ["search", "/", ".search-filters"], ["wallet", "/", "#wallet-overview"], ["permission", "/", ".permission-app"],
      ["computer", "/?folder=log", "#log-events"], ["computer", "/?folder=wallet", "#wallet-overview"],
      ["computer", "/?folder=search", ".search-filters"], ["computer", "/?folder=permission", ".permission-embedded-app"],
    ];
    for (const [host, path, selector] of surfaces) {
      const response = await page.goto(new URL(path, origin(host)).href, { waitUntil: "domcontentloaded" });
      assert.ok(response?.ok(), `${host}${path}`);
      await page.locator(selector).first().waitFor({ timeout: 45_000 });
    }
    for (const host of ["amo", "computer"]) {
      const url = new URL(origin(host));
      if (host === "computer") url.searchParams.set("folder", "marketplace");
      url.searchParams.set("asset", WORK_TOKEN_ID);
      assert.ok((await page.goto(url.href, { waitUntil: "domcontentloaded" }))?.ok());
      for (const face of WORK_AMO_FACE_PROOFS) {
        const tab = page.locator(`#work-amo-face-tab-${face}`);
        // The other tabs have opened by now, so the page has read which books the API serves.
        if (face === newestTier.unitFaceProofs) {
          newestTab[host] = await tab.count() === 0 ? "missing" : await tab.isDisabled() ? "disabled" : "enabled";
          const source = await readSummary(host, "/source-provenance.json", origin(host));
          if (!newestTabOpens(newestList, newestTab[host], source.commit === commit)) continue;
        }
        await tab.click({ timeout: 60_000 });
        // The read status is rendered beside the selected book's tab panel.
        await page.locator(`#work-amo-face-book-${face}:visible`).waitFor({ timeout: 60_000 });
        await page.locator(".marketplace-summary-inline-state:visible").getByText(new RegExp(`Last verified .* the ${face.toLocaleString("en-US")}-proof WORK book`)).waitFor({ timeout: 60_000 });
        assert.equal(await tab.getAttribute("aria-selected"), "true");
      }
    }
    return { newestTab, blockedRequests };
  } finally { await browser.close(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await verifyAmoLiquidity((host, path) => readSummary(host, path, origin(host)),
    ...WORK_AMO_LIQUIDITY_TIERS.map(tier => process.env[tierRules[tier.unitFaceProofs]?.expected]));
  const rendered = await renderSurfaces(result.tiers[newestTier.unitFaceProofs].list);
  console.log(JSON.stringify({ ok: true, ...result, ...rendered }));
}
