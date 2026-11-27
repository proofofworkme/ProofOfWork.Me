// Preparation only: a complete numeric budget is necessary, not launch authority.
const GIB = 1024 ** 3;
const required = [
  'fullClusterBytes', 'stageScratchBytes', 'stageMinFreeBytes', 'stageInodesNeeded',
  'stageMinFreeInodes', 'walMinFreeBytes', 'walMinFreeInodes', 'maxRetainedWalBytes',
  'reviewedBurstBytes', 'reviewedBytesPerSecond', 'watchdogReactionSeconds', 'minSafeWalBytes',
];

export function reviewStandbyBudget(observed, limits) {
  const safe = value => Number.isSafeInteger(value) && value > 0;
  if (!observed || !limits || !required.every(key => safe(limits[key])) ||
      !['walFreeBytes','stageFreeBytes','walFreeInodes','stageFreeInodes','walDevice','stageDevice',
        'slotWalCapBytes'].every(key => safe(observed[key]))) {
    return { readyForPlanReview: false, authorityForMutation: false, reason: 'missing-budget-evidence' };
  }
  const b = key => BigInt(limits[key]);
  const o = key => BigInt(observed[key]);
  const separate = observed.walDevice !== observed.stageDevice;
  const reaction = b('reviewedBurstBytes')+b('reviewedBytesPerSecond')*b('watchdogReactionSeconds');
  const stage = b('fullClusterBytes')+b('stageScratchBytes')+b('stageMinFreeBytes');
  const wal = b('maxRetainedWalBytes')+reaction+b('walMinFreeBytes');
  const stageI = b('stageInodesNeeded')+b('stageMinFreeInodes');
  const ready = observed.slotWalCapBytes === 16*GIB &&
    b('minSafeWalBytes') >= reaction &&
    b('maxRetainedWalBytes')+b('minSafeWalBytes') < o('slotWalCapBytes') &&
    (separate ? stage<=o('stageFreeBytes') && wal<=o('walFreeBytes') :
      stage+wal<=(o('stageFreeBytes')<o('walFreeBytes')?o('stageFreeBytes'):o('walFreeBytes'))) &&
    (separate ? stageI<=o('stageFreeInodes') && b('walMinFreeInodes')<=o('walFreeInodes') :
      stageI+b('walMinFreeInodes')<=(o('stageFreeInodes')<o('walFreeInodes')?o('stageFreeInodes'):o('walFreeInodes')));
  return { readyForPlanReview: ready, authorityForMutation: false,
    reason: ready ? 'budget-fits-reviewed-inputs' : 'insufficient-reserve-or-wal-margin' };
}
