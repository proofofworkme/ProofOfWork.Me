import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseAmoReplayPolicy } from "./resource-policy.mjs";
import { AMO_REPLAY_POLICY as policy, MAX_AMO_NATIVE_BYTES, MAX_AMO_NATIVE_READ_BYTES,
  MAX_AMO_ALLOCATED_STAGE_BYTES, amoLogicalBytesFit, validAmoReplaySpan } from "./limits.mjs";
import { nativeSuffixCensusReady, plannedTip, replayEvidence } from "./preflight.mjs";
const bytes = readFileSync(new URL("./limits.json", import.meta.url), "utf8");
const encoded = value => JSON.stringify(value, null, 2) + "\n";

test("committed AMO policy is finite, canonical, and separate from allocated staging", () => {
  assert.ok(Object.isFrozen(policy));
  assert.deepEqual(parseAmoReplayPolicy(bytes), policy);
  assert.equal(policy.anchorHeight + policy.maxReplayBlocks, 979277);
  assert.equal(policy.maxContinuationBlocks, 16);
  assert.equal(MAX_AMO_NATIVE_BYTES, 128 * 1024 ** 3);
  assert.equal(MAX_AMO_ALLOCATED_STAGE_BYTES, 48 * 1024 ** 3);
  assert.equal(MAX_AMO_NATIVE_READ_BYTES, MAX_AMO_NATIVE_BYTES + 128 * 1024 ** 2);
  for (const value of [null, [], {...policy, unexpected: 1}, {...policy, maxReplayBlocks: 2049},
    {...policy, maxNativeBytes: Number.MAX_SAFE_INTEGER}, {...policy, maxAllocatedStageBytes: 49 * 1024 ** 3},
    {...policy, maxContinuationBlocks: 32}, {...policy, maxRawBytes: "4294967296"}])
    assert.throws(() => parseAmoReplayPolicy(encoded(value)));
  assert.throws(() => parseAmoReplayPolicy(bytes.replace('  "anchorHeight":', '  "anchorHeight": 1,\n  "anchorHeight":')));
  assert.throws(() => parseAmoReplayPolicy(JSON.stringify(policy)));
});

test("strict incumbent and inclusive proposed bounds never reset across slices", () => {
  assert.ok(amoLogicalBytesFit(MAX_AMO_NATIVE_BYTES - 1, MAX_AMO_NATIVE_BYTES, policy.maxRawBytes));
  for (const values of [[MAX_AMO_NATIVE_BYTES, 1, 1], [1, MAX_AMO_NATIVE_BYTES + 1, 1],
    [1, 1, policy.maxRawBytes + 1], [-1, 1, 1], [1, "1", 1], [1.5, 1, 1]])
    assert.equal(amoLogicalBytesFit(...values), false);
  const at = {frame_count: 1056, native_bytes: "54060359134", largest_frame_bytes: "81879306"};
  assert.ok(nativeSuffixCensusReady(at, 1056));
  assert.equal(nativeSuffixCensusReady({...at, native_bytes: String(MAX_AMO_NATIVE_BYTES)}, 1056), false);
  assert.equal(nativeSuffixCensusReady({...at, native_bytes: "1056", largest_frame_bytes: "1057"}, 1056), false);
  assert.equal(nativeSuffixCensusReady({...at, native_bytes: "2113", largest_frame_bytes: "2"}, 1056), false);
  assert.ok(validAmoReplaySpan(2048));
  assert.equal(validAmoReplaySpan(2049), false);
  assert.deepEqual(plannedTip(979277, "a".repeat(64)), {height: 979277, hash: "a".repeat(64)});
  assert.throws(() => plannedTip(979278, "a".repeat(64)));
});

test("native decode work includes the anchor and charges repeated reads", async () => {
  let decodes = 0;
  const h = "a".repeat(64);
  const header = {native_bytes: String(policy.maxNativeFrameBytes), native_sha256: h,
    complete: true, block_atomic: true, fee_once: true, invalid_zero: true,
    payload: {__powNativeStorage: {sha256: h}}, protocol_record_count: 0,
    raw_protocol_candidate_count: 0, transaction_count: 0, event_count: 0};
  const client = {async query(sql) {
    if (sql.includes(" AS decoded")) { decodes++; return {rows: [{decoded: {}}]}; }
    return {rows: [header]};
  }};
  const evidence = replayEvidence({client});
  const allowed = MAX_AMO_NATIVE_READ_BYTES / policy.maxNativeFrameBytes;
  for (let i = 0; i < allowed; i++) await evidence.readTransition(977229, h);
  await assert.rejects(evidence.readTransition(977229, h), /native read-work exceeds bound/);
  assert.equal(decodes, allowed);
});
