import assert from 'node:assert/strict';
import { test } from 'node:test';
import { watchCombinedStandby } from './marketplace-standby-combined-watchdog.mjs';

function setup() {
  const run='a'.repeat(12)+'_'+'b'.repeat(16);
  const unit='proofofwork-amo-standby-'+run.replace('_','-');
  const plan={run,slot:'amo_'+run,planSha256:'c'.repeat(64),bootId:'d'.repeat(32),
    minSafeWalBytes:256,maxRetainedWalBytes:4096,minWalFreeBytes:1024,minStageFreeBytes:2048,
    minWalFreeInodes:128,minStageFreeInodes:256,maxSampleAgeMs:1000};
  const lease={watchdogUnit:unit+'-watchdog.service',watchdogInvocation:'e'.repeat(32),
    backupUnit:unit+'-backup.service',backupInvocation:'f'.repeat(32),
    planSha256:plan.planSha256,bootId:plan.bootId,clock:'monotonic',startedMs:1000,deadlineMs:5000};
  const state={run,...lease,lockHeld:true,cgroupObserved:true,terminal:false,stopRequested:false};
  const sample={planSha256:plan.planSha256,bootId:plan.bootId,backupInvocation:lease.backupInvocation,
    slotName:plan.slot,atMs:1800,safeWalBytes:768,retainedWalBytes:2048,walFreeBytes:8192,
    stageFreeBytes:16384,walFreeInodes:512,stageFreeInodes:1024,walStatus:'reserved'};
  let now=1800, receipt=null;
  const calls=[];
  const journal={read:()=>receipt,record:(id,event,data)=>{
    assert.equal(id,run); assert.equal(receipt,null); receipt={...data,event}; calls.push('journal');
  }};
  const io={inspectUnit:async()=>state,sample:async limit=>{calls.push(limit); return sample;},
    queueExactStop:async binding=>{
      assert.equal(binding.backupInvocation,lease.backupInvocation);
      assert.equal(receipt.backupInvocation,binding.backupInvocation); calls.push('stop'); return true;
    }};
  return {state,sample,calls,io,changeTime:n=>{now=n;},
    run:()=>watchCombinedStandby(plan,lease,io,journal,()=>now)};
}

test('healthy sample keeps the verified invocation',async()=>{
  const f=setup();
  assert.deepEqual(await f.run(),{status:'keep'});
  assert.deepEqual(f.calls,[1000]);
});
for (const [key,value,reason] of [
  ['walStatus','lost','wal-pressure'],['safeWalBytes',256,'wal-pressure'],
  ['retainedWalBytes',4096,'wal-pressure'],['walFreeBytes',1024,'storage-pressure'],
  ['stageFreeBytes',2048,'storage-pressure'],['walFreeInodes',128,'storage-pressure'],
  ['stageFreeInodes',256,'storage-pressure'],['slotName','incumbent','telemetry-unavailable'],
  ['atMs',1799,'telemetry-unavailable'],['backupInvocation','0'.repeat(32),'telemetry-unavailable'],
]) test('records intent before stopping for '+key,async()=>{
  const f=setup(); f.sample[key]=value;
  assert.deepEqual(await f.run(),{status:'stop-queued',reason});
  assert.deepEqual(f.calls,[1000,'journal','stop']);
  assert.deepEqual(await f.run(),{status:'reconcile-only'});
});

test('expired lease stops after bounded sampling',async()=>{
  const f=setup(); const prior=f.io.sample; f.changeTime(4990);
  f.io.sample=async limit=>{f.changeTime(5000); return prior(limit);};
  assert.deepEqual(await f.run(),{status:'stop-queued',reason:'deadline'});
  assert.deepEqual(f.calls,[10,'journal','stop']);
});
test('late telemetry is never accepted',async()=>{
  const f=setup(); f.io.sample=async()=>{f.changeTime(2801); f.sample.atMs=2801; return f.sample;};
  assert.deepEqual(await f.run(),{status:'stop-queued',reason:'telemetry-unavailable'});
});
test('replacement invocation is never stopped',async()=>{
  const f=setup(); f.sample.retainedWalBytes=4096; let i=0;
  f.io.inspectUnit=async()=>++i===1?f.state:{...f.state,backupInvocation:'0'.repeat(32)};
  await assert.rejects(f.run(),/Cannot identify exact/);
  assert.deepEqual(f.calls,[1000]);
});
test('lost stop acknowledgement cannot trigger another stop',async()=>{
  const f=setup(); f.state.stopRequested=true;
  f.io.queueExactStop=async()=>{f.calls.push('stop'); throw new Error('lost acknowledgement');};
  await assert.rejects(f.run(),/lost acknowledgement/);
  assert.deepEqual(await f.run(),{status:'reconcile-only'});
  assert.deepEqual(f.calls,['journal','stop']);
});
test('terminal service goes to reconciliation without stop',async()=>{
  const f=setup(); f.state.terminal=true;
  assert.deepEqual(await f.run(),{status:'terminal-reconciliation'});
  assert.deepEqual(f.calls,[]);
});
