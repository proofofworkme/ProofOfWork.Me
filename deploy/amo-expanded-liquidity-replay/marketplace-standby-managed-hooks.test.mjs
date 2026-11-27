import assert from 'node:assert/strict';
import { mkdirSync,mkdtempSync,rmSync,symlinkSync,writeFileSync } from 'node:fs';
import { test } from 'node:test';
import { createStandbyStopJournal } from './marketplace-standby-stop.mjs';
import { prepareManagedStandby,seedManagedStandby,cleanupManagedStandby } from './marketplace-standby-managed-hooks.mjs';

function fixture(t) {
  const path=mkdtempSync('/tmp/amo-managed-hook-');
  t.after(()=>rmSync(path,{recursive:true,force:true}));
  const dir=path+'/journal';
  mkdirSync(dir,{mode:0o700});
  const journal=createStandbyStopJournal(dir);
  const run='a'.repeat(12)+'_'+'b'.repeat(16);
  const plan={run,slot:'amo_'+run,planSha256:'c'.repeat(64),bootId:'d'.repeat(32),
    systemId:'7652445986754609384',timeline:1,incumbentInventorySha256:'e'.repeat(64)};
  const copy={data:path+'/cluster',wal:path+'/wal',tablespace:path+'/ts',ownerUid:process.getuid(),
    tablespaceOid:'486390',systemId:plan.systemId};
  const state={...plan,unit:'proofofwork-amo-standby-'+run.replace('_','-')+'-backup.service',
    invocation:'f'.repeat(32),watchdogInvocation:'1'.repeat(32),
    cgroupObserved:true,exclusiveSlotLifecycle:true,watchdogReady:true,resourceBoundsPass:true,
    primaryVerified:true,destinationsAbsent:true,slotState:null,copyDestinations:copy,
    serviceWorkersGone:false,senderSessionsGone:false,unknownSenders:false};
  const calls=[];
  let lock=false;
  const io={
    async withLock(fn) {
      assert.equal(lock,false);
      lock=true;
      try {return await fn();} finally {lock=false;}
    },
    async inspect() { assert.equal(lock,true); return {...state,lockHeld:true}; },
    async createExactInactive(binding) {
      assert.equal(lock,true); assert.equal(binding.slot,plan.slot);
      assert.equal(journal.read(run,'create-intent').slot,plan.slot);
      calls.push('create');
      state.slotState={name:plan.slot,type:'physical',temporary:false,active:false,senderPid:null};
      return true;
    },
    async backupExact(binding,c) {
      assert.equal(lock,false); assert.equal(binding.slot,plan.slot); assert.equal(c,copy);
      calls.push('backup');
      mkdirSync(copy.data,{mode:0o700});
      mkdirSync(copy.wal,{mode:0o700});
      mkdirSync(copy.tablespace,{mode:0o700});
      mkdirSync(copy.data+'/pg_tblspc',{mode:0o700});
      symlinkSync(copy.tablespace,copy.data+'/pg_tblspc/'+copy.tablespaceOid);
      symlinkSync(copy.wal,copy.data+'/pg_wal');
      writeFileSync(copy.data+'/backup_manifest','fixture',{mode:0o600});
      return true;
    },
    async verifyCopy() {calls.push('verify'); return true;},
    async identifyCopy() {return plan.systemId;},
    async runRecoveryForeground(binding) {
      assert.equal(lock,false);
      assert.equal(journal.read(run,'copy-verified').invocation,binding.invocation);
      calls.push('recovery'); return {status:'recovery-exited'};
    },
    async inspectCleanup(bound,creation) {
      assert.equal(lock,true); assert.equal(bound.invocation,state.invocation);
      return {...state,lockHeld:true,creationReceiptSha256:creation.receiptSha256};
    },
    async dropExactInactive(binding) {
      assert.equal(lock,true); assert.equal(binding.slot,plan.slot);
      assert.equal(journal.read(run,'drop-intent').slot,plan.slot);
      calls.push('drop'); state.slotState=null; return true;
    },
  };
  return {plan,copy,state,io,journal,calls,
    pre:()=>prepareManagedStandby(plan,io,journal),
    seed:()=>seedManagedStandby(plan,copy,io,journal),
    stop:()=>cleanupManagedStandby(plan,io,journal),
    exited:()=>{state.serviceWorkersGone=state.senderSessionsGone=true;},
  };
}

test('single managed lifecycle journals creation, copy, recovery and exact cleanup',async t=>{
  const f=fixture(t);
  await f.pre();
  assert.deepEqual(await f.seed(),{status:'recovery-exited'});
  f.exited();
  assert.equal((await f.stop()).usedDrop,true);
  assert.equal((await f.stop()).usedDrop,false);
  assert.deepEqual(f.calls,['create','backup','verify','recovery','drop']);
});

test('lost creation acknowledgement cannot trigger another create, seed or drop',async t=>{
  const f=fixture(t); const create=f.io.createExactInactive;
  f.io.createExactInactive=async b=>{await create(b); throw new Error('lost create acknowledgement');};
  await assert.rejects(f.pre(),/lost create acknowledgement/);
  await assert.rejects(f.pre(),/reconcile without retry/);
  await assert.rejects(f.seed(),/creation receipt/);
  f.exited();
  await assert.rejects(f.stop(),/creation receipt/);
  assert.deepEqual(f.calls,['create']);
});

test('replacement watchdog cannot start an already prepared seed',async t=>{
  const f=fixture(t); await f.pre();
  f.state.watchdogInvocation='2'.repeat(32);
  await assert.rejects(f.seed(),/protected preparation/);
  assert.deepEqual(f.calls,['create']);
});

test('failed copy verifies no recovery and cleanup waits for exact sender exit',async t=>{
  const f=fixture(t);
  await f.pre();
  f.io.backupExact=async()=>{f.calls.push('backup'); return false;};
  await assert.rejects(f.seed(),/Backup did not report success/);
  await assert.rejects(f.stop(),/sender cleanup/);
  f.exited();
  assert.equal((await f.stop()).usedDrop,true);
  assert.deepEqual(f.calls,['create','backup','drop']);
});

test('never-created path cannot drop even when a same-name slot appears',async t=>{
  const f=fixture(t); f.exited();
  assert.equal((await f.stop()).status,'never-created');
  f.state.slotState={name:f.plan.slot,type:'physical',temporary:false,active:false,senderPid:null};
  await assert.rejects(f.stop(),/Unjournaled/);
  assert.deepEqual(f.calls,[]);
});
