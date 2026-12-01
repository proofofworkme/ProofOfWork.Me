/** Current all-frame physical stage reader; historical seals never change producer identity. */
import fs from "node:fs";
import {isDeepStrictEqual as equal} from "node:util";
import {PROFILE} from "./profile.mjs";
import {protectedBytes} from "./authority.mjs";
import {AMO_REPLAY_POLICY as policy} from "../../limits.mjs";
const need=(v,m)=>{if(!v)throw Error("Production custody: "+m);},pin=v=>typeof v==="string"&&/^[a-f0-9]{64}$/u.test(v);
export function openProductionCustody(q,source,permit){
 const root=PROFILE.preparedRoot,st=fs.lstatSync(root,{bigint:true});
 need(fs.realpathSync(root)===root&&st.isDirectory()&&st.uid===0n&&st.gid===0n&&(st.mode&0o7777n)===0o700n&&st.dev===64514n,"actual approved data stage root differs");
 const scope=PROFILE.nativeRoot+"/production-owner-"+permit.owner.supervisorInvocationId;
 const capacity=JSON.parse(protectedBytes(scope+"/production-capacity.json",permit.capacitySha256,65536,{privateFile:true}));
 need(capacity.preparedRoot===root,"capacity does not bind the compiled prepared root");
 const raw=protectedBytes(root+"/verified-detached-custody-evidence-"+permit.qualificationSha256+".json",permit.custodyEvidenceSha256,65536,{privateFile:true}),e=JSON.parse(raw);
 const keys=["format","releaseId","sourceBinding","qualificationSha256","holdSha256","tip","ownerAuthoritySha256","supervisorInvocationId","qualifierInvocationId",
  "chunkCensusSha256","physicalGenerationSha256","prefixTerminalEvidenceSha256","tailTerminalEvidenceSha256","frames","nativeWireBytes","allocatedPayloadAndSealBytes","publicationAuthority"];
 need(equal(Object.keys(e).sort(),keys.sort())&&e.format==="pow-amo-production-detached-custody-evidence-v1"&&e.releaseId===PROFILE.releaseId&&
  equal(e.sourceBinding,PROFILE.sourceBinding)&&e.qualificationSha256===permit.qualificationSha256&&e.holdSha256===permit.holdSha256&&equal(e.tip,q.tip)&&
  e.ownerAuthoritySha256===permit.ownerAuthoritySha256&&e.supervisorInvocationId===permit.owner.supervisorInvocationId&&e.qualifierInvocationId===permit.qualifierInvocationId&&
  ["chunkCensusSha256","physicalGenerationSha256","prefixTerminalEvidenceSha256"].every(k=>pin(e[k])&&e[k]===capacity[k])&&
  (e.tailTerminalEvidenceSha256===null||pin(e.tailTerminalEvidenceSha256))&&e.tailTerminalEvidenceSha256===capacity.tailTerminalEvidenceSha256&&
  e.frames===q.blocks.length&&e.nativeWireBytes===q.blocks.reduce((n,b)=>n+b.newNativeBytes,0)&&e.nativeWireBytes<=policy.maxNativeBytes&&
  Number.isSafeInteger(e.allocatedPayloadAndSealBytes)&&e.allocatedPayloadAndSealBytes>0&&e.allocatedPayloadAndSealBytes<=policy.maxAllocatedStageBytes&&e.publicationAuthority===false,
  "actual current physical stage evidence differs");
 const manifest=JSON.parse(protectedBytes(root+"/verified-detached-custody-"+permit.qualificationSha256+".json",permit.custodySha256,2*1024**2,{privateFile:true}));
 need(equal(manifest.source,source)&&manifest.authorizationEvidenceSha256===permit.custodyEvidenceSha256&&manifest.complete===true&&manifest.publicationAuthority===false&&
  equal(manifest.tip,q.tip)&&manifest.frames.length===q.blocks.length&&manifest.frames.every(r=>equal(r.frameSource,source)),"current physical custody mixes another producer");
 return {root,authorizationEvidenceSha256:permit.custodyEvidenceSha256};
}
