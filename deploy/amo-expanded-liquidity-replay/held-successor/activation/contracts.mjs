import {isDeepStrictEqual as equal} from "node:util";
import {createHash} from "node:crypto";
import path from "node:path";
import {validateGeneration} from "../../physical-generation.mjs";
export const PRODUCTION_QUALIFICATION_FORMAT="work-amo-production-qualification-v1";
export const PRODUCTION_PERMIT_FORMAT="pow-amo-production-writer-permit-v1";
// Matches activation/runtime.py MAX_PLAN_BYTES; native payload/phase caps are separate.
export const MAX_PRODUCTION_RUNTIME_PLAN_BYTES=12*1024**2;
export function readProductionRuntimePlan(bytes){
 need(Buffer.isBuffer(bytes)&&bytes.length>0&&bytes.length<=MAX_PRODUCTION_RUNTIME_PLAN_BYTES,"runtime source plan exceeds its finite byte allowance");
 const plan=JSON.parse(bytes);
 const ordered=v=>Array.isArray(v)?v.map(ordered):v&&typeof v==="object"?Object.fromEntries(Object.keys(v).sort().map(k=>[k,ordered(v[k])])):v;
 need(bytes.equals(Buffer.from(JSON.stringify(ordered(plan))+"\n")),"noncanonical runtime source plan");return plan;
}
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/u.test(x);
const invocation=x=>typeof x==="string"&&/^[a-f0-9]{32}$/u.test(x)&&!/^0+$/u.test(x);
const integer=x=>Number.isSafeInteger(x)&&x>0;
function need(ok,why){if(!ok)throw Error("AMO production authority: "+why);}
export function validateProductionPermit(p,profile,now=Date.now()){
 const fields=["format","mode","releaseId","sourceBinding","owner","qualifierInvocationId","tip","holdSha256",
  "ownerAuthoritySha256","rehearsalEvidenceSha256","qualificationSha256","custodySha256","custodyEvidenceSha256","capacitySha256","runtimeReceiptSha256",
  "txBudgetMs","notBeforeMs","notAfterMs","restorationByMs","publicationAuthority"];
 need(p&&equal(Object.keys(p).sort(),fields.sort())&&p.format===PRODUCTION_PERMIT_FORMAT&&p.mode==="publish"&&p.publicationAuthority===true&&
  p.releaseId===profile.releaseId&&equal(p.sourceBinding,profile.sourceBinding),"wrong exact production permit");
 const own=p.owner,keys=["attempt","supervisorInvocationId","supervisorPid","supervisorStartTicks","supervisorSha256","bootId"];
 need(own&&equal(Object.keys(own).sort(),keys.sort())&&/^amo-250k-[a-z0-9-]{1,16}$/u.test(own.attempt)&&
  invocation(own.supervisorInvocationId)&&invocation(own.bootId)&&own.bootId===profile.bootId&&sha(own.supervisorSha256)&&
  [own.supervisorPid,own.supervisorStartTicks].every(v=>typeof v==="string"&&/^[1-9][0-9]*$/u.test(v))&&
  invocation(p.qualifierInvocationId)&&own.supervisorInvocationId!==p.qualifierInvocationId,
  "production process or invocation identity differs");
 need(p.tip&&equal(Object.keys(p.tip).sort(),["hash","height"])&&integer(p.tip.height)&&p.tip.height>profile.anchorHeight&&p.tip.height<=profile.lastHeight&&sha(p.tip.hash)&&
  fields.filter(k=>k.endsWith("Sha256")).every(k=>sha(p[k]))&&p.custodySha256!==p.custodyEvidenceSha256,
  "production receipt or finite checkpoint binding differs");
 need([p.notBeforeMs,p.notAfterMs,p.restorationByMs,now].every(integer)&&p.notBeforeMs<=now&&now<p.notAfterMs&&
  p.txBudgetMs===4500000&&p.notAfterMs-p.notBeforeMs>=4500000&&p.notAfterMs-p.notBeforeMs<=4530000&&
  p.restorationByMs-p.notAfterMs>=900000,"production writer or restoration interval differs");
 return p;
}
export function validateProductionEnvelope(q,profile){
 const fields=["format","qualified","publicationAuthority","declaration","anchor","tip","sourceBinding","blocks","databaseIdentity",
  "holdSha256","attempt","ownerAuthoritySha256","initialCore","finalCore","physicalGeneration"];
 need(q&&equal(Object.keys(q).sort(),fields.sort())&&q.format===PRODUCTION_QUALIFICATION_FORMAT&&q.qualified===true&&q.publicationAuthority===false&&
  equal(q.sourceBinding,profile.sourceBinding)&&sha(q.holdSha256)&&sha(q.ownerAuthoritySha256)&&/^amo-250k-[a-z0-9-]{1,16}$/u.test(q.attempt),
  "fresh production qualification shape differs");
 need(q.tip&&integer(q.tip.height)&&q.tip.height>profile.anchorHeight&&q.tip.height<=profile.lastHeight&&sha(q.tip.hash)&&
  Array.isArray(q.blocks)&&q.blocks.length===q.tip.height-profile.anchorHeight&&
  [q.initialCore,q.finalCore].every(t=>t&&equal(Object.keys(t).sort(),["hash","height"])&&integer(t.height)&&t.height>=q.tip.height&&sha(t.hash))&&
  q.finalCore.height>=q.initialCore.height&&(q.finalCore.height!==q.initialCore.height||q.finalCore.hash===q.initialCore.hash)&&
  [q.initialCore,q.finalCore].every(t=>t.height!==q.tip.height||t.hash===q.tip.hash),"production checkpoint or actual Core observation differs");
 const g=validateGeneration(q.physicalGeneration);
 need(equal(g.sourceBinding,q.sourceBinding)&&equal(g.databaseIdentity,q.databaseIdentity)&&equal(g.selected,q.tip)&&
  equal(g.anchor,{height:q.anchor.height,hash:q.anchor.hash})&&g.frames===q.blocks.length&&g.rows.every((r,i)=>{
   const b=i?q.blocks[i-1]:q.anchor;return r.height===b.height&&r.hash===b.hash&&r.mainSha256===b.currentMainRowSha256&&r.nativeSha256===b.oldNativeSha256&&(!i||r.nativeBytes===b.oldNativeBytes);
  }),"production original physical generation differs from fresh replay");
 return q;
}
export function bindProductionPermit(p,q,profile,now){
 validateProductionPermit(p,profile,now);validateProductionEnvelope(q,profile);
 need(equal(p.tip,q.tip)&&p.holdSha256===q.holdSha256&&p.owner.attempt===q.attempt&&p.ownerAuthoritySha256===q.ownerAuthoritySha256,
  "production owner, hold and fresh qualification disagree");
 return true;
}

export function validateProductionCapacity(c,p,profile){
 const fields=["format","releaseId","sourceBinding","owner","ownerAuthoritySha256","holdSha256","tip","qualifierInvocationId","qualificationSha256",
  "custodySha256","custodyEvidenceSha256","preparedRoot","prefixTerminalEvidenceSha256","tailTerminalEvidenceSha256","chunkCensusSha256","physicalGenerationSha256","measurementChainSha256","physicalCensusSha256",
  "calibration","reservation","observedAtMonotonicNs","fullExactScope","available","allFramesMeasured","stagePhysicalEvidence","walClosureVerified","publicationAuthority"];
 need(c&&equal(Object.keys(c).sort(),fields.sort())&&c.format==="pow-amo-production-capacity-v1"&&c.releaseId===profile.releaseId&&
  equal(c.sourceBinding,profile.sourceBinding)&&equal(c.owner,p.owner)&&equal(c.tip,p.tip)&&c.publicationAuthority===false&&
  ["fullExactScope","available","allFramesMeasured","stagePhysicalEvidence","walClosureVerified"].every(k=>c[k]===true)&&
  ["ownerAuthoritySha256","holdSha256","qualifierInvocationId","qualificationSha256","custodySha256","custodyEvidenceSha256"].every(k=>c[k]===p[k])&&
  fields.filter(k=>k.endsWith("Sha256")&&k!=="tailTerminalEvidenceSha256").every(k=>sha(c[k]))&&
  c.preparedRoot===profile.preparedRoot&&(c.tailTerminalEvidenceSha256===null||sha(c.tailTerminalEvidenceSha256))&&/^[1-9][0-9]*$/u.test(c.observedAtMonotonicNs),"actual exact production capacity differs");
 need(c.calibration&&equal(Object.keys(c.calibration).sort(),["coldSelectionSha256","heldColdCapsuleSha256","hotCapsuleSha256","hotReceiptSha256"])&&
  ["coldSelectionSha256","hotCapsuleSha256","hotReceiptSha256"].every(k=>sha(c.calibration[k]))&&
  (c.calibration.heldColdCapsuleSha256===null||sha(c.calibration.heldColdCapsuleSha256)),"actual held calibration pins differ");
 need(c.reservation&&equal(Object.keys(c.reservation).sort(),["additionalDataBytes","additionalWalBytes","requiredDataInodes","requiredWalInodes"])&&
  Object.values(c.reservation).every(integer),"finite measured production resource reservation required");return c;
}

export function validateProductionSourceManifest(m,profile){
 const s=profile.sourceBinding,fields=["sourceCommit","sourceTree","baselineCommit","sourceManifestSha256","baselineSourceSha256","candidateSourceSha256","dependencySha256"];
 need(s&&equal(Object.keys(s).sort(),fields.sort())&&fields.every(k=>new RegExp("^[a-f0-9]{"+(["sourceCommit","sourceTree","baselineCommit"].includes(k)?40:64)+"}$","u").test(s[k]))&&
  m.format==="work-amo-expanded-liquidity-replay-sources-v1"&&m.activeRoot==="/opt/proofofwork-api"&&
  ["sourceCommit","sourceTree","baselineCommit","dependencySha256"].every(k=>m[k]===s[k])&&
  ["activeRoot","baselineRoot","candidateRoot"].every(k=>typeof m[k]==="string"&&path.isAbsolute(m[k])&&path.normalize(m[k])===m[k])&&
  new Set([m.activeRoot,m.baselineRoot,m.candidateRoot]).size===3&&m.files&&Object.keys(m.files).length>0&&m.verifier&&Object.keys(m.verifier).length>0,
  "full actual production source manifest differs");
 for(const [field,slot] of [["baselineSourceSha256","active"],["candidateSourceSha256","composed"]]){
  const rows=Object.entries(m.files).map(([name,v])=>[name,v[slot]]);
  need(rows.every(([name,v])=>/^[\x20-\x7e]+$/u.test(name)&&(v===null||sha(v)))&&
   createHash("sha256").update(JSON.stringify(rows)).digest("hex")===s[field],"full source engine closure differs");
 }
 need(s.baselineSourceSha256!==s.candidateSourceSha256,"original and candidate source must differ");return m;
}

// The replay merge base and the preserved live Git HEAD are distinct provenance.
// The approved runtime plan binds the latter; neither may substitute for the other.
export function validateProductionRuntimeInstallation(plan,runtime,window,profile){
 const v2=plan?.format==="pow-amo-held-publication-runtime-plan-v2";
 const planKeys=["format","releaseId","sourceBinding","baselineHead","nodeSha256","controllerSha256","dependencies","sourceMetadata","sources","publicationAuthority",...(v2?["sourceDirectories"]:[])];
 need(plan&&equal(Object.keys(plan).sort(),planKeys.sort())&&(v2||plan.format==="pow-amo-held-publication-runtime-plan-v1")&&
  plan.releaseId===profile.releaseId&&equal(plan.sourceBinding,profile.sourceBinding)&&plan.publicationAuthority===false&&
  typeof plan.baselineHead==="string"&&/^[a-f0-9]{40}$/u.test(plan.baselineHead)&&
  plan.controllerSha256==="91b297647783207634b9795b367211c970a57170c1ef77694160d48236d1c6cd"&&
  plan.nodeSha256===profile.nodeSha256&&plan.nodeSha256==="41a74efb34cbde5c7632cdac0cf8bd1a14d0b8d73dc1e82755014d9a9ce70f5c"&&
  sha(window.runtimePlanSha256),"actual approved runtime source plan differs");
 if(v2){
  const directories=plan.sourceDirectories,d=directories?.declarations;
  const metadata=m=>m&&equal(Object.keys(m).sort(),["gid","mode","uid"])&&
   [m.uid,m.gid,m.mode].every(Number.isSafeInteger)&&[[0,0],[0,986],[1000,1000]].some(pair=>equal(pair,[m.uid,m.gid]))&&[0o750,0o755].includes(m.mode);
  need(directories&&equal(Object.keys(directories),["declarations"])&&d&&equal(Object.keys(d).sort(),["after","before"])&&metadata(d.after),
   "exact reviewed declarations directory required");
  const rows=Array.isArray(plan.sources)?plan.sources.filter(r=>r?.path==="declarations/work-amo-expanded-liquidity.txt"):[];
  need(rows.length===1,"exact declaration source row required");
  if(d.before===null)need(equal(d.after,{uid:0,gid:0,mode:0o755})&&rows[0].before===null,"new declarations directory requires an absent original declaration");
  else need(d.before&&equal(Object.keys(d.before).sort(),["device","gid","inode","mode","uid"])&&integer(d.before.device)&&integer(d.before.inode)&&
   equal(d.after,{uid:d.before.uid,gid:d.before.gid,mode:d.before.mode}),"existing declarations directory identity or metadata differs");
 }
 need(runtime&&equal(Object.keys(runtime).sort(),["baselineHead","format","installed","newListAdmissionClosed","publicationAuthority","runtimePlanSha256","servicesStillHeld","sourceCommit","sourceManifestSha256"])&&
  runtime.format==="pow-amo-held-publication-runtime-result-v1"&&runtime.installed===true&&runtime.servicesStillHeld===true&&runtime.newListAdmissionClosed===true&&runtime.publicationAuthority===false&&
  runtime.sourceManifestSha256===profile.sourceBinding.sourceManifestSha256&&runtime.sourceCommit===profile.sourceBinding.sourceCommit&&runtime.runtimePlanSha256===window.runtimePlanSha256&&
  runtime.baselineHead===plan.baselineHead,"actual held runtime installation differs from its approved source plan");
 return true;
}
