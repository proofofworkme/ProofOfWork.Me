// Stop only the exact combined seed/standby invocation. This policy does not
// own SQL, install host services, or drop replication slots.
const hex = (v, n) => typeof v === 'string' && v.length === n && /^[a-f0-9]+$/.test(v);
const uint = v => Number.isSafeInteger(v) && v >= 0;
const positive = v => uint(v) && v > 0;
const need = (ok, reason) => { if (!ok) throw new Error(reason); };
const floors = {walFreeBytes:'minWalFreeBytes', stageFreeBytes:'minStageFreeBytes',
  walFreeInodes:'minWalFreeInodes', stageFreeInodes:'minStageFreeInodes'};

export async function watchCombinedStandby(plan, lease, io, journal, now) {
  need(typeof plan?.run === 'string' && /^[a-f0-9]{12}_[a-f0-9]{16}$/.test(plan.run) &&
    plan.slot === 'amo_' + plan.run && hex(plan.planSha256,64) && hex(plan.bootId,32) &&
    [...Object.values(floors),'minSafeWalBytes','maxRetainedWalBytes','maxSampleAgeMs'].every(k => positive(plan[k])) &&
    plan.maxSampleAgeMs <= 5000 &&
    BigInt(plan.minSafeWalBytes) + BigInt(plan.maxRetainedWalBytes) < 16n * 1024n ** 3n,
  'Invalid watchdog plan');
  const unit = 'proofofwork-amo-standby-' + plan.run.replace('_','-');
  need(lease?.watchdogUnit === unit+'-watchdog.service' && lease.backupUnit === unit+'-backup.service' &&
    hex(lease.watchdogInvocation,32) && hex(lease.backupInvocation,32) &&
    lease.planSha256 === plan.planSha256 && lease.bootId === plan.bootId &&
    lease.clock === 'monotonic' && positive(lease.startedMs) && positive(lease.deadlineMs) &&
    lease.deadlineMs > lease.startedMs && lease.deadlineMs - lease.startedMs <= 14_600_000,
  'Invalid watchdog lease');
  const binding = {run:plan.run, planSha256:plan.planSha256, bootId:plan.bootId,
    backupUnit:lease.backupUnit, backupInvocation:lease.backupInvocation,
    watchdogUnit:lease.watchdogUnit, watchdogInvocation:lease.watchdogInvocation};
  const matches = state => Object.entries(binding).every(([key,value]) => state?.[key] === value);
  const inspect = async () => {
    const state = await io.inspectUnit();
    need(matches(state) && state.lockHeld === true && state.cgroupObserved === true &&
      typeof state.terminal === 'boolean' && typeof state.stopRequested === 'boolean',
    'Cannot identify exact combined service invocation');
    return state;
  };

  const first = await inspect();
  const pending = journal.read(plan.run,'stop-intent');
  if (pending !== null) {
    need(pending?.event === 'stop-intent' && matches(pending), 'Stop intent belongs to another invocation');
    return {status:'reconcile-only'};
  }
  if (first.terminal) return {status:'terminal-reconciliation'};

  const start = now();
  need(positive(start) && start >= lease.startedMs, 'Monotonic clock unavailable');
  let reason = start >= lease.deadlineMs ? 'deadline' : first.stopRequested ? 'operator-stop' : null;
  if (reason === null) {
    let t;
    const bound = Math.min(plan.maxSampleAgeMs,lease.deadlineMs-start);
    try { t = await io.sample(bound); } catch { /* fail closed on telemetry loss */ }
    const sampled = now();
    need(positive(sampled) && sampled >= start, 'Monotonic clock moved backwards');
    if (sampled >= lease.deadlineMs) reason = 'deadline';
    else if (t?.planSha256 !== binding.planSha256 || t.bootId !== binding.bootId ||
      t.backupInvocation !== binding.backupInvocation || t.slotName !== plan.slot ||
      !positive(t.atMs) || t.atMs < start || t.atMs > sampled || sampled - start > bound ||
      !['safeWalBytes','retainedWalBytes','walFreeBytes','stageFreeBytes','walFreeInodes','stageFreeInodes']
        .every(k => uint(t[k]))) reason = 'telemetry-unavailable';
    else if (!['reserved','extended'].includes(t.walStatus) || t.safeWalBytes <= plan.minSafeWalBytes ||
      t.retainedWalBytes >= plan.maxRetainedWalBytes) reason = 'wal-pressure';
    else if (Object.entries(floors).some(([k,floor]) => t[k] <= plan[floor])) reason = 'storage-pressure';
  }
  if (reason === null) return {status:'keep'};
  if ((await inspect()).terminal) return {status:'terminal-reconciliation'};
  journal.record(plan.run,'stop-intent',{...binding,reason});
  // Queue under the exact invocation lock, but do not wait for ExecStopPost
  // while holding the lock its separate cleanup adapter must acquire.
  need(await io.queueExactStop(binding) === true, 'Stop acknowledgement uncertain; reconcile without retry');
  return {status:'stop-queued',reason};
}
