import assert from 'node:assert/strict';
import { test } from 'node:test';
import { combinedUnitName,observeCombinedUnit } from './marketplace-standby-managed-host.mjs';

const run='aaaaaaaaaaaa_0123456789abcdef';
const id='c'.repeat(32);
const unit=combinedUnitName(run,'backup');
const cg='/system.slice/'+unit;
const fields={Id:unit,LoadState:'loaded',ActiveState:'activating',SubState:'start-pre',
  MainPID:'0',ControlPID:'123',InvocationID:id,ControlGroup:cg,KillMode:'control-group'};
const raw=(overrides={})=>Object.entries({...fields,...overrides}).map(row=>row.join('=')).join('\n')+'\n';

function fake(overrides={}) {
  return {systemd(name,timeout){assert.equal(name,unit);assert.equal(timeout,1500);return raw(overrides);},
    members(group){assert.equal(group,cg);return [123];},pidGroup:()=>'0::'+cg+'\n'};
}
test('anchors prestart control PID to the exact systemd invocation and cgroup',()=>{
  const evidence=observeCombinedUnit(run,'backup',id,fake());
  assert.deepEqual(evidence.observedMemberPids,[123]);
  assert.equal(evidence.mainPid,0);
  assert.equal(evidence.authorityForMutation,false);
});
test('rejects replacement, cgroup escape, duplicate fields and manager changes',()=>{
  assert.throws(()=>observeCombinedUnit(run,'backup',id,fake({InvocationID:'a'.repeat(32)})),/replaced/);
  assert.throws(()=>observeCombinedUnit(run,'backup',id,{...fake(),pidGroup:()=> '0::/init.scope'}),/escaped/);
  assert.throws(()=>observeCombinedUnit(run,'backup',id,{...fake(),systemd:()=>raw()+'Id='+unit+'\n'}),/Ambiguous/);
  let i=0;
  assert.throws(()=>observeCombinedUnit(run,'backup',id,{...fake(),systemd:()=>++i===1?raw():raw({ControlPID:'0'})}),/changed/);
});
