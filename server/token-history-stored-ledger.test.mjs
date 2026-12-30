import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import vm from "node:vm";

const api = await readFile(new URL("./proof-api.mjs", import.meta.url), "utf8");
const WORK = "d".repeat(64), POWB = "a".repeat(64), INCB = "b".repeat(64), OTHER = "c".repeat(64);
const ADDRESS = "1BoatSLRHtKNngkdXEeobR76b53LETtpyT";
const TIP = 982_338;

function definition(name) {
  const start = api.search(new RegExp(`^(?:async )?function ${name}\\(`, "mu"));
  assert.ok(start >= 0, name);
  return api.slice(start, api.indexOf("\n}\n", start) + 2);
}

// The real history read, credit read and ledger refresh. Only the rebuild
// itself, the stored data and the row helpers are stand-ins.
const real = ["boundedInteger", "normalizeTokenTicker", "normalizeTokenScope", "historyPaginationFromSearch", "tokenHistoryPayload", "tokenPayloadForRead",
  "summaryCanonicalLedgerPayload", "canonicalLedgerPayload", "payloadWithFallbackAfterMs", "freshDataUnavailableError"].map(definition).join("\n");
const row = (name) => ({ name, txid: name });
const state = (name) => ({ indexedAt: "2026-12-30T18:00:00.000Z", source: name,
  ...Object.fromEntries(["closedListings", "holders", "invalidEvents", "listings", "mints", "sales", "transfers"].map((kind) => [kind, [row(name)]])) });

function apiWith({ floor = null, ledger = null, snapshot = null, rebuild = () => new Promise(() => {}) }) {
  const seen = { rebuilds: 0, waits: [] };
  const same = async (payload) => payload;
  const scope = vm.createContext({
    WORK_TOKEN_ID: WORK, WORK_TOKEN_TICKER: "WORK", POWB_TOKEN_ID: POWB, POWB_TOKEN_TICKER: "POWB", INCB_TOKEN_ID: INCB, INCB_TOKEN_TICKER: "INCB",
    BOND_TOKEN_IDS: new Set([POWB, INCB]), HISTORY_PAGE_DEFAULT_LIMIT: 50, HISTORY_PAGE_MAX_LIMIT: 200,
    LEDGER_CACHE_STALE_MS: 1, LEDGER_FRESH_MIN_INTERVAL_MS: 1, LEDGER_SUMMARY_FRESH_WAIT_MS: 12_000, WORK_FLOOR_FRESH_WAIT_MS: 8_000,
    SUMMARY_PROOF_INDEX_READ_WAIT_MS: 1, SUMMARY_WORK_LISTING_RECOVERY_WAIT_MS: 1, TOKEN_ADDRESS_HINT_LIVE_WAIT_MS: 1, TOKEN_SCOPED_FRESH_WAIT_MS: 1,
    WORK_TOKEN_CANONICAL_FRESH_WAIT_MS: 1, WORK_TOKEN_LIVE_RECOVERY_WAIT_MS: 1, ENABLE_REQUEST_LEDGER_RECOVERY: false,
    RESPONSE_CACHE: new Map(), URLSearchParams, console: { error() {} }, clearTimeout,
    // A wait ends at once, and its length is kept.
    setTimeout: (done, ms) => { seen.waits.push(ms); return setTimeout(done, 0); },
    refreshCanonicalLedgerPayload: () => { seen.rebuilds += 1; return rebuild(); },
    refreshCanonicalLedgerPayloadInBackground: () => { seen.rebuilds += 1; },
    refreshTokenPayload: async () => { throw new Error("not in this test"); },
    existingTokenPayload: async () => null, existingCanonicalLedgerPayload: async () => ledger,
    indexedTokenPayloadFreshnessFloor: async () => floor,
    freshTokenPayloadOrSnapshot: async () => snapshot, fastTokenPayloadSnapshot: async () => snapshot,
    ledgerPayloadHasCurrentChecks: () => true, ledgerPayloadAgeMs: () => 60_000,
    ledgerPayloadCoversTip: async (payload) => payload?.tip === TIP,
    exactTipLedgerPayloadOrNull: async (payload) => payload?.tip === TIP ? payload : null,
    currentLedgerPayloadOrNull: async (payload) => payload?.tip === TIP ? payload : null,
    proofIndexPayloadCoversConfirmedTip: async (payload) => payload?.tip === TIP,
    ledgerPayloadLooksWorse: () => false, ledgerPayloadForFreshnessCompare: (payload) => payload, tokenPayloadShouldReplaceForFreshness: () => false,
    ledgerTokenStateForScope: (payload) => payload.state, attachLedgerMetadata: (payload) => payload,
    liveWorkTokenStateWithFallbackAfterMs: async (_network, payload) => payload, liveWorkReadWaitMs: () => 1,
    tokenPayloadReadResult: same, tokenPayloadWithSpendableListings: same, tokenPayloadWithCanonicalLedgerFloor: async (_network, payload) => payload,
    tokenPayloadCanPopulateFullStateCache: () => true, rejectEmptyMainnetTokenPayload: (_network, payload) => !payload,
    recoveryAddressesFromSearchParams: (params) => params.getAll("address"), recoveryAddressHintsFromSearchParams: () => [], recoveryTxidsFromSearchParams: () => [],
    pendingWorkMarketHistoryPage: async () => null, proofIndexTokenMarketHistoryOverlayPayload: async () => null, proofIndexTokenHistoryPayload: async () => null,
    proofIndexWalletTokenOverlayPayload: async () => null, walletScopedTokenPayload: async () => null, recoveredWorkTransfersForAddresses: async () => [],
    bondConfigForTokenId: () => null, historyItemsMatchingAddresses: (items) => items, mergeTokenHistoryPageWithOverlay: (page) => page,
    tokenMarketLogItemsFromState: (payload) => payload.sales, tokenMarketHistoryItemsFromState: (payload) => payload.sales,
    paginatedHistoryPayload: (page) => page, tokenMarketActivityHistoryPageWithAuthority: (page) => page, mempoolBase: () => "none",
    errorSummary: (error) => error.message,
  });
  vm.runInContext(real, scope);
  return { scope, seen };
}
const history = ({ scope }, asset, kind, query = "", fresh = true) =>
  scope.tokenHistoryPayload("livenet", asset, kind, new URLSearchParams(query), fresh);

const KINDS = ["sales", "closed-listings", "market-log", "market-listings", "market-seals", "market-sales", "mints", "transfers", "invalid-events"];

test("a fresh history read answers from the stored index and never starts a rebuild", async () => {
  for (const asset of [WORK, "WORK", POWB, "INCB", OTHER]) {
    for (const kind of KINDS) {
      const run = apiWith({ floor: { ...state("index"), tip: TIP }, ledger: { tip: TIP - 1, state: state("old ledger") } });
      const page = await history(run, asset, kind);
      assert.equal(page.items[0].name, "index", `${asset} ${kind}`);
      assert.equal(run.seen.rebuilds, 0, `${asset} ${kind}`);
      // No wait for a refresh either: 8 and 12 seconds before.
      assert.ok(run.seen.waits.every((ms) => ms < 1_000), `${asset} ${kind} waited ${run.seen.waits}`);
    }
  }
});

test("a stored ledger at the tip answers", async () => {
  const run = apiWith({ ledger: { tip: TIP, state: state("ledger") } });
  assert.equal((await history(run, WORK, "sales")).items[0].name, "ledger");
  assert.equal(run.seen.rebuilds, 0);
});

test("with neither at the tip the cached credit state answers, as after a failed rebuild", async () => {
  const run = apiWith({ ledger: { tip: TIP - 1, state: state("old ledger") }, snapshot: state("cache") });
  assert.equal((await history(run, WORK, "sales")).items[0].name, "cache");
  assert.equal(run.seen.rebuilds, 0);
});

test("with nothing stored the read asks to retry", async () => {
  for (const ledger of [null, { tip: TIP - 1, state: state("old ledger") }]) {
    const run = apiWith({ ledger });
    await assert.rejects(history(run, WORK, "sales"), { statusCode: 503 });
    assert.equal(run.seen.rebuilds, 0);
  }
});

test("searches, address reads and reads without fresh=1 start no rebuild", async () => {
  for (const [query, fresh] of [["q=sale", true], [`address=${ADDRESS}`, true], ["", false]]) {
    for (const kind of KINDS) {
      const run = apiWith({ floor: { ...state("index"), tip: TIP }, ledger: { tip: TIP, state: state("ledger") }, snapshot: state("snapshot") });
      await history(run, WORK, kind, query, fresh);
      assert.equal(run.seen.rebuilds, 0, `${kind} ${query} ${fresh}`);
    }
  }
});

test("a fresh credit read still refreshes the ledger", async () => {
  const run = apiWith({ floor: { ...state("index"), tip: TIP }, rebuild: async () => ({ tip: TIP, state: state("rebuilt") }) });
  assert.equal((await run.scope.tokenPayloadForRead("livenet", WORK, true)).source, "rebuilt");
  assert.equal(run.seen.rebuilds, 1);
});
