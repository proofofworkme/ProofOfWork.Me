import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtempSync, rmSync} from 'node:fs';
import {cleanupCombinedStandby as clean} from './marketplace-standby-combined-poststop.mjs';
import {createStandbyStopJournal} from './marketplace-standby-stop.mjs';

const run='abcdefabcdef_0123456789abcdef';
const plan={run,slot:'amo_'+run,planSha256:'1'.repeat(64),bootId:'2'.repeat(32),timeline:1,
  systemId:'7652445986754609384',incumbentInventorySha256:'3'.repeat(64)};
const creation={...plan,unit:'proofofwork-amo-standby-'+run.replace('_','-')+'-backup.service',
  invocation:'4'.repeat(32),receiptSha256:'5'.repeat(64),priorAbsent:true,createdPhysicalInactive:true};

function fixture(t){
  const root=mkdtempSync('/tmp/amo-poststop-test-');
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const journal=createStandbyStopJournal(root);
  const state={...creation,creationReceiptSha256:creation.receiptSha256,
    lockHeld:true,exclusiveSlotLifecycle:true,cgroupObserved:true,serviceWorkersGone:true,
    senderSessionsGone:true,unknownSenders:false,
    slotState:{name:plan.slot,type:'physical',temporary:false,active:false,senderPid:null}};
  let drops=0;
  const ops={inspect:()=>structuredClone(state),dropExactInactive(binding){
    assert.equal(binding.slot,plan.slot);
    assert.equal(journal.read(run,'drop-intent').invocation,creation.invocation);
    drops++;state.slotState=null;return true;
  }};
  return {state,ops,journal,drops:()=>drops};
}
test('records drop intent first, then independently observes absence',async t=>{
  const f=fixture(t);
  assert.deepEqual(await clean(plan,creation,f.ops,f.journal),{status:'completed',slotAbsent:true,usedDrop:true});
  assert.equal((await clean(plan,creation,f.ops,f.journal)).usedDrop,false);
  assert.equal(f.drops(),1);
});
for(const [key,value,reason] of [
  ['invocation','6'.repeat(32),/authority/],['bootId','6'.repeat(32),/authority/],
  ['incumbentInventorySha256','6'.repeat(64),/incumbent/],['serviceWorkersGone',false,/incomplete/],
  ['senderSessionsGone',false,/incomplete/],['cgroupObserved',false,/incomplete/],
  ['unknownSenders',true,/incomplete/],
  ['slotState',{name:plan.slot,type:'physical',temporary:false,active:true,senderPid:1234},/not inactive/],
]){
  test('fails closed on changed '+key,async t=>{
    const f=fixture(t);f.state[key]=value;
    await assert.rejects(clean(plan,creation,f.ops,f.journal),reason);
    assert.equal(f.drops(),0);assert.equal(f.journal.read(run,'drop-intent'),null);
  });
}
test('lost acknowledgement never sends a second DROP, even after reopening journal',async t=>{
  const f=fixture(t),drop=f.ops.dropExactInactive;
  f.ops.dropExactInactive=b=>{drop(b);throw new Error('lost acknowledgement');};
  await assert.rejects(clean(plan,creation,f.ops,f.journal),/lost acknowledgement/);
  assert.deepEqual(await clean(plan,creation,f.ops,f.journal),{status:'completed',slotAbsent:true,usedDrop:false});
  assert.equal(f.drops(),1);
});
test('uncertain drop with remaining slot is reconciliation only',async t=>{
  const f=fixture(t);f.ops.dropExactInactive=()=>false;
  await assert.rejects(clean(plan,creation,f.ops,f.journal),/not acknowledged/);
  assert.deepEqual(await clean(plan,creation,f.ops,f.journal),{status:'reconcile-only',slotAbsent:false,usedDrop:false});
});
