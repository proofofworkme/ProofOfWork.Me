/** Private stage admission prototype. No file, SQL, network or production authority. */
import { createHash } from "node:crypto";
import {MAX_AMO_REPLAY_BLOCKS,MAX_AMO_NATIVE_BYTES,validAmoReplaySpan} from "../limits.mjs";
const FMT="amo-detached-native-segment-v1";
const FRAME=64*1024;
const MAX_NATIVE=MAX_AMO_NATIVE_BYTES;
const MAX_FRAME=128*1024**2;
const SHA=/^[a-f0-9]{64}$/u;
const REV=/^[a-f0-9]{40}$/u;
const isSha=x=>typeof x==="string"&&SHA.test(x);
const isRev=x=>typeof x==="string"&&REV.test(x);
const whole=(x,lo,hi)=>Number.isSafeInteger(x)&&x>=lo&&x<=hi;
const digestBytes=x=>createHash("sha256").update(x).digest("hex");
function check(ok,message){ if(!ok)throw new Error("detached stage: "+message); }
function identity(value){
  check(isRev(value?.commit)&&isRev(value?.tree)&&isSha(value?.sourceManifestSha256)&&
    isSha(value?.databaseIdentitySha256)&&isSha(value?.declarationTxid),"exact source and database pins required");
  return [value.commit,value.tree,value.sourceManifestSha256,value.databaseIdentitySha256,value.declarationTxid];
}
function frameId(raw){
  check(whole(raw?.height,1,2147483647)&&[raw.hash,raw.previousBlockHash,raw.currentMainRowSha256,
    raw.oldNativeSha256,raw.newNativeSha256,raw.relationalBindings?.recordRowsSha256,
    raw.relationalBindings?.eventRowsSha256].every(isSha)&&whole(raw.newNativeBytes,2,MAX_FRAME)&&
    whole(raw.relationalBindings?.recordCount,0,2147483647)&&whole(raw.relationalBindings?.eventCount,0,2147483647),
    "invalid exact qualification frame");
  return [raw.height,raw.hash,raw.previousBlockHash,raw.currentMainRowSha256,raw.oldNativeSha256,raw.newNativeSha256,
    raw.newNativeBytes,raw.relationalBindings.recordCount,raw.relationalBindings.eventCount,
    raw.relationalBindings.recordRowsSha256,raw.relationalBindings.eventRowsSha256];
}
function preparedId(raw,expected){
  const f=raw?.frame;
  check(raw?.height===expected[0]&&raw?.blockHash===expected[1]&&raw?.oldRowSha256===expected[3]&&
    f?.model==="audit31-native-jsonb-chunks-v1"&&f?.sha256===expected[5]&&f?.bytes===expected[6]&&
    typeof raw.chunksVerifiedInCustody==="boolean"&&raw.chunksVerifiedInCustody&&
    Array.isArray(f.parts)&&f.parts.length===Math.ceil(f.bytes/FRAME)&&f.parts.every(isSha)&&isSha(raw.witnessSha256),
    "prepared frame, wire bytes, or witness differs");
  return [raw.height,raw.blockHash,f.sha256,f.bytes,digestBytes(JSON.stringify(f.parts)),raw.witnessSha256];
}
function derive({qualification,prepared,baseline}){
  const scope=identity(qualification?.identity);
  check(isSha(qualification.qualificationSha256)&&Array.isArray(qualification.blocks)&&
    validAmoReplaySpan(qualification.blocks.length)&&whole(baseline?.height,0,2147483647)&&isSha(baseline?.hash),
    "invalid bounded qualification or baseline");
  const q=qualification.blocks.map(frameId);
  let lastHeight=baseline.height,lastHash=baseline.hash,nativeBytes=0;
  const seen=new Set([lastHash]);
  for(const b of q){
    check(b[0]===lastHeight+1&&b[2]===lastHash&&!seen.has(b[1]),"canonical prefix gap, duplicate, or reorg");
    lastHeight=b[0];lastHash=b[1];seen.add(lastHash);nativeBytes+=b[6];
    check(nativeBytes<=MAX_NATIVE,"native byte budget exceeded");
  }
  check(qualification.tip?.height===lastHeight&&qualification.tip?.hash===lastHash,"wrong exact qualification tip");
  check(Array.isArray(prepared)&&whole(prepared.length,1,q.length),"prepared range is incomplete or oversized");
  const binds=prepared.map((raw,i)=>preparedId(raw,q[i]));
  return {scope,q,binds};
}
/**
 * Intake accepts independently validated profile and verified wire receipts from an on-host
 * custodian. This prototype verifies structure and pins, not bytes or production qualification.
 * On continuation, previous authority must be pinned and its exact records unchanged.
 */
export function nextDetachedSegment({qualification,prepared,baseline,priorBytes,priorSha256,segmentLimit=32}){
  check(whole(segmentLimit,1,32),"invalid suffix limit");
  const {scope,q,binds}=derive({qualification,prepared,baseline});
  let old=0;
  if(priorBytes!==undefined||priorSha256!==undefined){
    check(Buffer.isBuffer(priorBytes)&&priorBytes.length<=2*1024**2&&isSha(priorSha256)&&
      digestBytes(priorBytes)===priorSha256,"prior receipt digest differs");
    const prev=JSON.parse(priorBytes);
    check(prev?.format===FMT&&JSON.stringify(prev.scope)===JSON.stringify(scope)&&
      prev.anchor?.height===baseline.height&&prev.anchor?.hash===baseline.hash&&Array.isArray(prev.frames)&&
      whole(prev.frames.length,1,MAX_AMO_REPLAY_BLOCKS-1),"invalid prior stage identity");
    old=prev.frames.length;
    check(old<binds.length,"no prepared suffix to append");
    check(prev.frames.every((row,i)=>JSON.stringify(row)===JSON.stringify([q[i],binds[i]])),
      "prepared prefix changed");
    check(prev.tip?.height===q[old-1][0]&&prev.tip?.hash===q[old-1][1],"prior tip differs");
  }
  check(binds.length-old<=segmentLimit,"prepared suffix exceeds bounded segment");
  const count=binds.length,tip={height:q[count-1][0],hash:q[count-1][1]};
  const receipt={format:FMT,scope,anchor:{height:baseline.height,hash:baseline.hash},tip,
    qualificationSha256:qualification.qualificationSha256,priorSha256:priorSha256??null,
    frames:binds.map((prepared,i)=>[q[i],prepared]),completeThroughQualificationTip:count===q.length,
    publicationAuthority:false};
  const bytes=Buffer.from(JSON.stringify(receipt)+"\n");
  check(bytes.length<=2*1024**2,"stage receipt byte budget exceeded");
  return {bytes,sha256:digestBytes(bytes),receipt};
}
