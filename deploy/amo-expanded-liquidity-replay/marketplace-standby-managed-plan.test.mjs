import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { bindCombinedPlan } from './marketplace-standby-managed-plan.mjs';

const run='aaaaaaaaaaaa_0123456789abcdef';
const path='/etc/proofofwork/amo-standby/'+run+'.json';
const bootId='1'.repeat(32);
const plan={model:'amo-node-combined-managed-plan-v1',run,slot:'amo_'+run,bootId,
  incumbentInventorySha256:'2'.repeat(64),systemId:'7652445986754609384',
  timeline:1,primaryPort:5432,tablespaceOid:'486390',privatePort:15467};
const pin=v=>createHash('sha256').update(v).digest('hex');
const bind=(overrides={},dest=path,boot=bootId)=>{
  const raw=Buffer.from(JSON.stringify({...plan,...overrides}));
  return bindCombinedPlan(raw,dest,pin(raw),boot);
};

test('reviewed plan derives exact production resources without granting mutation',()=>{
  const b=bind();
  assert.equal(b.primarySocket,'/run/postgresql');
  assert.equal(b.data,'/data/proofofwork-amo-standby/'+run+'/cluster');
  assert.equal(b.socketDirectory,'/run/proofofwork-amo-standby-'+run.replace('_','-'));
  assert.equal(b.authorityForMutation,false);
});
test('default port, changed boot and path, conflicting destination and unreviewed bytes refuse',()=>{
  assert.throws(()=>bind({privatePort:5432}),/exact run/);
  assert.throws(()=>bind({},path,'3'.repeat(32)),/exact run/);
  assert.throws(()=>bind({},path+'.replacement'),/exact run/);
  assert.throws(()=>bind({data:'/var/lib/postgresql/16/main'}),/derived/);
  const raw=Buffer.from(JSON.stringify(plan));
  assert.throws(()=>bindCombinedPlan(raw,path,'a'.repeat(64),bootId),/digest/);
});
