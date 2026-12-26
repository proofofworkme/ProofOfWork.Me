import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// cachedPayload exactly as proof-api.mjs defines it, with a controlled clock.
const source = readFileSync(new URL("./proof-api.mjs", import.meta.url), "utf8");
const start = source.indexOf("// Keys that cachedPayload created");
const end = source.indexOf("\nasync function cachedJsonResponse(");
assert.ok(start > 0 && end > start);

const HOUR = 3_600_000, TTL = 60_000, STALE = 24 * HOUR;

function runtime({ maxEntries = 1_000, retryMs = 15_000 } = {}) {
  const clock = { now: 0 };
  const errors = [];
  const context = vm.createContext({
    RESPONSE_CACHE: new Map(), Date: { now: () => clock.now }, Set, Promise,
    RESPONSE_CACHE_TTL_MS: 15_000, RESPONSE_CACHE_STALE_MS: 600_000,
    CACHED_PAYLOAD_MAX_ENTRIES: maxEntries, CACHED_PAYLOAD_REFRESH_RETRY_MS: retryMs,
    CACHED_PAYLOAD_SWEEP_INTERVAL_MS: 60_000,
    console: { error: (...parts) => errors.push(parts.map(String).join(" ")) },
  });
  vm.runInContext(source.slice(start, end) +
    "\nthis.read = cachedPayload; this.keys = CACHED_PAYLOAD_KEYS;", context);
  return {
    clock, errors, cache: context.RESPONSE_CACHE, keys: context.keys,
    read: (key, producer) => context.read(key, producer, TTL, STALE),
  };
}

const settle = () => new Promise((resolve) => setImmediate(resolve));
const never = async () => assert.fail("no build expected");

test("a current value is returned as is, and an expired one inside its stale window while one refresh runs", async () => {
  const api = runtime();
  assert.deepEqual(await api.read("k", async () => ["v1"]), ["v1"]);
  api.clock.now = TTL - 1;
  assert.deepEqual(await api.read("k", never), ["v1"]);
  api.clock.now = 23 * HOUR;
  let builds = 0, finish;
  const slow = () => { builds += 1; return new Promise((resolve) => { finish = resolve; }); };
  assert.deepEqual(await Promise.all([api.read("k", slow), api.read("k", slow)]), [["v1"], ["v1"]]);
  assert.equal(builds, 1);
  finish(["v2"]);
  await settle();
  assert.deepEqual(await api.read("k", never), ["v2"]);
});

test("past the stale window, readers arriving during the rebuild join it and never receive the old value", async () => {
  const api = runtime();
  await api.read("k", async () => ["old"]);
  api.clock.now = 25 * HOUR;
  let finish;
  const building = api.read("k", () => new Promise((resolve) => { finish = resolve; }));
  await settle();
  api.clock.now += 1_000;
  const joined = [api.read("k", never), api.read("k", never)];
  await settle();
  finish(["new"]);
  assert.deepEqual(await Promise.all([building, ...joined]), [["new"], ["new"], ["new"]]);
});

test("a rebuild that fails past the stale window fails every waiting reader and leaves nothing behind", async () => {
  const api = runtime();
  await api.read("k", async () => ["old"]);
  api.clock.now = 25 * HOUR;
  const failure = new Error("source unavailable");
  let refuse;
  const building = api.read("k", () => new Promise((_resolve, reject) => { refuse = reject; }));
  await settle();
  const joined = api.read("k", never);
  await settle();
  refuse(failure);
  const results = await Promise.allSettled([building, joined]);
  assert.ok(results.every((result) => result.status === "rejected" && result.reason === failure));
  assert.equal(api.cache.size, 0);
  assert.equal(api.keys.size, 0);
  assert.deepEqual(await api.read("k", async () => ["again"]), ["again"]);
});

test("a failed refresh is not retried until the retry time, then is tried once more", async () => {
  const api = runtime({ retryMs: 15_000 });
  await api.read("k", async () => ["v1"]);
  api.clock.now = 2 * HOUR;
  let calls = 0;
  const failing = async () => { calls += 1; throw new Error("source unavailable"); };
  for (let request = 0; request < 5; request += 1) {
    assert.deepEqual(await api.read("k", failing), ["v1"]);
    await settle();
    api.clock.now += 1_000;
  }
  assert.equal(calls, 1, "five requests in five seconds start one refresh");
  assert.equal(api.errors.length, 1);
  api.clock.now = 2 * HOUR + 15_000;
  assert.deepEqual(await api.read("k", failing), ["v1"]);
  await settle();
  assert.equal(calls, 2);
  api.clock.now += 15_000;
  assert.deepEqual(await api.read("k", async () => { calls += 1; return ["v2"]; }), ["v1"]);
  await settle();
  assert.equal(calls, 3);
  assert.deepEqual(await api.read("k", never), ["v2"], "a successful refresh clears the wait");
});

test("a retry time of zero retries on the next request, as before", async () => {
  const api = runtime({ retryMs: 0 });
  await api.read("k", async () => ["v1"]);
  api.clock.now = 2 * HOUR;
  let calls = 0;
  for (let request = 0; request < 3; request += 1) {
    await api.read("k", async () => { calls += 1; throw new Error("x"); });
    await settle();
  }
  assert.equal(calls, 3);
});

test("entries past their stale window are removed by a later build, at most once a minute", async () => {
  const api = runtime();
  for (let index = 0; index < 50; index += 1) await api.read("old:" + index, async () => [index]);
  assert.equal(api.cache.size, 50);
  api.clock.now = STALE - 1;
  await api.read("fresh:0", async () => [0]);
  assert.equal(api.cache.size, 51, "nothing is past its stale window yet");
  api.clock.now = STALE + 60_000;
  await api.read("fresh:1", async () => [1]);
  assert.deepEqual([...api.cache.keys()], ["fresh:0", "fresh:1"]);
  assert.deepEqual([...api.keys], ["fresh:0", "fresh:1"]);
});

test("the entry limit removes the oldest settled entries and never a build in flight or the new key", async () => {
  const api = runtime({ maxEntries: 3 });
  let finishSlow;
  const slow = api.read("slow", () => new Promise((resolve) => { finishSlow = resolve; }));
  await settle();
  for (const key of ["a", "b", "c", "d", "e"]) {
    api.clock.now += 1;
    await api.read(key, async () => [key]);
  }
  assert.deepEqual([...api.keys], ["slow", "d", "e"]);
  assert.deepEqual([...api.cache.keys()].sort(), ["d", "e", "slow"]);
  finishSlow(["done"]);
  assert.deepEqual(await slow, ["done"]);
  assert.deepEqual(await api.read("a", async () => ["rebuilt"]), ["rebuilt"], "a removed key is simply built again");
  assert.ok(api.cache.size <= 3);
});

test("a refreshed entry counts as newer, so the limit removes an idle one first", async () => {
  const api = runtime({ maxEntries: 2 });
  await api.read("a", async () => ["a1"]);
  api.clock.now = 1;
  await api.read("b", async () => ["b1"]);
  api.clock.now = 2 * HOUR;
  assert.deepEqual(await api.read("a", async () => ["a2"]), ["a1"]);
  await settle();
  api.clock.now += 1;
  await api.read("c", async () => ["c1"]);
  assert.deepEqual([...api.cache.keys()].sort(), ["a", "c"]);
});

test("entries that other code keeps in the same cache are never removed by the limit", async () => {
  const api = runtime({ maxEntries: 2 });
  api.cache.set("json:work-summary:livenet:compact", { body: "{}", expiresAt: 0, staleUntil: 0 });
  api.cache.set("payload:token:livenet:", { payload: {}, expiresAt: 0, staleUntil: 0 });
  for (let index = 0; index < 10; index += 1) {
    api.clock.now += 61_000;
    await api.read("k:" + index, async () => [index]);
  }
  assert.ok(api.cache.has("json:work-summary:livenet:compact"));
  assert.ok(api.cache.has("payload:token:livenet:"));
  assert.equal(api.keys.size, 2);
  assert.equal(api.cache.size, 4);
});

test("a key removed elsewhere is forgotten, and the three callers keep their stale windows", async () => {
  const api = runtime();
  await api.read("a", async () => ["a"]);
  api.cache.delete("a");
  api.clock.now = 61_000;
  await api.read("b", async () => ["b"]);
  assert.deepEqual([...api.keys], ["b"]);
  const calls = source.match(/return cachedPayload\(\n[\s\S]*?\n {2}\);/gu) ?? [];
  assert.equal(calls.length, 4);
  assert.equal(calls.filter((call) => /ACTIVITY_CACHE_TTL_MS,\n\s+ACTIVITY_CACHE_STALE_MS,/u.test(call)).length, 3);
});

// The Log and activity search path that feeds those lookups, as proof-api.mjs defines it.
function searchRuntime(limit = 8) {
  const lookups = { txids: [], addresses: [] };
  const slice = (from, to) => {
    const a = source.indexOf(from), b = source.indexOf(to, a);
    assert.ok(a > 0 && b > a, from);
    return source.slice(a, b);
  };
  const context = vm.createContext({
    Set, Promise, String, console: { error() {} },
    MAIL_RECOVERY_MAX_LOOKUPS_PER_REQUEST: limit,
    isValidBitcoinAddress: (value) => /^addr\d+$/u.test(value),
    isMailRecoveryHistoryKind: () => true, mailRecoveryKindMatches: () => true,
    dedupeActivityItems: (items) => items, errorSummary: String,
    mailActivityItemsForTxidSearch: async (txid) => { lookups.txids.push(txid); return [{ txid }]; },
    mailActivityItemsForAddressSearch: async (address) => { lookups.addresses.push(address); return [{ address }]; },
  });
  vm.runInContext(
    slice("function recoveryAddressCandidateValuesFromSearchParams(", "\nfunction addressLooksRecoverable(") +
    slice("function recoveryAddressesFromSearchParams(", "\nfunction valueSearchText(") +
    slice("async function recoveredMailActivityItemsForHistorySearch(", "\nasync function recoveredWorkTokenActivityItemsForLogSearch(") +
    "\nthis.search = recoveredMailActivityItemsForHistorySearch;", context);
  // Results come from another realm; compare them as plain data.
  return { lookups, search: async (params) => JSON.parse(JSON.stringify(
    await context.search("livenet", "mail", new URLSearchParams(params)))) };
}
const txid = (index) => index.toString(16).padStart(64, "0");

test("one search request starts at most the limit of transaction and address lookups", async () => {
  const api = searchRuntime(8);
  const params = [];
  for (let index = 1; index <= 200; index += 1) params.push(["txid", txid(index)], ["address", "addr" + index]);
  const items = await api.search(params);
  assert.deepEqual(api.lookups.txids, Array.from({ length: 8 }, (_, index) => txid(index + 1)));
  assert.deepEqual(api.lookups.addresses, Array.from({ length: 8 }, (_, index) => "addr" + (index + 1)));
  assert.equal(items.length, 16);
});

test("an ordinary search for one transaction or one address is unchanged, and repeats count once", async () => {
  const api = searchRuntime(8);
  assert.deepEqual(await api.search([["q", txid(7)]]), [{ txid: txid(7) }]);
  assert.deepEqual(await api.search([["q", "addr5"], ["address", "addr5"], ["owner", "addr5"]]), [{ address: "addr5" }]);
  assert.deepEqual(api.lookups, { txids: [txid(7)], addresses: ["addr5"] });
  assert.deepEqual(await api.search([["q", "plain words"]]), []);
});

// The pending WORK market recovery's address lookups, as proof-api.mjs defines them.
function pendingRuntime(limit = 8) {
  const seen = { lookups: [], matched: null };
  const a = source.indexOf("async function pendingWorkMarketPayloadForAddresses(");
  const b = source.indexOf("\nconst PENDING_WORK_MARKET_SEARCH_RECOVERIES = ", a);
  assert.ok(a > 0 && b > a);
  const context = vm.createContext({
    Set, Promise, Array, console: { error() {} }, errorSummary: String,
    PENDING_WORK_MARKET_MAX_ADDRESS_LOOKUPS: limit,
    fetchAddressMempoolTransactions: async (address, network, options) => {
      assert.equal(network, "livenet");
      assert.equal(options.includeExternal, false);
      seen.lookups.push(address);
      return [{ txid: "tx-" + address }];
    },
    pendingExpandedLiquidityForTransactions: async () => null,
    pendingWorkMarketPayloadFromTransactions: async (_network, txs, addresses) => {
      seen.matched = [...addresses];
      return { transactions: txs.length };
    },
  });
  vm.runInContext(source.slice(a, b) + "\nthis.run = pendingWorkMarketPayloadForAddresses;", context);
  return { seen, run: (addresses) => context.run("livenet", addresses) };
}

test("the pending WORK market recovery looks up at most the limit of addresses per call", async () => {
  const api = pendingRuntime(8);
  const addresses = Array.from({ length: 200 }, (_, index) => "addr" + (index + 1));
  const payload = await api.run(addresses);
  assert.deepEqual(api.seen.lookups, addresses.slice(0, 8));
  assert.equal(payload.transactions, 8);
  assert.deepEqual(api.seen.matched, addresses, "matching still sees every requested address");
});

test("one address is looked up as before, repeats count once, and none means no lookup", async () => {
  const api = pendingRuntime(8);
  assert.equal((await api.run(["addr1"])).transactions, 1);
  assert.equal((await api.run(["addr2", "addr2", "addr3", "addr2"])).transactions, 2);
  assert.deepEqual(api.seen.lookups, ["addr1", "addr2", "addr3"]);
  assert.equal(await api.run([]), null);
  assert.equal(api.seen.lookups.length, 3);
});

// Cancellation of the pending WORK market recovery when its wait gives up.
const piece = (from, to) => {
  const a = source.indexOf(from), b = source.indexOf(to, a);
  assert.ok(a > 0 && b > a, from);
  return source.slice(a, b);
};
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function recoveryRuntime({ waitMs = 30, addressLookupMs = 120, coreReadMs = 5, mempoolTxids = 25 } = {}) {
  const seen = { pages: [], pageAborts: 0, electrum: 0, core: 0, tipReads: 0, built: 0 };
  const context = vm.createContext({
    Set, Promise, Array, String, Number, Math, AbortController, AbortSignal, setTimeout, clearTimeout,
    console: { error() {} }, errorSummary: (error) => String(error?.message ?? error),
    PENDING_WORK_MARKET_MAX_ADDRESS_LOOKUPS: 8, PENDING_WORK_MARKET_READ_RECOVERY_WAIT_MS: waitMs,
    PENDING_ADDRESS_MEMPOOL_RECOVERY_MAX_TXS: 25, TX_FETCH_CONCURRENCY: 4,
    ADDRESS_EXTERNAL_FETCH_TIMEOUT_MS: 5_000, ADDRESS_PAGE_FETCH_TIMEOUT_MS: 5_000,
    isValidBitcoinAddress: (value) => /^addr\d+$/u.test(value),
    recoveryAddressHintsFromSearchParams: () => [],
    firstPartyAddressReadBases: () => ["http://mempool.test"], pendingMempoolBases: () => [],
    fetchJsonViaHttps: async () => assert.fail("no external read expected"),
    fetchJson: (url, init) => new Promise((resolve, reject) => {
      seen.pages.push(url);
      let finished = false;
      const timer = setTimeout(() => { finished = true; resolve([]); }, addressLookupMs);
      // Like fetch, a read that already answered is not affected by a later abort.
      init.signal.addEventListener("abort", () => {
        if (finished) return;
        clearTimeout(timer); seen.pageAborts += 1; reject(init.signal.reason);
      });
    }),
    fetchAddressMempoolTxidsFromElectrum: async () => {
      seen.electrum += 1;
      await pause(addressLookupMs);
      return Array.from({ length: mempoolTxids }, (_, index) => (index + 1).toString(16).padStart(64, "0"));
    },
    fetchTransactionFromBitcoinRpc: async (txid) => {
      seen.core += 1;
      await pause(coreReadMs);
      return { txid, status: { mempool_time: 1 } };
    },
    transactionTxid: (tx) => tx.txid, transactionConfirmed: () => false,
    dedupeTransactions: (txs) => txs, cachePendingTokenTransaction: () => {},
    pendingExpandedLiquidityForTransactions: async () => { seen.tipReads += 1; return null; },
    pendingWorkMarketPayloadFromTransactions: async (_network, txs) => { seen.built += 1; return { listings: txs, invalidEvents: [], source: "pending" }; },
    tokenStateWithPreservedListingRecords: (state) => state, mergeTokenStateItemsByKey: () => [],
    mergedSourceLabel: () => "pending", newerIso: () => "",
  });
  vm.runInContext(
    piece("function recoveryAddressCandidateValuesFromSearchParams(", "\nfunction addressLooksRecoverable(") +
    piece("function recoveryAddressesFromSearchParams(", "\nfunction valueSearchText(") +
    piece("async function fetchAddressTransactionsPageFromBase(", "\nfunction addressTransactionPageBases(") +
    piece("async function fetchAddressMempoolTransactions(", "\nfunction bitcoinNetwork(") +
    piece("async function mapWithConcurrency(", "\nasync function fetchTransaction(") +
    piece("async function fetchPendingTransactionsFromCoreTxids(", "\nasync function fetchAddressUtxosFromElectrum(") +
    piece("function pendingWorkMarketTxidsFromSearch(", "\nfunction pendingWorkMarketAddressMatches(") +
    piece("function pendingWorkMarketReadWithinWait(", "\nfunction tokenPayloadWithPendingWorkMarketOverlay(") +
    piece("function payloadWithFallbackAfterMs(", "\nasync function freshTokenPayloadOrSnapshot(") +
    "\nthis.search = pendingWorkMarketPayloadForSearch;", context);
  return {
    seen,
    search: (params) => context.search("livenet", new URLSearchParams(params), []),
    searchWith: (searchParams, addresses = []) => context.search("livenet", searchParams, addresses),
  };
}

test("when the wait gives up, the recovery's reads stop: pages are aborted and no further Core reads start", async () => {
  const api = recoveryRuntime({ waitMs: 30, addressLookupMs: 120 });
  const addresses = Array.from({ length: 8 }, (_, index) => ["address", "addr" + (index + 1)]);
  assert.equal(await api.search(addresses), null, "the wait gave up");
  assert.equal(api.seen.pages.length, 8);
  await pause(250);
  assert.equal(api.seen.pageAborts, 8, "every mempool page read was aborted");
  assert.equal(api.seen.electrum, 8, "lookups already sent cannot be recalled");
  assert.equal(api.seen.core, 0, "no Core read starts after the wait gave up");
  assert.equal(api.seen.tipReads, 0);
  assert.equal(api.seen.built, 0, "no payload is assembled for an answer nobody waits for");
});

test("a Core read sequence already running stops starting new reads once the wait gives up", async () => {
  const api = recoveryRuntime({ waitMs: 40, addressLookupMs: 5, coreReadMs: 30 });
  assert.equal(await api.search([["address", "addr1"]]), null);
  await pause(250);
  assert.ok(api.seen.core >= 4 && api.seen.core <= 8, `started ${api.seen.core} of 25 Core reads`);
  assert.equal(api.seen.built, 0);
});

test("a recovery that finishes inside the wait is unchanged and nothing is aborted", async () => {
  const api = recoveryRuntime({ waitMs: 500, addressLookupMs: 5, coreReadMs: 1 });
  const payload = await api.search([["address", "addr1"], ["txid", "f".repeat(64)]]);
  assert.equal(payload.source, "pending");
  assert.equal(api.seen.pageAborts, 0);
  assert.equal(api.seen.core, 26, "25 for the address and 1 for the transaction id");
  assert.equal(api.seen.built, 2);
});

test("one search runs the pending WORK market recovery once and every caller gets that result", async () => {
  const api = recoveryRuntime({ waitMs: 500, addressLookupMs: 5, coreReadMs: 1, mempoolTxids: 2 });
  const searchParams = new URLSearchParams([["address", "addr1"], ["txid", "f".repeat(64)]]);
  const first = await api.searchWith(searchParams);
  const second = await api.searchWith(searchParams);
  const third = await api.searchWith(searchParams, ["addr1"]);
  assert.equal(first.source, "pending");
  assert.equal(second, first, "the same result, not a second read");
  assert.equal(third, first, "the same addresses passed explicitly share it too");
  assert.equal(api.seen.electrum, 1);
  assert.equal(api.seen.core, 3, "2 for the address and 1 for the transaction id, once");
  assert.equal(api.seen.built, 2);
});

test("calls of one search that overlap share the recovery in flight, and a wait that gave up is not retried", async () => {
  const api = recoveryRuntime({ waitMs: 30, addressLookupMs: 120 });
  const searchParams = new URLSearchParams([["address", "addr1"]]);
  const [first, second] = await Promise.all([api.searchWith(searchParams), api.searchWith(searchParams)]);
  assert.equal(first, null);
  assert.equal(second, null);
  assert.equal(await api.searchWith(searchParams), null);
  assert.equal(api.seen.electrum, 1);
  assert.equal(api.seen.pages.length, 1);
});

test("another search, or other addresses in the same search, runs its own recovery", async () => {
  const api = recoveryRuntime({ waitMs: 500, addressLookupMs: 5, coreReadMs: 1, mempoolTxids: 1 });
  const entries = [["address", "addr1"]];
  const searchParams = new URLSearchParams(entries);
  await api.searchWith(searchParams);
  await api.searchWith(new URLSearchParams(entries));
  assert.equal(api.seen.electrum, 2, "nothing is kept from one request to the next");
  await api.searchWith(searchParams, ["addr2"]);
  assert.equal(api.seen.electrum, 3);
});

// Confirmed-transaction lookups for the transaction ids a request names.
function confirmedRuntime(limit = 25) {
  const seen = { fetched: [] };
  const context = vm.createContext({
    Set, Promise, Array, Math, console: { error() {} },
    RECOVERY_CONFIRMED_TXID_LOOKUPS_PER_REQUEST: limit, TX_FETCH_CONCURRENCY: 8,
    fetchTransaction: async (txid) => {
      seen.fetched.push(txid);
      if (txid.startsWith("0")) throw new Error("unknown");
      return { txid, status: { confirmed: true } };
    },
    fetchTransactionWithSourceFallback: async () => null,
    transactionConfirmed: (tx) => tx?.status?.confirmed === true,
  });
  vm.runInContext(
    piece("async function mapWithConcurrency(", "\nasync function fetchTransaction(") +
    piece("async function confirmedTransactionsForTxids(", "\nasync function quickConfirmedTransactionsForTxids(") +
    "\nthis.read = confirmedRecoveryTransactionsForRequest;", context);
  return { seen, read: (txids, request = null) => context.read(txids, "livenet", request) };
}
const txidOf = (index, lead = "a") => lead + index.toString(16).padStart(63, "0");

test("a request's confirmed-transaction lookups stop at the limit", async () => {
  const api = confirmedRuntime(25);
  const txids = Array.from({ length: 240 }, (_, index) => txidOf(index));
  const txs = await api.read(txids);
  assert.equal(txs.length, 25);
  assert.deepEqual(JSON.parse(JSON.stringify(api.seen.fetched)).sort(), txids.slice(0, 25).sort());
});

test("one request fetches its transaction ids once, including ids that do not exist", async () => {
  const api = confirmedRuntime(25);
  const request = new URLSearchParams();
  const txids = [txidOf(1), txidOf(2, "0")];
  const first = await api.read(txids, request);
  const [second, third] = await Promise.all([api.read(txids, request), api.read([...txids].reverse(), request)]);
  assert.equal(first.length, 1);
  assert.equal(second, first);
  assert.equal(third, first);
  assert.equal(api.seen.fetched.length, 2, "each id once; the missing one is not tried again");
  await api.read(txids, new URLSearchParams());
  assert.equal(api.seen.fetched.length, 4, "another request fetches again");
  await api.read([txidOf(3)], request);
  assert.equal(api.seen.fetched.length, 5, "other ids in the same request are their own lookup");
});

test("the token-history and live WORK reads take a request's transactions from the shared lookup", () => {
  const history = piece("async function tokenHistoryPayload(", "\nasync function ");
  assert.equal(history.match(/confirmedRecoveryTransactionsForRequest\(/gu)?.length, 5);
  assert.doesNotMatch(history, /confirmedTransactionsForTxids\(/u);
  assert.match(history, /recoveryRequest: searchParams,/u);
  const live = piece("async function liveWorkTokenState(", "\nconst LIVE_WORK_SCANS_IN_FLIGHT = ");
  assert.match(live, /confirmedRecoveryTransactionsForRequest\(\s*recoveryTxids,\s*network,\s*options\.recoveryRequest \?\? null,\s*\)/u);
  const read = piece("async function tokenPayloadForRead(", "\nasync function ");
  assert.equal(read.match(/recoveryRequest: options\.recoveryRequest,/gu)?.length, 2);
});

// Sharing of the live WORK scan between callers and within one request.
function scanRuntime({ scanMs = 20 } = {}) {
  const seen = { scans: [], finished: 0 };
  const context = vm.createContext({
    Set, Map, WeakMap, Promise, Array, Number, Symbol, setTimeout, clearTimeout,
    console: { error() {} }, errorSummary: String, WORK_TOKEN_LIVE_WAIT_MS: 1_500,
    workTokenStateWithMintSupplyCounters: (state) => state,
    tokenPayloadLooksWorse: (next, previous) => next.sales < previous.sales,
    liveWorkTokenState: async (network, state, options) => {
      seen.scans.push({ from: state.name, addresses: options.recoveryAddresses ?? [] });
      await pause(scanMs);
      seen.finished += 1;
      if (options.fail) throw new Error("scan failed");
      return { name: "scan-from-" + state.name, sales: state.sales + 1 };
    },
  });
  vm.runInContext(
    piece("const LIVE_WORK_SCANS_IN_FLIGHT = ", "\nfunction liveWorkReadWaitMs(") +
    piece("function payloadWithFallbackAfterMs(", "\nasync function freshTokenPayloadOrSnapshot(") +
    "\nthis.read = liveWorkTokenStateWithFallbackAfterMs;", context);
  return { seen, read: (state, waitMs, options = {}) => context.read("livenet", state, waitMs, options) };
}

test("callers that overlap with the same inputs share one live WORK scan", async () => {
  const api = scanRuntime({ scanMs: 30 });
  const options = { recoveryAddresses: ["addr1"], recoverClosedSales: true };
  const [first, second] = await Promise.all([
    api.read({ name: "a", sales: 1 }, 500, options),
    api.read({ name: "b", sales: 1 }, 500, { recoverClosedSales: true, recoveryAddresses: ["addr1"] }),
  ]);
  assert.equal(api.seen.scans.length, 1);
  assert.equal(first.name, "scan-from-a");
  assert.equal(second, first);
  await api.read({ name: "c", sales: 1 }, 500, options);
  assert.equal(api.seen.scans.length, 2, "nothing is kept once the scan has ended");
});

test("different inputs get their own scan", async () => {
  const api = scanRuntime({ scanMs: 20 });
  const base = { name: "a", sales: 1 };
  await Promise.all([
    api.read(base, 500, { recoveryAddresses: ["addr1"] }),
    api.read(base, 500, { recoveryAddresses: ["addr2"] }),
    api.read(base, 500, { recoveryAddresses: ["addr1"], recoveryTxids: ["f".repeat(64)] }),
    api.read(base, 500, { recoveryAddresses: ["addr1"], recoverClosedSalesOnly: true }),
    api.read(base, 500, { recoveryAddresses: ["addr1"], recoverClosedSales: false }),
  ]);
  assert.equal(api.seen.scans.length, 5);
});

test("a caller that joins a scan never receives a state worse than its own", async () => {
  const api = scanRuntime({ scanMs: 30 });
  const better = { name: "better", sales: 9 };
  const [, joined] = await Promise.all([
    api.read({ name: "a", sales: 1 }, 500),
    api.read(better, 500),
  ]);
  assert.equal(api.seen.scans.length, 1);
  assert.equal(joined, better);
});

test("each caller keeps its own wait, and the shared scan runs on after a wait gives up", async () => {
  const api = scanRuntime({ scanMs: 80 });
  const impatient = { name: "impatient", sales: 1 };
  const [first, second] = await Promise.all([
    api.read(impatient, 10),
    api.read({ name: "patient", sales: 1 }, 500),
  ]);
  assert.equal(first, impatient, "its wait gave up, so it keeps its own state");
  assert.equal(second.name, "scan-from-impatient");
  assert.equal(api.seen.scans.length, 1);
  assert.equal(api.seen.finished, 1);
});

test("the reads of one request use one scan, even after it has ended", async () => {
  const api = scanRuntime({ scanMs: 10 });
  const recoveryRequest = new URLSearchParams();
  const options = { recoveryAddresses: ["addr1"], recoverClosedSalesOnly: true, recoveryRequest };
  const first = await api.read({ name: "sales", sales: 1 }, 500, options);
  const second = await api.read({ name: "closed", sales: 1 }, 500, { ...options });
  const third = await api.read({ name: "invalid", sales: 1 }, 500, { ...options });
  assert.equal(api.seen.scans.length, 1);
  assert.equal(second, first);
  assert.equal(third, first);
  await api.read({ name: "other", sales: 1 }, 500, { ...options, recoveryRequest: new URLSearchParams() });
  assert.equal(api.seen.scans.length, 2, "another request scans again");
});

test("once a request's wait on the scan gave up, its later reads do not wait again", async () => {
  const api = scanRuntime({ scanMs: 120 });
  const recoveryRequest = new URLSearchParams();
  const options = { recoveryAddresses: ["addr1"], recoveryRequest };
  const sales = { name: "sales", sales: 1 };
  const closed = { name: "closed", sales: 1 };
  assert.equal(await api.read(sales, 20, options), sales);
  const before = Date.now();
  assert.equal(await api.read(closed, 500, options), closed);
  assert.ok(Date.now() - before < 15, "answered at once");
  await pause(140);
  const late = await api.read({ name: "invalid", sales: 1 }, 500, options);
  assert.equal(late.name, "scan-from-sales", "the finished scan is used once it has ended");
  assert.equal(api.seen.scans.length, 1);
});

test("a scan that fails gives every caller its own state, and the next caller scans again", async () => {
  const api = scanRuntime({ scanMs: 10 });
  const a = { name: "a", sales: 1 };
  const b = { name: "b", sales: 1 };
  const [first, second] = await Promise.all([api.read(a, 500, { fail: true }), api.read(b, 500, { fail: true })]);
  assert.equal(first, a);
  assert.equal(second, b);
  await api.read(a, 500, {});
  assert.equal(api.seen.scans.length, 2);
});
