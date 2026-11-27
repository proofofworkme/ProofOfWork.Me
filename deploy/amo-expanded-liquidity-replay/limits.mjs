// This span is AMO-specific. The generic WORK batch limits, each block's
// bytes, the total input budget, and the original anchor remain unchanged.
export const MAX_AMO_REPLAY_BLOCKS = 768;

export function validAmoReplaySpan(count) {
  return Number.isSafeInteger(count) && count >= 1 && count <= MAX_AMO_REPLAY_BLOCKS;
}
