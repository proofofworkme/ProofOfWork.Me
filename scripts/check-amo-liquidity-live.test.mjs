import assert from "node:assert/strict";
import test from "node:test";
import { normalizeExpandedLiquidityV2Pins } from "../server/work-amo-expanded-liquidity-v2.mjs";
import { normalizeExpandedLiquidityPins } from "../server/work-amo-expanded-liquidity.mjs";
import { WORK_TOKEN_ID as WORK } from "../server/work-units.mjs";
import { createAmoBrowseFixture } from "../tests/fixtures/amoBrowseFixture.mjs";
import { newestTabOpens, surfaceReadAllowed, verifyAmoLiquidity } from "./check-amo-liquidity-live.mjs";

const hash = digit => String(digit).repeat(64);
const HEIGHT = 985_000, TIP = hash("b");
const checkpoint = { indexedThroughBlock: HEIGHT, indexedThroughBlockHash: TIP, snapshotId: "live-check-fixture" };
const place = { blockHash: hash("7"), blockTransactionIndex: 2, protocolVout: 1, recordOrdinal: 0,
  registryPaymentVout: 0, firstEligibleTransactionIndex: 0 };
const LARGE = normalizeExpandedLiquidityPins({ ...place, txid: hash("a"), blockHeight: 978_854, firstEligibleBlockOffset: 36 });
const LARGEST = normalizeExpandedLiquidityV2Pins({ ...place, txid: hash("c"), blockHeight: 984_000, firstEligibleBlockOffset: 144 });
const FEES = [
  { address: "15uuUe7ZUgHKxEKp2KSXTkSGJr6yoGNvhs", sats: 54_600, vout: 3 },
  { address: "1GrrXUmBftWhGCF7XfVUQENY8Js6vUiueR", sats: 5_460, vout: 4 },
];

function listing(face, digit, fields = {}) {
  const terms = { version: "pwt-sale-v8", unitFaceProofs: face };
  return { listingId: hash(digit), tokenId: WORK, network: "livenet", confirmed: true, priceSats: face, amount: "10",
    createdAt: "2026-12-20T11:00:00Z", saleAuthorization: terms, frozenTerms: terms, ...fields };
}
const largest = (digit, fields = {}) => listing(2_500_000, digit, { liquidityFees: FEES,
  marketplaceMutationFeeSats: 60_606, expandedLiquidityV2Declaration: LARGEST, ...fields });

// One node as the check reads it. Without `installed` it answers like the code
// from before the newest face: no status for it, two counts, and its book refused.
function node({ installed = true, open = false } = {}) {
  const status = (declaration, writes, model) => ({ declaration, tipHeight: HEIGHT, tipHash: TIP, listingWritesEnabled: writes,
    schemaReady: writes, replayReady: writes, reasonCode: writes ? "" : `${model}-declaration-unavailable` });
  const v8 = { protocolReady: true, writeAdmission: true, listingWritesEnabled: true, settlementWritesEnabled: true,
    tipHeight: HEIGHT, tipHash: TIP, pendingWitnessReady: true, workerReadiness: { ready: true },
    activation: { tipVerified: true, declaration: { txid: "f90e1faf572ef8253ca5959731b9d9e99c74bced4397380059878936712bee7a" } },
    expandedLiquidity: status(LARGE, true, "work-amo-expanded-liquidity"),
    ...(installed ? { expandedLiquidityV2: status(open ? LARGEST : null, open, "work-amo-expanded-liquidity-v2") } : {}),
    estimates: { 25000: { unitFaceProofs: 25_000 }, 250000: { unitFaceProofs: 250_000 },
      ...(open ? { 2500000: { unitFaceProofs: 2_500_000 } } : {}) } };
  const listings = [listing(25_000, 1), listing(250_000, 2), ...(open ? [largest(3)] : [])];
  const browse = createAmoBrowseFixture(() => ({ ...checkpoint, token: { tokens: [{ tokenId: WORK, ticker: "WORK" }], listings } }));
  const state = { workV8: v8, v8, listings, paths: [], page: () => {},
    log: { [hash(2)]: { unitFaceProofs: 250_000, amountSats: 6_006, marketplaceMutationFeeSats: 6_006, liquidityFeeSats: 5_460, liquidityFeeVout: 3 },
      [hash(3)]: { unitFaceProofs: 2_500_000, amountSats: 60_606, marketplaceMutationFeeSats: 60_606, liquidityFees: FEES } },
    search: { [hash(2)]: "6006", [hash(3)]: "60606" },
    transactions: { [LARGE.txid]: LARGE, [LARGEST.txid]: LARGEST },
    counts: counts => { if (!installed) delete counts[2500000]; } };
  state.read = async (_host, path) => {
    state.paths.push(path);
    const url = new URL(path, "https://fixture.invalid"), route = url.pathname.replace("/api/v1/", ""), txid = url.searchParams.get("q");
    if (path === "/health") return { ready: true, tipHeight: HEIGHT, checks: { node: { bestBlockHash: TIP },
      index: { summarySnapshot: { ok: true, blockHash: TIP, snapshotId: checkpoint.snapshotId, coverageByKey: Array(8).fill(HEIGHT) } } } };
    if (/^tx\/[0-9a-f]{64}\/status$/u.test(route)) {
      const { txid: id, blockHeight, blockHash } = state.transactions[route.split("/")[1]];
      return { contract: "proof-of-work-tx-status-v2", network: "livenet", txid: id, canonical: true, confirmed: true, blockHeight, blockHash };
    }
    if (route === "log-history") return { ...checkpoint, items: [state.log[txid]].flat().map(row => ({ txid, kind: "token-listing", confirmed: true, blockHash: TIP, ...row })) };
    if (route === "search") return { coverage: { ready: true, checkpointHeight: HEIGHT, checkpointHash: TIP },
      results: [{ txid, kind: "token-listing", source: { type: "event" }, canonical: true, valid: true, amountSats: state.search[txid], blockHash: TIP }] };
    if (route === "marketplace-browse") {
      if (!installed) assert.notEqual(url.searchParams.get("unitFaceProofs"), "2500000", "returned 400");
      const page = structuredClone(await browse(url));
      state.counts(page.book.workFaceCounts, page.book.assetCounts[WORK]);
      // `change` sees the answers for one book: its pages, or the exact lookups in it.
      state.page((face, change) => { if (page.query.unitFaceProofs === face) change(page, Boolean(txid)); });
      return page;
    }
    assert.match(route, /^(marketplace|work|growth|log)-summary$/u);
    return { ...checkpoint, workAmoV8: route === "work-summary" ? state.workV8 : v8 };
  };
  return state;
}
// The same declaration everywhere it shows, so only its own fault can be found.
function declare(state, declaration) {
  state.v8.expandedLiquidityV2.declaration = state.listings[2].expandedLiquidityV2Declaration = declaration;
  state.transactions[declaration.txid] = declaration;
}
const check = (state, ...txids) => verifyAmoLiquidity(state.read, ...txids);
const TODAY = [LARGE.txid], OPEN = [LARGE.txid, LARGEST.txid];

test("a node from before the newest face passes and says that face is not installed", async () => {
  const state = node({ installed: false }), result = await check(state, ...TODAY);
  assert.deepEqual(result.tiers[2500000], { list: "not-installed" });
  assert.deepEqual(result.tiers[250000], { list: "ready", declaration: LARGE, reasonCode: "" });
  assert.deepEqual(Object.keys(result.books), ["25000", "250000"]);
  assert.equal(result.expandedList, "ready");
  assert.equal(result.declaration.txid, LARGE.txid);
  await assert.rejects(check(state, ...OPEN), /does not report 2,500,000-proof Lists/u);
  await assert.rejects(check(state), /Unexpected 250,000-proof List admission/u);
  delete state.v8.expandedLiquidity;
  await assert.rejects(check(state), /does not report 250,000-proof Lists/u);
});

test("an installed node passes while the newest List is closed, before and after its declaration", async () => {
  const state = node(), result = await check(state, ...TODAY);
  assert.deepEqual(result.tiers[2500000], { list: "closed", declaration: null, reasonCode: "work-amo-expanded-liquidity-v2-declaration-unavailable" });
  assert.deepEqual(result.books[2500000], { counts: { all: 0, sealed: 0, unsealed: 0 }, listingTxid: null, rowsChecked: 0 });
  await assert.rejects(check(state, ...OPEN), /Unexpected 2,500,000-proof List admission/u);
  const status = state.v8.expandedLiquidityV2;
  Object.assign(status, { declaration: normalizeExpandedLiquidityV2Pins({ ...place, txid: LARGEST.txid, blockHeight: HEIGHT - 10, firstEligibleBlockOffset: 144 }),
    reasonCode: "work-amo-expanded-liquidity-v2-before-boundary" });
  assert.equal((await check(state, ...TODAY)).tiers[2500000].declaration.txid, LARGEST.txid);
  // From the first eligible block on, a closed List may only wait for its switch.
  Object.assign(status, { declaration: LARGEST, schemaReady: true, reasonCode: "work-amo-expanded-liquidity-v2-replay-unavailable" });
  await assert.rejects(check(state, ...TODAY), /started, but their index is not ready: work-amo-expanded-liquidity-v2-replay-unavailable/u);
  Object.assign(status, { replayReady: true, schemaReady: false, reasonCode: "work-amo-expanded-liquidity-v2-schema-unavailable" });
  await assert.rejects(check(state, ...TODAY), /started, but their index is not ready: work-amo-expanded-liquidity-v2-schema-unavailable/u);
  Object.assign(status, { schemaReady: true, reasonCode: "work-amo-expanded-liquidity-v2-writes-paused" });
  assert.equal((await check(state, ...TODAY)).tiers[2500000].list, "closed");
  // Any wallet can list by then. Our own switch being off says nothing against that listing.
  state.listings.push(largest(3));
  const listed = await check(state, ...TODAY);
  assert.equal(listed.tiers[2500000].list, "closed");
  assert.deepEqual(listed.books[2500000], { counts: { all: 1, sealed: 0, unsealed: 1 }, listingTxid: hash(3), rowsChecked: 1 });
  state.listings.push(largest(4, { liquidityFees: [FEES[0]] }));
  await assert.rejects(check(state, ...TODAY), /lacks its exact liquidity fees/u);
});

test("an open node passes with exact fees, evidence, Log, Search and book counts for both larger faces", async () => {
  const state = node({ open: true }), result = await check(state, ...OPEN);
  assert.deepEqual(result.tiers[2500000], { list: "ready", declaration: LARGEST, reasonCode: "" });
  assert.deepEqual([25000, 250000, 2500000].map(face => result.books[face].listingTxid), [hash(1), hash(2), hash(3)]);
  assert.equal(result.books[2500000].rowsChecked, 1);
  assert.equal(result.listingsInNoBook, 0);
  for (const txid of [hash(2), hash(3)]) {
    assert.ok(state.paths.some(path => path.startsWith("/api/v1/log-history?") && path.includes(txid)));
    assert.ok(state.paths.some(path => path.startsWith("/api/v1/search?") && path.includes(txid)));
  }
  for (const { txid } of [LARGE, LARGEST]) assert.ok(state.paths.includes(`/api/v1/tx/${txid}/status?network=livenet`));
  await assert.rejects(check(state, ...TODAY), /Unexpected 2,500,000-proof List admission/u);
  await assert.rejects(check(state, LARGE.txid, hash("8")), /Expected values/u);
  await assert.rejects(check(state, LARGE.txid, "7437212c"), /actual confirmed additive declaration txid/u);
});

test("a wrong admission, declaration, estimate or book fails", async () => {
  const cases = [
    ["250,000 evidence opens the new face", s => { s.v8.expandedLiquidityV2 = s.v8.expandedLiquidity; }, /Expected values/u],
    ["schema not ready", s => { s.v8.expandedLiquidityV2.schemaReady = false; }, /their index is not ready/u],
    ["replay not ready", s => { s.v8.expandedLiquidityV2.replayReady = false; }, /their index is not ready/u],
    ["no declaration", s => { s.v8.expandedLiquidityV2.declaration = null; }, /open before their first eligible block/u],
    ["worker not ready", s => { s.v8.workerReadiness.ready = false; }],
    ["another tip", s => { s.v8.expandedLiquidityV2.tipHash = hash("0"); }],
    ["changed terms", s => declare(s, { ...LARGEST, recordSha256: hash("0") })],
    ["open before its first block", s => declare(s, normalizeExpandedLiquidityV2Pins({
      ...place, txid: LARGEST.txid, blockHeight: HEIGHT - 143, firstEligibleBlockOffset: 144 })), /open before their first eligible block/u],
    ["no estimate", s => { delete s.v8.estimates[2500000]; }, /exactly the open faces/u],
    ["another face's estimate", s => { s.v8.estimates[2500000] = { unitFaceProofs: 250_000 }; }, /exactly the open faces/u],
    ["an estimate for a face without a rule", s => { s.v8.estimates[5000000] = { unitFaceProofs: 5_000_000 }; }, /exactly the open faces/u],
    ["one summary from older code", s => { s.workV8 = structuredClone(s.v8); delete s.workV8.expandedLiquidityV2; }, /does not report/u],
    ["browse data from older code", s => { s.counts = counts => { delete counts[2500000]; }; }, /serve different books/u],
    ["books above the credit's total", s => { s.counts = (_counts, asset) => { asset.all = 2; asset.unsealed = 2; }; }],
    ["another declaration block", s => { s.transactions[LARGEST.txid] = { ...LARGEST, blockHeight: 984_001 }; }],
    ["a row of another face", s => { s.page = at => at(2500000, page => {
      for (const item of page.book.items) item.saleAuthorization = item.frozenTerms = { version: "pwt-sale-v8", unitFaceProofs: 250_000 };
    }); }],
    ["an overview that misses a book's listing", s => { s.counts = counts => { counts[2500000] = { all: 0, sealed: 0, unsealed: 0 }; }; }],
    ["a listing neither sealed nor unsealed", s => { s.page = at => at(2500000, page => {
      page.book.counts = page.book.workFaceCounts[2500000] = { all: 1, sealed: 0, unsealed: 0 };
    }); }],
    ["a book longer than its count", s => { s.page = at => at(25000, (page, exact) => { if (!exact) page.book.totalCount = 2; }); }],
    ["an exact lookup that answers with another listing", s => { s.page = at => at(2500000, (page, exact) => {
      if (exact) for (const item of page.book.items) item.listingId = hash(9);
    }); }],
    ["an exact lookup that counts two", s => { s.page = at => at(2500000, (page, exact) => { if (exact) page.book.totalCount *= 2; }); }],
    ["a listing that also stands in another book", s => { s.page = at => at(250000, (page, exact) => {
      if (exact && page.book.query === hash(3)) Object.assign(page.book, { totalCount: 1, items: [listing(250_000, 3)] });
    }); }],
  ];
  for (const [name, change, message = { name: "AssertionError" }] of cases) {
    const state = node({ open: true });
    change(state);
    await assert.rejects(check(state, ...OPEN), message, name);
  }
  const closed = [
    ["an estimate while closed", s => { s.v8.estimates[2500000] = { unitFaceProofs: 2_500_000 }; }, /exactly the open faces/u],
    ["the 250,000 reason", s => { s.v8.expandedLiquidityV2.reasonCode = "work-amo-expanded-liquidity-declaration-unavailable"; }],
    ["no answer in time", s => { s.v8.expandedLiquidityV2.reasonCode = "work-amo-expanded-liquidity-v2-readiness-unavailable"; }, /gave no state for 2,500,000-proof Lists: work-amo-expanded-liquidity-v2-readiness-unavailable/u],
    ["no status, three books", s => { delete s.v8.expandedLiquidityV2; }, /serve different books/u],
    ["no status in one summary", s => { s.workV8 = structuredClone(s.v8); delete s.workV8.expandedLiquidityV2; }, /summaries disagree/u],
    ["a listing without a declaration", s => { s.listings.push(largest(3)); }, /holds listings without a verified declaration that has started: work-amo-expanded-liquidity-v2-declaration-unavailable/u],
    ["a listing before the first eligible block", s => {
      const declaration = normalizeExpandedLiquidityV2Pins({ ...place, txid: LARGEST.txid, blockHeight: HEIGHT - 143, firstEligibleBlockOffset: 144 });
      Object.assign(s.v8.expandedLiquidityV2, { declaration, reasonCode: "work-amo-expanded-liquidity-v2-before-boundary" });
      s.listings.push(largest(3, { expandedLiquidityV2Declaration: declaration }));
    }, /holds listings without a verified declaration that has started: work-amo-expanded-liquidity-v2-before-boundary/u],
  ];
  for (const [name, change, message = { name: "AssertionError" }] of closed) {
    const state = node();
    change(state);
    await assert.rejects(check(state, ...TODAY), message, name);
  }
});

test("a 2,500,000 listing with a wrong fee or declaration fails, wherever it stands in the book", async () => {
  const [first, second] = FEES;
  for (const [name, fields] of [
    ["no fees", { liquidityFees: undefined }], ["no first fee", { liquidityFees: [second] }], ["no second fee", { liquidityFees: [first] }],
    ["another order", { liquidityFees: [second, first] }], ["one output for both", { liquidityFees: [first, { ...second, vout: 3 }] }],
    ["a wrong amount", { liquidityFees: [{ ...first, sats: 54_599 }, second] }], ["a wrong address", { liquidityFees: [{ ...first, address: second.address }, second] }],
    ["the ticket as a fee", { liquidityFees: [{ ...first, vout: 2 }, second] }], ["an extra field", { liquidityFees: [{ ...first, paid: false }, second] }],
    ["the 250,000 field", { liquidityFeeSats: 5_460 }], ["the 250,000 output", { liquidityFeeVout: 4 }],
    ["the 250,000 total", { marketplaceMutationFeeSats: 6_006 }], ["the ticket counted", { marketplaceMutationFeeSats: 61_152 }],
    ["no declaration", { expandedLiquidityV2Declaration: undefined }], ["the 250,000 declaration", { expandedLiquidityV2Declaration: LARGE }],
    ["only the 250,000 field", { expandedLiquidityV2Declaration: undefined, expandedLiquidityDeclaration: LARGEST }],
  ]) {
    const state = node({ open: true });
    state.listings.push(largest(4, { createdAt: "2026-12-19T11:00:00Z", ...fields }));
    await assert.rejects(check(state, ...OPEN), { name: "AssertionError" }, name);
  }
  const state = node({ open: true });
  state.listings.push(largest(4, { createdAt: "2026-12-19T11:00:00Z" }));
  assert.equal((await check(state, ...OPEN)).books[2500000].rowsChecked, 2);
  declare(state, normalizeExpandedLiquidityV2Pins({ ...place, txid: LARGEST.txid, blockHeight: HEIGHT - 144, firstEligibleBlockOffset: 144 }));
  await assert.rejects(check(state, ...OPEN), /listing lacks its declaration/u);
  state.listings.pop();
  assert.equal((await check(state, ...OPEN)).tiers[2500000].declaration.blockHeight, HEIGHT - 144);
});

test("the whole 2,500,000 book is read, also behind its first 100 listings", async () => {
  const state = node({ open: true }), { read } = state, pages = [];
  for (let n = 1; n <= 200; n++) {
    const listingId = n.toString(16).padStart(64, "0");
    state.listings.push(largest(4, { listingId }));
    state.log[listingId] = state.log[hash(3)];
    state.search[listingId] = "60606";
  }
  state.read = async (host, path) => {
    const answer = await read(host, path);
    if (path.includes("limit=100")) pages.push(answer.book.items.map(({ listingId }) => listingId));
    return answer;
  };
  assert.equal((await check(state, ...OPEN)).books[2500000].rowsChecked, 201);
  assert.deepEqual(pages.map(({ length }) => length), [100, 100, 1]);
  assert.equal(new Set(pages.flat()).size, 201);
  const last = state.listings.find(({ listingId }) => listingId === pages[2][0]);
  delete last.liquidityFees;
  await assert.rejects(check(state, ...OPEN), /lacks its exact liquidity fees/u);
  last.liquidityFees = FEES;
  for (const [change, message] of [
    [book => { book.totalCount = 300; }, /count of the 2,500,000-proof book changed between two of its pages/u],
    [book => { book.items.pop(); }, /page of the 2,500,000-proof book has 99 of 100 listings/u],
    [book => { book.start = 0; }, /page of the 2,500,000-proof book starts at 0 instead of 100/u],
  ]) {
    state.page = at => at(2500000, page => { if (page.book.start === 100) change(page.book); });
    await assert.rejects(check(state, ...OPEN), message);
  }
  // A continuation that repeats a page must not pass for the rest of the book.
  const [repeated] = pages[1];
  state.page = at => at(2500000, page => { if (page.book.start === 200) page.book.items[0].listingId = repeated; });
  await assert.rejects(check(state, ...OPEN), /stands in its book twice/u);
});

test("Log and Search must show each larger opening with its own fees", async () => {
  for (const [name, change] of [
    ["ticket counted as a fee", s => { s.log[hash(3)].amountSats = 61_152; }], ["registry fee alone", s => { s.log[hash(3)].amountSats = 546; }],
    ["250,000 opening", s => { Object.assign(s.log[hash(3)], { amountSats: 6_006, marketplaceMutationFeeSats: 6_006 }); }],
    ["no fees", s => { delete s.log[hash(3)].liquidityFees; }], ["a second fee field", s => { s.log[hash(3)].liquidityFeeSats = 5_460; }],
    ["another face", s => { s.log[hash(3)].unitFaceProofs = 250_000; }], ["no face", s => { delete s.log[hash(3)].unitFaceProofs; }],
    ["listed twice", s => { s.log[hash(3)] = [s.log[hash(3)], s.log[hash(3)]]; }], ["Search amount", s => { s.search[hash(3)] = "6006"; }],
    ["250,000 row with the new field", s => { s.log[hash(2)].liquidityFees = FEES; }], ["250,000 row without its fee", s => { delete s.log[hash(2)].liquidityFeeSats; }],
    ["250,000 amount", s => { s.log[hash(2)].amountSats = 60_606; }], ["250,000 Search amount", s => { s.search[hash(2)] = "60606"; }],
  ]) {
    const state = node({ open: true });
    change(state);
    await assert.rejects(check(state, ...OPEN), { name: "AssertionError" }, name);
  }
});

test("one wrong field in any answer fails", async () => {
  const zero = hash("0"), tip = { indexedThroughBlock: HEIGHT - 1, indexedThroughBlockHash: zero, snapshotId: "another" };
  const admission = { "workAmoV8.activation.declaration.txid": zero, "workAmoV8.activation.tipVerified": false,
    "workAmoV8.tipHeight": HEIGHT - 1, "workAmoV8.tipHash": zero, "workAmoV8.pendingWitnessReady": false,
    ...Object.fromEntries(["protocolReady", "writeAdmission", "listingWritesEnabled", "settlementWritesEnabled"]
      .map(key => [`workAmoV8.${key}`, false])),
    ...Object.fromEntries(["expandedLiquidity", "expandedLiquidityV2"].map(key => [`workAmoV8.${key}.tipHeight`, HEIGHT - 1])) };
  const answers = {
    "marketplace-summary": { ...tip, ...admission }, "work-summary": { ...tip, ...admission }, "growth-summary": tip, "log-summary": tip,
    "marketplace-browse": { contract: "x", state: "warming", displayOnly: false, "provenance.authoritative": true,
      "provenance.completeAtObservation": false, "checkpoint.height": HEIGHT - 1, "checkpoint.blockHash": zero, version: "x",
      "query.unitFaceProofs": 1, "book.unitFaceProofs": 1, "book.asset": zero, "book.start": 1, "book.totalCount": 2, "book.items": [],
      "book.counts.sealed": 1, "book.query": "x", "book.items.0.confirmed": false, "book.items.0.tokenId": zero, "book.items.0.listingId": "x" },
    "log-history": { ...tip, "items.0.confirmed": false, "items.0.blockHash": "x" },
    "/search?": { "coverage.ready": false, "coverage.checkpointHeight": HEIGHT - 1, "coverage.checkpointHash": zero, results: [],
      "results.0.canonical": false, "results.0.valid": false, "results.0.blockHash": zero },
    "/status?": { contract: "x", network: "testnet", txid: zero, canonical: false, confirmed: false, blockHeight: HEIGHT, blockHash: zero },
  };
  const run = async (change) => {
    const state = node({ open: true }), { read } = state, asked = {};
    state.read = async (host, path) => {
      const answer = structuredClone(await read(host, path)), route = path.split(/(?<=[?])/u)[0];
      asked[route] = (asked[route] ?? 0) + 1;
      return change(path, answer, asked[route]) ?? answer;
    };
    return check(state, ...OPEN);
  };
  for (const [route, fields] of Object.entries(answers)) for (const [field, value] of Object.entries(fields)) {
    let changes = 0;
    await assert.rejects(run((path, answer) => {
      if (!path.includes(route)) return;
      const keys = field.split("."), last = keys.pop(), at = keys.reduce((part, key) => part?.[key], answer);
      if (at && last in at) { at[last] = value; changes++; }
    }), { name: "AssertionError" }, `${route} ${field}`);
    assert.ok(changes, `${route} has no ${field}`);
  }
  await assert.rejects(run((path, answer, time) => { if (path.includes("marketplace-browse") && time > 1) answer.version = zero; }), { name: "AssertionError" });
  await assert.rejects(run((path, answer, time) => { if (path === "/health" && time > 1) answer.checks.index.summarySnapshot.snapshotId = "another"; }),
    /checkpoint changed during verification/u);
});

test("the release browser permits display reads and limits refreshes to dashboard data", () => {
  const allowed = (path, method = "GET") => surfaceReadAllowed(method, new URL(path, "https://example.invalid/api/v1/"));
  for (const path of ["/", "/assets/app.js", "/?folder=marketplace", "marketplace-browse?includeSummary=1",
    "marketplace-browse?includeSummary=0&limit=25", "search?limit=50", "growth-summary?fresh=1",
    "work-floor?fresh=1", "prices/btc-usd?fresh=1", "powcat-activity?fresh=1", "log-summary?fresh=1"]) {
    assert.ok(allowed(path), path);
  }
  assert.ok(allowed("/source-provenance.json", "HEAD"));
  for (const method of ["POST", "PUT", "PATCH", "DELETE"]) assert.equal(allowed("/", method), false);
  for (const route of ["marketplace-summary", "work-summary"]) {
    assert.ok(allowed(route + "?compact=1"));
    assert.ok(allowed(route + "?fresh=1&compact=1"));
    for (const query of ["", "?compact=0", "?compact=1&compact=0", "?compact=1&fresh=1&fresh=1"]) {
      assert.equal(allowed(route + query), false, route + query);
    }
  }
  for (const query of ["fresh=1", "refresh=1", "nocache=yes", "fr%65sh=1", "fresh=0&fresh=1"]) {
    assert.equal(allowed("other?" + query), false, query);
    assert.equal(allowed("marketplace-browse?" + query, "HEAD"), false, query);
  }
});

test("the newest tab must open exactly when the API serves its book", () => {
  for (const pageIsThisCommit of [true, false]) {
    assert.equal(newestTabOpens("not-installed", "missing", pageIsThisCommit), false);
    assert.equal(newestTabOpens("not-installed", "disabled", pageIsThisCommit), false);
    assert.throws(() => newestTabOpens("not-installed", "enabled", pageIsThisCommit), /a book the API does not serve/u);
    for (const list of ["closed", "ready"]) {
      assert.equal(newestTabOpens(list, "enabled", pageIsThisCommit), true);
      assert.throws(() => newestTabOpens(list, "disabled", pageIsThisCommit), /does not offer a book the API serves/u);
    }
    assert.throws(() => newestTabOpens("ready", "missing", pageIsThisCommit), /does not offer a book the API serves/u);
  }
  assert.equal(newestTabOpens("closed", "missing", false), false);
  assert.throws(() => newestTabOpens("closed", "missing", true), /does not offer a book the API serves/u);
});
