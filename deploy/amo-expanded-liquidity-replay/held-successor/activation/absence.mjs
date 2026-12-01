/** Independent fixed-unit PID1/procfs/cgroup absence witness; no mutation. */
import fs from "node:fs";
import {execFileSync} from "node:child_process";
import {isDeepStrictEqual as equal} from "node:util";
import {PROFILE} from "./profile.mjs";
const need=(x,m)=>{if(!x)throw Error("Production writer absence: "+m);};
function bounded(path,limit){const fd=fs.openSync(path,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);try{const b=Buffer.alloc(limit+1);let n=0;
 for(let r;n<b.length&&(r=fs.readSync(fd,b,n,b.length-n,null))>0;)n+=r;need(n<=limit,"process identity exceeds bound");return b.subarray(0,n).toString();}finally{fs.closeSync(fd);}}
export function parseWriterManager(raw,unit){
 const keys=["Id","LoadState","ActiveState","SubState","InvocationID","MainPID","ControlGroup"],rows=raw.trimEnd().split("\n").map(x=>{const i=x.indexOf("=");need(i>0,"invalid PID1 row");return [x.slice(0,i),x.slice(i+1)];});
 need(rows.length===keys.length&&new Set(rows.map(x=>x[0])).size===keys.length,"ambiguous PID1 rows");const v=Object.fromEntries(rows);
 need(equal(Object.keys(v).sort(),keys.sort())&&v.Id===unit&&v.MainPID==="0"&&["loaded","not-found"].includes(v.LoadState)&&
  ["inactive","failed"].includes(v.ActiveState)&&["dead","failed"].includes(v.SubState)&&(!v.InvocationID||/^[a-f0-9]{32}$/u.test(v.InvocationID))&&
  ["","/system.slice/"+unit].includes(v.ControlGroup),"writer process has no terminal absence proof");return v;
}
export async function observeWriterAbsence(authority){
 need(authority.action==="original","distinct original-generation observer required");await authority.verify();
 const p=authority.permit,unit="proofofwork-amo-production-publish-"+PROFILE.sourceBinding.sourceCommit.slice(0,8)+"-"+p.owner.attempt+".service",
  entry=PROFILE.packageRoot+"/publish-entry.mjs",folder=PROFILE.nativeRoot+"/production-owner-"+p.owner.supervisorInvocationId;
 const manager=()=>parseWriterManager(execFileSync("/usr/bin/systemctl",["show",unit,"--property=Id,LoadState,ActiveState,SubState,InvocationID,MainPID,ControlGroup"],
  {encoding:"utf8",timeout:4000,maxBuffer:16384,env:{PATH:"/usr/bin:/bin",LC_ALL:"C"}}),unit);
 const initial=manager(),end=process.hrtime.bigint()+12n*1000000000n;let count=0;
 for(const pid of fs.readdirSync("/proc"))if(/^[0-9]+$/u.test(pid)){
  need(++count<=65536&&process.hrtime.bigint()<end,"process census exceeded bound");
  try{const argv=bounded("/proc/"+pid+"/cmdline",65536).split("\0"),cg=bounded("/proc/"+pid+"/cgroup",16384);
   need(!argv.includes(entry)&&!argv.some(x=>x.startsWith(folder+"/")&&x.includes("writer"))&&
    !cg.split("\n").some(x=>x.split("::")[1]==="/system.slice/"+unit||x.split("::")[1]?.startsWith("/system.slice/"+unit+"/")),"an exact writer process remains");
  }catch(e){if(!["ENOENT","ESRCH"].includes(e.code))throw e;}
 }
 const cg="/sys/fs/cgroup/system.slice/"+unit;
 if(fs.existsSync(cg)){need(!fs.readdirSync(cg,{withFileTypes:true}).some(x=>x.isDirectory()),"unexpected nested writer cgroup");need(!bounded(cg+"/cgroup.procs",65536).trim(),"writer cgroup contains processes");}
 need(equal(manager(),initial),"writer manager changed across absence census");await authority.verify();
 return {holdSha256:p.holdSha256,supervisorInvocationId:p.owner.supervisorInvocationId,exclusiveSupervisor:true,controlledUnitsDrained:true,
  writerProcessesAbsent:true,unit,manager:initial,publicationAuthority:false};
}
