// Post-deployment read-only checks for the checkpoint-bound WORK floor view.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { WORK_TOKEN_ID } from "../server/work-units.mjs";
import { checkSummaryTip, readSummary, summaryCheckpoint } from "./check-summary-preview-live.mjs";

const displayQuery = "/api/v1/work-floor?network=livenet&view=display";
const writeStatusKeys = new Set(["workMarketplaceV4", "workAmoV5", "workAmoV6", "workAmoV8"]);
const originFor = host => `https://${host}.proofofwork.me`;

function assertDisplayQuote(quote) {
  assert.equal(quote.view, "display");
  assert.equal(quote.provenance?.contract, "proof-of-work-canonical-summary-v1");
  assert.equal(quote.provenance.coherent, true);
  assert.ok(Number.isSafeInteger(quote.indexedThroughBlock) && quote.indexedThroughBlock > 0);
  assert.match(quote.indexedThroughBlockHash, /^[a-f0-9]{64}$/u);
  assert.equal(quote.provenance.indexedThroughBlock, quote.indexedThroughBlock);
  assert.equal(quote.provenance.indexedThroughBlockHash, quote.indexedThroughBlockHash);
  assert.equal(quote.provenance.snapshotId, quote.derivedFromSnapshotId || quote.snapshotId);
  const search = [quote];
  while (search.length) {
    const value = search.pop();
    if (!value || typeof value !== "object") continue;
    for (const [key, entry] of Object.entries(value)) {
      assert.ok(!writeStatusKeys.has(key), `Display quote includes ${key}`);
      search.push(entry);
    }
  }
}

export async function verifyWorkFloorDisplay(read = (host, path) => readSummary(host, path, originFor(host))) {
  // A new block can land between these independent reads. Retry only a changed
  // checkpoint, with the same bounds on every attempt.
  for (let attempt = 0; attempt < 3; attempt++) {
    const checkpoint = summaryCheckpoint(await read("computer", "/health"));
    const [display, admission, growth] = await Promise.all([
      read("work", displayQuery),
      read("work", "/api/v1/work-floor?network=livenet&fresh=1"),
      read("growth", "/api/v1/growth-summary?network=livenet&compact=1"),
    ]);
    const after = summaryCheckpoint(await read("computer", "/health"));
    if (checkpoint.blockHash !== after.blockHash || checkpoint.snapshotId !== after.snapshotId) continue;

    assertDisplayQuote(display);
    for (const payload of [display, admission, growth]) checkSummaryTip(payload, checkpoint);
    assert.equal(display.provenance.served, "exact-tip");
    assert.equal(admission.provenance.requested, "fresh");
    for (const key of writeStatusKeys) {
      assert.equal(typeof admission[key], "object", `Fresh admission omitted ${key}`);
      assert.ok(admission[key], `Fresh admission omitted ${key}`);
    }
    for (const key of ["liveNetworkValueQ8", "liveTotalQ8"]) {
      const value = display.actualValue?.[key];
      assert.match(String(value), /^\d+$/u, `Missing exact display ${key}`);
      assert.equal(value, admission.actualValue?.[key], `Display and admission disagree on ${key}`);
      assert.equal(value, growth.actualValue?.[key], `Display and Growth disagree on ${key}`);
    }
    return checkpoint;
  }
  throw new Error("No stable canonical checkpoint for WORK floor display verification.");
}

async function verifyRenderedSurfaces(browser) {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const writes = [];
  await context.route("**/api/v1/**", route => {
    if (["GET", "HEAD"].includes(route.request().method())) return route.continue();
    writes.push(new URL(route.request().url()).pathname);
    return route.abort();
  });

  async function verifyPage(host, path, selector, needsQuote = true) {
    const page = await context.newPage();
    const origin = originFor(host);
    try {
      const quote = needsQuote ? page.waitForResponse(response => {
        const url = new URL(response.url());
        return url.origin === origin && url.pathname === "/api/v1/work-floor" &&
          url.searchParams.get("view") === "display" && response.request().method() === "GET" && response.ok();
      }, { timeout: 60_000 }) : null;
      const navigation = page.goto(new URL(path, origin).href, { waitUntil: "domcontentloaded" });
      const [document, display] = await Promise.all([navigation, quote]);
      assert.ok(document?.ok(), `${host}${path} is unavailable`);
      await page.locator(selector).first().waitFor({ timeout: 45_000 });
      if (display) assertDisplayQuote(await display.json());
      if (host === "www") {
        for (const product of ["wallet", "work", "credit"]) {
          await page.locator(`.landing-app-card[href^="${originFor(product)}"]`)
            .first().waitFor({ timeout: 15_000 });
        }
      }
      if (selector === ".work-floor-metrics-card") {
        await page.locator(`${selector} [aria-label="Live WORK floor"]`).first()
          .waitFor({ state: "attached", timeout: 15_000 });
      }
      return `${host}${path}`;
    } finally {
      await page.close();
    }
  }

  try {
    const verified = [];
    verified.push(await verifyPage("www", "/", ".landing-app-card", false));
    verified.push(await verifyPage("growth", "/", "[aria-label='Growth headline stats']", false));
    for (const [host, path, selector] of [
      ["wallet", "/", "#wallet-overview"],
      ["work", "/", ".work-floor-metrics-card"],
      ["credit", `/?asset=${WORK_TOKEN_ID}`, ".work-floor-metrics-card"],
      ["computer", "/?folder=wallet", "#wallet-overview"],
      ["computer", "/?folder=work", ".work-floor-metrics-card"],
      ["computer", `/?folder=token&asset=${WORK_TOKEN_ID}`, ".work-floor-metrics-card"],
    ]) {
      verified.push(await verifyPage(host, path, selector));
    }
    assert.deepEqual(writes, [], "A read-only release check attempted an API write");
    return verified;
  } finally {
    await context.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const checkpoint = await verifyWorkFloorDisplay();
  const { chromium } = await import("@playwright/test");
  const browser = await chromium.launch({ channel: process.env.POW_PLAYWRIGHT_CHANNEL || "chrome" });
  try {
    console.log(JSON.stringify({ ok: true, checkpoint, surfaces: await verifyRenderedSurfaces(browser) }));
  } finally {
    await browser.close();
  }
}
