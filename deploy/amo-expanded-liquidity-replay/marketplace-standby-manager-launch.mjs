// One-shot dispatcher for an exact protected plan. The host adapter owns
// service queueing, the lock, and independent proof of boot reconciliation.
import { compileNodeCombinedService, compileNodeWatchdogService } from './marketplace-standby-node-service-spec.mjs';

const need=(v,m)=>{if(!v)throw new Error(m);};
const hex=(s,n)=>typeof s==='string'&&s.length===n&&/^[a-f0-9]+$/.test(s);
const matches=(a,b)=>Object.entries(a).every(([k,v])=>b?.[k]===v);
const known=['watchdog-launch-intent','watchdog-ready','worker-launch-intent','create-intent',
  'slot-created','seed-intent','copy-verified','stop-intent','drop-intent','completed'];

export async function dispatchManagedStandby(plan,io,journal,now) {
  const watchdog=compileNodeWatchdogService(plan);
  const opening={run:plan.run,slot:plan.slot,bootId:plan.bootId,planSha256:plan.planSha256,
    watchdogUnit:watchdog.unit};
  let intent;
  await io.withLock(async()=>{
    const state=await io.inspect();
    need(matches(opening,state) && state.lockHeld===true && state.watchdogAbsent===true &&
      state.backupAbsent===true && state.primaryVerified===true && state.slotAbsent===true &&
      state.destinationsAbsent===true && state.resourceBoundsPass===true &&
      hex(state.bootReconcilerSha256,64) && state.reconcileOnBootArmed===true &&
      known.every(event=>journal.read(plan.run,event)===null),
    'Protected manager start is not fresh or boot reconciliation is not armed');
    const atMs=now();
    need(Number.isSafeInteger(atMs) && atMs>0,'Monotonic launch clock unavailable');
    intent={...opening,bootReconcilerSha256:state.bootReconcilerSha256,atMs};
    journal.record(plan.run,'watchdog-launch-intent',intent);
    need(await io.queueWatchdog(watchdog)===true,'Watchdog launch uncertain; do not retry');
  });
  // Wait outside the lock: watchdog readiness must acquire the same lock and
  // prove its actual systemd invocation before emitting READY.
  await io.awaitWatchdogReadiness(watchdog,plan.startSeconds*1000);
  return io.withLock(async()=>{
    const state=await io.inspect();
    const record=journal.read(plan.run,'watchdog-ready');
    need(matches(opening,state) && state.lockHeld===true && state.watchdogActive===true &&
      state.backupAbsent===true && state.primaryVerified===true && state.slotAbsent===true &&
      state.destinationsAbsent===true && state.resourceBoundsPass===true &&
      state.bootReconcilerSha256===intent.bootReconcilerSha256 && state.reconcileOnBootArmed===true &&
      matches(opening,record) && record.event==='watchdog-ready' &&
      hex(record.invocation,32) && record.invocation===state.watchdogInvocation &&
      record.bootReconcilerSha256===intent.bootReconcilerSha256 &&
      Number.isSafeInteger(record.atMs) && record.atMs>=intent.atMs &&
      record.custodyVerified===true && journal.read(plan.run,'worker-launch-intent')===null &&
      known.slice(3).every(event=>journal.read(plan.run,event)===null),
    'Exact live watchdog or worker launch boundary is uncertain; do not retry');
    const lease={model:'amo-node-protected-watchdog-lease-v1',...opening,
      unit:watchdog.unit,invocation:record.invocation,atMs:record.atMs,deadlineMs:record.deadlineMs,
      readiness:{ack:'watchdog-ready',atMs:record.atMs,bootId:plan.bootId,
        planSha256:plan.planSha256,invocation:record.invocation,custodyVerified:true},
      cleanupArmed:true,reconcileOnBootArmed:true};
    const backup=compileNodeCombinedService(plan,lease,now());
    journal.record(plan.run,'worker-launch-intent',{...opening,watchdogInvocation:record.invocation,
      backupUnit:backup.unit,bootReconcilerSha256:intent.bootReconcilerSha256});
    need(await io.queueBackup(backup)===true,'Standby service launch uncertain; do not retry');
    return {status:'standby-service-queued',unit:backup.unit,watchdogUnit:watchdog.unit,
      copyStarted:false,publicationEligible:false};
  });
}

export async function recordManagedWatchdogReadiness(plan,io,journal,now) {
  const spec=compileNodeWatchdogService(plan);
  const opening={run:plan.run,slot:plan.slot,bootId:plan.bootId,planSha256:plan.planSha256,
    watchdogUnit:spec.unit};
  return io.withLock(async()=>{
    const intent=journal.read(plan.run,'watchdog-launch-intent');
    const state=await io.inspectSelf();
    const atMs=now();
    need(matches(opening,intent) && intent.event==='watchdog-launch-intent' &&
      matches(opening,state) && state.lockHeld===true && state.ownInitialCgroupVerified===true &&
      state.reconcileOnBootArmed===true && hex(state.bootReconcilerSha256,64) &&
      state.bootReconcilerSha256===intent.bootReconcilerSha256 &&
      hex(state.watchdogInvocation,32) && Number.isSafeInteger(atMs) &&
      Number.isSafeInteger(intent.atMs) && atMs>=intent.atMs &&
      atMs-intent.atMs<plan.startSeconds*1000 &&
      known.slice(1).every(event=>journal.read(plan.run,event)===null),
    'Managed watchdog cannot attest custody or startup');
    const value={...opening,bootReconcilerSha256:intent.bootReconcilerSha256,
      custodyVerified:true,invocation:state.watchdogInvocation,atMs,
      deadlineMs:atMs+Number(spec.properties.RuntimeMaxSec.slice(0,-1))*1000};
    journal.record(plan.run,'watchdog-ready',value);
    return value;
  });
}
