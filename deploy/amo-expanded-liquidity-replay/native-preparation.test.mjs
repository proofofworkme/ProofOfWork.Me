import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {scenario, hashOf} from "./fixtures/replay.mjs";
import {DECLARATION_PINS as D, prepareExpandedLiquidityNative, continueExpandedLiquidityNative, qualifyExpandedLiquidityReplay, measureExpandedLiquidityReplay} from "./qualify.mjs";
import {encodeNativePreparation, readNativePreparation, prepareHistoricalNativeReplay, continueHistoricalNativeReplay} from "./native-preparation.mjs";
import {encodeAmoQualification} from "./limits.mjs";
import {encodeSegmentedQualification, decodeSegmentedQualification, encodePrivateNativePreparation} from "./qualification-segments.mjs";
import {readQualification, publishExpandedLiquidityReplay} from "./publish.mjs";
import {DATABASE_IDENTITY_SQL} from "../work-batch-replay/preflight.mjs";
import {verifyGeneration} from "./physical-generation.mjs";
const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const db = {databaseName:"fixture",systemIdentifier:"123",port:5432,unixSocketDirectories:"/var/run/postgresql",postmasterStartedUs:"1234"};
function fixture() {
  const f = scenario({blockCount: 35, occupied: true, occupiedHeights:new Set([D.blockHeight+18])});
  Object.assign(f.options.sources.binding,{baselineCommit:"2084747c3f8c2a9928b0698254641b312edf1d1d",sourceManifestSha256:hashOf(20)});
  const selected={height:D.blockHeight+34,hash:f.hashes.get(D.blockHeight+34)};
  return {f,selected,options:{...f.options,tip:selected,readTip:async()=>{throw Error("private preparation must not chase live tip");},
    readHistoricalBoundary:async()=>({selected,observedCore:f.options.tip,observedIndex:f.options.tip,publicationAuthority:false})}};
}
function complete(core) {
  return {...core,observedCore:core.canonicalObservation.observedCore,observedIndex:core.canonicalObservation.observedIndex,
    frames:core.counters[0],oldBytes:core.counters[1],proposedBytes:core.counters[2],rawBytes:core.counters[3],
    prefix:null,suffix:[...core.counters],readWork:{decodedReadBytes:1,physicalVerificationBytes:1,physicalVerifiedFrames:1},
    databaseIdentity:db,physicalCapacityVerified:false,preparationSourceSha256:hashOf(21)};
}

test("private native preparation uses the exact full replay at a fixed ancestor with disjoint16-frame verification",async()=>{
  const {f,selected,options}=fixture(),windows=[];
  const p=await prepareExpandedLiquidityNative({...options,publicationAuthority:true,qualified:true,mode:"publish",
    verifyWindow:async w=>{windows.push(w.blocks.length);return true;}});
  assert.deepEqual(windows,[16,16,2]); assert.equal(p.selected.height,selected.height);
  assert.equal(p.qualified,false);assert.equal(p.publicationAuthority,false);assert.equal(p.calibrationOnly,true);
  for(const key of ["blocks","tip","declaration","anchor"])assert.equal(p[key],undefined);
  const q=await qualifyExpandedLiquidityReplay({...f.options,tip:selected,readTip:async()=>selected});
  assert.deepEqual([...p.nativeRows],[...q.blocks]);assert.deepEqual(p.anchorEvidence,q.anchor);
  assert.equal(p.canonicalObservation.observedCore.height,selected.height+1);
  const measured=await measureExpandedLiquidityReplay({...options,privatePreparation:true,includeNativeRows:true});
  assert.equal(measured.nativeRows,undefined);assert.equal(measured.blocks,undefined);
});

test("private rows have independent magic and cannot enter stock writer paths even with format/flag spoofing",async()=>{
  const p=complete(await prepareExpandedLiquidityNative(fixture().options));
  const bytes=encodeNativePreparation(p), read=readNativePreparation(bytes,sha(bytes));
  assert.equal(bytes.subarray(0,8).toString(),"POWAMONP");assert.deepEqual([...read.nativeRows],[...p.nativeRows]);
  assert.throws(()=>decodeSegmentedQualification(bytes),/magic/);
  assert.throws(()=>readNativePreparation(bytes,hashOf(1)),/digest/);
  assert.throws(()=>encodeSegmentedQualification(p),/unsupported receipt/);
  const changed=Buffer.from(bytes);changed[changed.length-1]^=1;
  assert.throws(()=>readNativePreparation(changed,sha(changed)));
  const alias=Buffer.from(bytes);alias.write("POWAMOQS",0,"ascii");
  assert.throws(()=>readQualification(alias,sha(alias)),/metadata schema/);
  for(const value of [p,{...p,format:"work-amo-expanded-liquidity-replay-qualification-v3",qualified:true,publicationAuthority:true}]){
    const raw=Buffer.from(JSON.stringify(value)+"\n");
    assert.throws(()=>readQualification(raw,sha(raw)),/governed v2 qualification|declaration or anchor/);
    let queries=0;
    await assert.rejects(publishExpandedLiquidityReplay({mode:"publish",qualificationBytes:raw,qualificationSha256:sha(raw),
      client:{query:async()=>{queries++;}}}));assert.equal(queries,0);
  }
  const row=read.nativeRows[0];row.newNativeBytes++;
  assert.notEqual(read.nativeRows[0].newNativeBytes,row.newNativeBytes);
});

test("private preparation parser rejects authority, source, boundary, row and cumulative substitutions",async()=>{
  const p=complete(await prepareExpandedLiquidityNative(fixture().options));
  for(const mutate of [v=>v.qualified=true,v=>v.publicationAuthority=true,v=>v.calibrationOnly=false,
    v=>v.physicalCapacityVerified=true,v=>v.sourceBinding.dependencySha256="x",
    v=>v.counters[1]++,v=>v.observedIndex.height=v.selected.height-1,v=>v.nativeRows[3].previousBlockHash=hashOf(4),
    v=>v.nativeRows[0].oldNativeBytes=true,v=>v.blocks=v.nativeRows]){
    const changed=structuredClone(p);mutate(changed);assert.throws(()=>encodeNativePreparation(changed));
  }
  // Only the private codec can produce this wire; the typed reader still refuses
  // a malformed proof even if its transport digest is independently recomputed.
  const altered={...p,oldBytes:p.oldBytes+1}, raw=encodePrivateNativePreparation(altered);
  assert.throws(()=>readNativePreparation(raw,sha(raw)),/cumulative/);
});

test("private preparation authenticates unchanged prior rows under an explicitly verified source successor",async()=>{
  const {f,selected,options}=fixture(),tip={height:D.blockHeight+2,hash:f.hashes.get(D.blockHeight+2)};
  const old=await qualifyExpandedLiquidityReplay({...f.options,tip,readTip:async()=>tip});
  f.options.sources.binding={...f.options.sources.binding,sourceCommit:"a".repeat(40),sourceTree:"b".repeat(40),sourceManifestSha256:hashOf(22)};
  let physical=0,bridge=0;
  const p=await prepareExpandedLiquidityNative({...options,prefixReceipt:old,
    verifyPrefix:async q=>{physical++;assert.equal(q.sourceBinding.sourceCommit,"1".repeat(40));return true;},
    verifyPrefixSource:async(q,current)=>{bridge++;return q.sourceBinding.sourceCommit!==current.sourceCommit;}});
  assert.equal(physical,1);assert.equal(bridge,1);assert.equal(p.selected.height,selected.height);
  assert.equal(p.sourceBinding.sourceCommit,"a".repeat(40));assert.equal(old.sourceBinding.sourceCommit,"1".repeat(40));
  await assert.rejects(prepareExpandedLiquidityNative({...options,prefixReceipt:old,verifyPrefix:async()=>true}),/prefix source/);
  await assert.rejects(prepareExpandedLiquidityNative({...options,refreshTip:async()=>selected}),/fixed private/);
  await assert.rejects(prepareExpandedLiquidityNative({...options,readHistoricalBoundary:async()=>({selected,publicationAuthority:true})}),/boundary differs/);
});

test("private orchestration refuses wrong current source and an unbridged protected prefix before native reads",async()=>{
  const {f,options}=fixture(),tip={height:D.blockHeight+2,hash:f.hashes.get(D.blockHeight+2)};
  const old={...await qualifyExpandedLiquidityReplay({...f.options,tip,readTip:async()=>tip}),databaseIdentity:db};
  const bytes=encodeAmoQualification(old);
  f.options.sources.binding={...f.options.sources.binding,sourceCommit:"a".repeat(40),sourceManifestSha256:hashOf(22)};
  const args={client:{sizingOnly:true},freshClient:{sizingOnly:true},sources:f.options.sources,selected:options.tip,
    preparationSource:{sha256:hashOf(1),verify:async()=>hashOf(1)},
    nativePrefixReader:async()=>({prefixBytes:bytes,prefixSha256:sha(bytes)})};
  await assert.rejects(prepareHistoricalNativeReplay(args),/source successor unverified/);
  await assert.rejects(prepareHistoricalNativeReplay({...args,preparationSource:{sha256:hashOf(1),verify:async()=>true}}),/source changed/);
});


test("all stock entries refuse caller-selected private cache authority before reading sources",async()=>{
  const {options}=fixture();
  for(const entry of [qualifyExpandedLiquidityReplay,measureExpandedLiquidityReplay,prepareExpandedLiquidityNative]){
    for(const extra of [{nativePreparationPrefix:{}},{verifyNativePreparation:async()=>true},
      {nativePreparationPrefix:{},nativePreparationAllowed:true,held:true}]){
      let reads=0;
      await assert.rejects(entry({...options,...extra,sources:{...options.sources,readBinding:async()=>{reads++;throw Error("source opened");}}}),
        /private native preparation requires the held-only entry/);
      assert.equal(reads,0);
    }
  }
});


function generationFixture(v1){
 const rows=[v1.anchorEvidence,...v1.nativeRows].map(row=>({height:row.height,hash:row.hash,mainSha256:row.currentMainRowSha256,
  nativeSha256:row.oldNativeSha256,nativeBytes:row.oldNativeBytes??12,manifestSha256:hashOf(30),
  parts:Math.ceil((row.oldNativeBytes??12)/65536),generationSha256:hashOf(31),archiveGenerationSha256:hashOf(32),
  mainGenerationSha256:hashOf(33),canonicalGenerationSha256:hashOf(34),chunksGenerationSha256:hashOf(35)}));
 const stable=x=>x&&typeof x==="object"?Array.isArray(x)?x.map(stable):Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
 const proof={format:"work-amo-physical-generation-v1",sourceBinding:v1.sourceBinding,databaseIdentity:v1.databaseIdentity,
  anchor:{height:v1.anchorEvidence.height,hash:v1.anchorEvidence.hash},selected:v1.selected,frames:v1.frames,
  storageContractSha256:hashOf(32),catalogSha256:hashOf(33),rows,rowsSha256:sha(JSON.stringify(stable(rows))),
  publicationAuthority:false,fullPhysicalVerificationRequired:true};
 return {...v1,format:"work-amo-private-native-preparation-v2",physicalGeneration:proof};
}

test("private-v2 binds a newly captured physical generation while preserving v1 bytes and authority",async()=>{
 const v1=complete(await prepareExpandedLiquidityNative(fixture().options)),before=encodeNativePreparation(v1);
 const v2=generationFixture(v1),wire=encodeNativePreparation(v2);
 assert.equal(readNativePreparation(wire,sha(wire)).format,v2.format);assert.equal(wire.subarray(0,8).toString(),"POWAMONP");
 assert.deepEqual(encodeNativePreparation(v1),before);assert.throws(()=>readQualification(wire,sha(wire)));
 for(const mutate of [q=>delete q.physicalGeneration,q=>q.physicalGeneration.sourceBinding={...q.sourceBinding,sourceTree:"a".repeat(40)},
  q=>q.physicalGeneration.rows[1].nativeSha256=hashOf(34),q=>q.physicalGeneration.fullPhysicalVerificationRequired=false,
  q=>q.physicalGeneration.rowsSha256=hashOf(35),q=>q.format="work-amo-private-native-preparation-v1"]){
  const changed=structuredClone(v2);mutate(changed);assert.throws(()=>encodeNativePreparation(changed));
 }
});

test("distinct private continuation authenticates prior generation and appends at most16 actual frames without public authority",async()=>{
 const {f,selected,options}=fixture(),priorTip={height:selected.height-16,hash:f.hashes.get(selected.height-16)};
 const previous=complete(await prepareExpandedLiquidityNative({...options,tip:priorTip,readHistoricalBoundary:async()=>({selected:priorTip,observedCore:f.options.tip,observedIndex:f.options.tip,publicationAuthority:false})}));
 const prepared={...previous,format:"work-amo-private-native-preparation-v2"},stages=[],windows=[];
 const args={...options,nativePreparationPrefix:prepared,verifyNativePreparation:async(p,b,d,phase)=>{d();assert.equal(p.qualified,false);assert.deepEqual(p.sourceBinding,b);stages.push(phase);return true;},
  verifyWindow:async w=>{windows.push(w.blocks.length);return true;}};
 const result=await continueExpandedLiquidityNative(args),full=await prepareExpandedLiquidityNative(options);
 assert.equal(result.qualified,false);assert.equal(result.publicationAuthority,false);assert.equal(result.blocks,undefined);
 assert.deepEqual([...result.nativeRows],[...full.nativeRows]);assert.deepEqual(stages,["opening","closing"]);assert.deepEqual(windows,[16]);assert.deepEqual(result.counters,full.counters);
 await assert.rejects(continueExpandedLiquidityNative({...args,nativePreparationPrefix:{...prepared,format:"work-amo-private-native-preparation-v1"}}),/fixed private generation/);
 await assert.rejects(continueExpandedLiquidityNative({...args,nativePreparationPrefix:{...prepared,counters:[18,1,1,1]}}),/cumulative evidence/);
 await assert.rejects(continueExpandedLiquidityNative({...args,tip:f.options.tip,readHistoricalBoundary:async()=>({selected:f.options.tip,publicationAuthority:false})}),/prefix source/);
 await assert.rejects(continueExpandedLiquidityNative({...args,verifyNativePreparation:async(_p,_b,_d,phase)=>phase!=="closing"}),/terminal or source changed/);
 for(const entry of [prepareExpandedLiquidityNative,measureExpandedLiquidityReplay,qualifyExpandedLiquidityReplay])await assert.rejects(entry(args),/held-only entry/);
});

// Real sizing identity and P1 guards run before any replay SQL. The peer mocks
// provide only authenticated API/backend stamps; no identity guard is replaced.
function identitySessions(first="1234",second=first){
 const calls=[];
 const client=(pid,started)=>({sizingOnly:true,query:async sql=>{
  calls.push(sql);assert.equal(sql,DATABASE_IDENTITY_SQL);
  return {rows:[{name:"fixture",role:"readonly",backend_pid:pid,port:"5432",server_address:null,server_port:null,
   postmaster_started_us:started,backend_started_us:"9999"}]};
 }});
 const readPeer=async api=>({databaseName:api.name,port:5432,unixSocketDirectories:"/var/run/postgresql",
  systemIdentifier:"123",postmasterStartedUs:api.postmaster_started_us,
  apiBackend:{pid:api.backend_pid,databaseName:api.name,role:api.role,startedUs:api.backend_started_us,clientAddress:null}});
 return {client:client(51,first),freshClient:client(52,second),readPeer,calls};
}
test("fresh-origin still refuses disagreeing current postmasters and historical prefixes never cross a restart",async()=>{
 const {f,selected,options}=fixture(),base={sources:f.options.sources,selected,
  preparationSource:{sha256:hashOf(1),verify:async()=>hashOf(1)}};
 const unequal=identitySessions("1234","1235");
 await assert.rejects(prepareHistoricalNativeReplay({...base,...unequal}),/sizing database peers differ/);
 assert.equal(unequal.calls.length,4);
 const tip={height:D.blockHeight+2,hash:f.hashes.get(D.blockHeight+2)};
 const old={...await qualifyExpandedLiquidityReplay({...f.options,tip,readTip:async()=>tip}),databaseIdentity:db},bytes=encodeAmoQualification(old);
 const restarted=identitySessions("1235");
 await assert.rejects(prepareHistoricalNativeReplay({...base,...restarted,nativePrefixReader:async()=>({prefixBytes:bytes,prefixSha256:sha(bytes)})}),/sizing prefix database differs/);
 assert.equal(restarted.calls.length,4);assert.equal(old.databaseIdentity.postmasterStartedUs,"1234");
});
test("P1 and physical generation reuse retain exact postmaster identity after a fresh origin",async()=>{
 const {f,selected,options}=fixture(),priorTip={height:selected.height-1,hash:f.hashes.get(selected.height-1)};
 const previous=generationFixture(complete(await prepareExpandedLiquidityNative({...options,tip:priorTip,
  readHistoricalBoundary:async()=>({selected:priorTip,observedCore:f.options.tip,observedIndex:f.options.tip,publicationAuthority:false})})));
 const bytes=encodeNativePreparation(previous),sessions=identitySessions("1235");
 await assert.rejects(continueHistoricalNativeReplay({...sessions,sources:f.options.sources,selected,
  preparationSource:{sha256:hashOf(1),verify:async()=>hashOf(1)},nativePreparationReader:async()=>({preparationBytes:bytes,
   preparationSha256:sha(bytes),resultSha256:hashOf(2),verify:async()=>true})}),/sizing prefix database differs/);
 assert.equal(sessions.calls.length,4);
 let queries=0;
 await assert.rejects(verifyGeneration({query:async()=>{queries++;throw Error("no SQL");}},previous.physicalGeneration,
  {rows:previous.nativeRows,anchor:previous.anchorEvidence,sourceBinding:previous.sourceBinding,
   databaseIdentity:{...db,postmasterStartedUs:"1235"},checkDeadline:()=>{}}),/generation proof source, database/);
 assert.equal(queries,0);
});
