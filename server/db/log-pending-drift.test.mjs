import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import { verifyLogPendingDrift } from "../../scripts/check-log-pending-drift-live.mjs";

const api = readFileSync(new URL("../proof-api.mjs", import.meta.url), "utf8");
const reader = readFileSync(new URL("./proof-index-reader.mjs", import.meta.url), "utf8");
function between(source, from, to) {
  const start = source.indexOf(from), end = source.indexOf(to, start);
  assert.ok(start >= 0 && end > start, from);
  return source.slice(start, end);
}
const plain = value => JSON.parse(JSON.stringify(value));
const HEIGHT = 981_999, SNAPSHOT = "snapshot-981999", HASH = "a".repeat(64);
const CONFIRMED = 5, PENDING = 2, TOTAL = CONFIRMED + PENDING;

function summary({ confirmed = CONFIRMED, total = TOTAL, change } = {}) {
  // One supplemental ledger row stays outside the public Log, as in production.
  const value = { indexedThroughBlock: HEIGHT, indexedThroughBlockHash: HASH, snapshotId: SNAPSHOT,
    totalCount: total + 1, stats: { total: total + 1, confirmed, pending: total - confirmed },
    consistency: { ok: true, checks: [{ name: "canonical-activity-count-matches-public-log", ok: true, details: {
      canonicalActivityCount: total, canonicalConfirmedActivityCount: confirmed,
      ledgerActivityCount: total + 1, ledgerConfirmedActivityCount: confirmed,
      publicLogActivityCount: total, publicLogConfirmedActivityCount: confirmed,
      supplementalActivityCount: 1, supplementalConfirmedActivityCount: 0 } }] } };
  change?.(value, value.consistency.checks[0]);
  return value;
}

function stable({ page, full, storedSummary = summary(), query = "" }) {
  const context = vm.createContext({
    URLSearchParams,
    activityStatsFromItems: (items, base) => ({ ...base, total: items.length,
      pending: items.filter(item => !item.confirmed).length }),
    freshDataUnavailableError: message => Object.assign(new Error(message), { statusCode: 503 }),
    payloadIndexedThroughBlockHash: value => value?.indexedThroughBlockHash ?? "",
    payloadSnapshotId: value => value?.snapshotId ?? "",
    proofIndexCanonicalActivityPayload: async () => full,
    proofIndexLogHistoryPayload: async () => page,
    proofIndexLogHistoryReadEligibility: () => ({ pagination: { query, snapshotId: "" } }),
    proofIndexPayloadIndexedThroughBlock: value => Number(value?.indexedThroughBlock) || 0,
    storedSummary,
    verifiedCanonicalMinerFeeCoverage: value => value?.complete === true ? value : null,
  });
  vm.runInContext(`${between(api, "function exactLogCountValue(", "\nasync function stableCanonicalLogSummaryPayload(")}
    async function stableCanonicalLogSummaryPayload() { return storedSummary; }
    let checkpointReads = 0;
    async function verifyStableLogCheckpointAfterRead() { checkpointReads += 1; }
    ${between(api, "async function stableProofIndexLogPayload(", "\nasync function freshProofIndexLogHistoryPayload(")}`, context);
  return {
    checkpointReads: () => vm.runInContext("checkpointReads", context),
    full: () => context.stableProofIndexLogPayload("livenet"),
    history: () => context.stableProofIndexLogHistoryPayload("livenet", "", new URLSearchParams({ limit: "25" })),
  };
}
const historyPage = (confirmed, pending, change = {}) => ({ confirmedCount: confirmed, indexedThroughBlock: HEIGHT,
  items: [], snapshotId: SNAPSHOT, snapshotTotalCount: confirmed + pending, totalCount: confirmed + pending, ...change });
const fullPage = (confirmed, pending, change = {}) => ({
  activity: [...Array(confirmed).fill({ confirmed: true }), ...Array(pending).fill({ confirmed: false })],
  canonicalMinerFeeCoverage: { complete: true }, indexedThroughBlock: HEIGHT, snapshotId: SNAPSHOT,
  snapshotTotalCount: confirmed + pending, totalCount: confirmed + pending, ...change });
const refusal = code => error => error.statusCode === 503 && error.details?.code === code;
const HISTORY = refusal("CANONICAL_LOG_HISTORY_STABLE_MISMATCH"), FULL = refusal("CANONICAL_LOG_STABLE_MISMATCH");

for (const [label, pending] of Object.entries({ "is unchanged": 2, "was added": 3, "was dropped, confirmed or re-timed": 1, "set emptied": 0 })) {
  test(`the stable Log stays readable when a pending item ${label}`, async () => {
    const read = stable({ page: historyPage(CONFIRMED, pending), full: fullPage(CONFIRMED, pending) });
    for (const result of [plain(await read.history()), plain(await read.full())]) {
      assert.equal(result.totalCount, CONFIRMED + pending, "the total counts the rows that are served");
      assert.equal(result.confirmedCount, CONFIRMED);
      assert.equal(result.pendingCount, pending);
      assert.equal(result.snapshotPendingCount, PENDING);
      assert.equal(result.snapshotTotalCount, TOTAL);
      assert.equal(result.snapshotId, SNAPSHOT);
      assert.equal(result.indexedThroughBlockHash, HASH);
    }
    assert.equal(read.checkpointReads(), 2, "the block hash is still rechecked after every read");
  });
}

for (const [label, confirmed, pending] of [["one confirmed item missing", 4, 2], ["one extra confirmed item", 6, 2],
  ["a missing confirmed item hidden by an extra pending one", 4, 3], ["no confirmed items", 0, 7]]) {
  test(`the stable Log refuses ${label}`, async () => {
    const read = stable({ page: historyPage(confirmed, pending), full: fullPage(confirmed, pending) });
    await assert.rejects(read.history(), error => HISTORY(error) &&
      error.details.pageConfirmed === confirmed && error.details.summaryConfirmed === CONFIRMED);
    await assert.rejects(read.full(), error => FULL(error) &&
      error.details.pageConfirmed === confirmed && error.details.summaryConfirmed === CONFIRMED);
    assert.equal(read.checkpointReads(), 0);
  });
}

test("a pending difference never excuses another height, snapshot or inconsistent page", async () => {
  for (const change of [{ indexedThroughBlock: HEIGHT - 1 }, { indexedThroughBlock: HEIGHT + 1 }, { snapshotId: "other" }]) {
    const read = stable({ page: historyPage(CONFIRMED, 1, change), full: fullPage(CONFIRMED, 1, change) });
    await assert.rejects(read.history(), HISTORY);
    await assert.rejects(read.full(), FULL);
  }
  await assert.rejects(stable({ page: historyPage(CONFIRMED, 1, { totalCount: CONFIRMED - 1 }) }).history(), HISTORY);
  for (const change of [{ totalCount: TOTAL }, { snapshotTotalCount: TOTAL }, { canonicalMinerFeeCoverage: null }]) {
    await assert.rejects(stable({ full: fullPage(CONFIRMED, 1, change) }).full(), FULL);
  }
});

test("without a proven confirmed count the complete total must still match", async () => {
  for (const [label, change] of Object.entries({
    "no consistency": value => { delete value.consistency; },
    "failed consistency": value => { value.consistency.ok = false; },
    "failed check": (_value, check) => { check.ok = false; },
    "missing confirmed count": (_value, check) => { delete check.details.publicLogConfirmedActivityCount; },
    "text confirmed count": (_value, check) => { check.details.publicLogConfirmedActivityCount = "5"; },
    "disagreeing confirmed count": (_value, check) => { check.details.canonicalConfirmedActivityCount = 4; },
    "impossible confirmed count": (_value, check) => {
      check.details.publicLogConfirmedActivityCount = check.details.canonicalConfirmedActivityCount = TOTAL + 1; },
    "disagreeing total": (_value, check) => { check.details.canonicalActivityCount = TOTAL - 1; },
  })) {
    const read = stable({ storedSummary: summary({ change }), page: historyPage(CONFIRMED, 1), full: fullPage(CONFIRMED, 1) });
    await assert.rejects(read.history(), HISTORY, label);
    await assert.rejects(read.full(), FULL, label);
  }
  // A page without its own confirmed count is held to the complete total too.
  await assert.rejects(stable({ page: historyPage(CONFIRMED, 1, { confirmedCount: undefined }) }).history(), HISTORY);
  const equal = plain(await stable({ page: historyPage(CONFIRMED, PENDING, { confirmedCount: undefined }) }).history());
  assert.equal(equal.totalCount, TOTAL);
  assert.equal("snapshotPendingCount" in equal, false);
});

test("the production check accepts these reads and catches a wrong count", async () => {
  const storedSummary = summary();
  const page = plain(await stable({ storedSummary, page: historyPage(CONFIRMED, 1) }).history());
  const read = served => path => path.startsWith("/api/v1/log-summary?") ? storedSummary : served;
  assert.deepEqual(await verifyLogPendingDrift(read(page)),
    { snapshotId: SNAPSHOT, height: HEIGHT, confirmed: CONFIRMED, pending: 1, snapshotPending: PENDING });
  for (const change of [{ confirmedCount: 4 }, { totalCount: TOTAL }, { indexedThroughBlockHash: "b".repeat(64) }]) {
    await assert.rejects(verifyLogPendingDrift(read({ ...page, ...change })), assert.AssertionError);
  }
  await assert.rejects(verifyLogPendingDrift(read({ ...page, snapshotId: "other" })), /Repeat at a stable checkpoint/u);
});

test("a searched page keeps its own match count and claims no Log totals", async () => {
  const result = plain(await stable({ page: historyPage(1, 0, { confirmedCount: undefined }), query: "alice" }).history());
  assert.equal(result.totalCount, 1);
  assert.equal("snapshotPendingCount" in result, false);
});

// The transitions themselves happen in PostgreSQL. Run with an empty disposable database:
// POW_TEST_DATABASE_URL=postgres://... node --test server/db/log-pending-drift.test.mjs
test("PostgreSQL: pending changes between two summaries stay readable and a changed confirmed row refuses",
  { skip: !process.env.POW_TEST_DATABASE_URL }, async () => {
    const { default: pg } = await import("pg");
    const client = new pg.Client({ connectionString: process.env.POW_TEST_DATABASE_URL });
    await client.connect();
    const at = "2026-12-28T12:26:00Z";
    const context = vm.createContext({
      compareHistoryItems: () => 0, dateIso: value => new Date(value).toISOString(),
      historyCursor: (snapshot, start) => `${snapshot}:${start}`, plausibleBitcoinEventTime: value => value,
      rowNumber: (row, key) => Number(row?.[key]) || 0,
      proofIndexCanonicalActivityPayload: async (_network, { eventIds }) => {
        const { rows } = await client.query("SELECT event_id, status FROM proof_indexer.events WHERE event_id = ANY($1::bigint[])", [Array.from(eventIds)]);
        const status = new Map(rows.map(row => [Number(row.event_id), row.status]));
        const activity = Array.from(eventIds, eventId => ({ eventId, confirmed: status.get(eventId) === "confirmed" }));
        const confirmedEvents = activity.filter(item => item.confirmed).length;
        return { activity, indexedThroughBlock: HEIGHT, membershipEventIds: Array.from(eventIds), membershipRestricted: true,
          snapshotId: SNAPSHOT, canonicalMinerFeeCoverage: { complete: true, confirmedEvents, coveredConfirmedEvents: confirmedEvents,
            missingConfirmedEvents: 0, missingConfirmedTransactions: 0, missingConfirmedTxids: [],
            source: "proof-indexer-normalized-input-output-totals" } };
      },
    });
    vm.runInContext(between(reader, "function pendingLogSnapshotTimeSql(", "\nasync function ledgerSnapshotWithPayload(") +
      between(reader, "async function canonicalLogHistoryPageFromRelationalIds(", "\nexport async function proofIndexLogHistoryPayload("), context);
    const read = async () => {
      const page = await context.canonicalLogHistoryPageFromRelationalIds(client, "livenet",
        { limit: 25, offset: 0, query: "", snapshotId: SNAPSHOT },
        { generated_at: at, indexed_through_block: HEIGHT, log_summary_indexed_at: at, snapshot_id: SNAPSHOT },
        { includePending: true, params: ["livenet", at, HEIGHT], conditions: ["e.network = $1", "e.valid = true",
          "e.status IN ('confirmed', 'pending')", `((e.status = 'confirmed' AND e.updated_at <= $2::timestamptz
            AND e.block_height > 0 AND e.block_height <= $3) OR (e.status = 'pending'
            ${context.pendingLogSnapshotTimeSql("$2")}))`] });
      return stable({ page }).history();
    };
    try {
      await client.query(`BEGIN; CREATE SCHEMA proof_indexer;
        CREATE TABLE proof_indexer.transactions (network text, txid text, status text, first_seen_at timestamptz, updated_at timestamptz, block_time timestamptz);
        CREATE TABLE proof_indexer.events (event_id bigint PRIMARY KEY, network text, txid text, protocol text, kind text, status text, valid boolean,
          block_height int, block_time timestamptz, event_time timestamptz, created_at timestamptz, updated_at timestamptz, payload jsonb DEFAULT '{}');
        INSERT INTO proof_indexer.transactions SELECT 'livenet', 'c' || i, 'confirmed', '2026-12-28T10:00Z', '2026-12-28T10:01Z', '2026-12-28T10:00Z' FROM generate_series(1, 5) i;
        INSERT INTO proof_indexer.events SELECT i, 'livenet', 'c' || i, 'pwm1', 'mail', 'confirmed', true, 981990, '2026-12-28T10:00Z', '2026-12-28T10:00Z', '2026-12-28T10:01Z', '2026-12-28T10:01Z' FROM generate_series(1, 5) i;
        INSERT INTO proof_indexer.transactions VALUES ('livenet', 'p1', 'pending', '2026-12-28T12:12:44Z', '2026-12-28T12:20Z', NULL);
        INSERT INTO proof_indexer.events VALUES
          (11, 'livenet', 'p1', 'pwt1', 'token-transfer', 'pending', true, NULL, NULL, '2026-12-28T12:12:44Z', '2026-12-28T12:13Z', '2026-12-28T12:20Z'),
          (12, 'livenet', 'p1', 'pwm1', 'mail', 'pending', true, NULL, NULL, '2026-12-28T12:20Z', '2026-12-28T12:13Z', '2026-12-28T12:20Z')`);
      const after = async (sql, check) => {
        await client.query("SAVEPOINT s");
        await client.query(sql);
        await check();
        await client.query("ROLLBACK TO s");
      };
      const serves = pendingCount => async () => {
        const result = plain(await read());
        assert.deepEqual([result.confirmedCount, result.pendingCount, result.snapshotPendingCount], [CONFIRMED, pendingCount, PENDING]);
      };
      await serves(2)();
      await after("UPDATE proof_indexer.events SET event_time = '2026-12-28T12:27:32.542Z', updated_at = '2026-12-28T12:27:33Z' WHERE event_id = 12", serves(1));
      await after("UPDATE proof_indexer.events SET status = 'dropped', updated_at = '2026-12-28T12:27Z' WHERE txid = 'p1'", serves(0));
      await after("UPDATE proof_indexer.events SET status = 'confirmed', block_height = 982000, updated_at = '2026-12-28T12:27Z' WHERE txid = 'p1'", serves(0));
      await after(`INSERT INTO proof_indexer.transactions VALUES ('livenet', 'p2', 'pending', '2026-12-28T12:25Z', '2026-12-28T12:28Z', NULL);
        INSERT INTO proof_indexer.events VALUES (13, 'livenet', 'p2', 'pwm1', 'mail', 'pending', true, NULL, NULL, '2026-12-28T12:25Z', '2026-12-28T12:27Z', '2026-12-28T12:28Z')`, serves(3));
      for (const sql of ["UPDATE proof_indexer.events SET updated_at = '2026-12-28T12:27Z' WHERE event_id = 1",
        "DELETE FROM proof_indexer.events WHERE event_id = 1",
        "UPDATE proof_indexer.events SET status = 'pending', block_height = NULL WHERE event_id = 1"]) {
        await after(sql, () => assert.rejects(read(), HISTORY, sql));
      }
    } finally {
      await client.query("ROLLBACK").catch(() => {});
      await client.end();
    }
  });
