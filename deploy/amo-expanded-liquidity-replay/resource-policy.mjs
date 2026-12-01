import { readFileSync } from "node:fs";

const keys = ["model", "anchorHeight", "maxReplayBlocks", "maxContinuationBlocks", "maxNativeBytes",
  "maxRawBytes", "maxAllocatedStageBytes", "maxNativeFrameBytes", "maxQualificationBytes",
  "maxQualificationLogicalBytes", "maxQualificationPieceBytes"];
const GiB = 1024 ** 3, MiB = 1024 ** 2;
function requirePolicy(valid) { if (!valid) throw new Error("AMO replay resource policy is invalid"); }

// This is committed source, included in each independently pinned verifier inventory.
// It is not an environment override or an operator-provided capacity allowance.
export function parseAmoReplayPolicy(bytes) {
  requirePolicy(typeof bytes === "string" && Buffer.byteLength(bytes) <= 4096);
  const value = JSON.parse(bytes);
  requirePolicy(value && !Array.isArray(value) && Object.keys(value).join(",") === keys.join(",") &&
    JSON.stringify(value, null, 2) + "\n" === bytes && value.model === "work-amo-replay-resource-policy-v1" &&
    keys.slice(1).every(key => Number.isSafeInteger(value[key]) && value[key] > 0));
  requirePolicy(value.anchorHeight === 977229 && value.maxReplayBlocks % value.maxContinuationBlocks === 0 &&
    value.maxContinuationBlocks <= 16 && Number.isSafeInteger(value.anchorHeight + value.maxReplayBlocks) &&
    value.maxNativeBytes > value.maxAllocatedStageBytes && value.maxAllocatedStageBytes === 48 * GiB &&
    value.maxRawBytes === 4 * GiB && value.maxNativeFrameBytes === 128 * MiB &&
    value.maxQualificationBytes === 128 * MiB && value.maxQualificationLogicalBytes === 192 * MiB &&
    value.maxQualificationPieceBytes === 16 * MiB && value.maxNativeBytes % GiB === 0 &&
    Number.isSafeInteger(value.maxNativeBytes + value.maxNativeFrameBytes));
  return Object.freeze(value);
}

export const AMO_REPLAY_POLICY = parseAmoReplayPolicy(readFileSync(new URL("./limits.json", import.meta.url), "utf8"));
export const MAX_AMO_REPLAY_BLOCKS = AMO_REPLAY_POLICY.maxReplayBlocks;
export const MAX_AMO_CONTINUATION_BLOCKS = AMO_REPLAY_POLICY.maxContinuationBlocks;
export const MAX_AMO_NATIVE_BYTES = AMO_REPLAY_POLICY.maxNativeBytes;
export const MAX_AMO_RAW_BYTES = AMO_REPLAY_POLICY.maxRawBytes;
export const MAX_AMO_ALLOCATED_STAGE_BYTES = AMO_REPLAY_POLICY.maxAllocatedStageBytes;
export const MAX_AMO_QUALIFICATION_BYTES = AMO_REPLAY_POLICY.maxQualificationBytes;
// Logical suffix bytes exclude its separately authenticated opening frame. The
// decoded-fetch allowance charges that frame and every repeated fetch. Physical
// archive revalidation is additional work, bounded by the qualifier wall/snapshot limits.
export const MAX_AMO_NATIVE_READ_BYTES = MAX_AMO_NATIVE_BYTES + AMO_REPLAY_POLICY.maxNativeFrameBytes;
export function amoLogicalBytesFit(oldBytes, newBytes, rawBytes) {
  return [oldBytes, newBytes, rawBytes].every(value => Number.isSafeInteger(value) && value >= 0) &&
    oldBytes < MAX_AMO_NATIVE_BYTES && newBytes <= MAX_AMO_NATIVE_BYTES && rawBytes <= MAX_AMO_RAW_BYTES;
}
