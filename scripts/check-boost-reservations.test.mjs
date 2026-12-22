import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";
import * as bitcoin from "bitcoinjs-lib";
import * as ecc from "@bitcoinerlab/secp256k1";
import { Buffer } from "buffer";
import ts from "typescript";

async function loadClient(path, imports = {}, globals = {}) {
  const compiled = ts.transpileModule(await readFile(path, "utf8"), { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }, fileName: path }).outputText
    .replaceAll("import.meta.env", "({})");
  const exports = {};
  vm.runInNewContext(compiled, { exports, URLSearchParams, Buffer, Uint8Array, TextEncoder, ...globals, require: (name) => {
    if (Object.hasOwn(imports, name)) return imports[name];
    throw new Error(`Unexpected test dependency: ${name}`);
  } }, { filename: path });
  return exports;
}
const readState = await loadClient("src/shared/api/proofApiReadState.ts");
const surface = await loadClient("src/shared/api/surfaceReadState.ts", { "./proofApiClient": readState, "./proofApiReadState": readState });
const numeric = await loadClient("src/features/boost/boostNumeric.ts");
const reservations = await loadClient("src/features/code/codeReservations.ts", { "../../shared/api/surfaceReadState": surface });

const wallet = "1KNkUBREnfno2BeV7QsBf8XCWZN6YFfxPH";
const txid = (digit) => digit.repeat(64);
const listing = (digit, sellerAddress = wallet) => ({ listingId: txid(digit), sellerAddress,
  saleAuthorization: { anchorTxid: txid(digit), anchorVout: 2 } });
const registry = (listings = []) => ({ network: "livenet", records: [], listings, totalCounts: { listings: listings.length } });
const credits = (listings = []) => ({ network: "livenet", authoritativeWallet: true, walletScoped: true, summaryOnly: true,
  source: "proof-indexer-wallet-token-overlay+proof-indexer-wallet-address-state", listings });
const busy = () => { throw new readState.ProofApiRequestError("Fresh wallet credit state is temporarily unavailable.",
  { status: 503, code: "CANONICAL_WALLET_INDEX_UNAVAILABLE" }); };

async function fixture({ registryReads = [registry()], creditReads = [credits()] }) {
  const requests = [];
  const next = (reads, count) => {
    const value = reads[Math.min(count, reads.length - 1)];
    return structuredClone(typeof value === "function" ? value() : value);
  };
  const count = (prefix) => requests.filter((path) => path.startsWith(prefix)).length;
  const boost = await loadClient("src/features/boost/boostWallet.ts", {
    "bitcoinjs-lib": bitcoin, "@bitcoinerlab/secp256k1": ecc, buffer: { Buffer },
    "../powcat/powcatJournal.mjs": {}, "../../walletUtxos": {}, "../../shared/bitcoin/networks": {},
    "../../shared/bitcoin/protocolLimits": { MAX_DATA_CARRIER_BYTES: 100_000 }, "./boostNumeric": numeric,
    "../../functions": { errorMessage: (error, fallback) => error?.message || fallback, shortAddress: (value) => value },
    "../code/codeReservations": reservations,
    "../../shared/api/proofApiClient": { ...readState, proofApiUrl: (path) => path, fetchProofApiJson: async (path) => {
      const prefix = path.startsWith("/api/v1/registry") ? "/api/v1/registry" : "/api/v1/token";
      const seen = count(prefix);
      requests.push(path);
      return next(prefix.endsWith("registry") ? registryReads : creditReads, seen);
    } },
  }, { setTimeout: (run) => { queueMicrotask(run); return 0; } });
  return { requests, count, read: (additional) => boost.fetchReservedAmoAnchorOutpoints(wallet, "livenet", additional) };
}
const keys = (outpoints) => Array.from(outpoints, (row) => `${row.txid}:${row.vout}`).sort();

test("verified reads reserve this wallet's ID and credit listing coins and keep the caller's", async () => {
  const run = await fixture({ registryReads: [registry([listing("1"), listing("2", "someone-else")])],
    creditReads: [credits([listing("3"), listing("4", "someone-else")])] });
  assert.deepEqual(keys(await run.read([{ txid: txid("5"), vout: 0 }])), [`${txid("1")}:2`, `${txid("3")}:2`, `${txid("5")}:0`]);
  assert.equal(run.requests.length, 2);
  assert.ok(run.requests.every((path) => path.includes("fresh=1")));
});

test("verified empty lists reserve nothing", async () => {
  assert.equal((await (await fixture({})).read()).length, 0);
});

test("a failed registry or credit read stops the payment instead of reserving nothing", async () => {
  for (const options of [{ registryReads: [busy] }, { creditReads: [busy] }]) {
    const run = await fixture(options);
    await assert.rejects(run.read(), /reserved for your listings could not be verified/u);
    assert.equal(run.count(options.registryReads ? "/api/v1/registry" : "/api/v1/token"), 3);
  }
});

test("a successful but unverified or incomplete answer is refused", async () => {
  for (const options of [
    { creditReads: [{ ...credits([listing("3")]), authoritativeWallet: undefined }] },
    { creditReads: [{ ...credits(), source: "proof-indexer-token-state-tables" , authoritativeWallet: undefined }] },
    { creditReads: [{ ...credits(), listings: undefined }] },
    { creditReads: [{ ...credits(), collectionHasMore: { listings: true } }] },
    { creditReads: [{ ...credits(), network: "testnet" }] },
    { registryReads: [{ ...registry(), listings: undefined }] },
    { registryReads: [{ ...registry(), totalCounts: { listings: 1 } }] },
    { registryReads: [{ ...registry(), coverage: { complete: false } }] },
  ]) {
    await assert.rejects((await fixture(options)).read(), /could not be verified/u, JSON.stringify(options));
  }
});

test("a temporary failure is retried and the last credit attempt accepts the verified non-fresh view", async () => {
  const run = await fixture({ registryReads: [busy, registry([listing("1")])], creditReads: [busy, busy, credits([listing("3")])] });
  assert.deepEqual(keys(await run.read()), [`${txid("1")}:2`, `${txid("3")}:2`]);
  const creditPaths = run.requests.filter((path) => path.startsWith("/api/v1/token"));
  assert.deepEqual(creditPaths.map((path) => path.includes("fresh=1")), [true, true, false]);
});

test("a permanent error is not retried", async () => {
  const run = await fixture({ creditReads: [() => { throw new readState.ProofApiRequestError("Bad address", { status: 400 }); }] });
  await assert.rejects(run.read(), /Bad address/u);
  assert.equal(run.count("/api/v1/token"), 1);
});

test("an owned listing whose coin cannot be identified stops the payment", async () => {
  const run = await fixture({ creditReads: [credits([{ sellerAddress: wallet, listingId: "invalid" }])] });
  await assert.rejects(run.read(), /could not be identified/u);
});
