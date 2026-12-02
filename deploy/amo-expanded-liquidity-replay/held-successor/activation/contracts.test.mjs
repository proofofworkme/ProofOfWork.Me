import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {validateProductionPermit,validateProductionEnvelope,bindProductionPermit,validateProductionCapacity,validateProductionRuntimeInstallation,MAX_PRODUCTION_RUNTIME_PLAN_BYTES,readProductionRuntimePlan} from "./contracts.mjs";
const H=c=>c.repeat(64),I=c=>c.repeat(32);
const profile={releaseId:"a".repeat(12)+"-20261201T120000Z",bootId:I("b"),preparedRoot:"/fixed/approved/prepared",anchorHeight:977229,lastHeight:978573,
 sourceBinding:{sourceCommit:"a".repeat(40),sourceTree:"b".repeat(40),baselineCommit:"c".repeat(40),sourceManifestSha256:H("d"),dependencySha256:H("e"),baselineSourceSha256:H("f"),candidateSourceSha256:H("1")}};
function scope(){const now=1e9,tip={height:977230,hash:H("2")};const p={format:"pow-amo-production-writer-permit-v1",mode:"publish",releaseId:profile.releaseId,
 sourceBinding:profile.sourceBinding,owner:{attempt:"amo-250k-fixture",supervisorInvocationId:I("3"),supervisorPid:"123",supervisorStartTicks:"456",supervisorSha256:H("4"),bootId:profile.bootId},
 qualifierInvocationId:I("5"),tip,holdSha256:H("6"),ownerAuthoritySha256:H("7"),rehearsalEvidenceSha256:H("8"),qualificationSha256:H("9"),
 custodySha256:H("a"),custodyEvidenceSha256:H("b"),capacitySha256:H("c"),runtimeReceiptSha256:H("d"),txBudgetMs:4500000,
 notBeforeMs:now-1,notAfterMs:now+4529999,restorationByMs:now+5430000,publicationAuthority:true};
 const q={format:"work-amo-production-qualification-v1",qualified:true,publicationAuthority:false,declaration:{},anchor:{height:profile.anchorHeight,hash:H("3"),currentMainRowSha256:H("4"),oldNativeSha256:H("5")},tip,sourceBinding:profile.sourceBinding,blocks:[{...tip,currentMainRowSha256:H("6"),oldNativeSha256:H("7"),oldNativeBytes:16}],databaseIdentity:{systemIdentifier:"17"},
 holdSha256:p.holdSha256,attempt:p.owner.attempt,ownerAuthoritySha256:p.ownerAuthoritySha256,initialCore:tip,finalCore:tip};q.physicalGeneration=generation(q);return {p,q,now};}
function generation(q){
 const rows=[q.anchor,...q.blocks].map(r=>({height:r.height,hash:r.hash,mainSha256:r.currentMainRowSha256,nativeSha256:r.oldNativeSha256,nativeBytes:r.oldNativeBytes??12,
  manifestSha256:H("a"),parts:1,generationSha256:H("b"),archiveGenerationSha256:H("c"),mainGenerationSha256:H("d"),canonicalGenerationSha256:H("e"),chunksGenerationSha256:H("f")}));
 const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==="object"?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
 return {format:"work-amo-physical-generation-v1",sourceBinding:q.sourceBinding,databaseIdentity:q.databaseIdentity,anchor:{height:q.anchor.height,hash:q.anchor.hash},selected:q.tip,frames:q.blocks.length,
  storageContractSha256:H("1"),catalogSha256:H("2"),rows,rowsSha256:createHash("sha256").update(JSON.stringify(stable(rows))).digest("hex"),publicationAuthority:false,fullPhysicalVerificationRequired:true};
}
test("production permit is distinct, exact and preserves transaction/restoration reserve",()=>{const {p,q,now}=scope();
 assert.equal(validateProductionPermit(p,profile,now),p);assert.equal(validateProductionEnvelope(q,profile),q);assert.equal(bindProductionPermit(p,q,profile,now),true);
 for(const mutation of [v=>v.mode="rehearse-only",v=>v.publicationAuthority=false,v=>v.writerInvocationId=I("1"),v=>v.txBudgetMs--,
  v=>v.notAfterMs=now,v=>v.restorationByMs=v.notAfterMs+899999,v=>v.owner.bootId=I("1"),v=>v.sourceBinding.sourceTree="1".repeat(40),v=>v.custodyEvidenceSha256=v.custodySha256]){
  const copy=structuredClone(p);mutation(copy);assert.throws(()=>validateProductionPermit(copy,profile,now));}
});
test("private sizing and rollback evidence cannot become production by changing a flag",()=>{const {p,q,now}=scope();
 for(const update of [{format:"work-amo-held-rollback-evidence-v1"},{qualified:false},{publicationAuthority:true},{rollbackOnly:true},
  {ownerAuthoritySha256:H("1")},{holdSha256:H("1")},{finalCore:{height:q.tip.height,hash:H("1")}}])
  assert.throws(()=>bindProductionPermit(p,{...q,...update},profile,now));
});

test("production capacity requires actual owner, source, custody, measured held calibration and finite reservation",()=>{
 const {p}=scope();const c={format:"pow-amo-production-capacity-v1",releaseId:profile.releaseId,sourceBinding:profile.sourceBinding,owner:p.owner,
  ownerAuthoritySha256:p.ownerAuthoritySha256,holdSha256:p.holdSha256,tip:p.tip,qualifierInvocationId:p.qualifierInvocationId,qualificationSha256:p.qualificationSha256,
  custodySha256:p.custodySha256,custodyEvidenceSha256:p.custodyEvidenceSha256,preparedRoot:profile.preparedRoot,prefixTerminalEvidenceSha256:H("1"),tailTerminalEvidenceSha256:null,chunkCensusSha256:H("2"),physicalGenerationSha256:H("3"),
  measurementChainSha256:H("4"),physicalCensusSha256:H("5"),calibration:{coldSelectionSha256:H("6"),heldColdCapsuleSha256:null,hotReceiptSha256:H("7"),hotCapsuleSha256:H("8")},
  reservation:{additionalDataBytes:1024,additionalWalBytes:2048,requiredDataInodes:12,requiredWalInodes:4},observedAtMonotonicNs:"1234567",
  fullExactScope:true,available:true,allFramesMeasured:true,stagePhysicalEvidence:true,walClosureVerified:true,publicationAuthority:false};
 assert.equal(validateProductionCapacity(c,p,profile),c);
 for(const mutate of [x=>x.owner.supervisorPid="999",x=>x.qualificationSha256=H("f"),x=>x.custodyEvidenceSha256=x.custodySha256,
  x=>x.calibration.hotReceiptSha256=null,x=>x.reservation.additionalWalBytes=Number.MAX_SAFE_INTEGER+1,x=>x.reservation.requiredDataInodes=0,
  x=>x.available=false,x=>x.publicationAuthority=true,x=>x.unreviewed=true]){
  const other=structuredClone(c);mutate(other);assert.throws(()=>validateProductionCapacity(other,p,profile));
 }
});

function runtimeFixture(){
 const p={...profile,nodeSha256:"41a74efb34cbde5c7632cdac0cf8bd1a14d0b8d73dc1e82755014d9a9ce70f5c"};
 const window={runtimePlanSha256:H("4")};
 const plan={format:"pow-amo-held-publication-runtime-plan-v1",releaseId:p.releaseId,sourceBinding:p.sourceBinding,baselineHead:"9".repeat(40),
  nodeSha256:p.nodeSha256,controllerSha256:"91b297647783207634b9795b367211c970a57170c1ef77694160d48236d1c6cd",
  dependencies:{},sourceMetadata:{},sources:[],publicationAuthority:false};
 const runtime={format:"pow-amo-held-publication-runtime-result-v1",installed:true,servicesStillHeld:true,newListAdmissionClosed:true,publicationAuthority:false,
  sourceManifestSha256:p.sourceBinding.sourceManifestSha256,sourceCommit:p.sourceBinding.sourceCommit,runtimePlanSha256:window.runtimePlanSha256,baselineHead:plan.baselineHead};
 return {p,window,plan,runtime};
}
test("production runtime preserves approved live HEAD independently of the replay merge base",()=>{
 const {p,window,plan,runtime}=runtimeFixture();
 assert.notEqual(plan.baselineHead,p.sourceBinding.baselineCommit);
 assert.equal(validateProductionRuntimeInstallation(plan,runtime,window,p),true);
 for(const mutate of [x=>x.plan.baselineHead=p.sourceBinding.baselineCommit,x=>x.plan.sourceBinding.sourceTree="8".repeat(40),
  x=>x.plan.releaseId+="wrong",x=>x.plan.controllerSha256=H("3"),x=>x.plan.nodeSha256=H("3"),x=>x.plan.publicationAuthority=true,
  x=>x.runtime.baselineHead=p.sourceBinding.baselineCommit,x=>x.runtime.runtimePlanSha256=H("3"),x=>x.runtime.sourceCommit="8".repeat(40)]){
  const pair=structuredClone({plan,runtime});mutate(pair);assert.throws(()=>validateProductionRuntimeInstallation(pair.plan,pair.runtime,window,p));
 }
});


test("runtime plan admits measured inline source above 8 MiB but remains canonical and bounded at 12 MiB",()=>{
 const {plan}=runtimeFixture();
 // Actual installed source census: 6,366,297 candidate bytes. No filesystem payloads.
 plan.sources=[{base64:Buffer.alloc(4*1024**2,65).toString("base64")},{base64:Buffer.alloc(6366297-4*1024**2,66).toString("base64")}];
 const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==="object"?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
 const raw=Buffer.from(JSON.stringify(stable(plan))+"\n");
 assert.ok(raw.length>8*1024**2&&raw.length<MAX_PRODUCTION_RUNTIME_PLAN_BYTES);
 assert.deepEqual(readProductionRuntimePlan(raw),plan);
 const exact=Buffer.from('{"payload":"'+"x".repeat(MAX_PRODUCTION_RUNTIME_PLAN_BYTES-15)+'"}\n');
 assert.equal(exact.length,MAX_PRODUCTION_RUNTIME_PLAN_BYTES);assert.equal(readProductionRuntimePlan(exact).payload.length,MAX_PRODUCTION_RUNTIME_PLAN_BYTES-15);
 assert.throws(()=>readProductionRuntimePlan(Buffer.concat([exact,Buffer.from(" ")])),/finite byte allowance/u);
 assert.throws(()=>readProductionRuntimePlan(Buffer.from('{"a":1,"a":2}\n')),/noncanonical/u);
 assert.throws(()=>readProductionRuntimePlan(Buffer.from('{ "a":1}\n')),/noncanonical/u);
 assert.throws(()=>readProductionRuntimePlan(Buffer.alloc(0)),/finite byte allowance/u);
 assert.throws(()=>readProductionRuntimePlan(raw.toString()),/finite byte allowance/u);
});

test("runtime v2 binds only the exact declarations parent and preserves existing directory metadata",()=>{
 const {p,window,plan,runtime}=runtimeFixture();plan.format="pow-amo-held-publication-runtime-plan-v2";
 plan.sources=[{path:"declarations/work-amo-expanded-liquidity.txt",before:null}];
 plan.sourceDirectories={declarations:{before:null,after:{uid:0,gid:0,mode:0o755}}};
 assert.equal(validateProductionRuntimeInstallation(plan,runtime,window,p),true);
 for(const mutate of [x=>delete x.sourceDirectories,x=>x.sourceDirectories.extra=x.sourceDirectories.declarations,
  x=>x.sourceDirectories.declarations.after.uid=1000,x=>x.sourceDirectories.declarations.after.mode=0o777,
  x=>x.sources[0].before=H("1"),x=>x.sources.push({...x.sources[0]}),x=>x.format="pow-amo-held-publication-runtime-plan-v1"]){
  const changed=structuredClone(plan);mutate(changed);assert.throws(()=>validateProductionRuntimeInstallation(changed,runtime,window,p));
 }
 const d=plan.sourceDirectories.declarations;d.before={device:64514,inode:1234,uid:1000,gid:1000,mode:0o750};d.after={uid:1000,gid:1000,mode:0o750};
 assert.equal(validateProductionRuntimeInstallation(plan,runtime,window,p),true);
 for(const mutate of [x=>x.before.inode=0,x=>x.before.device="64514",x=>x.before.inode=Number.MAX_SAFE_INTEGER+1,
  x=>x.after.uid=0,x=>x.before.extra=true,x=>{x.before.uid=123;x.after.uid=123;},x=>{x.before.mode=0o777;x.after.mode=0o777;}]){
  const changed=structuredClone(plan);mutate(changed.sourceDirectories.declarations);assert.throws(()=>validateProductionRuntimeInstallation(changed,runtime,window,p));
 }
});
