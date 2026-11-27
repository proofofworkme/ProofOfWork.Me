import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { reconcileManagedStandbyBoot } from './marketplace-standby-managed-reboot.mjs';

const pin=o=>createHash('sha256').update(JSON.stringify(o)).digest('hex');
function fixture() {
  const run='aaaaaaaaaaaa_0123456789abcdef';
  const plan={run,slot:'amo_'+run,planSha256:'a'.repeat(64),bootId:'b'.repeat(32),systemId:'7',
    timeline:1,incumbentInventorySha256:'c'.repeat(64)};
  const binding={...plan,unit:'proofofwork-amo-standby-'+run.replace('_','-')+'-backup.service',invocation:'d'.repeat(32)};
  const intent={...binding,priorAbsent:true,watchdogInvocation:'e'.repeat(32)};
  const created={...intent,createdPhysicalInactive:true,intentSha256:pin(intent)};
  const records={'create-intent':{...intent,event:'create-intent'},
    'slot-created':{...created,receiptSha256:pin(created),event:'slot-created'}};
  const observed={...plan,oldBootId:plan.bootId,currentBootId:'f'.repeat(32),lockHeld:true,
    exclusiveSlotLifecycle:true,reconcilerCustodyVerified:true,noCurrentUnits:true,
    senderSessionsGone:true,unknownSenders:false,slotState:{name:plan.slot,type:'physical',
      temporary:false,active:false,senderPid:null}};
  let locked=false;
  const calls=[];
  const journal={read:(r,event)=>records[event]??null,record(r,event,val){
    assert.equal(locked,true); records[event]={...val,event};
  }};
  const io={async withLock(fn){assert.equal(locked,false);locked=true;try{return await fn();}finally{locked=false;}},
    inspectNewBoot(){assert.equal(locked,true);return observed;},
    dropExactInactiveAfterBoot(b,boot){
      assert.equal(locked,true);assert.equal(records['drop-intent'].slot,plan.slot);
      assert.equal(b.slot,plan.slot);assert.equal(boot,observed.currentBootId);
      observed.slotState=null; calls.push('drop'); return true;
    }};
  return {calls,records,io,observed,run:()=>reconcileManagedStandbyBoot(plan,io,journal)};
}
test('on a verified new boot, exact inactive owned slot drops once',async()=>{
  const f=fixture();
  assert.deepEqual(await f.run(),{status:'completed',slotAbsent:true,usedDrop:true});
  assert.deepEqual(await f.run(),{status:'completed',slotAbsent:true,usedDrop:false});
  assert.deepEqual(f.calls,['drop']);
});
test('reboot cannot authorize cleanup of a slot with uncertain creation',async()=>{
  const f=fixture();delete f.records['slot-created'];
  await assert.rejects(f.run(),/Unacknowledged/);
  f.observed.slotState=null;
  assert.deepEqual(await f.run(),{status:'slot-already-absent',usedDrop:false});
  assert.deepEqual(f.calls,[]);
});
test('same boot, active sender, or a replacement unit cannot clean up',async()=>{
  for(const over of [{currentBootId:'b'.repeat(32)},{senderSessionsGone:false},{noCurrentUnits:false}]){
    const f=fixture(); Object.assign(f.observed,over);
    await assert.rejects(f.run(),/uncertain/);
    assert.deepEqual(f.calls,[]);
  }
});
test('reboot with durable lost drop intent does not repeat destructive SQL',async()=>{
  const f=fixture();f.io.dropExactInactiveAfterBoot=()=>{f.calls.push('drop');throw new Error('ack lost');};
  await assert.rejects(f.run(),/ack lost/);
  assert.deepEqual(await f.run(),{status:'reconcile-only',slotAbsent:false,usedDrop:false});
  assert.deepEqual(f.calls,['drop']);
});
