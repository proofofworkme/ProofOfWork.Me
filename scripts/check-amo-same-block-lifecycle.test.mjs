import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import * as bitcoin from "bitcoinjs-lib";
import ts from "typescript";
import { materializeReplay } from "../deploy/amo-expanded-liquidity-replay/records.mjs";
import { normalizeExpandedLiquidityPins } from "../server/work-amo-expanded-liquidity.mjs";
import { projectWorkAmoV5RawEvents } from "../server/work-amo-v5-raw.mjs";
import { WORK_AMO_V8_AUTH_VERSION, WORK_AMO_V8_MODELS } from "../server/work-amo-v8.mjs";
import { WORK_TOKEN_ID } from "../server/work-units.mjs";
import { WORK_AMO_LIQUIDITY_FEE_SATS, WORK_AMO_LIQUIDITY_FEE_SCRIPT } from "../src/shared/protocol/workAmoExpandedLiquidity.mjs";
import { createOwnerOutputCommitmentFixture, signOwnerOutputCommitmentPsbt } from "../tests/fixtures/ownerOutputCommitment.mjs";
import { ACTOR as SELLER, carrier, FEE, hydrated, recipients, REGISTRY, script } from "../tests/fixtures/workMailBatch.mjs";
import { ACTIVE, HEIGHT, replay } from "../tests/fixtures/workMailBatchReplay.mjs";

// The API answers each transaction of a block from the state after the whole
// block. These tests run the raw replay, the API's row builder and the
// indexer's recovery, binding, event store and coverage check as they are.
// Only the HTTP read, the database and the writers of the transaction and
// listing tables are replaced.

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

const api = await load("../server/proof-api.mjs", ["tokenVerifierItemsFromState"]);
let answer, listingRows;
const indexer = await load("./backfill-proof-indexer.mjs", [
  "canonicalRecoveryItemsForTx", "protocolMessagesFromTx", "bindPreparedTransactionsToWorkAmoV5Replay",
  "persistPreparedProtocolItems", "workAmoV5CanonicalBlockEventSet",
  "workMarketV2EventIsActionBound", "workMarketV2ProjectionCanMutate",
], {
  readJson: async (url) => answer(new URL(url).searchParams.get("txid")),
  upsertTransaction: async (client, item) => ({ confirmed: true, blockHeight: item.blockHeight, blockIndex: item.blockIndex,
    blockTime: item.blockTime }),
  upsertProjection: async (client, source, item, status) => listingRows.push({ item, source, status }),
});

const json = (value) => JSON.parse(JSON.stringify(value));
const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const hash = (label) => Buffer.from(bitcoin.crypto.sha256(Buffer.from(label))).toString("hex");
const BUYER = recipients(1)[0].recipientAddress;
const TICKET = 546;
const sellerPublicKey = Buffer.from(bitcoin.script.decompile(bitcoin.Transaction.fromHex(
  createOwnerOutputCommitmentFixture().transactionEvidence.rawTransactionHex).ins[0].script)[1]).toString("hex");
const expandedLiquidity = normalizeExpandedLiquidityPins({ ...ACTIVE.declaration, txid: hash("declaration"),
  firstEligibleBlockOffset: 1, firstEligibleTransactionIndex: 1 });

// One action: a coin of its sender pays exactly the outputs and the miner fee.
function transaction(name, sender, message, outputs, tickets = []) {
  const tx = new bitcoin.Transaction();
  tx.version = 2;
  const paid = outputs.reduce((sum, [, value]) => sum + value, FEE) - TICKET * tickets.length;
  const inputs = [{ txid: hash(name), vout: 0, address: sender, value: paid },
    ...tickets.map((list) => ({ txid: list.tx.txid, vout: 2, address: SELLER, value: TICKET }))];
  for (const { txid, vout } of inputs) tx.addInput(Buffer.from(txid, "hex").reverse(), vout);
  for (const [output, value] of outputs) tx.addOutput(output, BigInt(value));
  const prevouts = inputs.map(({ address, value }) => ({ scriptpubkey: Buffer.from(script(address)).toString("hex"), value: String(value) }));
  return { name, tx: { ...hydrated(tx, prevouts), feeSats: String(FEE) } };
}
const registry = [script(REGISTRY), TICKET];
function list(face, name = "List") {
  const terms = { ...WORK_AMO_V8_MODELS, version: WORK_AMO_V8_AUTH_VERSION, tokenId: WORK_TOKEN_ID, ticker: "WORK",
    unitFaceProofs: face, network: "livenet", nonce: `${name}-${face}`, buyerAddress: "", expiresAt: "",
    registryAddress: REGISTRY, sellerAddress: SELLER, sellerPublicKey, anchorVout: 2, anchorValueSats: TICKET,
    anchorSigHashType: 0x83, anchorType: "sale-ticket-v1", anchorScriptPubKey: Buffer.from(script(SELLER)).toString("hex") };
  const message = `pwt1:list5:${encode(terms)}`;
  const liquidity = face === 250_000 ? [[Buffer.from(WORK_AMO_LIQUIDITY_FEE_SCRIPT, "hex"), WORK_AMO_LIQUIDITY_FEE_SATS]] : [];
  return { ...transaction(name, SELLER, message, [registry, [carrier(message), 0], [script(SELLER), TICKET], ...liquidity]), face, terms };
}
function seal(listing, name = "Seal") {
  // The seller signs the ticket for exactly this sale.
  const ticket = new bitcoin.Psbt();
  ticket.addInput({ hash: listing.tx.txid, index: 2, nonWitnessUtxo: Buffer.from(listing.tx.hex, "hex") });
  ticket.addOutput({ script: script(SELLER), value: BigInt(listing.face + TICKET) });
  const signed = bitcoin.Psbt.fromHex(signOwnerOutputCommitmentPsbt(ticket.toHex(), { hashType: 0x83 }));
  const [signature] = bitcoin.script.decompile(signed.data.inputs[0].finalScriptSig);
  const terms = { ...listing.terms, anchorTxid: listing.tx.txid, anchorSignature: Buffer.from(signature).toString("hex") };
  const message = `pwt1:seal5:${listing.tx.txid}:${encode(terms)}`;
  return { ...transaction(name, SELLER, message, [registry, [carrier(message), 0]]), terms };
}
function buy(listing, sealed) {
  const message = `pwt1:buy5:${listing.tx.txid}:${BUYER}:${encode(sealed.terms)}`;
  return transaction("Buy", BUYER, message, [registry, [script(SELLER), listing.face + TICKET], [carrier(message), 0]], [listing]);
}
function delist(listing) {
  const message = `pwt1:delist5:${listing.tx.txid}`;
  return transaction("Delist", SELLER, message, [registry, [carrier(message), 0]], [listing]);
}

// One sealed block after `previous`, with the API's answer for each transaction.
function sealBlock(actions, previous) {
  const height = previous ? previous.height + 1 : HEIGHT;
  const result = replay(actions.map(({ tx }) => tx), { height, workMailBatchV1: null, expandedLiquidity,
    ...(previous && { expectedPreviousBlockHash: previous.hash, openingEconomicState: previous.result.economicState,
      openingGenericState: previous.result.genericState, openingIdState: previous.result.idState,
      openingWorkState: previous.result.workState }) });
  const { replayRecords } = materializeReplay(result);
  const block = { actions, height, result, hash: result.economicState.throughBlockHash,
    previousHash: previous?.hash ?? ACTIVE.declaration.blockHash,
    rows: json(projectWorkAmoV5RawEvents(previous?.rows ?? {}, result.events, result.workState)) };
  block.transition = { blockHash: block.hash, blockHeight: height, eventCount: replayRecords.length, network: "livenet",
    payload: { expandedLiquidity: result.expandedLiquidity }, protocolRecordCount: actions.length,
    rawProtocolCandidateCount: actions.length, replayRecords, transactionCount: actions.length };
  block.answers = new Map(actions.map(({ tx }) => [tx.txid, json(api.tokenVerifierItemsFromState(
    { ...block.rows, canonicalCoverage: true }, tx.txid, { requireConfirmed: true, requiredBlockHeight: height },
  ).filter((item) => item.confirmed === true && item.blockHeight === height))]));
  return block;
}

const coreOutput = ({ scriptpubkey, value }) => {
  const output = Buffer.from(scriptpubkey, "hex");
  return { value: Number(value) / 1e8, scriptPubKey: { hex: scriptpubkey,
    ...(output[0] === bitcoin.opcodes.OP_RETURN ? {} : { address: bitcoin.address.fromOutputScript(output) }) } };
};
const coreTransaction = (block, { tx }, index) => ({ txid: tx.txid, hex: tx.hex, height: block.height, blocktime: 1_790_000_000,
  _powBlockHash: block.hash, _powBlockIndex: index + 1, _powPreviousBlockHash: block.previousHash,
  vin: tx.vin.map((input) => ({ ...input, prevout: coreOutput(input.prevout) })),
  vout: tx.vout.map((output, n) => ({ n, ...coreOutput(output) })) });

async function bind(block) {
  answer = (txid) => ({ network: "livenet", txid, blockHash: block.hash, previousBlockHash: block.previousHash,
    indexedThroughBlock: block.height, source: "canonical-block-scan-db-core-credit-verifier", items: json(block.answers.get(txid)) });
  const prepared = [];
  for (const [index, action] of block.actions.entries()) {
    const rawTx = coreTransaction(block, action, index);
    prepared.push({ txid: rawTx.txid, rawTx,
      items: await indexer.canonicalRecoveryItemsForTx(rawTx, indexer.protocolMessagesFromTx(rawTx)) });
  }
  return indexer.bindPreparedTransactionsToWorkAmoV5Replay(prepared, block.transition);
}

// Stores one block and runs the check that refuses it when a sealed record has no event.
async function store(block) {
  const prepared = await bind(block), events = [];
  const client = { query: async (sql, values = []) => {
    if (/INSERT INTO proof_indexer\.events \(/u.test(sql)) {
      const [, eventKey, txid, protocol, kind, status, valid, errors, amount, , , , , rawPayload, payload, vout, index, ordinal] = values;
      const { rawTx } = prepared.find((entry) => entry.txid === txid);
      events.push({ event_key: eventKey, txid, protocol, kind, status, valid, validation_errors: errors, amount_sats: String(amount),
        block_height: block.height, block_index: index, protocol_vout: vout, record_ordinal: ordinal, raw_payload: rawPayload,
        payload: JSON.parse(payload), raw_tx: rawTx, fee_sats: String(FEE) });
      return { rows: [{ event_id: events.length, ...events.at(-1) }] };
    }
    return { rows: /FROM proof_indexer\.events event_row/u.test(sql) ? events : [] };
  } };
  listingRows = [];
  for (const { items } of prepared) await indexer.persistPreparedProtocolItems(client, items);
  await indexer.workAmoV5CanonicalBlockEventSet(client, block.transition);
  for (const { item, source, status } of listingRows) {
    assert.equal(await indexer.workMarketV2ProjectionCanMutate(client, item, status, "", source), true);
  }
  const name = (txid) => block.actions.find(({ tx }) => tx.txid === txid).name;
  return events.map(({ kind, amount_sats: amount, payload, txid }) => ({ action: name(txid), amount: Number(amount), kind, payload }));
}

async function storeBlocks(blocks) {
  const sealedBlocks = [], events = [];
  for (const actions of blocks) {
    const block = sealBlock(actions, sealedBlocks.at(-1));
    assert.ok(block.result.events.every((event) => event.valid), "the raw replay accepts every action");
    sealedBlocks.push(block);
    events.push(...await store(block));
  }
  return { sealedBlocks, events };
}

// A stored row without what every block changes: its hash and the commitments over it.
const withoutBlock = ({ payload }, block) => JSON.parse(JSON.stringify(payload)
  .replaceAll(block.hash, "this block").replace(/"sha256":"[0-9a-f]{64}"/gu, '"sha256":"commitment"'));

for (const face of [25_000, 250_000]) {
  test(`a ${face.toLocaleString("en-US")} List stores with its Seal, Delist or Buy in the same or the next block`, async () => {
    const listing = list(face), sealed = seal(listing), bought = buy(listing, sealed), delisted = delist(listing);
    const LIST = ["List", "token-listing", face === 250_000 ? 6_006 : 546], SEAL = ["Seal", "token-listing-sealed", 546];
    const DELIST = ["Delist", "token-listing-closed", 546];
    const BUY = [["Buy", "token-sale", face], ["Buy", "token-listing-closed", 546]];
    const alone = await storeBlocks([[listing]]);
    for (const [blocks, expected] of [
      [[[listing], [sealed]], [LIST, SEAL]],
      [[[listing, sealed]], [LIST, SEAL]],
      [[[listing, delisted]], [LIST, DELIST]],
      [[[listing, sealed, bought]], [LIST, SEAL, ...BUY]],
      [[[listing, sealed, delisted]], [LIST, SEAL, DELIST]],
      [[[listing], [sealed, bought]], [LIST, SEAL, ...BUY]],
      [[[listing], [sealed, delisted]], [LIST, SEAL, DELIST]],
    ]) {
      const label = blocks.map((actions) => actions.map(({ name }) => name).join(" + ")).join(" | ");
      const { sealedBlocks, events } = await storeBlocks(blocks);
      assert.deepEqual(events.map(({ action, amount, kind }) => [action, kind, amount]), expected, label);
      assert.deepEqual(withoutBlock(events[0], sealedBlocks[0]), withoutBlock(alone.events[0], alone.sealedBlocks[0]),
        `${label}: the List keeps the row it has when nothing else is in its block`);
      assert.deepEqual(events[0].payload.frozenTerms,
        sealedBlocks[0].transition.replayRecords[0].output.projection.frozenTerms, label);
      // The stored rows hold every proof the raw replay counted, and no other.
      const total = (sales) => String(events.filter(({ kind }) => sales === (kind === "token-sale"))
        .reduce((sum, { amount }) => sum + amount, 0));
      const { tokenMarketplaceFeeSats, tokenSaleVolumeSats } = sealedBlocks.at(-1).result.economicState.baseState;
      assert.deepEqual([total(false), total(true)], [tokenMarketplaceFeeSats, tokenSaleVolumeSats], label);
    }
  });
}

test("a List row that names an action its sealed block does not hold is still refused", async () => {
  const listing = list(25_000), other = list(25_000, "Other"), sealed = seal(listing);
  const actions = [listing, sealed, seal(listing, "SecondSeal"), delist(listing), other, seal(other, "OtherSeal")];
  const accepted = async (change = () => {}) => {
    const block = sealBlock(actions), [item] = block.answers.get(listing.tx.txid);
    const record = (name) => block.transition.replayRecords.find(({ txid }) => txid === actions.find((action) => action.name === name).tx.txid);
    // Lets the API's row name another record of the same block as its Seal or its close.
    const point = (action, name) => {
      const { position, txid } = record(name);
      Object.assign(item, { [`${action}BlockHash`]: position.blockHash, [`${action}BlockHeight`]: position.blockHeight,
        [`${action}BlockIndex`]: position.blockTransactionIndex, [`${action}Confirmed`]: true,
        [`${action}ProtocolVout`]: position.protocolVout, [`${action}RecordOrdinal`]: position.recordOrdinal, [`${action}Txid`]: txid });
    };
    assert.deepEqual([record("Seal"), record("SecondSeal"), record("Delist")].map(({ outcome }) => outcome.valid), [true, false, true]);
    assert.deepEqual([item.sealTxid, item.closedTxid], [record("Seal").txid, record("Delist").txid]);
    assert.equal(indexer.workMarketV2EventIsActionBound(item, "token-listing", listing.tx.txid), false, "the API's row alone is refused");
    change(item, point, record);
    const [bound] = (await bind(block)).find(({ txid }) => txid === listing.tx.txid).items;
    assert.equal(bound.item.valid, true);
    return indexer.workMarketV2EventIsActionBound(bound.item, "token-listing", listing.tx.txid);
  };
  assert.equal(await accepted(), true, "both later actions are in the sealed block");
  for (const [reason, change] of Object.entries({
    "a Seal the replay refused": (item, point, record) => {
      point("seal", "SecondSeal");
      record("SecondSeal").output.projection.listingId = listing.tx.txid;
    },
    "the Seal of another listing": (item, point) => point("seal", "OtherSeal"),
    "its Delist as its Seal": (item, point) => point("seal", "Delist"),
    "its Seal as its close": (item, point) => point("closed", "Seal"),
    "another transaction at the Seal's position": (item) => { item.sealTxid = hash("elsewhere"); },
    "a Seal in another block": (item) => { item.sealBlockHash = hash("elsewhere"); },
    "a Seal at another height": (item) => { item.sealBlockHeight += 1; },
    "a Seal at another transaction index": (item) => { item.sealBlockIndex += 100; },
    "a Seal at another output": (item) => { item.sealProtocolVout += 1; },
    "a Seal at another record": (item) => { item.sealRecordOrdinal += 1; },
    "a Seal without a position": (item) => { delete item.sealBlockIndex; },
    "a close in another block": (item) => { item.closedBlockHash = hash("elsewhere"); },
    "a sale": (item) => { item.saleTxid = hash("elsewhere"); },
  })) {
    assert.equal(await accepted(change), false, reason);
  }
});
