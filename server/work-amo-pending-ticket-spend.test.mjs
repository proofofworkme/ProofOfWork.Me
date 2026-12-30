// A waiting AMO V8 buy or delist spends its listing's sale ticket, and Core's
// mempool view hides a spent ticket even from the transaction that spends it.
// These tests run the real API code against a small Bitcoin Core stand-in, with
// a 25,000-proof mainnet listing and the buy that later closed it.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { test } from "node:test";
import * as bitcoin from "bitcoinjs-lib";
import { WORK_AMO_V8_AUTH_VERSION, WORK_AMO_V8_MODELS, workAmoV8UnitTerms } from "./work-amo-v8.mjs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const { buy, listing } = JSON.parse(read("./fixtures/work-amo-pending-ticket-spend.json"));
const TIP = { height: 979_100, hash: "cd".repeat(32) };
const TICKET_VOUT = 2;

// The installed service's own declaration pins, and a Core address that cannot exist.
for (const [, name, value] of read("../deploy/proofofwork-api-proof-index.conf")
  .matchAll(/^Environment=(WORK_AMO_V8_\w+)=(\S+)$/gmu)) process.env[name] = value;
Object.assign(process.env, { BITCOIN_RPC_URL: "http://core.invalid", BITCOIN_RPC_USER: "test", BITCOIN_RPC_PASSWORD: "test" });

// Loading the API starts its server, so that part is cut off. Its two database
// reads, the indexed listing and the write readiness, are answered from `index`.
const index = globalThis.ticketTestIndex = {};
const apiUrl = new URL("./proof-api.mjs", import.meta.url).href;
const readerUrl = new URL("./db/proof-index-reader.mjs", import.meta.url).href;
const hooks = registerHooks({ load(url, context, next) {
  if (url === readerUrl) {
    return { format: "module", shortCircuit: true, source: `export * from "${readerUrl}?real";
      export const proofIndexCanonicalWorkListingById = async () => globalThis.ticketTestIndex.listing;` };
  }
  const loaded = next(url, context);
  if (url !== apiUrl) return loaded;
  const source = String(loaded.source);
  const start = source.indexOf("\nif (rehearsePermissionJournal) {");
  const readiness = "\nasync function workAmoV8Metadata(";
  assert.ok(start > 0 && source.split(readiness).length === 2);
  return { ...loaded, source: `${source.slice(0, start).replace(readiness,
    `\nconst workAmoV8Metadata = async () => globalThis.ticketTestIndex.readiness;\nasync function unusedReadiness(`)}
export { assertWorkMarketplaceBroadcastAllowed, canonicalWorkTokenDefinition, fetchTransactionFromBitcoinRpc,
  pendingWorkVerifierStageConfirmedListing, pendingWorkVerifierStageDecisions, pendingWorkVerifierStageRawTransaction,
  rawTokenSaleAuthorization, WORK_TOKEN_DEFAULT_REGISTRY_ADDRESS, WORK_TOKEN_ID };` };
} });
const api = await import(apiUrl);
hooks.deregister();

const listingTx = bitcoin.Transaction.fromHex(listing.hex);
const buyTx = bitcoin.Transaction.fromHex(buy.hex);
const message = (output) => Buffer.from(bitcoin.script.decompile(output.script)[1]).toString("utf8");
const parentId = (input) => Buffer.from(input.hash).reverse().toString("hex");
const sellerScript = listingTx.outs[TICKET_VOUT].script;
const buyerScript = bitcoin.payments.p2pkh({ pubkey: bitcoin.script.decompile(buyTx.ins[1].script)[1] }).output;
const coins = new Map([...buy.funding.map((coin) => [coin.txid, [{ script: buyerScript, value: coin.value }]]),
  ["ee".repeat(32), [{ script: sellerScript, value: 30_000 }]]]);

// The seller's own two transactions, laid out as the site writes them: a delist
// spends the ticket, a seal only publishes the ticket signature for a buyer.
function sellerTransaction(record, ticketValue) {
  const tx = new bitcoin.Transaction();
  tx.version = 2;
  if (ticketValue) tx.addInput(listingTx.getHash(), TICKET_VOUT);
  tx.addInput(Buffer.alloc(32, 0xee), 0);
  if (ticketValue) tx.addOutput(sellerScript, ticketValue);
  tx.addOutput(bitcoin.address.toOutputScript(api.WORK_TOKEN_DEFAULT_REGISTRY_ADDRESS), 546n);
  tx.addOutput(bitcoin.payments.embed({ data: [Buffer.from(`pwt1:${record}`)] }).output, 0n);
  tx.addOutput(sellerScript, 28_000n);
  return tx;
}
const signedTerms = message(buyTx.outs[2]).split(":").at(-1);
const delistTx = sellerTransaction(`delist5:${listing.txid}`, 546n);
const sealTx = sellerTransaction(`seal5:${listing.txid}:${signedTerms}`);

// Bitcoin Core: `blocks` and `mempool` hold the transactions that can spend the
// ticket. `refuse` names a read that Core does not answer.
const core = { blocks: [], mempool: [], refuse: () => false };
function coreRead(method, params) {
  const [txid, vout] = params;
  const spent = (transactions) => transactions.some((tx) =>
    tx.ins.some((input) => parentId(input) === txid && input.index === vout));
  const script = (value) => ({ asm: bitcoin.script.toASM(value), hex: Buffer.from(value).toString("hex"),
    ...(value[0] === 0x6a ? { type: "nulldata" } : { type: "pubkeyhash", address: bitcoin.address.fromOutputScript(value) }) });
  const outputs = (list) => list.map((output, n) => ({ n, value: Number(output.value) / 1e8, scriptPubKey: script(output.script) }));
  const block = { blockhash: listing.blockHash, blocktime: listing.blockTime, confirmations: TIP.height - listing.blockHeight + 1 };
  const waiting = core.mempool.find((tx) => tx.getId() === txid);
  switch (method) {
    case "getblockchaininfo":
      return { chain: "main", initialblockdownload: false, verificationprogress: 1,
        blocks: TIP.height, headers: TIP.height, bestblockhash: TIP.hash };
    case "getblockheader": return { hash: listing.blockHash, height: listing.blockHeight, confirmations: block.confirmations };
    case "getblockhash": return listing.blockHash;
    case "getblock": return { hash: listing.blockHash, height: listing.blockHeight, tx: ["00".repeat(32), listing.txid] };
    case "getmempoolentry": return waiting && { time: listing.blockTime + 3_600, vsize: waiting.virtualSize() };
    case "gettxout":
      if (spent(core.blocks) || (params[2] !== false && spent(core.mempool))) return null;
      return { bestblock: TIP.hash, confirmations: block.confirmations, coinbase: false, ...outputs(listingTx.outs)[vout] };
    case "getrawtransaction": {
      if (coins.has(txid)) return { txid, vin: [], vout: outputs(coins.get(txid)), ...block };
      const tx = txid === listing.txid ? listingTx : waiting;
      return tx && { txid, hex: tx.toHex(), version: tx.version, locktime: tx.locktime, size: tx.byteLength(), weight: tx.weight(),
        vin: tx.ins.map((input) => ({ txid: parentId(input), vout: input.index, sequence: input.sequence,
          scriptSig: { asm: bitcoin.script.toASM(input.script), hex: Buffer.from(input.script).toString("hex") } })),
        vout: outputs(tx.outs), ...(tx === listingTx ? block : {}) };
    }
    default: throw new Error(`Unexpected Core read ${method}.`);
  }
}
globalThis.fetch = async (_url, { body }) => {
  const answer = ({ id, method, params }) => {
    if (core.refuse(method, params)) return { id, result: null, error: { code: -32603, message: "no answer" } };
    const result = coreRead(method, params);
    return result === undefined ? { id, result: null, error: { code: -5, message: "not found" } } : { id, result, error: null };
  };
  const request = JSON.parse(body);
  return Response.json(Array.isArray(request) ? request.map(answer) : answer(request));
};

// The indexed listing. Its network value is worked back from the public WORK
// amount, and the unit formula must give that same amount again.
const units = { amountStorageModel: "work-subatoms-v2", precisionModel: "canonical-work-subatoms-v2" };
const protocolVout = 1;
const authorization = api.rawTokenSaleAuthorization(message(listingTx.outs[protocolVout]));
const networkValueBeforeQ8 = (25_000n * 21_000_000n * 10n ** 24n / BigInt(listing.amountSubatoms)).toString();
const unit = workAmoV8UnitTerms({ networkValueBeforeQ8, unitFaceProofs: 25_000 });
assert.equal(unit.unitAmountSubatoms, listing.amountSubatoms);
const position = { blockHash: listing.blockHash, blockHeight: listing.blockHeight, blockIndex: 1, protocolVout, recordOrdinal: 0 };
const frozenTerms = { ...WORK_AMO_V8_MODELS, version: WORK_AMO_V8_AUTH_VERSION,
  listingBlockHash: position.blockHash, listingBlockHeight: position.blockHeight, listingBlockIndex: position.blockIndex,
  listingProtocolVout: protocolVout, listingRecordOrdinal: 0, listingBondContributionQ8: "54600000000",
  listingNetworkValueBeforeQ8: networkValueBeforeQ8,
  listingNetworkValueAfterQ8: (BigInt(networkValueBeforeQ8) + 54_600_000_000n).toString(),
  unitAmountSubatoms: unit.unitAmountSubatoms, unitFaceProofs: 25_000,
  unitMinimumPriceSats: unit.unitMinimumPriceSats, unitPriceSats: unit.unitPriceSats };
index.listing = { ...position, canonical: true, confirmed: true, unspent: true, valid: true, listingId: listing.txid,
  listingAuthorization: authorization, listingFrozenTerms: frozenTerms, saleTicketValueSats: "546",
  saleTicketVout: TICKET_VOUT, version: WORK_AMO_V8_AUTH_VERSION };
index.readiness = { activation: { reached: true, activationHeight: 960_601 }, protocolWritesEnabled: true, tipHeight: TIP.height };
const asset = { ...units, network: "livenet", registryAddress: api.WORK_TOKEN_DEFAULT_REGISTRY_ADDRESS, ticker: "WORK", tokenId: api.WORK_TOKEN_ID };
const confirmedState = { ...units, blockHash: TIP.hash, canonicalCoverage: true, coverageHeight: TIP.height, decimals: 16, network: "livenet",
  closedListings: [], invalidEvents: [], mints: [], sales: [], transfers: [], stats: {},
  holders: [{ ...asset, address: authorization.sellerAddress, balance: `0.${listing.amountSubatoms.padStart(16, "0")}`, balanceSubatoms: listing.amountSubatoms }],
  listings: [api.pendingWorkVerifierStageConfirmedListing({ ...asset, ...position, confirmed: true, listingId: listing.txid,
    amountSubatoms: listing.amountSubatoms, createdAt: new Date(listing.blockTime * 1000).toISOString(),
    listingAuthorization: authorization, listingFrozenTerms: frozenTerms, priceSats: unit.unitPriceSats,
    saleAuthorization: authorization, sellerAddress: authorization.sellerAddress })],
  tokens: [api.canonicalWorkTokenDefinition("livenet", units.amountStorageModel)] };

// The pending re-check of one waiting transaction. `then` changes Core after the
// transaction was read and before its ticket is checked.
async function recheck(tx, then = {}) {
  Object.assign(core, { blocks: [], mempool: [tx], refuse: () => false });
  const txid = tx.getId();
  const record = api.pendingWorkVerifierStageRawTransaction(await api.fetchTransactionFromBitcoinRpc(txid, "livenet", {
    bypassCache: true, cacheResult: false, includeRawHex: true, requireCanonicalPrevouts: true, rpcHydrationProducer: "pending-verifier",
  }), txid, "livenet");
  Object.assign(core, then);
  const [decision] = await api.pendingWorkVerifierStageDecisions(confirmedState, [record], "livenet", TIP.height, []);
  return decision.items.map(({ confirmed, kind, status, valid }) => ({ confirmed, kind, status, valid }));
}
const broadcast = async (tx, state = {}) => {
  Object.assign(core, { blocks: [], mempool: [], refuse: () => false }, state);
  await api.assertWorkMarketplaceBroadcastAllowed(tx.toHex(), "livenet");
};
const pending = (kind, valid = true) => ({ confirmed: false, kind, status: "pending", valid });
const refused = [pending("token-event-invalid", false)];
const ticketGone = (error) => error.statusCode === 400 && error.details.reasonCode === "work-amo-v8-frozen-terms-unavailable";

test("a buy the gate accepts is recorded as a pending sale while it waits", async (t) => {
  const warnings = t.mock.method(console, "warn", () => {});
  assert.equal(buyTx.getId(), buy.txid);
  await broadcast(buyTx);
  assert.deepEqual(await recheck(buyTx), [pending("token-listing-closed"), pending("token-sale")]);
  assert.equal(warnings.mock.callCount(), 0);
});

test("a delist the gate accepts is recorded as a pending close while it waits", async (t) => {
  t.mock.method(console, "warn", () => {});
  await broadcast(delistTx);
  assert.deepEqual(await recheck(delistTx), [pending("token-listing-closed")]);
});

test("the broadcast gate still refuses a ticket that any waiting transaction spends", async (t) => {
  t.mock.method(console, "warn", () => {});
  await assert.rejects(broadcast(buyTx, { mempool: [delistTx] }), ticketGone);
  await assert.rejects(broadcast(buyTx, { mempool: [buyTx] }), ticketGone);
});

test("a ticket spent in a confirmed block stays spent", async (t) => {
  t.mock.method(console, "warn", () => {});
  await assert.rejects(broadcast(buyTx, { blocks: [delistTx] }), ticketGone);
  assert.deepEqual(await recheck(buyTx, { blocks: [delistTx] }), refused);
});

test("a re-check refuses a buy that left the mempool while a delist spends the ticket", async (t) => {
  t.mock.method(console, "warn", () => {});
  assert.deepEqual(await recheck(buyTx, { mempool: [delistTx] }), refused);
});

test("a waiting seal gains nothing while a delist spends the ticket", async (t) => {
  t.mock.method(console, "warn", () => {});
  await broadcast(sealTx);
  assert.deepEqual(await recheck(sealTx, { mempool: [sealTx, delistTx] }), refused);
});

test("no verdict is recorded when Core does not answer for the ticket", async (t) => {
  t.mock.method(console, "warn", () => {});
  for (const refuse of [(method) => method === "getmempoolentry",
    (method, params) => method === "gettxout" && params[2] === false]) {
    await assert.rejects(recheck(buyTx, { refuse }),
      (error) => error.statusCode === 503 && error.details.code === "PENDING_WORK_STAGE_ADMISSION_UNAVAILABLE");
  }
});
