import { encodeCompatibleQualification } from "./qualification-segments.mjs";

import { MAX_AMO_QUALIFICATION_BYTES, MAX_AMO_REPLAY_BLOCKS } from "./resource-policy.mjs";
export { AMO_REPLAY_POLICY, MAX_AMO_REPLAY_BLOCKS, MAX_AMO_CONTINUATION_BLOCKS, MAX_AMO_NATIVE_BYTES,
  MAX_AMO_NATIVE_READ_BYTES, MAX_AMO_RAW_BYTES, MAX_AMO_ALLOCATED_STAGE_BYTES, MAX_AMO_QUALIFICATION_BYTES,
  amoLogicalBytesFit } from "./resource-policy.mjs";

export function validAmoQualificationSize(bytes) {
  return Number.isSafeInteger(bytes) && bytes >= 1 && bytes <= MAX_AMO_QUALIFICATION_BYTES;
}

// Stock and held qualifications retain their exact compact bytes when they fit.
// The segmented wire format preserves complete rows within the same on-disk limit.
export function encodeAmoQualification(receipt) {
  if (Array.isArray(receipt?.blocks) &&
    ((receipt.format === "work-amo-expanded-liquidity-replay-qualification-v3" && receipt.qualified === true) ||
      (receipt.format === "work-amo-held-rollback-evidence-v1" && receipt.qualified === false && receipt.rollbackOnly === true)))
    return encodeCompatibleQualification(receipt);
  const compact = JSON.stringify(receipt) + "\n";
  if (!validAmoQualificationSize(Buffer.byteLength(compact)))
    throw new Error("AMO expanded replay: qualification receipt too large");
  return Buffer.from(compact);
}

export function validAmoReplaySpan(count) {
  return Number.isSafeInteger(count) && count >= 1 && count <= MAX_AMO_REPLAY_BLOCKS;
}
