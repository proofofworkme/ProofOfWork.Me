// Shared lifecycle for the systemd hooks. The host adapter owns the lock,
// verifies kernel/service and primary evidence and implements scoped I/O.
// Importing this module never touches production or grants authority.
import { createHash } from 'node:crypto';
import { verifyStandbyCopy } from './marketplace-standby-verified-copy.mjs';
import { cleanupCombinedStandby } from './marketplace-standby-combined-poststop.mjs';

const need = (v,m) => { if (!v) throw new Error(m); };
const hex = (s,n) => typeof s==='string' && s.length===n && /^[a-f0-9]+$/.test(s);
const pin = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const matches = (expected,actual) => Object.entries(expected).every(([k,v])=>actual?.[k]===v);
const events = ['create-intent','slot-created','seed-intent','copy-verified','stop-intent','drop-intent','completed'];

function identity(plan, context) {
  need(typeof plan?.run==='string' && /^[a-f0-9]{12}_[a-f0-9]{16}$/.test(plan.run) &&
    plan.slot==='amo_'+plan.run && hex(plan.planSha256,64) && hex(plan.bootId,32) &&
    /^[1-9][0-9]{0,19}$/.test(plan.systemId ?? '') && Number.isSafeInteger(plan.timeline) &&
    plan.timeline>0 && plan.timeline<=0xffffffff && hex(plan.incumbentInventorySha256,64),
  'Invalid managed standby plan');
  const binding={run:plan.run,slot:plan.slot,planSha256:plan.planSha256,bootId:plan.bootId,
    systemId:plan.systemId,timeline:plan.timeline,incumbentInventorySha256:plan.incumbentInventorySha256,
    unit:'proofofwork-amo-standby-'+plan.run.replace('_','-')+'-backup.service',
    invocation:context?.invocation};
  need(hex(binding.invocation,32) && matches(binding,context) && context.lockHeld===true &&
    context.cgroupObserved===true && context.exclusiveSlotLifecycle===true,
  'Missing exact managed service/lock evidence');
  return binding;
}

export function verifyManagedCreation(binding, journal) {
  const recorded=journal.read(binding.run,'slot-created');
  const intent=journal.read(binding.run,'create-intent');
  const expected={...binding,priorAbsent:true,watchdogInvocation:intent?.watchdogInvocation};
  const value={...expected,createdPhysicalInactive:true,intentSha256:pin(expected)};
  need(hex(expected.watchdogInvocation,32) && intent?.event==='create-intent' && matches(expected,intent) &&
    recorded?.event==='slot-created' && matches(value,recorded) && recorded.receiptSha256===pin(value),
  'Missing protected creation receipt; reconcile without mutation');
  return recorded;
}
const guard = async (io,plan,binding,phase) => {
  const fresh = await io.inspect(phase);
  need(matches(binding,identity(plan,fresh)) && fresh.watchdogReady===true &&
    hex(fresh.watchdogInvocation,32) && fresh.resourceBoundsPass===true &&
    fresh.primaryVerified===true, 'Fresh managed watchdog or primary evidence differs');
  return fresh;
};

export async function prepareManagedStandby(plan, io, journal) {
  return io.withLock(async () => {
    const first=await io.inspect('prestart');
    const bound=identity(plan,first);
    const before=await guard(io,plan,bound,'prestart');
    need(before.slotState===null && before.destinationsAbsent===true &&
      events.every(e=>journal.read(bound.run,e)===null),
    'Slot, destinations or intent are not fresh; reconcile without retry');
    const intent={...bound,priorAbsent:true,watchdogInvocation:before.watchdogInvocation};
    journal.record(bound.run,'create-intent',intent);
    const current=await guard(io,plan,bound,'prestart');
    need(current.slotState===null && current.destinationsAbsent===true &&
      current.watchdogInvocation===before.watchdogInvocation,
    'Prestart admission changed after intent; do not retry');
    need(await io.createExactInactive(bound)===true,'Slot creation uncertain; reconcile without retry');
    const after=await guard(io,plan,bound,'prestart');
    need(matches({name:bound.slot,type:'physical',temporary:false,active:false,senderPid:null},after.slotState) &&
      after.watchdogInvocation===before.watchdogInvocation, 'Created slot or watchdog identity changed');
    const value={...intent,createdPhysicalInactive:true,intentSha256:pin(intent)};
    journal.record(bound.run,'slot-created',{...value,receiptSha256:pin(value)});
    return {status:'prepared',slot:bound.slot,publicationEligible:false};
  });
}

export async function seedManagedStandby(plan, copy, io, journal) {
  let bound, creation, watchdogInvocation;
  // Do not hold the mutation lock through the copy. The independent watchdog
  // must be able to take it while the managed worker is streaming WAL.
  await io.withLock(async () => {
    bound=identity(plan,await io.inspect('seed'));
    creation=verifyManagedCreation(bound,journal);
    const state=await guard(io,plan,bound,'seed');
    watchdogInvocation=state.watchdogInvocation;
    need(watchdogInvocation===creation.watchdogInvocation && copy.systemId===bound.systemId &&
      matches({data:copy.data,wal:copy.wal,tablespace:copy.tablespace,tablespaceOid:copy.tablespaceOid,
        ownerUid:copy.ownerUid},state.copyDestinations), 'Watchdog or copy target differs from protected preparation');
    need(matches({name:bound.slot,type:'physical',temporary:false,active:false,senderPid:null},state.slotState) &&
      state.destinationsAbsent===true &&
      ['seed-intent','copy-verified','stop-intent','drop-intent','completed']
        .every(e=>journal.read(bound.run,e)===null), 'Seed was not admitted or already attempted');
    journal.record(bound.run,'seed-intent',{...bound,watchdogInvocation,creationReceiptSha256:creation.receiptSha256});
  });
  const assertLease=async () => io.withLock(async () => {
    const state=await guard(io,plan,bound,'seed');
    need(state.watchdogInvocation===watchdogInvocation && journal.read(bound.run,'stop-intent')===null,
      'Standby watchdog changed or requested stop');
  });
  const verified=await verifyStandbyCopy(copy,{
    assertLease,backup:()=>io.backupExact(bound,copy),verify:path=>io.verifyCopy(path),
    identifyCopy:path=>io.identifyCopy(path),
  });
  await io.withLock(async () => {
    const state=await guard(io,plan,bound,'recovery');
    need(state.watchdogInvocation===watchdogInvocation && journal.read(bound.run,'stop-intent')===null,
      'Standby lost its watchdog before recovery');
    journal.record(bound.run,'copy-verified',{...bound,watchdogInvocation,
      creationReceiptSha256:creation.receiptSha256,verifiedCopySha256:pin(verified)});
  });
  // The runtime owns the foreground process inside the same cgroup. If stop
  // races this handoff, systemd terminates the whole group before cleanup.
  return io.runRecoveryForeground(bound,copy,watchdogInvocation);
}

export async function cleanupManagedStandby(plan, io, journal) {
  return io.withLock(async () => {
    const state=await io.inspect('poststop');
    const bound=identity(plan,state);
    if (events.every(e=>journal.read(bound.run,e)===null)) {
      need(state.slotState===null && state.serviceWorkersGone===true && state.senderSessionsGone===true &&
        state.unknownSenders===false,'Unjournaled run cannot authorize cleanup');
      return {status:'never-created',usedDrop:false};
    }
    const creation=verifyManagedCreation(bound,journal);
    return cleanupCombinedStandby(plan,creation,{
      inspect:()=>io.inspectCleanup(bound,creation),
      dropExactInactive:binding=>io.dropExactInactive(binding),
    },journal);
  });
}
