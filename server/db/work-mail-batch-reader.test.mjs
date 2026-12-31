import { checkExpandedBatchFamily } from "../../tests/fixtures/expandedBatchParent.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { transaction, batchVout, recipients, ACTOR } from "../../tests/fixtures/workMailBatch.mjs";
import { canonicalRawProtocolRecordSetFromTransaction } from "../canonical-op-return.mjs";
import { validateWorkMailBatchV1RawTransaction } from "../work-mail-batch-transaction.mjs";
import { workAmoV5CanonicalPayloadCommitment } from "../work-amo-v5.mjs";
import { WORK_MAIL_BATCH_DECLARATION_COMMITMENT_MODEL } from "../work-mail-batch-declaration.mjs";
import { assertCanonicalWorkMailBatchChild, validateWorkMailBatchProjectionEvents, verifiedWorkMailBatchEventIds as verifiedWorkMailBatchEventIdsUnkeyed } from "./work-mail-batch-reader.mjs";
import { completeWorkBatchRows, rememberCheckedWorkBatchFamilies, uncheckedWorkBatchFamilies, verifiedWorkBatchEventIds as verifiedWorkBatchEventIdsUnkeyed, withCheckedWorkBatchRows, withSharedWorkBatchEvidence, workBatchEventsSql } from "./work-batch-reader.mjs";

// The readers name each requested family with one indexed key read before
// reading its evidence. These fakes answer that read from the rows the test
// passes in, keyed by the family position each row's payload declares, and
// forward every other query unchanged to the same fake database object.
const familyKeyPools = new WeakMap();
const familyKeyed = (pool, rows) => {
  if (!pool || typeof pool.query !== "function") return pool;
  let entry = familyKeyPools.get(pool);
  if (!entry) {
    const keys = new Map(), query = pool.query;
    entry = { keys };
    pool.query = async (sql, args) => /_family_keys \*\//u.test(sql)
      ? { rows: args[1].filter(id => keys.has(Number(id))).sort((a, b) => Number(a) - Number(b))
        .map(id => ({ event_id: id, ...keys.get(Number(id)) })) }
      : query.call(pool, sql, args);
    familyKeyPools.set(pool, entry);
  }
  // A parent row declares no position of its own; it takes the one container
  // its children name in the same transaction, when that container is unique.
  const list = Array.isArray(rows) ? rows : [];
  const keyOf = row => {
    const value = row?.payload ?? {}, position = value.containerPosition ?? value.position;
    return position && { txid: value.txid ?? row?.txid, block_height: position.blockHeight,
      block_index: position.blockTransactionIndex, op_return_vout: position.protocolVout };
  };
  const containers = new Map();
  for (const row of list) {
    const key = keyOf(row);
    if (key) containers.set(key.txid, [...new Set([...(containers.get(key.txid) ?? []), JSON.stringify(key)])]);
  }
  for (const row of list) {
    const txid = row?.payload?.txid ?? row?.txid, named = containers.get(txid);
    const key = keyOf(row) ?? (named?.length === 1 ? JSON.parse(named[0]) : { txid });
    entry.keys.set(Number(row?.event_id), key);
  }
  return pool;
};
const verifiedWorkMailBatchEventIds = (pool, rows, ...rest) => verifiedWorkMailBatchEventIdsUnkeyed(familyKeyed(pool, rows), rows, ...rest);
const verifiedWorkBatchEventIds = (pool, rows, ...rest) => verifiedWorkBatchEventIdsUnkeyed(familyKeyed(pool, rows), rows, ...rest);

function fixture(count = 2) {
  const tx = transaction({ vector: recipients(count) }), vout = batchVout(tx);
  const authority = validateWorkMailBatchV1RawTransaction({ transaction: tx, protocolVout: vout });
  assert.equal(authority.valid, true);
  const { parsed: batch, mailEnvelope } = authority;
  const raw = canonicalRawProtocolRecordSetFromTransaction(tx).records;
  const wire = raw.find(row => row.protocol === "pwt1"), mail = raw.find(row => row.protocol === "pwm1");
  const position = { blockHeight: 1_000_001, blockHash: "b".repeat(64), blockTransactionIndex: 3, protocolVout: vout, recordOrdinal: 0 };
  const chain = { model: "canonical-work-amo-raw-transition-chain-sha256-v1", payloadBytes: 100, sha256: "c".repeat(64) };
  const batchPayloadCommitment = workAmoV5CanonicalPayloadCommitment({ payload: wire.message });
  const derived = batch.recipients.map((recipient, index) => ({ ...recipient, senderAddress: ACTOR, tokenId: batch.tokenId,
    amountStorageModel: "work-subatoms-v2", amountVersion: "mailbatch1", transferVersion: "mailbatch1", batchRecipientIndex: index,
    batchRecipientCount: batch.recipientCount, batchTotalAmountSubatoms: batch.totalAmountSubatoms, batchPayloadCommitment, mailEnvelope,
    kind: "token-transfer", paidSats: 0, registryMutationFeeSats: 0, chargesTransactionFee: false, claimsEconomicOutputs: false,
    economicDelta: false, rawCandidate: false, containerPosition: position, projectionPosition: { ...position, recordOrdinal: index + 1 },
    parentTransitionChainCommitmentAfter: chain, derivedId: `${tx.txid}:${position.blockHeight}:3:${vout}:${index+1}`, derivedIndex: index }));
  const output = { amountSubatoms: batch.totalAmountSubatoms, totalAmountSubatoms: batch.totalAmountSubatoms,
    recipientCount: batch.recipientCount, recipients: batch.recipients, batchPayloadCommitment, batchRegistryPaymentSats: 546, mailEnvelope,
    projection: { kind: "token-transfer-batch" } };
  const parentRecord = { derived, protocol: "pwt1", rawCandidate: true, outcome: { kind: "pwt1-valid", semanticKind: "token-transfer-batch", valid: true },
    output, position, txid: tx.txid, transitionChainCommitmentAfter: chain, rawWitness: { rawRecordParts: wire.rawRecordParts } };
  const parent = { kind: "token-transfer-batch", protocol: "pwt1", valid: true, confirmed: true, _workAmoV5ReplayBound: true,
    workAmoV5RawCandidate: true, payload: wire.message, senderAddress: ACTOR, txid: tx.txid, tokenId: batch.tokenId,
    amountVersion: "mailbatch1", transferVersion: "mailbatch1", paidSats: 546, mailEnvelope, workAmoV5ReplayOutput: output };
  const children = derived.map(descriptor => ({ ...descriptor, position: descriptor.projectionPosition, derived: true,
    txid: tx.txid, protocol: "pwt1", valid: true, confirmed: true, _workAmoV5ReplayBound: true, workAmoV5RawCandidate: false,
    workAmoV5ReplayOutcome: { kind: "pwt1-valid", valid: true }, workAmoV5ReplayRawWitness: {
      model: "canonical-work-amo-v5-derived-child-v1", descriptor, parentPosition: position, parentProtocol: "pwt1" } }));
  const mailRecord = { txid: tx.txid, protocol: "pwm1", rawCandidate: true, outcome: { valid: true, semanticKind: "mail" },
    position: { ...position, protocolVout: mail.protocolVout }, rawWitness: { rawRecordParts: mail.rawRecordParts },
    output: { recipients: mailEnvelope.recipients.map(({ recipientAddress, amountSats, vout }) => ({ address: recipientAddress, amountSats, outputSats: amountSats, vout })) } };
  const activationContext = { activationHeight: 1_000_001, declaration: { txid: "a".repeat(64), blockHash: "d".repeat(64),
    blockHeight: 1_000_000, blockTransactionIndex: 1, protocolVout: 1, recordOrdinal: 0, registryPaymentVout: 2 },
    evidenceCommitment: { model: WORK_MAIL_BATCH_DECLARATION_COMMITMENT_MODEL, payloadBytes: 1, sha256: "e".repeat(64) } };
  return { transaction: tx, parent, children, parentRecord, mailRecord, activationContext };
}

function readerFixture(count = 2) {
  const f = fixture(count);
  const evidence = { parent_event_id: "10", parent_payload: f.parent, parent_records: [f.parentRecord], mail_records: [f.mailRecord],
    transaction: f.transaction, carrier_output: f.transaction.vout[batchVout(f.transaction)], activation_context: f.activationContext,
    siblings: f.children.map((payload, index) => ({ event_id: String(11 + index), payload, position: payload.position })) };
  // PostgreSQL JSON has distinct nested objects, even where the fixture builder
  // reused an object. Do not hide repeated work behind reference equality.
  return JSON.parse(JSON.stringify({ evidence, requested: [
    { event_id: 10, payload: f.parent }, ...f.children.map((payload, index) => ({ event_id: 11 + index, payload })),
  ] }));
}

async function measuredReader() {
  const url = new URL("./work-mail-batch-reader.mjs", import.meta.url);
  const source = readFileSync(url, "utf8")
    .replace(/from "(\.[^"]+)"/gu, (_match, path) => `from ${JSON.stringify(new URL(path, url).href)}`)
    .replace("parseWorkMailBatchPayload,", "parseWorkMailBatchPayload as originalParseWorkMailBatchPayload,") + `
      let countedMailBatchParses = 0;
      function parseWorkMailBatchPayload(...args) { countedMailBatchParses++; return originalParseWorkMailBatchPayload(...args); }
      export function mailBatchParseCount() { return countedMailBatchParses; }
    `;
  // Import into the same realm so deep equality retains its real prototype
  // checks for the PWM recipient objects constructed inside the implementation.
  const measured = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);
  return { reader: measured.verifiedWorkMailBatchEventIds, counts: { get parses() { return measured.mailBatchParseCount(); } } };
}

test("sealed Mail attachments bind the exact PWM parent, ordered payments and every WORK child", () => {
  assert.equal(validateWorkMailBatchProjectionEvents(fixture()).valid, true);
  for (const mutate of [ f => f.children.pop(), f => f.children.push(f.children[0]),
    f => { f.children[0].amountSubatoms = "1"; }, f => { f.children[0].paidSats = 546; },
    f => { f.children[0].mailEnvelope = {}; }, f => { f.mailRecord.outcome.valid = false; },
    f => { f.mailRecord.position.protocolVout++; }, f => { f.mailRecord.rawWitness.rawRecordParts[0].text += "different"; },
    f => { f.parentRecord.rawWitness.rawRecordParts[0].text += "different"; },
    f => { f.mailRecord.output.recipients.pop(); }, f => { f.activationContext = null; },
    f => { f.children[1].parentTransitionChainCommitmentAfter = { ...f.children[1].parentTransitionChainCommitmentAfter, sha256: "f".repeat(64) }; } ]) {
    const f = structuredClone(fixture()); mutate(f); assert.equal(validateWorkMailBatchProjectionEvents(f).valid, false, String(mutate));
  }
});

test("reader checks the complete accepted set even when a page requests only one recipient", async () => {
  const f = fixture();
  const evidence = { parent_event_id: "10", parent_payload: f.parent, parent_records: [f.parentRecord], mail_records: [f.mailRecord],
    transaction: f.transaction, carrier_output: f.transaction.vout[batchVout(f.transaction)], activation_context: f.activationContext,
    siblings: f.children.map((payload, index) => ({ event_id: String(11 + index), payload, position: payload.position })) };
  const pool = data => ({ query: async (sql, params) => {
    assert.match(sql, /canonical_work_mail_batch_parent_evidence/u); assert.match(sql, /transition.complete = true/u);
    assert.match(sql, /block.canonical = true/u); assert.match(sql, /workMailBatchV1/u); assert.equal(params[0], "livenet");
    return { rows: data };
  } });
  const requested = [{ event_id: 11, payload: f.children[0] }];
  assert.deepEqual([...await verifiedWorkMailBatchEventIds(pool([evidence]), requested)], [11]);
  const missing = structuredClone(evidence); missing.siblings.pop();
  await assert.rejects(() => verifiedWorkMailBatchEventIds(pool([missing]), requested));
  await assert.rejects(() => verifiedWorkMailBatchEventIds(pool([]), requested));
  await assert.rejects(() => verifiedWorkMailBatchEventIds(pool([evidence]), requested, "testnet"));
  assert.deepEqual([...await verifiedWorkMailBatchEventIds(pool([]), [{ payload: { transferVersion: "batch1" } }])], []);
});

test("a maximum Mail batch qualifies each independent carrier envelope once across all read chunks", async () => {
  const { evidence, requested } = readerFixture(256);
  const { reader, counts } = await measuredReader();
  let queries = 0;
  const result = await reader(familyKeyed({ query: async (_sql, params) => {
    queries++; assert.deepEqual(params[1], [10], "one id names the whole family");
    return { rows: [evidence] };
  } }, requested), requested);
  assert.equal(result.size, 257);
  assert.equal(queries, 1, "complete family evidence is not reread for later requested children");
  assert.equal(counts.parses, 2, "the transaction and relational carrier envelopes are each parsed once");
});

test("cached later-chunk Mail requests still require exact payloads and unique identities", async () => {
  const { evidence, requested } = readerFixture(128);
  let queries = 0;
  const pool = { query: async () => { queries++; return { rows: [evidence] }; } };
  const changed = JSON.parse(JSON.stringify(requested));
  changed.at(-1).payload.amountSubatoms = "1";
  await assert.rejects(() => verifiedWorkMailBatchEventIds(pool, changed), /read differs/u);
  assert.equal(queries, 1);
  queries = 0;
  await assert.rejects(() => verifiedWorkMailBatchEventIds(pool, [...requested, requested[0]]), /unique event identity/u);
  assert.equal(queries, 0, "a duplicate across chunks must fail before any family reuse");
});

test("Mail family reuse never crosses calls or replaces relational position and PWM authority checks", async () => {
  const { evidence, requested } = readerFixture(3);
  let queries = 0, current = evidence;
  const pool = { query: async () => { queries++; return { rows: [current] }; } };
  await verifiedWorkMailBatchEventIds(pool, [requested[1]]);
  for (const mutate of [
    row => { row.siblings.at(-1).position.recordOrdinal++; },
    row => { row.mail_records[0].outcome.valid = false; },
    row => { row.activation_context = null; },
    row => { row.siblings.at(-1).payload.mailEnvelope.recipients[0].amountSats = "1"; },
    row => { row.siblings.at(-1).event_id = row.siblings[0].event_id; },
  ]) {
    current = JSON.parse(JSON.stringify(evidence)); mutate(current);
    await assert.rejects(() => verifiedWorkMailBatchEventIds(pool, [requested[1]]), undefined, String(mutate));
  }
  assert.equal(queries, 6, "each read reloads and qualifies its full off-page family");
});

test("the standalone Mail child assertion fully revalidates parent and carrier evidence", () => {
  const { evidence, requested } = readerFixture();
  const child = requested[1].payload;
  assert.equal(assertCanonicalWorkMailBatchChild(child, { ...evidence, child_position: evidence.siblings[0].position }), true);
  for (const mutate of [
    row => { row.parent_payload.workAmoV5ReplayOutput.recipientCount++; },
    row => { row.parent_records[0].output.recipients[1].amountSubatoms = "1"; },
    row => { row.parent_records[0].transitionChainCommitmentAfter.sha256 = "invalid"; },
    row => { row.carrier_output = { scriptpubkey: "6a", value: "0" }; },
  ]) {
    const changed = JSON.parse(JSON.stringify(evidence)); mutate(changed);
    assert.throws(() => assertCanonicalWorkMailBatchChild(child, { ...changed, child_position: changed.siblings[0].position }));
  }
});

test("address Mail reader refuses a retained parent when every child row is missing", async () => {
  const source = readFileSync(new URL("./proof-index-reader.mjs", import.meta.url), "utf8");
  const start = source.indexOf("export async function proofIndexAddressMailPayload(");
  const end = source.indexOf("\nasync function notificationAdditiveDnsMatches(", start);
  assert.ok(start >= 0 && end > start);
  let calls = 0, renders = 0;
  const pool = { async query(sql) {
    calls++;
    if (sql.includes("/* canonical_work_attachments */")) return { rows: [] };
    assert.match(sql, /canonical_work_mail_batch_parents AS/u);
    assert.match(sql, /parent\.kind = 'token-transfer-batch'/u);
    assert.match(sql, /canonical_work_mail_batch_parents\.parent_candidates AS mail_batch_parents/u);
    return { rows: [{ mail_batch_parents: [{ event_id: 10 }] }] };
  } };
  const read = new vm.Script(`${source.slice(start, end).replace(/^export /u, "")}\nproofIndexAddressMailPayload`)
    .runInContext(vm.createContext({ proofIndexPool: () => pool, normalizedAddress: value => value, workBatchEventsSql,
      WORK_AMO_V5_ACTIVATION_HEIGHT: 948000, ADDRESS_MAIL_EVENT_KINDS: ["mail", "reply", "file"],
      WORK_TOKEN_ID: fixture().parent.tokenId, verifiedWorkMailBatchEventIds,
      addressMailRowPayloads: () => { renders++; return []; } }));
  await assert.rejects(() => read("livenet", ACTOR), /row has no accepted parent/u);
  assert.equal(calls, 2);
  assert.equal(renders, 0, "unqualified parent cannot become Mail without its accepted WORK set");
});

test("expanded native generations bind one complete immutable batch family", async () => {
  const { evidence, requested } = readerFixture();
  await checkExpandedBatchFamily(verifiedWorkMailBatchEventIds, evidence, requested);
});

test("one canonical summary build reads each Mail family once and still compares both readers' rows", async () => {
  const { evidence, requested } = readerFixture(3);
  let queries = 0;
  const pool = { query: async () => { queries++; return { rows: [structuredClone(evidence)] }; } };
  const [first, second] = await withSharedWorkBatchEvidence(() => Promise.all([
    verifiedWorkMailBatchEventIds(pool, requested), verifiedWorkMailBatchEventIds(pool, structuredClone(requested).reverse())]));
  assert.equal(queries, 1);
  assert.deepEqual([...first].sort(), [...second].sort());
  assert.equal(first.size, requested.length);
  const changed = structuredClone(requested); changed[2].payload.amountSubatoms = "999";
  await withSharedWorkBatchEvidence(async () => {
    await verifiedWorkMailBatchEventIds(pool, requested);
    await assert.rejects(() => verifiedWorkMailBatchEventIds(pool, changed), /read differs from its accepted parent/u);
  });
});

test("Mail evidence a caller owns is read once and still compared", async () => {
  const { evidence, requested } = readerFixture(2);
  const owned = new Map();
  const alone = await verifiedWorkMailBatchEventIds({ query: async () => ({ rows: [structuredClone(evidence)] }) }, requested, "livenet", owned);
  const later = { query: async () => { throw new Error("read again"); } };
  assert.deepEqual(await verifiedWorkMailBatchEventIds(later, requested, "livenet", owned), alone);
  const changed = structuredClone(requested); changed[1].payload.amountSubatoms = "999";
  await assert.rejects(() => verifiedWorkMailBatchEventIds(later, changed, "livenet", owned), /read differs from its accepted parent/u);
});

test("ordinary and Mail batch evidence never mix, even when event ids coincide", async () => {
  const { evidence, requested } = readerFixture(2);
  const ordinary = structuredClone(requested).map(row => ({ ...row, payload: { ...row.payload, transferVersion: "batch1", amountVersion: "batch1" } }));
  let queries = 0;
  const pool = { query: async sql => {
    queries++;
    if (/canonical_work_mail_batch_parent_evidence/u.test(sql)) return { rows: [structuredClone(evidence)] };
    throw new Error("ordinary evidence unavailable");
  } };
  await withSharedWorkBatchEvidence(async () => {
    await assert.rejects(() => verifiedWorkBatchEventIds(pool, ordinary, "livenet"), /ordinary evidence unavailable/u);
    assert.equal((await verifiedWorkMailBatchEventIds(pool, requested)).size, requested.length);
    await assert.rejects(() => verifiedWorkBatchEventIds(pool, ordinary, "livenet"), /ordinary evidence unavailable/u);
  });
  assert.equal(queries, 3);
});

test("the family key read selects exactly the rows the evidence read names, in id order", async () => {
  const { evidence, requested } = readerFixture(2);
  const f = { evidence, rows: requested };
  const sql = {};
  const pool = familyKeyed({ query: async text => {
    sql.evidence = text;
    return { rows: [structuredClone(f.evidence)] };
  } }, f.rows);
  const keyed = pool.query;
  pool.query = async (text, args) => { if (/_family_keys \*\//u.test(text)) sql.key = text; return keyed(text, args); };
  await verifiedWorkMailBatchEventIdsUnkeyed(pool, f.rows);
  const squash = text => text.replace(/\s+/gu, " ").trim();
  const keyWhere = sql.key.match(/WHERE ([\s\S]*?)ORDER BY/u)[1];
  const parents = sql.evidence.match(/requested_parents AS MATERIALIZED \(([\s\S]*?)\n      \)/u)[1];
  assert.equal(squash(keyWhere), squash(parents.match(/WHERE ([\s\S]*)$/u)[1]));
  assert.match(sql.key, /ORDER BY child\.event_id\s*$/u);
});

// Row versions only exist in PostgreSQL. Run with an empty disposable database:
// POW_TEST_DATABASE_URL=postgres://... node --test server/db/work-mail-batch-reader.test.mjs
test("PostgreSQL: a checked family is remembered until a row behind it changes, and its short rows come back whole",
  { skip: !process.env.POW_TEST_DATABASE_URL }, async () => {
    const { default: pg } = await import("pg");
    const client = new pg.Client({ connectionString: process.env.POW_TEST_DATABASE_URL });
    await client.connect();
    try {
      await client.query(`BEGIN; CREATE SCHEMA proof_indexer;
        CREATE TABLE proof_indexer.meta (key text PRIMARY KEY, value jsonb NOT NULL, updated_at timestamptz);
        CREATE TABLE proof_indexer.events (event_id bigint PRIMARY KEY, network text, txid text, block_height int, block_index int,
          op_return_vout int, record_ordinal int, protocol text, kind text, status text, valid boolean, payload jsonb);
        CREATE TABLE proof_indexer.transactions (network text, txid text, raw_tx jsonb);
        CREATE TABLE proof_indexer.blocks (network text, height int, block_hash text, canonical boolean);
        CREATE TABLE proof_indexer.work_amo_block_transitions (network text, block_height int, block_hash text, payload jsonb)`);
      // The largest rows of the first family are given in short form; the second one is too small for it.
      const families = [readerFixture(200), readerFixture(3)].map(({ evidence: { parent_payload: parent, parent_records: [{ derived }], siblings } }, family) => {
        const txid = String(family + 1).repeat(64);
        parent.derived = derived;
        parent.workAmoV5ReplayOutput.projection.derived = derived;
        for (const { payload } of siblings) payload.workAmoV5ReplayOutput = { projection: { ...payload.workAmoV5ReplayRawWitness.descriptor, derived: true } };
        return { height: 10 + family, rows: [parent, ...siblings.map(({ payload }) => payload)].map((payload, ordinal) =>
          ({ id: 1000 * (family + 1) + ordinal, ordinal, payload: { ...payload, txid } })), txid };
      });
      for (const { height, rows, txid } of families) {
        for (const { id, ordinal, payload } of rows) {
          await client.query("INSERT INTO proof_indexer.events VALUES ($1,'livenet',$2,$3,0,2,$4,'pwt1',$5,'confirmed',true,$6)",
            [id, txid, height, ordinal, payload.kind, payload]);
        }
        await client.query("INSERT INTO proof_indexer.transactions VALUES ('livenet',$1,'{}')", [txid]);
        await client.query("INSERT INTO proof_indexer.blocks VALUES ('livenet',$1,'main',true)", [height]);
        await client.query("INSERT INTO proof_indexer.work_amo_block_transitions VALUES ('livenet',$1,'main','{}')", [height]);
      }
      const whole = async () => (await client.query("SELECT payload FROM proof_indexer.events ORDER BY event_id")).rows.map(({ payload }) => JSON.stringify(payload));
      const page = async () => (await client.query(`SELECT event_id, short_payload AS payload, row_version,
        read_payload = short_payload AS read_short FROM ${workBatchEventsSql("e")} ORDER BY event_id`)).rows;
      // How many rows a condition can read in short form.
      const short = async () => (await page()).filter(({ read_short: isShort }) => isShort).length;
      const unchecked = async () => (await uncheckedWorkBatchFamilies(client, "livenet")).map(({ event_id: id }) => Number(id));
      // Reads every row, and returns how many of them had to pass the complete check.
      const read = async () => {
        const rows = await page(), complete = await whole();
        for (const [index, { event_id: id, payload }] of rows.entries()) {
          const { length } = JSON.stringify(payload), whole = complete[index].length;
          assert.ok(Number(id) < 2000 ? length < whole / 4 : length === whole, `row ${id} has ${length} of ${whole}`);
        }
        const evidence = new Map();
        let checked = 0;
        const verified = await withCheckedWorkBatchRows(client, "livenet", rows, evidence, async rest => {
          checked += rest.length;
          return rest.map(row => Number(row.event_id));
        });
        assert.deepEqual(rows.map(({ payload }) => JSON.stringify(payload)), complete);
        assert.equal(verified.size, rows.length);
        assert.equal(evidence.size, rows.length - checked);
        return checked;
      };
      const evidence = new Map(families.flatMap(({ rows }) => rows).map(({ id, payload }) => [id, payload]));
      assert.equal(await read(), 205);
      assert.equal(await short(), 4);
      const found = await uncheckedWorkBatchFamilies(client, "livenet");
      assert.deepEqual(found.map(({ event_id: id, payload }) => [Number(id), payload.transferVersion]), [[1000, "mailbatch1"], [2000, "mailbatch1"]]);

      // Only a family whose rows all repeat one Mail envelope is remembered.
      const differing = new Map(evidence), last = differing.get(1200);
      differing.set(1200, { ...last, mailEnvelope: { ...last.mailEnvelope, subject: "other" } });
      await rememberCheckedWorkBatchFamilies(client, found, differing);
      assert.deepEqual(await unchecked(), [1000]);
      assert.equal(await read(), 201);
      await rememberCheckedWorkBatchFamilies(client, found, evidence);
      assert.deepEqual(await unchecked(), []);
      assert.equal(await read(), 0);
      assert.equal(await short(), 205);
      // A remembered family has the short form of its large rows ready, for exactly the stored rows and this code.
      const ready = "key LIKE 'workBatchRow:livenet:%'", shown = async () => (await page()).filter(({ payload }) => payload.ready).length;
      assert.deepEqual((await client.query(`SELECT count(*)::int AS rows, min(key) AS first FROM proof_indexer.meta WHERE ${ready}`)).rows, [{ first: "workBatchRow:livenet:1000", rows: 201 }]);
      for (const [change, rows] of [["value->>'version' <> ''", 201], ["jsonb_typeof(jsonb_set(value, '{version}', '\"0:(0,1)\"')) = ''", 0]]) {
        await client.query("SAVEPOINT marked");
        await client.query(`UPDATE proof_indexer.meta SET value = jsonb_set(value, '{payload,ready}', 'true') WHERE ${ready} AND ${change}`);
        assert.equal(await shown(), rows);
        for (const field of ["code", "version"]) {
          await client.query(`UPDATE proof_indexer.meta SET value = jsonb_set(value, '{${field}}', '"other"') WHERE key = 'workBatchRow:livenet:1007'`);
          assert.equal(await shown(), Math.max(0, rows - 1));
        }
        await client.query("ROLLBACK TO marked");
      }
      const [child] = (await page()).slice(1);
      assert.deepEqual([...await withCheckedWorkBatchRows(client, "livenet", [child], null, () => assert.fail("checked again"))], [1001]);
      assert.deepEqual(child.payload, evidence.get(1001));

      const after = async (sql, asked) => {
        await client.query("SAVEPOINT change");
        await client.query(sql);
        assert.deepEqual(await unchecked(), asked ? [1000] : [], sql);
        const rows = Number((await client.query("SELECT count(*) FROM proof_indexer.events WHERE block_height = 10")).rows[0].count);
        assert.equal(await read(), asked ? rows : 0, sql);
        await client.query("ROLLBACK TO change");
      };
      for (const sql of [
        "UPDATE proof_indexer.events SET payload = payload WHERE event_id = 1200",
        "DELETE FROM proof_indexer.events WHERE event_id = 1200",
        `INSERT INTO proof_indexer.events SELECT 1201, network, txid, block_height, block_index, op_return_vout, 201, protocol, kind, status, valid, payload
          FROM proof_indexer.events WHERE event_id = 1200`,
        `UPDATE proof_indexer.transactions SET raw_tx = '{}' WHERE txid = '${"1".repeat(64)}'`,
        "UPDATE proof_indexer.blocks SET canonical = false WHERE height = 10",
        "INSERT INTO proof_indexer.blocks VALUES ('livenet',10,'fork',false)",
        "UPDATE proof_indexer.work_amo_block_transitions SET payload = '{\"x\":1}' WHERE block_height = 10",
        "DELETE FROM proof_indexer.work_amo_block_transitions WHERE block_height = 10",
        "UPDATE proof_indexer.meta SET value = jsonb_set(value, '{code}', '\"other\"') WHERE key LIKE '%:1%'",
      ]) await after(sql, true);
      for (const sql of ["INSERT INTO proof_indexer.blocks VALUES ('livenet',12,'main',true)",
        "UPDATE proof_indexer.meta SET updated_at = now()"]) await after(sql, false);

      // Only confirmed rows reach the checks, so a waiting batch comes whole from the start.
      await client.query("SAVEPOINT waiting");
      await client.query("UPDATE proof_indexer.events SET status = 'pending' WHERE block_height = 10");
      assert.deepEqual((await page()).map(({ payload }) => JSON.stringify(payload)), await whole());
      await client.query("ROLLBACK TO waiting");
      // A reader completes a short row that it has not checked.
      const left = await page();
      await completeWorkBatchRows(client, "livenet", left);
      assert.deepEqual(left.map(({ payload }) => JSON.stringify(payload)), await whole());

      // A short row that is no longer the stored one is never completed from it.
      const old = await page();
      await client.query("UPDATE proof_indexer.events SET payload = payload || '{\"x\":1}' WHERE event_id = 1005");
      await assert.rejects(withCheckedWorkBatchRows(client, "livenet", old, null, () => assert.fail("checked")), /changed while they were read/u);
    } finally {
      await client.query("ROLLBACK").catch(() => {});
      await client.end();
    }
  });
