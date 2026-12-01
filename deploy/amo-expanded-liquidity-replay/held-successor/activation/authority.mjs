/** Native-only one-use publication authority; never reconstructed from receipt flags. */
import fs from "node:fs";
import path from "node:path";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {isDeepStrictEqual as equal} from "node:util";
import {verifyCandidatePrewrite,verifyCandidateGeneration} from "./candidate-generation.mjs";
import {readResourceHeadroom,validateResourceHeadroom} from "./physical-capacity.mjs";
import {PROFILE} from "./profile.mjs";
import {validateProductionPermit,bindProductionPermit,validateProductionCapacity,validateProductionSourceManifest,validateProductionRuntimeInstallation,MAX_PRODUCTION_RUNTIME_PLAN_BYTES,readProductionRuntimePlan} from "./contracts.mjs";
const sha=b=>createHash("sha256").update(b).digest("hex");
const h=x=>typeof x==="string"&&/^[a-f0-9]{64}$/u.test(x);
const inv=x=>typeof x==="string"&&/^[a-f0-9]{32}$/u.test(x);
const known=new WeakSet(),sourceFiles=new Map();
const OPS="/run/proofofwork-audit29-ops.lock",BACKUP="/data/proofofwork-postgres-backups/logical/.proofofwork-postgres-logical-backup.lock";
const STOP=["proofofwork-api-wg.socket","proofofwork-api-wg.service","proofofwork-indexer-worker.service","proofofwork-api.service","proofofwork-search-index.service","proofofwork-search-index.timer"];
const stable=x=>x&&typeof x==="object"?Array.isArray(x)?x.map(stable):Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const canonical=x=>Buffer.from(JSON.stringify(stable(x))+"\n");
function need(ok,why){if(!ok)throw Error("AMO native production authority: "+why);}
function identity(s){return [s.dev,s.ino,s.mode,s.uid,s.gid,s.nlink,s.size,s.ctimeNs,s.mtimeNs].map(String);}
export function protectedBytes(file,pin,limit=65536,{stage=false,privateFile=false}={}){
 need(path.isAbsolute(file)&&path.normalize(file)===file&&fs.realpathSync(file)===file,"noncanonical protected source path");
 for(let p=path.dirname(file);;p=path.dirname(p)){
  const s=fs.lstatSync(p);need(s.isDirectory()&&s.uid===0&&!(s.mode&0o022),"unprotected native parent");if(path.dirname(p)===p)break;
 }
 const st=fs.lstatSync(file,{bigint:true}),gid=stage?986n:0n;
 need(st.isFile()&&st.uid===0n&&st.gid===gid&&st.nlink===1n&&!(st.mode&0o022n)&&st.size>0n&&st.size<=BigInt(limit)&&
  (!privateFile||(st.mode&0o7777n)===0o600n),"native source or receipt custody differs");
 const fd=fs.openSync(file,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK|fs.constants.O_NOATIME);
 try{need(equal(identity(fs.fstatSync(fd,{bigint:true})),identity(st)),"native file changed before read");
  const buffer=Buffer.alloc(Number(st.size)+1);let n=0;
  for(let read;n<buffer.length&&(read=fs.readSync(fd,buffer,n,buffer.length-n,null))>0;)n+=read;
  const raw=buffer.subarray(0,n);need(raw.length===Number(st.size)&&equal(identity(fs.fstatSync(fd,{bigint:true})),identity(st))&&
   equal(identity(fs.lstatSync(file,{bigint:true})),identity(st))&&(!pin||h(pin)&&sha(raw)===pin),"native file bytes or identity changed");return raw;
 }finally{fs.closeSync(fd);}
}
// Per-process authenticated immutable source: large byte scans occur at opening and terminal.
export function pinnedSource(file,pin,limit,options={},full=false){
 const prior=sourceFiles.get(file),key=JSON.stringify([pin,limit,options]);
 if(!prior||full){const bytes=protectedBytes(file,pin,limit,options),id=identity(fs.lstatSync(file,{bigint:true}));
  need(!prior||(prior.key===key&&equal(prior.id,id)),"source identity changed across phase boundary");sourceFiles.set(file,{key,id,bytes});return bytes;}
 need(prior.key===key&&fs.realpathSync(file)===file&&equal(prior.id,identity(fs.lstatSync(file,{bigint:true}))),"authenticated source identity changed");
 return prior.bytes;
}
function document(file,pin){const raw=protectedBytes(file,pin,65536,{privateFile:true}),d=JSON.parse(raw);need(raw.equals(canonical(d)),"noncanonical production document");return d;}
function command(cmd,args,limit=16384){return execFileSync(cmd,args,{encoding:"utf8",timeout:4000,maxBuffer:limit,env:{PATH:"/usr/bin:/bin",LC_ALL:"C",TZ:"UTC"}});}
export function manager(unit){const keys=["Id","ActiveState","SubState","InvocationID",...(unit.endsWith(".service")?["MainPID","ControlGroup"]:unit.endsWith(".socket")?["ControlGroup"]:[])];
 const rows=command("/usr/bin/systemctl",["show",unit,"--property="+keys.join(",")]).trim().split("\n").map(line=>{const i=line.indexOf("=");need(i>0,"invalid PID1 response");return [line.slice(0,i),line.slice(i+1)];});
 need(rows.length===keys.length&&new Set(rows.map(r=>r[0])).size===keys.length,"ambiguous PID1 response");
 const p=Object.fromEntries(rows);need(equal(Object.keys(p).sort(),keys.sort())&&p.Id===unit,"PID1 unit differs");return p;}
export function processState(pid,unit,argv){
 const base="/proc/"+pid,raw=fs.readFileSync(base+"/stat","utf8"),stat=raw.slice(raw.lastIndexOf(")")+1).trim().split(/\s+/u),
  status=fs.readFileSync(base+"/status","utf8");
 need(!["Z","X"].includes(stat[0])&&/^Uid:\s+0\s+0\s+0\s+0$/mu.test(status)&&/^Gid:\s+0\s+0\s+0\s+0$/mu.test(status)&&
  fs.readFileSync(base+"/cgroup","utf8").trim()==="0::/system.slice/"+unit,"production process principal or cgroup changed");
 const actual=fs.readFileSync(base+"/cmdline").toString().split("\0");need(actual.pop()===""&&equal(actual,argv),"production command line differs");return stat[19];
}
export function owns(records,file,pid,mode){const s=fs.lstatSync(file);need(s.isFile()&&s.nlink===1&&(s.mode&0o7777)===0o600,"production lock custody changed");
 if(file===BACKUP)need(s.dev===64514&&s.ino===7471419&&s.uid===108&&s.gid===112,"original backup lock differs");
 else need(s.uid===0&&s.gid===0,"production lock principal differs");
 const major=(BigInt(s.dev)>>8n)&4095n,minor=(BigInt(s.dev)&255n)|((BigInt(s.dev)>>12n)&0xfffff00n);
 const found=records.split("\n").map(line=>line.trim().split(/\s+/u)).filter(r=>r.length===8&&r[1]==="FLOCK"&&r[2]==="ADVISORY"&&r[6]==="0"&&r[7]==="EOF")
  .filter(r=>{const id=r[5].split(":");return id.length===3&&BigInt("0x"+id[0])===major&&BigInt("0x"+id[1])===minor&&BigInt(id[2])===BigInt(s.ino);});
 need(mode==="WRITE"?found.length===1&&found[0][3]===mode&&found[0][4]===pid:found.some(r=>r[3]===mode&&r[4]===pid)&&found.every(r=>r[3]===mode),"original owner kernel lock absent");
 return [s.dev,s.ino,s.uid,s.gid,s.mode,s.ctimeMs];
}
export function verifySource(full=false){
 const raw=pinnedSource(PROFILE.nativeRoot+"/review-pending-source-manifest.json",PROFILE.sourceBinding.sourceManifestSha256,2*1024**2,{},full),m=validateProductionSourceManifest(JSON.parse(raw),PROFILE);
 for(const [name,pin] of Object.entries(m.verifier)){
  need(/^(deploy|server|src)\//u.test(name)&&path.normalize(name)===name&&!name.split("/").includes(".."),"unbounded production source inventory");
  pinnedSource(PROFILE.stageRoot+"/"+name,pin,4*1024**2,{stage:true},full);
 }
 return true;
}
export function openProductionAuthority({ownerInvocationId,permitSha256,action,requestSha256}){
 need(inv(ownerInvocationId)&&h(permitSha256)&&h(requestSha256)&&["publish","verify","original"].includes(action),"exact native publication lookup required");
 const folder=PROFILE.nativeRoot+"/production-owner-"+ownerInvocationId,file=folder+"/production-writer-permit.json";
 const initial=protectedBytes(file,permitSha256,65536,{privateFile:true}),permit=JSON.parse(initial);need(initial.equals(canonical(permit)),"noncanonical production permit");
 validateProductionPermit(permit,PROFILE,action==="publish"?Date.now():permit.notBeforeMs);
 need(permit.owner.supervisorInvocationId===ownerInvocationId,"owner scope differs");
 const unit="proofofwork-amo-production-"+(action==="publish"?"publish":action==="original"?"original":"reconcile")+"-"+PROFILE.sourceBinding.sourceCommit.slice(0,8)+"-"+permit.owner.attempt+".service";
 const entry=PROFILE.packageRoot+"/"+(action==="publish"?"publish-entry.mjs":action==="original"?"original-entry.mjs":"reconcile-entry.mjs");
 const argv=[PROFILE.node,entry,ownerInvocationId,permitSha256,requestSha256];
 const owner=permit.owner,origin=process.hrtime.bigint(),wall=Date.now();let heldIdentity,lockIdentities,retainedIdentities,runtimePlan,claimed=false,seen;
 const verify=async()=>{
  need(process.getuid()===0&&process.getgid()===0&&process.execPath===PROFILE.node&&process.execArgv.length===0&&
   command("/usr/bin/hostname",["-s"]).trim()==="pow-bitcoin-01"&&fs.realpathSync("/proc/self/exe")===PROFILE.node,"wrong native production process");
  need(Date.now()<permit.restorationByMs&&Math.abs((Date.now()-wall)-Number(process.hrtime.bigint()-origin)/1e6)<=2000,"production clock or restoration reserve changed");
  if(action==="publish")validateProductionPermit(permit,PROFILE);
  need(equal(document(file,permitSha256),permit),"production permit changed");
  const request=document(folder+"/production-"+(action==="publish"?"writer":action==="original"?"original":"reconcile")+"-request.json",requestSha256);
  need(equal(request,{format:action==="publish"?"pow-amo-production-writer-request-v1":action==="original"?"pow-amo-production-original-request-v1":"pow-amo-production-reconcile-request-v1",
    ownerInvocationId,permitSha256,sourceManifestSha256:PROFILE.sourceBinding.sourceManifestSha256,publicationAuthority:false}),
    "actual protected production request differs");
  pinnedSource(PROFILE.node,PROFILE.nodeSha256,256*1024**2);verifySource();
  const boot=fs.readFileSync("/proc/sys/kernel/random/boot_id","utf8").trim().replaceAll("-","");need(boot===PROFILE.bootId&&boot===owner.bootId,"production boot differs");
  const window=document(PROFILE.nativeRoot+"/production-owner-window-"+owner.attempt+".json",permit.ownerAuthoritySha256);
  need(window.format==="pow-amo-production-owner-window-v1"&&window.mode==="publish"&&window.rehearsalOnly===false&&window.publicationAuthority===true&&
   window.releaseId===PROFILE.releaseId&&window.sourceManifestSha256===PROFILE.sourceBinding.sourceManifestSha256&&window.supervisorSha256===owner.supervisorSha256&&
   window.attempt===owner.attempt&&window.notBeforeMs<=Date.now()&&Date.now()<window.notAfterMs&&permit.restorationByMs<=window.notAfterMs,"original production owner window differs");
  need(window.rehearsalEvidenceSha256===permit.rehearsalEvidenceSha256,"independent prior rehearsal binding differs");
  const runtime=document(folder+"/runtime-source-delta/installed.json",permit.runtimeReceiptSha256);
  const runtimePlanBytes=pinnedSource(folder+"/runtime-source-delta/plan.json",window.runtimePlanSha256,MAX_PRODUCTION_RUNTIME_PLAN_BYTES,{privateFile:true});
  if(!runtimePlan)runtimePlan=readProductionRuntimePlan(runtimePlanBytes);
  validateProductionRuntimeInstallation(runtimePlan,runtime,window,PROFILE);
  const capacity=validateProductionCapacity(document(folder+"/production-capacity.json",permit.capacitySha256),permit,PROFILE);
  if(action==="publish")validateResourceHeadroom(capacity.reservation,readResourceHeadroom(),claimed);
  need(BigInt(capacity.observedAtMonotonicNs)<=process.hrtime.bigint(),"capacity observation is in the future");
  const consumed=document(PROFILE.nativeRoot+"/production-owner-window-consumed-"+owner.attempt+".json");
  need(equal(consumed,{authorizationSha256:permit.ownerAuthoritySha256,attempt:owner.attempt,invocation:owner.supervisorInvocationId,
   planSha256:window.phasePlanSha256,publicationAuthority:false}),"production owner window is not uniquely consumed");
  const o=manager(PROFILE.ownerUnit),child=manager(unit);
  need(o.ActiveState==="active"&&o.SubState==="running"&&o.MainPID===owner.supervisorPid&&o.InvocationID===owner.supervisorInvocationId&&o.ControlGroup==="/system.slice/"+PROFILE.ownerUnit,
   "original production owner is not active");
  const ownerArgs=fs.readFileSync("/proc/"+owner.supervisorPid+"/cmdline").toString().split("\0");ownerArgs.pop();
  need(fs.realpathSync("/proc/"+owner.supervisorPid+"/exe")===fs.realpathSync("/usr/bin/python3")&&
   equal(ownerArgs.slice(0,4),["/usr/bin/python3","-I","-B",PROFILE.ownerEntry])&&processState(owner.supervisorPid,PROFILE.ownerUnit,ownerArgs)===owner.supervisorStartTicks,
   "production owner executable or birth differs");protectedBytes(PROFILE.ownerEntry,owner.supervisorSha256,2*1024**2);
  need(child.ActiveState==="active"&&child.SubState==="running"&&child.MainPID===String(process.pid)&&inv(child.InvocationID)&&
   process.env.INVOCATION_ID===child.InvocationID&&child.ControlGroup==="/system.slice/"+unit&&
   child.InvocationID!==owner.supervisorInvocationId&&child.InvocationID!==permit.qualifierInvocationId,"actual production child differs");
  const birth=processState(String(process.pid),unit,argv),current={unit,invocation:child.InvocationID,pid:child.MainPID,birth};need(!seen||equal(seen,current),"production child instance changed");seen=current;
  protectedBytes("/run/proofofwork-search-release.hold",permit.holdSha256,65536,{privateFile:true});
  const hold=identity(fs.lstatSync("/run/proofofwork-search-release.hold",{bigint:true}));need(!heldIdentity||equal(heldIdentity,hold),"production hold inode changed");heldIdentity=hold;
  for(const u of STOP){const row=manager(u);need(row.ActiveState==="inactive"&&(!u.endsWith(".service")||row.MainPID==="0"),"production service left hold");}
  const retained={};
  for(const u of ["bitcoind.service","electrs.service","postgresql@16-main.service"]){const row=manager(u);need(row.ActiveState==="active"&&/^[1-9][0-9]*$/u.test(row.MainPID)&&inv(row.InvocationID),"retained authority process stopped");retained[u]=row;}
  need(!retainedIdentities||equal(retainedIdentities,retained),"retained authority instance changed");retainedIdentities=retained;
  const records=fs.readFileSync("/proc/locks","utf8"),locks=[owns(records,OPS,owner.supervisorPid,"WRITE"),owns(records,folder+"/supervisor.lock",owner.supervisorPid,"WRITE"),owns(records,BACKUP,owner.supervisorPid,"READ")];
  need(!lockIdentities||equal(lockIdentities,locks),"production coordination inode changed");lockIdentities=locks;return true;
 };
 const authority=Object.freeze({permit,action,verify,async recordTransaction(client,q,proof){
  need(action==="publish"&&claimed,"actual one-use writer must claim before transaction provenance");await verify();
  const {rows}=await client.query("SELECT pg_current_xact_id()::text AS xid,pg_backend_pid() AS pid,current_database() AS db,(SELECT system_identifier::text FROM pg_control_system()) AS system,current_user AS role,current_setting('transaction_read_only') AS readonly,(extract(epoch FROM pg_postmaster_start_time())*1000000)::numeric::text AS postmaster,(SELECT (extract(epoch FROM backend_start)*1000000)::numeric::text FROM pg_stat_activity WHERE pid=pg_backend_pid()) AS backend_start");
  const r=rows[0];need(rows.length===1&&/^[1-9][0-9]*$/u.test(r.xid)&&BigInt(r.xid)<2n**64n&&Number.isSafeInteger(r.pid)&&r.pid>0&&r.db==="proof_indexer"&&
   r.system==="7652445986754609384"&&r.role==="postgres"&&r.readonly==="off"&&r.postmaster===q.databaseIdentity.postmasterStartedUs&&/^[1-9][0-9]*(?:\.0+)?$/u.test(r.backend_start),"actual native publication transaction differs");
  const prewrite=await verifyCandidatePrewrite(client,proof);
  const body=canonical({format:"pow-amo-production-transaction-v1",sourceBinding:PROFILE.sourceBinding,ownerInvocationId,writerInvocationId:seen.invocation,
   permitSha256,requestSha256,qualificationSha256:permit.qualificationSha256,holdSha256:permit.holdSha256,transactionId:r.xid,
   transactionEpoch:String(BigInt(r.xid)>>32n),transactionXmin:String(BigInt(r.xid)&0xffffffffn),backendPid:r.pid,backendStartedUs:r.backend_start,databaseIdentity:q.databaseIdentity,prewrite,databaseSystemIdentifier:r.system,
   publicationAuthority:false,commitProved:false});
  const file=folder+"/production-transaction.json",fd=fs.openSync(file,fs.constants.O_CREAT|fs.constants.O_EXCL|fs.constants.O_WRONLY|fs.constants.O_NOFOLLOW,0o600);
  try{fs.writeFileSync(fd,body);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
  const dir=fs.openSync(folder,fs.constants.O_RDONLY|fs.constants.O_DIRECTORY|fs.constants.O_NOFOLLOW);try{fs.fsyncSync(dir);}finally{fs.closeSync(dir);}
  need(protectedBytes(file,sha(body),65536,{privateFile:true}).equals(body),"actual transaction intent changed");await verify();return true;
 },async reopen(){pinnedSource(PROFILE.node,PROFILE.nodeSha256,256*1024**2,{},true);verifySource(true);
  const window=document(PROFILE.nativeRoot+"/production-owner-window-"+owner.attempt+".json",permit.ownerAuthoritySha256);
  pinnedSource(folder+"/runtime-source-delta/plan.json",window.runtimePlanSha256,MAX_PRODUCTION_RUNTIME_PLAN_BYTES,{privateFile:true},true);return verify();},async claim(){need(action==="publish"&&!claimed,"production permit already consumed or read-only");await verify();
  const body=canonical({format:"pow-amo-production-writer-claim-v1",permitSha256,requestSha256,writerInvocationId:seen.invocation,qualificationSha256:permit.qualificationSha256,publicationAuthority:false});
  const dir=fs.openSync(folder,fs.constants.O_RDONLY|fs.constants.O_DIRECTORY|fs.constants.O_NOFOLLOW),name=folder+"/production-writer-claim.json";
  try{const fd=fs.openSync(name,fs.constants.O_CREAT|fs.constants.O_EXCL|fs.constants.O_WRONLY|fs.constants.O_NOFOLLOW,0o600);try{fs.writeFileSync(fd,body);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}fs.fsyncSync(dir);}finally{fs.closeSync(dir);}
  need(protectedBytes(name,sha(body),65536,{privateFile:true}).equals(body),"production claim readback differs");claimed=true;await verify();return true;}});
 known.add(authority);return authority;
}
export function requireProductionAuthority(authority,q,qualificationSha256,action){
 need(known.has(authority)&&authority.action===action&&authority.permit.qualificationSha256===qualificationSha256,"actual native authority capability required");
 bindProductionPermit(authority.permit,q,PROFILE,action==="publish"?Date.now():authority.permit.notBeforeMs);return authority;
}

export async function recordProductionTransaction(authority,client,qualificationSha256,q,proof){
 need(known.has(authority)&&authority.permit.qualificationSha256===qualificationSha256,"untrusted production transaction observer");
 if(authority.action==="publish")return authority.recordTransaction(client,q,proof);
 need(authority.action==="verify","invalid production native transaction mode");return true;
}

export async function verifyProductionCandidate(authority,client,q,qualificationSha256,manifestSha256,proof){
 need(known.has(authority)&&authority.permit.qualificationSha256===qualificationSha256,"actual source-bound production verifier capability required");
 await authority.verify();const p=authority.permit,folder=PROFILE.nativeRoot+"/production-owner-"+p.owner.supervisorInvocationId;
 const transaction=document(folder+"/production-transaction.json"),claim=document(folder+"/production-writer-claim.json");
 need(transaction.ownerInvocationId===p.owner.supervisorInvocationId&&transaction.permitSha256===sha(canonical(p))&&
  transaction.writerInvocationId===claim.writerInvocationId&&transaction.requestSha256===claim.requestSha256&&transaction.permitSha256===claim.permitSha256&&
  transaction.qualificationSha256===claim.qualificationSha256,"actual independent writer transaction/claim differs");
 const result=await verifyCandidateGeneration({client,qualification:q,qualificationSha256,manifestSha256,proof,transaction,
  checkDeadline(){need(Date.now()<(authority.action==="publish"?p.notAfterMs:p.restorationByMs),"production candidate verifier deadline expired");},verifyOwner:authority.verify});
 await authority.verify();return result;
}
