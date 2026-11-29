import {createHash} from "node:crypto";
import {isDeepStrictEqual as equal} from "node:util";

export const originalQ5 = Object.freeze({
  sourceCommit:"eb1c7b45063c190b37bed1fe72f9768ad034f281",
  sourceTree:"d77abaad8dd7558b6a66c9b8151859c1fe4dc16e",
  sourceManifestSha256:"4425fc647e6dd46804262d23d16f8fbd188a7eed4fd9d49768279cd38f7f5cd0",
  qualificationSha256:"fdf300c0990f1944371c27cf7e85dbd704681c2fb20d629027ce170bf69a3bfa",
  invocation:"83620281e5dd4d73bcb1ae4bad52a073",
  height:978025,hash:"0000000000000000000048de002ed96d7d3a6df425bc354e371dacb530783a2a",
});
const hash=x=>typeof x==="string" && /^[0-9a-f]{64}$/u.test(x);
function need(value,why){if(!value)throw Error("Held Q5 continuation: "+why);}

// The only production caller is the protected private preflight compiled by render.mjs.
// It supplies native root-pinned manifest, checkout, journal and dependency observers.
export async function verifyOriginalQ5Source(prefix,current,originalJournal,ports) {
  const q5=originalQ5, prior=prefix.sourceBinding;
  need(prior.sourceCommit===q5.sourceCommit && prior.sourceTree===q5.sourceTree &&
    prior.sourceManifestSha256===q5.sourceManifestSha256 && prefix.qualified===true &&
    prefix.format==="work-amo-expanded-liquidity-replay-qualification-v3" &&
    prefix.blocks.length===796 && equal(prefix.tip,{height:q5.height,hash:q5.hash}),
    "wrong historical qualification or original source");
  const historicalSuccess=originalJournal?.historicalSuccess;
  need(originalJournal?.observedInvocation===q5.invocation && historicalSuccess?.qualified===true &&
       historicalSuccess.receiptSha256===q5.qualificationSha256 && historicalSuccess.blocks===796 &&
       equal(historicalSuccess.tip,prefix.tip), "original native success disagrees");
  need(await ports.currentSource(current)===true,"current installed source differs");
  const priorManifestBytes=await ports.readPriorManifest(), currentManifestBytes=await ports.readCurrentManifest(current);
  const authentic=(bytes,pin)=>Buffer.isBuffer(bytes) && bytes.length>0 && bytes.length<=2*1024**2 &&
    createHash("sha256").update(bytes).digest("hex")===pin;
  need(authentic(priorManifestBytes,q5.sourceManifestSha256) && authentic(currentManifestBytes,current.sourceManifestSha256),
       "protected manifest bytes differ");
  return ports.verifyContinuation({priorBinding:prior,currentBinding:current,priorManifestBytes,currentManifestBytes,
    qualificationSha256:q5.qualificationSha256,historicalSuccess,observedInvocation:originalJournal.observedInvocation,
    expectedInvocation:q5.invocation});
}
