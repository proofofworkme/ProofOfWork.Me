import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { bindPrimarySnapshot } from './marketplace-standby-primary-observation.mjs';

const run='aaaaaaaaaaaa_0123456789abcdef';
const old={name:'audit31_offhost_recovery_v1',type:'physical',temporary:false,active:false,senderPid:null};
const plan={run,slot:'amo_'+run,systemId:'7652445986754609384',timeline:1,
  incumbentInventorySha256:createHash('sha256').update(JSON.stringify([old.name,old.type,false,false])).digest('hex')};
const row={systemId:plan.systemId,timeline:1,dataDirectory:'/var/lib/postgresql/16/main',
  isPrimary:true,unix:true,readOnly:true,postgres16:true,role:'postgres',sessionRole:'postgres',
  walCapBytes:16*1024**3,recoverySettings:['100','64','0','10','8','off'],slots:[old],senders:[]};
test('binds exactly one known incumbent and returns no mutation authority',()=>{
  const result=bindPrimarySnapshot(plan,row);
  assert.deepEqual(result,{slotState:null,senders:[],primaryVerified:true,authorityForMutation:false});
  const active={...old,name:plan.slot,active:true,senderPid:321};
  const sample=bindPrimarySnapshot(plan,{...row,slots:[old,active],senders:[[321,'100000000'],[432,'100000001']]});
  assert.equal(sample.slotState.senderPid,321);
  assert.equal(sample.authorityForMutation,false);
});
test('rejects the wrong target, extra slots, altered incumbent and malformed sessions',()=>{
  assert.throws(()=>bindPrimarySnapshot(plan,{...row,isPrimary:false}),/Primary SQL/);
  assert.throws(()=>bindPrimarySnapshot(plan,{...row,slots:[old,{...old,name:'other'}]}),/Unexpected/);
  assert.throws(()=>bindPrimarySnapshot(plan,{...row,slots:[{...old,active:true,senderPid:321}]}),/Incumbent/);
  assert.throws(()=>bindPrimarySnapshot(plan,{...row,senders:[[321,'x']]}),/sender/);
});
