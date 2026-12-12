import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

// The summary token read starts its Q16 readiness call before the table reads.
// These checks run the actual reader functions; no database or service starts.
const text = readFileSync("server/db/proof-index-reader.mjs", "utf8");
const reader = ts.createSourceFile("reader.mjs", text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
function source(name) {
  const found = reader.statements.filter((n) => ts.isFunctionDeclaration(n) && n.name?.text === name);
  assert.equal(found.length, 1, name);
  return found[0].getText(reader).replace(/^export\s+/u, "");
}
function functions(names, globals = {}) {
  const context = vm.createContext({ ...globals });
  return new vm.Script(`${names.map(source).join("\n")}\n({${names.join(",")}})`).runInContext(context);
}

const PINS = Object.freeze({ activationHeight: 970_000 });
function starter({ configured = PINS, latch = { reached: true, pins: PINS }, readiness } = {}) {
  const calls = [];
  const h = functions(["startCanonicalSummaryPrecisionReadiness"], {
    configuredWorkPrecisionV2ReaderPins: () => configured,
    proofIndexWorkAmoV8ActivationLatch: async () => {
      if (latch instanceof Error) throw latch;
      return latch;
    },
    proofIndexWorkPrecisionV2MigrationReadiness: async (...args) => {
      calls.push(args);
      return readiness ? readiness() : { ready: true };
    },
  });
  return { calls, start: (height) => h.startCanonicalSummaryPrecisionReadiness("livenet", height) };
}

test("starts the same readiness call the precision step makes", async () => {
  const s = starter();
  assert.equal(await s.start(979_786), undefined);
  assert.equal(s.calls.length, 1);
  const [network, pins, options] = s.calls[0];
  assert.equal(network, "livenet");
  assert.equal(pins, PINS);
  assert.deepEqual({ ...options }, { allowCanonicalSummaryBootstrap: true });
});

test("uses latch pins when none are configured, and skips when no pins exist", async () => {
  const latchPins = { activationHeight: 1 };
  const fromLatch = starter({ configured: null, latch: { reached: true, pins: latchPins } });
  await fromLatch.start(979_786);
  assert.equal(fromLatch.calls[0][1], latchPins);
  for (const latch of [null, new Error("latch read failed")]) {
    const none = starter({ configured: null, latch });
    assert.equal(await none.start(979_786), undefined);
    assert.equal(none.calls.length, 0);
  }
});

test("skips a checkpoint before the precision boundary, as the precision step does", async () => {
  const before = starter({ latch: { reached: false } });
  await before.start(PINS.activationHeight - 1);
  assert.equal(before.calls.length, 0);
  const at = starter({ latch: { reached: false } });
  await at.start(PINS.activationHeight);
  assert.equal(at.calls.length, 1);
});

test("a failed early readiness call never throws or rejects", async () => {
  const s = starter({ readiness: () => { throw new Error("audit refused"); } });
  assert.equal(await s.start(979_786), undefined);
  assert.equal(s.calls.length, 1);
});

// The precision step's later call goes through the unchanged checkpoint path.
const A = "a".repeat(64), B = "b".repeat(64), C = "c".repeat(64);
const baseNow = Date.parse("2026-12-12T09:00:00.000Z");
const fingerprint = (key) => ({ key, positiveEligible: true, postmasterStartedAt: "2026-12-12T00:00:00.000Z" });
const ready = (key = A) => ({
  active: true, canonical: true, confirmed: true, evidenceComplete: true,
  exactTipReady: true, parityReady: true, pendingReady: true, replayReady: true,
  ready: true, tipHeight: 979_786, tipHash: C, snapshotHash: C,
  pendingValidThrough: new Date(baseNow + 60_000).toISOString(),
  auditedReadinessFingerprintKey: key,
});
const checkpoint = functions([
  "exactCheckpointSingleFlight", "deepFreezeReadinessSnapshot",
  "reusableWorkPrecisionV2MigrationReadiness", "rememberWorkPrecisionV2MigrationReadiness",
  "workPrecisionV2MigrationReadinessResultIsReusablePositive",
  "workPrecisionV2MigrationReadinessWithCompactCheckpoint",
], {
  normalizedLowerText: (s) => String(s ?? "").trim().toLowerCase(),
  WORK_PRECISION_V2_READINESS_CACHE_MAX_ENTRIES: 4,
  WORK_PRECISION_V2_READINESS_CACHE_TTL_MS: 30_000,
}).workPrecisionV2MigrationReadinessWithCompactCheckpoint;
function shared(overrides = {}) {
  const maps = { inFlight: new Map(), readyCache: new Map(), bootstrapReadyCache: new Map() };
  return (more = {}) => checkpoint({
    ...maps, requestKey: "pinned-declaration", allowCanonicalSummaryBootstrap: true, now: () => baseNow,
    loadCompact: async () => fingerprint(A), loadCatalogAttestation: async () => true,
    loadFull: async () => ready(), ...overrides, ...more,
  });
}

test("the precision call joins the early audit while it runs", async () => {
  let full = 0, release;
  const gate = new Promise((resolve) => { release = resolve; });
  const read = shared({ loadFull: async () => { full += 1; await gate; return ready(); } });
  const early = read();
  await new Promise((resolve) => setImmediate(resolve));
  const later = read();
  release();
  const [first, second] = await Promise.all([early, later]);
  assert.equal(full, 1);
  assert.equal(second, first);
  assert.equal(second.tipHeight, 979_786);
});

test("the precision call reuses a finished positive only under the same fingerprint", async () => {
  let full = 0, key = A;
  const read = shared({ loadCompact: async () => fingerprint(key), loadFull: async () => { full += 1; return ready(key); } });
  const early = await read();
  assert.equal(await read(), early);
  assert.equal(full, 1);
  key = B;
  const after = await read();
  assert.equal(full, 2);
  assert.equal(after.auditedReadinessFingerprintKey, B);
});

test("a refused early audit is not reused; the precision call audits again", async () => {
  let full = 0;
  const read = shared({ loadFull: async () => { full += 1; return full === 1 ? { ...ready(), ready: false, pendingReady: false } : ready(); } });
  assert.notEqual((await read())?.ready, true);
  assert.equal((await read()).ready, true);
  assert.equal(full, 2);
});

test("the summary token read starts readiness before its table reads and keeps the precision call", () => {
  const body = source("proofIndexCanonicalSummaryTokenTablePayload");
  const started = body.indexOf("startCanonicalSummaryPrecisionReadiness(network, checkpointHeight);");
  assert.ok(started > 0, "early readiness start");
  assert.ok(started < body.indexOf('measurePrivateStep("token-current-tables"'), "starts before the table reads");
  assert.doesNotMatch(body, /await\s+startCanonicalSummaryPrecisionReadiness/u, "never delays the table reads");
  assert.match(body, /measurePrivateStep\("token-precision-policy",[\s\S]*?payloadWithCurrentWorkPrecisionReadPolicy\([\s\S]*?allowCanonicalSummaryBootstrap: true,[\s\S]*?requireExactCheckpoint: true,/u);
  const policy = source("payloadWithCurrentWorkPrecisionReadPolicy");
  assert.match(policy, /proofIndexWorkPrecisionV2MigrationReadiness\(\s*network,\s*pins,\s*\{ allowCanonicalSummaryBootstrap \},\s*\)/u,
    "the precision call passes only the bootstrap flag, so both calls share one admission key");
  assert.match(policy, /snapshotHeight !== Number\(readiness\.tipHeight\)/u, "exact checkpoint fence retained");
});
