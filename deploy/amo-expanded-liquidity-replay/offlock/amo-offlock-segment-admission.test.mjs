import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { nextDetachedSegment } from "./amo-offlock-segment-admission.mjs";
import {MAX_AMO_REPLAY_BLOCKS,MAX_AMO_NATIVE_BYTES} from "../limits.mjs";
const h=x=>createHash("sha256").update(String(x)).digest("hex");
function fixture(count=4){
 const baseline={height:977229,hash:h("anchor")};
 const identity={commit:"a".repeat(40),tree:"b".repeat(40),sourceManifestSha256:h("source"),databaseIdentitySha256:h("db"),declarationTxid:h("tx")};
 let prev=baseline.hash;
 const blocks=[],prepared=[];
 for(let i=0;i<count;i++){
  const height=baseline.height+i+1, hash=h(height);
  const block={height,hash,previousBlockHash:prev,currentMainRowSha256:h(height+"old-row"),oldNativeSha256:h(height+"old-frame"),
    newNativeSha256:h(height+"new-frame"),newNativeBytes:65537,relationalBindings:{recordCount:0,eventCount:0,recordRowsSha256:h("records"),eventRowsSha256:h("events")}};
  const prep={height,blockHash:hash,oldRowSha256:block.currentMainRowSha256,chunksVerifiedInCustody:true,witnessSha256:h(height+"witness"),
    frame:{model:"audit31-native-jsonb-chunks-v1",sha256:block.newNativeSha256,bytes:block.newNativeBytes,parts:[h(height+"first"),h(height+"last")]}};
  blocks.push(block);prepared.push(prep);prev=hash;
 }
 const {height,hash}=blocks.at(-1);
 return {baseline,qualification:{identity,qualificationSha256:h("qualification-"+count),blocks,tip:{height,hash}},prepared};
}
const prefix=input=>nextDetachedSegment({...input,prepared:input.prepared.slice(0,2)});
const extend=(input,stage)=>nextDetachedSegment({...input,priorBytes:stage.bytes,priorSha256:stage.sha256});
test("append only the new verified suffix and seal without publishing",()=>{
 const q=fixture(); const prior=prefix(q);
 assert.equal(prior.receipt.completeThroughQualificationTip,false);
 const extended=extend(q,prior);
 assert.deepEqual(extended.receipt.frames.slice(0,2),prior.receipt.frames);
 assert.equal(extended.receipt.priorSha256,prior.sha256);
 assert.equal(extended.receipt.completeThroughQualificationTip,true);
 assert.equal(extended.receipt.publicationAuthority,false);
 assert.equal(extended.sha256,extend(q,prior).sha256);
});
test("fresh suffix can move tip, not replace previous hashes",()=>{
 const a=fixture(3);const prior=prefix(a);const b=fixture(5);
 assert.equal(extend(b,prior).receipt.tip.height,977234);
 b.qualification.blocks[1].relationalBindings.eventCount++;
 assert.throws(()=>extend(b,prior),/prepared prefix changed/);
});
test("tampered or incomplete artifact and wrong custody cannot be admitted",()=>{
 const q=fixture(); const prior=prefix(q);
 for(const mutate of [
  q=>{q.prepared[0].frame.parts.reverse();},
  q=>{q.prepared[1].witnessSha256=h("different");},
  q=>{q.qualification.identity.databaseIdentitySha256=h("other-db");},
  q=>{q.qualification.blocks[2].previousBlockHash=h("reorg");},
  q=>{q.prepared[2].chunksVerifiedInCustody=false;},
 ]){const copy=structuredClone(q);mutate(copy);assert.throws(()=>extend(copy,prior),/prefix changed|prior stage identity|reorg|wire bytes/);}
 const broken=Buffer.from(prior.bytes);broken[0]^=1;
 assert.throws(()=>extend(q,{bytes:broken,sha256:prior.sha256}),/receipt digest/);
 assert.throws(()=>extend({...q,prepared:q.prepared.slice(0,2)},prior),/no prepared suffix/);
});
test("explicit segment bounds and the finite logical native cap fail closed",()=>{
 const q=fixture(33);assert.throws(()=>nextDetachedSegment(q),/bounded segment/);
 assert.throws(()=>nextDetachedSegment(fixture(MAX_AMO_REPLAY_BLOCKS+1)),/bounded qualification/);
 assert.throws(()=>nextDetachedSegment({...q,segmentLimit:33}),/suffix limit/);
 const huge=fixture(MAX_AMO_NATIVE_BYTES/(128*1024**2)+1);huge.qualification.blocks.forEach(b=>{b.newNativeBytes=128*1024**2;});
 assert.throws(()=>nextDetachedSegment(huge),/native byte budget/);
});
