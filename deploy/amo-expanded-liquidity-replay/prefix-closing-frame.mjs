import { isDeepStrictEqual as equal } from "node:util";
import { workAmoV5CanonicalPayloadCommitment } from "../../server/work-amo-v5.mjs";
import { MAX_GOVERNED_ROWS_PER_BLOCK } from "./relations.mjs";

const collections = new Map([
  ["transferBatches", "transitionChainCommitmentAfter"],
  ["transfers", "parentTransitionChainCommitmentAfter"],
]);
const canonicalSha = value => workAmoV5CanonicalPayloadCommitment(value).sha256;
const object = value => value && typeof value === "object" && !Array.isArray(value);
const sha = value => typeof value === "string" && /^[a-f0-9]{64}$/u.test(value);
const chain = value => object(value) && equal(Object.keys(value).sort(), ["model", "payloadBytes", "sha256"]) &&
  value.model === "canonical-work-amo-raw-transition-chain-sha256-v1" && sha(value.sha256) &&
  Number.isSafeInteger(value.payloadBytes) && value.payloadBytes > 0 && value.payloadBytes <= 999_999_999;
function check(condition, reason) {
  if (!condition) throw new Error("AMO prefix closing frame: " + reason);
}

function reconstructProjection(projection, patch) {
  check(object(projection) && object(patch) && Object.keys(patch).length > 0 &&
    Object.keys(patch).every(field => collections.has(field)), "invalid compact projection");
  const corrected = {...projection};
  for (const [field, edits] of Object.entries(patch)) {
    const key = collections.get(field);
    check(Array.isArray(projection[field]) && Array.isArray(edits) && edits.length > 0 &&
      edits.length <= MAX_GOVERNED_ROWS_PER_BLOCK, "invalid projection collection");
    const result = corrected[field] = projection[field].slice();
    let prior = -1;
    for (const edit of edits) {
      const [offset, old, next] = Array.isArray(edit) ? edit : [];
      check(Array.isArray(edit) && edit.length === 3 &&
        Number.isSafeInteger(offset) && offset > prior && offset < result.length &&
        chain(old) && chain(next) && old.sha256 !== next.sha256 &&
        object(result[offset]) && Object.hasOwn(result[offset], key) && equal(result[offset][key], old),
      "compact projection offset or prior witness differs");
      result[offset] = {...result[offset], [key]: next};
      prior = offset;
    }
  }
  return corrected;
}

// This only reconstructs the closing state. The caller must first have
// authenticated the exact v3 receipt and independently checked its full prefix.
// It cannot substitute for prefix identity, source, budgets or a current tail.
export async function restorePrefixClosingFrame(original, block, nativeDigest) {
  check(object(block) && object(original) && object(block.replacementFields) &&
    !Object.hasOwn(block.replacementFields,"closingWorkProjection") &&
    original.blockHeight === block.height && original.blockHash === block.hash &&
    original.previousBlockHash === block.previousBlockHash &&
    equal(original.transitionChainCommitment,block.oldTransitionChainCommitment) &&
    equal(block.replacementFields.transitionChainCommitment,block.newTransitionChainCommitment),
  "closing frame or replacement chain identity differs");
  check(canonicalSha(original) === block.oldPayloadCommitment &&
    equal(await nativeDigest(original),{sha256:block.oldNativeSha256,bytes:block.oldNativeBytes}),
  "original closing bytes differ");
  const replacement = {...block.replacementFields};
  if (Object.hasOwn(block,"projectionPatch"))
    replacement.closingWorkProjection = reconstructProjection(original.closingWorkProjection,block.projectionPatch);
  const corrected = {...original,...replacement};
  check(canonicalSha(corrected) === block.newPayloadCommitment &&
    equal(await nativeDigest(corrected),{sha256:block.newNativeSha256,bytes:block.newNativeBytes}),
  "corrected closing bytes differ");
  return {original,corrected};
}
