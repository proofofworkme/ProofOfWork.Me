import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import http from "node:http";
import { test } from "node:test";
import vm from "node:vm";
import { errorResponse } from "./http/responses.mjs";

const api = await readFile(new URL("./proof-api.mjs", import.meta.url), "utf8");
const backfill = await readFile(new URL("../scripts/backfill-proof-indexer.mjs", import.meta.url), "utf8");
const WORK = "d".repeat(64);
const TOKEN = "t".repeat(40);
const ADDRESS = "1BoatSLRHtKNngkdXEeobR76b53LETtpyT";
const credits = {
  WORK_TOKEN_ID: WORK, WORK_TOKEN_TICKER: "WORK", POWB_TOKEN_ID: "a".repeat(64), POWB_TOKEN_TICKER: "POWB",
  INCB_TOKEN_ID: "b".repeat(64), INCB_TOKEN_TICKER: "INCB",
  isValidBitcoinAddress: (value) => value === ADDRESS,
};

function definition(source, name) {
  const start = source.search(new RegExp(`^(?:async )?function ${name}\\(`, "mu"));
  assert.ok(start >= 0, name);
  return source.slice(start, source.indexOf("\n}\n", start) + 2);
}
function between(source, from, to) {
  const start = source.indexOf(from);
  const end = source.indexOf(to, start);
  assert.ok(start >= 0 && end > start, from);
  return source.slice(start, end);
}

// The real request checks up to the token route, on a real HTTP server. Any
// request that gets past them answers 200 and counts as admitted.
const route = between(api,
  "    const authenticatedLoopbackRead = internalVerifierRequestAllowed(request);",
  '    if (url.pathname === "/api/v1/internal/registry-parity") {');
const helpers = ["normalizeTokenTicker", "normalizeTokenScope", "freshReadRequested", "addressLooksRecoverable",
  "recoveryAddressCandidateValuesFromSearchParams", "recoveryAddressesFromSearchParams", "recoveryAddressHintsFromSearchParams",
  "unscopedTokenReadRequested", "refuseUnscopedTokenRead", "wholeWorkTokenReadRequested", "refuseWholeWorkTokenRead"]
  .map((name) => definition(api, name)).join("\n");

async function withApi(run, { gate = { ok: true, atTip: true } } = {}) {
  const seen = { admitted: 0, gates: 0 };
  const handle = vm.runInNewContext(`${helpers}
    (async (request, response) => {
      const url = new URL(request.url, "http://localhost");
      const network = "livenet", freshRead = freshReadRequested(url.searchParams);
      const checkpointedRead = freshRead, workFloorDisplayRead = false, permissionInspectionRead = false;
      ${route}
      seen.admitted += 1;
      response.end("{}");
    })`, {
    ...credits, URL, errorResponse, seen,
    internalVerifierRequestAllowed: (request) => request.headers["x-pow-internal-verifier"] === TOKEN,
    canonicalPublicReadGateApplies: () => true,
    canonicalPublicReadGate: async () => { seen.gates += 1; return gate; },
    canonicalFreshReadCanUseLastGood: () => false,
    canonicalGateCanUseLastGoodSummaryDisplay: () => false,
    canonicalSummarySnapshotReadGateApplies: () => false,
  });
  const server = http.createServer((request, response) => {
    handle(request, response).catch((error) => response.destroy(error));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await run((path, headers) => fetch(base + path, { headers }), seen);
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

test("a public read of every credit is refused before any index work", async () => {
  await withApi(async (get, seen) => {
    for (const query of ["", "?network=livenet", "?fresh=1", "?asset=", "?asset=%20", "?ticker=$$$",
      "?asset=&tokenId=WORK", "?wallet=0", "?address=1BoatSLRHtKNngkdXEeobR76b53LETtpyT", "?address=x&wallet=no"]) {
      const response = await get(`/api/v1/token${query}`);
      const body = await response.json();
      assert.equal(response.status, 400, query);
      assert.equal(response.headers.get("cache-control"), "no-store", query);
      assert.equal(body.ok, false);
      assert.equal(body.details.code, "TOKEN_SCOPE_REQUIRED");
      assert.ok(body.details.routes.some((entry) => entry.includes("asset=")));
      assert.ok(body.details.routes.some((entry) => entry.includes("wallet=1")));
      assert.ok(body.details.routes.some((entry) => entry.includes("token-summary")));
      assert.ok(body.details.routes.some((entry) => entry.includes("token-history")));
      // Nothing that looks like a ledger, so no caller can mistake it for one.
      assert.deepEqual(Object.keys(body).sort(), ["details", "error", "ok"]);
    }
    assert.deepEqual(seen, { admitted: 0, gates: 0 });
  });
});

test("one-credit, wallet, summary and history reads still pass", async () => {
  await withApi(async (get, seen) => {
    const paths = ["/api/v1/token?asset=WORK&fresh=1", `/api/v1/token?tokenId=${WORK}&refresh=true`,
      "/api/v1/token?asset=POWB", "/api/v1/token?ticker=powb&fresh=1", `/api/v1/token?asset=INCB&address=${ADDRESS}`,
      "/api/v1/token?address=x&wallet=1", `/api/v1/token?wallet=true&address=${ADDRESS}&asset=WORK`,
      // No address: the route's own wallet error answers this one.
      "/api/v1/token?wallet=1",
      "/api/v1/token-summary", "/api/v1/token-history?kind=tokens", "/api/v1/marketplace-summary"];
    for (const path of paths) assert.equal((await get(path)).status, 200, path);
    assert.deepEqual(seen, { admitted: paths.length, gates: paths.length });
  });
});

test("a public read of the whole WORK ledger is refused before any index work", async () => {
  await withApi(async (get, seen) => {
    for (const query of ["asset=WORK", `tokenId=${WORK}`, `asset=${WORK.toUpperCase()}`, "ticker=work", "asset=WORK&fresh=0",
      "asset=WORK&wallet=0", `asset=WORK&address=${ADDRESS}`, `asset=WORK&fresh=1&address=${ADDRESS}`,
      `asset=WORK&fresh=1&seller=${ADDRESS}`, `asset=WORK&fresh=1&q=${ADDRESS}`]) {
      const response = await get(`/api/v1/token?${query}`);
      const body = await response.json();
      assert.equal(response.status, 400, query);
      assert.equal(response.headers.get("cache-control"), "no-store", query);
      assert.deepEqual(Object.keys(body).sort(), ["details", "error", "ok"]);
      // The indexer already stops its snapshot on this code.
      assert.equal(body.details.code, "TOKEN_SCOPE_REQUIRED");
      assert.ok(body.details.routes.every((entry) => entry.includes("asset=WORK")));
      for (const part of ["wallet=1", "fresh=1", "token-summary", "token-history"]) {
        assert.ok(body.details.routes.some((entry) => entry.includes(part)), part);
      }
    }
    assert.deepEqual(seen, { admitted: 0, gates: 0 });
  });
});

// The real token route, from its scope parsing to the last whole-ledger read.
const tokenRoute = between(api,
  '    if (url.pathname === "/api/v1/token") {\n      const tokenScope', '    if (url.pathname === "/api/v1/token-summary") {');

async function readTokenRoute(query, { authenticated = false, summary = null } = {}) {
  const calls = [];
  const source = (name, value = { from: name }) => async () => { calls.push(name); return value; };
  const run = vm.runInNewContext(`${helpers}
    (async (url, authenticatedLoopbackRead) => {
      const network = "livenet", freshRead = freshReadRequested(url.searchParams);
      const canonicalReadGate = { ok: true }, serveFreshLastGood = false, response = {};
      ${tokenRoute}
    })`, {
    ...credits, URL, errorResponse, admitFullTokenRead: () => calls.push("slot"),
    currentExactTipTokenPayloadForRead: source("memory"),
    currentCanonicalTokenSummaryPayloadForFreshRead: source("summary", summary),
    proofIndexReadFeatureEnabled: () => true, proofIndexTokenReadEligibility: () => ({ eligible: true }),
    currentProofIndexTokenPayloadForRead: source("index"), currentMemoryTokenPayloadForRead: source("memory"),
    cachedTokenPayloadFallbackForRead: source("cache"), tokenPayloadForRead: source("ledger"),
    proofIndexWithWalletRequestReadiness: (read) => read(), walletScopedTokenPayload: source("wallet"),
    tokenPayloadMatchesCanonicalGate: () => true, cacheTokenPayload() {}, tokenReadResponsePayload: async (payload) => payload,
    freshDataUnavailableError: (message) => Object.assign(new Error(message), { statusCode: 503 }),
    jsonResponse: (_response, status, payload) => calls.push(`${status} ${payload.from}`),
    TOKEN_READ_CACHE_CONTROL: "", FRESH_READ_CACHE_CONTROL: "", TOKEN_SCOPED_FRESH_WAIT_MS: 1,
    WORK_TOKEN_LIVE_RECOVERY_WAIT_MS: 1, TOKEN_ADDRESS_HINT_LIVE_WAIT_MS: 1,
  });
  try {
    await run(new URL(`http://localhost/api/v1/token?${query}`), authenticated);
  } catch (error) {
    if (error.statusCode !== 503) throw error;
    calls.push(`503 ${error.message}`);
  }
  return calls;
}

test("a public fresh WORK read is answered only by the stored summary", async () => {
  assert.deepEqual(await readTokenRoute("asset=WORK&fresh=1", { summary: { from: "summary" } }),
    ["slot", "summary", "200 summary"]);
  // The checks retry on this message, so a late summary is waited for.
  assert.deepEqual(await readTokenRoute("asset=WORK&fresh=1"),
    ["slot", "summary", `503 Fresh credit state is still catching up for ${WORK}.`]);
  // Even if the request checks were bypassed, no whole ledger is read.
  assert.deepEqual(await readTokenRoute("asset=WORK"), ["slot", `503 Fresh credit state is still catching up for ${WORK}.`]);
});

test("wallet, other-credit and authenticated reads keep their sources", async () => {
  assert.deepEqual(await readTokenRoute(`asset=WORK&wallet=1&address=${ADDRESS}`), ["wallet", "200 wallet"]);
  assert.deepEqual(await readTokenRoute("asset=POWB"), ["memory", "200 memory"]);
  assert.deepEqual(await readTokenRoute("asset=POWB&fresh=1"), ["memory", "200 memory"]);
  assert.deepEqual(await readTokenRoute("asset=WORK", { authenticated: true }), ["slot", "memory", "200 memory"]);
});

test("the authenticated loopback read passes, still behind the canonical gate", async () => {
  const headers = { "X-PoW-Internal-Verifier": TOKEN };
  await withApi(async (get, seen) => {
    assert.equal((await get("/api/v1/token", headers)).status, 200);
    assert.equal((await get("/api/v1/token?asset=WORK", headers)).status, 200);
    for (const path of ["/api/v1/token", "/api/v1/token?asset=WORK"]) {
      assert.equal((await get(path, { "X-PoW-Internal-Verifier": "wrong" })).status, 400);
    }
    assert.deepEqual(seen, { admitted: 2, gates: 2 });
  });
  await withApi(async (get, seen) => {
    assert.equal((await get("/api/v1/token", headers)).status, 503);
    assert.equal((await get("/api/v1/token?asset=WORK", headers)).status, 503);
    // Other authenticated reads keep skipping the gate.
    assert.equal((await get("/api/v1/token?asset=POWB", headers)).status, 200);
    assert.deepEqual(seen, { admitted: 1, gates: 2 });
  }, { gate: { ok: false } });
});

function readJsonWith(token, requests) {
  return vm.runInNewContext(`(${definition(backfill, "readJson")})`, {
    AbortController, AbortSignal, INTERNAL_VERIFIER_TOKEN: token, REQUEST_RETRIES: 0, REQUEST_TIMEOUT_MS: 1_000,
    clearTimeout, setTimeout, console: { error() {} },
    assertInternalReplayVerifierResponseBinding: (payload) => payload,
    fetch: async (url, options) => {
      requests.push({ path: url.pathname + url.search, headers: { ...options.headers } });
      return { ok: true, status: 200, json: async () => ({ snapshotId: "s", tokens: [] }) };
    },
  });
}
function scopeReader(readJson, base = "http://127.0.0.1:8081") {
  return vm.runInNewContext(`(${definition(backfill, "tokenHistorySnapshotsForScope")})`, {
    readJson, endpoint: (path, params) => new URL(`${path}?${new URLSearchParams(params)}`, base),
    scopedTokenSnapshotSourceParams: (_scope, params) => params, TOKEN_HISTORY_SNAPSHOT_KINDS: [],
    REFRESH_SNAPSHOT_SOURCES: false, REFRESH_TOKEN_SNAPSHOT_SOURCES: false, WORK_TOKEN_ID: WORK,
  });
}

test("the indexer authenticates only its whole-ledger reads, and only on loopback", async () => {
  const requests = [];
  const read = readJsonWith(TOKEN, requests);
  await scopeReader(read)({ key: "all", params: {} }, "s");
  await scopeReader(read)({ key: WORK, params: { asset: WORK } }, "s");
  await scopeReader(read)({ key: credits.POWB_TOKEN_ID, params: { asset: credits.POWB_TOKEN_ID } }, "s");
  await scopeReader(read, "https://example.invalid")({ key: "all", params: {} }, "s");
  await scopeReader(read, "https://example.invalid")({ key: WORK, params: { asset: WORK } }, "s");
  assert.deepEqual(requests.map(({ headers }) => headers["X-PoW-Internal-Verifier"]),
    [TOKEN, TOKEN, undefined, undefined, undefined]);

  for (const scope of [{ key: "all", params: {} }, { key: WORK, params: { asset: WORK } }]) {
    await assert.rejects(scopeReader(readJsonWith("", requests))(scope, "s"),
      { code: "POW_INTERNAL_VERIFIER_TOKEN_REQUIRED" });
  }
  assert.equal(requests.length, 5);
});

test("a refused read stops the snapshot instead of storing an empty ledger", async () => {
  const run = async (error) => {
    const stored = [];
    const payload = { snapshotId: "s", indexedThroughBlock: 1 };
    const store = vm.runInNewContext(`(${definition(backfill, "storeLedgerSnapshot")})`, {
      NETWORK: "livenet", REFRESH_SUMMARY_SNAPSHOT_SOURCES: false, WORK_TOKEN_ID: WORK,
      WORK_SUBATOM_PROJECTION_MODEL: "q16", TOKEN_HISTORY_SNAPSHOT_SCOPES: [{ key: "all", params: {} }],
      console: { error() {} }, currentWorkProjectionModel: async () => "q8",
      readJson: async () => payload, unpagedEndpoint: (path) => path, summarySnapshotSourceParams: () => ({}),
      storedLedgerSnapshotPayload: async () => null, activitySnapshot: async () => null,
      registryHistorySnapshots: async () => ({}), summarySnapshots: async () => ({}),
      strongerSummaryPayloads: (_old, next) => next, summaryPayloadsWithAlignedWorkFloor: (value) => value,
      latestIndexedBlockHeight: async () => 1, numberOrNull: (value) => Number(value) || null,
      objectValue: (value) => value ?? {},
      tokenHistorySnapshotsForScope: async () => { throw error; },
      assertLedgerSnapshotStorageBudget: (snapshot) => { stored.push(snapshot); throw new Error("reached storage"); },
    });
    await assert.rejects(store({}), (failure) => failure === error || failure.message === "reached storage");
    return stored.length;
  };
  assert.equal(await run(Object.assign(new Error("refused"), { details: { code: "TOKEN_SCOPE_REQUIRED" } })), 0);
  assert.equal(await run(Object.assign(new Error("no token"), { code: "POW_INTERNAL_VERIFIER_TOKEN_REQUIRED" })), 0);
  // Other read failures keep their existing handling.
  assert.equal(await run(new Error("timeout")), 1);
});
