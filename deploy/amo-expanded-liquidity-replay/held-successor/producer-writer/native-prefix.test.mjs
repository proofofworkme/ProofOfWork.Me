import assert from 'node:assert/strict';
import {test} from 'node:test';
import {validateDescriptor,checkReadback} from './native-prefix.mjs';
const h=n=>String(n).repeat(64),i=n=>String(n).repeat(32);
function fixture(){
 const sourceBinding={sourceManifestSha256:h(1)};
 const owner={attempt:'amo-250k-cache',supervisorInvocationId:i(2),supervisorPid:'12',supervisorStartTicks:'34',supervisorSha256:h(3),bootId:i(4)};
 const scope={...owner,releaseId:'aaaaaaaaaaaa-20261201T000000Z',holdSha256:h(5),tip:{height:978285,hash:h(6)}};
 const d={format:'pow-amo-held-native-preparation-prefix-v1',sourceBinding,releaseId:scope.releaseId,owner,holdSha256:scope.holdSha256,tip:scope.tip,
  bindingSha256:h(7),replay:{invocationId:i(8),planSha256:h(9),resultSha256:h(0),qualificationSha256:h(1)},publicationAuthority:false};
 const p={format:'work-amo-private-native-preparation-v2',qualified:false,publicationAuthority:false,calibrationOnly:true,
  sourceBinding,selected:{height:978269,hash:h(2)},nativeRows:[{}]};
 const r={format:'pow-amo-current-native-preparation-result-v1',qualified:false,publicationAuthority:false,calibrationOnly:true,
  sourceBinding,tip:p.selected,frames:1,bindingSha256:d.bindingSha256,...d.replay};
 const out={format:'pow-amo-current-native-replay-full-v1',preparation:p,result:r,resultSha256:d.replay.resultSha256,publicationAuthority:false,
  replayTerminal:{bootId:owner.bootId,invocationId:d.replay.invocationId,firstMonotonicUs:1,terminalMonotonicUs:2,applicationSha256:h(3),managerSha256:h(4)}};
 return{scope,sourceBinding,d,out};
}
test('held private prefix selector binds the actual owner, source and independent replay pins',()=>{
 const f=fixture();assert.equal(validateDescriptor(f.d,f.scope,f.sourceBinding),f.d);
 for(const change of [d=>d.publicationAuthority=true,d=>d.owner.supervisorStartTicks='35',d=>d.sourceBinding.sourceManifestSha256=h(2),d=>d.replay.invocationId=d.owner.supervisorInvocationId,d=>d.tip.height++]){
  const d=structuredClone(f.d);change(d);assert.throws(()=>validateDescriptor(d,f.scope,f.sourceBinding));
 }
});
test('held private cache rejects public/held relabels, stale scope and changed actual terminal',()=>{
 const f=fixture();assert.equal(checkReadback(f.out,f.d,f.sourceBinding),f.out.preparation);
 for(const change of [o=>o.preparation.format='work-amo-held-rollback-evidence-v1',o=>o.preparation.qualified=true,o=>o.preparation.selected.height--,
  o=>o.result.qualificationSha256=h(2),o=>o.replayTerminal.invocationId=i(9),o=>o.replayTerminal.terminalMonotonicUs=1]){
  const o=structuredClone(f.out);change(o);assert.throws(()=>checkReadback(o,f.d,f.sourceBinding));
 }
});
