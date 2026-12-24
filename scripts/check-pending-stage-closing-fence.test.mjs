import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import test from "node:test";
import { isDeepStrictEqual } from "node:util";
import ts from "typescript";

const parse = (path) =>
  ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
const API = parse("server/proof-api.mjs");
const apiFunction = (name) => {
  const found = API.statements.filter(
    (node) => ts.isFunctionDeclaration(node) && node.name?.text === name,
  );
  assert.equal(found.length, 1, name);
  return found[0].getText(API);
};

const tip = { blockHash: "a".repeat(64), height: 980_000 };
const txid = "b".repeat(64);
const listingId = "c".repeat(64);
const clone = (value) => JSON.parse(JSON.stringify(value));

// Runs the shipped stage function against a fake node and database. The `world`
// is what a reader would see; `during` mutates it while decisions are computed.
function harness({ during = () => {}, final = () => {}, scopes = [[], []] } = {}) {
  const world = {
    epoch: { sha256: "epoch-1" },
    mempool: [txid],
    removal: ["removal-proof"],
    tip: { ...tip },
    covered: true,
    transition: { model: "commitment-v1", payloadBytes: 10, sha256: "d".repeat(64) },
    index: "synced",
    absent: true,
    mempoolEpochs: true,
  };
  const calls = { absence: 0, base: 0, epoch: 0, load: 0, membership: 0, order: [], recheck: 0, transition: 0, work: [] };
  const fail = (code) => {
    throw Object.assign(new Error(code), { details: { code } });
  };
  let scopeRead = 0;
  const deps = {
    PENDING_WORK_DROP_CONFIRMATION_MS: 1,
    PENDING_WORK_VERIFIER_STAGE_CODE_VERSION: "code",
    PENDING_WORK_VERIFIER_STAGE_MODEL: "model",
    TX_FETCH_CONCURRENCY: 2,
    isDeepStrictEqual,
    bitcoinRpc: async (method) => calls.order.push("core") && ({ method, value: clone(
      method === "getblockchaininfo" ? world.tip : method === "getindexinfo" ? world.index : world.mempool) }),
    bitcoinRpcHydrationAdmissionCause: () => null,
    errorSummary: (error) => error.message,
    exactCoreTipFromBlockchainInfo: (chain) => chain.value,
    fetchTransactionFromBitcoinRpc: async (id) => ({ txid: id }),
    mapWithConcurrencyStopAndDrain: async (items, _limit, read) => Promise.all(items.map(read)),
    pendingWorkVerifierStageCommitmentSha256: (label) => label,
    // The worker's part: it reads the history and the opening proof itself.
    pendingWorkVerifierStageConfirmedBaseResponsive: async (network, at) => {
      assert.deepEqual([network, at], ["livenet", tip]);
      calls.base += 1;
      calls.load += 1;
      calls.transition += 1;
      calls.order.push("load", "transition");
      const payload = { rows: "rows-1" };
      const commitment = clone(world.transition);
      return {
        commitment: { sha256: payload.rows, tokenStateCommitment: commitment },
        state: {
          closedListings: [{ listingId: "e".repeat(64), tokenId: "work" }],
          listings: [{ listingId, tokenId: "work" }],
        },
      };
    },
    pendingWorkVerifierStageConfirmedTransitionCommitment: async () => {
      calls.transition += 1;
      calls.order.push("transition");
      return clone(world.transition);
    },
    pendingWorkVerifierStageCoreAuthority: (_chain, index) => {
      if (index.value !== "synced") fail("INDEX");
    },
    pendingWorkVerifierStageCoreMempool: (response) => response.value,
    pendingWorkVerifierStageDecisionOutcomes: () => [],
    pendingWorkVerifierStageDecisions: async (state) => {
      during(world, state);
      return [{ items: [{ position: "0:0" }], txid }];
    },
    pendingWorkVerifierStageError: (code, message) =>
      Object.assign(new Error(message), { details: { code } }),
    pendingWorkVerifierStageHistoricalListingScopes: async (_records, base, mempool) => {
      calls.order.push("scopes");
      calls.work.push(clone({ base, mempool }));
      return clone(scopes[scopeRead++]);
    },
    pendingWorkVerifierStageProveCoreAbsence: async () => {
      calls.absence += 1;
      if (!world.absent) fail("ABSENCE");
    },
    pendingWorkVerifierStageProveCoreConfirmedRemovals: async () => clone(world.removal),
    pendingWorkVerifierStageProveWorkScope: (_records, base) => {
      if (![...base.listings, ...base.closedListings].some((listing) => listing.listingId === listingId)) {
        fail("SCOPE");
      }
    },
    pendingWorkVerifierStageRawTransaction: (transaction) => ({ ...transaction, records: [{ position: "0:0" }] }),
    pendingWorkVerifierStageRecheckMempoolEpochs: async () => {
      calls.recheck += 1;
      calls.order.push("recheck");
      if (!world.mempoolEpochs) fail("MEMPOOL_EPOCH");
    },
    pendingWorkVerifierStageRecordPositionKey: (value) => value.position,
    pendingWorkVerifierStageRequest: () => ({
      absenceEvidence: { observations: [] }, confirmedRemovalTxids: [], model: "request",
      network: "livenet", parentWitnessSha256: "f".repeat(64), priorMembershipTxids: [],
      removalTxids: [], replayTxids: [txid],
    }),
    pendingWorkVerifierStageValidateMembership: (_request, mempool) => {
      calls.membership += 1;
      if (!mempool.includes(txid)) fail("MEMBERSHIP");
    },
    proofIndexCanonicalStateMetaPayload: async () => ({}),
    proofIndexExactlyCoversCoreTip: () => world.covered,
    proofIndexOperationalStatusPayload: async () => ({}),
    proofIndexReadinessEpochCheckpoint: async () => {
      calls.epoch += 1;
      calls.order.push("epoch");
      if (calls.epoch === 2) final(world);
      return clone(world.epoch);
    },
    workAmoV5CanonicalPayloadCommitment: () => ({ payloadBytes: 1, sha256: "stage" }),
  };
  const source = `${apiFunction("pendingWorkVerifierStageListingScopeBase")}
${apiFunction("pendingWorkVerifierStagePayload")}
return pendingWorkVerifierStagePayload;`;
  return { calls, run: Function(...Object.keys(deps), source)(...Object.values(deps)), world };
}
const refuses = (run, code) =>
  assert.rejects(run({}), (error) => error.details?.code === code);
const CHANGED = "PENDING_WORK_STAGE_BINDING_CHANGED";

test("an unchanged check loads the WORK history once and keeps every closing check", async () => {
  const { calls, run } = harness();
  const result = await run({});
  assert.equal(calls.load, 1);
  assert.equal(calls.base, 1);
  assert.deepEqual(
    [calls.absence, calls.epoch, calls.membership, calls.recheck, calls.transition],
    [2, 2, 2, 1, 2],
  );
  assert.equal(result.stage.confirmedBaseCommitment.sha256, "rows-1");
  assert.deepEqual(result.stage.canonicalTip, { hash: tip.blockHash, height: tip.height });
  assert.equal(result.stage.readinessEpochCheckpoint.sha256, "epoch-1");
});

test("the change counter is read before the history and again as the last step", async () => {
  const { calls, run } = harness();
  await run({});
  assert.equal(calls.order.filter((step) => step === "epoch").length, 2);
  assert.ok(calls.order.indexOf("epoch") < calls.order.indexOf("load"));
  assert.equal(calls.order.at(-1), "epoch");
});

test("any counter movement refuses, even when it lands at the final read", async () => {
  await refuses(harness({ during: (world) => { world.epoch = { sha256: "epoch-2" }; } }).run, CHANGED);
  await refuses(harness({ final: (world) => { world.epoch = { sha256: "epoch-2" }; } }).run, CHANGED);
});

test("a missing closing counter refuses, as it does while writes are queued", async () => {
  await refuses(harness({ final: (world) => { world.epoch = null; } }).run, CHANGED);
});

test("a changed recorded WORK state refuses", async () => {
  for (const change of [{ sha256: "0".repeat(64) }, { payloadBytes: 11 }, { model: "other" }]) {
    await refuses(harness({ during: (world) => Object.assign(world.transition, change) }).run, CHANGED);
  }
});

test("changed historical listing evidence refuses", async () => {
  await refuses(harness({ scopes: [[], [{ listingId }]] }).run, CHANGED);
});

test("a changed tip, lost index coverage, mempool or removal proof still refuses", async () => {
  await refuses(harness({ during: (world) => { world.tip.height += 1; } }).run, CHANGED);
  await refuses(harness({ during: (world) => { world.tip.blockHash = "9".repeat(64); } }).run, CHANGED);
  await refuses(harness({ during: (world) => { world.covered = false; } }).run, CHANGED);
  await refuses(harness({ during: (world) => { world.removal = []; } }).run, CHANGED);
  await refuses(harness({ during: (world) => { world.mempool = []; } }).run, "MEMBERSHIP");
  await refuses(harness({ during: (world) => { world.index = "behind"; } }).run, "INDEX");
  await refuses(harness({ during: (world) => { world.absent = false; } }).run, "ABSENCE");
  await refuses(harness({ during: (world) => { world.mempoolEpochs = false; } }).run, "MEMPOOL_EPOCH");
});

test("replay cannot alter the listings used by the closing scope proof", async () => {
  const { calls, run } = harness({
    during: (_world, state) => {
      state.listings[0].tokenId = "forged";
      state.listings.push({ listingId: "forged", tokenId: "forged" });
      state.closedListings.length = 0;
    },
  });
  await run({});
  assert.deepEqual(calls.work[1].base, {
    closedListings: [{ listingId: "e".repeat(64), tokenId: "work" }],
    listings: [{ listingId, tokenId: "work" }],
  });
});

// The single load is only safe while every table it reads advances the counter.
// Walk the shipped reader from that load and compare with the installed triggers.
function tablesReadFrom(entryPath, entryNames) {
  const modules = new Map();
  const load = (path) => {
    if (modules.has(path)) return modules.get(path);
    const ast = parse(path);
    const local = new Map();
    const imports = new Map();
    for (const node of ast.statements) {
      if (ts.isFunctionDeclaration(node) && node.name) local.set(node.name.text, node);
      if (ts.isVariableStatement(node)) {
        for (const item of node.declarationList.declarations) {
          if (ts.isIdentifier(item.name)) local.set(item.name.text, item);
        }
      }
      if (ts.isImportDeclaration(node) && node.moduleSpecifier.text.startsWith(".")) {
        for (const item of node.importClause?.namedBindings?.elements ?? []) {
          imports.set(item.name.text, [
            resolve(dirname(path), node.moduleSpecifier.text),
            item.propertyName?.text ?? item.name.text,
          ]);
        }
      }
    }
    const module = { imports, local };
    modules.set(path, module);
    return module;
  };
  const tables = new Map();
  const seen = new Set();
  const queue = entryNames.map((name) => [resolve(entryPath), name]);
  while (queue.length) {
    const [path, name] = queue.pop();
    if (seen.has(`${path}#${name}`)) continue;
    seen.add(`${path}#${name}`);
    const module = load(path);
    const node = module.local.get(name);
    if (!node) {
      const imported = module.imports.get(name);
      if (imported && imported[0].endsWith(".mjs")) queue.push(imported);
      continue;
    }
    for (const match of node.getText().matchAll(/\bproof_indexer\.([a-z_0-9]+)/gu)) {
      if (!tables.has(match[1])) tables.set(match[1], name);
    }
    const visit = (child) => {
      if (ts.isIdentifier(child) && child.text !== name &&
          (module.local.has(child.text) || module.imports.has(child.text))) {
        queue.push([path, child.text]);
      }
      ts.forEachChild(child, visit);
    };
    visit(node);
  }
  return { seen, tables };
}

test("every table behind the single load advances the change counter", () => {
  const sql = readFileSync("deploy/proof-indexer-readiness-epoch.sql", "utf8");
  const list = /FOREACH table_name IN ARRAY ARRAY\[([\s\S]*?)\]/u.exec(sql)[1];
  const covered = new Set([...list.matchAll(/'([a-z_0-9]+)'/gu)].map((match) => match[1]));
  assert.ok(covered.size >= 18);
  assert.match(sql, /AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON proof_indexer\.%I FOR EACH STATEMENT/u);
  const { seen, tables } = tablesReadFrom("server/db/proof-index-reader.mjs", [
    "proofIndexCanonicalSummaryTokenTablePayload",
    "proofIndexWorkAmoBlockTransition",
  ]);
  // Guard the walk itself: it must reach the real balance and listing reads.
  for (const name of ["proofIndexTokenHoldersFromTables", "proofIndexTokenListingsFromTables"]) {
    assert.ok([...seen].some((key) => key.endsWith(`#${name}`)), name);
  }
  for (const name of ["credit_balances", "credit_listings", "events", "transactions"]) {
    assert.ok(tables.has(name), name);
  }
  // Reviewed exceptions. Anything new must be covered or explained here.
  const reviewed = new Set([
    // The counter's own tables, and database functions rather than tables.
    "readiness_epoch_queue", "readiness_epoch_shards",
    "read_work_transition_payload_v1", "reconstruct_work_transition_payload_v1",
    "work_transition_metadata_v1",
    // Scan status only; the closing Core coverage check reads it again.
    "id_records",
    // Covered by its own per-key trigger.
    "meta",
    // Append-only pages bound by hash to a covered ledger snapshot.
    "work_transfer_projection_pages",
    // Archived block frames. Each is accepted only when its hash matches the
    // covered work_amo_block_transitions row, so a substitute is never read.
    "work_transition_archive_v1",
    "work_amo_expanded_liquidity_supersessions_v1",
    "work_batch_transition_supersessions_v1",
  ]);
  const uncovered = [...tables.keys()].filter((name) => !covered.has(name) && !reviewed.has(name));
  assert.deepEqual(uncovered, []);
  for (const key of ["workPrecisionV2Migration", "workQ16PendingAttempt", "workQ16PendingRebuild"]) {
    assert.match(sql, new RegExp(`current_key IN \\([\\s\\S]*?'${key}:livenet'`, "u"));
  }
});

// A kept confirmed base is only safe while its row fingerprint covers every
// table that can shape it.
test("the kept base's row fingerprint covers every table behind the load", async () => {
  const { confirmedWorkRowFingerprintSql } = await import("../server/db/proof-index-reader.mjs");
  const sql = confirmedWorkRowFingerprintSql();
  const covered = new Set([...sql.matchAll(/\(SELECT count\(\*\)[^\n]*? FROM proof_indexer\.([a-z_0-9]+) row /gu)].map((match) => match[1]));
  assert.ok(covered.size >= 17, `${covered.size}`);
  const { tables } = tablesReadFrom("server/db/proof-index-reader.mjs", [
    "proofIndexCanonicalSummaryTokenTablePayload",
  ]);
  const reviewed = new Set([
    // Read only by the readiness audit, which runs again on every reuse.
    "mail_items", "readiness_epoch_queue", "readiness_epoch_shards",
    "work_transfer_projection_pages",
    // Scan height only. The exact tip is proved before and after every check.
    "id_records", "ledger_snapshots",
    // Database functions, not tables.
    "read_work_transition_payload_v1", "reconstruct_work_transition_payload_v1",
    "work_transition_metadata_v1",
    // Archived block frames, accepted only when they match the hash in the
    // covered work_amo_block_transitions row.
    "work_transition_archive_v1",
    "work_amo_expanded_liquidity_supersessions_v1",
    "work_batch_transition_supersessions_v1",
  ]);
  assert.deepEqual([...tables.keys()].filter((name) => !covered.has(name) && !reviewed.has(name)), []);
  assert.deepEqual([...reviewed].filter((name) => covered.has(name)), []);
  // Every settings record the reader names is covered or a pending record.
  assert.match(sql, /row\.key LIKE 'work%:livenet' AND row\.key NOT LIKE 'workQ16Pending%'/u);
});
