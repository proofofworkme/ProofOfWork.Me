import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

// The cache functions exactly as proof-api.mjs defines them.
const API = readFileSync(new URL("./proof-api.mjs", import.meta.url), "utf8");
const functionSource = (name) => {
  const match = API.match(new RegExp(`^function ${name}\\([\\s\\S]*?^\\}$`, "mu"));
  assert.ok(match, `${name} is missing`);
  return match[0];
};
const TTL = 10_000;

function runtime({ maxEntries = 300, ttl = TTL } = {}) {
  const cache = new Map();
  const context = vm.createContext({
    WALLET_SCOPED_TOKEN_CACHE: cache,
    WALLET_SCOPED_TOKEN_CACHE_MAX_ENTRIES: maxEntries,
    WALLET_SCOPED_TOKEN_CACHE_TTL_MS: ttl,
  });
  const [read, remember] = ["cachedWalletScopedTokenPayload", "rememberWalletScopedTokenPayload"]
    .map((name) => vm.runInContext(`(${functionSource(name)})`, context));
  return { cache, read, remember };
}

test("a stored reply is reused until it expires and not after", () => {
  const { read, remember } = runtime();
  const payload = { holders: [] };
  assert.equal(remember("a", payload, 0), payload);
  assert.equal(read("a", TTL - 1), payload);
  assert.equal(read("a", TTL), null);
  assert.equal(read("missing", 0), null);
});

test("storing a reply drops every expired one, so old blocks do not pile up", () => {
  const { cache, read, remember } = runtime();
  // Each block gives the same wallet a new key; nothing reads the old one again.
  for (let block = 0; block < 1_000; block += 1) {
    remember(`wallet@${block}`, { block }, block * 600_000);
    assert.equal(cache.size, 1);
  }
  assert.deepEqual({ ...read("wallet@999", 999 * 600_000) }, { block: 999 });
});

test("replies that can still be used stay", () => {
  const { cache, read, remember } = runtime();
  remember("old", 1, 0);
  remember("current", 2, 5_000);
  remember("new", 3, TTL);
  assert.deepEqual([...cache.keys()], ["current", "new"]);
  assert.equal(read("current", TTL), 2);
});

test("storing a key again renews it and does not hide an expired one behind it", () => {
  const { cache, read, remember } = runtime();
  remember("renewed", 1, 0);
  remember("expires", 2, 1_000);
  remember("renewed", 3, 9_000);
  assert.equal(read("renewed", 12_000), 3);
  remember("new", 4, 12_000);
  assert.deepEqual([...cache.keys()], ["renewed", "new"]);
});

test("the entry limit still drops the oldest reply, and empty results are not stored", () => {
  const { cache, remember } = runtime({ maxEntries: 2 });
  for (const key of ["a", "b", "c"]) remember(key, key, 0);
  assert.deepEqual([...cache.keys()], ["b", "c"]);
  assert.equal(remember("", "x", 0), "x");
  assert.equal(remember("d", null, 0), null);
  assert.deepEqual([...cache.keys()], ["b", "c"]);
  const off = runtime({ ttl: 0 });
  off.remember("a", 1, 0);
  assert.equal(off.cache.size, 0);
});
