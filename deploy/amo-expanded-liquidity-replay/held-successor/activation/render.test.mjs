import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL,fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import {registerHooks,isBuiltin} from "node:module";
import {execFileSync} from "node:child_process";
import {renderProductionOperations,renderProductionInspector} from "./render.mjs";
import {readQualification as stockReader} from "../../publish.mjs";
const root=new URL("../../",import.meta.url),repo=new URL("../../../../",import.meta.url);
const evidence=process.env.AMO_HELD_REVIEW_INPUTS;
const sha=b=>createHash("sha256").update(b).digest("hex");
function setup(extra={}){
 const verifier={};
 function visit(url){for(const d of readdirSync(url,{withFileTypes:true})){const u=new URL(d.name+(d.isDirectory()?"/":""),url);if(d.isDirectory())visit(u);else if(/\.(mjs|json|sql)$/u.test(d.name))verifier[fileURLToPath(u).slice(fileURLToPath(repo).length)]=sha(readFileSync(u));}}
 visit(root);
 const sourceBinding={sourceCommit:"a".repeat(40),sourceTree:"b".repeat(40),baselineCommit:"2084747c3f8c2a9928b0698254641b312edf1d1d",
  baselineSourceSha256:"c".repeat(64),candidateSourceSha256:"d".repeat(64),dependencySha256:"e".repeat(64)};
 const files={"server/work-amo-v5-raw.mjs":{active:"1".repeat(64),composed:"2".repeat(64)}};
 sourceBinding.baselineSourceSha256=sha(JSON.stringify(Object.entries(files).map(([k,v])=>[k,v.active])));
 sourceBinding.candidateSourceSha256=sha(JSON.stringify(Object.entries(files).map(([k,v])=>[k,v.composed])));
 const sourceManifestBytes=Buffer.from(JSON.stringify({...sourceBinding,format:"work-amo-expanded-liquidity-replay-sources-v1",activeRoot:"/opt/proofofwork-api",baselineRoot:"/fixture/baseline",candidateRoot:"/fixture/candidate",files,verifier})+"\n");sourceBinding.sourceManifestSha256=sha(sourceManifestBytes);
 const custodyNormalizerBytes=Buffer.concat([Buffer.from("/* Exact function fixture, independently pinned. */\n"),readFileSync(resolve(evidence,"amo-normalize-held-spool-evidence.mjs"))]);
 const review={sourceBinding,sourceManifestBytes,releaseId:"aaaaaaaaaaaa-20261201T000000Z",bootId:"1".repeat(32),
  census:{entrySha256:"4".repeat(64),runtimeSha256:"5".repeat(64),invocationId:"6".repeat(32),planSha256:"7".repeat(64),resultSha256:"8".repeat(64)},cold:{entrySha256:"9".repeat(64),inventorySha256:"a".repeat(64)},custodyNormalizerSha256:sha(custodyNormalizerBytes),privateReplayInvocationId:"2".repeat(32),preparedRoot:"/data/amo-implementation-tests-20261201-xm9w4mzq/prepared-stage-aaaaaaaaaaaa-"+"2".repeat(32),...extra};
 const result=renderProductionOperations(evidence,review);
 return {...result,sourceBinding,review};
}
test("production package compiles actual fresh producer, distinct wire and fixed native entries",{skip:!evidence},async()=>{
 const out=setup();
 assert.match(out.files["native.mjs"],/binding,"composed"/u);assert.doesNotMatch(out.files["native.mjs"],/binding,"active"/u);
 assert.doesNotMatch(out.files["production-custody.mjs"],/verifyParentQualification|742|historicalInventory/);
 for(const [name,text] of Object.entries(out.files)){if(name.endsWith(".mjs"))execFileSync(process.execPath,["--input-type=module","--check"],{input:text,stdio:["pipe","pipe","pipe"]});}
 assert.equal(Object.keys(out.files).filter(x=>x.endsWith("-entry.mjs")).length,6);
 const map=new Map(Object.entries(out.files).map(([name,text])=>["file://"+out.profile.packageRoot+"/"+name,text]));
 map.set("file://"+out.profile.packageRoot+"/production-publish.mjs",out.files["production-publish.mjs"].replace(JSON.stringify("file://"+out.profile.stageRoot+"/deploy/amo-expanded-liquidity-replay/publish.mjs"),JSON.stringify(new URL("publish.mjs",root).href)));
 map.set(new URL("preflight.mjs",root).href,out.files["production-preflight.mjs"]);
 map.set(new URL("qualify.mjs",root).href,out.files["production-qualify.mjs"]);
 const fixtureURL=pathToFileURL(resolve(evidence,"amo-held-qualification-partner/held-qualification.test.mjs")).href;
 let fixture=readFileSync(new URL(fixtureURL),"utf8");fixture=fixture.slice(0,fixture.indexOf('test("held two-block'));
 fixture=fixture.replace('import { source } from "./fixture-loader.mjs";','const source=new URL('+JSON.stringify(root.href)+');')
  .replace('from "./held-qualification.mjs"','from '+JSON.stringify("file://"+out.profile.packageRoot+"/production-collector.mjs"))
  .replaceAll("collectHeldEvidence","collectProductionEvidence")
  .replace('from "../amo-prove-stationary-index.mjs"','from '+JSON.stringify("file://"+out.profile.packageRoot+"/amo-prove-stationary-index.mjs"))
  .replace('function fixture(fault = "") {','export function fixture(fault = "") {')
  .replace(/const binding = \{[\s\S]*?\n\};/u,"const binding="+JSON.stringify(out.sourceBinding)+";");
 map.set(fixtureURL,fixture);
 const hook=registerHooks({resolve(spec,ctx,next){
  if(spec===new URL("qualify.mjs",root).href)return {url:"file://"+out.profile.packageRoot+"/production-qualify.mjs",shortCircuit:true};
  if(map.has(spec))return {url:spec,shortCircuit:true};
  let url;try{url=new URL(spec,ctx.parentURL).href;}catch{}
  if(map.has(url))return {url,shortCircuit:true};
  const stage="file://"+out.profile.stageRoot+"/";
  if(spec.startsWith(stage))return next(new URL(spec.slice(stage.length),repo).href,ctx);
  try{return next(spec,ctx);}catch(e){if(e.code!=="ERR_MODULE_NOT_FOUND"||isBuiltin(spec)||/^[./]|^[a-z]+:/iu.test(spec)||!process.env.AMO_REVIEW_NODE_DEPS)throw e;
   return next(spec,{...ctx,parentURL:pathToFileURL(resolve(process.env.AMO_REVIEW_NODE_DEPS,"package.json")).href});}
 },load(url,ctx,next){return map.has(url)?{format:"module",source:map.get(url),shortCircuit:true}:next(url,ctx);}});
 try{
  const [{fixture:make},engine,collector,codec,publisher]=await Promise.all([import(fixtureURL),import(new URL("qualify.mjs",root)),
   import("file://"+out.profile.packageRoot+"/production-collector.mjs"),import("file://"+out.profile.packageRoot+"/production-segments.mjs"),
   import("file://"+out.profile.packageRoot+"/production-publish.mjs")]);
  const t=make(),selected={height:engine.DECLARATION_PINS.blockHeight+1,hash:t.f.hashes.get(engine.DECLARATION_PINS.blockHeight+1)};
  const prior=await engine.prepareExpandedLiquidityNative({...t.f.options,tip:selected,readHistoricalBoundary:async()=>({selected,publicationAuthority:false})});
  const prefix={...prior,format:"work-amo-private-native-preparation-v2",databaseIdentity:await t.options.preflight.readDatabaseIdentity(t.options.client)};
  const phases=[];let owners=0;
  const generation=async(c,{rows,anchor,sourceBinding,databaseIdentity})=>{
   assert.equal(c,t.options.freshClient);assert.ok(c.active);assert.ok(t.reads.includes("closing:archive:"+rows.at(-1).height));
   const witnesses=[anchor,...rows].map(r=>({height:r.height,hash:r.hash,mainSha256:r.currentMainRowSha256,nativeSha256:r.oldNativeSha256,nativeBytes:r.oldNativeBytes??12,
    manifestSha256:"a".repeat(64),parts:Math.ceil((r.oldNativeBytes??12)/65536),generationSha256:"b".repeat(64),archiveGenerationSha256:"c".repeat(64),
    mainGenerationSha256:"d".repeat(64),canonicalGenerationSha256:"e".repeat(64),chunksGenerationSha256:"f".repeat(64)}));
   const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==="object"?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
   return {format:"work-amo-physical-generation-v1",sourceBinding,databaseIdentity,anchor:{height:anchor.height,hash:anchor.hash},selected:{height:rows.at(-1).height,hash:rows.at(-1).hash},frames:rows.length,
    storageContractSha256:"1".repeat(64),catalogSha256:"2".repeat(64),rows:witnesses,rowsSha256:sha(JSON.stringify(stable(witnesses))),publicationAuthority:false,fullPhysicalVerificationRequired:true};
  };
  const args={...t.options,preflight:{...t.options.preflight,captureGeneration:generation},ownerAuthoritySha256:"f".repeat(64),verifyProductionOwner:async()=>{owners++;return true;},nativePreparation:{preparation:prefix,
   verify:async(p,b,d,phase)=>{assert.deepEqual(p,prefix);assert.deepEqual(b,out.sourceBinding);phases.push(phase);d();return true;},
   verifyGeneration:async(c,p,b,db,d)=>{assert.ok(c.active);assert.deepEqual(p,prefix);assert.deepEqual(db,prefix.databaseIdentity);d();return true;}}};
  const q=await collector.collectProductionEvidence(args);assert.equal(q.format,"work-amo-production-qualification-v1");assert.equal(q.qualified,true);
  assert.equal(q.publicationAuthority,false);assert.ok(owners>=2);assert.ok(phases.includes("opening")&&phases.includes("closing"));
  assert.ok(t.reads.includes("opening:archive:"+q.tip.height)&&t.reads.includes("closing:archive:"+q.tip.height));
  assert.equal(q.physicalGeneration.frames,q.blocks.length);
  const maximum=structuredClone(q.physicalGeneration);maximum.rows=Array.from({length:2049},(_,i)=>({...maximum.rows[0],height:977229+i,nativeBytes:134217728,parts:2048}));
  const maximumHeader={...q,blocks:undefined,physicalGeneration:maximum};
  const maxHeaderBytes=Buffer.byteLength(JSON.stringify(maximumHeader));
  assert.ok(maxHeaderBytes>1024**2&&maxHeaderBytes<codec.MAX_QUALIFICATION_HEADER_BYTES,"2048-frame physical proof must fit the finite metadata envelope");
  const maximumWire=codec.encodeSegmentedQualification({...q,physicalGeneration:maximum});
  assert.ok(maximumWire.readUInt32BE(9)<=codec.MAX_QUALIFICATION_HEADER_BYTES);
  assert.deepEqual(codec.decodeSegmentedQualification(maximumWire).physicalGeneration,maximum);
  const wire=codec.encodeSegmentedQualification(q),pin=sha(wire);assert.equal(wire.subarray(0,8).toString(),"POWAMOPA");
  assert.deepEqual([...publisher.readProductionQualification(wire,pin).blocks],[...q.blocks]);
  assert.throws(()=>stockReader(wire,pin),/magic|JSON|qualification/u);
  const fake=codec.encodeSegmentedQualification({...q,rollbackOnly:true});assert.throws(()=>publisher.readProductionQualification(fake,sha(fake)),/shape differs/);
  await assert.rejects(publisher.publishProductionQualified({mode:"publish"}),/separate fixed/);
  await assert.rejects(publisher.publishProductionQualified({qualificationBytes:wire,qualificationSha256:pin,authority:{permit:{}},detachedPlan:{},
   readLockedCoreTip(){},readLockedIndexTip(){},client:{query(){assert.fail("untrusted capability reached SQL");}}}),/actual native authority/);
  await assert.rejects(collector.collectProductionEvidence({...args,verifyProductionOwner:async()=>false}),/actual production owner/);
 }finally{hook.deregister();}
});

test("official inspector source is independent of operational cold/census runtime pins",{skip:!evidence},()=>{
 const first=setup(),second=setup({cold:{entrySha256:"b".repeat(64),inventorySha256:"c".repeat(64)}});
 assert.equal(first.files["inspect-entry.mjs"],second.files["inspect-entry.mjs"]);
 assert.notEqual(first.files["capacity-entry.mjs"],second.files["capacity-entry.mjs"]);
 assert.notEqual(first.files["publish-entry.mjs"],second.files["publish-entry.mjs"]);
});


test("selector-free inspector bootstraps the byte-identical minimal closure without producer selectors",{skip:!evidence},()=>{
 const full=setup(),{census,cold,...review}=full.review;
 const inspector=renderProductionInspector(evidence,review);
 assert.equal(inspector.format,"pow-amo-production-inspector-source-v1");assert.equal(inspector.publicationAuthority,false);
 assert.deepEqual(Object.keys(inspector.files).filter(name=>name.endsWith("-entry.mjs")),["inspect-entry.mjs"]);
 assert.ok(!Object.hasOwn(inspector.files,"evidence-profile.mjs"));assert.ok(!Object.hasOwn(inspector.files,"native.mjs"));
 for(const [name,body] of Object.entries(inspector.files))assert.equal(body,full.files[name],name);
 const changed=setup({census:{...census,resultSha256:"f".repeat(64)},cold:{...cold,inventorySha256:"b".repeat(64)}});
 for(const [name,body] of Object.entries(inspector.files))assert.equal(body,changed.files[name],name);
 for(const extra of [{census},{cold},{publicationAuthority:true},{mode:"publish"}])
  assert.throws(()=>renderProductionInspector(evidence,{...review,...extra}),/selector-free inspector source review/);
 for(const change of [{sourceManifestBytes:Buffer.from("{}")},{sourceBinding:{...review.sourceBinding,sourceTree:"f".repeat(40)}},
   {bootId:"0".repeat(32)},{bootId:"invalid"},{preparedRoot:review.preparedRoot+"-foreign"},{privateReplayInvocationId:"0".repeat(32)}])
  assert.throws(()=>renderProductionInspector(evidence,{...review,...change}));
 for(const missing of ["sourceBinding","sourceManifestBytes","bootId","preparedRoot","privateReplayInvocationId"]){
  const bad={...review};delete bad[missing];assert.throws(()=>renderProductionInspector(evidence,bad),/selector-free inspector source review/);
 }
 const another=renderProductionInspector(evidence,{...review,bootId:"3".repeat(32)});
 assert.notEqual(another.files["inspect-entry.mjs"],inspector.files["inspect-entry.mjs"]);
});
