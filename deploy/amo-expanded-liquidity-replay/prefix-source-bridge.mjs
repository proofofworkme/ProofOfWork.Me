import { isDeepStrictEqual as equal } from "node:util";
import { createHash } from "node:crypto";
const envelope = "work-amo-expanded-liquidity-replay-sources-v1";
const sha256 = value=>createHash("sha256").update(value).digest("hex");
const sha = value=>typeof value==="string" && /^[a-f0-9]{64}$/u.test(value);
const rev = value=>typeof value==="string" && /^[a-f0-9]{40}$/u.test(value);
function check(condition,reason) {
  if(!condition) throw new Error("AMO prefix source bridge: "+reason);
}
function digestRows(files,field) {
  return sha256(JSON.stringify(Object.entries(files).map(([name,row])=>[name,row[field]])));
}
function checkBinding(bytes,binding) {
  check(Buffer.isBuffer(bytes) && bytes.length>0 && bytes.length<=2*1024**2 &&
    sha(binding?.sourceManifestSha256) && sha256(bytes) === binding.sourceManifestSha256,"manifest digest differs");
  const m=JSON.parse(bytes.toString("utf8"));
  check(m?.format===envelope && rev(m.sourceCommit) && rev(m.sourceTree) &&
    m.sourceCommit===binding.sourceCommit && m.sourceTree===binding.sourceTree &&
    m.baselineCommit===binding.baselineCommit && sha(m.dependencySha256) && m.dependencySha256===binding.dependencySha256 &&
    m.files && Object.keys(m.files).length>0 && Object.keys(m.verifier??{}).length>0 &&
    digestRows(m.files,"active")===binding.baselineSourceSha256 &&
    digestRows(m.files,"composed")===binding.candidateSourceSha256,"manifest source binding differs");
  return m;
}

// Both manifests and the successful invocation must already be independently
// pinned by a reviewed on-host custody wrapper. Treat this as structural proof,
// not privilege to accept a different engine or to change the historical q.
export async function verifyPrefixSourceBridge({priorBinding,currentBinding,priorManifestBytes,currentManifestBytes,
  qualificationSha256,historicalSuccess,observedInvocation,expectedInvocation,reviewedVerifierChanges,checkDescendant,verifyDependencyEquivalence}) {
  const old=checkBinding(priorManifestBytes,priorBinding), next=checkBinding(currentManifestBytes,currentBinding);
  check(/^[a-f0-9]{32}$/u.test(expectedInvocation) && observedInvocation===expectedInvocation &&
    sha(qualificationSha256) && historicalSuccess?.qualified===true && historicalSuccess.receiptSha256===qualificationSha256,
    "completed prior invocation does not attest this receipt");
  check(old.baselineCommit===next.baselineCommit && old.activeRoot===next.activeRoot &&
    equal(old.files,next.files) && (old.dependencySha256===next.dependencySha256 ||
      typeof verifyDependencyEquivalence==="function" && await verifyDependencyEquivalence(old,next)===true) &&
    priorBinding.baselineSourceSha256===currentBinding.baselineSourceSha256 &&
    priorBinding.candidateSourceSha256===currentBinding.candidateSourceSha256,"engine or dependency closure changed");
  check(Array.isArray(reviewedVerifierChanges) && reviewedVerifierChanges.every(x=>typeof x==="string" && x.length>0) &&
    new Set(reviewedVerifierChanges).size===reviewedVerifierChanges.length,"explicit reviewed changes required");
  const keys=[...new Set([...Object.keys(old.verifier),...Object.keys(next.verifier)])].sort();
  check(keys.every(k=>(old.verifier[k]===undefined || sha(old.verifier[k])) && (next.verifier[k]===undefined || sha(next.verifier[k]))),
    "bad verifier inventory");
  const changed=keys.filter(k=>old.verifier[k]!==next.verifier[k]);
  check(equal(changed,[...reviewedVerifierChanges].sort()) && changed.every(k=>Object.hasOwn(next.verifier,k)),
    "unexpected verifier helper changes");
  check(typeof checkDescendant==="function" && await checkDescendant(old.sourceCommit,next.sourceCommit)===true,
    "source successor is not the verified descendant");
  return true;
}
