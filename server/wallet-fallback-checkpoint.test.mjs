import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

const path = new URL("./proof-api.mjs", import.meta.url);
const ast = ts.createSourceFile("proof-api.mjs", readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
function functions(names, context) {
  const source = names.map((name) => {
    const nodes = ast.statements.filter((node) => ts.isFunctionDeclaration(node) && node.name?.text === name);
    assert.equal(nodes.length, 1, name);
    return nodes[0].getText(ast);
  }).join("\n");
  return vm.runInNewContext(`${source}\n({${names.join(",")}})`, context);
}

const TIP = 981_174;
const tipHash = "a".repeat(64);
const previousHash = "b".repeat(64);
const oldHash = "c".repeat(64);
const coreHashes = new Map([[TIP, tipHash], [TIP - 1, previousHash], [968_702, oldHash]]);

function fixture({ base, core = true } = {}) {
  const calls = { patches: 0, remembered: 0 };
  const errors = [];
  const patch = async (payload) => { calls.patches += 1; return payload; };
  const context = {
    PROOF_INDEX_CONFIRMED_READ_MAX_LAG_BLOCKS: 1,
    WORK_TOKEN_ID: "work", BOND_TOKEN_IDS: new Set(["bond"]),
    WALLET_SCOPED_RECOVERY_WAIT_MS: 1, TOKEN_ADDRESS_HINT_LIVE_WAIT_MS: 1, WORK_TOKEN_LIVE_RECOVERY_WAIT_MS: 1,
    console: { error: (text) => errors.push(text) },
    bitcoinRpc: async (method, [height] = []) => {
      if (core === "throws") throw new Error("Core refused");
      if (!core) return null;
      if (method === "getblockcount") return { ok: true, result: TIP };
      return coreHashes.has(height) ? { ok: true, result: coreHashes.get(height) } : { ok: false };
    },
    normalizeTokenScope: (value) => value,
    walletScopedTokenCacheKey: () => "key", cachedWalletScopedTokenPayload: () => null,
    walletScopedTokenSingleFlight: async (_key, load) => load(),
    rememberWalletScopedTokenPayload: (_key, payload) => { calls.remembered += 1; return payload; },
    walletScopedWorkPayloadWithQ16Supply: (payload) => payload, workQ16PayloadWithoutOrphanPriceAliases: (payload) => payload,
    walletScopedPayloadUsesAuthoritativeOverlay: () => false,
    proofIndexWalletScopedTokenPayloadForRead: async () => null,
    proofIndexReadFeatureEnabled: () => true,
    currentProofIndexTokenPayloadForRead: async () => null,
    tokenPayloadForRead: async () => base,
    tokenPayloadScopedToAddresses: (payload) => ({ ...payload, walletScoped: true }),
    explicitWorkTokenCloseRecoveryTxs: () => [],
    workTokenStateWithRecoveredListingClosesFromTransactions: (payload) => payload,
    workTokenStateWithRecoveredListingCloseSales: async (payload) => payload,
    payloadWithFallbackAfterMs: async (promise) => promise,
    tokenPayloadWithIndexedWalletOverlay: patch, tokenPayloadWithIndexedWalletHolders: patch,
    tokenPayloadWithWalletActiveListings: patch, tokenPayloadWithRecoveredWalletWorkTransfers: patch,
    compactTokenSummaryPayload: (payload) => payload, assertCanonicalCreditAggregateResponse: () => {},
  };
  const api = functions(["proofIndexPayloadIndexedThroughBlock", "payloadIndexedThroughBlockHash", "freshDataUnavailableError",
    "requireCurrentWalletFallbackBase", "walletScopedTokenPayload", "walletScopedTokenSummaryPayload"], context);
  return { api, calls, errors };
}
const unavailable = (error) => error.statusCode === 503 && error.details.code === "CANONICAL_WALLET_INDEX_UNAVAILABLE";

// The token summary builds its own fallback only for scopes other than all and WORK.
const readers = [
  ["walletScopedTokenPayload", "work"], ["walletScopedTokenPayload", ""], ["walletScopedTokenPayload", "bond"],
  ["walletScopedTokenSummaryPayload", "work"], ["walletScopedTokenSummaryPayload", ""], ["walletScopedTokenSummaryPayload", "bond"],
];
for (const [reader, scope] of readers) {
  test(`${reader} refuses a fallback base that is not a current checkpoint (${scope || "all"})`, async () => {
    for (const [label, options] of [
      ["old block", { base: { indexedThroughBlock: 968_702, indexedThroughBlockHash: oldHash } }],
      ["current height over an old hash", { base: { indexedThroughBlock: TIP, indexedThroughBlockHash: oldHash } }],
      ["two blocks behind", { base: { indexedThroughBlock: TIP - 2, indexedThroughBlockHash: oldHash } }],
      ["ahead of Core", { base: { indexedThroughBlock: TIP + 1, indexedThroughBlockHash: tipHash } }],
      ["no hash", { base: { indexedThroughBlock: TIP } }],
      ["no height", { base: { indexedThroughBlockHash: tipHash } }],
      ["no payload", { base: null }],
      ["Core unavailable", { base: { indexedThroughBlock: TIP, indexedThroughBlockHash: tipHash }, core: false }],
      ["Core error", { base: { indexedThroughBlock: TIP, indexedThroughBlockHash: tipHash }, core: "throws" }],
    ]) {
      const { api, calls, errors } = fixture(options);
      await assert.rejects(api[reader]("livenet", scope, ["wallet"]), unavailable, label);
      assert.equal(calls.patches, 0, label);
      assert.equal(calls.remembered, 0, label);
      assert.equal(errors.length, 1, label);
    }
  });

  test(`${reader} still serves a fallback base at the tip or within the lag bound (${scope || "all"})`, async () => {
    for (const [height, hash] of [[TIP, tipHash], [TIP - 1, previousHash]]) {
      const { api, calls } = fixture({ base: { indexedThroughBlock: height, indexedThroughBlockHash: hash } });
      const payload = await api[reader]("livenet", scope, ["wallet"]);
      assert.equal(payload.indexedThroughBlock, height);
      assert.equal(payload.indexedThroughBlockHash, hash);
      assert.equal(payload.authoritativeWallet, undefined);
      assert.ok(calls.patches > 0);
    }
  });
}

test("networks without the livenet index keep their fallback", async () => {
  const { api } = fixture({ base: { holders: [] }, core: false });
  assert.equal((await api.walletScopedTokenPayload("testnet", "work", ["wallet"])).walletScoped, true);
});

test("newer holder rows never move the checkpoint of the payload they join", async () => {
  const { tokenPayloadWithIndexedWalletHolders } = functions(["tokenPayloadWithIndexedWalletHolders"], {
    URLSearchParams, console, proofIndexReadFeatureEnabled: () => true, normalizeTokenScope: (value) => value,
    proofIndexTokenHistoryPayload: async () => ({ indexedThroughBlock: TIP, indexedAt: "2026-12-22T12:00:00Z",
      items: [{ address: "wallet", tokenId: "work", balance: "2" }] }),
    mergeWalletHolders: (_old, rows) => rows, mergedSourceLabel: (left, right) => `${left}+${right}`,
    walletTokenPayloadWithCanonicalDefinitions: (payload) => payload, tokenPayloadWithScopedHolderCountFloor: (payload) => payload,
  });
  const base = { indexedThroughBlock: TIP - 1, indexedThroughBlockHash: previousHash, snapshotId: "previous",
    indexedAt: "2026-12-22T11:00:00Z", source: "base", holders: [], sales: [] };
  const merged = await tokenPayloadWithIndexedWalletHolders(base, "livenet", "work", ["wallet"]);
  assert.equal(merged.holders[0].balance, "2");
  for (const field of ["indexedThroughBlock", "indexedThroughBlockHash", "snapshotId", "indexedAt"]) {
    assert.equal(merged[field], base[field], field);
  }
});
