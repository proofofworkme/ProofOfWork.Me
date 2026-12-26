// Post-deployment read-only check: an expired compact WORK or Marketplace
// summary is answered at once on the same verified tip while one refresh runs.
// Compact, non-fresh reads only; a block arriving mid-check restarts the attempt.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { readSummary, summaryCheckpoint } from "./check-summary-preview-live.mjs";

const ROUTES = [["work", "work-summary"], ["amo", "marketplace-summary"]];
const EXPIRY_WAIT_MS = 16_000; // just past the ordinary 15-second cache time
const MAX_SERVED_AGAIN_MS = 2_500;

async function readWithCache(host, route) {
  const url = new URL(`/api/v1/${route}?network=livenet&compact=1`,
    process.env.POW_API_BASE || `https://${host}.proofofwork.me`);
  const started = performance.now();
  const response = await fetch(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(60_000) });
  assert.equal(response.status, 200, `${url.host}${url.pathname} returned ${response.status}`);
  const body = await response.text();
  return { body, cache: response.headers.get("x-pow-cache") ?? "", elapsedMs: performance.now() - started };
}

export async function verifySummaryServeWhileRefreshing({
  read = readWithCache,
  health = () => readSummary("computer", "/health"),
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
} = {}) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const before = summaryCheckpoint(await health());
    const primed = [];
    for (const [host, route] of ROUTES) primed.push(await read(host, route));
    await sleep(EXPIRY_WAIT_MS);
    const again = [];
    for (const [host, route] of ROUTES) again.push(await read(host, route));
    const after = summaryCheckpoint(await health());
    if (before.blockHash !== after.blockHash || before.snapshotId !== after.snapshotId) continue;

    const routes = ROUTES.map(([, route], index) => {
      const reply = again[index];
      // Another visitor may have started the refresh first, which shows as HIT.
      assert.ok(["STALE", "HIT"].includes(reply.cache), `${route} waited for a rebuild (${reply.cache || "no cache header"})`);
      assert.ok(reply.elapsedMs < MAX_SERVED_AGAIN_MS, `${route} took ${Math.round(reply.elapsedMs)} ms`);
      const provenance = JSON.parse(reply.body).provenance;
      assert.equal(provenance.contract, "proof-of-work-canonical-summary-v1");
      assert.equal(provenance.served, "exact-tip", route);
      assert.equal(provenance.ready, true, route);
      assert.equal(provenance.coherent, true, route);
      assert.equal(provenance.requested, "stable", route);
      assert.equal(provenance.indexedThroughBlock, after.height, route);
      assert.equal(provenance.indexedThroughBlockHash, after.blockHash, route);
      const first = JSON.parse(primed[index].body).provenance;
      assert.equal(first.indexedThroughBlockHash, after.blockHash, `${route} was primed on another block`);
      return { route, cache: reply.cache, elapsedMs: Math.round(reply.elapsedMs) };
    });
    return { checkpoint: after, routes };
  }
  throw new Error("No stable canonical checkpoint for the summary serve-while-refreshing check.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify({ ok: true, ...(await verifySummaryServeWhileRefreshing()) }));
}
