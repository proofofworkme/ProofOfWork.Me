// Runs the real API and the real indexer against a private PostgreSQL 16 and records what each
// layer holds after every step. Made by hand: the raw blocks, Bitcoin Core's answers about them,
// and the database as it stood after the first block.
import { execFile, spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer as createHttpServer } from "node:http";
import { createServer as createSocketServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import * as secp from "@bitcoinerlab/secp256k1";
import { Block, Transaction, address, opcodes, payments, script } from "bitcoinjs-lib";
import pg from "pg";
import { createAmoBrowseSnapshotStore } from "../server/amo-browse-snapshot.mjs";
import { expandedLiquidityDeclarationRecord, normalizeExpandedLiquidityPins } from "../server/work-amo-expanded-liquidity.mjs";
import { expandedLiquidityV2DeclarationRecord, normalizeExpandedLiquidityV2Pins } from "../server/work-amo-expanded-liquidity-v2.mjs";
import * as raw from "../server/work-amo-v5-raw.mjs";
import * as v5 from "../server/work-amo-v5.mjs";
import { WORK_AMO_V6_BLOCK_SEQUENCER_MODEL } from "../server/work-amo-v6.mjs";
import * as v8 from "../server/work-amo-v8.mjs";
import * as latch from "../server/work-amo-v8-activation-latch.mjs";
import { workAmoV8DeclarationCommitment } from "../server/work-amo-v8-declaration.mjs";
import * as units from "../server/work-units.mjs";
import { workAmoLiquidityTier } from "../src/shared/protocol/workAmoExpandedLiquidity.mjs";

const { WORK_AMO_V5_DECLARATION_AUTHORITY_SCRIPT_PUBKEY: AUTHORITY, WORK_AMO_V5_DECLARATION_REGISTRY_ADDRESS: REGISTRY } = v5;
const WORK = units.WORK_TOKEN_ID, SUPPLY = String(v8.WORK_AMO_V8_MAX_SUPPLY_SUBATOMS);
const TICKET = 546, MINER_FEE = 300;
// Below the WORK Batch and mail batch eras, which would need their own discovery history.
export const START = 972_900;

const hex = bytes => Buffer.from(bytes).toString("hex");
const reversed = value => Buffer.from(value).reverse();
const sha256 = value => createHash("sha256").update(value).digest("hex");
const scriptOf = owner => /^[0-9a-f]+$/u.test(owner) ? owner : hex(address.toOutputScript(owner));
const spentOf = input => ({ txid: hex(reversed(input.hash)), vout: input.index });

// Signs the sale tickets of these blocks. It owns nothing on any network.
const fixtureKey = Buffer.alloc(32, 17), sellerKey = Buffer.from(secp.pointFromScalar(fixtureKey, true));
const SELLER = payments.p2pkh({ pubkey: sellerKey }).address, BUYER = "1F1p9UEHuH5KTFR7Zsx93Khdrqhj6t5nFv";

/* The blocks */

function transaction(inputs, outputs) {
  const tx = new Transaction();
  tx.version = 2;
  for (const { txid, vout } of inputs) tx.addInput(reversed(Buffer.from(txid, "hex")), vout);
  for (const [owner, sats] of outputs) tx.addOutput(Buffer.from(scriptOf(owner), "hex"), BigInt(sats));
  return tx;
}

function block(step, height, previousHash, transactions) {
  const coinbase = new Transaction();
  coinbase.addInput(Buffer.alloc(32), 0xffffffff, 0xffffffff, script.compile([script.number.encode(height)]));
  coinbase.addOutput(Buffer.from("51", "hex"), 0n);
  const value = Object.assign(new Block(), { version: 1, prevHash: reversed(Buffer.from(previousHash, "hex")), bits: 0x1d00ffff, nonce: 0,
    timestamp: 1_790_000_000 + (height - START) * 600, transactions: [coinbase, ...transactions] });
  value.merkleRoot = Block.calculateMerkleRoot(value.transactions);
  return { step, height, hash: value.getId(), previousHash, header: value.toHex(true), time: value.timestamp,
    transactions: value.transactions, txids: value.transactions.map(tx => tx.getId()) };
}

// `with2500000: false` gives the same blocks without any 2,500,000-proof transaction.
export function buildChain({ with2500000 = true } = {}) {
  const coins = [];
  // Pays the outputs and the miner fee from one old coin of `owner`, plus the spent tickets.
  function send(owner, outputs, tickets = []) {
    const paid = outputs.reduce((total, [, sats]) => total + sats, MINER_FEE) - tickets.length * TICKET;
    const coin = transaction([{ txid: "07".repeat(32), vout: coins.length }], [[owner, paid]]);
    coins.push(coin);
    return transaction([{ txid: coin.getId(), vout: 0 }, ...tickets], outputs);
  }
  const record = text => [hex(script.compile([opcodes.OP_RETURN, Buffer.from(text)])), 0];
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const registryFee = [REGISTRY, 546];

  function list(face, nonce, wrongFee = {}) {
    const fees = (workAmoLiquidityTier(face)?.fees ?? []).map(fee => [fee.address, wrongFee[fee.address] ?? fee.sats]);
    const auth = { ...v8.WORK_AMO_V8_MODELS, version: "pwt-sale-v8", tokenId: WORK, ticker: "WORK", unitFaceProofs: face, network: "livenet",
      nonce, buyerAddress: "", expiresAt: "", registryAddress: REGISTRY, sellerAddress: SELLER, sellerPublicKey: hex(sellerKey),
      anchorVout: 2, anchorValueSats: TICKET, anchorSigHashType: 0x83, anchorType: "sale-ticket-v1", anchorScriptPubKey: scriptOf(SELLER) };
    const tx = send(SELLER, [registryFee, record(`pwt1:list5:${encode(auth)}`), [SELLER, TICKET], ...fees]);
    return { auth, tx, face, ticket: { txid: tx.getId(), vout: 2 } };
  }
  function seal(listing) {
    const sale = transaction([listing.ticket], [[SELLER, listing.face + TICKET]]);
    const digest = sale.hashForSignature(0, Buffer.from(scriptOf(SELLER), "hex"), 0x83);
    listing.sealed = encode({ ...listing.auth, anchorTxid: listing.ticket.txid,
      anchorSignature: hex(script.signature.encode(secp.sign(digest, fixtureKey), 0x83)) });
    return send(SELLER, [registryFee, record(`pwt1:seal5:${listing.ticket.txid}:${listing.sealed}`)]);
  }
  const buy = listing => send(BUYER, [registryFee, [SELLER, listing.face + TICKET],
    record(`pwt1:buy5:${listing.ticket.txid}:${BUYER}:${listing.sealed}`)], [listing.ticket]);
  const delist = listing => send(SELLER, [registryFee, record(`pwt1:delist5:${listing.ticket.txid}`)], [listing.ticket]);

  const from = { firstEligibleBlockOffset: 1, firstEligibleTransactionIndex: 0 };
  const fromV2 = { firstEligibleBlockOffset: 2, firstEligibleTransactionIndex: 2 };
  const declare = text => send(AUTHORITY, [registryFee, record(text), [AUTHORITY, 7000]]);
  const declaration = declare(expandedLiquidityDeclarationRecord(from));
  const declarationV2 = declare(expandedLiquidityV2DeclarationRecord(fromV2));
  const small = list(25_000, "small"), middle = list(250_000, "middle");
  const early = list(2_500_000, "one position early"), large = list(2_500_000, "sold");
  const underpaid = list(2_500_000, "one proof short", { "15uuUe7ZUgHKxEKp2KSXTkSGJr6yoGNvhs": 54_599 });
  const withdrawn = list(2_500_000, "delisted");
  const mail = send(BUYER, [[SELLER, 1000], record("pwm1:m:Nothing about the marketplace")]);
  const largeSeal = seal(large), largeBuy = buy(large), withdrawnDelist = delist(withdrawn);

  const tier = (...transactions) => with2500000 ? transactions : [];
  const blocks = [block("start", START, "0b".repeat(32), coins)];
  for (const [step, transactions] of Object.entries({
    declared: [declaration, declarationV2],
    smaller: [small.tx, middle.tx],
    opened: tier(early.tx, large.tx, underpaid.tx, withdrawn.tx),
    carried: [mail],
    sealed: tier(largeSeal),
    closed: tier(largeBuy, withdrawnDelist),
  })) blocks.push(block(step, START + blocks.length, blocks.at(-1).hash, transactions));

  const pins = (tx, boundary) => ({ txid: tx.getId(), blockHeight: START + 1, blockHash: blocks[1].hash,
    blockTransactionIndex: blocks[1].txids.indexOf(tx.getId()), protocolVout: 1, recordOrdinal: 0, registryPaymentVout: 0, ...boundary });
  const named = { declaration, declarationV2, small: small.tx, middle: middle.tx, early: early.tx, large: large.tx, underpaid: underpaid.tx,
    withdrawn: withdrawn.tx, mail, seal: largeSeal, buy: largeBuy, delist: withdrawnDelist };
  return {
    blocks, buyer: BUYER, txids: Object.fromEntries(Object.entries(named).map(([name, tx]) => [name, tx.getId()])),
    declaration: normalizeExpandedLiquidityPins(pins(declaration, from)),
    declarationV2: normalizeExpandedLiquidityV2Pins(pins(declarationV2, fromV2)),
  };
}

/* Bitcoin Core, which has reached the block `tip` */

function coreOutput({ script: output, value }, n) {
  let owner;
  try { owner = address.fromOutputScript(output); } catch { /* A record or an unusual script has no address. */ }
  const type = owner ? "pubkeyhash" : output[0] === opcodes.OP_RETURN ? "nulldata" : "nonstandard";
  return { n, value: Number(value) / 1e8, scriptPubKey: { asm: script.toASM(output), hex: hex(output), type, ...(owner && { address: owner }) } };
}

function coreTransaction(tx) {
  return { txid: tx.getId(), version: tx.version, size: tx.byteLength(), vsize: tx.virtualSize(), weight: tx.weight(),
    locktime: tx.locktime, hex: tx.toHex(), vout: tx.outs.map(coreOutput),
    vin: tx.ins.map(input => tx.isCoinbase() ? { coinbase: hex(input.script), sequence: input.sequence }
      : { ...spentOf(input), scriptSig: { asm: "", hex: "" }, sequence: input.sequence }) };
}

function coreAnswer({ blocks }, tip, method, [first, second]) {
  const known = blocks.filter(({ height }) => height <= tip), last = known.at(-1);
  const refuse = (code, message) => { throw Object.assign(new Error(message), { code }); };
  const containing = txid => known.find(({ txids }) => txids.includes(txid));
  if (method === "getblockcount") return last.height;
  if (method === "getbestblockhash") return last.hash;
  if (method === "getblockchaininfo") return { chain: "main", blocks: last.height, headers: last.height, bestblockhash: last.hash,
    initialblockdownload: false, pruned: false, time: last.time, mediantime: last.time, verificationprogress: 1, warnings: "" };
  if (method === "getblockhash") return (known.find(({ height }) => height === first) ?? refuse(-8, "Block height out of range")).hash;
  if (method === "getblock" || method === "getblockheader") {
    const found = known.find(({ hash }) => hash === first) ?? refuse(-5, "Block not found");
    if (method === "getblockheader" && second === false) return found.header;
    const next = known.find(({ height }) => height === found.height + 1);
    return { hash: found.hash, height: found.height, previousblockhash: found.previousHash, ...(next && { nextblockhash: next.hash }),
      confirmations: last.height - found.height + 1, time: found.time, mediantime: found.time, nTx: found.txids.length,
      merkleroot: hex(reversed(Block.fromHex(found.header).merkleRoot)),
      ...(method === "getblock" && { tx: second === 1 ? found.txids : found.transactions.map(coreTransaction) }) };
  }
  if (method === "getrawtransaction") {
    const found = containing(first) ?? refuse(-5, "No such mempool or blockchain transaction");
    const tx = found.transactions[found.txids.indexOf(first)];
    return second ? { ...coreTransaction(tx), blockhash: found.hash, confirmations: last.height - found.height + 1,
      time: found.time, blocktime: found.time } : tx.toHex();
  }
  if (method === "gettxout") {
    const found = containing(first);
    if (!found || known.some(({ transactions }) => transactions.some(tx => tx.ins.some(input =>
      input.index === second && spentOf(input).txid === first)))) return null;
    const tx = found.transactions[found.txids.indexOf(first)];
    return { bestblock: last.hash, confirmations: last.height - found.height + 1, coinbase: tx.isCoinbase(), ...coreOutput(tx.outs[second], second) };
  }
  return refuse(-32601, `Method not found: ${method}`);
}

/* The database after the block at START */

// The confirmed V8 declaration, as production states it.
const V8_PINS = { activationHeight: 960_601, declarationBlockHash: "00000000000000000001ec938998cde4fd86ee6e3c672a6d3d95200cd8a984ac",
  declarationBlockIndex: 2369, declarationHeight: 960_600, declarationMemoBytes: 5593,
  declarationMemoSha256: "1ba53b285f95f8d69f0272c8e75c76b09cd3bd26281c68e665749368e7694528", declarationProtocolVout: 3,
  declarationRecordOrdinal: 0, declarationRegistryPaymentVout: 4,
  declarationTxid: "f90e1faf572ef8253ca5959731b9d9e99c74bced4397380059878936712bee7a" };

function v8Records() {
  const at = "2026-08-01T00:00:00.000Z", text = workAmoV8DeclarationCommitment();
  const paid = { authorityScriptPubKey: AUTHORITY, inputCount: 1, outputCount: 6, registryAddress: REGISTRY, registryPaymentSats: "546" };
  const evidence = { ...paid, blockHash: V8_PINS.declarationBlockHash, blockHeight: V8_PINS.declarationHeight,
    blockTransactionIndex: V8_PINS.declarationBlockIndex, payloadBytes: V8_PINS.declarationMemoBytes, payloadSha256: V8_PINS.declarationMemoSha256,
    protocol: "pwm1", protocolVout: V8_PINS.declarationProtocolVout, recordOrdinal: 0, registryPaymentVout: V8_PINS.declarationRegistryPaymentVout,
    txid: V8_PINS.declarationTxid };
  const sorted = JSON.stringify(Object.fromEntries(Object.entries(evidence).sort(([a], [b]) => a < b ? -1 : 1)));
  const none = { count: 0, payloadBytes: 2, sha256: sha256("[]") }, rows = { balances: none, listings: none };
  const commitment = { model: v5.WORK_AMO_V5_PAYLOAD_COMMITMENT_MODEL, payloadBytes: 1, sha256: "33".repeat(32) };
  return {
    "workPrecisionV2Migration:livenet": { ...V8_PINS, activationOpening: { declarationClosingStatePayloadBytes: 1,
        declarationClosingStateSha256: "11".repeat(32), declarationTransitionModel: WORK_AMO_V6_BLOCK_SEQUENCER_MODEL,
        legacyTokenStateCommitment: commitment, subatomTokenStateCommitment: commitment },
      after: rows, before: rows, completedAt: at, updatedAt: at, conversionFactor: "100000000",
      declarationEvidence: { ...evidence, commitmentSha256: sha256(`ProofOfWork.Me/WORK-PRECISION-V2-DECLARATION-EVIDENCE/v1\n${sorted}`),
        coreVerified: true, evidenceComplete: true, indexVerified: true, model: "canonical-work-precision-v2-declaration-core-index-evidence-v1" },
      declarationTextBytes: text.payloadBytes, declarationTextSha256: text.payloadSha256, decimals: 16, legacyDecimals: 8,
      derivedProjectionPolicy: "invalidate-and-replay-from-activation", globalPrecisionModel: units.WORK_PRECISION_V2_MODEL,
      legacyProjectionModel: units.WORK_ATOMIC_PROJECTION_MODEL, projectionModel: units.WORK_SUBATOM_PROJECTION_MODEL,
      maxSupplySubatoms: SUPPLY, mintAmountSubatoms: String(v8.WORK_AMO_V8_MINT_AMOUNT_SUBATOMS),
      migrationModel: units.WORK_PRECISION_V2_MIGRATION_MODEL, model: units.WORK_PRECISION_V2_MIGRATION_MODEL, network: "livenet",
      rawConfirmedHistoryMutation: "none", relicCutover: { ...none, items: [], model: v8.WORK_AMO_V8_RELIC_CUTOVER_MODEL },
      replayFromHeight: V8_PINS.activationHeight,
      snapshotPolicy: "preserve-preactivation-canonical-invalidate-wrong-era-derived-require-post-migration-current-snapshot",
      status: "complete", transferVersion: v8.WORK_AMO_V8_TRANSFER_VERSION, unitScale: units.WORK_SUBATOM_UNIT_SCALE_TEXT,
      version: v8.WORK_AMO_V8_AUTH_VERSION },
    [latch.WORK_AMO_V8_ACTIVATION_LATCH_META_KEY]: { ...V8_PINS, ...paid, coreVerified: true, evidenceComplete: true, indexVerified: true,
      firstObservedTipHash: "ef".repeat(32), firstObservedTipHeight: V8_PINS.activationHeight, model: latch.WORK_AMO_V8_ACTIVATION_LATCH_MODEL,
      network: "livenet", observedAt: at, protocol: "pwm1", reached: true },
  };
}

// The first block sealed by the real engine: an empty market, one holder, about the live network value.
function sealedStart({ height, hash, previousHash, header, transactions, txids }) {
  const workState = raw.normalizeWorkAmoV5RawWorkState({ amountStorageModel: units.WORK_SUBATOM_PROJECTION_MODEL, confirmedSupplySubatoms: SUPPLY,
    holders: [{ address: SELLER, balanceSubatoms: SUPPLY }], listings: [] });
  const genericState = raw.normalizeWorkAmoV5RawGenericState({}), idState = raw.normalizeWorkAmoV5RawIdState({});
  const flow = 34_398_334_956_396_739_155n;
  const opening = { baseState: Object.fromEntries(v5.WORK_AMO_V5_BASE_STATE_FIELDS.map(field =>
      [field, field === "computerEventFlowSats" ? String(flow) : "0"])),
    creditFixedQ8: "0", creditMovementFrozenValueQ8: "0", movements: [], quoteHead: null, network: "livenet",
    model: v5.WORK_AMO_V5_NETWORK_ACCUMULATOR_MODEL, networkValueQ8: String(flow * 5n * 100_000_000n),
    throughBlockHash: previousHash, throughBlockHeight: height - 1,
    genericTokenStateCommitment: raw.workAmoV5RawGenericStateCommitment(genericState),
    idStateCommitment: raw.workAmoV5RawIdStateCommitment(idState), tokenStateCommitment: v8.workAmoV8CanonicalTokenStateCommitment(workState) };
  const workAmoV8 = { activationHeight: V8_PINS.activationHeight, amountStorageModel: units.WORK_SUBATOM_PROJECTION_MODEL };
  const replay = raw.replayWorkAmoV5RawBlock({ blockHeaderHex: header, expectedBlockHash: hash, expectedBlockHeight: height,
    expectedPreviousBlockHash: previousHash, records: [], openingEconomicState: opening, openingGenericState: genericState,
    openingIdState: idState, openingWorkState: workState, workAmoV8,
    blockTransactions: transactions.map((tx, index) => ({ txid: txids[index], hex: tx.toHex(),
      vin: tx.ins.map(input => tx.isCoinbase() ? { coinbase: hex(input.script) } : spentOf(input)),
      vout: tx.outs.map(output => ({ value: Number(output.value), scriptpubkey: hex(output.script) })) })) });
  const { bip141Witness, blockDescriptorCommitment, blockDescriptorModel, blockTransactionCount,
    transitionChainCommitment, transitionChainModel } = replay;
  return { network: "livenet", model: v8.WORK_AMO_V8_BLOCK_SEQUENCER_MODEL, workTokenStateModel: v8.WORK_AMO_V8_TOKEN_STATE_PREIMAGE_MODEL,
    precisionMigrationMarkerKey: "workPrecisionV2Migration:livenet", workAmoV8, blockHeight: height, blockHash: hash,
    previousBlockHash: previousHash, blockAtomic: true, feeOnce: true, invalidZero: true, complete: true, bip141Witness,
    blockDescriptorCommitment, blockDescriptorModel, blockTransactionCount, transitionChainCommitment, transitionChainModel,
    openingNetworkValueQ8: opening.networkValueQ8, openingSufficientState: opening,
    openingStateCommitment: v5.workAmoV5CanonicalStateCommitment(opening),
    closingNetworkValueQ8: replay.economicState.networkValueQ8, closingStateCommitment: replay.stateCommitment,
    closingSufficientState: replay.economicState, closingTokenState: replay.workState, closingGenericTokenState: replay.genericState,
    closingIdState: replay.idState, closingWorkProjection: raw.projectWorkAmoV5RawEvents({}, [], replay.workState),
    eventSetCommitment: v5.workAmoV5EventSetCommitment([]), replayDescriptorCommitment: v5.workAmoV5CanonicalPayloadCommitment([]),
    replayRecords: [], traces: [], eventCount: 0, protocolRecordCount: 0, rawProtocolCandidateCount: 0, transactionCount: 0 };
}

async function seed(client, block) {
  const network = "livenet", now = new Date().toISOString(), sealed = sealedStart(block);
  const insert = (table, row) => client.query(`INSERT INTO proof_indexer.${table} (${Object.keys(row)})
    SELECT ${Object.keys(row)} FROM jsonb_populate_record(NULL::proof_indexer.${table}, $1::jsonb)`, [JSON.stringify(row)]);
  const rebuild = { network, status: "complete", active: false, complete: true, transactionNormalization: "canonical-raw-tx-only",
    bootstrapHeight: START - 1, bootstrapHash: block.previousHash, fromHeight: START,
    indexedThroughBlock: START, indexedThroughBlockHash: block.hash };
  for (const [key, value] of Object.entries({ ...v8Records(), "canonical:rebuild": rebuild })) {
    await insert("meta", { key, value, updated_at: now });
  }
  await insert("credit_definitions", { network, token_id: WORK, ticker: "WORK", registry_address: REGISTRY, create_txid: WORK, confirmed: true,
    max_supply: SUPPLY, mint_amount: String(v8.WORK_AMO_V8_MINT_AMOUNT_SUBATOMS), mint_price_sats: 1000,
    metadata: { amountStorageModel: units.WORK_SUBATOM_PROJECTION_MODEL, decimals: 16, unitScale: units.WORK_SUBATOM_UNIT_SCALE_TEXT,
      precisionModel: v8.WORK_AMO_V8_GLOBAL_PRECISION_MODEL, canonicalSynthetic: true } });
  // Older history that the indexer reads again after each block: the two bond IDs and the mint of all WORK.
  const old = { block_height: 900_000, block_hash: "0a".repeat(32), block_time: "2025-06-06T00:00:00.000Z" };
  await insert("blocks", { network, height: old.block_height, block_hash: old.block_hash, block_time: old.block_time,
    canonical: true, indexed_at: now });
  const history = [
    ...["infinity", "inception"].map(id => ["pwid1", "id-register", { id, ownerAddress: BUYER, receiveAddress: BUYER }]),
    ["pwt1", "token-mint", { tokenId: WORK, ticker: "WORK", minterAddress: SELLER, amount: "21000000", amountAtoms: "2100000000000000",
      amountStorageModel: units.WORK_ATOMIC_PROJECTION_MODEL }],
  ];
  for (const [index, [protocol, kind, fields]] of history.entries()) {
    const txid = sha256(`${kind}${index}`), block_index = index + 1;
    await insert("transactions", { network, txid, status: "confirmed", ...old, block_index, fee_sats: 300, raw_tx: {} });
    await insert("events", { network, event_key: `${txid}:${kind}`, txid, protocol, kind, status: "confirmed", valid: true, amount_sats: 1000,
      block_height: old.block_height, block_index, block_time: old.block_time, event_time: old.block_time, op_return_vout: 1, record_ordinal: 0,
      payload: { txid, kind, protocol, network, confirmed: true, valid: true, status: "confirmed", amountSats: 1000, createdAt: old.block_time,
        blockHeight: old.block_height, blockHash: old.block_hash, blockIndex: block_index, _powEventIndex: 0, ...fields } });
    if (fields.id) await insert("id_records", { network, id_lower: fields.id, display_id: fields.id, owner_address: BUYER, receive_address: BUYER,
      registration_txid: txid, last_event_txid: txid, registered_height: old.block_height });
  }
  await insert("blocks", { network, height: START, block_hash: block.hash, previous_block_hash: block.previousHash,
    block_time: new Date(block.time * 1000).toISOString(), tx_count: block.txids.length, canonical: true, indexed_at: now });
  await insert("ledger_snapshots", { network, snapshot_id: "start", generated_at: now, indexed_through_block: START,
    source_hashes: { blockScan: block.hash }, metrics: {}, consistency: { ok: true, status: "block-scan-current" },
    payload: { complete: true, source: "proof-indexer-block-scan", indexedThroughBlock: START, indexedThroughBlockHash: block.hash, network } });
  await insert("work_amo_block_transitions", { network, block_height: START, block_hash: block.hash, previous_block_hash: block.previousHash,
    model: sealed.model, state_commitment_model: v5.WORK_AMO_V5_STATE_COMMITMENT_MODEL, work_token_state_model: sealed.workTokenStateModel,
    opening_network_value_q8: sealed.openingNetworkValueQ8, closing_network_value_q8: sealed.closingNetworkValueQ8,
    opening_state_sha256: sealed.openingStateCommitment.sha256, closing_state_sha256: sealed.closingStateCommitment.sha256,
    opening_state_payload_bytes: sealed.openingStateCommitment.payloadBytes, closing_state_payload_bytes: sealed.closingStateCommitment.payloadBytes,
    protocol_record_count: 0, raw_protocol_candidate_count: 0, transaction_count: 0, event_count: 0,
    event_set_model: sealed.eventSetCommitment.model, event_set_sha256: sealed.eventSetCommitment.sha256,
    event_set_payload_bytes: sealed.eventSetCommitment.payloadBytes, block_atomic: true, fee_once: true, invalid_zero: true, complete: true,
    payload: sealed, created_at: now });
}

/* PostgreSQL 16 */

const run = promisify(execFile);
const BIN = "/usr/lib/postgresql/16/bin", IMAGE = "postgres:16-bookworm";
const docker = (...args) => run("docker", args, { timeout: 240_000 }).then(() => true, () => false);
// The same lines start the server here or in a container. It ends when the pipe from this process closes.
const SERVE = `${BIN}/initdb --auth=trust --username=postgres --encoding=UTF8 --no-locale --no-sync --pgdata="$1/data" >&2 || exit 1
${BIN}/postgres -D "$1/data" -c unix_socket_directories="$1" -c listen_addresses= -c fsync=off -c max_wal_size=128MB >&2 &
cat; kill -QUIT $!; wait`;
const RELAY = `use IO::Socket::UNIX; my $s = IO::Socket::UNIX->new(Peer => '/lifecycle/.s.PGSQL.5432') or die $!;
  my $child = fork(); die $! unless defined $child; my ($in, $out) = $child ? (*STDIN, $s) : ($s, *STDOUT);
  while (my $size = sysread($in, my $bytes, 65536)) { my $done = 0;
    while ($done < $size) { my $sent = syswrite($out, $bytes, $size - $done, $done); die $! unless $sent; $done += $sent; } }
  if ($child) { shutdown($s, 1); waitpid($child, 0); }`;

function collect(child) {
  child.answer = child.text = "";
  child.stdout.setEncoding("utf8").on("data", part => { child.answer += part; child.text += part; });
  child.stderr.setEncoding("utf8").on("data", part => { child.text += part; });
  return child;
}

async function end(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const closed = once(child, "close");
  child.stdin.end();
  await closed;
}

// Either way the server is one Unix socket in a private folder. GitHub's machines have a newer PostgreSQL and no
// images, so with CI set the image is fetched. Anywhere else nothing is, and null says that this machine has neither.
export async function startPostgres() {
  const native = existsSync(`${BIN}/postgres`);
  if (!native && !await docker("image", "inspect", IMAGE) && !(process.env.CI && await docker("pull", "--quiet", IMAGE))) return null;
  const folder = await mkdtemp(join(tmpdir(), "amo-tier-")), name = `amo-tier-lifecycle-${randomUUID()}`, stops = [];
  const stop = async () => { for (const step of stops.splice(0).reverse()) await step(); };
  stops.push(() => rm(folder, { recursive: true, force: true }));
  try {
    if (!native) {
      const relay = createSocketServer(socket => {
        const child = spawn("docker", ["exec", "--interactive", name, "perl", "-e", RELAY], { stdio: ["pipe", "pipe", "ignore"] });
        socket.on("error", () => child.kill());
        child.stdin.on("error", () => {});
        child.on("close", () => socket.destroy());
        socket.pipe(child.stdin);
        child.stdout.pipe(socket);
      });
      relay.listen(join(folder, ".s.PGSQL.5432"));
      await once(relay, "listening");
      stops.push(() => new Promise(resolve => relay.close(resolve)));
    }
    const server = collect(native ? spawn("sh", ["-c", SERVE, "sh", folder]) : spawn("docker", ["run", "--rm", "--interactive", "--name", name,
      "--pull=never", "--network=none", "--read-only", "--user=postgres", "--memory=768m", "--cpus=2", "--pids-limit=128",
      "--tmpfs", "/tmp:mode=1777,size=32m", "--tmpfs", "/lifecycle:mode=1777,size=600m", IMAGE, "sh", "-c", SERVE, "sh", "/lifecycle"]));
    stops.push(() => end(server));
    const url = database => `postgresql://postgres@localhost/${database}?host=${encodeURIComponent(folder)}`;
    const client = async database => { const value = new pg.Client({ connectionString: url(database) }); await value.connect(); return value; };
    for (let tries = 0; ; tries++) {
      try { await (await client("postgres")).end(); break; }
      catch (error) {
        if (tries === 300 || server.exitCode !== null) throw new Error(`PostgreSQL did not start: ${error.message}\n${server.text}`);
        await delay(100);
      }
    }
    return { url, client, stop };
  } catch (error) { await stop(); throw error; }
}

/* The real programs */

const ROOT = fileURLToPath(new URL("../", import.meta.url)), VERIFIER_TOKEN = "t".repeat(48);
// Loaded first in each program: it ends when this process does, and cannot connect past this machine.
const GUARD = "data:text/javascript," + encodeURIComponent(`
  import net from "node:net";
  process.stdin.resume().on("end", () => process.exit()).unref();
  const { connect } = net.Socket.prototype;
  net.Socket.prototype.connect = function (...args) {
    const [first, second] = Array.isArray(args[0]) ? args[0] : args;
    const host = first?.host ?? (typeof second === "string" ? second : "localhost");
    if (first?.path || typeof first === "string" || ["127.0.0.1", "localhost"].includes(host)) return connect.apply(this, args);
    queueMicrotask(() => this.destroy(new Error("No outside connection in this test: " + host)));
    return this;
  };`);
const program = (env, ...args) => collect(spawn(process.execPath, ["--import", GUARD, ...args], { cwd: ROOT, env, timeout: 240_000 }));

// Core for this chain, and a pass-through to the API that keeps every answer the indexer was given.
async function startGateway(chain, state, stops) {
  const answerCall = ({ id, method, params }) => {
    try { return { id, result: coreAnswer(chain, state.tip, method, params), error: null }; }
    catch (error) { return { id, result: null, error: { code: error.code ?? -1, message: error.message } }; }
  };
  const server = createHttpServer(async (request, response) => {
    const parts = [];
    for await (const part of request) parts.push(part);
    const body = Buffer.concat(parts).toString();
    if (request.url === "/core") {
      const calls = JSON.parse(body), answer = Array.isArray(calls) ? calls.map(answerCall) : answerCall(calls);
      response.writeHead(answer.error ? 500 : 200, { "content-type": "application/json" }).end(JSON.stringify(answer));
      return;
    }
    const { host, connection, "content-length": length, "transfer-encoding": encoding, ...headers } = request.headers;
    try {
      const answer = await fetch(state.api + request.url, { method: request.method, headers, ...(body && { body }) });
      const text = await answer.text();
      state.served.push({ url: new URL(request.url, state.api), text });
      response.writeHead(answer.status, { "content-type": "application/json" }).end(text);
    } catch (error) { response.writeHead(502).end(String(error.cause ?? error)); }
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  stops.push(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
  return `http://127.0.0.1:${server.address().port}`;
}

async function freePort() {
  const server = createSocketServer().listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address();
  await new Promise(resolve => server.close(resolve));
  return port;
}

const READ = `
  const [, path, start, work, ...ids] = process.argv, reader = await import(path);
  const terms = {};
  for (const id of ids) terms[id] = await reader.proofIndexWorkAmoV8ListingTerms("livenet", id);
  process.stdout.write(JSON.stringify({
    terms,
    listings: (await reader.proofIndexCreditListingsPayload("livenet", work, {})).items,
    log: (await reader.proofIndexLogHistoryPayload("livenet", "", new URLSearchParams({ limit: "50" }))).items,
    value: await reader.proofIndexConfirmedValueEventsAfterBlock("livenet", Number(start)),
    opened: { 250000: await reader.proofIndexWorkAmoExpandedLiquiditySchemaReady(),
      2500000: await reader.proofIndexWorkAmoExpandedLiquidityV2SchemaReady() },
  }), () => process.exit());`;

// The Marketplace summary around the book is not built here; the book and the counting are real.
async function browseCounts(book) {
  const at = { snapshotId: book.snapshotId, indexedThroughBlock: book.indexedThroughBlock, indexedThroughBlockHash: book.indexedThroughBlockHash };
  let failure;
  const store = createAmoBrowseSnapshotStore({ assets: { work: WORK }, isSealed: item => item.sealConfirmed === true,
    onError: error => { failure = error; }, build: async () => ({ book, observedAt: new Date().toISOString(),
      checkpoint: { height: at.indexedThroughBlock, blockHash: at.indexedThroughBlockHash },
      summary: { ...at, network: "livenet", registry: at, token: at, workFloor: at,
        provenance: { ...at, coherent: true, ready: true, served: "exact-tip" } } }) });
  if (!await store.refresh()) throw failure;
  return structuredClone(store.read().book.workFaceCounts); // Plain objects: the store's own have no prototype.
}

const STORED = {
  events: "SELECT * FROM proof_indexer.events WHERE block_height > $1 ORDER BY event_id",
  listings: "SELECT * FROM proof_indexer.credit_listings WHERE $1 > 0 ORDER BY listing_id",
  terms: "SELECT * FROM proof_indexer.work_amo_v8_listing_terms WHERE $1 > 0 ORDER BY listing_id",
  balances: "SELECT * FROM proof_indexer.credit_balances WHERE $1 > 0 ORDER BY address",
  blocks: "SELECT * FROM proof_indexer.work_amo_block_transitions WHERE block_height > $1 ORDER BY block_height",
};

// Moves Core on one step at a time, lets the indexer follow, and records what each layer then holds.
// `prepare` may change the empty database first. Ends after the first block that the indexer refuses.
export async function follow(postgres, chain, { prepare } = {}) {
  const stops = [], state = { tip: START, served: [] }, database = `lifecycle_${randomUUID().replaceAll("-", "")}`;
  try {
    const cache = await mkdtemp(join(tmpdir(), "amo-tier-api-"));
    stops.push(() => rm(cache, { recursive: true, force: true }));
    const admin = await postgres.client("postgres");
    await admin.query(`CREATE DATABASE ${database}`).finally(() => admin.end());
    const db = await postgres.client(database);
    stops.push(() => db.end());
    await db.query(await readFile(join(ROOT, "server/sql/proof-indexer-v1.sql"), "utf8"));
    await prepare?.(db);
    await seed(db, chain.blocks[0]);

    const gateway = await startGateway(chain, state, stops), port = await freePort();
    state.api = `http://127.0.0.1:${port}`;
    const env = { PATH: process.env.PATH, HOME: cache, TZ: "UTC", BITCOIN_RPC_URL: `${gateway}/core`, BITCOIN_RPC_USER: "test",
      BITCOIN_RPC_PASSWORD: "test", POW_INDEX_DATABASE_URL: postgres.url(database), POW_INTERNAL_VERIFIER_TOKEN: VERIFIER_TOKEN,
      ...Object.fromEntries(Object.entries(V8_PINS).map(([name, value]) =>
        [`WORK_AMO_V8_${name.replace(/[A-Z]/gu, letter => `_${letter}`).toUpperCase()}`, String(value)])) };
    const api = program({ ...env, HOST: "127.0.0.1", PORT: String(port), POW_API_CACHE_DIR: cache, MEMPOOL_BASE: `${gateway}/none`,
      ELECTRUM_HOST: "127.0.0.1", ELECTRUM_PORT: "1", POW_INDEX_READS: "token-history",
      WORK_AMO_EXPANDED_LIQUIDITY_DECLARATION: JSON.stringify(chain.declaration),
      WORK_AMO_TIER_2500000_DECLARATION: JSON.stringify(chain.declarationV2) }, "server/proof-api.mjs");
    stops.push(() => end(api));
    while (!api.text.includes("API listening on")) {
      if (api.exitCode !== null || api.signalCode !== null) throw new Error(`The API did not start.\n${api.text}`);
      await delay(50);
    }

    const steps = {};
    for (const { step, height } of chain.blocks.slice(2)) {
      state.tip = height;
      state.served = [];
      const indexer = program({ ...env, NETWORK: "livenet", POW_API_BASE: gateway, POW_INDEX_BACKFILL_SOURCES: "block-scan",
        POW_INDEX_BACKFILL_HOLDERS: "0" }, "scripts/backfill-proof-indexer.mjs");
      const [exit] = await once(indexer, "close");
      const answers = name => state.served.filter(({ url }) => url.pathname.endsWith(name))
        .map(({ url, text }) => [url.searchParams.get("txid"), JSON.parse(text)]);
      const now = steps[step] = { exit, output: indexer.text, stored: {},
        engine: answers("/work-amo-v5-block-verifier").at(-1)?.[1].workAmoV5BlockTransition,
        served: Object.fromEntries(answers("/token-verifier").map(([txid, { items }]) => [txid, items])) };
      for (const [name, sql] of Object.entries(STORED)) now.stored[name] = (await db.query(sql, [START])).rows
        .map(({ created_at, updated_at, ...row }) => row);
      if (exit !== 0) break;

      // The Log ends at the newest published summary. None is published here, so this row gives it the height.
      await db.query(`INSERT INTO proof_indexer.ledger_snapshots (network, snapshot_id, generated_at, indexed_through_block, payload)
        VALUES ('livenet', 'published', now(), $1, $2)`,
      [height, { snapshotId: "published", workAmountStorageModel: units.WORK_SUBATOM_PROJECTION_MODEL }]);
      const reader = program(env, "--input-type=module", "--eval", READ, join(ROOT, "server/db/proof-index-reader.mjs"),
        String(START), WORK, ...now.stored.listings.map(({ listing_id: id }) => id));
      await once(reader, "close");
      await db.query("DELETE FROM proof_indexer.ledger_snapshots WHERE snapshot_id = 'published'");
      if (reader.exitCode !== 0) throw new Error(`The readers failed after ${step}.\n${reader.text}`);
      now.read = JSON.parse(reader.answer);
      // Read as the indexer would, because the public gate also wants the worker's heartbeat and published summaries.
      const answer = await fetch(`${state.api}/api/v1/token-history?network=livenet&kind=listings&projection=display-v2&limit=50`,
        { headers: { "x-pow-internal-verifier": VERIFIER_TOKEN } });
      now.book = await answer.json();
      if (!answer.ok) throw new Error(`The API refused the listing book after ${step}: ${JSON.stringify(now.book)}`);
      now.counts = await browseCounts(now.book);
    }
    return steps;
  } finally { for (const step of stops.reverse()) await step(); }
}
