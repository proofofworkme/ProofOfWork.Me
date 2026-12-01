import {readFileSync} from "node:fs";
import {isDeepStrictEqual as equal} from "node:util";
import {createHash} from "node:crypto";
import {validateProductionSourceManifest} from "./contracts.mjs";
import {renderOperations} from "../producer-writer/render.mjs";
import {AMO_REPLAY_POLICY as policy} from "../../resource-policy.mjs";
const sha=b=>createHash("sha256").update(b).digest("hex");
const root=new URL("../../",import.meta.url);
function need(ok,why){if(!ok)throw Error("AMO production renderer: "+why);}
function once(s,a,b){need(s.split(a).length===2,"source anchor differs: "+a.slice(0,80));return s.replace(a,b);}
function range(s,a,b,replacement){const start=s.indexOf(a),end=s.indexOf(b,start+a.length);need(start>=0&&end>start&&s.indexOf(a,start+1)<0,"function boundary differs");return s.slice(0,start)+replacement+s.slice(end);}
function absoluteImports(text,from,stage){
 const origin=new URL(from,"file://"+stage+"/");
 return text.replace(/(from\s*|import\s*\()("|')(\.[^"']+)\2/gu,(_all,prefix,quote,spec)=>prefix+JSON.stringify(new URL(spec,origin).href));
}
const fields=["format","qualified","publicationAuthority","declaration","anchor","tip","sourceBinding","blocks","databaseIdentity","holdSha256","attempt","ownerAuthoritySha256","initialCore","finalCore"];

const inspectorMembers=["inspect-native.mjs","profile.mjs","contracts.mjs","authority.mjs","owner-guard.mjs","terminal.mjs","production-publish.mjs","production-segments.mjs","candidate-generation.mjs","physical-capacity.mjs","physical-capacity-sql.mjs"];
const inspectionReviewFields=["sourceBinding","releaseId","sourceManifestBytes","bootId","preparedRoot","privateReplayInvocationId","custodyNormalizerSha256"];

// This bootstrap emits only the already-proven inspection closure. No completed
// census/cold selectors exist yet, and this API neither accepts nor invents them.
export function renderProductionInspector(evidenceDir,review){
 need(review&&equal(Object.keys(review).sort(),[...inspectionReviewFields].sort()),"exact selector-free inspector source review required");
 return renderSource(evidenceDir,review,true);
}
export function renderProductionOperations(evidenceDir,review){return renderSource(evidenceDir,review,false);}
function inspectionSource(out,profile){
 const files=Object.fromEntries(Object.entries(out).filter(([name])=>inspectorMembers.includes(name)));
 need(Object.keys(files).length===inspectorMembers.length,"incomplete official inspection closure");
 const pins=Object.fromEntries(Object.entries(files).map(([name,body])=>[name,sha(body)]));
 const nodeRuntimeSha256=sha(JSON.stringify(pins)+"\n");
 files["inspect-entry.mjs"]=bootstrap({profile,pins,nodeRuntimeSha256,action:"inspect"});
 return {format:"pow-amo-production-inspector-source-v1",profile,files,nodeRuntimeSha256,publicationAuthority:false};
}
function renderSource(evidenceDir,review,inspectorOnly){
 const {sourceBinding,releaseId,sourceManifestBytes,bootId,preparedRoot,privateReplayInvocationId,census,cold}=review??{};
 need(/^[a-f0-9]{32}$/u.test(privateReplayInvocationId)&&!/^0+$/u.test(privateReplayInvocationId)&&preparedRoot==="/data/amo-implementation-tests-20261201-xm9w4mzq/prepared-stage-"+sourceBinding?.sourceCommit.slice(0,12)+"-"+privateReplayInvocationId,"independently reviewed current preparation root required");
 need(Buffer.isBuffer(sourceManifestBytes)&&sha(sourceManifestBytes)===sourceBinding?.sourceManifestSha256&&/^[a-f0-9]{32}$/u.test(bootId)&&!/^0+$/u.test(bootId),"full source manifest and observed boot required");
 const manifest=validateProductionSourceManifest(JSON.parse(sourceManifestBytes),{sourceBinding});
 need(manifest.sourceCommit===sourceBinding.sourceCommit&&manifest.sourceTree===sourceBinding.sourceTree&&manifest.baselineCommit===sourceBinding.baselineCommit&&
  manifest.dependencySha256===sourceBinding.dependencySha256,"source manifest identity differs");
 const stock=name=>{const bytes=readFileSync(new URL(name,root));need(manifest.verifier?.["deploy/amo-expanded-liquidity-replay/"+name]===sha(bytes),"source manifest does not bind "+name);return bytes.toString("utf8");};
 if(!inspectorOnly){
 need(census&&equal(Object.keys(census).sort(),["entrySha256","invocationId","planSha256","resultSha256","runtimeSha256"])&&/^[a-f0-9]{32}$/u.test(census.invocationId)&&Object.entries(census).every(([k,v])=>k==="invocationId"||/^[a-f0-9]{64}$/u.test(v)),"independent completed corrected-census selectors required");
 need(cold&&equal(Object.keys(cold).sort(),["entrySha256","inventorySha256"])&&Object.values(cold).every(v=>/^[a-f0-9]{64}$/u.test(v)),"exact production cold reader source required");
 }
 const prior=renderOperations(evidenceDir,review),stage="/opt/proofofwork-api-stage-"+releaseId;
 const native="/var/lib/proofofwork/amo-standby/native-replay-"+sourceBinding.sourceCommit.slice(0,8)+"-"+releaseId.slice(13,21),directory=native+"/private-production-v1";
 const local=name=>"file://"+directory+"/"+name;
 const profile={format:"pow-amo-production-source-profile-v1",sourceBinding,releaseId,bootId,preparedRoot,privateReplayInvocationId,nativeRoot:native,stageRoot:stage,packageRoot:directory,
  anchorHeight:policy.anchorHeight,lastHeight:policy.anchorHeight+policy.maxReplayBlocks,
  ownerUnit:"proofofwork-amo-production-owner-"+sourceBinding.sourceCommit.slice(0,8)+".service",ownerEntry:directory+"/owner_entry.py",
  node:"/opt/node-v24.18.0-linux-x64/bin/node",nodeSha256:"41a74efb34cbde5c7632cdac0cf8bd1a14d0b8d73dc1e82755014d9a9ce70f5c"};
 const out={...(!inspectorOnly?{"evidence-profile.mjs":"export const EVIDENCE_PROFILE=Object.freeze("+JSON.stringify({census,cold})+");\n"}:{}),"profile.mjs":"export const PROFILE=Object.freeze("+JSON.stringify(profile)+");\n",
  "contracts.mjs":absoluteImports(stock("held-successor/activation/contracts.mjs"),"deploy/amo-expanded-liquidity-replay/held-successor/activation/contracts.mjs",stage),"authority.mjs":stock("held-successor/activation/authority.mjs"),
  "owner-guard.mjs":stock("held-successor/activation/owner-guard.mjs"),"terminal.mjs":stock("held-successor/activation/terminal.mjs"),
  "no-commit.mjs":stock("held-successor/activation/no-commit.mjs"),"absence.mjs":stock("held-successor/activation/absence.mjs")};
 let codec=stock("qualification-segments.mjs");
 codec=once(codec,'const stock = "work-amo-expanded-liquidity-replay-qualification-v3", held = "work-amo-held-rollback-evidence-v1";',
  'const stock = "work-amo-production-qualification-v1", held = "work-amo-disabled-rollback-profile";');
 codec=once(codec,'Buffer.from("POWAMOQS", "ascii")','Buffer.from("POWAMOPA", "ascii")');
 out["production-segments.mjs"]=absoluteImports(codec,"deploy/amo-expanded-liquidity-replay/qualification-segments.mjs",stage);
 let publisher=prior["amo-held-writer-partner/held-guarded-publish.mjs"];
 publisher=once(publisher,'from "./qualification-segments.mjs"','from '+JSON.stringify(local("production-segments.mjs")));
 publisher=range(publisher,'export function readQualification(bytes,expected) {','function validateReplayShape(q, sparse) {',
  `export function readProductionQualification(bytes,expected) {
  const {q,segmented}=readExactReceiptBytes(bytes,expected);
  requireEvidence(segmented,"production qualification requires independent POWAMOPA wire");
  validateProductionEnvelope(q,PROFILE);
  return validateReplayShape(q,true);
}

`);
 publisher=range(publisher,'export async function publishExpandedLiquidityReplay(args) {','async function applyExactReplay(',WRAPPERS+'\nasync function applyExactReplay(');
 // range retains the ending function token; remove the deliberately appended duplicate.
 publisher=once(publisher,'async function applyExactReplay(async function applyExactReplay(','async function applyExactReplay(');
 publisher=once(publisher,'const sql = name => readFileSync(new URL(name, import.meta.url), "utf8");',
  'const sql = name => readFileSync(new URL(name,'+JSON.stringify("file://"+stage+"/deploy/amo-expanded-liquidity-replay/publish.mjs")+'), "utf8");');
 publisher=once(publisher,'async function applyExactReplay({client, qualificationSha256,','async function applyExactReplay({client, authority, candidateProof, qualificationSha256,');
 publisher=once(publisher,'    const catalog = await catalogDigest(transaction);',
  '    await recordProductionTransaction(authority,transaction,qualificationSha256,q,candidateProof);\n    const catalog = await catalogDigest(transaction);');
 publisher=once(publisher,'    await verifyPublication(transaction,q,qualificationSha256,manifestSha);',
  '    await verifyProductionCandidate(authority,transaction,q,qualificationSha256,manifestSha,candidateProof);');
 publisher=absoluteImports(publisher,"deploy/amo-expanded-liquidity-replay/publish.mjs",stage);
 publisher='import {PROFILE} from '+JSON.stringify(local("profile.mjs"))+';\nimport {validateProductionEnvelope} from '+JSON.stringify(local("contracts.mjs"))+';\n'+
  'import {requireProductionAuthority,recordProductionTransaction,verifyProductionCandidate} from '+JSON.stringify(local("authority.mjs"))+';\n'+publisher;
 out["production-publish.mjs"]=publisher;
 let collector=prior["amo-held-qualification-partner/held-qualification.mjs"];
 collector=once(collector,'\n      if(onPhysicalGeneration!==undefined) { requireEvidence(typeof onPhysicalGeneration==="function","Exact held generation sink required");\n        onPhysicalGeneration(await preflight.captureGeneration(freshClient,{rows:range.blocks,anchor:range.anchor,sourceBinding:binding,databaseIdentity,checkDeadline})); }','');
 collector=once(collector,'  let evidence;','  let evidence,physicalGeneration;');
 collector=once(collector,'        "held declaration changed in independent snapshot");',
  '        "held declaration changed in independent snapshot");\n      physicalGeneration=await preflight.captureGeneration(freshClient,{rows:range.blocks,anchor:range.anchor,sourceBinding:binding,databaseIdentity,checkDeadline});');
 collector=collector.replaceAll("collectHeldEvidence","collectProductionEvidence").replaceAll("qualifyHeldNode","qualifyProductionNode");
 collector=once(collector,'observe, q5Bytes, nativePreparation, readPeer, onPhysicalGeneration }) {','observe, q5Bytes, nativePreparation, readPeer, ownerAuthoritySha256, verifyProductionOwner }) {\n  requireEvidence(hash(ownerAuthoritySha256) && typeof verifyProductionOwner==="function" && await verifyProductionOwner()===true,"actual production owner required");');
 collector=once(collector,'format: "work-amo-held-rollback-evidence-v1", qualified: false, rollbackOnly: true,\n      publishAdmission: false, publicationAuthority: false, holdSha256, attempt, initialCore, finalCore, databaseIdentity,\n      ...(prefixReceipt ? { priorQualificationSha256: q5Sha } : {})',
  'format: "work-amo-production-qualification-v1", qualified: true, publicationAuthority: false, holdSha256, attempt, ownerAuthoritySha256, initialCore, finalCore, databaseIdentity, physicalGeneration');
 collector=once(collector,'  checkDeadline();\n  return evidence;','  checkDeadline();\n  requireEvidence(await verifyProductionOwner()===true,"production owner changed at qualification close");\n  return evidence;');
 collector=once(collector,'endMonotonicNs, q5Bytes, nativePreparation, openSessions, onPhysicalGeneration }) {','endMonotonicNs, q5Bytes, nativePreparation, openSessions, ownerAuthoritySha256, verifyProductionOwner }) {');
 collector=once(collector,'checkDeadline, q5Bytes, nativePreparation, onPhysicalGeneration,','checkDeadline, q5Bytes, nativePreparation, ownerAuthoritySha256, verifyProductionOwner,');
 collector=once(collector,'  const nativePreparationPrefix = nativePreparation?.preparation;',
  '  const nativePreparationPrefix = nativePreparation?.preparation;\n  requireEvidence(nativePreparationPrefix?.format==="work-amo-private-native-preparation-v2" && q5Bytes===undefined,"Production requires a newly authenticated physical generation");');
 collector=once(collector,'from "../amo-held-node-readback.mjs"','from '+JSON.stringify(local("amo-held-node-readback.mjs")));
 collector=once(collector,'from "../amo-prove-stationary-index.mjs"','from '+JSON.stringify(local("amo-prove-stationary-index.mjs")));
 // Only this generated fresh producer emits the production format. There is no receipt-conversion input.
 out["production-collector.mjs"]=absoluteImports(collector,"deploy/amo-expanded-liquidity-replay/held-successor/activation/production-collector.mjs",stage);
 out["production-qualify.mjs"]=absoluteImports(prior["qualify.mjs"],"deploy/amo-expanded-liquidity-replay/qualify.mjs",stage);
 out["production-preflight.mjs"]=absoluteImports(prior["preflight.mjs"],"deploy/amo-expanded-liquidity-replay/preflight.mjs",stage);
 for(const name of ["amo-held-node-readback.mjs","amo-prove-stationary-index.mjs"])out[name]=prior[name];
 let prefix=stock("held-successor/producer-writer/native-prefix.mjs").replaceAll("openHeldNativePreparation","openProductionNativePreparation")
  .replaceAll("pow-amo-held-native-preparation-prefix-v1","pow-amo-production-native-preparation-prefix-v1")
  .replaceAll("/held-rehearsal-","/production-owner-").replaceAll("/held-native-preparation-prefix.json","/production-native-preparation-prefix.json");
 out["production-prefix.mjs"]=absoluteImports(prefix,"deploy/amo-expanded-liquidity-replay/held-successor/producer-writer/native-prefix.mjs",stage);
 out["production-custody.mjs"]=absoluteImports(stock("held-successor/activation/production-custody.mjs"),"deploy/amo-expanded-liquidity-replay/held-successor/activation/production-custody.mjs",stage)
  .replaceAll("file://"+stage+"/deploy/amo-expanded-liquidity-replay/held-successor/activation/",local(""));
 out["native.mjs"]=absoluteImports(stock("held-successor/activation/native.mjs"),"deploy/amo-expanded-liquidity-replay/held-successor/activation/native.mjs",stage)
  .replaceAll("file://"+stage+"/deploy/amo-expanded-liquidity-replay/held-successor/activation/",local(""));
 for(const name of ["inspect-native.mjs","chunk-proof.mjs","census-native.mjs","candidate-generation.mjs","physical-capacity.mjs","physical-capacity-sql.mjs"])
  out[name]=absoluteImports(stock("held-successor/activation/"+name),"deploy/amo-expanded-liquidity-replay/held-successor/activation/"+name,stage)
    .replaceAll("file://"+stage+"/deploy/amo-expanded-liquidity-replay/held-successor/activation/",local(""));
 out["physical-capacity-sql.mjs"]=once(out["physical-capacity-sql.mjs"],"readFileSync(new URL('../native-admission/chunk-catalog.sql',import.meta.url),'utf8')",
  JSON.stringify(stock("held-successor/native-admission/chunk-catalog.sql")));
 const inspection=inspectionSource(out,profile);
 if(inspectorOnly)return inspection;
 const pins=Object.fromEntries(Object.entries(out).map(([name,body])=>[name,sha(body)]));
 const nodeRuntimeSha256=sha(JSON.stringify(pins)+"\n");
 for(const [file,action] of [["qualify-entry.mjs","qualify"],["publish-entry.mjs","publish"],["reconcile-entry.mjs","reconcile"],["original-entry.mjs","original"],["capacity-entry.mjs","capacity"]])
  out[file]=bootstrap({profile,pins,nodeRuntimeSha256,action});
 out["inspect-entry.mjs"]=inspection.files["inspect-entry.mjs"];
 return {profile,files:out,nodeRuntimeSha256};
}

const WRAPPERS=`export async function publishProductionQualified(args) {
  requireEvidence(!Object.hasOwn(args,"mode") && args.detachedPlan && typeof args.readLockedCoreTip==="function" &&
    typeof args.readLockedIndexTip==="function", "separate fixed production entry required");
  const q=readProductionQualification(args.qualificationBytes,args.qualificationSha256);
  const authority=requireProductionAuthority(args.authority,q,args.qualificationSha256,"publish");
  const permit=authority.permit;
  requireEvidence(args.maintenanceBudgetMs===APPROVED_MAINTENANCE_PUBLICATION_BUDGET_MS &&
    args.maintenanceDeadlineMs===permit.notAfterMs && Date.now()+args.maintenanceBudgetMs<=permit.notAfterMs,
    "full native production and restoration reserves required");
  const source=args.verifySource,original=args.detachedPlan;
  const guard=async()=>{await authority.verify();};
  const heldTip=async()=>{await guard();const tip=await args.readLockedIndexTip(args.client);requireEvidence(equal(tip,q.tip),"production held checkpoint changed");return tip;};
  await guard();
  const checkedPlan={...original,async preflight(value,mode){await guard();const valid=await original.preflight(value,mode);await guard();return valid;},
    async guard(tip){await guard();const valid=await original.guard(tip);await guard();return valid;}};
  await authority.claim();
  const result=await applyExactReplay({...args,mode:"publish",readTip:heldTip,detachedPlan:checkedPlan,
    async verifySource(binding,time){await guard();const valid=await source(binding,time);await guard();return valid;}},q);
  await guard();
  return {...result,format:"pow-amo-production-writer-result-v1",holdSha256:q.holdSha256,ownerAuthoritySha256:q.ownerAuthoritySha256,publicationAuthority:false};
}
export async function verifyProductionPublication(args) {
  requireEvidence(!Object.hasOwn(args,"mode") && args.maintenanceBudgetMs===undefined && args.maintenanceDeadlineMs===undefined,
    "separate read-only production reconciliation required");
  const q=readProductionQualification(args.qualificationBytes,args.qualificationSha256);
  const authority=requireProductionAuthority(args.authority,q,args.qualificationSha256,"verify");
  await authority.verify();
  const source=args.verifySource;
  const result=await applyExactReplay({...args,mode:"verify",async verifySource(binding,time){await authority.verify();return source(binding,time);}},q);
  await authority.verify();
  requireEvidence(result.committed===true,"native committed generation was not verified");
  return {...result,format:"pow-amo-production-native-verification-v1",outcome:"committed",freshSession:true,
    fullNativePublicationVerified:true,holdSha256:q.holdSha256,ownerAuthoritySha256:q.ownerAuthoritySha256,publicationAuthority:false};
}
`;

function bootstrap(config){return "/* Exact production native entry; no caller-selectable authority mode. */\nconst CONFIG="+JSON.stringify(config)+";\n("+nativeBootstrap.toString()+")(CONFIG).catch(e=>{console.error(JSON.stringify({phase:'production-operation-refused',outcome:'indeterminate',reasonDigest:requireDigest(String(e?.message??'verification unavailable')),publicationAuthority:false}));process.exitCode=1;});\nimport {createHash as hashForError} from 'node:crypto';\nfunction requireDigest(s){return hashForError('sha256').update(s).digest('hex');}\n";}
async function nativeBootstrap({profile,pins,nodeRuntimeSha256,action}){
 const fs=await import("node:fs"),path=await import("node:path"),{createHash}=await import("node:crypto"),{pathToFileURL}=await import("node:url"),{registerHooks}=await import("node:module");
 const sha=b=>createHash("sha256").update(b).digest("hex"),need=(ok,m)=>{if(!ok)throw Error(m);};
 need(process.getuid()===0&&process.getgid()===0&&process.execArgv.length===0&&process.execPath===profile.node&&fs.realpathSync("/proc/self/exe")===profile.node,"Exact root Node entry required");
 const stage=profile.stageRoot,directory=profile.packageRoot,seen=new Map();
 function pinned(file,pin,maximum){
  need(path.isAbsolute(file)&&path.normalize(file)===file&&fs.realpathSync(file)===file,"Noncanonical native module path");
  for(let p=path.dirname(file);;p=path.dirname(p)){const st=fs.lstatSync(p);need(st.isDirectory()&&st.uid===0&&!(st.mode&0o022),"Unprotected native module parent");if(p==="/")break;}
  const fd=fs.openSync(file,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK|fs.constants.O_NOATIME);
  try{const a=fs.fstatSync(fd,{bigint:true});need(a.isFile()&&a.uid===0n&&a.gid===(file.startsWith(stage+"/")?986n:0n)&&a.nlink===1n&&!(a.mode&0o022n)&&a.size>0n&&a.size<=BigInt(maximum),"Unprotected native source");
   const b=Buffer.alloc(Number(a.size)+1);let n=0;for(let r;n<b.length&&(r=fs.readSync(fd,b,n,b.length-n,null))>0;)n+=r;
   const same=s=>["dev","ino","ctimeNs","mtimeNs","size"].every(k=>s[k]===a[k]),raw=b.subarray(0,n);
   need(BigInt(n)===a.size&&same(fs.fstatSync(fd,{bigint:true}))&&same(fs.lstatSync(file,{bigint:true}))&&sha(raw)===pin,"Native source changed");return raw;
  }finally{fs.closeSync(fd);}
 }
 pinned(profile.node,profile.nodeSha256,256*1024**2);
 const manifest=JSON.parse(pinned(profile.nativeRoot+"/review-pending-source-manifest.json",profile.sourceBinding.sourceManifestSha256,2*1024**2));
 need(manifest.sourceCommit===profile.sourceBinding.sourceCommit&&manifest.sourceTree===profile.sourceBinding.sourceTree&&manifest.dependencySha256===profile.sourceBinding.dependencySha256,"Native full source identity differs");
 for(const [name,pin] of Object.entries(manifest.verifier)){
  need(/^(server|src|deploy)\//u.test(name)&&path.normalize(name)===name&&!name.split("/").includes(".."),"Unbounded source member");
  const raw=pinned(stage+"/"+name,pin,4*1024**2);if(/\.m?js$/u.test(name))seen.set(pathToFileURL(stage+"/"+name).href,raw);
 }
 for(const [name,pin] of Object.entries(pins))seen.set(pathToFileURL(directory+"/"+name).href,pinned(directory+"/"+name,pin,4*1024**2));
 const replay=stage+"/deploy/amo-expanded-liquidity-replay/";
 if(action!=="inspect")seen.set(pathToFileURL(replay+"preflight.mjs").href,seen.get(pathToFileURL(directory+"/production-preflight.mjs").href));
 if(action!=="inspect")seen.set(pathToFileURL(replay+"qualify.mjs").href,seen.get(pathToFileURL(directory+"/production-qualify.mjs").href));
 const loader=registerHooks({load(url,ctx,next){
  if(seen.has(url))return {format:"module",source:seen.get(url),shortCircuit:true};
  need(!/\.m?js(?:[?#]|$)/u.test(url)||(!url.startsWith(pathToFileURL(directory+"/").href)&&!url.startsWith(pathToFileURL(stage+"/deploy/").href)&&!url.startsWith(pathToFileURL(stage+"/server/").href)),"Unpinned operational source dependency");
  return next(url,ctx);
 }});
 try{
  const mod=await import(pathToFileURL(directory+(action==="inspect"?"/inspect-native.mjs":"/native.mjs")).href),args=process.argv.slice(2);
  need(args.length===(["qualify","inspect","capacity"].includes(action)?2:3)&&/^[a-f0-9]{32}$/u.test(args[0])&&args.slice(1).every(x=>/^[a-f0-9]{64}$/u.test(x)),"Exact protected lookup arguments required");
  const result=await(action==="qualify"?mod.runProductionQualifier(...args,nodeRuntimeSha256):action==="inspect"?mod.runProductionInspection(...args):action==="capacity"?mod.runProductionCapacity(...args,nodeRuntimeSha256):action==="publish"?mod.runProductionWriter(...args):action==="original"?mod.runProductionOriginal(...args):mod.runProductionReconciliation(...args));
  console.log(JSON.stringify(result));
 }finally{loader.deregister();}
}
