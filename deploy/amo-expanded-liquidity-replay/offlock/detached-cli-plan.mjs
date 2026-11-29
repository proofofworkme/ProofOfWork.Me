/** Source-bound on-host detached admission. No service or database actions here. */
const H=/^[a-f0-9]{64}$/u, G=/^[a-f0-9]{40}$/u, I=/^[a-f0-9]{32}$/u;
const hex=(v,r=H)=>typeof v==="string"&&r.test(v);
function ck(v,m){if(!v)throw Error("detached command plan: "+m);}
export function detachedCommandPlan(x,{mode,sourceSha,qualificationSha,holdSha},q,now=Date.now()){
 const fields=["format","mode","sourceCommit","sourceTree","sourceManifestSha256","qualificationSha256","searchHoldSha256",
   "stageRoot","stageManifestSha256","authorizationEvidenceSha256","notBeforeMs","notAfterMs","historical"];
 ck(x&&Object.keys(x).sort().join(",")===[...fields].sort().join(",")&&
   x.format==="pow-amo-detached-command-plan-v1"&&x.mode===mode&&["rehearse","publish","verify"].includes(mode) &&
   hex(x.sourceCommit,G)&&hex(x.sourceTree,G)&&x.sourceCommit===q?.sourceBinding?.sourceCommit&&x.sourceTree===q.sourceBinding.sourceTree&&
   hex(x.sourceManifestSha256)&&x.sourceManifestSha256===sourceSha&&x.sourceManifestSha256===q.sourceBinding.sourceManifestSha256&&
   hex(x.qualificationSha256)&&x.qualificationSha256===qualificationSha&&hex(x.searchHoldSha256)&&x.searchHoldSha256===holdSha&&
   hex(x.stageManifestSha256)&&hex(x.authorizationEvidenceSha256)&&
   typeof x.stageRoot==="string"&&/^\/data\/proofofwork-release-backups\/amo-expanded-[a-f0-9]{12}-[0-9]{8}T[0-9]{6}Z-scoped$/u.test(x.stageRoot),
   "exact source, hold, and protected stage required");
 ck(Number.isSafeInteger(now)&&Number.isSafeInteger(x.notBeforeMs)&&Number.isSafeInteger(x.notAfterMs)&&
    x.notBeforeMs<=now&&now<x.notAfterMs&&x.notAfterMs-x.notBeforeMs<=6*3600_000,"sealed detached plan not current");
 if(x.historical!==null){
  const p=x.historical;
  ck(p&&Object.keys(p).sort().join(",")==="invocationId,qualification,qualificationSha256,slot,sourceManifestSha256,unit"&&
     hex(p.qualificationSha256)&&p.qualificationSha256!==qualificationSha&&hex(p.sourceManifestSha256)&&hex(p.invocationId,I)&&
     typeof p.unit==="string"&&/^proofofwork-amo-native-replay-[a-f0-9]{8}\.service$/u.test(p.unit)&&
     Number.isInteger(p.slot)&&p.slot>=1&&p.slot<=999&&typeof p.qualification==="string"&&
     new RegExp("^/var/lib/proofofwork/amo-standby/native-replay-"+p.unit.match(/-([a-f0-9]{8})\.service$/u)[1]+
       "-[0-9]{8}/qualification-"+p.slot+"[.]json$","u").test(p.qualification),"invalid historical staging parent");
 }
 return x;
}
