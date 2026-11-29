import { encodeCompatibleQualification } from "./qualification-segments.mjs";

// These budgets are AMO-only; other replay families retain their bounds.
// Native frames are streamed and never assembled as a multi-gigabyte buffer.
// The receipt carries replacement witnesses and projections, not raw frames.
export const MAX_AMO_REPLAY_BLOCKS = 1024;
export const MAX_AMO_NATIVE_BYTES = 48 * 1024 ** 3;
export const MAX_AMO_RAW_BYTES = 4 * 1024 ** 3;
export const MAX_AMO_QUALIFICATION_BYTES = 128 * 1024 ** 2;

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
