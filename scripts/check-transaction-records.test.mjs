import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Session } from "node:inspector/promises";
import { createRequire } from "node:module";
import test from "node:test";
import * as bitcoin from "bitcoinjs-lib";
import ts from "typescript";
import { materializeReplay } from "../deploy/amo-expanded-liquidity-replay/records.mjs";
import { normalizeExpandedLiquidityPins } from "../server/work-amo-expanded-liquidity.mjs";
import { qualifyBoostPaidActions } from "../server/boost-projection.mjs";
import { jobsCandidateParts } from "../server/jobs.mjs";
import { payCandidateParts } from "../server/pay.mjs";
import {
  normalizeWorkAmoV5RawIdState, projectWorkAmoV5RawEvents, workAmoV5RawIdStateCommitment, workAmoV5ReplayRecordsWithDerived,
} from "../server/work-amo-v5-raw.mjs";
import {
  assignWorkAmoV5EconomicOutputs, decodeWorkAmoV5CanonicalBase64UrlJsonObject, WORK_AMO_V5_DNS_REGISTRY_ADDRESS,
  WORK_AMO_V5_ID_REGISTRY_ADDRESS, WORK_AMO_V5_TOKEN_INDEX_ADDRESS, workAmoV5PaymentClaims,
} from "../server/work-amo-v5.mjs";
import { WORK_AMO_V8_AUTH_VERSION, WORK_AMO_V8_MODELS } from "../server/work-amo-v8.mjs";
import { WORK_TOKEN_ID } from "../server/work-units.mjs";
import { buildWorkBatchPayload } from "../src/shared/protocol/workBatch.mjs";
import { createOwnerOutputCommitmentFixture, signOwnerOutputCommitmentPsbt } from "../tests/fixtures/ownerOutputCommitment.mjs";
import { ACTOR, carrier, FEE, hydrated, recipients, REGISTRY, script, transaction as workMail } from "../tests/fixtures/workMailBatch.mjs";
import { ACTIVE, HEIGHT, replay } from "../tests/fixtures/workMailBatchReplay.mjs";

// Every governed record of a sealed block gets exactly one stored row, at its
// own place and with the replay's own verdict. These tests run the raw replay,
// the API's verifier answers and the indexer's preparation, binding, event
// store and coverage check as they are. Only the HTTP read, the database and
// the writers of the transaction and projection tables are replaced.

// Runs named functions of a file with every helper and constant they use,
// without starting the file itself. A stub replaces the file's own name.
async function load(path, names, stubs = {}) {
  const url = new URL(path, import.meta.url);
  const file = ts.createSourceFile(path, readFileSync(url, "utf8"), ts.ScriptTarget.Latest, true);
  const declared = new Map(), imported = new Map();
  for (const node of file.statements) {
    if (ts.isImportDeclaration(node)) {
      const from = node.moduleSpecifier.text, { name, namedBindings } = node.importClause ?? {};
      if (name) imported.set(name.text, [from, "default"]);
      if (namedBindings?.name) imported.set(namedBindings.name.text, [from]);
      for (const item of namedBindings?.elements ?? []) {
        imported.set(item.name.text, [from, (item.propertyName ?? item.name).text]);
      }
    } else if (ts.isFunctionDeclaration(node)) {
      declared.set(node.name.text, node);
    } else if (ts.isVariableStatement(node)) {
      for (const item of node.declarationList.declarations) declared.set(item.name.getText(file), node);
    }
  }
  const bindings = { ...stubs }, statements = new Set();
  const seen = new Set(Object.keys(stubs)), queue = [...names];
  const use = (node) => {
    const names = node.parent?.name === node && !ts.isShorthandPropertyAssignment(node.parent);
    if (ts.isIdentifier(node) && !names) queue.push(node.text);
    ts.forEachChild(node, use);
  };
  while (queue.length) {
    const name = queue.pop();
    if (seen.has(name)) continue;
    seen.add(name);
    if (declared.has(name)) {
      statements.add(declared.get(name));
      use(declared.get(name));
    } else if (imported.has(name)) {
      const [from, member] = imported.get(name);
      const module = await import(from.startsWith(".") ? new URL(from, url) : from);
      bindings[name] = member ? module[member] : module;
    }
  }
  const code = [...statements].sort((left, right) => left.pos - right.pos)
    .map((node) => node.getText(file).replace(/^export\s+/u, "")).join("\n");
  return new Function(...Object.keys(bindings), `${code}\nreturn { ${names.join(", ")} };`)(...Object.values(bindings));
}

const unused = (...names) => Object.fromEntries(names.map((name) => [name, () => {
  throw new Error(`${name} has no part in a sealed block.`);
}]));
let sealed, requests, insertFailure = () => null;
// What Core knows of the blocks before this one.
function coreAnswer(method, id) {
  for (let block = sealed.previous; block; block = block.previous) {
    const { blockHash, blockHeight } = block.transition, raw = block.rawTransactions.find(({ txid }) => txid === id);
    const result = method === "getrawtransaction" ? raw && { ...raw, blockhash: blockHash, confirmations: 1 }
      : method === "getblockheader" ? id === blockHash && { height: blockHeight }
      : method === "getblockhash" && id === blockHeight && blockHash;
    if (result) return { ok: true, result };
  }
  return { ok: false, error: { code: -5 } };
}
const api = await load("../server/proof-api.mjs", [
  "cachedInternalVerifierState", "idVerifierPayload", "pruneInternalVerifierStateCache", "storedWorkAmoV5ReplayRecords", "storedWorkAmoV5Traces",
  "storedWorkAmoV5WorkProjection", "tokenVerifierPayload",
], {
  ...unused("currentProofIndexTokenPayloadForRead", "idVerifierPendingDuplicateEvidence", "idVerifierStateBundle",
    "pendingCoreWorkMarketplaceVerifierContext", "tokenPayload", "workTokenPayload", "workTokenStateWithDeltaTransactions"),
  bitcoinRpc: async (method, [id]) => coreAnswer(method, id),
  pendingWorkMintSupplyCapVerifierPayload: async () => null,
  canonicalVerifierContextFromCheckpoint: async () => sealed.context,
  cachedWorkAmoV5BlockProjection: async () => sealed.projection,
});
const indexer = await load("./backfill-proof-indexer.mjs", [
  "bindPreparedTransactionsToWorkAmoV5Replay", "persistPreparedProtocolItems", "preparedProtocolItemsForTx",
  "protocolMessagesFromTx", "storedCodeCandidateEventClosure", "storedJobsCandidateEventClosure",
  "storedPayCandidateEventClosure", "transactionVersion", "withOneTransitionRead", "workAmoV5CanonicalBlockEventSet",
], {
  admitIndexedLinkedArticle: async () => {},
  readJson: async (requested) => {
    const url = new URL(requested), { searchParams } = url;
    const [, verifier] = /^\/api\/v1\/internal\/(token|id)-verifier$/u.exec(url.pathname);
    const options = { blockHash: searchParams.get("blockHash"), blockHeight: Number(searchParams.get("blockHeight")),
      previousBlockHash: searchParams.get("previousBlockHash"), requireConfirmed: true };
    const txid = searchParams.get("txid"), credit = searchParams.get("asset");
    requests.push([verifier, txid, credit]);
    return json(await (verifier === "id" ? api.idVerifierPayload("livenet", txid, options)
      : api.tokenVerifierPayload("livenet", credit, txid, options)));
  },
  upsertProjection: async () => {},
  upsertTransaction: async (client, item) => ({ confirmed: true, blockHeight: item.blockHeight, blockIndex: item.blockIndex,
    blockTime: item.blockTime }),
});

const json = (value) => JSON.parse(JSON.stringify(value));
const encode = (text) => Buffer.from(typeof text === "string" ? text : JSON.stringify(text)).toString("base64url");
const hash = (label) => Buffer.from(bitcoin.crypto.sha256(Buffer.from(label))).toString("hex");
const PEER = recipients(1)[0].recipientAddress;
const TICKET = 546;
const sellerPublicKey = Buffer.from(bitcoin.script.decompile(bitcoin.Transaction.fromHex(
  createOwnerOutputCommitmentFixture().transactionEvidence.rawTransactionHex).ins[0].script)[1]).toString("hex");
const expandedLiquidity = normalizeExpandedLiquidityPins({ ...ACTIVE.declaration, txid: hash("declaration"),
  firstEligibleBlockOffset: 1, firstEligibleTransactionIndex: 1 });

// A transaction of one sender. An output is a record's text or [address, value].
// A List's transaction spends its sale ticket.
function transaction(name, outputs, spent) {
  const tx = new bitcoin.Transaction();
  tx.version = 2;
  if (spent) tx.addInput(Buffer.from(spent.tx.txid, "hex").reverse(), 2);
  else tx.addInput(Buffer.from(hash(name), "hex"), 0);
  let paid = FEE;
  for (const output of outputs) {
    const [address, value] = typeof output === "string" ? [null, 0] : output;
    tx.addOutput(address ? script(address) : carrier(output), BigInt(value));
    paid += value;
  }
  const prevout = { scriptpubkey: Buffer.from(script(ACTOR)).toString("hex"), value: String(paid) };
  return { name, tx: { ...hydrated(tx, [prevout]), feeSats: String(FEE) } };
}

const coreOutput = ({ scriptpubkey, value }) => {
  const output = Buffer.from(scriptpubkey, "hex");
  return { value: Number(value) / 1e8, scriptPubKey: { hex: scriptpubkey, asm: bitcoin.script.toASM(output),
    ...(output[0] === bitcoin.opcodes.OP_RETURN ? { type: "nulldata" } : { address: bitcoin.address.fromOutputScript(output) }) } };
};
const readerOutput = ({ scriptpubkey, value }) => {
  const output = Buffer.from(scriptpubkey, "hex");
  return { scriptpubkey, value: Number(value), scriptpubkey_asm: bitcoin.script.toASM(output),
    ...(output[0] === bitcoin.opcodes.OP_RETURN ? { scriptpubkey_type: "op_return" }
      : { scriptpubkey_address: bitcoin.address.fromOutputScript(output) }) };
};

// One sealed block after `previous`, as Core, the API and the indexer see it.
function sealBlock(actions, previous) {
  const height = previous ? previous.transition.blockHeight + 1 : HEIGHT, opening = previous?.result;
  const previousBlockHash = previous?.transition.blockHash ?? ACTIVE.declaration.blockHash;
  const result = replay(actions.map(({ tx }) => tx), { expandedLiquidity, height, ...(opening && {
    expectedPreviousBlockHash: previousBlockHash, openingEconomicState: opening.economicState, openingGenericState: opening.genericState,
    openingIdState: opening.idState, openingWorkState: opening.workState }) });
  const { replayRecords } = materializeReplay(result);
  assert.deepEqual(json(workAmoV5ReplayRecordsWithDerived(replayRecords.filter(({ rawCandidate }) => rawCandidate))), replayRecords);
  const blockHash = result.economicState.throughBlockHash;
  const transition = { blockHash, blockHeight: height, closingGenericTokenState: result.genericState, closingIdState: result.idState,
    eventCount: replayRecords.length, network: "livenet", payload: { expandedLiquidity: result.expandedLiquidity },
    protocolRecordCount: result.protocolRecordCount, rawProtocolCandidateCount: result.rawProtocolCandidateCount,
    replayRecords, transactionCount: result.transactionCount };
  return {
    actions, previous, replayRecords, result, transition,
    context: { blockHash, canonicalCoverage: true, coverageHeight: height, indexedThroughBlock: height, previousBlockHash,
      transactions: actions.map(({ tx }, index) => ({ txid: tx.txid, hex: tx.hex, _powBlockIndex: index + 1,
        status: { block_hash: blockHash, block_height: height, confirmed: true },
        vin: tx.vin.map((input) => ({ ...input, prevout: readerOutput(input.prevout) })), vout: tx.vout.map(readerOutput) })) },
    projection: { transition, workState: { ...projectWorkAmoV5RawEvents({}, result.events, result.workState),
      workAmoV5BlockTransition: transition } },
    rawTransactions: actions.map(({ tx }, index) => ({ txid: tx.txid, hex: tx.hex, height, blocktime: 1_790_000_000,
      _powBlockHash: blockHash, _powBlockIndex: index + 1, _powPreviousBlockHash: previousBlockHash,
      vin: tx.vin.map((input) => ({ ...input, prevout: coreOutput(input.prevout) })),
      vout: tx.vout.map((output, n) => ({ n, ...coreOutput(output) })) })),
  };
}

// Stores one block and runs the check that refuses it when a sealed record has
// no event, or another event than the replay's.
async function storeBlock(actions, previous) {
  sealed = sealBlock(actions, previous);
  requests = [];
  const prepared = [];
  for (const [index, rawTx] of sealed.rawTransactions.entries()) {
    const mailReplay = sealed.replayRecords.find(({ protocol, rawCandidate, txid }) =>
      protocol === "pwm1" && rawCandidate && txid === rawTx.txid);
    const messages = indexer.protocolMessagesFromTx(rawTx).map((message) =>
      mailReplay && message.prefix === "pwm1:" ? { ...message, mailReplay } : message);
    const items = await indexer.preparedProtocolItemsForTx(rawTx, messages).catch((error) => {
      throw new Error(`${actions[index].name}: ${error.message}`, { cause: error });
    });
    prepared.push({ txid: rawTx.txid, rawTx, items });
  }
  const bound = indexer.bindPreparedTransactionsToWorkAmoV5Replay(prepared, sealed.transition);
  const events = [], statements = [];
  const client = { query: async (sql, values = []) => {
    if (/^\s*(?:SAVEPOINT|ROLLBACK|RELEASE)/u.test(sql)) statements.push(sql.trim());
    if (/INSERT INTO proof_indexer\.events \(/u.test(sql)) {
      const [, eventKey, txid, protocol, kind, status, valid, errors, amount, , , , , rawPayload, payload, vout, index, ordinal] = values;
      const row = { event_key: eventKey, txid, protocol, kind, status, valid, validation_errors: errors, amount_sats: String(amount),
        block_height: sealed.transition.blockHeight, block_index: index, protocol_vout: vout, record_ordinal: ordinal, raw_payload: rawPayload,
        payload: JSON.parse(payload), raw_tx: bound.find((entry) => entry.txid === txid).rawTx, fee_sats: String(FEE) };
      const failure = insertFailure(row);
      if (failure) throw failure;
      events.push(row);
      return { rows: [{ event_id: events.length, ...row }] };
    }
    return { rows: /FROM proof_indexer\.events event_row/u.test(sql) ? events : [] };
  } };
  for (const { items } of bound) await indexer.persistPreparedProtocolItems(client, items);
  await indexer.workAmoV5CanonicalBlockEventSet(client, sealed.transition);
  return { ...sealed, events, items: bound.flatMap(({ items }) => items), statements };
}

const fee = [REGISTRY, TICKET], CREDIT = hash("credit"), LISTING = hash("listing");
const list = (at, text) => text ?? encode({ ...WORK_AMO_V8_MODELS, version: WORK_AMO_V8_AUTH_VERSION, tokenId: WORK_TOKEN_ID,
  ticker: "WORK", unitFaceProofs: 25_000, network: "livenet", nonce: `list-${at}`, buyerAddress: "", expiresAt: "",
  registryAddress: REGISTRY, sellerAddress: ACTOR, sellerPublicKey, anchorVout: at, anchorValueSats: TICKET,
  anchorSigHashType: 0x83, anchorType: "sale-ticket-v1", anchorScriptPubKey: Buffer.from(script(ACTOR)).toString("hex") });

// Kinds of records, each with its own payments. `at` is the place of its first
// output and `n` makes names and symbols unique.
const kinds = {
  "unknown credit action": () => ["pwt1:x"],
  "List with an odd number": () => [`pwt1:list5:${encode({ tokenId: WORK_TOKEN_ID, x: 0.5 })}`],
  "Seal with odd text": () => [`pwt1:seal5:${LISTING}:${encode(`{"tokenId":"${WORK_TOKEN_ID}","x":"\\ud800"}`)}`],
  "WORK List": (at) => [fee, `pwt1:list5:${list(at + 2)}`, [ACTOR, TICKET]],
  "unpaid WORK List": (at) => [`pwt1:list5:${list(at + 1)}`, [ACTOR, TICKET]],
  "WORK send": () => [fee, `pwt1:send3:${WORK_TOKEN_ID}:50000001:${PEER}`],
  "Delist of an unknown List": () => [fee, `pwt1:delist5:${LISTING}`],
  "new credit": (at, n) => [[WORK_AMO_V5_TOKEN_INDEX_ADDRESS, 546], `pwt1:create:C${n.toString(36).toUpperCase()}:1000000:1000:600:${PEER}`],
  "mint of an unknown credit": () => [[PEER, 600], `pwt1:mint:${CREDIT}:1000`],
  ID: (at, n) => [[WORK_AMO_V5_ID_REGISTRY_ADDRESS, 1000], `pwid1:r2:${encode(`id${n}`)}:${ACTOR}:${ACTOR}`],
  "unpaid ID": (at, n) => [`pwid1:r2:${encode(`unpaid${n}`)}:${ACTOR}:${ACTOR}`],
  "unknown ID action": () => ["pwid1:x"],
  name: (at, n) => [[WORK_AMO_V5_DNS_REGISTRY_ADDRESS, 1000], `pwdns1:r1:${encode(`name${n}`)}:${ACTOR}:${ACTOR}`],
  "unknown name action": () => ["pwdns1:x"],
  mail: () => [[PEER, 546], "pwm1:m:Hello"],
  "unpaid Inception memo": () => ["pwm1:m:incb"],
  "Boost post": () => [`pwb1:post:${encode({ v: 1, text: "Hello" })}`],
  "unknown Boost action": () => ["pwb1:x"],
  "unknown quote": () => ["pwa1:x"],
  "unknown Code action": () => ["pwc1:x"],
};
// A credit of the sender's own, with one mint and one List of ten. A form
// writes some of the List's terms in another way.
function ownCredit(ticker, form = {}) {
  const creation = transaction(ticker, [[WORK_AMO_V5_TOKEN_INDEX_ADDRESS, 546], `pwt1:create:${ticker}:1000000:1000:600:${PEER}`]);
  const tokenId = creation.tx.txid, mint = transaction(`${ticker} mint`, [[PEER, 600], `pwt1:mint:${tokenId}:1000`]);
  const terms = { version: "pwt-sale-v1", tokenId, ticker, amount: 10, priceSats: 5_000, network: "livenet",
    nonce: ticker, buyerAddress: "", expiresAt: "", registryAddress: PEER, sellerAddress: ACTOR, sellerPublicKey, anchorVout: 2,
    anchorValueSats: TICKET, anchorSigHashType: 0x83, anchorType: "sale-ticket-v1", anchorScriptPubKey: Buffer.from(script(ACTOR)).toString("hex"), ...form };
  return { creation, mint, terms, listed: transaction(`${ticker} List`, [[PEER, 546], `pwt1:list5:${encode(terms)}`, [ACTOR, TICKET]]) };
}
// The List's terms with the seller's signature for exactly this sale.
function sealedTerms({ listed, terms }, price = terms.priceSats) {
  const ticket = new bitcoin.Psbt();
  ticket.addInput({ hash: listed.tx.txid, index: 2, nonWitnessUtxo: Buffer.from(listed.tx.hex, "hex"), sequence: 0xffffffff, sighashType: 0x83 });
  ticket.addOutput({ script: script(ACTOR), value: BigInt(price + TICKET) });
  const [signature] = bitcoin.script.decompile(bitcoin.Psbt.fromHex(
    signOwnerOutputCommitmentPsbt(ticket.toHex(), { hashType: 0x83 })).data.inputs[0].finalScriptSig);
  return encode({ ...terms, anchorTxid: listed.tx.txid, anchorSignature: Buffer.from(signature).toString("hex") });
}

let serial = 0;
function records(...names) {
  const outputs = [];
  for (const name of names) outputs.push(...kinds[name](outputs.length, ++serial));
  return transaction(`${names.join(" + ")} ${++serial}`, outputs);
}

const place = ({ position, protocol, txid }) => [txid, position.protocolVout, position.recordOrdinal, protocol];
// One row per record of the replay, in order, with its place and its verdict.
function assertStoredOnce({ events, replayRecords }) {
  assert.deepEqual(events.map((row) => [row.txid, row.protocol_vout, row.record_ordinal, row.protocol]), replayRecords.map(place));
  for (const [index, { outcome, protocol }] of replayRecords.entries()) {
    // Boost is outside the replay's economics, which accept each of its records.
    if (protocol === "pwb1") continue;
    assert.equal(events[index].valid, outcome.valid, events[index].kind);
    if (!outcome.valid) assert.equal(events[index].payload.reasonCode, outcome.reasonCode, events[index].kind);
  }
}

test("each record of a transaction is stored once, at its own place", async () => {
  const names = Object.keys(kinds);
  assertStoredOnce(await storeBlock([
    ...names.map((name) => records(name)),
    ...names.flatMap((first) => names.map((second) => records(first, second))),
    records(...names), records(...names.toReversed()),
  ]));
});

test("refused market records keep their rows whatever stands beside them", async () => {
  const other = ownCredit("OTHER"), { creation, listed: otherList, mint } = other, otherTerms = encode(other.terms);
  const workList = records("WORK List");
  const buy = ({ tx }, terms) => `pwt1:buy5:${tx.txid}:${PEER}:${terms}`, delist = ({ tx }) => `pwt1:delist5:${tx.txid}`;
  const market = { "unpaid other Buy": [buy(otherList, otherTerms)], "unpaid other Delist": [delist(otherList)],
    "WORK Buy": [fee, [ACTOR, 25_546], buy(workList, list(2))], "unpaid WORK Buy": [buy(workList, list(2))],
    "WORK Delist": [fee, delist(workList)], "unpaid WORK Delist": [delist(workList)] };
  // Both Lists stay open: a WORK Buy or Delist is only valid alone.
  const names = Object.keys(market), rows = names.flatMap((first) => names.flatMap((second) => names.map((third) => [first, second, third])))
    .filter((row) => row.filter((name) => name.includes("WORK")).length !== 1);
  const block = await storeBlock([creation, mint, otherList, workList, ...rows.map((row) =>
    transaction(row.join(" + "), row.flatMap((name) => market[name])))]);
  assertStoredOnce(block);
  assert.deepEqual(block.events.slice(0, 4).map(({ valid }) => valid), [true, true, true, true]);
  // Each row names the List of its own record.
  for (const { payload, raw_payload: text } of block.events.slice(4)) assert.equal(payload.listingId, text.split(":")[2]);
});

test("the steps of a List have the same rows in one block as in several", async () => {
  const [bought, delisted] = [ownCredit("BOUGHT"), ownCredit("BACK")];
  const seal = (credit, name) => transaction(name, [[PEER, 546], `pwt1:seal5:${credit.listed.tx.txid}:${sealedTerms(credit)}`]);
  const steps = [bought.creation, bought.mint, delisted.creation, delisted.mint, bought.listed, delisted.listed,
    seal(bought, "first Seal"), seal(bought, "second Seal"), seal(delisted, "Seal"),
    transaction("Buy", [[PEER, 546], [ACTOR, 5_546], `pwt1:buy5:${bought.listed.tx.txid}:${ACTOR}:${sealedTerms(bought)}`], bought.listed),
    transaction("Delist", [[PEER, 546], `pwt1:delist5:${delisted.listed.tx.txid}`], delisted.listed)];
  const list = ["token-listing", true, 546], sealing = ["token-listing-sealed", true, 546], close = ["token-listing-closed", true, 546];
  const rowsOf = async (blocks) => {
    const rows = [];
    let block;
    for (const actions of blocks) {
      block = await storeBlock(actions, block);
      assertStoredOnce(block);
      rows.push(...block.events.map(({ amount_sats: amount, kind, valid }) => [kind, valid, Number(amount)]));
    }
    return rows;
  };
  for (const blocks of [[steps], [steps.slice(0, 6), steps.slice(6)], [steps.slice(0, 7), steps.slice(7)], steps.map((step) => [step])]) {
    assert.deepEqual((await rowsOf(blocks)).slice(4),
      [list, list, sealing, sealing, sealing, ["token-sale", true, 5_000], close, close], `${blocks.length} blocks`);
  }
  // The same for an ID that goes back to its owner.
  const pay = [WORK_AMO_V5_ID_REGISTRY_ADDRESS, 546], listed = transaction("ID List",
    [pay, `pwid1:list5:${encode({ ...bought.terms, version: "pwid-sale-v4", id: "steps" })}`, [ACTOR, TICKET]]);
  const idSteps = [transaction("ID", [[WORK_AMO_V5_ID_REGISTRY_ADDRESS, 1_000], `pwid1:r2:${encode("steps")}:${ACTOR}:${ACTOR}`]),
    listed, transaction("ID Delist", [pay, `pwid1:delist5:${listed.tx.txid}`], listed)];
  for (const blocks of [[idSteps], idSteps.map((step) => [step])]) {
    assert.deepEqual(await rowsOf(blocks),
      [["id-register", true, 1_000], ["id-list", true, 546], ["id-delist", true, 546]], `${blocks.length} blocks`);
  }
});

test("a later step of a List is a record of its own transaction only", async () => {
  const markets = { ID: [WORK_AMO_V5_ID_REGISTRY_ADDRESS, "pwid1", "r2", "pwid-sale-v4"],
    name: [WORK_AMO_V5_DNS_REGISTRY_ADDRESS, "pwdns1", "r1", "pwdns-sale-v1"] };
  const steps = [];
  for (const [market, [registry, prefix, register, version]] of Object.entries(markets)) {
    // What stands before a later step moves its record to another output.
    for (const before of [[], [[PEER, 700]], [[PEER, 700], [PEER, 800]], ["pwt1:x"], [[PEER, 700], "pwid1:x", "pwdns1:x"]]) {
      const id = `step${++serial}`, paid = [registry, TICKET];
      const terms = { version, id, priceSats: 5_000, nonce: id, buyerAddress: "", receiveAddress: "", expiresAt: "", sellerAddress: ACTOR,
        sellerPublicKey, anchorVout: 2, anchorValueSats: TICKET, anchorSigHashType: 0x83, anchorType: "sale-ticket-v1",
        anchorScriptPubKey: Buffer.from(script(ACTOR)).toString("hex") };
      const listed = transaction(`${market} List ${id}`, [paid, `${prefix}:list5:${encode(terms)}`, [ACTOR, TICKET]]), listing = listed.tx.txid;
      steps.push(transaction(`${market} ${id}`, [[registry, 1_000], `${prefix}:${register}:${encode(id)}:${ACTOR}:${ACTOR}`]), listed,
        transaction(`${market} Seal ${id}`, [...before, paid, `${prefix}:seal5:${listing}:${sealedTerms({ listed, terms })}`]),
        transaction(`${market} Delist ${id}`, [...before, paid, `${prefix}:delist5:${listing}`], listed));
    }
  }
  const block = await storeBlock(steps);
  assertStoredOnce(block);
  const rowsOf = ({ tx }) => block.events.filter(({ protocol, txid, valid }) => valid && txid === tx.txid && /^pw(?:id|dns)1$/u.test(protocol)).map(({ kind }) => kind);
  for (const [index, step] of steps.entries()) {
    const market = step.name.startsWith("ID ") ? "id" : "dns", kind = ["register", "list", "seal", "delist"][index % 4];
    if (kind !== "seal") assert.deepEqual(rowsOf(step), [`${market}-${kind}`], step.name);
  }
});

test("a record the replay cannot read is stored as refused, with its text only", async () => {
  const [unreadable, malformed] = ["work-amo-v5-raw-record-invalid", "work-amo-v5-raw-pwt-record-invalid"];
  const expected = [["0.5", unreadable], ["1e21", unreadable], ["1e999", unreadable], ["-0", unreadable],
    ['{"a":[1,{"b":0.5}]}', unreadable], ['"\\ud800"', malformed]].flatMap(([value, reason]) =>
    ["list5", `seal5:${LISTING}`].map((action) =>
      [`pwt1:${action}:${encode(`{"tokenId":"${WORK_TOKEN_ID}","x":${value}}`)}`, "token-event-invalid", reason]));
  const block = await storeBlock(expected.map(([text]) => transaction(text, [text])));
  assertStoredOnce(block);
  assert.deepEqual(block.events.map(({ kind, payload, raw_payload: text }) => [text, kind, payload.reasonCode]), expected);
  for (const { payload } of block.events) assert.doesNotMatch(JSON.stringify(payload), /"(?:x|b)":/u);
});

test("a credit's List may write its terms in any form the replay reads", async () => {
  const { upsertProjection } = await load("./backfill-proof-indexer.mjs", ["upsertProjection"]);
  // The columns that hold a List's numbers: amount, price, ticket output and value.
  const columns = async (item, status = "confirmed") => {
    const written = [];
    await upsertProjection({ query: async (sql, values = []) => {
      if (/INSERT INTO proof_indexer\.credit_listings \(/u.test(sql)) written.push([values[6], values[7], values[9], values[10]]);
      return { rows: [] };
    } }, "token-listings", item, status);
    assert.equal(written.length, 1, item.kind);
    return written[0];
  };
  const odd = { toString: 1, valueOf: 1 };
  const forms = [{}, ...[10.7, "10.7", "0x0a", "1e1", "010", "+10", " 10 ", [10]].map((amount) => ({ amount })),
    ...[2.9, "2.9", [2]].map((anchorVout) => ({ anchorVout })), { anchorValueSats: 546.9 }, { network: " livenet " },
    { anchorType: " sale-ticket-v1 " }, ...[odd, [odd], 1e25].map((x) => ({ x })),
    ...[odd, 3_000_000_000, 1.5, 1e25].map((saleTicketVout) => ({ saleTicketVout })),
    ...[odd, 1e25].map((saleTicketValueSats) => ({ saleTicketValueSats }))];
  const credits = forms.map((form, index) => ownCredit(`ODD${index}`, form));
  // One more, with a text that the replay refuses.
  const refused = ownCredit("HALF", { saleTicketVout: ["\ud800"] });
  const ofList = (credit, action, end = "") => `pwt1:${action}5:${credit.listed.tx.txid}${end}`;
  const seal = (credit) => transaction(`Seal ${credit.terms.ticker}`, [[PEER, 546], ofList(credit, "seal", `:${sealedTerms(credit)}`)]);
  const buy = (credit) => transaction(`Buy ${credit.terms.ticker}`,
    [[PEER, 546], [ACTOR, 5_546], ofList(credit, "buy", `:${ACTOR}:${sealedTerms(credit)}`)], credit.listed);
  const delist = (credit) => transaction(`Delist ${credit.terms.ticker}`, [[PEER, 546], ofList(credit, "delist")], credit.listed);
  const all = [...credits, refused];
  const listed = await storeBlock(all.flatMap(({ creation, listed: list, mint }) => [creation, mint, list]));
  const sealing = await storeBlock(all.map(seal), listed);
  const closing = await storeBlock(all.map((credit, index) => (index % 2 ? delist : buy)(credit)), sealing);
  for (const block of [listed, sealing, closing]) {
    assertStoredOnce(block);
    for (const { payload, txid, valid } of block.events) {
      const ofRefused = [refused.listed, seal(refused), buy(refused), delist(refused)].some(({ tx }) => tx.txid === txid);
      assert.equal(valid, !ofRefused, `${payload.kind} ${payload.reasonCode}`);
      assert.doesNotMatch(JSON.stringify(payload), /\\u(?:d[89a-f]|0000)|"(?:toString|valueOf)":/u);
    }
  }
  const lists = [...listed.items, ...sealing.items].filter(({ item }) => item.valid && item.kind.startsWith("token-listing"));
  assert.equal(lists.length, 2 * forms.length);
  for (const [index, { item }] of lists.entries()) {
    const form = forms[index % forms.length], [amount, price, ...ticket] = (await columns(item)).map(Number);
    assert.deepEqual([amount, price], [10, 5_000], JSON.stringify(form));
    // A List that writes its amount in another form gets the place of its ticket with its Seal.
    const plain = String(form.amount ?? 10).trim() === "10" || index >= forms.length;
    assert.deepEqual(ticket, plain ? [2, 546] : [0, 0], JSON.stringify(form));
  }
  assert.deepEqual(closing.events.filter(({ valid }) => valid).map(({ kind }) => kind),
    credits.flatMap((credit, index) => index % 2 ? ["token-listing-closed"] : ["token-sale", "token-listing-closed"]));
  // A waiting List has no replay yet.
  const [{ item: waiting }] = lists;
  for (const [amount, stored] of [["10.7", "10"], ["1e1", "10"], ["-3", "0"], ["ten", "0"], ["010", "010"]]) {
    assert.equal((await columns({ ...waiting, amount, confirmed: false, valid: undefined }, "pending"))[0], stored);
  }
});

test("an accepted record has its full row, however it writes a name or an amount", async () => {
  const spelled = ownCredit("SPELLED"), tokenId = spelled.creation.tx.txid, registry = [WORK_AMO_V5_ID_REGISTRY_ADDRESS, 1_000];
  const register = (name) => transaction(`register ${name}`, [registry, `pwid1:r2:${encode(name)}:${ACTOR}:${ACTOR}`]);
  const plain = ["0x3e8", "1000.0", "01000", "1e3", "+1000"], names = ["@alice", " @bob", "@carol@proofofwork.me", "@ dave"];
  const block = await storeBlock([spelled.creation,
    ...plain.map((amount) => transaction(`mint ${amount}`, [[PEER, 600], `pwt1:mint: ${tokenId}:${amount}`])),
    transaction("send", [[PEER, 546], `pwt1:send:${tokenId}:0x32:${PEER}`]), ...names.map(register)]);
  assertStoredOnce(block);
  for (const { kind, payload, valid } of block.events) {
    assert.equal(valid, true, `${kind} ${payload.reasonCode}`);
    assert.deepEqual([payload.senderAddress, payload.recipients.length, payload.dataBytes > 0, typeof payload.timestamp,
      typeof payload.workAmoV5RawScriptWitness.scriptPubKeyHex], [ACTOR, 1, true, "string", "string"], `${kind} ${payload.payload}`);
  }
  assert.deepEqual(block.events.filter(({ kind }) => kind === "id-register").map(({ payload }) => payload.id), ["alice", "bob", "carol", "dave"]);
  // A name that is still no plain name after its clean-up would not read back.
  const refused = await storeBlock(["@@erin", "@ @erin", "@@", "erin@proofofwork.me@proofofwork.me"].map(register), block);
  assertStoredOnce(refused);
  assert.deepEqual(refused.events.map(({ kind, valid }) => [kind, valid]), Array(4).fill(["id-event-invalid", false]));
  const next = await storeBlock([transaction("move", [[WORK_AMO_V5_ID_REGISTRY_ADDRESS, 546], `pwid1:t:${encode("@alice")}:${PEER}`]), register("erin")], refused);
  assertStoredOnce(next);
  assert.deepEqual(next.events.map(({ kind, payload, valid }) => [kind, payload.id, payload.ownerAddress, valid]),
    [["id-transfer", "alice", PEER, true], ["id-register", "erin", ACTOR, true]]);
});

test("a stored ID List keeps its original terms until its Delist", async () => {
  const pay = [WORK_AMO_V5_ID_REGISTRY_ADDRESS, 546], terms = { ...ownCredit("SAMPLE").terms, version: "pwid-sale-v4", id: "sample" };
  const listed = transaction("ID List", [pay, `pwid1:list5:${encode(terms)}`, [ACTOR, TICKET]]);
  const offered = await storeBlock([
    transaction("ID", [[WORK_AMO_V5_ID_REGISTRY_ADDRESS, 1_000], `pwid1:r2:${encode("sample")}:${ACTOR}:${ACTOR}`]), listed]);
  const open = await storeBlock([records("mail")], offered);
  assert.deepEqual(open.result.idState.listings.map(({ id, priceSats }) => [id, priceSats]), [["sample", String(terms.priceSats)]]);
  const { model, ...earlier } = offered.result.idState;
  assert.equal(model, "canonical-work-amo-v5-id-state-v1");
  assert.deepEqual(normalizeWorkAmoV5RawIdState(earlier).listings, open.result.idState.listings);
  const closed = await storeBlock([transaction("ID Delist", [pay, `pwid1:delist5:${listed.tx.txid}`], listed)], open);
  for (const block of [offered, open, closed]) assertStoredOnce(block);
  assert.deepEqual([closed.events.map(({ kind, valid }) => [kind, valid]), closed.result.idState.listings], [[["id-delist", true]], []]);
});

test("an old-form WORK send does not take the place of the send after it", async () => {
  const old = `pwt1:send:${WORK_TOKEN_ID}:5:${PEER}`, send = `pwt1:send3:${WORK_TOKEN_ID}:50000001:${PEER}`;
  const block = await storeBlock([transaction("paid", [fee, old, fee, send]), transaction("unpaid", [old, fee, send]),
    transaction("after", [fee, send, fee, old]), transaction("the same twice", [fee, send, fee, send])]);
  assertStoredOnce(block);
  const [refused, stored] = [["token-transfer-invalid", undefined], ["token-transfer", "50000001"]];
  assert.deepEqual(block.events.map(({ kind, payload }) => [kind, payload.amountSubatoms]),
    [refused, stored, refused, stored, stored, refused, ...Array(2).fill(["token-transfer-invalid", "50000001"])]);
  for (const { payload } of block.events) assert.equal(payload.workAmoV5RawScriptWitness.payloadHex, Buffer.from(payload.payload).toString("hex"));
});

test("a WORK Buy may write its ticket in any form the replay reads", async () => {
  const terms = JSON.parse(Buffer.from(list(2), "base64url").toString("utf8")), spaced = ["sellerPublicKey", "anchorScriptPubKey", "anchorSignature"];
  const lists = [...spaced, "nothing", "network"].map((field) => ({ field, listed: records("WORK List"), terms }));
  const listed = await storeBlock(lists.map(({ listed: action }) => action));
  const buys = lists.map((entry) => {
    const ticket = JSON.parse(Buffer.from(sealedTerms(entry, 25_000), "base64url").toString("utf8")), own = ticket[entry.field];
    // The replay takes no list for a network.
    if (own) ticket[entry.field] = entry.field === "network" ? [{ toString: 1 }] : ` ${own} `;
    return transaction(`Buy, ${entry.field}`, [fee, [ACTOR, 25_546], `pwt1:buy5:${entry.listed.tx.txid}:${ACTOR}:${encode(ticket)}`], entry.listed);
  });
  // A refused record's row keeps what its ticket says. No block holds this List's credit.
  const unknown = ownCredit("NONE", { x: [{ toString: 1 }] }).listed;
  const block = await storeBlock([...buys, unknown], listed), rows = block.events.map(({ kind, valid }) => [kind, valid]);
  assertStoredOnce(block);
  assert.deepEqual(rows, [...[...spaced, "nothing"].flatMap(() => [["token-sale", true], ["token-listing-closed", true]]),
    ["token-sale-invalid", false], ["token-listing-invalid", false]]);
  const [buy, list5] = block.events.slice(-2).map(({ payload }) => payload.saleAuthorization);
  assert.deepEqual([buy.network, list5.x], [[{ toString: 1 }], [{ toString: 1 }]]);
});

test("odd values in a readable record are stored in a form the database holds", async () => {
  const deep = encode(`{"tokenId":"${WORK_TOKEN_ID}","x":${"[".repeat(2_000)}${"]".repeat(2_000)}}`);
  const emoji = "\u{1f600}".repeat(120), part = (total) => `pwm1:a:${encode("text/plain")}:${encode("a.txt")}:4:${hash("note")}:0/${total}:bm90ZQ`;
  const expected = [
    ["token-event-invalid", [`pwt1:list5:${deep}`]], ["id-event-invalid", [`pwid1:list2:${deep}`]],
    ["protocol-event-invalid", [`pwdns1:list5:${deep}`]], ["id-event-invalid", ["pwid1:x-invalid"]],
    ["id-register", [[WORK_AMO_V5_ID_REGISTRY_ADDRESS, 1000], `pwid1:r2:${encode("a".repeat(6_000))}:${ACTOR}:${ACTOR}`]],
    ["boost-post", [`pwb1:post:${encode({ v: 1, text: emoji })}`]],
    ["boost-profile", [`pwb1:profile:${encode({ name: `a${emoji}`, bio: `a${emoji}`, location: `a${emoji}` })}`]],
    ["file", [[PEER, 546], "pwm1:m:Hello", part(1)]], ["mail", [[PEER, 546], "pwm1:m:Hello", part(4_000_000_000)]],
  ];
  const block = await storeBlock(expected.map(([, outputs], index) => transaction(`odd ${index}`, outputs)));
  assertStoredOnce(block);
  assert.deepEqual(block.events.map(({ kind }) => kind), expected.map(([kind]) => kind));
  // PostgreSQL refuses half of a two-unit character and U+0000.
  for (const { payload } of block.events) assert.doesNotMatch(JSON.stringify(payload), /\\u(?:d[89a-f]|0000)/u);
});

test("every reader of a ticket has the same nesting limit", async () => {
  const tickets = await load("../server/proof-api.mjs", ["parseSaleAuthorizationJson", "parseTokenSaleAuthorizationJson"]);
  const rows = await load("./backfill-proof-indexer.mjs", ["decodeBase64UrlJson", "decodeCanonicalBase64UrlJsonObject"]);
  for (const [open, close] of [["[", "]"], ['{"a":', "}"]]) {
    for (const [depth, read] of [[999, true], [1_000, false], [1_500, false], [20_000, false]]) {
      const text = `{"x":${open.repeat(depth)}1${close.repeat(depth)}}`;
      for (const decode of [decodeWorkAmoV5CanonicalBase64UrlJsonObject, rows.decodeBase64UrlJson, rows.decodeCanonicalBase64UrlJsonObject]) {
        assert.equal(decode(encode(text)) !== null, read, `${depth} ${open}`);
      }
      // Without its terms the API refuses the ticket either way, for another reason.
      for (const parse of Object.values(tickets)) {
        assert.throws(() => parse(text, "livenet"), ({ message }) => /object/u.test(message) !== read, `${depth} ${open}`);
      }
    }
  }
});

test("a refused record the database cannot hold keeps its place without its values", async (context) => {
  context.after(() => { insertFailure = () => null; });
  const actions = [records("mint of an unknown credit", "WORK send"), records("mail")];
  const usual = await storeBlock(actions);
  const failure = (code) => Object.assign(new Error(`database error ${code}`), { code });
  insertFailure = ({ payload, valid }) => !valid && payload.tokenId ? failure("54000") : null;
  const { events, statements } = await storeBlock(actions);
  assertStoredOnce({ events, replayRecords: sealed.replayRecords });
  assert.deepEqual(statements.map((sql) => sql.split(" ")[0]), ["SAVEPOINT", "ROLLBACK", "RELEASE"]);
  assert.deepEqual(events.slice(1), usual.events.slice(1));
  assert.deepEqual([usual.events[0].kind, usual.events[0].payload.tokenId], ["token-mint-invalid", CREDIT]);
  assert.deepEqual([events[0].kind, events[0].payload.tokenId, events[0].raw_payload],
    ["token-event-invalid", undefined, usual.events[0].raw_payload]);
  // A lost connection or a valid record is no reason to store less.
  insertFailure = ({ valid }) => valid ? null : failure("08006");
  await assert.rejects(storeBlock(actions), /08006/u);
  insertFailure = ({ valid }) => valid ? failure("54000") : null;
  await assert.rejects(storeBlock(actions), /54000/u);
});

test("a transaction's version is stored as the four bytes it is", () => {
  for (const [version, stored] of [[1, 1], [2, 2], [0x7fffffff, 0x7fffffff], [0x80000000, -0x80000000], [0xffffffff, -1]]) {
    assert.equal(indexer.transactionVersion({ version }), stored);
  }
  assert.equal(indexer.transactionVersion({}), null);
});

test("a transaction that names many credits asks for them once", async () => {
  const mint = (index) => [[PEER, 600], `pwt1:mint:${hash(`credit ${index}`)}:1000`];
  const many = Array.from({ length: 30 }, (_, index) => mint(index)).flat();
  const block = await storeBlock([transaction("four", many.slice(0, 8)), transaction("thirty", [...many, ...kinds["WORK send"](), ...kinds["new credit"](0, 1)])]);
  assertStoredOnce(block);
  const [four, thirty] = block.actions.map(({ tx }) => tx.txid);
  assert.deepEqual(requests, [...[0, 1, 2, 3].map((index) => ["token", four, hash(`credit ${index}`)]), ["token", thirty, "all"]]);
  assert.deepEqual(block.events.slice(-2).map(({ kind }) => kind), ["token-transfer", "token-create"]);
});

test("records that would list the same payments many times list each once", async () => {
  const payments = (count) => Array.from({ length: count }, () => [PEER, 600]);
  const listed = async (count) => {
    const { events } = await storeBlock([transaction(`payments ${count}`, [...payments(count), "pwt1:x", ...payments(count), "pwdns1:x", "pwm1:m:Hello"])]);
    return events.map(({ payload }) => payload.recipients.map(({ vout }) => vout));
  };
  const range = (from, to) => Array.from({ length: to - from }, (_, index) => from + index);
  const [few, many] = [await listed(3), await listed(400)];
  assert.deepEqual(few, [range(0, 3), [...range(0, 3), ...range(4, 7)], [...range(0, 3), ...range(4, 7)]]);
  assert.deepEqual(many, [range(0, 400), range(401, 801), [...range(0, 400), ...range(401, 801)]]);
});

test("every Boost action of a batch proves its payments", async () => {
  const people = recipients(120).map(({ recipientAddress }) => recipientAddress), post = (index) => hash(`post ${index}`);
  const registry = [{ blockHeight: HEIGHT - 1, blockIndex: 1, confirmed: true, id: "boost", kind: "id-register", protocolVout: 1,
    receiveAddress: ACTOR, recordOrdinal: 0, valid: true }];
  // The first `count` people each own the post that one action names.
  const batch = async (name, count, outputs) => {
    const { events } = await storeBlock([transaction(name, outputs)]);
    const items = events.map(({ block_height: blockHeight, block_index: blockIndex, kind, payload, protocol_vout: protocolVout,
      record_ordinal: recordOrdinal, txid, valid }, index) => ({ ...payload, blockHeight, blockIndex, confirmed: true, eventId: index, kind,
      protocolVout, recordOrdinal, txid, valid }));
    assert.deepEqual([items.length, items.every(({ valid }) => valid)], [count, true]);
    const owners = new Map(people.slice(0, count).map((address, index) => [String(index), address]));
    return { items, owners, counted: qualifyBoostPaidActions(items, registry, owners).accepted.length, lists: items.map((item) => item.recipients) };
  };
  const like = (address, index) => `pwb1:like:${post(index)}`, buy = (address, index) => `pwb1:buy5:${post(index)}:${ACTOR}`;
  const pay = (address) => [address, 546], price = (address) => [[address, 5_000], [ACTOR, 546]];
  const first = people.slice(0, 40), half = people.slice(0, 20);
  assert.equal((await batch("likes", 40, [...first.map(pay), ...first.map(like)])).counted, 40);
  assert.equal((await batch("buys", 40, [...first.flatMap(price), ...first.map(buy)])).counted, 40);
  // Each list holds one entry for an address, at its first output: what was paid to it before the record.
  const { counted, lists } = await batch("shared", 20, [...half.flatMap(price), ...half.flatMap(price), ...half.map(buy)]);
  assert.equal(counted, 20);
  assert.deepEqual(lists.map((list) => list.length), Array(20).fill(21));
  assert.deepEqual(lists[7].map(({ address, amountSats }) => [address, amountSats]).sort(),
    [[ACTOR, "21840"], ...half.map((address) => [address, "10000"])].sort());
  assert.deepEqual(lists[7].map(({ vout }) => vout), [0, 1, ...half.slice(1).map((address, index) => 2 * index + 2)]);
  // At 1,000 entries the per-address lists still fit. Above that point
  // each output is stored once and each action still sees its full prefix.
  const forty = first.map(like);
  const exact = await batch("address totals", 40, [...first.slice(0, 25).map(pay), ...forty]);
  assert.equal(exact.lists.flat().length, 1_000);
  assert.equal(exact.counted, 25);
  const over = await batch("payment ranges", 40, [...first.slice(0, 26).map(pay), ...forty]);
  assert.equal(over.lists.flat().length, 26);
  assert.equal(over.counted, 26);
  const large = await batch("many owners", people.length, [...people.map(pay), ...people.map(like)]);
  assert.equal(large.counted, people.length);
  assert.equal(large.lists.flat().length, people.length);
  const newestFirst = large.items.toReversed();
  assert.equal(qualifyBoostPaidActions(newestFirst, registry, large.owners).accepted.length, people.length);
  const last = newestFirst[0];
  assert.equal(qualifyBoostPaidActions([last], registry, large.owners, newestFirst).accepted.length, 1);
  assert.equal(qualifyBoostPaidActions([last], registry, large.owners, newestFirst.slice(0, -1)).accepted.length, 0);
  const wrongTotal = { ...last, amountSats: "1" };
  assert.equal(qualifyBoostPaidActions([wrongTotal, ...newestFirst.slice(1)], registry, large.owners).rejected.length, 1);
  const late = await batch("payment order", people.length, [
    ...people.slice(1).map(pay), like(people[0], 0), pay(people[0]), ...people.slice(1).map((person, i) => like(person, i + 1)),
  ]);
  assert.equal(late.counted, people.length - 1);
  assert.deepEqual(qualifyBoostPaidActions(late.items, registry, late.owners).rejected.map(row => row.eventId), [0]);
  // A partition holds each output once.
  const all = await batch("large", 120, [...people.map(pay), ...people.map(() => "pwb1:x")]);
  assert.deepEqual(all.lists.map((list) => list.length), [120, ...Array(119).fill(0)]);
});

test("a waiting Boost action is judged by every payment before it", async () => {
  const people = recipients(120).map(({ recipientAddress }) => recipientAddress);
  const follow = (targetAddress) => `pwb1:follow:${encode({ targetAddress })}`, own = `pwb1:post:${encode({ v: 1, text: "Hello" })}`;
  const { tx } = transaction("follows", [...people.map((address) => [address, 546]), [ACTOR, 600],
    ...Array.from({ length: 200 }, () => "pwb1:x"), ...people.map(follow), follow(PEER.toUpperCase()), own]);
  const { protocolItemsFromTx, preparedProtocolItemsWithCanonicalMailAttachments: bind } = await load("./backfill-proof-indexer.mjs",
    ["protocolItemsFromTx", "preparedProtocolItemsWithCanonicalMailAttachments"]);
  const raw = { txid: tx.txid, hex: tx.hex, vin: tx.vin.map((input) => ({ ...input, prevout: coreOutput(input.prevout) })),
    vout: tx.vout.map((output, n) => ({ n, ...coreOutput(output) })) };
  const prepared = bind(indexer.protocolMessagesFromTx(raw).flatMap((message) => protocolItemsFromTx(raw, message)));
  const items = prepared.slice(200);
  assert.deepEqual(items.map(({ kind, recipients: list, valid }) => [kind, list.length, valid]),
    [...people.map(() => ["boost-follow", 0, true]), ["boost-follow-invalid", 0, false], ["boost-post", 0, true]]);
  const { withBoostPaymentRanges } = await load("./backfill-proof-indexer.mjs", ["withBoostPaymentRanges"]);
  const waiting = withBoostPaymentRanges(raw, prepared).filter(item => item.valid);
  assert.equal(qualifyBoostPaidActions(waiting, []).accepted.length, people.length + 1);
  assert.equal(waiting.flatMap(item => item.recipients).length, people.length + 1);
});

// The stored rows of a block as the reader's ID queries select them.
function readerRows({ events, rawTransactions, transition }, change = () => {}) {
  const { blockHash: block_hash, blockHeight: height } = transition, transactions = new Map(rawTransactions.map((raw) => [raw.txid, { ...raw,
    blockhash: block_hash, canonicalBlockScan: { blockHash: block_hash, blockIndex: raw._powBlockIndex, height, network: "livenet" } }]));
  return events.map((event, index) => {
    const payload = json(event.payload), bytes = Buffer.from(event.raw_payload), transaction_raw_tx = transactions.get(event.txid);
    const time = new Date(transaction_raw_tx.blocktime * 1000).toISOString();
    change(payload, index);
    return { ...event, event_id: index + 1, payload, confirmed_pwid_raw_evidence_required: true, op_return_vout: event.protocol_vout,
      event_raw_payload: event.raw_payload, event_data_bytes: bytes.length, block_hash, canonical_block_hash: block_hash, transaction_status: "confirmed",
      transaction_block_height: height, transaction_block_index: event.block_index, transaction_fee_sats: event.fee_sats, transaction_raw_tx,
      block_time: time, event_time: time, transaction_block_time: time, carrier_match_count: 1, carrier_output_index: 0,
      carrier_data_bytes: bytes.length, carrier_payload: event.raw_payload, carrier_payload_hex: bytes.toString("hex") };
  });
}

test("the IDs of one transaction share its facts and prove their own payments", async () => {
  const { assertConfirmedPwidRegistryClaimAllocation: check, confirmedPwidRawEvidenceFromRow: read } = await load(
    "../server/db/proof-index-reader.mjs", ["assertConfirmedPwidRegistryClaimAllocation", "confirmedPwidRawEvidenceFromRow"]);
  const price = [WORK_AMO_V5_ID_REGISTRY_ADDRESS, 1000];
  const id = (name) => `pwid1:r2:${encode(name)}:${ACTOR}:${ACTOR}`;
  const items = async (name, outputs, change) => readerRows(await storeBlock([transaction(name, outputs)]), change).map((row) => ({
    ...row.payload, eventId: row.event_id, kind: row.kind, protocol: "pwid1", txid: row.txid, blockHeight: HEIGHT, blockIndex: row.block_index,
    protocolVout: row.protocol_vout, recordOrdinal: row.record_ordinal, confirmed: true, valid: true, ...read(row, "livenet") }));
  const listed = (records) => records.map(({ auditPaymentOutputs }) => auditPaymentOutputs.length);
  const few = await items("few", [price, price, id("one"), id("two")]);
  assert.deepEqual(listed(few), [2, 2]);
  assert.equal(few[0].spentOutpoints, few[1].spentOutpoints);
  assert.equal(check(few, "livenet").length, 2);
  // Together these would list 1,404 payments, so the second lists those since the first.
  const outputs = [...Array.from({ length: 700 }, () => [PEER, 600]), price, price, id("three"), id("four")];
  const many = await items("many", outputs);
  assert.deepEqual(listed(many), [702, 0]);
  assert.equal(check(many, "livenet").length, 2);
  const twice = await items("twice", outputs, ({ workAmoV5PwidRegistryAttribution: { registryClaims: [claim] } }) => { claim.vout = 700; });
  assert.throws(() => check(twice, "livenet"), /diverges from its canonical allocation/u);
});

test("a bought ID reads back with its sale", async () => {
  const { confirmedIdLifecycleFromCurrentEvents } = await load("../server/db/proof-index-reader.mjs", ["confirmedIdLifecycleFromCurrentEvents"]);
  const pay = [WORK_AMO_V5_ID_REGISTRY_ADDRESS, 546], terms = { ...ownCredit("SOLD").terms, version: "pwid-sale-v4", id: "sold" };
  const listed = transaction("ID List", [pay, `pwid1:list5:${encode(terms)}`, [ACTOR, TICKET]]);
  const offered = await storeBlock([
    transaction("ID", [[WORK_AMO_V5_ID_REGISTRY_ADDRESS, 1_000], `pwid1:r2:${encode("sold")}:${ACTOR}:${ACTOR}`]), listed]);
  // Its ticket is signed, like those of the Lists sealed before AMO V5.
  const saleAuthorization = JSON.parse(Buffer.from(sealedTerms({ listed, terms }), "base64url").toString());
  const { economicState, idState } = offered.result, signed = { ...idState, listings: idState.listings.map((listing) => ({ ...listing, saleAuthorization })) };
  const bought = await storeBlock([transaction("ID Buy", [[ACTOR, 5_546], pay, `pwid1:buy5:${listed.tx.txid}:${ACTOR}:${PEER}`], listed)], { ...offered,
    result: { ...offered.result, idState: signed, economicState: { ...economicState, idStateCommitment: workAmoV5RawIdStateCommitment(signed) } } });
  assertStoredOnce(bought);
  assert.deepEqual(bought.events.map(({ kind, valid }) => [kind, valid]), [["id-buy", true], ["id-listing-closed", true]]);
  const read = (change, changeOffer) => confirmedIdLifecycleFromCurrentEvents({ query: async (sql) => ({
    rows: [...readerRows(offered, changeOffer), ...readerRows(bought, change)].filter(({ kind }) => sql.includes(`'${kind}'`)) }) }, "livenet", "sold");
  const { listings, sales } = await read();
  assert.deepEqual(listings, []);
  assert.deepEqual(sales.map(({ buyerAddress, listingId, priceSats, receiveAddress, sellerAddress }) =>
    [listingId, sellerAddress, buyerAddress, receiveAddress, priceSats]), [[listed.tx.txid, ACTOR, ACTOR, PEER, 5_000]]);
  // A purchase closes exactly the List it names, and no other record closes one.
  const [closing] = bought.replayRecords[0].output.projection.derived, other = { ...closing, listingId: LISTING };
  const derive = (derived, at = 0) => ({ workAmoV5ReplayOutput: { projection } }, index) => { if (index === at) projection.derived = derived; };
  for (const changes of [undefined, [], [closing, closing], [other], [{ ...closing, kind: "id-delist" }]].map((derived) => [derive(derived)])
    .concat([0, 1].map((at) => [undefined, derive([closing], at)]))) {
    await assert.rejects(read(...changes), /diverges from its exact raw position/u);
  }
});

test("a bond counts the WORK that the replay attached to it", async () => {
  const { inceptionBondFromReplay: read } = await load("../server/proof-api.mjs", ["inceptionBondFromReplay"]);
  const attached = (sends, ...vouts) => {
    const { tx } = transaction("bond", [[PEER, 1_000], "pwm1:m:incb", ...sends.flatMap((send) => [fee, send])]);
    const record = { txid: tx.txid, output: { recipients: [{ address: PEER, amountSats: "1000", vout: 0 }] } };
    return read({}, record, vouts.map((protocolVout) => ({ txid: tx.txid, rawCandidate: false,
      output: { projection: { workSendPosition: { protocolVout } } } })), tx.vout.map(readerOutput)).attachedCredits?.map(({ protocolVout }) => protocolVout);
  };
  // The replay compares addresses letter by letter; the second send is not attached.
  const sends = [PEER, PEER.toUpperCase()].map((address) => `pwt1:send3:${WORK_TOKEN_ID}:50000001:${address}`);
  assert.deepEqual([attached(sends, 3, 5), attached(sends, 3), attached(sends)], [[3, 5], [3], undefined]);
  // It reads each field without the spaces around it, so the bond does too.
  const spaced = [`pwt1:send3: ${WORK_TOKEN_ID}:50000001:${PEER}`, `pwt1: send3 :${WORK_TOKEN_ID} : 50000001 : ${PEER} `];
  assert.deepEqual(attached(spaced, 3, 5), [3, 5]);
});

test("a stored credit creation or Seal that names no payment counts its own", async () => {
  const { tokenDefinitionFromRow } = await load("../server/db/proof-index-reader.mjs", ["tokenDefinitionFromRow"]);
  const payments = await load("../server/proof-api.mjs", ["marketplaceMutationPaymentSats", "marketplaceMutationPaymentSatsBigInt"]);
  const at = (height, metadata) => tokenDefinitionFromRow({ network: "livenet", token_id: CREDIT, ticker: "OLD", create_txid: CREDIT, confirmed: true,
    created_height: height, max_supply: "1000", mint_amount: "10", mint_price_sats: "600", registry_address: PEER, creator_address: ACTOR, metadata,
    ...Object.fromEntries(["definition_tx", "creation_event"].flatMap((name) => Object.entries({ status: "confirmed", block_height: height,
      block_hash: hash("block"), block_index: 3, match_count: 1, protocol_vout: 1, record_ordinal: 0 }).map(([key, value]) => [`${name}_${key}`, value]))) }).creationFeeSats;
  assert.deepEqual([at(HEIGHT, {}), at(HEIGHT, { amountSats: 700 }), at(900_000, {})], [546, 700, 0]);
  const seal = { kind: "token-listing-sealed", confirmed: true, valid: true, blockHeight: HEIGHT, amountSats: 0 };
  for (const [change, sats] of [[{}, 546], [{ marketplaceMutationFeeSats: 600 }, 600], [{ blockHeight: 900_000 }, 0],
    [{ valid: false }, 0], [{ confirmed: false }, 0], [{ kind: "token-listing" }, 0]]) {
    const item = { ...seal, ...change };
    assert.deepEqual([payments.marketplaceMutationPaymentSats(item), payments.marketplaceMutationPaymentSatsBigInt(item)], [sats, BigInt(sats)]);
  }
});

// Run with an empty disposable database:
// POW_TEST_DATABASE_URL=postgres://... node --test scripts/check-transaction-records.test.mjs
test("PostgreSQL: a refused credit creation leaves no waiting definition", { skip: !process.env.POW_TEST_DATABASE_URL }, async () => {
  const { removeRefusedCreditDefinitions } = await load("./backfill-proof-indexer.mjs", ["removeRefusedCreditDefinitions"]);
  const { default: pg } = await import("pg"), client = new pg.Client({ connectionString: process.env.POW_TEST_DATABASE_URL });
  await client.connect();
  try {
    await client.query(`BEGIN; CREATE SCHEMA proof_indexer;
      CREATE TABLE proof_indexer.credit_definitions (network text, token_id text, create_txid text, confirmed boolean);
      CREATE TABLE proof_indexer.events (network text, txid text, kind text, status text, valid boolean);
      INSERT INTO proof_indexer.credit_definitions VALUES ('livenet','waits','AA',false),('livenet','refused','BB',false),
        ('livenet','accepted','CC',true),('livenet','accepted later','DD',false),('testnet','other network','BB',false);
      INSERT INTO proof_indexer.events VALUES ('livenet','aa','token-create','pending',true),('livenet','bb','token-create-invalid','confirmed',false),
        ('livenet','cc','token-create-invalid','confirmed',false),('livenet','dd','token-create','confirmed',true),('livenet','dd','mail','confirmed',true);`);
    await removeRefusedCreditDefinitions(client);
    const { rows } = await client.query("SELECT token_id FROM proof_indexer.credit_definitions ORDER BY 1");
    assert.deepEqual(rows.map((row) => row.token_id), ["accepted", "accepted later", "other network", "waits"]);
  } finally {
    await client.query("ROLLBACK");
    await client.end();
  }
});

test("records claim the payments of their transaction by one rule", () => {
  const role = "pwid-registry", rule = { address: ACTOR, candidateVouts: [], claimAll: false, requireBeforeProtocol: true, role };
  const amounts = [1000, 546, 330, 600, 546, 5000, 200, 999, 1000, 330, 1200, 546];
  for (let turn = 0; turn < amounts.length; turn += 1) {
    const outputs = [...amounts.slice(turn), ...amounts.slice(0, turn)].flatMap((amountSats, index) => [
      { address: ACTOR, amountSats, vout: 3 * index }, { address: PEER, amountSats: 9000, vout: 3 * index + 1 },
    ]);
    const claim = workAmoV5PaymentClaims(outputs, { address: ACTOR, role }), claimedVouts = new Set();
    for (let index = 0; index < 9; index += 1) {
      const protocolVout = 4 * index + 2, requiredSats = index % 2 ? 1000 : 546, vouts = index === 5 ? new Set([0, 3, 6, 9]) : null;
      const offered = outputs.filter(({ vout }) => !vouts || vouts.has(vout));
      const expected = assignWorkAmoV5EconomicOutputs(offered, [{ ...rule, requiredSats }], { claimedVouts, protocolVout });
      const claimed = claim({ protocolVout, requiredSats, vouts });
      assert.deepEqual(claimed?.economicOutputs, expected?.economicOutputs);
      for (const { vout } of expected?.economicOutputs ?? []) claimedVouts.add(vout);
    }
    assert.ok(claimedVouts.size > 5);
  }
});

test("a row of the public summary has a fixed size and depth", async () => {
  const { canonicalSummaryItemPreview: preview, tokenSummaryPreviewRecord: marketPreview } = await load(
    "../server/proof-api.mjs", ["canonicalSummaryItemPreview", "tokenSummaryPreviewRecord"]);
  const row = (count, more) => ({ txid: hash("row"), kind: "id-register", payload: "left out", participants: Array(count).fill(ACTOR),
    recipients: Array.from({ length: count }, (_, vout) => ({ address: PEER, amountSats: 600, vout })), ...more });
  const { payload, ...usual } = row(256);
  assert.deepEqual(preview(row(256)), usual);
  const { payload: _, ...market } = row(40);
  assert.deepEqual(marketPreview(row(40), Object.keys(market)), market);
  // The newest actions may all belong to one WORK mail, and each names all its recipients.
  assert.deepEqual(preview(row(256, { mailEnvelope: { recipients: usual.recipients } })), usual);
  const { participants, recipients: listed, ...large } = preview(row(5_000));
  assert.deepEqual(large, { txid: usual.txid, kind: usual.kind });
  assert.deepEqual([participants, listed], [usual.participants.slice(0, 100), usual.recipients.slice(0, listed.length)]);
  assert.ok(listed.length >= 50);
  // The start of a long text never ends inside a two-unit character.
  const text = "\u{1f600}".repeat(50_000);
  const long = preview(row(5_000, { id: `a${text}`, saleAuthorization: { note: `b${text}`, price: 546 }, [text]: 1 }));
  assert.equal(long.id, `a${"\u{1f600}".repeat(511)}…`);
  assert.deepEqual(long.saleAuthorization, { note: `b${"\u{1f600}".repeat(63)}…`, price: 546 });
  assert.deepEqual([long.txid, long.kind, text in long], [usual.txid, usual.kind, false]);
  // The readers of the summary allow a certain nesting.
  const nested = (levels, inner = 1) => levels ? { a: nested(levels - 1, inner) } : inner;
  for (const [levels, shown] of [[15, nested(15)], [16, nested(15, null)], [900, nested(15, null)]]) {
    assert.deepEqual(preview(row(2, { x: nested(levels), list: [nested(levels - 1)] })),
      { ...preview(row(2)), x: shown, list: [shown.a] }, `${levels}`);
    assert.deepEqual(marketPreview(row(2, { x: nested(levels) }), ["txid", "x"]), { txid: usual.txid, x: shown }, `${levels}`);
  }
  const bytes = (value) => Buffer.byteLength(JSON.stringify(value));
  assert.ok(bytes(long) <= 64 * 1024);
  assert.ok(bytes(marketPreview(row(5_000, { reason: text }), [...Object.keys(market), "reason"])) <= 16 * 1024);
});

test("a mailbox reads the transfers of all its mails once, with the check of every WORK mail", async () => {
  const batch = new Map([[10, { recipientCount: 2 }], [11, { amountSubatoms: "1" }], [12, { amountSubatoms: "2" }]]);
  const place = (eventId) => ({ eventId, protocolVout: 4, recordOrdinal: eventId - 10 });
  const attachment = (eventId, txid, payload = {}) => ({ event_id: String(eventId), mail_batch: batch.has(eventId), payload, place: place(eventId), row_version: `v${eventId}`, txid });
  const rows = [attachment(11, "mail"), attachment(12, "mail"), attachment(13, "send", { amountSubatoms: "7", recordOrdinal: 9 })];
  const read = async (accepted, attachments = rows) => {
    const checked = [], credits = {}, statements = [];
    const { proofIndexAddressMailPayload } = await load("../server/db/proof-index-reader.mjs", ["proofIndexAddressMailPayload"], {
      addressMailRowPayloads: (row) => ((credits[row.txid] = row.attached_credit_events), []),
      verifiedWorkMailBatchEventIds: async (_pool, events, _network, evidence) => {
        checked.push(...events);
        for (const id of accepted) evidence.set(id, batch.get(id));
      },
    });
    await proofIndexAddressMailPayload("livenet", ACTOR, { pool: { query: async (sql, values) => (statements.push(values), {
      rows: sql.includes("/* canonical_work_attachments */") ? attachments
        : [{ txid: "mail", mail_batch_parents: [{ event_id: 10 }] }, { txid: "send" }, { txid: "plain" }],
    }) } });
    return { checked, credits, statements };
  };
  const { checked, credits, statements } = await read([10, 11, 12]);
  assert.deepEqual(checked, rows.slice(0, 2));
  assert.deepEqual(credits, {
    mail: [{ amountSubatoms: "1", ...place(11) }, { amountSubatoms: "2", ...place(12) }],
    plain: [],
    send: [{ amountSubatoms: "7", ...place(13) }],
  });
  assert.deepEqual(statements.map((values) => values[1]).slice(1), [["mail", "send", "plain"]]);
  // A row that the check did not accept closes the mailbox, and so does a WORK mail without its recipients.
  for (const accepted of [[11, 12], [10, 11], []]) await assert.rejects(read(accepted), /has no accepted parent/u);
  await assert.rejects(read([], rows.slice(2)), /has no accepted parent/u);
});

test("a mailbox holds one connection, and gives it back when its page stops waiting", async () => {
  const { proofIndexAddressMailPayload } = await load("../server/db/proof-index-reader.mjs", ["proofIndexAddressMailPayload"]);
  const read = async (answer, timeoutMs) => {
    const statements = [], released = [];
    const query = (sql) => (statements.push(sql.trim()), /^(?:BEGIN|SET LOCAL|COMMIT)\b/u.test(sql) ? { rows: [] } : answer());
    const pool = { connect: async () => ({ query, release: (error) => released.push(Boolean(error)) }), query: () => assert.fail("a second connection") };
    const result = await proofIndexAddressMailPayload("livenet", ACTOR, { pool, timeoutMs }).catch((error) => error);
    return { released, result, statements };
  };
  const found = await read(async () => ({ rows: [] }), 5_000), limits = found.statements.join("\n").matchAll(/statement_timeout = '(\d+)ms'/gu);
  assert.deepEqual([found.result.inboxMessages, found.result.sentMessages, found.released], [[], [], [false]]);
  assert.match(found.statements[0], /READ ONLY$/u);
  assert.equal(found.statements.at(-1), "COMMIT");
  assert.ok([...limits].every(([, limit]) => Number(limit) <= 5_000));
  const late = await read(() => new Promise(() => {}), 40);
  assert.match(late.result.message, /budget unavailable/u);
  assert.deepEqual(late.released, [true]);
});

test("the Growth figures read each output of a transaction once", async () => {
  let reads = 0;
  const fromOutputScript = (...output) => ((reads += 1), bitcoin.address.fromOutputScript(...output));
  const { createBoostGrowthObservation } = await load("../server/boost-growth.mjs", ["createBoostGrowthObservation"], { bitcoinAddress: { fromOutputScript } });
  const place = { block_hash: hash("Growth block"), block_height: HEIGHT, block_index: 1, status: "confirmed" };
  const observe = (name, outputs) => {
    const growth = createBoostGrowthObservation({ blockHash: place.block_hash, blockHeight: HEIGHT, snapshotId: "one" }), { tx } = transaction(name, outputs);
    const events = outputs.flatMap((raw_payload, op_return_vout) => typeof raw_payload !== "string" ? []
      : [{ kind: "boost-post", op_return_vout, payload: {}, protocol: "pwb1", raw_payload, record_ordinal: 0, status: "confirmed", valid: true }]);
    growth.addTransaction({ ...place, events, txid: tx.txid,
      raw_tx: { ...tx, _powBlockIndex: 1, canonicalBlockScan: { blockHash: place.block_hash, height: HEIGHT, network: "livenet" } } });
    return growth.finish();
  };
  const post = (text) => `pwb1:post:${encode({ v: 1, text })}`;
  const posts = observe("posts", Array.from({ length: 60 }, (_, index) => [[ACTOR, 546 + index], post(`${index}`)]).flat());
  assert.deepEqual([posts.counts.posts, posts.directProofSignalSats], [60, String(60 * 546 + (59 * 60) / 2)]);
  assert.ok(reads < 63, `${reads} reads for 60 payments and their sender`);
  const mixed = observe("posts and a payment", [[ACTOR, 546], post("one"), [PEER, 600], post("two")]);
  assert.deepEqual([mixed.counts.posts, mixed.directProofSignalSats], [2, null]);
  assert.match(mixed.metricReasons.directProofSignalSats, /cannot be isolated/u);
  const noText = { toString: 1, valueOf: 1 };
  const odd = observe("objects in place of text", [[ACTOR, 546], post(noText), post("two"),
    `pwb1:follow:${encode({ target: noText })}`, `pwb1:list5:${encode({ boostTxid: hash("a post"), price: noText })}`]);
  assert.deepEqual([odd.ready, odd.counts.events, odd.counts.posts], [true, 1, 1]);
});

test("a long calculation neither cuts nor loses a Core read", async () => {
  const { bitcoinRpcWithBusyRetry, responsiveTimeout } = await load("../server/proof-api.mjs", ["bitcoinRpcWithBusyRetry", "responsiveTimeout"]);
  const { end, signal } = responsiveTimeout(1_000), busyUntil = Date.now() + 1_200;
  while (Date.now() < busyUntil);
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(signal.aborted, false, "the calculation does not count");
  while (!signal.aborted) await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(signal.reason.name, "TimeoutError");
  end();

  // Core closed the idle connection meanwhile, and the first use finds out.
  const failed = (code) => Object.assign(new TypeError("fetch failed"), { cause: { code } });
  const calls = [];
  const answer = (...failures) => async (method) => {
    calls.push(method);
    if (failures.length) throw failed(failures.shift());
    return { ok: true, result: 1 };
  };
  assert.deepEqual(await bitcoinRpcWithBusyRetry("getblockhash", [1], { request: answer("UND_ERR_SOCKET") }), { ok: true, result: 1 });
  assert.equal(calls.length, 2);
  await assert.rejects(bitcoinRpcWithBusyRetry("getblockhash", [1], { request: answer("ECONNRESET", "ECONNRESET") }), /fetch failed/u);
  await assert.rejects(bitcoinRpcWithBusyRetry("getblockhash", [1], { request: answer("ECONNREFUSED") }), /fetch failed/u);
  await assert.rejects(bitcoinRpcWithBusyRetry("sendrawtransaction", ["00"], { request: answer("ECONNRESET") }), /fetch failed/u);
  assert.equal(calls.length, 6, "only a read is sent again, and only once");
});

test("a look-up that Core answers with nothing is asked again", async () => {
  const known = { ok: true, result: { blockhash: hash("block"), confirmations: 1 } }, answers = [{ ok: true }, { ok: true }, known];
  const { tokenListingScopeEvidence } = await load("../server/proof-api.mjs", ["tokenListingScopeEvidence"], {
    bitcoinRpc: async (method) => method === "getrawtransaction" ? answers.shift()
      : { ok: true, result: method === "getblockhash" ? hash("block") : { height: 7 } } });
  const context = { indexedThroughBlock: 9, coverageHeight: 9, transactions: [] };
  const look = () => tokenListingScopeEvidence(context, "livenet", LISTING);
  assert.deepEqual([(await look()).status, (await look()).status], ["unresolved", "unresolved"]);
  assert.equal((await look()).status, "deterministically-invalid");
  assert.equal(await look(), await look());
  assert.equal(answers.length, 0);
});

test("only the raw bytes of an output make its text a record", async () => {
  const { decodedOpReturnMessages } = await load("../server/proof-api.mjs", ["decodedOpReturnMessages"]);
  // Each output as Core prints it: an opcode by its name, a push of four bytes
  // or less as a number and a longer one as hex.
  const output = (...words) => {
    const pushes = words.map((word) => /^OP_/u.test(word) ? null : Buffer.from(word));
    return { scriptpubkey_type: "op_return",
      scriptpubkey: `6a${pushes.map((push) => push ? `${Buffer.from([push.length]).toString("hex")}${push.toString("hex")}` : "75").join("")}`,
      scriptpubkey_asm: ["OP_RETURN", ...pushes.map((push) => !push ? "OP_DROP" : push.length > 4 ? push.toString("hex") : push.readIntLE(0, push.length))].join(" ") };
  };
  assert.deepEqual(decodedOpReturnMessages([output("pwm1:m:incb"), output("pwm1:m:", "Hello"), output("pwm1", ":m:Hello"), output("Hello ", "there")]),
    ["pwm1:m:incb", "pwm1:m:Hello", "pwm1:m:Hello", "Hello there"]);
  assert.deepEqual(decodedOpReturnMessages([output("OP_DROP", "pwm1:m:incb"), output("OP_DROP", "pwt1:", "mint:1")]), []);
});

test("the bytes of an output name its record in the stored rows and in the counts of the pages", async () => {
  const { canonicalTransactionDetailRows } = await load("./backfill-proof-indexer.mjs", ["canonicalTransactionDetailRows"]);
  const push = (bytes) => Buffer.concat([Buffer.from([bytes.length]), bytes]), marked = (marker) => ({ payload_hex, protocol }) =>
    protocol === marker.split(":")[0] && payload_hex.startsWith(Buffer.from(marker).toString("hex"));
  // The text alone, two texts no database text can hold, and two scripts that
  // do not end with a push.
  const forms = [(text) => push(Buffer.from(text)), (text) => push(Buffer.from([...Buffer.from(text), 0])),
    (text) => push(Buffer.from([...Buffer.from(text), 255])), (text) => Buffer.concat([push(Buffer.from(text)), Buffer.from([0xac])]),
    (text) => Buffer.concat([push(Buffer.from(text)), Buffer.from([5, 1, 2])])];
  const pages = [["pwm1:m:pwj1:", (tx) => jobsCandidateParts(tx).length > 0], ["pwm1:m:pwpay1:", (tx) => payCandidateParts(tx).length > 0],
    ["pwc1:", (tx) => indexer.protocolMessagesFromTx(tx).some(({ prefix }) => prefix === "pwc1:")]];
  for (const text of ["pwm1:m:pwj1:brief:e30", "pwm1:m:pwpay1:invoice:e30", "pwc1:repo:e30", "pwm1:m:Hello", "pwid1:x", "Hello"]) {
    for (const [index, form] of forms.entries()) {
      const tx = { txid: hash(text), vin: [{ coinbase: "00", sequence: 1 }],
        vout: [{ n: 0, value: 0, scriptPubKey: { hex: `6a${form(text).toString("hex")}`, type: "nulldata" } }] };
      const { opReturns } = canonicalTransactionDetailRows(tx), governed = text !== "Hello";
      for (const [marker, counted] of pages) assert.equal(opReturns.some(marked(marker)), counted(tx), `${marker} ${text} ${index}`);
      assert.deepEqual(opReturns.map(({ payload_text, protocol }) => [protocol, payload_text]),
        governed || index < 3 ? [[governed ? text.split(":")[0] : null, index ? null : text]] : [], `${text} ${index}`);
    }
  }
});

test("a transaction is read in one pass, as the library reads it", () => {
  const library = createRequire(import.meta.url)("bitcoinjs-lib");
  assert.notEqual(library.Transaction, bitcoin.Transaction);
  const plain = ({ ins, locktime, outs, version }) => ({ ins, locktime, outs, version });
  const read = ({ Transaction }, bytes, loose) => {
    try { return plain(Transaction.fromBuffer(bytes, loose)); } catch { return "refused"; }
  };
  const large = (count, script) => {
    const tx = new library.Transaction();
    tx.version = 0xffffffff;
    tx.locktime = 7;
    for (const [index, witness] of [[0, []], [0xffffffff, [Uint8Array.of(1), new Uint8Array(300)]]]) {
      tx.addInput(Uint8Array.from(Buffer.from(hash(`input ${index}`), "hex")), index, 0xfffffffe, new Uint8Array(index ? 0 : 253));
      tx.setWitness(tx.ins.length - 1, witness);
    }
    for (let index = 0; index < count; index += 1) tx.addOutput(script, BigInt(index));
    return Uint8Array.from(tx.toBuffer());
  };
  for (const bytes of [large(1, new Uint8Array(0)), large(253, Uint8Array.of(0x51)), large(2, new Uint8Array(70_000))]) {
    const cut = [bytes, bytes.subarray(0, -1), bytes.subarray(0, 60), Uint8Array.from(Buffer.concat([bytes, bytes]))];
    for (const part of cut) for (const loose of [false, true]) assert.deepEqual(read(bitcoin, part, loose), read(library, part, loose));
    assert.notEqual(read(bitcoin, bytes), "refused");
  }
  // The library needs half a minute for this one.
  const bytes = large(60_000, new Uint8Array(0)), start = performance.now();
  assert.equal(bitcoin.Transaction.fromBuffer(bytes).outs.length, 60_000);
  assert.ok(performance.now() - start < 5_000);
});

test("Core is asked once per run for a part that many posts name", async () => {
  const asked = [], waiting = hash("waiting"), part = (name, size) => ({ txid: hash(name), hex: "00".repeat(size), confirmations: 3, vout: [] });
  const parts = new Map([part("one", 10), part("two", 20_000_000), part("three", 20_000_000), { ...part("", 1), txid: waiting, confirmations: 0 }]
    .map((answer) => [answer.txid, answer]));
  const { linkedFileRpc } = await load("./backfill-proof-indexer.mjs", ["linkedFileRpc"], {
    bitcoinRpc: async (method, params) => { asked.push(params[0]); return method === "getblockhash" ? "hash" : parts.get(params[0]); } });
  const read = (name) => linkedFileRpc("getrawtransaction", [hash(name), true]);
  assert.equal((await read("one")).hex, (await read("one")).hex);
  assert.deepEqual(asked.splice(0), [hash("one")]);
  // What can still change is always asked again.
  for (let turn = 0; turn < 2; turn += 1) {
    await linkedFileRpc("getrawtransaction", [waiting, true]);
    await linkedFileRpc("getblockhash", [5]);
  }
  assert.deepEqual(asked.splice(0), [waiting, 5, waiting, 5]);
  // The oldest answer makes room for a new one.
  for (const name of ["two", "three", "three", "two", "one"]) await read(name);
  assert.deepEqual(asked, [hash("two"), hash("three"), hash("two"), hash("one")]);
});

test("lists of any length have a newest time and block", async () => {
  const count = 300_000, items = Array.from({ length: count }, (_, index) => ({ blockHeight: index + 1, confirmed: true }));
  const reader = await load("../server/db/proof-index-reader.mjs", ["indexedThroughBlockFromItems", "newestDateIso"]);
  const { indexedThroughBlockFromItems } = await load("../server/proof-api.mjs", ["indexedThroughBlockFromItems"]);
  assert.equal(reader.newestDateIso(items.map((item, index) => new Date(index * 1000))), new Date((count - 1) * 1000).toISOString());
  assert.equal(reader.indexedThroughBlockFromItems(items), count);
  assert.equal(indexedThroughBlockFromItems(items), count);
});

test("a block replay is kept until its block is stored", async () => {
  let replays = 0;
  const read = () => api.cachedInternalVerifierState("work-amo-v5-block:livenet:h1200000:a:b", async () => ++replays);
  await read();
  for (let index = 0; index < 40; index++) {
    await api.cachedInternalVerifierState(`token-complete:livenet:${index}:h1200000:a:b`, async () => index);
    api.pruneInternalVerifierStateCache(1_200_000);
  }
  assert.equal(await read(), 1);
  api.pruneInternalVerifierStateCache(1_200_001);
  assert.equal(await read(), 2);
});

test("a block's stored replay is read once for all its candidates", async () => {
  for (const name of ["storedCodeCandidateEventClosure", "storedJobsCandidateEventClosure", "storedPayCandidateEventClosure"]) {
    const asked = [];
    const reader = indexer.withOneTransitionRead({ query: async (sql, [, key]) => {
      asked.push(`${/work_amo_block_transitions/u.test(sql) ? "replay" : "events"} ${key}`);
      return { rows: [] };
    } });
    for (const [blockHeight, txid] of [[1, "a"], [1, "b"], [2, "c"]]) {
      await indexer[name](reader, { txid }, { blockHeight, blockHash: hash(`block ${blockHeight}`) });
    }
    assert.deepEqual(asked, ["events a", "replay 1", "events b", "events c", "replay 2"], name);
  }
});

test("eight full WORK batches retain the expanded replay and all fee traces", async () => {
  const batch = await load("./check-work-batch-raw.test.mjs", ["transaction", "ACTIVE"]);
  const message = buildWorkBatchPayload(recipients(256));
  const transactions = Array.from({ length: 8 }, (_, index) => batch.transaction({ message, inputCount: index + 1 }));
  const result = replay(transactions, { expandedLiquidity, workBatchV1: batch.ACTIVE });
  const { replayRecords, traces } = materializeReplay(result);
  assert.equal(replayRecords.length, 2_056);
  assert.equal(replayRecords.filter((r) => r.rawCandidate && r.outcome.valid && r.derived.length === 256).length, 8);
  assert.equal(traces.length, 16);
  const stored = api.storedWorkAmoV5ReplayRecords(replayRecords);
  assert.equal(stored.length, replayRecords.length);
  assert.equal(stored, replayRecords);
  assert.equal(api.storedWorkAmoV5Traces(traces, replayRecords), traces);
});

test("only a very large block's replay leaves out what it holds twice", () => {
  const event = (index) => ({ kind: "token-mint", projectionPosition: { blockHeight: 1, blockTransactionIndex: 0, protocolVout: 0, recordOrdinal: index + 1 } });
  const stored = (count) => {
    const governed = [["pay", "pwm1", true, Array.from({ length: count - 4 }, (_, index) => event(index))],
      ["pay", "pwt1", false, []], ["two", "pwt1", false, []], ["two", "pwt1", true, [event(0)]]]
      .map(([txid, protocol, valid, derived], index) => ({ derived, outcome: { valid }, output: { projection: { derived, valid } },
        position: { blockHeight: 1, blockTransactionIndex: index, protocolVout: 0, recordOrdinal: 0 }, protocol, rawCandidate: true, txid }));
    const records = workAmoV5ReplayRecordsWithDerived(governed);
    assert.equal(records.length, count + 1);
    const traces = governed.flatMap(({ txid }, index) => [
      { kind: "protocol-record", output: {}, position: index, rawWitness: {}, stateDelta: {}, txid },
      ...(governed[index + 1]?.txid === txid ? [] : [{ kind: "transaction-fee", stateDelta: {}, txid }])]);
    return { governed, records, storedRecords: api.storedWorkAmoV5ReplayRecords(records),
      storedTraces: api.storedWorkAmoV5Traces(traces, records), traces };
  };
  const usual = stored(2_055);
  assert.equal(usual.storedRecords, usual.records);
  assert.equal(usual.storedTraces, usual.traces);
  const { governed: [bond, ...others], records, storedRecords, storedTraces, traces } = stored(2_056);
  assert.deepEqual(storedRecords, [{ ...bond, output: { projection: { valid: true } } }, ...others]);
  assert.deepEqual(workAmoV5ReplayRecordsWithDerived(storedRecords).slice(1), records.slice(1));
  const short = ({ kind, position, txid }) => ({ kind, position, txid });
  assert.deepEqual(storedTraces, [short(traces[0]), traces[1], traces[2], short(traces[3]), traces[4], traces[5]]);
});

test("a block with many large WORK mails stores each Mail envelope once", async () => {
  const mail = (count) => ({ name: `mail to ${count}`, tx: { ...workMail({ vector: recipients(count) }), feeSats: String(FEE) } });
  const envelopes = (value) => JSON.stringify(value).split('"mailEnvelope":').length - 1;
  const first = sealBlock([mail(3), records("mail", "WORK send"), mail(5)]), next = sealBlock([mail(4)], first);
  const { replayRecords } = first, { traces } = materializeReplay(first.result);
  const governed = replayRecords.filter(({ rawCandidate }) => rawCandidate);
  assert.equal(envelopes(governed), 2 * (1 + 3 + 1 + 5));

  assert.equal(api.storedWorkAmoV5ReplayRecords(replayRecords), replayRecords);
  assert.equal(api.storedWorkAmoV5Traces(traces, replayRecords), traces);
  const stored = json(api.storedWorkAmoV5ReplayRecords(replayRecords, true));
  assert.equal(envelopes(stored), 2 * 2);
  assert.deepEqual(workAmoV5ReplayRecordsWithDerived(stored), replayRecords);
  const pwt1 = (rows) => rows.filter(({ kind }) => kind !== "transaction-fee").filter((_, index) => governed[index].protocol === "pwt1");
  const shortTraces = api.storedWorkAmoV5Traces(traces, replayRecords, true), outputs = pwt1(stored).map(({ output }) => output);
  assert.deepEqual(pwt1(shortTraces), pwt1(traces).map((trace, index) => ({ ...trace, output: outputs[index] })));
  assert.equal(envelopes(shortTraces), 2 * 2);

  // A record whose recipients do not all repeat its own envelope is stored as it is.
  const odd = json(replayRecords), batch = odd.find(({ output }) => output.mailEnvelope);
  batch.derived[1].mailEnvelope.subject = "other";
  assert.equal(api.storedWorkAmoV5ReplayRecords(odd, true).find(({ txid, protocol }) => txid === batch.txid && protocol === "pwt1"), batch);

  // The WORK history of later blocks holds the envelope in the batch's own row.
  const history = ({ result }, opening = {}) => projectWorkAmoV5RawEvents(opening, result.events, result.workState);
  const whole = history(first), short = api.storedWorkAmoV5WorkProjection(whole);
  assert.deepEqual([envelopes(whole), envelopes(short)], [2 + 3 + 5, 2]);
  assert.deepEqual({ ...short, transfers: whole.transfers }, whole);
  assert.deepEqual(short.transfers, whole.transfers.map(({ mailEnvelope, ...transfer }) => transfer));
  assert.deepEqual(api.storedWorkAmoV5WorkProjection(history(next, json(short))), api.storedWorkAmoV5WorkProjection(history(next, whole)));
  const plain = history(sealBlock([records("WORK send")]));
  assert.equal(api.storedWorkAmoV5WorkProjection(plain), plain);

  // Only what would not fit is stored in the short form.
  const { workMailEnvelopesFillReplay: fills } = await load("../server/proof-api.mjs", ["workMailEnvelopesFillReplay"],
    { WORK_AMO_V5_FULL_REPLAY_JSON_MAX: 100_000 });
  const repeated = replayRecords.filter(({ output }) => output.mailEnvelope)
    .reduce((sum, { derived, output }) => sum + 5 * derived.length * JSON.stringify(output.mailEnvelope).length, 0);
  assert.ok(repeated > 5_000 && repeated < 100_000, `${repeated}`);
  const state = (size) => "x".repeat(size - 2);
  assert.equal(fills(replayRecords, [state(100_000 - repeated)]), false);
  assert.equal(fills(replayRecords, [state(60_000 - repeated), state(40_001)]), true);
  assert.equal(fills(sealBlock([mail(2)]).replayRecords, [state(200_000)]), false, "a small mail is not what fills it");
  assert.equal(fills(sealBlock([records("mail", "WORK send")]).replayRecords, [state(200_000)]), false);
});

test("twice as many records take about twice the work", async (context) => {
  const session = new Session();
  session.connect();
  context.after(() => session.disconnect());
  await session.post("Profiler.enable");
  await session.post("Profiler.startPreciseCoverage", { callCount: true });
  // Function calls made while one transaction of so many records is stored.
  const calls = async (texts) => {
    const action = transaction(`${texts.length} of ${texts[0]}`, texts);
    await session.post("Profiler.takePreciseCoverage");
    await storeBlock([action]);
    const { result } = await session.post("Profiler.takePreciseCoverage");
    return result.reduce((sum, { functions }) => functions.reduce((total, { ranges }) => total + ranges[0].count, sum), 0);
  };
  for (const prefix of ["pwt1:", "pwid1:", "pwdns1:", "pwb1:", "pwa1:", "pwc1:", "pwm1:"]) {
    const text = prefix === "pwm1:" ? "pwm1:m:Hello" : `${prefix}x`;
    await storeBlock([transaction(`first ${text}`, [text])]);
    const [once, twice] = [await calls(Array(50).fill(text)), await calls(Array(100).fill(text))];
    assert.ok(twice < 2.5 * once, `${prefix} ${once} calls for 50 records, ${twice} for 100`);
  }
});
