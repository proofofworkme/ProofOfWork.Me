// This span is AMO-specific. The generic WORK batch limits, each block's
// bytes, the total input budget, and the original anchor remain unchanged.
export const MAX_AMO_REPLAY_BLOCKS = 768;

export function validAmoReplaySpan(count) {
  return Number.isSafeInteger(count) && count >= 1 && count <= MAX_AMO_REPLAY_BLOCKS;
}

const operational = new Set([
  'OP_RETURN_INFRASTRUCTURE.md',
  'release-impact.json',
  'deploy/amo-expanded-liquidity-replay/limits.mjs',
  'deploy/amo-expanded-liquidity-replay/preflight.mjs',
  'deploy/amo-expanded-liquidity-replay/publish-cli.mjs',
  'deploy/amo-expanded-liquidity-replay/publish.mjs',
  'deploy/amo-expanded-liquidity-replay/qualify.mjs',
  'scripts/check-amo-expanded-liquidity-replay.test.mjs',
]);

export function isAmoVerifierOnlySuccessor(paths) {
  return Array.isArray(paths) && paths.length>0 && paths.length<=operational.size &&
    new Set(paths).size===paths.length && paths.every(path=>operational.has(path)) &&
    paths.includes('deploy/amo-expanded-liquidity-replay/limits.mjs') &&
    paths.includes('deploy/amo-expanded-liquidity-replay/preflight.mjs');
}
