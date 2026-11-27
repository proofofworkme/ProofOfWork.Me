// These cumulative input budgets are AMO-only. The native frame, receipt,
// record and canonical-chain checks retain their original bounds. A suffix is
// streamed in bounded frames, never assembled as a multi-gigabyte buffer.
export const MAX_AMO_REPLAY_BLOCKS = 768;
export const MAX_AMO_NATIVE_BYTES = 48 * 1024 ** 3;
export const MAX_AMO_RAW_BYTES = 4 * 1024 ** 3;

export function validAmoReplaySpan(count) {
  return Number.isSafeInteger(count) && count >= 1 && count <= MAX_AMO_REPLAY_BLOCKS;
}
