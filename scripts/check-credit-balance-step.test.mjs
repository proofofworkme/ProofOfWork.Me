import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = readFileSync(new URL("./backfill-proof-indexer.mjs", import.meta.url), "utf8");
function extract(name, globals = {}) {
  const start = source.indexOf(`async function ${name}(`);
  assert.ok(start >= 0, name);
  const code = source.slice(start, source.indexOf("\n}\n", start) + 2);
  return new vm.Script(`${code}\n${name}`).runInContext(vm.createContext({ performance, ...globals }));
}
const plain = value => JSON.parse(JSON.stringify(value));
const CREDIT = "4".repeat(64);
const VERSION = "a".repeat(64);

function replayWith(globals = {}) {
  return extract("rebuildConfirmedCreditBalancesFromCanonicalEvents", {
    NETWORK: "livenet", WORK_AMO_V5_ACTIVATION_HEIGHT: 1_000_000,
    WORK_PROJECTION_STATE_Q8: "q8", WORK_PROJECTION_STATE_Q16: "q16",
    assertCanonicalWorkProjection: async () => ({ state: "q8" }),
    canonicalBondMintProjectionInvalidReason: () => "",
    compareCanonicalUtf8: (left, right) => (left < right ? -1 : left > right ? 1 : 0),
    isWorkTokenId: () => false,
    objectValue: value => value ?? {},
    verifiedWorkBatchFamilyEventIds: async () => new Set(),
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
const earlyEvidence = () => ({ batch: new Map(), mail: new Map(), parentIds: [7], version: VERSION, readMs: 1 });

test("the block uses early evidence only while every source row is the same version", async () => {
  for (const [version, used] of [[VERSION, true], ["b".repeat(64), false]]) {
    const evidence = earlyEvidence();
    const seen = [];
    const s = store([]);
    await replayWith({
      currentWorkBatchEvidence: extract("currentWorkBatchEvidence", { ...quiet, workBatchEvidenceVersion: async (client, ids) => {
        assert.equal(client, s.client, "the version is read inside the block transaction");
        assert.deepEqual(ids, [7]);
        return version;
      } }),
      verifiedWorkBatchFamilyEventIds: async (client, rows, given) => { assert.equal(client, s.client); assert.equal(rows.length, 3); seen.push(given); return new Set(); },
    })(s.client, { workBatchEvidence: evidence });
    assert.deepEqual(seen, [used ? evidence : null]);
    assert.deepEqual(s.state(), expected);
  }
});

test("the early read takes the version first and never rejects", async () => {
  const order = [];
  const build = (failAt = "") => {
    const step = name => { order.push(name); if (name === failAt) throw new Error(name); };
    return extract("readWorkBatchEvidenceEarly", { NETWORK: "livenet", ...quiet,
      workBatchEvidenceVersion: async () => { step("version"); return VERSION; },
      verifiedWorkBatchFamilyEventIds: async (_pool, _rows, evidence) => { step("evidence"); evidence.batch.set(7, {}); } })({
      query: async () => { step("parents"); return { rows: [{ event_id: "7", kind: "token-transfer-batch", payload: {} }] }; } });
  };
  const evidence = await build();
  assert.deepEqual(order, ["parents", "version", "evidence"]);
  assert.deepEqual([evidence.version, plain(evidence.parentIds), evidence.batch.size], [VERSION, [7], 1]);
  for (const failure of ["parents", "version", "evidence"]) assert.equal(await build(failure), null);
});

test("the scan reads early only at the tip, waits before its last chain check, and never for a replay", () => {
  const start = source.indexOf("async function backfillBlockScanSource(");
  const body = source.slice(start, source.indexOf("\n}\n", start));
  let at = -1;
  for (const part of ["evidencePool?.options?.max > 1 &&", "height >= tipHeight &&", 'canonicalRebuild?.status !== "active"',
    "readWorkBatchEvidenceEarly(evidencePool)", 'bitcoinRpc("getblock"', "await earlyWorkBatchEvidence", "const commitBlockHash",
    'client.query("BEGIN")', "workBatchEvidence,"]) {
    at = body.indexOf(part, at + 1);
    assert.ok(at >= 0, part);
  }
  assert.equal(source.split("await rebuildConfirmedCreditBalancesFromCanonicalEvents(client, {\n            workBatchEvidence,").length, 2);
});

// Row versions only exist in PostgreSQL. Run with an empty disposable database:
// POW_TEST_DATABASE_URL=postgres://... node --test scripts/check-credit-balance-step.test.mjs
test("PostgreSQL: any change to a source row changes the version; the delete removes exactly the named rows",
  { skip: !process.env.POW_TEST_DATABASE_URL }, async () => {
    const { default: pg } = await import("pg");
    const client = new pg.Client({ connectionString: process.env.POW_TEST_DATABASE_URL });
    await client.connect();
    try {
      await client.query(`BEGIN; CREATE SCHEMA proof_indexer;
        CREATE TABLE proof_indexer.events (event_id bigserial PRIMARY KEY, network text, txid text, block_height int, payload jsonb);
        CREATE TABLE proof_indexer.transactions (network text, txid text, raw_tx jsonb);
        CREATE TABLE proof_indexer.blocks (network text, height int, block_hash text, canonical boolean);
        CREATE TABLE proof_indexer.work_amo_block_transitions (network text, block_height int, block_hash text, payload jsonb);
        CREATE TABLE proof_indexer.credit_balances (network text, token_id text, address text, confirmed_balance numeric, pending_delta numeric, updated_at timestamptz, PRIMARY KEY (network, token_id, address));
        INSERT INTO proof_indexer.events(network,txid,block_height,payload) VALUES ('livenet','a',1,'{}'),('livenet','a',1,'{}'),('livenet','b',2,'{}');
        INSERT INTO proof_indexer.transactions VALUES ('livenet','a','{}'),('livenet','b','{}');
        INSERT INTO proof_indexer.blocks VALUES ('livenet',1,'h1',true),('livenet',2,'h2',true);
        INSERT INTO proof_indexer.work_amo_block_transitions VALUES ('livenet',1,'h1','{}'),('livenet',2,'h2','{}');`);
      const version = extract("workBatchEvidenceVersion", { NETWORK: "livenet" });
      const before = await version(client, [1]);
      assert.equal(await version(client, [1]), before);
      const changes = async (sql, changed) => {
        await client.query("SAVEPOINT s");
        await client.query(sql);
        assert.equal(await version(client, [1]) !== before, changed, sql);
        await client.query("ROLLBACK TO s");
      };
      for (const sql of [
        "UPDATE proof_indexer.events SET payload = payload WHERE event_id = 2",
        "DELETE FROM proof_indexer.events WHERE event_id = 2",
        "INSERT INTO proof_indexer.events(network,txid,block_height) VALUES ('livenet','a',1)",
        "UPDATE proof_indexer.transactions SET raw_tx = '{}' WHERE txid = 'a'",
        "UPDATE proof_indexer.blocks SET canonical = false WHERE height = 1",
        "INSERT INTO proof_indexer.blocks VALUES ('livenet',1,'fork',false)",
        "UPDATE proof_indexer.work_amo_block_transitions SET payload = '{\"x\":1}' WHERE block_height = 1",
        "DELETE FROM proof_indexer.work_amo_block_transitions WHERE block_height = 1",
      ]) await changes(sql, true);
      for (const sql of ["UPDATE proof_indexer.events SET payload = '{}' WHERE event_id = 3",
        "INSERT INTO proof_indexer.blocks VALUES ('livenet',3,'h3',true)"]) await changes(sql, false);

      await client.query(`INSERT INTO proof_indexer.credit_balances VALUES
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
