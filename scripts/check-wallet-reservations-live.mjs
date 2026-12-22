// Post-deployment read-only checks for wallet credit checkpoints and the
// listing coin lists Boost reads before it chooses payment coins.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

const hash = /^[0-9a-f]{64}$/u;
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

async function read(host, path) {
  const url = new URL(path, `https://${host}.proofofwork.me`);
  const response = await fetch(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(60_000) });
  return { status: response.status, body: await response.json() };
}

export function assertWalletCheckpoint({ status, body }, tip, blockHash) {
  if (status === 503) {
    assert.match(String(body.details?.code ?? body.code ?? ""), /^[A-Z_]+$/u, "A refused wallet read needs a reason code");
    return "refused";
  }
  assert.equal(status, 200);
  assert.equal(body.walletScoped, true);
  assert.match(String(body.indexedThroughBlockHash), hash);
  const lag = tip - body.indexedThroughBlock;
  assert.ok(lag >= 0 && lag <= 1, `Wallet read is ${lag} blocks behind`);
  assert.equal(body.indexedThroughBlockHash, blockHash(body.indexedThroughBlock), "Wallet height and hash disagree");
  return body.authoritativeWallet === true ? "verified" : "fallback";
}

export async function verifyWalletReservations(get = read, wait = pause) {
  const registry = await get("boost", "/api/v1/registry?network=livenet&fresh=1");
  assert.equal(registry.status, 200);
  assert.ok(Array.isArray(registry.body.records) && Array.isArray(registry.body.listings));
  assert.notEqual(registry.body.collectionHasMore?.listings, true);
  const address = registry.body.listings.find(listing => listing.sellerAddress)?.sellerAddress ??
    registry.body.records.find(record => record.ownerAddress)?.ownerAddress;
  assert.ok(address, "No public registry address to read");

  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt) await wait(5_000);
    const before = (await get("computer", "/health")).body;
    const answers = [];
    for (const fresh of ["", "&fresh=1"]) {
      answers.push(await get("boost", `/api/v1/token?${new URLSearchParams({ network: "livenet", address, wallet: "1" })}${fresh}`));
    }
    const after = (await get("computer", "/health")).body;
    const tipHash = before.checks?.node?.bestBlockHash;
    // A new block between reads leaves no single tip to compare with.
    if (!hash.test(String(tipHash)) || tipHash !== after.checks?.node?.bestBlockHash) continue;
    // Health proves only the tip hash; an answer one block behind is retried.
    if (answers.some(({ status, body }) => status === 200 && body.indexedThroughBlock !== before.tipHeight &&
      before.tipHeight - body.indexedThroughBlock <= 1)) continue;
    const results = answers.map(answer => assertWalletCheckpoint(answer, before.tipHeight, () => tipHash));
    if (!results.includes("verified")) continue;
    return { tipHeight: before.tipHeight, results, idListings: registry.body.listings.length };
  }
  throw new Error("No verified wallet read at a stable block.");
}

async function verifyRenderedSurfaces() {
  const { chromium } = await import("@playwright/test");
  const browser = await chromium.launch({ channel: process.env.POW_PLAYWRIGHT_CHANNEL || "chrome" });
  try {
    const context = await browser.newContext({ serviceWorkers: "block" });
    const writes = [];
    await context.route("**/api/v1/**", route => {
      if (["GET", "HEAD"].includes(route.request().method())) return route.continue();
      writes.push(new URL(route.request().url()).pathname);
      return route.abort();
    });
    const surfaces = await Promise.all([
      ["www", "/", ".landing-app-card"], ["growth", "/", "[aria-label='Growth headline stats']"],
      ["wallet", "/", "#wallet-overview"], ["boost", "/", ".boost-post"], ["computer", "/?folder=boost", ".boost-post"],
    ].map(async ([host, path, selector]) => {
      const page = await context.newPage();
      const document = await page.goto(`https://${host}.proofofwork.me${path}`, { waitUntil: "domcontentloaded" });
      assert.ok(document?.ok(), `${host}${path} is unavailable`);
      await page.locator(selector).first().waitFor({ state: "attached", timeout: 45_000 });
      return `${host}${path}`;
    }));
    assert.deepEqual(writes, [], "A read-only release check attempted an API write");
    return surfaces;
  } finally {
    await browser.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const wallet = await verifyWalletReservations();
  console.log(JSON.stringify({ ok: true, wallet, surfaces: await verifyRenderedSurfaces() }));
}
