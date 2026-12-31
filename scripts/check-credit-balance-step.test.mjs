import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import { workBatchEventsSql } from "../server/db/work-batch-reader.mjs";
import { WORK_TOKEN_ID } from "../server/work-units.mjs";

const source = readFileSync(new URL("./backfill-proof-indexer.mjs", import.meta.url), "utf8");
function extract(name, globals = {}) {
  const start = source.indexOf(`async function ${name}(`);
  assert.ok(start >= 0, name);
  const code = source.slice(start, source.indexOf("\n}\n", start) + 2);
  return new vm.Script(`${code}\n${name}`).runInContext(vm.createContext({ performance, ...globals }));
}
const plain = value => JSON.parse(JSON.stringify(value));
const CREDIT = "4".repeat(64);

function replayWith(globals = {}) {
  return extract("rebuildConfirmedCreditBalancesFromCanonicalEvents", {
    NETWORK: "livenet", WORK_AMO_V5_ACTIVATION_HEIGHT: 1_000_000,
    WORK_PROJECTION_STATE_Q8: "q8", WORK_PROJECTION_STATE_Q16: "q16", WORK_TOKEN_ID,
    assertCanonicalWorkProjection: async () => ({ state: "q8" }),
    canonicalBondMintProjectionInvalidReason: () => "",
    checkWorkBatchFamilies: async () => {},
    compareCanonicalUtf8: (left, right) => (left < right ? -1 : left > right ? 1 : 0),
    isWorkTokenId: () => false,
    objectValue: value => value ?? {},
    verifiedWorkBatchFamilyEventIds: async () => new Set(),
    workBatchEventsSql,
    ...globals,
  });
}

// A small stateful store for credit balances: the real statements decide what changes.
function store(balances) {
  const table = new Map(balances.map(([address, confirmed, pending = "0"]) => [address, { confirmed, pending, stamp: "old" }]));
  const statements = [];
  const event = (event_id, kind, payload) => ({ canonical_block_height: 101, event_id, kind, txid: String(event_id).repeat(64).slice(0, 64),
    payload: { _powEventIndex: 0, blockIndex: event_id, tokenId: CREDIT, ...payload } });
  const client = { async query(sql, params) {
    if (sql.includes("FROM proof_indexer.credit_definitions")) return { rows: [{ confirmed: true, created_height: 100,
      max_supply: "100", metadata: { blockIndex: 0 }, ticker: "TEST", token_id: CREDIT }] };
    if (sql.includes("FROM proof_indexer.events")) return { rows: [
      event(1, "token-mint", { amount: 10, minterAddress: "alice" }),
      event(2, "token-transfer", { amount: 3, senderAddress: "alice", recipientAddress: "bob" }),
      event(3, "token-transfer", { amount: 3, senderAddress: "bob", recipientAddress: "carol" }),
    ] };
    if (sql.includes("sum(confirmed_balance)")) return { rows: [{ token_id: CREDIT,
      confirmed_supply: String([...table.values()].reduce((sum, row) => sum + BigInt(row.confirmed), 0n)) }] };
    if (sql.includes("AS stored_confirmed")) return { rows: [...table].map(([address, row]) => ({ token_id: CREDIT, address,
      stored_confirmed: row.confirmed, stored_pending: row.pending })) };
    if (sql.includes("DELETE FROM proof_indexer.credit_balances")) {
      statements.push(["delete", plain(params[2])]);
      params[2].forEach(address => table.delete(address));
    } else if (sql.includes("INSERT INTO proof_indexer.credit_balances")) {
      statements.push(["insert", params[2]]);
      assert.equal(table.has(params[2]), false, "a primary key is never inserted twice");
      table.set(params[2], { confirmed: params[3], pending: params[4], stamp: "new" });
    }
    return { rows: [] };
  } };
  return { client, statements, state: () => Object.fromEntries([...table].sort().map(([address, row]) => [address, [row.confirmed, row.pending]])), table };
}
const expected = { alice: ["7", "0"], carol: ["3", "0"] };

test("a replay that finds every balance correct writes nothing", async () => {
  const s = store([["alice", "7"], ["carol", "3"]]);
  assert.deepEqual(plain(await replayWith()(s.client)), { correctedSupplyTokenIds: [], holders: 2, tokens: 1 });
  assert.deepEqual(s.statements, []);
  assert.deepEqual(s.state(), expected);
});

test("any starting table ends exactly at the replayed balances, touching only wrong rows", async () => {
  for (const [start, touched] of [
    [[], ["alice", "carol"]],
    [[["alice", "7"], ["bob", "3"]], ["bob", "carol"]],
    [[["alice", "6"], ["carol", "3"]], ["alice"]],
    [[["alice", "7", "-2"], ["carol", "3"]], ["alice"]],
    [[["alice", "7"], ["carol", "3"], ["dave", "0"]], ["dave"]],
  ]) {
    const s = store(start);
    await replayWith()(s.client);
    assert.deepEqual(s.state(), expected, JSON.stringify(start));
    assert.deepEqual([...new Set(s.statements.flatMap(([, address]) => address))].sort(), touched);
    for (const [address, row] of s.table) assert.equal(row.stamp, touched.includes(address) ? "new" : "old", address);
  }
});

test("a pending delta is preserved, also without a confirmed balance", async () => {
  const s = store([["alice", "7", "-2"], ["carol", "3"], ["erin", "0", "5"]]);
  const query = s.client.query;
  s.client.query = async (sql, params) => sql.includes("pending_delta <> 0")
    ? { rows: [{ token_id: CREDIT, address: "alice", pending_delta: "-2" }, { token_id: CREDIT, address: "erin", pending_delta: "5" }] }
    : query(sql, params);
  await replayWith()(s.client, { preservePendingDeltas: true });
  assert.deepEqual(s.statements, []);
  assert.deepEqual(s.state(), { alice: ["7", "-2"], carol: ["3", "0"], erin: ["0", "5"] });
});

test("a supply that shrank still stops the block before any write", async () => {
  const s = store([["alice", "20"]]);
  await assert.rejects(replayWith()(s.client), /incomplete: stored 20, replayed 10/u);
  assert.deepEqual(s.statements, []);
});

const quiet = { console: { log() {}, error() {} } };

test("a replay with WORK checks the batch families before it reads any row", async () => {
  for (const [tokenIds, order] of [[undefined, ["check", "rows"]], [[WORK_TOKEN_ID], ["check", "rows"]], [[CREDIT], ["rows"]]]) {
    const s = store([]), seen = [];
    const text = value => JSON.stringify(value).replaceAll(CREDIT, tokenIds?.[0] ?? CREDIT);
    const client = { query: async (sql, params) => {
      if (sql.includes("FROM proof_indexer.events")) seen.push("rows");
      return JSON.parse(text(await s.client.query(sql, params)));
    } };
    await replayWith({ checkWorkBatchFamilies: async given => { assert.equal(given, client); seen.push("check"); } })(client, { tokenIds });
    assert.deepEqual(seen, order);
    assert.deepEqual(s.state(), expected);
  }
  const s = store([]);
  await assert.rejects(replayWith({ checkWorkBatchFamilies: async () => { throw new Error("incomplete family"); } })(s.client), /incomplete family/u);
  assert.deepEqual(s.statements, []);
});

test("batch families are checked a few at a time, and each group is remembered after its own check", async () => {
  const families = Array.from({ length: 130 }, (_, event_id) => ({ event_id, payload: { transferVersion: event_id % 40 === 3 ? "mailbatch1" : "batch1" } }));
  const run = async (failing) => {
    const steps = [], client = {};
    const check = extract("checkWorkBatchFamilies", { NETWORK: "livenet", ...quiet,
      uncheckedWorkBatchFamilies: async (given, network) => { assert.deepEqual([given, network], [client, "livenet"]); return families; },
      verifiedWorkBatchFamilyEventIds: async (given, group, evidence) => {
        assert.equal(given, client);
        if (steps.length === failing) throw new Error("incomplete family");
        steps.push(["check", group.length, group[0].payload.transferVersion]);
        evidence.set("group", group);
      },
      rememberCheckedWorkBatchFamilies: async (given, group, evidence) => {
        assert.equal(given, client);
        assert.equal(evidence.get("group"), group);
        steps.push(["remember", group.length]);
      } });
    await (failing === undefined ? check(client) : assert.rejects(check(client), /incomplete family/u));
    return steps;
  };
  const all = [["check", 64, "batch1"], ["remember", 64], ["check", 62, "batch1"], ["remember", 62],
    ["check", 2, "mailbatch1"], ["remember", 2], ["check", 2, "mailbatch1"], ["remember", 2]];
  assert.deepEqual(await run(), all);
  assert.deepEqual(await run(4), all.slice(0, 4));
});

test("the check ahead of need never rejects", async () => {
  const client = {}, seen = [];
  const ahead = failure => extract("checkWorkBatchFamiliesAhead", { ...quiet,
    checkWorkBatchFamilies: async given => { seen.push(given); if (failure) throw failure; } })(client);
  await ahead();
  await ahead(new Error("connection lost"));
  assert.deepEqual(seen, [client, client]);
});

test("the scan checks ahead only at the tip, waits before its last chain check, and never for a replay", () => {
  const start = source.indexOf("async function backfillBlockScanSource(");
  const body = source.slice(start, source.indexOf("\n}\n", start));
  let at = -1;
  for (const part of ["evidencePool?.options?.max > 1 &&", "height >= tipHeight &&", 'canonicalRebuild?.status !== "active"',
    "checkWorkBatchFamiliesAhead(evidencePool)", 'bitcoinRpc("getblock"', "await earlyWorkBatchCheck", "const commitBlockHash",
    'client.query("BEGIN")', "await rebuildConfirmedCreditBalancesFromCanonicalEvents(client);"]) {
    at = body.indexOf(part, at + 1);
    assert.ok(at >= 0, part);
  }
  // The repairs after a scan are the last to write a new family's rows; the summaries are the next to read them.
  const run = source.slice(source.lastIndexOf("await repairConfirmedProtocolEventDataBytes(client)"));
  const [ahead, ledger, summary] = ["await checkWorkBatchFamiliesAhead(client)", "await storeLedgerSnapshot(client)",
    "await storeCanonicalSummarySnapshot(client"].map(part => run.indexOf(part));
  assert.ok(0 < ahead && ahead < ledger && ledger < summary);
});

// Run with an empty disposable database:
// POW_TEST_DATABASE_URL=postgres://... node --test scripts/check-credit-balance-step.test.mjs
test("PostgreSQL: the delete removes exactly the named rows",
  { skip: !process.env.POW_TEST_DATABASE_URL }, async () => {
    const { default: pg } = await import("pg");
    const client = new pg.Client({ connectionString: process.env.POW_TEST_DATABASE_URL });
    await client.connect();
    try {
      await client.query(`BEGIN; CREATE SCHEMA proof_indexer;
        CREATE TABLE proof_indexer.credit_balances (network text, token_id text, address text, confirmed_balance numeric, pending_delta numeric, updated_at timestamptz, PRIMARY KEY (network, token_id, address));
        INSERT INTO proof_indexer.credit_balances VALUES
        ('livenet','${CREDIT}','alice',7,0,'2020-01-01'),('livenet','${CREDIT}','bob',3,0,'2020-01-01'),
        ('livenet','other','bob',9,0,'2020-01-01'),('testnet','${CREDIT}','bob',9,0,'2020-01-01')`);
      const mocked = store([]).client.query;
      await replayWith()({ query: (sql, params) =>
        /credit_definitions|FROM proof_indexer\.events/u.test(sql) ? mocked(sql, params)
          : client.query(sql, params) });
      const { rows } = await client.query(`SELECT network, token_id, address, confirmed_balance::text AS balance,
        updated_at > '2021-01-01' AS fresh FROM proof_indexer.credit_balances ORDER BY 1, 2, 3`);
      assert.deepEqual(rows.map(row => [row.network, row.token_id, row.address, row.balance, row.fresh]), [
        ["livenet", CREDIT, "alice", "7", false], ["livenet", CREDIT, "carol", "3", true],
        ["livenet", "other", "bob", "9", false], ["testnet", CREDIT, "bob", "9", false]]);
    } finally {
      await client.query("ROLLBACK").catch(() => {});
      await client.end();
    }
  });
