// Post-deployment read-only check for the Liquidity surface. It repeats the
// page's own reads and ranking, then confirms the result against the full book.
// Those numbers come from the API, so the page itself is compared with this
// checkout: its fixed words, and the source of its books and addresses.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { escapeHtml, getSurfaceSeo } from "../src/app/seoMetadata.mjs";
import { WORK_AMO_BUY_BACK_BOOKS } from "../src/shared/protocol/workAmoBuyBack.mjs";
import { JOBS_WORK_REGISTRY_ADDRESS } from "../src/shared/protocol/jobs.mjs";
import { WORK_BATCH_TOKEN_ID } from "../src/shared/protocol/workBatch.mjs";
import { buyBackCandidate, oldestWindowCovered, rankBuyBack } from "../src/features/liquidity/liquidityRanking.mjs";

const HASH = /^[0-9a-f]{64}$/u;
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SITE = "https://liquidity.proofofwork.me";
// The page itself, and what decides its books and addresses. The header, footer and links that every site shares are not compared.
const PAGE_SOURCES = ["src/features/liquidity", ":!src/features/liquidity/*.test.mjs",
  ...["idRegistry.ts", "jobs.mjs", "workAmoBookFace.mjs", "workAmoBuyBack.mjs", "workAmoExpandedLiquidity.mjs", "saleEnd.mjs"]
    .map((name) => `src/shared/protocol/${name}`)];

async function get(origin, path) {
  const response = await fetch(`${origin}${path}`, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(30_000) });
  assert(response.ok, `${path} returned ${response.status}`);
  return response;
}
const read = async (origin, path) => (await get(origin, path)).json();

/** The commit the site was built from, if its Liquidity page is the one this checkout builds. Other files may have changed since. */
export async function servedCommit(origin, root = ROOT) {
  const html = await (await get(origin, "/")).text();
  const { title, description, heading, intro } = getSurfaceSeo("liquidity");
  for (const [part, words] of Object.entries({ title, description, heading, intro })) {
    assert(html.includes(escapeHtml(words)), `The site serves another Liquidity page: its ${part} differs`);
  }
  const { format, commit, trackedDirty } = await read(origin, "/source-provenance.json");
  assert(format === "proof-of-work-ui-source-v1" && /^[0-9a-f]{40}$/u.test(commit) && trackedDirty === false, "Malformed page provenance");
  const { error, status, stdout, stderr } = spawnSync("git", ["-C", root, "diff", "--name-only", "--exit-code", commit, "--", ...PAGE_SOURCES],
    { encoding: "utf8" });
  assert(status === 0 || status === 1, `Git cannot compare this checkout with the served commit ${commit}. Fetch it first. ${error?.message ?? stderr}`);
  assert(status === 0, `The site serves another Liquidity page, built from ${commit}. Not as in this checkout: ${stdout?.trim().split("\n").join(", ")}`);
  return commit;
}

async function readBook(origin, face, untilCovered) {
  const items = [];
  let cursor = "";
  let version = "";
  for (let page = 0; page < 200; page += 1) {
    const params = new URLSearchParams({ network: "livenet", asset: WORK_BATCH_TOKEN_ID, status: "sealed", q: "", sort: "oldest",
      limit: "100", includeSummary: "0", unitFaceProofs: String(face) });
    if (cursor) params.set("cursor", cursor);
    if (version) params.set("version", version);
    const body = await read(origin, `/api/v1/marketplace-browse?${params}`);
    assert.equal(body.contract, "proof-amo-browse-v1");
    assert.equal(body.network, "livenet");
    assert.match(body.version, HASH);
    assert(Number.isSafeInteger(body.checkpoint?.height) && HASH.test(body.checkpoint.blockHash ?? ""), "Malformed checkpoint");
    assert.deepEqual([body.book.sort, body.book.status, body.book.asset, body.book.unitFaceProofs], ["oldest", "sealed", WORK_BATCH_TOKEN_ID, face]);
    version = body.version;
    items.push(...body.book.items);
    if (untilCovered ? oldestWindowCovered(items, face, body.book.hasMore) : !body.book.hasMore) {
      return { items, total: body.book.totalCount, checkpoint: body.checkpoint, version };
    }
    cursor = body.book.nextCursor;
    assert(cursor, "Missing continuation cursor");
  }
  throw new Error("The book did not end within its page budget.");
}

export async function checkLiquiditySurface(origin) {
  const floor = await read(origin, "/api/v1/work-floor?network=livenet&view=display");
  assert.equal(floor.view, "display");
  const floorQ8 = BigInt(floor.liveFloorQ8);
  assert(floorQ8 > 0n, "The WORK floor is unavailable");
  const result = [];
  for (const { unitFaceProofs: face, address } of WORK_AMO_BUY_BACK_BOOKS) {
    const rank = (items) => rankBuyBack(items.map((item) => buyBackCandidate(item, face)).filter(Boolean), floorQ8);
    const window = await readBook(origin, face, true);
    const full = await readBook(origin, face, false);
    const [next] = rank(window.items);
    const [expected] = rank(full.items);
    // A snapshot may rotate between the two reads; compare only one version.
    if (window.version === full.version) {
      assert.equal(next?.listingId, expected?.listingId, `${face}: the bounded read chose a different listing than the full book`);
      assert.equal(full.items.length, full.total);
    }
    if (next) assert(rank(full.items).every((entry) => entry.listingBlockHeight >= next.listingBlockHeight), `${face}: an earlier listing block exists`);
    const outputs = await read(origin, `/api/v1/address/${address}/utxo?network=livenet`);
    assert(Array.isArray(outputs) && outputs.every((row) => Number.isSafeInteger(row.value) && typeof row.status?.confirmed === "boolean"),
      `${face}: malformed buy-back outputs`);
    assert(Array.isArray(await read(origin, `/api/v1/address/${address}/txs?network=livenet`)), `${face}: malformed buy-back activity`);
    result.push({ face, checkpoint: window.checkpoint.height, sealed: full.total, read: window.items.length,
      next: next ? { listingId: next.listingId, sellerAddress: next.sellerAddress, listingBlockHeight: next.listingBlockHeight } : null,
      confirmedSats: outputs.filter((row) => row.status.confirmed).reduce((sum, row) => sum + row.value, 0) });
  }
  const registry = await read(origin, "/api/v1/work-registry-balance?network=livenet");
  assert.deepEqual([registry.contract, registry.network, registry.address], ["proof-registry-balance-v1", "livenet", JOBS_WORK_REGISTRY_ADDRESS]);
  assert([registry.confirmedSats, registry.pendingSats, registry.outputs, registry.height].every((value) => Number.isSafeInteger(value) && value >= 0) &&
    registry.height > 0, "Malformed WORK registry balance");
  // The API never shows a value of thirty minutes or more; allow for clock skew.
  assert(Date.now() - Date.parse(registry.observedAt) < 35 * 60_000, "The WORK registry balance is too old");
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const origin = (process.argv[2] ?? SITE).replace(/\/+$/u, "");
  assert.match(origin, /^https:\/\/[a-z0-9.-]+\.proofofwork\.me$/u, "Use a ProofOfWork.Me origin.");
  // Every site has the same API, but only this one serves the page.
  const page = origin === SITE ? await servedCommit(origin) : "not checked: another site";
  console.log(JSON.stringify({ servedCommit: page, books: await checkLiquiditySurface(origin) }, null, 2));
}
