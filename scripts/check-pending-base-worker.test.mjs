import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { readFileSync } from "node:fs";
import { Worker } from "node:worker_threads";
import test from "node:test";
import { isDeepStrictEqual } from "node:util";
import { workAmoV5CanonicalPayloadCommitment } from "../server/work-amo-v5.mjs";
const source = readFileSync(new URL("../server/proof-api.mjs", import.meta.url), "utf8");
const laneSource = source.slice(source.indexOf("function createPendingBaseValidationLane("), source.indexOf("const pendingBaseValidationLane ="));
const stageError = (code, message, details) => Object.assign(new Error(message), { statusCode: 503, details: { code, ...details } });
const createLane = new Function("pendingWorkVerifierStageError", "PENDING_BASE_WORKER_TIMEOUT_MS",
  `${laneSource}; return createPendingBaseValidationLane;`)(stageError, 27_000);
const workerSource = source.slice(source.indexOf("function startPendingBaseValidationWorker("), source.indexOf("function pendingWorkVerifierStageConfirmedBase(\n"));
const turn = () => new Promise(resolve => setImmediate(resolve));
class FakeWorker extends EventEmitter {
  sent = [];
  terminated = 0;
  postMessage(value) { this.sent.push(value); }
  ref() {}
  unref() {}
  async terminate() { this.terminated += 1; }
  reply(value) { this.emit("message", { id: this.sent.at(-1).id, type: "result", value }); }
}

test("one active validation and one queued validation; excess work fails closed", async () => {
  const worker = new FakeWorker(); const lane = createLane({ createWorker: () => worker });
  try {
    const one = lane.run(1, 2, 3), two = lane.run(4, 5, 6);
    await assert.rejects(lane.run(7, 8, 9), e => e.statusCode === 503 && e.details.reason === "queue-full");
    assert.equal(worker.sent.length, 1); worker.reply("first");
    assert.equal(await one, "first"); assert.equal(worker.sent.length, 2);
    worker.reply("second"); assert.equal(await two, "second");
  } finally { await lane.close(); }
});

test("validation errors preserve exact fail-closed status and evidence", async () => {
  const worker = new FakeWorker(); const lane = createLane({ createWorker: () => worker });
  try {
    const result = lane.run({}, {}, {});
    worker.emit("message", { id: worker.sent[0].id, type: "error", error: {
      name: "Error", message: "Conservation failed", statusCode: 503,
      details: { code: "PENDING_WORK_STAGE_BASE_CONSERVATION_INVALID", field: "supply" },
    } });
    await assert.rejects(result, e => e.statusCode === 503 && e.message === "Conservation failed" && e.details.field === "supply");
  } finally { await lane.close(); }
});

test("a timed-out worker is terminated before another can start", async () => {
  let release; const worker = new FakeWorker(); const next = new FakeWorker(); let created = 0;
  worker.terminate = () => new Promise(resolve => { release = resolve; });
  const lane = createLane({ createWorker: () => ++created === 1 ? worker : next, timeoutMs: 20 });
  const expired = assert.rejects(lane.run(1, 2, 3), e => e.statusCode === 503 && e.details.reason === "execution-deadline");
  await new Promise(resolve => setTimeout(resolve, 30));
  const queued = lane.run(4, 5, 6); assert.equal(created, 1); release();
  await expired; await turn(); assert.equal(created, 2); next.reply("recovered");
  assert.equal(await queued, "recovered"); await lane.close();
});

test("worker exit and invalid correlation fail closed without synchronous fallback", async () => {
  for (const fault of ["exit", "message"]) {
    const worker = new FakeWorker(); const lane = createLane({ createWorker: () => worker });
    const result = lane.run({}, {}, {});
    worker.emit(fault, fault === "exit" ? 1 : { id: 999, type: "result", value: "wrong" });
    await assert.rejects(result, e => e.statusCode === 503 && e.details.code === "PENDING_WORK_STAGE_CPU_UNAVAILABLE");
    assert.equal(worker.terminated, 1); await lane.close();
  }
});

test("CPU work runs off the caller event loop and returns the unchanged value", async () => {
  const lane = createLane({ createWorker: () => new Worker(`
    const { parentPort } = require('node:worker_threads');
    ${workerSource}
    startPendingBaseValidationWorker(parentPort, async (payload, tip) => {
      await new Promise(resolve => setTimeout(resolve, 5));
      const until = Date.now() + 150; while (Date.now() < until) {}
      if (payload.invalid) throw Object.assign(new Error('invalid'), { statusCode:503, details:{code:'BASE_INVALID'} });
      return { state: payload, tip };
    });`, { eval: true }) });
  let ticks = 0; const timer = setInterval(() => { ticks += 1; }, 10);
  try {
    const payload = { nested: [1, "proof", { amount: "2100000000000000000000" }] };
    assert.deepEqual(await lane.run(payload, { height: 972783 }), {
      state: payload, tip: { height: 972783 },
    });
    assert.ok(ticks >= 5, `caller was not responsive: ${ticks} ticks`);
    await assert.rejects(lane.run({ invalid: true }, {}), e => e.statusCode === 503 && e.details.code === "BASE_INVALID");
  } finally { clearInterval(timer); await lane.close(); }
});


test("unverified termination closes admission and cannot spawn a replacement", async () => {
  const worker = new FakeWorker(); let created = 0;
  worker.terminate = async () => { throw new Error("termination failed"); };
  const lane = createLane({ createWorker: () => { created += 1; return worker; } });
  const active = assert.rejects(lane.run(1, 2, 3), e => e.statusCode === 503);
  const queued = assert.rejects(lane.run(4, 5, 6), e => e.details.reason === "termination-unverified");
  worker.emit("error", new Error("worker failed"));
  await Promise.all([active, queued]);
  await assert.rejects(lane.run(7, 8, 9), e => e.details.reason === "closed");
  assert.equal(created, 1); await lane.close();
});

function declaration(name, next) {
  const start = source.indexOf(`function ${name}(`);
  const end = source.lastIndexOf("\n", source.indexOf(`function ${next}(`, start));
  assert.ok(start >= 0 && end > start, `missing ${name}`);
  return source.slice(start, end);
}

function confirmedBaseFixture({ legacyClone = false, rejectConservation = false, rejectCommitment = false } = {}) {
  const tokenId = "a".repeat(64), blockHash = "b".repeat(64);
  const definition = {
    amountStorageModel: "q16", decimals: 16, maxSupplySubatoms: "1000",
    mintAmountSubatoms: "10", precisionModel: "precision-v2",
    registryAddress: "registry", ticker: "WORK", tokenId, unitScale: "10000000000000000",
  };
  const commitment = { model: "canonical-work-amo-payload-sha256-v1", payloadBytes: 7, sha256: "c".repeat(64) };
  const event = (digit) => ({
    confirmed: true, txid: digit.repeat(64), tokenId, network: "livenet",
    blockHash, blockHeight: 9, blockIndex: 1, protocolVout: 0, recordOrdinal: 0,
    evidence: { nested: [{ label: "original", omitted: undefined }] },
    pendingEvidence: { ignored: true },
  });
  const listing = (digit, closed = false) => ({
    ...event(digit), listingId: digit.repeat(64), registryAddress: "registry",
    sellerAddress: "seller", listingAuthorization: { version: "v8", proof: { field: "bound" } },
    frozenTerms: { terms: ["exact"] },
    ...(closed ? { closedConfirmed: true, closedTxid: "f".repeat(64), closedBlockHash: blockHash,
      closedBlockHeight: 10, closedBlockIndex: 0, closedProtocolVout: 1, closedRecordOrdinal: 0 } : {}),
  });
  const payload = {
    source: "proof-indexer-token-state-tables", network: "livenet",
    indexedThroughBlock: 10, indexedThroughBlockHash: blockHash,
    tokens: [structuredClone(definition)],
    holders: [{ tokenId, address: "holder", balanceSubatoms: "10", amountStorageModel: "q16", precisionModel: "precision-v2" }],
    mints: [event("1")], transfers: [event("2")], invalidEvents: [{ ...event("3"), valid: false }],
    listings: [listing("4")], closedListings: [listing("5", true)], sales: [event("6")],
  };
  const dependencies = {
    proofIndexTokenStateTablesSource: value => value === "proof-indexer-token-state-tables",
    workPrecisionV2CurrentPayloadIsExact: value => value.forceInexact !== true,
    WORK_AMO_V8_ACTIVATION_HEIGHT: 1, WORK_SUBATOM_PROJECTION_MODEL: "q16",
    WORK_PRECISION_V2_MODEL: "precision-v2", WORK_TOKEN_DEFAULT_REGISTRY_ADDRESS: "registry",
    WORK_TOKEN_TICKER: "WORK", WORK_TOKEN_ID: tokenId, WORK_TOKEN_MAX_SUPPLY_SUBATOMS: 1000n,
    WORK_SUBATOM_DECIMALS: 16, WORK_SUBATOM_UNIT_SCALE_TEXT: definition.unitScale,
    WORK_AMO_V5_PAYLOAD_COMMITMENT_MODEL: commitment.model,
    TOKEN_SALE_AUTH_WORK_AMO_V8_VERSION: "v8", PENDING_WORK_STAGE_SEAL_FIELDS: [], PENDING_WORK_STAGE_CLOSE_FIELDS: [],
    isWorkTokenId: value => value === tokenId,
    canonicalWorkTokenDefinition: () => structuredClone(definition),
    canonicalWorkSubatomsText: value => /^\d+$/u.test(String(value)) ? String(value) : "",
    isValidBitcoinAddress: value => typeof value === "string" && value.length > 0,
    workBalanceFieldsFromSubatoms: value => ({ balance: String(value), balanceSubatoms: String(value) }),
    formatWorkSubatoms: value => String(value), compareCanonicalUtf8: (a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)),
    canonicalVerifierItemPosition: (value, fields) => ({
      blockHash: value[fields.blockHashField ?? "blockHash"],
      blockHeight: value[fields.blockHeightField ?? "blockHeight"],
      blockIndex: value[fields.blockIndexField ?? "blockIndex"],
      protocolVout: value[fields.protocolVoutField ?? "protocolVout"],
      recordOrdinal: value[fields.recordOrdinalField ?? "recordOrdinal"],
    }),
    pendingWorkVerifierStageError: stageError, errorSummary: error => error.message,
    pendingWorkVerifierStageCollapseExactLegacyInvalidSibling: values => values,
    pendingWorkVerifierStageDeleteFields: (value, fields) => Object.fromEntries(Object.entries(value).filter(([key]) => !fields.includes(key))),
    pendingWorkVerifierStageCanonicalCutoverRelic: () => false,
    pendingWorkVerifierStageCanonicalOutpointClose: () => null,
    tokenSaleAuthorizationDraft: value => value,
    validateWorkAmoV8StaticAuthorization: authorization => ({ valid: true, authorization }),
    pendingWorkVerifierStageConfirmedV8Listing: value => value,
    tokenTablePayloadHasConservedBalances: () => !rejectConservation,
    workAmoV8CanonicalTokenStateCommitment: () => {
      if (rejectCommitment) throw new Error("invalid V8 state");
      return commitment;
    },
    workAmoV5CanonicalPayloadCommitment,
  };
  let base = declaration("pendingWorkVerifierStageConfirmedBase", "pendingWorkVerifierStageCoreAuthority");
  if (legacyClone) {
    base = base.replace("const state = {", "const state = pendingWorkVerifierStageJsonClone({")
      .replace("unitScale: WORK_SUBATOM_UNIT_SCALE_TEXT,\n  };", "unitScale: WORK_SUBATOM_UNIT_SCALE_TEXT,\n  });");
  }
  const helpers = [
    declaration("pendingWorkVerifierStageJsonClone", "pendingWorkVerifierStageWithoutPendingFields"),
    declaration("pendingWorkVerifierStageWithoutPendingFields", "pendingWorkVerifierStageConfirmedItem"),
    declaration("pendingWorkVerifierStageConfirmedItem", "pendingWorkVerifierStageCanonicalOutpointClose"),
    declaration("pendingWorkVerifierStageSortUniqueItems", "pendingWorkVerifierStageCollapseExactLegacyInvalidSibling"),
    declaration("pendingWorkVerifierStageConfirmedListing", "pendingWorkVerifierStageConfirmedTransitionCommitment"),
    declaration("jsonNumbersAreSafeIntegers", "pendingWorkVerifierStageConfirmedBase"),
  ].join("\n");
  const validate = new Function(...Object.keys(dependencies), `${helpers}\n${base}\nreturn pendingWorkVerifierStageConfirmedBase;`)(...Object.values(dependencies));
  return { payload, tip: { height: 10, blockHash }, commitment, validate };
}

function objectIdentities(value, found = new Set()) {
  if (!value || typeof value !== "object" || found.has(value)) return found;
  found.add(value);
  for (const child of Object.values(value)) objectIdentities(child, found);
  return found;
}

test("confirmed-base assembly retains exact legacy state and commitment bytes without input aliases", () => {
  const current = confirmedBaseFixture(), previous = confirmedBaseFixture({ legacyClone: true });
  const result = current.validate(current.payload, current.tip, current.commitment);
  const legacy = previous.validate(previous.payload, previous.tip, previous.commitment);
  assert.deepEqual(result, legacy);
  assert.equal(JSON.stringify(result.state), JSON.stringify(legacy.state));
  const inputs = objectIdentities(current.payload);
  for (const value of objectIdentities(result.state)) assert.equal(inputs.has(value), false, "confirmed state aliases an input object");
});

test("confirmed-base event, listing, holder and definition objects remain detached in both directions", () => {
  const fixture = confirmedBaseFixture();
  const result = fixture.validate(fixture.payload, fixture.tip, fixture.commitment);
  const original = structuredClone(fixture.payload);
  for (const name of ["mints", "transfers", "invalidEvents", "listings", "closedListings", "sales"]) {
    result.state[name][0].evidence.nested[0].label = "output-only";
    fixture.payload[name][0].evidence.nested.push({ label: "input-only" });
    assert.equal(result.state[name][0].evidence.nested.length, 1);
    assert.equal(fixture.payload[name][0].evidence.nested[0].label, "original");
  }
  result.state.listings[0].listingAuthorization.proof.field = "output-only";
  assert.equal(fixture.payload.listings[0].listingAuthorization.proof.field, "bound");
  fixture.payload.closedListings[0].frozenTerms.terms.push("input-only");
  assert.deepEqual(result.state.closedListings[0].frozenTerms.terms, ["exact"]);
  result.state.holders[0].address = "output-only";
  result.state.tokens[0].ticker = "output-only";
  assert.equal(fixture.payload.holders[0].address, original.holders[0].address);
  assert.equal(fixture.payload.tokens[0].ticker, original.tokens[0].ticker);
});

test("a refused record may state values that have no canonical form", () => {
  const check = (...values) => {
    const fixture = confirmedBaseFixture(), { invalidEvents } = fixture.payload;
    values.forEach((x, index) => invalidEvents.push({ ...structuredClone(invalidEvents[0]), txid: `${index + 7}`.repeat(64), amount: x, saleAuthorization: { x } }));
    const { commitment: { tokenStateCommitment, ...stated }, state } = fixture.validate(fixture.payload, fixture.tip, fixture.commitment);
    assert.deepEqual(state.invalidEvents.slice(1).map(({ amount }) => amount), values);
    const { closedListings, holders, listings, mints, sales, tokens: [token], transfers } = state;
    return [stated, (invalidEvents) => workAmoV5CanonicalPayloadCommitment({
      canonicalTip: { hash: fixture.tip.blockHash, height: fixture.tip.height }, closedListings, confirmedSupplySubatoms: "10", holders, invalidEvents,
      listings, mints, model: "canonical-work-q16-confirmed-base-v1", network: "livenet", sales, token, transfers }), state.invalidEvents];
  };
  // Ordinary values are committed as they are.
  for (const values of [[], [5], ["0.5", null]]) {
    const [stated, commit, events] = check(...values);
    assert.deepEqual(stated, commit(events));
  }
  const odd = [0.5, 1e30, -1e21].map((x) => {
    const [stated, commit, events] = check(5, x);
    assert.throws(() => commit(events), /non-integer/u);
    return stated.sha256;
  });
  assert.equal(new Set(odd).size, odd.length);
});

test("removing the redundant clone preserves exact position, duplicate, conservation and commitment refusals", () => {
  for (const mutate of [
    value => { value.forceInexact = true; },
    value => { value.mints[0].blockHash = "invalid"; },
    value => { value.mints.push(structuredClone(value.mints[0])); },
    value => { value.holders[0].balanceSubatoms = "0"; },
  ]) {
    const fixture = confirmedBaseFixture(); mutate(fixture.payload);
    assert.throws(() => fixture.validate(fixture.payload, fixture.tip, fixture.commitment), error => error.statusCode === 503);
  }
  for (const options of [{ rejectConservation: true }, { rejectCommitment: true }]) {
    const fixture = confirmedBaseFixture(options);
    assert.throws(() => fixture.validate(fixture.payload, fixture.tip, fixture.commitment), error => error.statusCode === 503);
  }
});

const loadSource = source.slice(source.indexOf("let pendingWorkVerifierStageKeptBase = null;"),
  source.indexOf("function pendingWorkVerifierStageCoreAuthority("));
const loader = (deps) => {
  const all = {
    isDeepStrictEqual,
    proofIndexConfirmedWorkRowFingerprint: async () => null,
    proofIndexConfirmedWorkStateReady: async () => true,
    ...deps,
  };
  return new Function(...Object.keys(all),
    `${loadSource}; return pendingWorkVerifierStageLoadConfirmedBase;`)(...Object.values(all));
};
const exactTip = { height: 10, blockHash: "b".repeat(64) };

test("the worker reads the exact tip and gives the validator its own load and proof", async () => {
  const seen = [];
  const load = loader({
    proofIndexCanonicalSummaryTokenTablePayload: async (...args) => { seen.push(["load", ...args]); return "payload"; },
    pendingWorkVerifierStageConfirmedTransitionCommitment: async (...args) => { seen.push(["proof", ...args]); return "proof"; },
    pendingWorkVerifierStageConfirmedBase: (...args) => args,
  });
  assert.deepEqual(await load("livenet", exactTip), ["payload", exactTip, "proof"]);
  assert.deepEqual(seen, [
    ["load", "livenet", { exactHash: exactTip.blockHash, exactHeight: 10 }],
    ["proof", "livenet", exactTip],
  ]);
});

test("a failed load, a failed proof or an unavailable tip refuses with the same code as before", async () => {
  const fixture = confirmedBaseFixture();
  const deps = {
    proofIndexCanonicalSummaryTokenTablePayload: async () => fixture.payload,
    pendingWorkVerifierStageConfirmedTransitionCommitment: async () => fixture.commitment,
    pendingWorkVerifierStageConfirmedBase: fixture.validate,
  };
  const run = (change) => loader({ ...deps, ...change })("livenet", fixture.tip);
  assert.deepEqual(await run({}), fixture.validate(fixture.payload, fixture.tip, fixture.commitment));
  const code = (expected) => (error) => error.statusCode === 503 && error.details.code === expected;
  await assert.rejects(run({ proofIndexCanonicalSummaryTokenTablePayload: async () => null }),
    code("PENDING_WORK_STAGE_BASE_UNAVAILABLE"));
  await assert.rejects(run({ pendingWorkVerifierStageConfirmedTransitionCommitment: async () => null }),
    code("PENDING_WORK_STAGE_BASE_COMMITMENT_INVALID"));
  await assert.rejects(run({ pendingWorkVerifierStageConfirmedTransitionCommitment: async () => {
    throw stageError("PENDING_WORK_STAGE_BASE_UNAVAILABLE", "no transition");
  } }), code("PENDING_WORK_STAGE_BASE_UNAVAILABLE"));
  await assert.rejects(run({ proofIndexCanonicalSummaryTokenTablePayload: async () => { throw new Error("database"); } }),
    /database/u);
});

test("the worker heap cap keeps its margin over the measured load", () => {
  // Filling a worker's heap can abort the whole process, so no test does that.
  // The load and validation passed with 1,024 MB on 2026-12-23.
  const cap = Number(/PENDING_BASE_WORKER_HEAP_MB = ([\d_]+);/u.exec(source)[1].replaceAll("_", ""));
  assert.ok(cap >= 4 * 1_024, `${cap} MB`);
  assert.match(source, /maxOldGenerationSizeMb: PENDING_BASE_WORKER_HEAP_MB,/u);
});

test("a worker that dies during a check refuses it, and the next check gets a new worker", async () => {
  let created = 0;
  const lane = createLane({ createWorker: () => { created += 1; return new Worker(`
    const { parentPort } = require('node:worker_threads');
    ${workerSource}
    startPendingBaseValidationWorker(parentPort, async (die) => {
      if (die) { setImmediate(() => { throw new Error("worker died"); }); await new Promise(() => {}); }
      return "ok";
    });`, { eval: true }); } });
  try {
    await assert.rejects(lane.run(true, {}), (error) => error.statusCode === 503 &&
      error.details.code === "PENDING_WORK_STAGE_CPU_UNAVAILABLE" && error.details.reason === "worker-error");
    assert.equal(await lane.run(false, {}), "ok");
    assert.equal(created, 2);
  } finally { await lane.close(); }
});

test("the worker deadline ends before the indexer abandons the request", () => {
  const deadline = Number(/PENDING_BASE_WORKER_TIMEOUT_MS = ([\d_]+);/u.exec(source)[1].replaceAll("_", ""));
  const indexer = readFileSync(new URL("./backfill-proof-indexer.mjs", import.meta.url), "utf8");
  const abandoned = Number(/PENDING_ONLY_VERIFIER_MAX_MS = ([\d_]+);/u.exec(indexer)[1].replaceAll("_", ""));
  assert.ok(deadline > 20_000 && deadline <= abandoned - 2_000, `${deadline} of ${abandoned}`);
});

test("the worker keeps its own bounded database pool", () => {
  const lane = source.slice(source.indexOf("const pendingBaseValidationLane ="),
    source.indexOf("async function pendingWorkVerifierStageConfirmedBaseResponsive("));
  assert.match(lane, /env: \{\s*\.\.\.process\.env,\s*POW_INDEX_DB_APP_NAME: "proof-index-pending-check",\s*POW_INDEX_DB_POOL_MAX: String\(PENDING_BASE_WORKER_DB_CONNECTIONS\),/u);
  assert.match(source, /PENDING_BASE_WORKER_DB_CONNECTIONS = 8;/u);
});

// Reuse of the kept confirmed base.
const tipA = { height: 10, blockHash: "b".repeat(64) };
function reuseHarness() {
  const world = { base: 0, loads: 0, audits: 0, proofs: 0, order: [], proof: { sha256: "p" }, ready: true, rows: "rows-1" };
  const load = loader({
    proofIndexConfirmedWorkRowFingerprint: async (network, at) => {
      world.order.push("rows");
      assert.deepEqual([network, at.exactHeight, at.exactHash.length], ["livenet", at.exactHeight, 64]);
      if (world.rows instanceof Error) throw world.rows;
      return world.rows;
    },
    proofIndexConfirmedWorkStateReady: async (_network, state, at) => {
      world.audits += 1;
      assert.ok(state.id > 0 && at.exactHeight > 0);
      if (world.ready instanceof Error) throw world.ready;
      return world.ready;
    },
    proofIndexCanonicalSummaryTokenTablePayload: async () => {
      world.loads += 1; world.order.push("load");
      await world.during?.();
      if (world.failLoad) throw new Error("database");
      return "payload";
    },
    pendingWorkVerifierStageConfirmedTransitionCommitment: async () => {
      world.proofs += 1;
      if (world.proof instanceof Error) throw world.proof;
      return { ...world.proof };
    },
    pendingWorkVerifierStageConfirmedBase: (_payload, _tip, tokenStateCommitment) => {
      if (world.invalid) throw stageError("PENDING_WORK_STAGE_BASE_INVALID", "invalid");
      return { commitment: { tokenStateCommitment }, state: { id: (world.base += 1) } };
    },
  });
  return { load: (tip = tipA) => load("livenet", tip), world };
}

test("an unchanged block and unchanged rows reuse the base, after a new audit and a new proof", async () => {
  const { load, world } = reuseHarness();
  const first = await load();
  assert.deepEqual([world.loads, world.audits, world.proofs], [1, 0, 1]);
  assert.equal(await load(), first);
  assert.equal(await load(), first);
  assert.deepEqual([world.loads, world.audits, world.proofs], [1, 2, 3]);
  assert.equal(world.order.indexOf("rows") < world.order.indexOf("load"), true);
});

test("a changed row, height, hash or proof, or a missing fingerprint, loads everything again", async () => {
  const changes = {
    rows: (world) => { world.rows = "rows-2"; },
    unreadable: (world) => { world.rows = null; },
    failed: (world) => { world.rows = new Error("no such table"); },
    proof: (world) => { world.proof = { sha256: "q" }; },
    notReady: (world) => { world.ready = false; },
    height: () => ({ ...tipA, height: 11 }),
    hash: () => ({ ...tipA, blockHash: "c".repeat(64) }),
  };
  for (const [name, change] of Object.entries(changes)) {
    const { load, world } = reuseHarness();
    await load();
    const next = await load(change(world) ?? tipA);
    assert.deepEqual([name, world.loads, next.state.id], [name, 2, 2]);
  }
});

test("a failed audit or proof refuses, and never answers from the kept base", async () => {
  for (const change of [{ ready: new Error("audit") }, { proof: stageError("PENDING_WORK_STAGE_BASE_UNAVAILABLE", "none") }]) {
    const { load, world } = reuseHarness();
    await load();
    Object.assign(world, change);
    await assert.rejects(load());
  }
});

test("a base without a fingerprint, or one that failed, is never kept", async () => {
  for (const [fault, repaired] of [[{ rows: null }, { rows: "rows-1" }], [{ invalid: true }, { invalid: false }],
    [{ failLoad: true }, { failLoad: false }]]) {
    const { load, world } = reuseHarness();
    Object.assign(world, fault);
    await load().catch(() => {});
    Object.assign(world, repaired);
    await load();
    assert.deepEqual([world.loads, world.audits], [2, 0]);
  }
  // A failed reload also drops the earlier base, even if its rows come back.
  const { load, world } = reuseHarness();
  await load();
  Object.assign(world, { rows: "rows-2", failLoad: true });
  await assert.rejects(load());
  Object.assign(world, { rows: "rows-1", failLoad: false });
  await load();
  assert.equal(world.loads, 3);
});

test("rows that change during the load leave a base that is not reused", async () => {
  const { load, world } = reuseHarness();
  world.during = () => { world.rows = "rows-2"; };
  await load();
  await load();
  assert.equal(world.loads, 2);
});

// Row versions only exist in PostgreSQL. Run with an empty disposable database:
// POW_TEST_DATABASE_URL=postgres://... node --test scripts/check-pending-base-worker.test.mjs
test("PostgreSQL: any change to a confirmed row changes the fingerprint; a new waiting transaction does not",
  { skip: !process.env.POW_TEST_DATABASE_URL }, async () => {
    const { default: pg } = await import("pg");
    const { confirmedWorkRowFingerprintSql } = await import("../server/db/proof-index-reader.mjs");
    const client = new pg.Client({ connectionString: process.env.POW_TEST_DATABASE_URL });
    await client.connect();
    const plain = ["credit_balances", "credit_definitions", "tx_inputs", "tx_outputs", "op_returns", "work_amo_block_transitions",
      "work_amo_listing_terms", "work_amo_v6_listing_terms", "work_amo_v7_listing_terms", "work_amo_v8_listing_terms"];
    try {
      await client.query(`CREATE SCHEMA proof_indexer;
        CREATE TABLE proof_indexer.blocks (network text, height int, block_hash text, canonical boolean);
        CREATE TABLE proof_indexer.events (event_id bigserial PRIMARY KEY, network text, kind text, status text, v int);
        CREATE TABLE proof_indexer.transactions (network text, txid text, status text);
        CREATE TABLE proof_indexer.credit_listings (network text, listing_id text, seal_txid text, close_txid text, payload jsonb);
        CREATE TABLE proof_indexer.meta (key text PRIMARY KEY, value jsonb);
        ${["event_participants", "event_refs"].map((name) => `CREATE TABLE proof_indexer.${name} (event_id bigint, v int);`).join("")}
        ${plain.map((name) => `CREATE TABLE proof_indexer.${name} (network text, v int);
          INSERT INTO proof_indexer.${name} VALUES ('livenet', 1), ('livenet', 2);`).join("")}
        INSERT INTO proof_indexer.blocks VALUES ('livenet', 9, 'aa', true), ('livenet', 10, 'BB', true);
        INSERT INTO proof_indexer.events (network, kind, status, v) VALUES ('livenet', 'token-transfer', 'confirmed', 1);
        INSERT INTO proof_indexer.event_participants VALUES (1, 1); INSERT INTO proof_indexer.event_refs VALUES (1, 1);
        INSERT INTO proof_indexer.transactions VALUES ('livenet', 't1', 'confirmed'), ('livenet', 'close', 'pending');
        INSERT INTO proof_indexer.credit_listings VALUES ('livenet', 't1', null, null, '{"closeTxid":"close"}');
        INSERT INTO proof_indexer.meta VALUES ('workPrecisionV2Migration:livenet', '1'), ('workQ16PendingStage:livenet', '1'), ('worker:lastRun', '1');`);
      const read = async () => (await client.query(confirmedWorkRowFingerprintSql(), ["livenet"])).rows[0];
      let last = await read();
      assert.deepEqual([last.tip_height, last.tip_hash], [10, "bb"]);
      assert.deepEqual(await read(), last);
      const step = async (sql, changes) => {
        await client.query(sql);
        const next = await read();
        assert.equal(next.parts !== last.parts, changes, sql);
        last = next;
      };
      // A waiting set and its records leave the confirmed rows alone.
      await step(`INSERT INTO proof_indexer.transactions VALUES ('livenet', 't2', 'pending');
        INSERT INTO proof_indexer.events (network, kind, status, v) VALUES ('livenet', 'token-listing', 'pending', 1);
        INSERT INTO proof_indexer.event_refs VALUES (2, 1);`, false);
      await step("UPDATE proof_indexer.meta SET value = '2' WHERE key IN ('workQ16PendingStage:livenet', 'worker:lastRun')", false);
      await step("DELETE FROM proof_indexer.events WHERE status = 'pending'", false);
      // Everything else counts, even when the values come back the same.
      for (const name of plain) {
        await step(`UPDATE proof_indexer.${name} SET v = v WHERE v = 1`, true);
        await step(`DELETE FROM proof_indexer.${name} WHERE v = 2`, true);
        await step(`INSERT INTO proof_indexer.${name} VALUES ('livenet', 2)`, true);
      }
      for (const sql of [
        "UPDATE proof_indexer.events SET v = v", "UPDATE proof_indexer.event_participants SET v = v",
        "UPDATE proof_indexer.event_refs SET v = v WHERE event_id = 1", "UPDATE proof_indexer.credit_listings SET payload = payload",
        "UPDATE proof_indexer.blocks SET height = height WHERE height = 9",
        "UPDATE proof_indexer.transactions SET txid = txid WHERE txid = 't1'",
        "UPDATE proof_indexer.transactions SET status = 'dropped' WHERE txid = 'close'",
        "INSERT INTO proof_indexer.events (network, kind, status, v) VALUES ('livenet', 'token-listing-closed', 'pending', 1)",
        "UPDATE proof_indexer.meta SET value = value WHERE key = 'workPrecisionV2Migration:livenet'",
        "UPDATE proof_indexer.transactions SET status = 'confirmed' WHERE txid = 't2'",
        "DELETE FROM proof_indexer.event_refs WHERE event_id = 1", "DELETE FROM proof_indexer.credit_listings",
      ]) await step(sql, true);
      // A change that is rolled back leaves the same rows and the same digest.
      await step("BEGIN; UPDATE proof_indexer.credit_balances SET v = 7; ROLLBACK", false);
      await client.query("VACUUM FREEZE");
      await step("SELECT 1", false);
      await client.query("DROP TABLE proof_indexer.credit_balances");
      await assert.rejects(read());
    } finally {
      await client.query("DROP SCHEMA IF EXISTS proof_indexer CASCADE").catch(() => {});
      await client.end();
    }
  });
