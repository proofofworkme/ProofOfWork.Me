/** Actual production owner/qualifier binding. No caller-supplied authority ports. */
import fs from "node:fs";
import {isDeepStrictEqual as equal} from "node:util";
import {createHash} from "node:crypto";
import {PROFILE} from "./profile.mjs";
import {protectedBytes,manager,processState,owns,verifySource,pinnedSource} from "./authority.mjs";
const h=x=>typeof x==="string"&&/^[a-f0-9]{64}$/u.test(x),inv=x=>typeof x==="string"&&/^[a-f0-9]{32}$/u.test(x);
const sha=b=>createHash("sha256").update(b).digest("hex");
const stable=x=>x&&typeof x==="object"?Array.isArray(x)?x.map(stable):Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const canonical=x=>Buffer.from(JSON.stringify(stable(x))+"\n");
function need(ok,why){if(!ok)throw Error("Production qualifier owner: "+why);}
export const openQualificationOwner=(ownerInvocationId,requestSha256)=>openPrePermitOwner(ownerInvocationId,requestSha256,"qualify");
export const openCapacityOwner=(ownerInvocationId,requestSha256)=>openPrePermitOwner(ownerInvocationId,requestSha256,"capacity");
function openPrePermitOwner(ownerInvocationId,requestSha256,action){
 need(inv(ownerInvocationId)&&h(requestSha256),"exact qualifier lookup required");
 const folder=PROFILE.nativeRoot+"/production-owner-"+ownerInvocationId,requestPath=folder+(action==="qualify"?"/production-qualifier-request.json":"/production-capacity-request.json");
 const raw=protectedBytes(requestPath,requestSha256,65536,{privateFile:true}),scope=JSON.parse(raw);
 const fields=["format","releaseId","sourceBinding","owner","tip","holdSha256","ownerAuthoritySha256","nodeRuntimeSha256","endMonotonicNs","restorationByMs","publicationAuthority"];
 if(action==="capacity")fields.push("qualificationSha256","tail");
 const owner=scope.owner;
 need(raw.equals(canonical(scope))&&equal(Object.keys(scope).sort(),fields.sort())&&scope.format===(action==="qualify"?"pow-amo-production-qualification-request-v1":"pow-amo-production-capacity-request-v1")&&
  scope.publicationAuthority===false&&scope.releaseId===PROFILE.releaseId&&equal(scope.sourceBinding,PROFILE.sourceBinding)&&
  owner&&equal(Object.keys(owner).sort(),["attempt","bootId","supervisorInvocationId","supervisorPid","supervisorSha256","supervisorStartTicks"])&&
  /^amo-250k-[a-z0-9-]{1,16}$/u.test(owner.attempt)&&owner.supervisorInvocationId===ownerInvocationId&&owner.bootId===PROFILE.bootId&&h(owner.supervisorSha256)&&
  [owner.supervisorPid,owner.supervisorStartTicks].every(v=>typeof v==="string"&&/^[1-9][0-9]*$/u.test(v))&&
  h(scope.holdSha256)&&h(scope.ownerAuthoritySha256)&&h(scope.nodeRuntimeSha256)&&typeof scope.endMonotonicNs==="string"&&/^[1-9][0-9]*$/u.test(scope.endMonotonicNs)&&
  Number.isSafeInteger(scope.restorationByMs)&&scope.restorationByMs>Date.now(),"protected production qualifier request differs");
 if(action==="capacity")need(h(scope.qualificationSha256)&&(scope.tail===null||(scope.tail&&equal(Object.keys(scope.tail).sort(),["capsulePath","capsuleSha256","planSha256"])&&h(scope.tail.planSha256)&&h(scope.tail.capsuleSha256)&&typeof scope.tail.capsulePath==="string")),"exact capacity proof selectors required");
 const end=BigInt(scope.endMonotonicNs),start=process.hrtime.bigint(),wall=Date.now();
 need(end>start&&end-start<=(action==="qualify"?3900n:900n)*1000000000n,"finite production qualifier interval required");
 const unit="proofofwork-amo-production-"+action+"-"+PROFILE.sourceBinding.sourceCommit.slice(0,8)+"-"+owner.attempt+".service";
 let fixed;
 async function verify(){
  need(process.getuid()===0&&process.getgid()===0&&process.execPath===PROFILE.node&&process.execArgv.length===0&&
   fs.realpathSync("/proc/self/exe")===PROFILE.node&&process.hrtime.bigint()<end&&Date.now()<scope.restorationByMs&&
   Math.abs((Date.now()-wall)-Number(process.hrtime.bigint()-start)/1e6)<=2000,"production qualifier process or finite deadline differs");
  pinnedSource(PROFILE.node,PROFILE.nodeSha256,256*1024**2);verifySource();
  need(protectedBytes(requestPath,requestSha256,65536,{privateFile:true}).equals(raw),"production qualifier request changed");
  const boot=fs.readFileSync("/proc/sys/kernel/random/boot_id","utf8").trim().replaceAll("-","");need(boot===owner.bootId,"production qualifier boot changed");
  const window=JSON.parse(protectedBytes(PROFILE.nativeRoot+"/production-owner-window-"+owner.attempt+".json",scope.ownerAuthoritySha256,65536,{privateFile:true}));
  need(window.format==="pow-amo-production-owner-window-v1"&&window.mode==="publish"&&window.rehearsalOnly===false&&window.publicationAuthority===true&&
   window.releaseId===PROFILE.releaseId&&window.sourceManifestSha256===PROFILE.sourceBinding.sourceManifestSha256&&window.attempt===owner.attempt&&
   window.supervisorSha256===owner.supervisorSha256&&window.notBeforeMs<=Date.now()&&Date.now()<window.notAfterMs&&scope.restorationByMs<=window.notAfterMs,
   "original production approval differs");
  const consumed=JSON.parse(protectedBytes(PROFILE.nativeRoot+"/production-owner-window-consumed-"+owner.attempt+".json",undefined,65536,{privateFile:true}));
  need(equal(consumed,{authorizationSha256:scope.ownerAuthoritySha256,attempt:owner.attempt,invocation:ownerInvocationId,
   planSha256:window.phasePlanSha256,publicationAuthority:false}),"production owner window is not consumed exactly once");
  const o=manager(PROFILE.ownerUnit),child=manager(unit);
  need(o.ActiveState==="active"&&o.SubState==="running"&&o.MainPID===owner.supervisorPid&&o.InvocationID===ownerInvocationId&&
   o.ControlGroup==="/system.slice/"+PROFILE.ownerUnit&&fs.realpathSync("/proc/"+owner.supervisorPid+"/exe")===fs.realpathSync("/usr/bin/python3"),"actual production owner process differs");
  const argv=fs.readFileSync("/proc/"+owner.supervisorPid+"/cmdline").toString().split("\0");argv.pop();
  need(equal(argv.slice(0,4),["/usr/bin/python3","-I","-B",PROFILE.ownerEntry])&&processState(owner.supervisorPid,PROFILE.ownerUnit,argv)===owner.supervisorStartTicks,"production owner start differs");
  protectedBytes(PROFILE.ownerEntry,owner.supervisorSha256,2*1024**2);
  need(child.ActiveState==="active"&&child.SubState==="running"&&child.MainPID===String(process.pid)&&inv(child.InvocationID)&&
   child.InvocationID!==ownerInvocationId&&child.InvocationID===process.env.INVOCATION_ID&&child.ControlGroup==="/system.slice/"+unit,"actual production qualifier child differs");
  const childStart=processState(String(process.pid),unit,[PROFILE.node,PROFILE.packageRoot+"/"+action+"-entry.mjs",ownerInvocationId,requestSha256]);
  protectedBytes("/run/proofofwork-search-release.hold",scope.holdSha256,65536,{privateFile:true});
  const held=fs.lstatSync("/run/proofofwork-search-release.hold",{bigint:true});
  const records=fs.readFileSync("/proc/locks","utf8"),locks=[owns(records,"/run/proofofwork-audit29-ops.lock",owner.supervisorPid,"WRITE"),
   owns(records,folder+"/supervisor.lock",owner.supervisorPid,"WRITE"),
   owns(records,"/data/proofofwork-postgres-backups/logical/.proofofwork-postgres-logical-backup.lock",owner.supervisorPid,"READ")];
  const observed={childStart,childInvocation:child.InvocationID,hold:[held.dev,held.ino,held.ctimeNs,held.size].map(String),locks};
  need(!fixed||equal(fixed,observed),"production qualifier parent/hold custody changed");fixed=observed;
  for(const name of ["production-writer-permit.json","production-writer-claim.json"]){need(!fs.existsSync(folder+"/"+name),"writer material exists before qualification");}
  return true;
 }
 return Object.freeze({scope,folder,requestSha256,verify,async reopen(){pinnedSource(PROFILE.node,PROFILE.nodeSha256,256*1024**2,{},true);verifySource(true);return verify();},deadline(){need(process.hrtime.bigint()<end,"production qualifier deadline expired");},
  flatScope:{...owner,tip:scope.tip,holdSha256:scope.holdSha256,authorizationSha256:scope.ownerAuthoritySha256,releaseId:scope.releaseId,
   sourceManifestSha256:PROFILE.sourceBinding.sourceManifestSha256,endMonotonicNs:scope.endMonotonicNs,restorationByMs:scope.restorationByMs,publicationAuthority:false}});
}

/** Completed producer readback under the still-active owner, never a new authority. */
export async function inspectProductionOwner(ownerInvocationId,q,qualificationSha256){
 need(inv(ownerInvocationId)&&h(qualificationSha256),"exact production inspection identity required");
 const folder=PROFILE.nativeRoot+"/production-owner-"+ownerInvocationId;
 const claim=JSON.parse(protectedBytes(folder+"/production-qualifier-child.json",undefined,65536,{privateFile:true}));
 need(equal(Object.keys(claim).sort(),["format","ownerInvocationId","publicationAuthority","qualifierInvocationId","requestSha256"])&&
  claim.format==="pow-amo-production-qualifier-claim-v1"&&claim.ownerInvocationId===ownerInvocationId&&claim.publicationAuthority===false&&
  inv(claim.qualifierInvocationId)&&claim.qualifierInvocationId!==ownerInvocationId&&h(claim.requestSha256),"actual production qualifier claim differs");
 const raw=protectedBytes(folder+"/production-qualifier-request.json",claim.requestSha256,65536,{privateFile:true}),scope=JSON.parse(raw),owner=scope.owner;
 need(raw.equals(canonical(scope))&&scope.format==="pow-amo-production-qualification-request-v1"&&scope.publicationAuthority===false&&
  equal(scope.sourceBinding,PROFILE.sourceBinding)&&scope.releaseId===PROFILE.releaseId&&scope.ownerAuthoritySha256===q.ownerAuthoritySha256&&scope.holdSha256===q.holdSha256&&
  equal(scope.tip,q.tip)&&owner?.attempt===q.attempt&&owner.supervisorInvocationId===ownerInvocationId&&owner.bootId===PROFILE.bootId&&h(owner.supervisorSha256)&&
  [owner.supervisorPid,owner.supervisorStartTicks].every(v=>typeof v==="string"&&/^[1-9][0-9]*$/u.test(v)),"original production qualification request differs");
 const window=JSON.parse(protectedBytes(PROFILE.nativeRoot+"/production-owner-window-"+q.attempt+".json",q.ownerAuthoritySha256,65536,{privateFile:true}));
 need(window.format==="pow-amo-production-owner-window-v1"&&window.mode==="publish"&&window.publicationAuthority===true&&window.rehearsalOnly===false&&
  window.releaseId===PROFILE.releaseId&&window.sourceManifestSha256===PROFILE.sourceBinding.sourceManifestSha256&&window.supervisorSha256===owner.supervisorSha256&&
  window.notBeforeMs<=Date.now()&&Date.now()<window.notAfterMs,"original production inspection window expired or changed");
 const consumed=JSON.parse(protectedBytes(PROFILE.nativeRoot+"/production-owner-window-consumed-"+q.attempt+".json",undefined,65536,{privateFile:true}));
 need(equal(consumed,{authorizationSha256:q.ownerAuthoritySha256,attempt:q.attempt,invocation:ownerInvocationId,planSha256:window.phasePlanSha256,publicationAuthority:false}),"original owner claim differs");
 const observed=manager(PROFILE.ownerUnit),argv=fs.readFileSync("/proc/"+owner.supervisorPid+"/cmdline").toString().split("\0");need(argv.pop()==="","invalid owner command");
 need(observed.ActiveState==="active"&&observed.SubState==="running"&&observed.MainPID===owner.supervisorPid&&observed.InvocationID===ownerInvocationId&&
  fs.realpathSync("/proc/"+owner.supervisorPid+"/exe")===fs.realpathSync("/usr/bin/python3")&&equal(argv.slice(0,4),["/usr/bin/python3","-I","-B",PROFILE.ownerEntry])&&
  processState(owner.supervisorPid,PROFILE.ownerUnit,argv)===owner.supervisorStartTicks,"actual production inspection owner changed");
 protectedBytes(PROFILE.ownerEntry,owner.supervisorSha256,2*1024**2);protectedBytes("/run/proofofwork-search-release.hold",q.holdSha256,65536,{privateFile:true});
 need(fs.readFileSync("/proc/sys/kernel/random/boot_id","utf8").trim().replaceAll("-","")===PROFILE.bootId,"production inspection boot differs");
 const locks=fs.readFileSync("/proc/locks","utf8");owns(locks,"/run/proofofwork-audit29-ops.lock",owner.supervisorPid,"WRITE");
 owns(locks,folder+"/supervisor.lock",owner.supervisorPid,"WRITE");owns(locks,"/data/proofofwork-postgres-backups/logical/.proofofwork-postgres-logical-backup.lock",owner.supervisorPid,"READ");
 verifySource();return {owner,qualifierInvocationId:claim.qualifierInvocationId,qualificationSha256,ownerAuthoritySha256:q.ownerAuthoritySha256,holdSha256:q.holdSha256,tip:q.tip};
}
