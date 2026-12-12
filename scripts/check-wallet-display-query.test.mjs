import assert from "node:assert/strict";
import { readFileSync, realpathSync, statSync } from "node:fs";
import { userInfo } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { runInNewContext } from "node:vm";
import pg from "pg";
import ts from "typescript";
import { workBalanceProjection } from "../server/db/proof-index-reader.mjs";
import { withReadOnlySnapshot } from "../server/db/read-only-snapshot.mjs";
import { WORK_AMO_V5_ACTIVATION_HEIGHT } from "../server/work-amo-v5.mjs";
import { WORK_SUBATOM_PROJECTION_MODEL, workPrecisionMetadata } from "../server/work-units.mjs";

const reader = new URL("../server/db/proof-index-reader.mjs", import.meta.url);
const source = ts.createSourceFile(reader.pathname, readFileSync(reader, "utf8"),
  ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
const auditDeclaration = source.statements.find((statement) =>
  ts.isFunctionDeclaration(statement) &&
  statement.name?.text === "assertCurrentAmoV5CanonicalPositionUniqueness");
assert.ok(auditDeclaration);
const audit = runInNewContext("(" + auditDeclaration.getText(source) + ")", {
  WORK_AMO_V5_ACTIVATION_HEIGHT,
});

async function auditStatement(narrowPositionAudit) {
  let statement;
  await audit({
    async query(sql, parameters) {
      statement = { sql, parameters: Array.from(parameters) };
      return { rows: [] };
    },
  }, "livenet", { narrowPositionAudit });
  assert.ok(statement);
  return statement;
}

test("Wallet candidate selection retains the canonical proof and its refusal", async () => {
  const baseline = await auditStatement(false);
  const display = await auditStatement(true);
  assert.deepEqual(display.parameters, baseline.parameters);
  assert.doesNotMatch(baseline.sql, /duplicate_positions/u);
  assert.match(display.sql, /duplicate_positions AS MATERIALIZED/u);
  assert.match(display.sql, /HAVING count\(\*\) > 1/u);
  const canonicalProof = (sql) => sql
    .slice(sql.indexOf("JOIN proof_indexer.transactions event_tx"))
    .replace(/WHERE[\s\S]+?(?=GROUP BY)/u, "");
  assert.equal(canonicalProof(display.sql), canonicalProof(baseline.sql));

  const row = {
    block_height: WORK_AMO_V5_ACTIVATION_HEIGHT,
    block_index: 5,
    op_return_vout: 2,
    record_ordinal: 0,
    first_event_id: "8",
    second_event_id: "11",
  };
  const pool = { query: async () => ({ rows: [row] }) };
  for (const narrowPositionAudit of [false, true]) {
    await assert.rejects(audit(pool, "livenet", { narrowPositionAudit }), {
      code: "PROOF_INDEX_AMO_V5_CANONICAL_POSITION_DUPLICATED",
      message: "Proof index AMO V5 current state is ambiguous: canonical records 8 and 11 share position " +
        WORK_AMO_V5_ACTIVATION_HEIGHT + ":5:2:0.",
    });
  }
});

test("signed Q16 pending formatting preserves the subatom value and its sign", () => {
  const metadata = workPrecisionMetadata(WORK_SUBATOM_PROJECTION_MODEL);
  for (const [units, amount] of [
    ["9007199254740993", "0.9007199254740993"],
    ["-9007199254740993", "-0.9007199254740993"],
    ["-1", "-0.0000000000000001"],
    ["0", "0"],
  ]) {
    assert.deepEqual(workBalanceProjection(units, metadata, { signed: true }), {
      ...metadata, amount, units, subatoms: units,
    });
  }

  assert.throws(() => workBalanceProjection("-1", metadata), /canonical integer/u);
  assert.throws(() => workBalanceProjection("-0", metadata, { signed: true }), /negative-zero/u);
  assert.throws(() => workBalanceProjection(" -1", metadata, { signed: true }), /whitespace/u);
});

const socket = process.env.POW_WALLET_FIXTURE_SOCKET;

function evidenceRelationScans(plan) {
  return (["blocks", "transactions"].includes(plan["Relation Name"]) ? plan["Actual Loops"] : 0) +
    (plan.Plans ?? []).reduce((count, child) => count + evidenceRelationScans(child), 0);
}

test("PostgreSQL Wallet audit matches at one checkpoint through candidate collisions and reorg", {
  skip: !socket && "requires a disposable local PostgreSQL socket",
}, async (t) => {
  assert.match(socket, /^\/tmp\/pow-wallet-check\.[a-zA-Z0-9]+\/socket$/u);
  assert.equal(realpathSync(socket), socket);
  const parent = statSync(dirname(socket));
  assert.equal(parent.uid, process.getuid());
  assert.equal(parent.mode & 0o777, 0o700);
  assert.ok(statSync(join(socket, ".s.PGSQL.55431")).isSocket());
  const pool = new pg.Pool({
    host: socket, port: 55431, database: "pow_wallet_fixture",
    user: userInfo().username, max: 3, connectionTimeoutMillis: 3_000,
  });
  try {
    const safe = await pool.query(
      "SELECT current_database() AS database, inet_server_addr() AS address, current_setting('listen_addresses') AS listen",
    );
    assert.deepEqual(safe.rows, [{ database: "pow_wallet_fixture", address: null, listen: "" }]);
    await pool.query(`
      CREATE SCHEMA proof_indexer;
      CREATE TABLE proof_indexer.blocks (
        network text NOT NULL, block_hash text NOT NULL, height integer NOT NULL,
        canonical boolean NOT NULL, PRIMARY KEY (network, block_hash)
      );
      CREATE TABLE proof_indexer.transactions (
        network text NOT NULL, txid text NOT NULL, status text NOT NULL,
        block_height integer NOT NULL, block_index integer NOT NULL, block_hash text NOT NULL,
        PRIMARY KEY (network, txid)
      );
      CREATE TABLE proof_indexer.events (
        event_id bigint PRIMARY KEY, network text NOT NULL, txid text NOT NULL,
        status text NOT NULL, block_height integer NOT NULL, block_index integer NOT NULL,
        op_return_vout integer NOT NULL, record_ordinal integer NOT NULL,
        protocol text NOT NULL, valid boolean NOT NULL
      );
    `);

    const height = WORK_AMO_V5_ACTIVATION_HEIGHT + 2;
    const canonical = "a".repeat(64);
    const alternate = "b".repeat(64);
    await pool.query(
      "INSERT INTO proof_indexer.blocks VALUES ('livenet',$1,$3,true), ('livenet',$2,$3,false)",
      [canonical, alternate, height],
    );
    await pool.query(`
      INSERT INTO proof_indexer.transactions
      SELECT 'livenet', lpad(i::text,64,'0'), 'confirmed', $1, i, $2
      FROM generate_series(1,20000) i
    `, [height, canonical]);
    await pool.query(`
      INSERT INTO proof_indexer.events
      SELECT i, 'livenet', lpad(i::text,64,'0'), 'confirmed', $1, i, 2, 0, 'pwt1', true
      FROM generate_series(1,20000) i
    `, [height]);

    const baseline = await auditStatement(false);
    const display = await auditStatement(true);
    const read = async (connection, expected) => {
      const full = await connection.query(baseline.sql, baseline.parameters);
      const narrowed = await connection.query(display.sql, display.parameters);
      assert.deepEqual(narrowed.rows, full.rows);
      assert.deepEqual(narrowed.rows, expected);
    };
    const explain = async (connection, statement) => (await connection.query(
      "EXPLAIN (ANALYZE, FORMAT JSON, TIMING OFF) " + statement.sql, statement.parameters,
    )).rows[0]["QUERY PLAN"][0];
    await withReadOnlySnapshot(pool, async (snapshot) => {
      await read(snapshot, []);
      const full = await explain(snapshot, baseline);
      const narrow = await explain(snapshot, display);
      assert.ok(evidenceRelationScans(full.Plan) > 0);
      assert.equal(evidenceRelationScans(narrow.Plan), 0);
      t.diagnostic("No-collision fixture (20,000 rows): original " + full["Execution Time"] +
        " ms, narrowed " + narrow["Execution Time"] + " ms");
    });

    const orphan = "c".repeat(64);
    await pool.query("INSERT INTO proof_indexer.transactions VALUES ('livenet',$1,'confirmed',$2,1,$3)",
      [orphan, height, alternate]);
    await pool.query(`
      INSERT INTO proof_indexer.events VALUES
        (20001,'livenet',$1,'confirmed',$3,1,2,0,'pwa1',true),
        (20002,'livenet',$2,'pending',$3,1,2,0,'pwt1',true),
        (20003,'livenet',$2,'confirmed',$3,1,2,0,'different-protocol',true),
        (20004,'testnet',$2,'confirmed',$3,1,2,0,'pwt1',true),
        (20005,'livenet',$2,'confirmed',$3,1,2,-1,'pwt1',true),
        (20006,'livenet',$2,'confirmed',$3,1,2,1,'pwt1',true),
        (20007,'livenet',$2,'confirmed',$3 - 3,1,2,0,'pwt1',true)
    `, [orphan, "1".padStart(64, "0"), height]);

    await withReadOnlySnapshot(pool, async (snapshot) => {
      await read(snapshot, []);
      // A concurrent writer installs a real collision, including an invalid
      // governed event. The owned snapshot still sees its opening checkpoint.
      await pool.query(`
        INSERT INTO proof_indexer.events VALUES
          (20008,'livenet',$1,'confirmed',$3,2,2,0,'pwm1',false),
          (20009,'livenet',$2,'confirmed',$3,3,2,0,'pwa1',true)
      `, ["2".padStart(64, "0"), "3".padStart(64, "0"), height]);
      await read(snapshot, []);
    });

    const duplicate = {
      block_height: height, block_index: 2, op_return_vout: 2, record_ordinal: 0,
      first_event_id: "2", second_event_id: "20008",
    };
    await withReadOnlySnapshot(pool, async (snapshot) => {
      await read(snapshot, [duplicate]);
      await pool.query(`
        UPDATE proof_indexer.blocks SET canonical = (block_hash = $1)
        WHERE network = 'livenet' AND height = $2
      `, [alternate, height]);
      await read(snapshot, [duplicate]);
    });
    await withReadOnlySnapshot(pool, (snapshot) => read(snapshot, []));
  } finally {
    await pool.end();
  }
});
