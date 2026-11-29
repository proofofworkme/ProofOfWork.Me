import { encodeCompatibleQualification } from "../../qualification-segments.mjs";
import { MAX_AMO_QUALIFICATION_BYTES } from "../../limits.mjs";

// Both decisions precede the host's deadline test and original exclusive file creation.
export function encodeHeldEvidence(q, holdSha256) {
  if (typeof holdSha256 !== "string" || !/^[a-f0-9]{64}$/u.test(holdSha256) ||
      q?.format !== "work-amo-held-rollback-evidence-v1" || q.qualified !== false ||
      q.rollbackOnly !== true || q.publishAdmission !== false || q.publicationAuthority !== false ||
      q.holdSha256 !== holdSha256 || !Array.isArray(q.blocks) ||
      q.blocks.length !== q.tip?.height - 977229)
    throw Error("Read-only result has wrong scope");
  const bytes = encodeCompatibleQualification(q,{strictWireLimit:true});
  if (bytes.length >= MAX_AMO_QUALIFICATION_BYTES) throw Error("Bounded held qualifier receipt limit exceeded");
  return bytes;
}
