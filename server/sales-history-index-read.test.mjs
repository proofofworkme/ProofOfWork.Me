import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import vm from "node:vm";
import { tokenSalesWithCurrentWorkAmounts } from "./db/proof-index-reader.mjs";
import { WORK_TOKEN_ID } from "./work-units.mjs";

const reader = await readFile(new URL("./db/proof-index-reader.mjs", import.meta.url), "utf8");
const WORK = "d".repeat(64);
const TXID = "3".repeat(64);
const HASH = "ab".repeat(32);
const POWB = "a".repeat(64);

function definition(name) {
  const start = reader.search(new RegExp(`^(?:export )?(?:async )?function ${name}\\(`, "mu"));
  assert.ok(start >= 0, name);
  return reader.slice(start, reader.indexOf("\n}\n", start) + 2).replace(/^export /u, "");
}

// The real reader, with its kind names, eligibility and paging, over a stub of
// the event-table query. The embedded history snapshot is retired in production.
async function readIndex(kind, query = "") {
  const calls = [];
  const names = ["tokenHistorySafeKind", "tokenScopeKey", "tokenHistoryFilterNeedles", "tokenHistoryMarketEventKinds",
    "proofIndexTokenHistoryReadEligibility", "proofIndexTokenHistoryPayload"];
  const read = vm.runInNewContext(`${names.map((name) => definition(name)).join("\n")}
    proofIndexTokenHistoryPayload`, {
    URLSearchParams, proofIndexPool: () => ({}), assertCurrentAmoV5CanonicalPositionUniqueness: async () => {},
    normalizedTxid: (value) => (/^[0-9a-f]{64}$/u.test(value) ? value : ""),
    historyPaginationFromSearch: (params) => ({ limit: 10, offset: 0, page: 0, query: params.get("q") ?? "",
      snapshotId: params.get("cursor") ?? "" }),
    latestProofIndexScanMetadata: async () => ({ generated_at: "2026-12-30T18:45:00Z", indexed_through_block: 982337,
      payload: { indexedThroughBlockHash: HASH } }),
    proofIndexTokenMarketHistoryOverlayPayload: async (_network, scope, safeKind, _params, options) => {
      calls.push({ scope, kind: safeKind, height: options.snapshot.indexed_through_block, empty: options.authoritativeEmpty === true });
      return { kind: safeKind, items: [{ txid: TXID }], totalCount: 1 };
    },
    currentRelationalHistoryPageWithScanCoverage: (page) => page, tokenSalesWithCurrentWorkAmounts,
    ledgerSnapshotWithPayload: async () => { calls.push("embedded snapshot"); return null; },
  });
  return { page: await read("livenet", WORK, kind, new URLSearchParams(query)), calls };
}

test("the index answers an open sales page, as it does the other market pages", async () => {
  for (const kind of ["sales", "closed-listings", "market-log", "market-sales", "market-listings", "market-seals"]) {
    const { page, calls } = await readIndex(kind);
    assert.equal(page?.items.length, 1, kind);
    assert.equal(calls.length, 1, kind);
    assert.equal(calls[0].height, 982337, kind);
    assert.equal(calls[0].empty, true, kind);
  }
  // Only the sales page takes the amount step.
  assert.match(definition("proofIndexTokenHistoryPayload"),
    /eligibility\.kind === "sales"\s*\? \{ \.\.\.page, items: tokenSalesWithCurrentWorkAmounts\(page\.items\) \}/u);
});

test("sales reads by transaction or stored cursor keep their paths", async () => {
  const exact = await readIndex("sales", `q=${TXID}`);
  assert.equal(exact.calls.length, 1);
  assert.equal(exact.calls[0].empty, false);
  const pinned = await readIndex("sales", "cursor=snapshot-1");
  assert.equal(pinned.page, null);
  assert.deepEqual(pinned.calls, ["embedded snapshot"]);
});

test("sale amounts keep the current WORK form, whatever form they were stored in", () => {
  const powb = { tokenId: POWB, txid: TXID, amount: "5", creditAmountMoved: "5" };
  const [old, small, other] = tokenSalesWithCurrentWorkAmounts([
    { tokenId: WORK_TOKEN_ID, amount: "400", amountAtoms: "40000000000", amountStorageModel: "work-atoms-v1", decimals: 8,
      unitScale: "100000000", creditAmountMoved: 400, priceSats: 546 },
    { tokenId: WORK_TOKEN_ID, amount: "0.0000000749030366", amountSubatoms: "749030366", amountStorageModel: "work-subatoms-v2",
      decimals: 16, precisionModel: "canonical-work-subatoms-v2", unitScale: "10000000000000000", creditAmountMoved: 0 },
    powb,
  ]);
  assert.equal(old.amountSubatoms, "4000000000000000000");
  assert.equal(old.amountStorageModel, "work-subatoms-v2");
  assert.equal(old.amountAtoms, undefined);
  assert.equal(old.creditAmountMoved, "400");
  assert.equal(old.priceSats, 546);
  assert.deepEqual(old.sourceAmountEvidence, { amount: "400", amountStorageModel: "work-atoms-v1", decimals: 8,
    amountAtoms: "40000000000", unitScale: "100000000" });
  // A small sale used to round down to nothing.
  assert.equal(small.creditAmountMoved, "0.0000000749030366");
  assert.equal(small.creditAmountMovedSubatoms, "749030366");
  assert.deepEqual(other, powb);
});
