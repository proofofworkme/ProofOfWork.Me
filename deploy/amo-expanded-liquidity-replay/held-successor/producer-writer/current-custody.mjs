/** All-current prepared custody for the separate rollback-only writer. */
import fs from 'node:fs';
import {isDeepStrictEqual as equal} from 'node:util';
import {AMO_REPLAY_POLICY as policy} from '../../limits.mjs';
const pin=v=>typeof v==='string'&&/^[a-f0-9]{64}$/u.test(v);
const need=(ok,why)=>{if(!ok)throw Error('Current held custody: '+why);};
export function validateHeldCurrentCustody({q,source,request:r,profile,evidence:e,manifest:m}){
 const fields=['format','releaseId','sourceBinding','qualificationSha256','holdSha256','tip','ownerAuthoritySha256','supervisorInvocationId','qualifierInvocationId',
  'chunkCensusSha256','physicalGenerationSha256','prefixTerminalEvidenceSha256','tailTerminalEvidenceSha256','frames','nativeWireBytes','allocatedPayloadAndSealBytes','publicationAuthority'];
 need(q?.format==='work-amo-held-rollback-evidence-v1'&&q.qualified===false&&q.rollbackOnly===true&&q.publishAdmission===false&&q.publicationAuthority===false&&
  r.mode==='rehearse-only'&&r.publicationAuthority===false&&q.holdSha256===r.holdSha256&&q.attempt===r.attempt&&equal(q.tip,r.tip)&&
  equal(q.sourceBinding,profile.sourceBinding)&&source.detachedReadOnly===true&&source.qualificationSha256===r.qualificationSha256&&
  source.sourceManifestSha256===profile.sourceBinding.sourceManifestSha256,'exact current rollback qualification required');
 need(e&&equal(Object.keys(e).sort(),fields.sort())&&e.format==='pow-amo-rehearsal-detached-custody-evidence-v1'&&e.releaseId===profile.releaseId&&
  equal(e.sourceBinding,profile.sourceBinding)&&e.qualificationSha256===r.qualificationSha256&&e.holdSha256===r.holdSha256&&equal(e.tip,q.tip)&&
  e.ownerAuthoritySha256===r.authorizationSha256&&e.supervisorInvocationId===r.supervisorInvocationId&&e.qualifierInvocationId===r.qualifierInvocationId&&
  ['chunkCensusSha256','physicalGenerationSha256','prefixTerminalEvidenceSha256'].every(k=>pin(e[k]))&&
  (e.tailTerminalEvidenceSha256===null||pin(e.tailTerminalEvidenceSha256))&&e.frames===q.blocks.length&&
  e.nativeWireBytes===q.blocks.reduce((n,b)=>n+b.newNativeBytes,0)&&e.nativeWireBytes<=policy.maxNativeBytes&&
  Number.isSafeInteger(e.allocatedPayloadAndSealBytes)&&e.allocatedPayloadAndSealBytes>0&&e.allocatedPayloadAndSealBytes<=policy.maxAllocatedStageBytes&&e.publicationAuthority===false,
  'new actual all-frame rehearsal stage evidence differs');
 need(m&&equal(m.source,source)&&m.authorizationEvidenceSha256===r.custodyEvidenceSha256&&m.complete===true&&m.publicationAuthority===false&&
  m.sealNamespace==='qualification-sha256-v1'&&equal(m.tip,q.tip)&&m.frames.length===q.blocks.length&&
  m.frames.every(frame=>equal(frame.frameSource,source)),'current rehearsal custody mixes a prior seal or producer');
 return true;
}
export function openHeldCurrentCustody({q,source,request,profile,pinned}){
 const root=profile.preparedRoot,s=fs.lstatSync(root,{bigint:true});
 need(fs.realpathSync(root)===root&&s.isDirectory()&&s.uid===0n&&s.gid===0n&&(s.mode&0o7777n)===0o700n&&s.dev===64514n,
  'compiled current preparation root differs');
 const read=(name,key,max)=>JSON.parse(pinned(root+'/'+name,key,max));
 const evidence=read('verified-detached-custody-evidence-'+request.qualificationSha256+'.json',request.custodyEvidenceSha256,65536);
 const manifest=read('verified-detached-custody-'+request.qualificationSha256+'.json',request.custodySha256,2*1024**2);
 validateHeldCurrentCustody({q,source,request,profile,evidence,manifest});
 return {root,authorizationEvidenceSha256:request.custodyEvidenceSha256};
}
