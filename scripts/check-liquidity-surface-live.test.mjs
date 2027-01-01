// The live check against a stand-in site at the moments of a release that adds a book.
import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { checkLiquiditySurface, servedCommit } from "./check-liquidity-surface-live.mjs";
import { escapeHtml, getSurfaceSeo } from "../src/app/seoMetadata.mjs";
import { JOBS_WORK_REGISTRY_ADDRESS } from "../src/shared/protocol/jobs.mjs";
import { WORK_AMO_BUY_BACK_BOOKS } from "../src/shared/protocol/workAmoBuyBack.mjs";
import { WORK_BATCH_TOKEN_ID } from "../src/shared/protocol/workBatch.mjs";

const HASH = "a".repeat(64);
const FACE = 2_500_000;
const [, , { address: TARGET }] = WORK_AMO_BUY_BACK_BOOKS;

async function site(t, answer) {
  const server = http.createServer((request, response) => {
    const url = new URL(request.url, "http://site");
    const [status, body] = answer(url.pathname, url.searchParams);
    response.writeHead(status).end(typeof body === "string" ? body : JSON.stringify(body));
  });
  await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
  t.after(() => server.close());
  return `http://127.0.0.1:${server.address().port}`;
}

function sealed(number, face, height, index, buyerAddress = "") {
  return { tokenId: WORK_BATCH_TOKEN_ID, valid: true, confirmed: true, sealConfirmed: true, unspent: true, dropped: false,
    listingId: number.toString(16).padStart(64, "0"), sellerAddress: `bc1qseller${number}`, priceSats: face,
    createdAt: "2026-12-20T09:00:00.000Z", saleAuthorization: { version: "pwt-sale-v8", unitFaceProofs: face, buyerAddress },
    frozenTerms: { version: "pwt-sale-v8", unitFaceProofs: face, unitAmountSubatoms: "749030366", unitPriceSats: String(face),
      listingBlockHeight: height, listingBlockIndex: index } };
}

/** The API as it answers for these books. A face without a book is one it does not know yet. */
function api(books, targetSats = 0) {
  return (path, query) => {
    if (path === "/api/v1/work-floor") return [200, { view: "display", liveFloorQ8: "836197030072411053403" }];
    if (path === "/api/v1/work-registry-balance") return [200, { contract: "proof-registry-balance-v1", network: "livenet",
      address: JOBS_WORK_REGISTRY_ADDRESS, confirmedSats: 0, pendingSats: 546, outputs: 1, height: 982337, observedAt: new Date().toISOString() }];
    if (path !== "/api/v1/marketplace-browse") return [200, path === `/api/v1/address/${TARGET}/utxo` && targetSats
      ? [{ value: targetSats, status: { confirmed: true } }] : []];
    const items = books[query.get("unitFaceProofs")];
    return items ? [200, { contract: "proof-amo-browse-v1", network: "livenet", version: HASH, checkpoint: { height: 982337, blockHash: HASH },
      book: { items, totalCount: items.length, hasMore: false, nextCursor: null, sort: "oldest", status: "sealed",
        asset: WORK_BATCH_TOKEN_ID, unitFaceProofs: Number(query.get("unitFaceProofs")) } }]
      : [400, { details: { code: "AMO_BROWSE_REQUEST_INVALID" } }];
  };
}

test("the check follows the new book from an API without it to its first sealed listing", async (t) => {
  const live = { 25000: [sealed(1, 25_000, 962858, 1645)], 250000: [sealed(2, 250_000, 978999, 2335)] };
  await assert.rejects(checkLiquiditySurface(await site(t, api(live))), /unitFaceProofs=2500000 returned 400/u);

  const opened = await checkLiquiditySurface(await site(t, api({ ...live, [FACE]: [] })));
  assert.deepEqual(opened.map((book) => book.face), [25_000, 250_000, FACE]);
  assert.deepEqual(opened[2], { face: FACE, checkpoint: 982337, sealed: 0, read: 0, next: null, confirmedSats: 0 });

  const first = sealed(3, FACE, 982600, 7);
  const [, , book] = await checkLiquiditySurface(await site(t, api({ ...live, [FACE]: [first] }, 54_600)));
  assert.deepEqual([book.sealed, book.confirmedSats, book.next],
    [1, 54_600, { listingId: first.listingId, sellerAddress: first.sellerAddress, listingBlockHeight: 982600 }]);

  // Reserved for another buyer, a listing is counted but never bought back.
  const reserved = sealed(4, FACE, 982500, 1, "1BoatSLRHtKNngkdXEeobR76b53LETtpyT");
  const [, , only] = await checkLiquiditySurface(await site(t, api({ ...live, [FACE]: [reserved] })));
  assert.deepEqual([only.sealed, only.next], [1, null]);
  const [, , both] = await checkLiquiditySurface(await site(t, api({ ...live, [FACE]: [reserved, first] })));
  assert.deepEqual([both.sealed, both.next.listingId], [2, first.listingId]);
});

/** A repository with the check and all it loads, so that unfinished work in this one does not matter. */
function repository(t) {
  const root = mkdtempSync(join(tmpdir(), "liquidity-page-"));
  t.after(() => rmSync(root, { recursive: true }));
  for (const path of ["scripts/check-liquidity-surface-live.mjs", "src/features/liquidity", "src/shared/protocol", "src/app/seoMetadata.mjs"]) {
    cpSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), join(root, path), { recursive: true });
  }
  symlinkSync(createRequire(import.meta.url).resolve("bitcoinjs-lib").replace(/(.*\/node_modules)\/.*/u, "$1"), join(root, "node_modules"));
  const git = (...args) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.invalid",
    "-c", "commit.gpgsign=false", ...args], { encoding: "utf8" }).trim();
  git("init", "-q");
  const change = (path, edit) => { const text = edit(readFileSync(join(root, path), "utf8")); writeFileSync(join(root, path), text); };
  const commit = () => { git("add", "scripts", "src"); git("commit", "-qm", "state"); return git("rev-parse", "HEAD"); };
  return { root, change, commit };
}

const WORDS = (({ title, description, heading, intro }) => [title, description, heading, intro].map(escapeHtml).join("\n"))(getSurfaceSeo("liquidity"));

/** The stand-in site: its page, the commit it was built from, and the API with all three books. */
function serving(t, { commit, words = WORDS, trackedDirty = false }) {
  const answer = api({ 25000: [sealed(1, 25_000, 962858, 1645)], 250000: [sealed(2, 250_000, 978999, 2335)], [FACE]: [] });
  return site(t, (path, query) => path === "/" ? [200, words] : path === "/source-provenance.json"
    ? [200, { format: "proof-of-work-ui-source-v1", commit, trackedDirty }] : answer(path, query));
}

test("an older page is refused although the API already answers for every book", async (t) => {
  const { root, change, commit } = repository(t);
  const released = commit();
  const refused = async (words, state) => assert.rejects(servedCommit(await serving(t, { commit: released, ...state }), root), words);
  for (const path of ["src/features/liquidity/LiquidityRoot.tsx", "src/features/liquidity/liquidityRanking.mjs",
    ...["idRegistry.ts", "jobs.mjs", "workAmoBookFace.mjs", "workAmoBuyBack.mjs", "workAmoExpandedLiquidity.mjs", "saleEnd.mjs"]
      .map((name) => `src/shared/protocol/${name}`)]) {
    change(path, (text) => `${text}\n`);
    const older = commit();
    change(path, (text) => text.slice(0, -1));
    commit();
    await refused(new RegExp(`another Liquidity page, built from ${older}\\. Not as in this checkout: ${path.replaceAll(".", "\\.")}$`, "u"), { commit: older });
  }
  // Later changes to tests and to other products do not make a page older.
  change("src/features/liquidity/liquidityRanking.test.mjs", (text) => `${text}\n`);
  change("src/app/seoMetadata.mjs", (text) => `${text}\n`);
  commit();
  assert.equal(await servedCommit(await serving(t, { commit: released }), root), released);
  for (const [part, words] of Object.entries(getSurfaceSeo("liquidity"))) {
    if (["title", "description", "heading", "intro"].includes(part)) {
      await refused(new RegExp(`another Liquidity page: its ${part} differs`, "u"), { words: WORDS.replaceAll(escapeHtml(words), "Two addresses") });
    }
  }
  await refused(/Fetch it first/u, { commit: "f".repeat(40) });
  await refused(/Malformed page provenance/u, { trackedDirty: true });
});

test("the command checks the page, however the site's address is given", async (t) => {
  const { root, change, commit } = repository(t);
  const books = "src/shared/protocol/workAmoBuyBack.mjs";
  change(books, (text) => `${text}\n`);
  const older = commit();
  change(books, (text) => text.slice(0, -1));
  const released = commit();
  const run = async (served, ...args) => {
    const origin = await serving(t, { commit: served });
    // Every read of a ProofOfWork.Me site goes to the stand-in.
    const reads = `const send = fetch; globalThis.fetch = (url, options) => send(String(url).replace(/^https:\\/\\/[a-z.]+/u, "${origin}"), options);`;
    return promisify(execFile)(process.execPath, ["--import", `data:text/javascript,${encodeURIComponent(reads)}`,
      join(root, "scripts/check-liquidity-surface-live.mjs"), ...args]).then(({ stdout }) => JSON.parse(stdout), ({ code, stderr }) => ({ code, stderr }));
  };
  const accepted = await run(released);
  assert.deepEqual([accepted.servedCommit, accepted.books.map((book) => book.face)], [released, [25_000, 250_000, FACE]]);
  for (const typed of [[], ["https://liquidity.proofofwork.me"], ["https://liquidity.proofofwork.me/"]]) {
    const { code, stderr } = await run(older, ...typed);
    assert.equal(code, 1, `accepted with ${typed}`);
    assert.match(stderr, /another Liquidity page, built from/u);
  }
  assert.equal((await run(older, "https://amo.proofofwork.me")).servedCommit, "not checked: another site");
});
