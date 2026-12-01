import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {gzipSync} from "node:zlib";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import {openStageCustody} from "./custody.mjs";
import {encodeSegmentedQualification,decodeSegmentedQualification} from "../qualification-segments.mjs";
const sha=x=>createHash("sha256").update(x).digest("hex");
function mk(t,{historical=false,sealNamespace,segment="detached-spool-segment-016-20261128"}={}){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),"synthetic-detached-custody-")); t.after(()=>fs.rmSync(root,{recursive:true}));
 const uid=process.getuid();
 assert.equal(process.getgid(),uid);
 const d={detachedReadOnly:true,qualificationSha256:sha("new"),sourceManifestSha256:sha("source"),databaseIdentitySha256:sha("db")};
 const frameSource=historical?{...d,qualificationSha256:sha("old"),sourceManifestSha256:sha("old-source")}:d;
 fs.mkdirSync(path.join(root,segment),{mode:0o700});
 const wire=Buffer.from([1,123,125]), compressed=gzipSync(wire), compressedSha256=sha(compressed);
 const height=977230, hash=sha("block");
 const b={height,hash,previousBlockHash:sha("prior"),currentMainRowSha256:sha("old pointer"),newNativeSha256:sha(wire),newNativeBytes:wire.length};
 const stem=path.join(root,segment,`${height}-${hash}`);
 const receipt={qualificationSha256:frameSource.qualificationSha256,sourceManifestSha256:frameSource.sourceManifestSha256,
   databaseIdentitySha256:frameSource.databaseIdentitySha256,format:"pow-amo-detached-compressed-frame-v1",publicationAuthority:false,
   height,blockHash:hash,nativeSha256:b.newNativeSha256,nativeBytes:wire.length,compressedSha256,compressedBytes:compressed.length};
 const seal=Buffer.from(JSON.stringify(receipt));
 fs.writeFileSync(stem+(sealNamespace?"."+d.qualificationSha256:"")+".seal.json",seal,{mode:0o600});fs.writeFileSync(stem+".jsonb.gz",compressed,{mode:0o600});
 const tip={height,hash}, authorizationEvidenceSha256=sha("external-approval");
 const data=Buffer.from(JSON.stringify({format:"pow-amo-verified-detached-custody-v1",sealNamespace,source:d,authorizationEvidenceSha256,
   publicationAuthority:false,complete:true,tip,frames:[{height,blockHash:hash,previousBlockHash:b.previousBlockHash,
    oldRowSha256:b.currentMainRowSha256,nativeSha256:b.newNativeSha256,nativeBytes:b.newNativeBytes,segment,sealSha256:sha(seal),compressedSha256,frameSource}]}));
 fs.writeFileSync(path.join(root,`verified-detached-custody-${d.qualificationSha256}.json`),data,{mode:0o600});
 return {b,stem,compressed,q:{tip,blocks:[b]},
   args:{root,source:d,authorizationEvidenceSha256,manifestSha256:sha(data),uid}};
}
test("require exact preflight and detect a known source/frame change",async t=>{
 const f=mk(t), lease=openStageCustody(f.args);
 await assert.rejects(lease.readFrame(f.b),/not admitted/u);
 assert.equal(await lease.preflight(f.q),true);
 assert.deepEqual((await lease.readFrame(f.b)).compressed,f.compressed);
 fs.writeFileSync(f.stem+".jsonb.gz",Buffer.from("bad bytes"));
 await assert.rejects(lease.readFrame(f.b),/SHA-256/u);
});
test("historical frame source needs separate qualification proof, not relabeling",async t=>{
 const f=mk(t,{historical:true}), no=openStageCustody(f.args);
 await assert.rejects(no.preflight(f.q),/parent qualification proof/u);
 const live=openStageCustody({...f.args,verifyParentQualification:async ({historical,fresh,frames})=>
     historical.qualificationSha256===sha("old")&&fresh.qualificationSha256===sha("new")&&frames.length===1});
 assert.equal(await live.preflight(f.q),true);
 const {frameSource}=await live.readFrame(f.b);
 assert.equal(frameSource.qualificationSha256,sha("old"));
 const mismatch={...f.q,blocks:[{...f.b,currentMainRowSha256:sha("other pointer")}]};
 await assert.rejects(live.preflight(mismatch),/pointer differs/u);
});

test("segmented custody reads only the exact admitted row and admits the final 1014 release offset",async t=>{
 const f=mk(t,{segment:"detached-spool-release-0123456789ab-segment-1014-20261129"});
 const envelope={format:"work-amo-expanded-liquidity-replay-qualification-v3",qualified:true,
  anchor:{height:977229,hash:f.b.previousBlockHash},tip:f.q.tip,blocks:[f.b]};
 const q=decodeSegmentedQualification(encodeSegmentedQualification(envelope));
 assert.notEqual(q.blocks[0],q.blocks[0]);
 const custody=openStageCustody(f.args);
 await custody.preflight(q);
 const block=q.blocks[0];
 assert.deepEqual((await custody.readFrame(block)).compressed,f.compressed);
 await assert.rejects(custody.readFrame({...block,extra:"different witness"}),/not admitted/u);
 await assert.rejects(custody.readFrame({...block,height:block.height+1}),/not admitted/u);
 for(const segment of ["detached-spool-release-0123456789ab-segment-1015-20261129","detached-spool-segment-1014-20261129"]){
  const other=mk(t,{segment});
  assert.throws(()=>openStageCustody(other.args),/malformed detached frame/u);
 }
});

test("qualified seals preserve prior rehearsal metadata on the same unchanged payload",async t=>{
 const f=mk(t,{sealNamespace:"qualification-sha256-v1"});
 const old=Buffer.from("retained prior rehearsal seal");
 fs.writeFileSync(f.stem+"."+sha("old-rehearsal")+".seal.json",old,{mode:0o600});
 const before=fs.statSync(f.stem+".jsonb.gz",{bigint:true});
 const custody=openStageCustody(f.args);await custody.preflight(f.q);
 assert.deepEqual((await custody.readFrame(f.b)).compressed,f.compressed);
 assert.deepEqual(fs.readFileSync(f.stem+"."+sha("old-rehearsal")+".seal.json"),old);
 const after=fs.statSync(f.stem+".jsonb.gz",{bigint:true});
 assert.equal(before.ino,after.ino);assert.equal(before.ctimeNs,after.ctimeNs);
 assert.throws(()=>openStageCustody(mk(t,{historical:true,sealNamespace:"qualification-sha256-v1"}).args),/current exact source/u);
 assert.throws(()=>openStageCustody(mk(t,{sealNamespace:"anything"}).args),/unknown detached seal namespace/u);
});
