/** Fixed native readback for real corrected-wire producers. No row-input CLI. */
import {execFileSync} from 'node:child_process';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as equal} from 'node:util';
import {PROFILE} from './profile.mjs';
import {EVIDENCE_PROFILE} from './evidence-profile.mjs';
import {protectedBytes} from './authority.mjs';
import {readCensusRows,validateCensusRow} from './chunk-proof.mjs';
import {canonical} from '../native-provider/replay.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex'),pin=x=>typeof x==='string'&&/^[a-f0-9]{64}$/u.test(x);
function need(ok,m){if(!ok)throw Error('Production corrected census: '+m);}
function command(entry,pin,args){
 protectedBytes(entry,pin,2*1024**2);
 return JSON.parse(execFileSync('/usr/bin/python3',['-I','-B',entry,...args],{encoding:'utf8',timeout:60000,maxBuffer:2*1024**2,
  cwd:'/',env:{PATH:'/usr/bin:/bin',LC_ALL:'C',TZ:'UTC'}}));
}
export async function openProductionCensus({ownerInvocationId,qualification:q,qualificationSha256,tail,verifyOwner}){
 need(await verifyOwner()===true,'actual current owner missing');
 const p=EVIDENCE_PROFILE.census,root=PROFILE.nativeRoot+'/private-current-chunk-census-v1',folder=PROFILE.nativeRoot+'/production-owner-'+ownerInvocationId;
 const opened=command(root+'/chunk_entry.py',p.entrySha256,['inspect-proof',p.runtimeSha256,p.invocationId,p.planSha256,p.resultSha256]);
 need(opened?.format==='pow-amo-completed-chunk-census-readback-v1'&&opened.publicationAuthority===false&&opened.wholePreparedTreeVerified===false&&
  opened.resultSha256===p.resultSha256&&opened.frames===opened.header?.frames,'actual independent prefix producer readback differs');
 const h=opened.header,descriptor=JSON.parse(protectedBytes(folder+'/production-native-preparation-prefix.json',undefined,65536,{privateFile:true}));
 need(equal(h.sourceBinding,q.sourceBinding)&&h.preparedRoot===PROFILE.preparedRoot&&equal(h.replay,descriptor.replay)&&
  opened.seedReplayInvocationId===PROFILE.privateReplayInvocationId&&h.selected.height<=q.tip.height&&q.tip.height-h.selected.height<=16,
  'source-bound actual private prefix differs');
 const rows=readCensusRows(h,(key,origin)=>protectedBytes(root+'/runs/'+(origin??p.invocationId)+'/pieces/'+key+'.gz',key,16*1024**2,{privateFile:true}));
 let tailEvidence=null;
 if(h.selected.height===q.tip.height){need(tail===null&&h.selected.hash===q.tip.hash,'unexpected tail at unchanged selected checkpoint');}
 else{
  need(tail&&equal(Object.keys(tail).sort(),['capsulePath','capsuleSha256','planSha256'])&&pin(tail.planSha256)&&pin(tail.capsuleSha256)&&
   typeof tail.capsulePath==='string'&&tail.capsulePath.startsWith(folder+'/')&&!tail.capsulePath.split('/').includes('..'),'exact production cold selectors missing');
  const c=EVIDENCE_PROFILE.cold;
  const t=command(PROFILE.nativeRoot+'/private-current-cold-v1/production_entry.py',c.entrySha256,
   ['inspect-tail',c.inventorySha256,tail.planSha256,tail.capsulePath,tail.capsuleSha256,ownerInvocationId]);
  need(t?.format==='pow-amo-production-tail-census-v1'&&t.publicationAuthority===false&&t.completed===true&&t.measuredWhileHeld===true&&
   equal(t.sourceBinding,q.sourceBinding)&&t.preparedRoot===PROFILE.preparedRoot&&equal(t.before,h.selected)&&equal(t.tip,q.tip)&&
   t.qualificationSha256===qualificationSha256&&t.holdSha256===q.holdSha256&&t.ownerAuthoritySha256===q.ownerAuthoritySha256&&t.capsuleSha256===tail.capsuleSha256&&
   equal(t.chunkCatalog,h.chunkCatalog)&&Number.isSafeInteger(t.frames)&&t.frames>=1&&t.frames<=16&&t.frames===q.tip.height-h.selected.height&&pin(t.rowsSha256)&&pin(t.terminalEvidenceSha256),
   'genuine completed held-tail census differs');
  const part=t.piece,path=folder+'/production-cold-tail-'+tail.planSha256+'.rows.json.gz';
  need(part?.path===path&&pin(part.sha256)&&Number.isSafeInteger(part.encodedBytes)&&part.encodedBytes>0&&part.encodedBytes<=16*1024**2&&
   Number.isSafeInteger(part.decodedBytes)&&part.decodedBytes>0&&part.decodedBytes<=16*1024**2,'bounded held-tail piece differs');
  const raw=protectedBytes(path,part.sha256,16*1024**2,{privateFile:true});need(raw.length===part.encodedBytes,'tail encoded bytes differ');
  const d=gunzipSync(raw,{maxOutputLength:part.decodedBytes+1,info:true});need(d.buffer.length===part.decodedBytes&&d.engine.bytesWritten===raw.length,'tail compression boundary differs');
  const values=JSON.parse(d.buffer.toString('utf8'));need(Array.isArray(values)&&values.length===t.frames&&canonical(values).equals(d.buffer),'tail canonical rows differ');
  const digest=createHash('sha256');for(const r of values){validateCensusRow(r);need(r.height===PROFILE.anchorHeight+rows.length+1,'tail row gap or repetition');digest.update(canonical(r));rows.push(r);}
  need(digest.digest('hex')===t.rowsSha256,'tail row digest differs');tailEvidence=t;
 }
 need(rows.length===q.blocks.length,'complete actual corrected census required');
 for(const [i,r]of rows.entries()){
  const b=q.blocks[i];need(r.height===b.height&&r.hash===b.hash&&r.rowSha256===sha(canonical(b))&&r.oldNativeSha256===b.oldNativeSha256&&
   r.newNativeSha256===b.newNativeSha256&&r.newNativeBytes===b.newNativeBytes,'corrected producer row differs from fresh production qualification');
 }
 need(await verifyOwner()===true,'owner changed during completed producer readback');
 return {rows,header:h,prefixTerminal:opened.terminal,tail:tailEvidence,publicationAuthority:false};
}
