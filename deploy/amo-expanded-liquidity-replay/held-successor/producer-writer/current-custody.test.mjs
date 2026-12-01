import test from 'node:test';
import assert from 'node:assert/strict';
import {validateHeldCurrentCustody} from './current-custody.mjs';
const h=n=>n.toString(16).padStart(64,'0'),inv=n=>n.toString(16).padStart(32,'0');
function fixture(){
 const profile={releaseId:'a'.repeat(12)+'-20261201T000000Z',sourceBinding:{sourceManifestSha256:h(1)}},tip={height:978285,hash:h(2)};
 const request={mode:'rehearse-only',publicationAuthority:false,qualificationSha256:h(3),custodyEvidenceSha256:h(4),holdSha256:h(5),authorizationSha256:h(6),
  supervisorInvocationId:inv(1),qualifierInvocationId:inv(2),attempt:'amo-250k-fixture',tip};
 const source={detachedReadOnly:true,qualificationSha256:h(3),sourceManifestSha256:h(1),databaseIdentitySha256:h(7)};
 const q={format:'work-amo-held-rollback-evidence-v1',qualified:false,rollbackOnly:true,publishAdmission:false,publicationAuthority:false,
  sourceBinding:profile.sourceBinding,holdSha256:h(5),attempt:request.attempt,tip,blocks:[{newNativeBytes:10},{newNativeBytes:20}]};
 const evidence={format:'pow-amo-rehearsal-detached-custody-evidence-v1',releaseId:profile.releaseId,sourceBinding:profile.sourceBinding,
  qualificationSha256:h(3),holdSha256:h(5),tip,ownerAuthoritySha256:h(6),supervisorInvocationId:inv(1),qualifierInvocationId:inv(2),
  chunkCensusSha256:h(8),physicalGenerationSha256:h(9),prefixTerminalEvidenceSha256:h(10),tailTerminalEvidenceSha256:null,frames:2,nativeWireBytes:30,allocatedPayloadAndSealBytes:8192,publicationAuthority:false};
 const manifest={source,authorizationEvidenceSha256:h(4),complete:true,publicationAuthority:false,sealNamespace:'qualification-sha256-v1',tip,frames:[{frameSource:source},{frameSource:source}]};
 return structuredClone({profile,request,source,q,evidence,manifest});
}
test('all-current rollback custody preserves exact source owner generation and qualification-specific seals',()=>{
 assert.equal(validateHeldCurrentCustody(fixture()),true);
 for(const change of [x=>x.evidence.format='pow-amo-production-detached-custody-evidence-v1',x=>x.evidence.ownerAuthoritySha256=h(99),
  x=>x.evidence.qualifierInvocationId=inv(3),x=>x.evidence.frames--,x=>x.evidence.nativeWireBytes++,x=>x.evidence.allocatedPayloadAndSealBytes=48*1024**3+1,
  x=>x.evidence.publicationAuthority=true,x=>x.manifest.sealNamespace=undefined,x=>x.manifest.frames[0].frameSource={...x.source,qualificationSha256:h(98)},
  x=>x.q.format='work-amo-production-qualification-v1',x=>x.q.qualified=true]){
  const x=fixture();change(x);assert.throws(()=>validateHeldCurrentCustody(x));
 }
});
