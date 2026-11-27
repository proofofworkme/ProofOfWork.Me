// Connect a live watchdog sample to the production policy. The independently
// managed watchdog main must call this from its own unit after root admission.
// This file does not arm or install a watchdog or grant boot reconciliation.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createStandbyStopJournal } from './marketplace-standby-stop.mjs';
import { observeCombinedUnit } from './marketplace-standby-managed-host.mjs';
import { withCombinedNodeLock } from './marketplace-standby-managed-lock.mjs';
import { observeReviewedPrimary } from './marketplace-standby-primary-observation.mjs';
import { watchCombinedStandby } from './marketplace-standby-combined-watchdog.mjs';

const monotonicMs=()=>Number(process.hrtime.bigint()/1_000_000n);
const need=(value,message)=>{if(!value)throw new Error(message);};
const runSystemctl=(argv)=>execFileSync('/usr/bin/systemctl',argv,{
  cwd:'/',env:{PATH:'/usr/bin:/bin',LC_ALL:'C'},timeout:1500,maxBuffer:8192,encoding:'utf8',
});

export async function runProtectedWatchdogStep(plan,lease) {
  need(process.getuid()===0 && plan?.model==='amo-node-combined-managed-plan-v1' &&
    lease?.watchdogInvocation===process.env.INVOCATION_ID &&
    lease?.watchdogUnit===plan.watchdogUnit && lease?.backupUnit===plan.unit,
    'Protected watchdog execution required');
  const journal=createStandbyStopJournal(plan.journalDirectory);
  return withCombinedNodeLock(plan, async () => {
    const creation=journal.read(plan.run,'slot-created');
    need(creation?.event==='slot-created' && creation.planSha256===plan.planSha256 &&
      creation.bootId===plan.bootId && creation.slot===plan.slot &&
      creation.unit===lease.backupUnit && creation.invocation===lease.backupInvocation &&
      creation.watchdogInvocation===lease.watchdogInvocation,
      'No exact managed slot creation journal for watchdog');
    const inspectUnit=() => {
      const watchdog=observeCombinedUnit(plan.run,'watchdog',lease.watchdogInvocation);
      const self=readFileSync('/proc/self/cgroup','utf8').split('\n');
      need(watchdog.active==='active' && watchdog.substate==='running' &&
        self.includes('0::'+watchdog.cgroup) && watchdog.observedMemberPids.includes(process.pid),
        'Watchdog process is not in the exact active unit');
      const backup=observeCombinedUnit(plan.run,'backup',lease.backupInvocation);
      return {run:plan.run,planSha256:plan.planSha256,bootId:plan.bootId,
        backupUnit:backup.unit,backupInvocation:backup.invocation,
        watchdogUnit:watchdog.unit,watchdogInvocation:watchdog.invocation,
        lockHeld:true,cgroupObserved:true,
        terminal:['deactivating','inactive','failed'].includes(backup.active), stopRequested:false};
    };
    return watchCombinedStandby(plan,lease,{
      inspectUnit,
      sample(bound) {
        const row=observeReviewedPrimary(plan,bound);
        return {planSha256:plan.planSha256,bootId:plan.bootId,backupInvocation:lease.backupInvocation,
          atMs:monotonicMs(),slotName:row.slotState?.name,walStatus:row.slotState?.walStatus,
          safeWalBytes:row.slotState?.safeWalBytes,retainedWalBytes:row.slotState?.retainedWalBytes,
          walFreeBytes:row.walFreeBytes,stageFreeBytes:row.stageFreeBytes,
          walFreeInodes:row.walFreeInodes,stageFreeInodes:row.stageFreeInodes};
      },
      queueExactStop(binding) {
        // This run name must never be reused, and its root-only launcher must
        // use this same lock. systemctl StopUnit has no compare-and-swap.
        const latest=inspectUnit();
        if (latest.terminal) return false;
        need(latest.backupInvocation===binding.backupInvocation &&
          latest.backupUnit===binding.backupUnit, 'Managed backup invocation changed before stop');
        runSystemctl(['--no-block','stop','--',latest.backupUnit]);
        return true;
      },
    },journal,monotonicMs);
  });
}
