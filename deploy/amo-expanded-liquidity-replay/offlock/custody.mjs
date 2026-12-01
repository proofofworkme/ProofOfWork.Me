/** Protected detached-stage reader; caller supplies independently approved custody pins. */
import fs from "node:fs";
import path from "node:path";
import {createHash} from "node:crypto";
import {isDeepStrictEqual as equal} from "node:util";
import {MAX_AMO_NATIVE_BYTES,MAX_AMO_REPLAY_BLOCKS,MAX_AMO_CONTINUATION_BLOCKS,validAmoReplaySpan} from "../limits.mjs";
import {isSegmentedRows} from "../qualification-segments.mjs";
const H=/^[a-f0-9]{64}$/u;
const hash=v=>typeof v==="string"&&H.test(v);
const digest=v=>createHash("sha256").update(v).digest("hex");
const MAX_INPUT=2*1024**2, MAX_BLOB=129*1024**2;
const freshOffsets=Array.from({length:Math.ceil((MAX_AMO_REPLAY_BLOCKS-742)/MAX_AMO_CONTINUATION_BLOCKS)},
 (_,i)=>742+i*MAX_AMO_CONTINUATION_BLOCKS).filter(n=>n>=1000);
const segment=new RegExp("^detached-spool-(prefix-16|segment-[0-9]{3}|release-[a-f0-9]{12}-segment-(?:[0-9]{3}|"+
 freshOffsets.join("|")+"))-[0-9]{8}$","u");
function need(v,msg){if(!v)throw new Error("detached custody: "+msg);}
function rootDir(d,uid){
 const r=fs.lstatSync(d);
 need(path.isAbsolute(d)&&fs.realpathSync(d)===d&&r.isDirectory()&&r.uid===uid&&r.gid===uid&&(r.mode&0o777)===0o700,
   "protected same-host directory required");
}
function pinned(file,expected,limit,uid){
 need(hash(expected)&&fs.realpathSync(file)===file,"protected pinned file required");
 const fd=fs.openSync(file,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK);
 try {
  const a=fs.fstatSync(fd,{bigint:true});
  need(a.isFile()&&a.uid===BigInt(uid)&&a.gid===BigInt(uid)&&a.nlink===1n&&(a.mode&0o777n)===0o600n&&
     a.size>0n&&a.size<=BigInt(limit),"protected frame size, owner or mode differs");
  const bytes=fs.readFileSync(fd),b=fs.fstatSync(fd,{bigint:true}),c=fs.lstatSync(file,{bigint:true});
  need(BigInt(bytes.length)===a.size&&a.size===b.size&&b.size===c.size&&a.dev===b.dev&&b.dev===c.dev&&
    a.ino===b.ino&&b.ino===c.ino&&a.ctimeNs===b.ctimeNs&&b.ctimeNs===c.ctimeNs&&digest(bytes)===expected,
    "detached file changed or SHA-256 differs");
  return bytes;
 } finally {fs.closeSync(fd);}
}
const exactSource=x=>x&&x.detachedReadOnly===true&&hash(x.qualificationSha256)&&hash(x.sourceManifestSha256)&&hash(x.databaseIdentitySha256);
export function openStageCustody({root,manifestSha256,source,authorizationEvidenceSha256,verifyParentQualification,uid=0}){
 need(process.getuid?.()===uid&&process.getgid?.()===uid&&exactSource(source)&&hash(authorizationEvidenceSha256),"on-host access and exact qualification required");
 rootDir(root,uid);
 const systemUid=uid===0?0:fs.statSync("/").uid;
 for(let p=path.dirname(root);;p=path.dirname(p)){
  const s=fs.lstatSync(p), stickyTmp=p==="/tmp"&&uid===process.getuid()&&s.uid===systemUid&&(s.mode&0o1000);
  need(s.isDirectory()&&(stickyTmp||((s.uid===systemUid||s.uid===uid)&&!(s.mode&0o022))),"untrusted detached stage parent");
  if(p===path.dirname(p))break;
 }
 const manifestFile=path.join(root,`verified-detached-custody-${source.qualificationSha256}.json`);
 const m=JSON.parse(pinned(manifestFile,manifestSha256,MAX_INPUT,uid));
 need(m.format==="pow-amo-verified-detached-custody-v1"&&equal(m.source,source)&&
   m.authorizationEvidenceSha256===authorizationEvidenceSha256&&
   m.publicationAuthority===false&&m.complete===true&&Array.isArray(m.frames)&&validAmoReplaySpan(m.frames.length),
   "wrong detached manifest scope");
 need(m.sealNamespace===undefined||m.sealNamespace==="qualification-sha256-v1","unknown detached seal namespace");
 const rows=new Map();
 const parents=new Map();
 let aggregate=0,tail;
 for(const v of m.frames){
  need(Number.isSafeInteger(v?.height)&&v.height>=977230&&hash(v.blockHash)&&hash(v.previousBlockHash)&&hash(v.oldRowSha256)&&
    hash(v.nativeSha256)&&Number.isSafeInteger(v.nativeBytes)&&v.nativeBytes>=2&&v.nativeBytes<=128*1024**2&&
    typeof v.segment==="string"&&segment.test(v.segment)&&hash(v.sealSha256)&&hash(v.compressedSha256)&&
    exactSource(v.frameSource)&&!rows.has(v.height),"malformed detached frame manifest entry");
  if(tail)need(v.height===tail.height+1&&v.previousBlockHash===tail.blockHash,"frames are not one canonical contiguous prefix");
  need(m.sealNamespace===undefined||equal(v.frameSource,source),"qualified seal namespace requires current exact source");
  const k=v.frameSource.qualificationSha256;
  need(!parents.has(k)||equal(parents.get(k),v.frameSource),"same parent with conflicting provenance");
  parents.set(k,v.frameSource);rows.set(v.height,v);tail=v;
  aggregate+=v.nativeBytes;
  need(aggregate<=MAX_AMO_NATIVE_BYTES,"native staging budget exceeded");
 }
 const tip=m.tip;
 need(equal(tip,{height:tail.height,hash:tail.blockHash}),"detached custody tip differs");
 let qualified;
 async function preflight(q){
  qualified=undefined;
  need(Array.isArray(q?.blocks)&&q.blocks.length===rows.size&&equal(q.tip,tip),"no complete exact qualified stage");
  for(const b of q.blocks){
   const d=rows.get(b.height);
   need(d?.blockHash===b.hash&&d.previousBlockHash===b.previousBlockHash&&d.oldRowSha256===b.currentMainRowSha256&&
     d.nativeSha256===b.newNativeSha256&&d.nativeBytes===b.newNativeBytes,"fresh qualified block or original pointer differs");
  }
  for(const p of parents.values()){
   if(equal(p,source))continue;
   need(typeof verifyParentQualification==="function"&&await verifyParentQualification({historical:p,fresh:source,q,frames:m.frames.filter(x=>equal(x.frameSource,p))})===true,
      "separate same-host parent qualification proof absent");
  }
  const again=pinned(manifestFile,manifestSha256,MAX_INPUT,uid);
  need(digest(again)===manifestSha256,"closing custody manifest differs");
  qualified=q;
  return true;
 }
 async function readFrame(b){
  const blocks=qualified?.blocks;
  const index=b?.height-977230;
  // Segments can decode a fresh object on each access. Compare the entire requested
  // witness with its independently admitted slot; height and native hash alone are insufficient.
  need(blocks && (isSegmentedRows(blocks)
    ? Number.isSafeInteger(index) && index>=0 && index<blocks.length && equal(blocks[index],b)
    : blocks.includes(b)), "detached exact qualification not admitted");
  rootDir(root,uid);
  const d=rows.get(b.height),folder=path.join(root,d.segment);
  rootDir(folder,uid);
  const stem=path.join(folder,`${d.height}-${d.blockHash}`);
  const frameReceipt=JSON.parse(pinned(stem+(m.sealNamespace==="qualification-sha256-v1"?"."+source.qualificationSha256:"")+".seal.json",d.sealSha256,8192,uid));
  need(frameReceipt.publicationAuthority===false&&frameReceipt.format==="pow-amo-detached-compressed-frame-v1"&&
   frameReceipt.height===b.height&&frameReceipt.blockHash===b.hash&&frameReceipt.nativeSha256===b.newNativeSha256&&
   frameReceipt.nativeBytes===b.newNativeBytes&&frameReceipt.compressedSha256===d.compressedSha256&&
   Object.keys(d.frameSource).filter(k=>k!=="detachedReadOnly").every(k=>frameReceipt[k]===d.frameSource[k]),"wrong sealed frame identity");
  const compressed=pinned(stem+".jsonb.gz",d.compressedSha256,MAX_BLOB,uid);
  return {compressed,frameReceipt,frameSource:d.frameSource};
 }
 return {preflight,readFrame,tip,frames:rows.size,publicationAuthority:false};
}
