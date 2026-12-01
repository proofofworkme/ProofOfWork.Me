/** Independent application and PID1 evidence for the actual fresh production producer. */
import {execFileSync} from "node:child_process";
import {isDeepStrictEqual as equal} from "node:util";
import {PROFILE} from "./profile.mjs";
const need=(ok,why)=>{if(!ok)throw Error("Production terminal: "+why);};
const success="7ad2d189f7e94e70a38c781354912448";
export function verifyProductionQualifierJournal({app,manager,permit}) {
 const unit="proofofwork-amo-production-qualify-"+PROFILE.sourceBinding.sourceCommit.slice(0,8)+"-"+permit.owner.attempt+".service";
 need(app.length===1&&manager.length===1,"exact application and PID1 terminal cardinality required");
 const a=app[0],m=manager[0],proof=JSON.parse(a.MESSAGE);
 need(a._UID==="0"&&a._SYSTEMD_UNIT===unit&&a._SYSTEMD_INVOCATION_ID===permit.qualifierInvocationId&&a._BOOT_ID===PROFILE.bootId&&
  m._UID==="0"&&m._PID==="1"&&m.UNIT===unit&&m.INVOCATION_ID===permit.qualifierInvocationId&&m._BOOT_ID===PROFILE.bootId&&
  m.MESSAGE_ID===success&&m.MESSAGE===unit+": Deactivated successfully.","actual producer identity or manager success differs");
 need(/^[0-9]+$/u.test(a.__MONOTONIC_TIMESTAMP)&&/^[0-9]+$/u.test(m.__MONOTONIC_TIMESTAMP)&&BigInt(m.__MONOTONIC_TIMESTAMP)>=BigInt(a.__MONOTONIC_TIMESTAMP),"terminal order differs");
 need(proof.phase==="production-qualification-complete"&&proof.format==="work-amo-production-qualification-v1"&&proof.qualified===true&&proof.publicationAuthority===false&&
  proof.receiptSha256===permit.qualificationSha256&&proof.ownerAuthoritySha256===permit.ownerAuthoritySha256&&proof.holdSha256===permit.holdSha256&&
  proof.ownerInvocationId===permit.owner.supervisorInvocationId&&proof.frames===permit.tip.height-PROFILE.anchorHeight&&equal(proof.tip,permit.tip),"actual fresh production qualification differs");
 return {format:"pow-amo-production-qualification-terminal-v1",qualified:true,terminalProved:true,qualificationSha256:permit.qualificationSha256,
  ownerAuthoritySha256:permit.ownerAuthoritySha256,holdSha256:permit.holdSha256,tip:permit.tip,
  terminalMonotonicNs:String(BigInt(m.__MONOTONIC_TIMESTAMP)*1000n),publicationAuthority:false};
}
export function observeProductionQualifierTerminal(permit) {
 const unit="proofofwork-amo-production-qualify-"+PROFILE.sourceBinding.sourceCommit.slice(0,8)+"-"+permit.owner.attempt+".service";
 const read=(...args)=>execFileSync("/usr/bin/journalctl",["-q","--no-pager","-o","json","_UID=0","_BOOT_ID="+PROFILE.bootId,...args],
  {encoding:"utf8",timeout:10000,maxBuffer:2*1024**2,env:{PATH:"/usr/bin:/bin",LC_ALL:"C"}}).trim().split("\n").filter(Boolean).map(JSON.parse);
 return verifyProductionQualifierJournal({permit,app:read("_SYSTEMD_UNIT="+unit,"_SYSTEMD_INVOCATION_ID="+permit.qualifierInvocationId,"--grep=production-qualification-complete"),
  manager:read("UNIT="+unit,"INVOCATION_ID="+permit.qualifierInvocationId,"_PID=1","MESSAGE_ID="+success)});
}
