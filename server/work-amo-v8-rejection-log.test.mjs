import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("./proof-api.mjs", import.meta.url), "utf8");

function functionBody(name) {
  const start = source.indexOf(`function ${name}(`);
  assert.ok(start > 0, name);
  const next = source.indexOf("\nfunction ", start + 1);
  const nextAsync = source.indexOf("\nasync function ", start + 1);
  const end = Math.min(...[next, nextAsync].filter((index) => index > start));
  return source.slice(start, end);
}

test("a refused pending AMO V8 transaction logs its exact rule", () => {
  const body = functionBody("pendingWorkVerifierStageTransactionInvalidReason");
  const refused = body.indexOf("if (!decision.allowed) {");
  const logged = body.indexOf('"WORK_AMO_V8_PENDING_REJECTED"');
  const returned = body.indexOf("return decision.message ??", refused);
  assert.ok(refused > 0 && logged > refused && returned > logged);
  assert.match(
    body.slice(logged, returned),
    /workAmoV8RejectionLogRecord\(decision, actions, \{\s+tipHeight,\s+txid: record\.txid,\s+\}\)/u,
  );
});

test("the stored pending reason stays the public message", () => {
  const body = functionBody("pendingWorkVerifierStageTransactionInvalidReason");
  assert.equal(body.match(/return decision\.message \?\?/gu)?.length, 1);
  assert.doesNotMatch(body, /return decision\.(code|reasonCode)/u);
});

test("every refused broadcast decision is logged, not one code only", () => {
  const logged = source.indexOf('"WORK_AMO_V8_BROADCAST_REJECTED"');
  assert.ok(logged > 0);
  assert.equal(source.match(/"WORK_AMO_V8_BROADCAST_REJECTED"/gu)?.length, 1);
  const before = source.slice(logged - 400, logged);
  assert.match(before, /if \(!decision\.allowed\) \{\s+console\.warn\(\s+$/u);
  assert.doesNotMatch(before, /decision\.code === "WORK_AMO_V8_TRANSACTION_INVALID"/u);
});

test("the log record carries code, reason, hint and shape checks only", () => {
  const body = functionBody("workAmoV8RejectionLogRecord");
  for (const field of ["code:", "reasonCode:", "hint:", "shapeChecks:", "listingId:", "tokenId:"]) {
    assert.ok(body.includes(field), field);
  }
  assert.doesNotMatch(body, /saleAuthorization|signature|hex|address/iu);
});

test("every write-gate pause is logged with its readiness reason", () => {
  const body = functionBody("assertWorkMarketplaceBroadcastAllowed");
  assert.equal(body.match(/"WORK_AMO_V8_BROADCAST_PAUSED"/gu)?.length, 3);
  for (const code of [
    "WORK_AMO_V8_ACTIVATION_UNKNOWN",
    "WORK_AMO_V8_WRITES_PAUSED",
  ]) {
    const thrown = [...body.matchAll(new RegExp(`code: "${code}"`, "gu"))];
    assert.ok(thrown.length > 0, code);
    for (const match of thrown) {
      const before = body.slice(match.index - 1400, match.index);
      const logged = before.lastIndexOf('"WORK_AMO_V8_BROADCAST_PAUSED"');
      const created = before.lastIndexOf("const error = new Error(");
      assert.ok(logged > 0 && created > logged, code);
      assert.ok(before.slice(logged, created).includes(`"${code}",`), code);
    }
  }
});

test("the pause record carries readiness flags and no transaction data", () => {
  const body = functionBody("workAmoV8PausedLogRecord");
  for (const field of [
    "reasonCode:",
    "activationReached:",
    "activationTipVerified:",
    "evidenceComplete:",
    "listingWritesEnabled:",
    "protocolReady:",
    "protocolWritesEnabled:",
    "writeAdmission:",
  ]) {
    assert.ok(body.includes(field), field);
  }
  assert.doesNotMatch(body, /saleAuthorization|signature|hex|address/iu);
});

test("a pause names what was missing: declaration or readiness audit", () => {
  const record = functionBody("workAmoV8PausedLogRecord");
  assert.match(record, /readiness:\s*\(metadata && typeof metadata === "object"\s*\? workAmoV8ReadinessDiagnostics\.get\(metadata\)/u);
  const metadata = functionBody("workAmoV8Metadata");
  const stored = metadata.slice(metadata.indexOf("workAmoV8ReadinessDiagnostics.set(payload"));
  for (const field of [
    "declarationEvidence:",
    "readinessAudit:",
    "readinessAuditEvidenceComplete:",
    "attempts:",
    "readError:",
    "readerCode:",
    "readerStage:",
    "repeatedAfter:",
    "sweep:",
  ]) {
    assert.ok(stored.includes(field), field);
  }
  // The diagnostic rides beside the payload; the public payload gains no field.
  assert.ok(stored.includes("return payload;"));
  assert.doesNotMatch(metadata, /payload\.readiness\b|readinessDiagnostic,\n\s*\};\n\s*return payload/u);
});

test("a failed readiness read is recorded, never silently dropped", () => {
  const sweep = functionBody("workAmoV8ExactReadinessSweep");
  assert.doesNotMatch(sweep, /\.catch\(\(\) => null\)/u);
  for (const state of [
    "live-probe-unavailable",
    "tip-or-worker-changed-during-read",
    "readiness-read-failed",
    "complete",
  ]) {
    assert.ok(sweep.includes(`"${state}"`), state);
  }
  assert.match(sweep, /diagnostic\.readError = errorSummary\(error\)\.slice\(0, 240\)/u);
  // The reader's own refusal code is observed, and only as a fixed label.
  assert.match(sweep, /onUnavailable: \(refusal\) => \{/u);
  assert.match(sweep, /readerCode = workAmoV8ReaderRefusalLabel\(refusal\?\.code\)/u);
  assert.match(sweep, /diagnostic\.readerStage = workAmoV8ReaderRefusalLabel\(refusal\?\.stage\)/u);
  // The sweep repeats at most once, only as the named rule allows, and each
  // pass takes its own probes before and after its own read.
  const rule = functionBody("workAmoV8SweepMayRepeat");
  assert.match(rule, /force === true && attempt === 1 && \(/u);
  assert.deepEqual(rule.match(/"[a-z-]+"/gu), ['"initial-epoch-changed"', '"audited-epoch-mismatch"']);
  assert.equal(sweep.match(/workAmoV8SweepMayRepeat\(force, attempt, readerCode\)/gu)?.length, 1);
  assert.equal(sweep.match(/\bcontinue;/gu)?.length, 1);
  const loop = sweep.slice(sweep.indexOf("for (let attempt = 1; ; attempt += 1) {"));
  assert.equal(loop.match(/await workAmoV8ExactLiveProbe\(network\)/gu)?.length, 2);
  assert.ok(loop.indexOf("const before = await") < loop.indexOf("proofIndexWorkPrecisionV2MigrationReadiness("));
  assert.ok(loop.indexOf("proofIndexWorkPrecisionV2MigrationReadiness(") < loop.indexOf("const after = await"));
  const metadata = functionBody("workAmoV8Metadata");
  assert.match(metadata, /\{ force, diagnostic: readinessDiagnostic \}/u);
  assert.ok(metadata.includes('"sweep-failed"'));
});
