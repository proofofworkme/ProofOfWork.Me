/** Protected private preparation cache for the lexical held replay path only. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {isDeepStrictEqual as equal} from 'node:util';
import {AMO_REPLAY_POLICY as policy} from '../../limits.mjs';
import {readNativePreparation,encodeNativePreparation} from '../../native-preparation.mjs';
import {verifyGeneration,verifyGenerationHot} from '../../physical-generation.mjs';
import {NODE,NODE_SHA,sha,canonical,protectedBytes,validateBinding} from '../native-provider/replay.mjs';
const fields=['format','sourceBinding','releaseId','owner','holdSha256','tip','bindingSha256','replay','publicationAuthority'];
const ownerFields=['attempt','supervisorInvocationId','supervisorPid','supervisorStartTicks','supervisorSha256','bootId'];
const pin=(s,n=64)=>typeof s==='string'&&new RegExp('^[a-f0-9]{'+n+'}$','u').test(s);
export function validateDescriptor(d,scope,sourceBinding){
 assert(d&&equal(Object.keys(d).sort(),[...fields].sort())&&d.format==='pow-amo-held-native-preparation-prefix-v1'&&d.publicationAuthority===false&&
  equal(d.sourceBinding,sourceBinding)&&d.releaseId===scope.releaseId&&d.holdSha256===scope.holdSha256&&equal(d.tip,scope.tip)&&
  equal(Object.keys(d.owner).sort(),[...ownerFields].sort())&&ownerFields.every(k=>d.owner[k]===scope[k])&&
  pin(d.bindingSha256)&&equal(Object.keys(d.replay).sort(),['invocationId','planSha256','qualificationSha256','resultSha256'])&&
  pin(d.replay.invocationId,32)&&d.replay.invocationId!==scope.supervisorInvocationId&&
  ['planSha256','resultSha256','qualificationSha256'].every(k=>pin(d.replay[k])), 'held private prefix descriptor differs');
 return d;
}
export function checkReadback(out,d,sourceBinding){
 const p=out?.preparation,r=out?.result,t=out?.replayTerminal;
 assert(out?.format==='pow-amo-current-native-replay-full-v1'&&out.publicationAuthority===false&&out.resultSha256===d.replay.resultSha256&&
  p?.format==='work-amo-private-native-preparation-v2'&&p.qualified===false&&p.publicationAuthority===false&&p.calibrationOnly===true&&
  equal(p.sourceBinding,sourceBinding)&&p.selected.height<=d.tip.height&&d.tip.height-p.selected.height<=policy.maxContinuationBlocks&&
  (p.selected.height!==d.tip.height||p.selected.hash===d.tip.hash)&&
  r?.format==='pow-amo-current-native-preparation-result-v1'&&r.qualified===false&&r.publicationAuthority===false&&r.calibrationOnly===true&&
  equal(r.sourceBinding,sourceBinding)&&equal(r.tip,p.selected)&&r.frames===p.nativeRows.length&&r.bindingSha256===d.bindingSha256&&
  ['invocationId','planSha256','qualificationSha256'].every(k=>r[k]===d.replay[k])&&
  t?.bootId===d.owner.bootId&&t.invocationId===d.replay.invocationId&&Number.isSafeInteger(t.firstMonotonicUs)&&
  Number.isSafeInteger(t.terminalMonotonicUs)&&0<t.firstMonotonicUs&&t.firstMonotonicUs<t.terminalMonotonicUs&&
  pin(t.applicationSha256)&&pin(t.managerSha256),'authentic private preparation result or finite cache scope differs');
 return p;
}
export function openHeldNativePreparation({scope,nativeRoot,stage,sourceBinding,endMonotonicNs}){
 const path=nativeRoot+'/held-rehearsal-'+scope.supervisorInvocationId+'/held-native-preparation-prefix.json';
 const st=fs.lstatSync(path);
 assert(st.isFile()&&st.uid===0&&st.gid===0&&st.nlink===1&&(st.mode&0o7777)===0o600&&st.size>0&&st.size<=65536,'protected owner prefix descriptor required');
 const raw=fs.readFileSync(path),descriptorSha=sha(raw),d=validateDescriptor(JSON.parse(raw),scope,sourceBinding);
 assert(raw.equals(canonical(d)),'noncanonical held prefix descriptor');
 protectedBytes(path,descriptorSha,65536,true);
 const bindingPath=nativeRoot+'/private-current-provider-v1/binding.json';
 const b=validateBinding(JSON.parse(protectedBytes(bindingPath,d.bindingSha256,65536,true)));
 assert(b.nativeRoot===nativeRoot&&b.releaseId===scope.releaseId&&b.bootId===scope.bootId&&equal(b.sourceBinding,sourceBinding),'held prefix provider source differs');
 const entry=stage+'/held-successor/native-provider/replay.mjs';
 const check=()=>{
  assert(process.hrtime.bigint()<BigInt(endMonotonicNs),'held prefix deadline expired');
  protectedBytes(path,descriptorSha,65536,true);protectedBytes(bindingPath,d.bindingSha256,65536,true);
  protectedBytes(NODE,NODE_SHA,256*1024**2);protectedBytes(entry,b.entrySha256,256*1024);
 };
 function reopen(){
  check();
  const left=Number((BigInt(endMonotonicNs)-process.hrtime.bigint())/1000000n);
  assert(left>0,'held prefix read deadline expired');
  const bytes=execFileSync(NODE,[entry,'full',bindingPath,d.bindingSha256,d.replay.invocationId,d.replay.planSha256,d.replay.resultSha256],
    {cwd:'/',env:{PATH:'/usr/bin:/bin',LC_ALL:'C',TZ:'UTC'},timeout:Math.min(120000,left),maxBuffer:policy.maxQualificationLogicalBytes+1024*1024,stdio:['ignore','pipe','pipe']});
  assert(bytes.at(-1)===10&&bytes.indexOf(10)===bytes.length-1,'ambiguous native preparation readback');
  const out=JSON.parse(bytes),p=checkReadback(out,d,sourceBinding);
  const preparation=readNativePreparation(protectedBytes(nativeRoot+'/private-current-provider-v1/runs/'+d.replay.invocationId+'/preparation.bin',
    d.replay.qualificationSha256,policy.maxQualificationBytes,true),d.replay.qualificationSha256);
  assert(equal(p,preparation),'provider result differs from protected private preparation bytes');check();
  return {preparation,terminal:out.replayTerminal};
 }
 const initial=reopen();
 return {preparation:initial.preparation,qualificationSha256:d.replay.qualificationSha256,
  verifyGeneration:async(client,p,current,databaseIdentity,deadline)=>{
   assert(p.format==='work-amo-private-native-preparation-v2'&&p.physicalGeneration,'Actual new physical-generation proof required');
   await verifyGeneration(client,p.physicalGeneration,{rows:p.nativeRows,anchor:p.anchorEvidence,sourceBinding:current,databaseIdentity,checkDeadline:deadline});
   await verifyGenerationHot(client,deadline);return true;
  },
  verify:async(p,current,deadline,phase)=>{
   assert(['opening','closing'].includes(phase)&&equal(current,sourceBinding),'held cache verification stage/source differs');deadline();
   const fresh=reopen();
   assert(equal(fresh.terminal,initial.terminal)&&sha(encodeNativePreparation(p))===d.replay.qualificationSha256,
    'held native cache bytes or authentic terminal changed');deadline();return true;
  }};
}
