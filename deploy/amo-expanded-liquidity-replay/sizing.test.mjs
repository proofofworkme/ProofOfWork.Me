import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {scenario} from "./fixtures/replay.mjs";
import {DECLARATION_PINS as D, measureExpandedLiquidityReplay, qualifyExpandedLiquidityReplay} from "./qualify.mjs";
import {encodeAmoQualification} from "./limits.mjs";
import {readQualification, publishExpandedLiquidityReplay} from "./publish.mjs";
import {authenticateSizingPrefix, historicalSizingBoundary, historicalSizingSample, HISTORICAL_RANGE_SQL,
  measureHistoricalSizing, sizingTotals} from "./sizing.mjs";
import {DATABASE_IDENTITY_SQL} from "../work-batch-replay/preflight.mjs";
import {INDEX_TIP_SQL} from "./preflight.mjs";
const sha = x => createHash("sha256").update(x).digest("hex");
const h = n => n.toString(16).padStart(64, "0");
const header = n => ({height: n, hash: h(n)});
const db = {databaseName: "fixture", systemIdentifier: "123", port: 5432,
  unixSocketDirectories: "/var/run/postgresql", postmasterStartedUs: "1234"};

function prefixEvidence(q) {
  const bytes = encodeAmoQualification({...q, databaseIdentity: db}), prefixSha256 = sha(bytes);
  const authoritySha256 = h(5), result = {authoritySha256, invocationId: "1".repeat(32), planSha256: h(6),
    qualificationSha256: prefixSha256, tip: q.tip, sourceBinding: q.sourceBinding, databaseIdentity: db,
    frames: q.blocks.length, publicationAuthority: false};
  const resultSha256 = sha(Buffer.from(JSON.stringify(result) + "\n"));
  const replayTerminal = {invocationId: result.invocationId, bootId: "2".repeat(32), applicationSha256: h(7),
    managerSha256: h(8), firstMonotonicUs: 1, terminalMonotonicUs: 2};
  const originBytes = Buffer.from(JSON.stringify({format: "e60-historical-978192-prefix-comparison-v1",
    publicationAuthority: false, physicalAdmission: false, resultSha256, replayInvocationId: result.invocationId,
    planSha256: result.planSha256, qualificationSha256: prefixSha256, closingReplayTip: q.tip, replayTerminal}));
  return {prefixBytes: bytes, prefixSha256, originBytes, originSha256: sha(originBytes), authoritySha256,
    readback: {format: "pow-amo-private-split-terminal-readback-v2", publicationAuthority: false,
      receiptSha256: resultSha256, replayTerminal, result}};
}

test("historical sizing stops at its selected ancestor while reporting newer heads and cannot grant authority", async () => {
  const f = scenario({blockCount: 36, occupied: true, occupiedHeights: new Set([D.blockHeight + 18])});
  const tip = {height: D.blockHeight + 34, hash: f.hashes.get(D.blockHeight + 34)};
  const prefixTip = {height: D.blockHeight + 2, hash: f.hashes.get(D.blockHeight + 2)};
  const prefix = await qualifyExpandedLiquidityReplay({...f.options, tip: prefixTip, readTip: async () => prefixTip});
  let prefixChecks = 0, boundaryChecks = 0;
  const sizes = [], seen = [];
  const result = await measureExpandedLiquidityReplay({...f.options, tip,
    publicationAuthority: true, qualified: true, mode: "publish", historicalBoundary: null,
    readTip: async () => {throw new Error("sizing must never call the live-tip getter");},
    prefixReceipt: prefix, verifyPrefix: async () => {prefixChecks++; return true;},
    verifyWindow: async range => {sizes.push(range.blocks.length); return true;},
    readTransition: async (...args) => {seen.push(args[0]); return f.options.readTransition(...args);},
    readHistoricalBoundary: async rows => {
      boundaryChecks++;
      assert(rows.length <= 17);
      for (const row of rows) assert.equal(f.hashes.get(row.height), row.hash);
      return {selected: tip, observedCore: f.options.tip, observedIndex: f.options.tip, publicationAuthority: false};
    }});
  assert.equal(prefixChecks, 1); assert.deepEqual(sizes, [16, 16]); assert(boundaryChecks >= 5);
  assert.equal(Math.max(...seen), tip.height);
  assert.deepEqual(result.counters, sizingTotals((await qualifyExpandedLiquidityReplay({...f.options, tip, readTip: async () => tip})).blocks));
  assert.equal(result.publicationAuthority, false); assert.equal(result.qualified, false);
  assert.equal(result.blocks, undefined); assert.equal(result.declaration, undefined);
  assert.deepEqual(result.observation.observedCore, f.options.tip);
  const bytes = Buffer.from(JSON.stringify(result));
  assert.throws(() => readQualification(bytes, sha(bytes)), /governed v2 qualification required/);
  let dbQueries = 0;
  await assert.rejects(publishExpandedLiquidityReplay({mode: "publish", qualificationBytes: bytes, qualificationSha256: sha(bytes),
    client: {query: async () => {dbQueries++;}}}), /governed v2 qualification required/);
  assert.equal(dbQueries, 0);
});

test("the qualification entry cannot be switched to historical sizing by caller options", async () => {
  const f = scenario();
  await assert.rejects(qualifyExpandedLiquidityReplay({...f.options,
    readTip: async () => ({...f.options.tip, height: f.options.tip.height + 1}),
    readHistoricalBoundary: async () => ({selected: f.options.tip, publicationAuthority: false}),
    qualified: false, publicationAuthority: false}), /initial Core\/index tip differs/);
  await assert.rejects(measureExpandedLiquidityReplay({...f.options, refreshTip: async () => f.options.tip,
    readHistoricalBoundary: async () => ({selected: f.options.tip, publicationAuthority: false})}), /fixed historical sizing boundary required/);
  await assert.rejects(measureExpandedLiquidityReplay({...f.options,
    readHistoricalBoundary: async () => ({selected: f.options.tip, publicationAuthority: true})}), /historical sizing boundary differs/);
});

test("inspected prefix binds exact origin, successful result, qualification, database and counters", async () => {
  const q = await qualifyExpandedLiquidityReplay(scenario({blockCount: 3, occupied: true}).options);
  const p = prefixEvidence(q), authenticated = authenticateSizingPrefix(p);
  assert.equal(authenticated.qualification.tip.height, D.blockHeight + 3);
  assert.deepEqual(authenticated.counters, sizingTotals(q.blocks));
  for (const change of [
    p => {p.prefixSha256 = h(12);}, p => {p.originSha256 = h(13);},
    p => {p.readback.result.frames++;}, p => {p.readback.replayTerminal.managerSha256 = h(14);},
    p => {p.authoritySha256 = h(15);}, p => {p.readback.publicationAuthority = true;},
  ]) {
    const altered = {...p, readback: structuredClone(p.readback)};
    change(altered); assert.throws(() => authenticateSizingPrefix(altered), /sizing prefix/);
  }
});

function samples(selected, {forkHeight, regression, advance = 2} = {}) {
  let calls = 0;
  return async (points, previousCore) => {
    calls++;
    const n = selected.height + (calls === 1 ? 1 : regression ? 0 : advance);
    const index = header(n), core = header(n + 1), heights = [...points.map(p => p.height), previousCore.height, n, n + 1];
    const pg = new Map(heights.map(n => [n, h(n)])), chain = new Map(pg);
    if (calls > 1 && forkHeight !== undefined) chain.set(forkHeight, h(1));
    return {core, index, pg, chain};
  };
}

test("historical boundary accepts descendants but rejects selected/index/Core forks, regression and unbounded advance", async () => {
  const selected = header(D.blockHeight + 10), boundary = historicalSizingBoundary(selected, samples(selected));
  const first = await boundary(), second = await boundary([header(selected.height - 1)]);
  assert.equal(second.observedIndex.height, first.observedIndex.height + 1);
  assert.deepEqual(second.selected, selected); assert.equal(second.publicationAuthority, false);
  for (const forkHeight of [selected.height, selected.height + 1, selected.height + 2]) {
    const broken = historicalSizingBoundary(selected, samples(selected, {forkHeight}));
    await broken(); await assert.rejects(broken(), /canonical branch/);
  }
  for (const options of [{regression: true}, {advance: 257}]) {
    const broken = historicalSizingBoundary(selected, samples(selected, options));
    await broken(); await assert.rejects(broken(), /regressed or exceeded advance bound/);
  }
  await assert.rejects(boundary(Array.from({length: 18}, () => selected)), /window exceeds bound/);
});

function samplePorts(fault) {
  const selected = {height: D.blockHeight + 2, hash: h(D.blockHeight + 2)};
  const index = header(selected.height + 1), rows = Array.from({length: 4}, (_, i) => ({height: D.blockHeight + i,
    block_hash: i ? h(D.blockHeight + i) : D.blockHash,
    previous_block_hash: i === 1 ? D.blockHash : h(D.blockHeight + i - 1), available: true}));
  const api = {name: "fixture", role: "postgres", backend_pid: 55, port: "5432", server_address: null,
    server_port: null, postmaster_started_us: "1234", backend_started_us: "1235"};
  const log = [], peer = {query: async (sql, args) => {
    log.push(sql);
    if (sql.startsWith("BEGIN") || sql === "ROLLBACK") return {rows: []};
    if (sql === "SHOW transaction_isolation") return {rows: [{transaction_isolation: "repeatable read"}]};
    if (sql === "SHOW transaction_read_only") return {rows: [{transaction_read_only: "on"}]};
    if (sql === DATABASE_IDENTITY_SQL) return {rows: [api]};
    if (sql === INDEX_TIP_SQL) return {rows: [{height: index.height, block_hash: index.hash,
      rebuild: {complete: true, status: "complete", active: false, network: "livenet", indexedThroughBlock: index.height, indexedThroughBlockHash: index.hash}}]};
    assert.equal(sql, HISTORICAL_RANGE_SQL); assert.deepEqual(args, [D.blockHeight, index.height]);
    const changed = structuredClone(rows); fault?.(changed); return {rows: changed};
  }};
  const readPeer = async () => ({databaseName: "fixture", port: 5432, unixSocketDirectories: "/var/run/postgresql",
    postmasterStartedUs: "1234", systemIdentifier: "123", apiBackend: {pid: 55, databaseName: "fixture", role: "postgres",
      startedUs: "1235", clientAddress: null}});
  const rpc = async (method, params) => method === "getblockchaininfo"
    ? {chain: "main", blocks: index.height, bestblockhash: index.hash, initialblockdownload: false}
    : params[0] === D.blockHeight ? D.blockHash : h(params[0]);
  return {selected, log, peer, rpc, readPeer, databaseIdentity: db, checkSource: async () => {}, checkDeadline: () => {}};
}

test("each fresh historical sample proves contiguous complete storage and database identity, then rolls back", async () => {
  const p = samplePorts(), sample = historicalSizingSample(p);
  const result = await sample([p.selected], p.selected);
  assert.equal(result.pg.get(D.blockHeight), D.blockHash); assert.equal(p.log.at(-1), "ROLLBACK");
  for (const fault of [rows => rows.pop(), rows => {rows[1].previous_block_hash = h(1);}, rows => {rows[2].available = false;}]) {
    const bad = samplePorts(fault);
    await assert.rejects(historicalSizingSample(bad)([bad.selected], bad.selected), /historical (canonical range|archive)/);
    assert.equal(bad.log.at(-1), "ROLLBACK");
  }
  for (const changed of [{systemIdentifier: "999"}, {postmasterStartedUs: "1235"}]) {
    const wrong = samplePorts(); wrong.databaseIdentity = {...db, ...changed};
    await assert.rejects(historicalSizingSample(wrong)([wrong.selected], wrong.selected), /database identity changed/);
    assert.equal(wrong.log.at(-1), "ROLLBACK");
  }
});

test("historical orchestration refuses missing source proof or ordinary database sessions before any query", async () => {
  const f = scenario(), base = {sources: f.options.sources, selected: f.options.tip,
    client: {sizingOnly: true}, freshClient: {sizingOnly: true}};
  await assert.rejects(measureHistoricalSizing(base), /pinned sizing source closure required/);
  await assert.rejects(measureHistoricalSizing({...base, client: {}, sizingSource: {sha256: h(8), verify: async () => h(8)}}), /sizing-only/);
  await assert.rejects(measureHistoricalSizing({...base, sizingSource: {sha256: h(8), verify: async () => h(9)}}), /sizing source changed/);
});
