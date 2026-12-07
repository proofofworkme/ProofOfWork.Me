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
