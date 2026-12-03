/** Isolated source-backed integration. Run with node test_readback.mjs <frozen-evidence-directory>. */
import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import {scenario} from "../../fixtures/replay.mjs";
import {qualifyExpandedLiquidityReplay} from "../../qualify.mjs";
import {encodeSegmentedQualification} from "../../qualification-segments.mjs";
import {renderOperations} from "../producer-writer/render.mjs";

const dir=process.argv[2];
if(!dir)throw Error("Pass the frozen operational evidence directory");
const stage=new URL("../../",import.meta.url);
const digest=x=>createHash("sha256").update(x).digest("hex");
const source={sourceCommit:"1".repeat(40),sourceTree:"2".repeat(40),baselineCommit:"2084747c3f8c2a9928b0698254641b312edf1d1d",
  sourceManifestSha256:digest("fixture manifest"),dependencySha256:digest("fixture dependencies"),
  candidateSourceSha256:digest("candidate"),baselineSourceSha256:digest("active")};
const native=spawnSync("python3",["-B","-c","import sys,json;from render import render_readback;print(render_readback(sys.argv[1],json.loads(sys.argv[2])))",dir,JSON.stringify(source)],
 {cwd:fileURLToPath(new URL("./",import.meta.url)),encoding:"utf8"});
assert.equal(native.status,0,native.stderr);
const candidate=renderOperations(dir), guarded=Object.entries(candidate).find(([k])=>k.endsWith("/held-guarded-publish.mjs"))[1];
const publishUrl=new URL("publish.mjs",stage).href, readbackUrl=new URL("./in-memory-readback.mjs",import.meta.url).href;
const hooks=registerHooks({resolve(name,ctx,next){if(name===readbackUrl)return {url:name,shortCircuit:true};return next(name,ctx);},load(url,ctx,next){
 if(url===publishUrl||url===readbackUrl)return {format:"module",source:url===publishUrl?guarded:native.stdout,shortCircuit:true};
 return next(url,ctx);
}});
try{
 const {readQualification,readHeldRollbackEvidence}=await import(publishUrl);
 const {checkHeldNoCommit}=await import(readbackUrl);
 const seed=await qualifyExpandedLiquidityReplay(scenario({blockCount:1}).options);
 const db={systemIdentifier:"7652445986754609384",databaseName:"proof_indexer",port:5432,
  unixSocketDirectories:"/var/run/postgresql",postmasterStartedUs:"1000"};
 const hold=digest("held"), inv="1".repeat(32),attempt="amo-250k-fixture";
 let parent=seed.anchor.hash;
 const blocks=Array.from({length:2048},(_,i)=>{
  const hash=digest("block "+i);
  const b={...seed.blocks[0],height:977230+i,previousBlockHash:parent,hash};
  parent=hash;return b;
 });
 const tip={height:979277,hash:parent};
 const q={...seed,blocks,tip,format:"work-amo-held-rollback-evidence-v1",rollbackOnly:true,qualified:false,
  publishAdmission:false,publicationAuthority:false,sourceBinding:source,databaseIdentity:db,
  holdSha256:hold,attempt,initialCore:tip,finalCore:tip};
 async function run(raw,overrides={}){
  const request={qualificationSha256:digest(raw),holdSha256:hold,supervisorInvocationId:inv,tip,attempt,
   ...overrides.request};
  const ops=[],catalog={fixture:true},fence={holdSha256:hold,supervisorInvocationId:inv,exclusiveSupervisor:true,
   noWriterDescendant:true,controlledUnitsDrained:true,incumbentSourceRetained:true};
  const io={qualificationBytes:raw,request,readHeldRollbackEvidence,readDrainFence:async()=>fence,
   client:{async query(sql,args){
     ops.push(sql);if(sql.includes(" AS catalog,"))return {rows:[{catalog,supersessions:null}]};
     if(sql.includes(" AS matched ")){
      const rows=JSON.parse(args[0]);assert.equal(rows.length,2049);assert.equal(rows[0].hash,seed.anchor.hash);
      assert.equal(rows.at(-1).hash,tip.hash);return {rows:[{matched:overrides.matched??rows.length}]};
     }
     if(sql.includes(" AS publishers "))return {rows:[{publishers:0}]};
   }},readDatabaseIdentity:async()=>db,readIndexTip:async()=>tip,readActualMainnetHash:async()=>tip.hash,
   storageSql:()=>"fixture",catalogPin:digest(JSON.stringify(catalog)),stableJson:JSON.stringify,supersessions:"fixture"};
  return checkHeldNoCommit(io);
 }
 const legacy=Buffer.from(JSON.stringify(q)+"\n"), wire=encodeSegmentedQualification(q);
 let result;
 for(const bytes of [legacy,wire]){
  result=await run(bytes);assert.equal(result.checkedUnchangedPointers,2049);
  assert.equal(result.originalPointers.pointers.length,2049);assert.equal(result.publicationAuthority,false);
  assert.equal(result.originalPointers.qualificationSha256,digest(bytes));
  assert.ok(Buffer.byteLength(JSON.stringify(result))+128<448 * 1024);
  assert.throws(()=>readQualification(bytes,digest(bytes)));
 }
 await assert.rejects(run(wire,{matched:2048}),/pointers changed/);
 await assert.rejects(run(wire,{request:{holdSha256:digest("wrong")}}));
 await assert.rejects(run(wire,{request:{qualificationSha256:digest("wrong")}}));
 await assert.rejects(run(encodeSegmentedQualification({...q,sourceBinding:{...source,dependencySha256:digest("changed")}})));
 await assert.rejects(run(encodeSegmentedQualification({...q,format:"work-amo-expanded-liquidity-replay-qualification-v3",qualified:true})));
 const damaged=Buffer.from(wire);damaged[damaged.length-1]^=1;await assert.rejects(run(damaged));
 console.log("PASS real held reader and original native readback, 2049 pointers, legacy and segmented, six refusals");
}finally{hooks.deregister();}
