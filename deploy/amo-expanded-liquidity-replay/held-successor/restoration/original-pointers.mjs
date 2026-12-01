/** Compact native pointer evidence added to the existing independently verified readback. */
import {createHash} from "node:crypto";
import {isDeepStrictEqual as equal} from "node:util";
import {MAX_AMO_REPLAY_BLOCKS} from "../../limits.mjs";

const hex=(x,n)=>typeof x==="string"&&x.length===n&&/^[a-f0-9]+$/u.test(x);
function need(ok,reason){if(!ok)throw Error(reason);}
const anchorHeight=977229;
const anchorHash="0000000000000000000113f979011a14bdcecdb509671b763fc60a02ebaccbc9";
const maximum=MAX_AMO_REPLAY_BLOCKS;

export function checkSource(actual,expected){
 const fields=["sourceCommit","sourceTree","baselineCommit","sourceManifestSha256",
   "baselineSourceSha256","candidateSourceSha256","dependencySha256"];
 need(expected&&fields.every((k,i)=>hex(expected[k],i<3?40:64))&&
      expected.baselineSourceSha256!==expected.candidateSourceSha256&&equal(Object.keys(expected).sort(),fields.sort())&&
      equal(actual,expected),"Independently pinned full source binding differs");
}

export function compactOriginal(q,request,expectedSource){
 checkSource(q?.sourceBinding,expectedSource);
 need(q.format==="work-amo-held-rollback-evidence-v1"&&q.rollbackOnly===true&&q.qualified===false&&
  q.publishAdmission===false&&q.publicationAuthority===false&&hex(request.holdSha256,64)&&
  hex(request.qualificationSha256,64)&&q.holdSha256===request.holdSha256&&q.attempt===request.attempt&&
  typeof q.attempt==="string"&&/^amo-250k-[a-z0-9-]{1,16}$/u.test(q.attempt)&&
  q.databaseIdentity?.databaseName==="proof_indexer"&&q.databaseIdentity.systemIdentifier==="7652445986754609384"&&
  q.databaseIdentity.port===5432&&q.anchor?.height===anchorHeight&&q.anchor.hash===anchorHash&&
  Array.isArray(q.blocks)&&q.blocks.length>=797&&q.blocks.length<=maximum&&
  equal(q.tip,request.tip)&&q.tip.height===anchorHeight+q.blocks.length,"Invalid held-only source or range");
 const pointers=[];
 let parent, height=anchorHeight;
 for(let i=-1;i<q.blocks.length;i++){
  const row=i<0?q.anchor:q.blocks[i];
  need(row.height===height++&&[row.hash,row.currentMainRowSha256,row.oldNativeSha256].every(v=>hex(v,64))&&
    (parent===undefined||row.previousBlockHash===parent),"Missing or reordered original native pointers");
  pointers.push([row.hash,row.currentMainRowSha256,row.oldNativeSha256]);
  parent=row.hash;
 }
 need(parent===q.tip.hash,"Original pointer lineage ends at another checkpoint");
 return {format:"amo-verified-held-original-pointers-v1",holdSha256:q.holdSha256,
   qualificationSha256:request.qualificationSha256,sourceBinding:expectedSource,
   attempt:q.attempt,databaseSystemIdentifier:q.databaseIdentity.systemIdentifier,
   tip:q.tip,pointers};
}

// The private launcher supplies exactly its sealed held-specific reader, never the stock publish reader.
export function openOriginal(raw,request,source,readHeldRollbackEvidence){
 need(Buffer.isBuffer(raw)&&raw.length>0&&raw.length<=128*1024**2&&hex(request?.qualificationSha256,64)&&
   createHash("sha256").update(raw).digest("hex")===request.qualificationSha256,"Protected qualification bytes changed");
 const qualification=readHeldRollbackEvidence(raw,request.qualificationSha256,request.holdSha256);
 const projection=compactOriginal(qualification,request,source);
 return {qualification,projection};
}
