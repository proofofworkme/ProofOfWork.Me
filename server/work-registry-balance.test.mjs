import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import net from "node:net";
import test from "node:test";
import vm from "node:vm";
import { createElectrumClient } from "./electrum-client.mjs";

const source = await readFile(new URL("./proof-api.mjs", import.meta.url), "utf8");
const ADDRESS = "1638Vn6KtmK8p5r4oGvAXq9nmZb1emU1DV";
const MINUTE = 60_000;

function slice(from, to) {
  const start = source.indexOf(from);
  const end = source.indexOf(to, start);
  assert.ok(start > 0 && end > start, `missing source: ${from}`);
  return source.slice(start, end);
}
const helperSource = slice("function createSharedRegistryBalance(", "const sharedWorkRegistryBalance =");
const utxoSource = slice("async function fetchAddressUtxosFromElectrum(", "// Display only. Electrs rebuilds");

function helpers(interactiveElectrumRequest) {
  return vm.runInNewContext(`${utxoSource}\n${helperSource}\n({ createSharedRegistryBalance, readWorkRegistryBalance })`, {
    ADDRESS_UTXO_FETCH_TIMEOUT_MS: 5_000, ELECTRUM_HOST: "127.0.0.1", ELECTRUM_PORT: 1,
    WORK_TOKEN_DEFAULT_REGISTRY_ADDRESS: ADDRESS, interactiveElectrumRequest,
    scriptHashForAddress: () => "ab".repeat(32),
  });
}

function harness() {
  const { createSharedRegistryBalance } = helpers();
  const state = { clock: 1_000_000, reads: [] };
  state.balance = createSharedRegistryBalance({
    now: () => state.clock,
    read: () => new Promise((resolve, reject) => state.reads.push({ resolve, reject })),
  });
  return state;
}
const settle = () => new Promise((resolve) => setImmediate(resolve));

test("visitors share one read, and its value is reused for ten minutes", async () => {
  const h = harness();
  const waiting = Promise.all([h.balance(), h.balance(), h.balance()]);
  assert.equal(h.reads.length, 1);
  h.reads[0].resolve("first");
  assert.deepEqual(await waiting, ["first", "first", "first"]);
  h.clock += 10 * MINUTE - 1;
  assert.equal(await h.balance(), "first");
  assert.equal(h.reads.length, 1);
});

test("a due refresh answers at once and starts only one read", async () => {
  const h = harness();
  const first = h.balance();
  h.reads[0].resolve("first");
  await first;
  h.clock += 10 * MINUTE;
  assert.deepEqual(await Promise.all([h.balance(), h.balance()]), ["first", "first"]);
  assert.equal(h.reads.length, 2);
  h.reads[1].resolve("second");
  await settle();
  assert.equal(await h.balance(), "second");
  assert.equal(h.reads.length, 2);
});

test("a value of thirty minutes or more is never shown; the visitor waits", async () => {
  const h = harness();
  const first = h.balance();
  h.reads[0].resolve("first");
  await first;
  h.clock += 30 * MINUTE;
  const late = h.balance();
  assert.equal(h.reads.length, 2);
  h.reads[1].resolve("second");
  assert.equal(await late, "second");
});

test("a failed read keeps a recent value, waits a minute, then refuses once the value is old", async () => {
  const h = harness();
  const first = h.balance();
  h.reads[0].resolve("first");
  await first;
  h.clock += 10 * MINUTE;
  await h.balance();
  h.reads[1].reject(new Error("index busy"));
  await settle();
  assert.equal(await h.balance(), "first");
  assert.equal(h.reads.length, 2, "a failure must not be retried by every visitor");
  h.clock += MINUTE;
  assert.equal(await h.balance(), "first");
  assert.equal(h.reads.length, 3);
  h.clock += 19 * MINUTE;
  const old = h.balance();
  h.reads[2].reject(new Error("index busy"));
  await assert.rejects(old, /index busy/u);
  await assert.rejects(h.balance(), /index busy/u);
  assert.equal(h.reads.length, 3);
});

test("a first read that fails reports it and is not repeated at once", async () => {
  const h = harness();
  const first = h.balance();
  h.reads[0].reject(new Error("index busy"));
  await assert.rejects(first, /index busy/u);
  await assert.rejects(h.balance(), /index busy/u);
  assert.equal(h.reads.length, 1);
});

test("the balance is read through the real client, tip first, and survives block notices", async (t) => {
  const methods = [];
  const server = net.createServer((socket) => {
    socket.on("data", (chunk) => {
      for (const line of chunk.toString().split("\n").filter(Boolean)) {
        const { id, method } = JSON.parse(line);
        methods.push(method);
        if (method === "blockchain.headers.subscribe") {
          socket.write(`${JSON.stringify({ jsonrpc: "2.0", id, result: { height: 981_612, hex: "00" } })}\n`);
          socket.write(`${JSON.stringify({ jsonrpc: "2.0", method, params: [{ height: 981_613, hex: "00" }] })}\n`);
        } else {
          socket.write(`${JSON.stringify({ jsonrpc: "2.0", id, result: [
            { tx_hash: "a".repeat(64), tx_pos: 3, value: 546, height: 981_612 },
            { tx_hash: "b".repeat(64), tx_pos: 0, value: 546, height: 0 },
            { tx_hash: "c".repeat(64), tx_pos: 0, value: 1_000, height: -1 }] })}\n`);
        }
      }
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const client = createElectrumClient({ host: "127.0.0.1", port: server.address().port });
  t.after(() => { client.close(); server.close(); });
  const { readWorkRegistryBalance } = helpers((method, params, timeout) => client.request(method, params, timeout));
  const { observedAt, ...balance } = await readWorkRegistryBalance();
  assert.ok(Number.isFinite(Date.parse(observedAt)));
  assert.deepEqual({ ...balance }, { contract: "proof-registry-balance-v1", network: "livenet", address: ADDRESS,
    confirmedSats: 546, pendingSats: 1_546, outputs: 3, height: 981_612 });
  assert.deepEqual(methods, ["blockchain.headers.subscribe", "blockchain.scripthash.listunspent"]);
  assert.equal(client.snapshot().stats.resets, 0);
});

test("an invalid tip or output list is an error, not a zero balance", async () => {
  for (const [tip, rows] of [[null, []], [{ height: 0 }, []], [{ height: 5 }, null]]) {
    const { readWorkRegistryBalance } = helpers(async (method) => method === "blockchain.headers.subscribe" ? tip : rows);
    await assert.rejects(readWorkRegistryBalance(), /Electrum returned/u);
  }
});

test("the route serves the shared balance, refuses fresh reads, and wallet reads stay live", async () => {
  const route = slice('if (url.pathname === "/api/v1/work-registry-balance")', "const authenticatedLoopbackRead");
  const run = async ({ network = "livenet", freshRead = false, balance = async () => ({ ok: 1 }) } = {}) => {
    let result;
    await vm.runInNewContext(`(async () => { ${route}\n throw new Error("fell through"); })()`, {
      url: new URL("https://example.invalid/api/v1/work-registry-balance"), network, freshRead, response: {},
      sharedWorkRegistryBalance: balance, console: { error() {} }, errorSummary: String,
      jsonResponse: (_response, status, body, cache) => { result = { status, body, cache }; },
      errorResponse: (_response, status) => { result = { status }; },
    });
    return result;
  };
  assert.deepEqual(await run(), { status: 200, body: { ok: 1 }, cache: "no-store" });
  assert.equal((await run({ freshRead: true })).status, 400);
  assert.equal((await run({ network: "testnet" })).status, 400);
  assert.equal((await run({ balance: async () => { throw new Error("busy"); } })).status, 503);
  // Definition and this one route only.
  assert.equal(source.split("sharedWorkRegistryBalance").length - 1, 2);
  assert.match(source, /await addressUtxoPayload\(address, network\),\s*"no-store"/u);
});
