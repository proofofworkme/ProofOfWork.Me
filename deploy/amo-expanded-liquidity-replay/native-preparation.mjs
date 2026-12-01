/** Private native calibration evidence. This format is never a writer qualification. */
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {isDeepStrictEqual as equal} from "node:util";
import {AMO_REPLAY_POLICY as policy, amoLogicalBytesFit, MAX_AMO_QUALIFICATION_BYTES} from "./limits.mjs";
import {encodePrivateNativePreparation, decodePrivateNativePreparation} from "./qualification-segments.mjs";
import {DECLARATION_PINS} from "./qualify.mjs";
import {normalizeExpandedLiquidityPins} from "../../server/work-amo-expanded-liquidity.mjs";
import {verifyGovernedRelationalBindings} from "./relations.mjs";
import {validateGeneration} from "./physical-generation.mjs";
export {replayFailureContext} from "./qualify.mjs";
export {prepareHistoricalNativeReplay,continueHistoricalNativeReplay} from "./sizing.mjs";

const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const hash = x => typeof x === "string" && /^[a-f0-9]{64}$/u.test(x);
const positive = n => Number.isSafeInteger(n) && n > 0;
const nonnegative = n => Number.isSafeInteger(n) && n >= 0;
const point = p => p && equal(Object.keys(p).sort(), ["hash", "height"]) && positive(p.height) && hash(p.hash);
const fields = ["format", "qualified", "publicationAuthority", "calibrationOnly", "selected", "sourceBinding",
  "canonicalObservation", "declarationEvidence", "anchorEvidence", "nativeRows", "counters", "observedCore", "observedIndex",
  "frames", "oldBytes", "proposedBytes", "rawBytes", "prefix", "suffix", "readWork", "databaseIdentity",
  "physicalCapacityVerified", "preparationSourceSha256"];
const sourceFields = ["sourceCommit", "sourceTree", "baselineCommit", "sourceManifestSha256", "baselineSourceSha256",
  "candidateSourceSha256", "dependencySha256"];

export function validateNativePreparation(p) {
  const generation = p?.format === "work-amo-private-native-preparation-v2";
  assert(p && equal(Object.keys(p).sort(), [...fields, ...(generation ? ["physicalGeneration"] : [])].sort()) &&
    ["work-amo-private-native-preparation-v1", "work-amo-private-native-preparation-v2"].includes(p.format) &&
    p.qualified === false && p.publicationAuthority === false && p.calibrationOnly === true && p.physicalCapacityVerified === false,
    "private native preparation type or authority differs");
  assert(point(p.selected) && Array.isArray(p.nativeRows) && p.nativeRows.length >= 1 &&
    p.nativeRows.length <= policy.maxReplayBlocks && p.selected.height === policy.anchorHeight + p.nativeRows.length &&
    equal(p.declarationEvidence, normalizeExpandedLiquidityPins(DECLARATION_PINS)) &&
    p.anchorEvidence?.height === policy.anchorHeight && p.anchorEvidence.hash === DECLARATION_PINS.blockHash &&
    hash(p.anchorEvidence.currentMainRowSha256) && hash(p.anchorEvidence.oldNativeSha256), "private native range or declaration differs");
  assert(p.sourceBinding && equal(Object.keys(p.sourceBinding).sort(), [...sourceFields].sort()) &&
    sourceFields.every(k => typeof p.sourceBinding[k] === "string" && new RegExp("^[a-f0-9]{" +
      (["sourceCommit", "sourceTree", "baselineCommit"].includes(k) ? 40 : 64) + "}$", "u").test(p.sourceBinding[k])) &&
    p.sourceBinding.baselineCommit === "2084747c3f8c2a9928b0698254641b312edf1d1d" &&
    p.sourceBinding.baselineSourceSha256 !== p.sourceBinding.candidateSourceSha256 && hash(p.preparationSourceSha256),
    "private native source binding differs");
  const db = p.databaseIdentity;
  assert(db && equal(Object.keys(db).sort(), ["databaseName", "port", "postmasterStartedUs", "systemIdentifier", "unixSocketDirectories"]) &&
    typeof db.databaseName === "string" && db.databaseName.length > 0 && /^[1-9][0-9]{0,19}$/u.test(db.systemIdentifier) &&
    positive(db.port) && db.port <= 65535 && db.unixSocketDirectories === "/var/run/postgresql" &&
    typeof db.postmasterStartedUs === "string" && /^\d+(?:\.0+)?$/u.test(db.postmasterStartedUs), "private native database identity differs");
  assert(point(p.observedIndex) && point(p.observedCore) && p.observedCore.height >= p.observedIndex.height &&
    p.observedIndex.height >= p.selected.height && p.observedIndex.height - p.selected.height <= 256 &&
    p.observedCore.height - p.observedIndex.height <= 256 && p.canonicalObservation?.publicationAuthority === false &&
    equal(p.canonicalObservation.selected, p.selected) && point(p.canonicalObservation.observedCore) && point(p.canonicalObservation.observedIndex) &&
    p.canonicalObservation.observedCore.height <= p.observedCore.height && p.canonicalObservation.observedIndex.height <= p.observedIndex.height,
    "private native observed heads differ");
  const totals = [p.nativeRows.length, 0, 0, 0];
  let parent = p.anchorEvidence.hash;
  for (const [i, row] of p.nativeRows.entries()) {
    assert(row.height === policy.anchorHeight + i + 1 && hash(row.hash) && row.previousBlockHash === parent &&
      ["currentMainRowSha256", "oldNativeSha256", "newNativeSha256", "rawBlockSha256", "oldPayloadCommitment", "newPayloadCommitment"]
        .every(k => hash(row[k])) && row.oldNativeSha256 !== row.newNativeSha256 &&
      ["oldNativeBytes", "newNativeBytes"].every(k => positive(row[k]) && row[k] <= policy.maxNativeFrameBytes) &&
      positive(row.rawBlockBytes) && row.rawBlockBytes <= 4_000_000 && row.replacementFields &&
      typeof row.replacementFields === "object", "invalid private native row");
    verifyGovernedRelationalBindings(row.relationalBindings);
    totals[1] += row.oldNativeBytes; totals[2] += row.newNativeBytes; totals[3] += row.rawBlockBytes;
    parent = row.hash;
  }
  assert(parent === p.selected.hash && equal(totals, p.counters) &&
    equal(totals, [p.frames, p.oldBytes, p.proposedBytes, p.rawBytes]) && amoLogicalBytesFit(...totals.slice(1)),
    "private native cumulative totals differ");
  assert(Array.isArray(p.suffix) && p.suffix.length === 4 && p.suffix.every(nonnegative) &&
    p.readWork && equal(Object.keys(p.readWork).sort(), ["decodedReadBytes", "physicalVerificationBytes", "physicalVerifiedFrames"]) &&
    Object.values(p.readWork).every(nonnegative), "private native work evidence differs");
  const prefix = p.prefix;
  if (prefix === null) assert(equal(p.suffix, totals), "private native absent prefix counters differ");
  else assert(point(prefix?.tip) && prefix.tip.height < p.selected.height &&
    (prefix.kind === "private-native-generation" ? generation && equal(Object.keys(prefix).sort(),["counters","kind","preparationSha256","resultSha256","tip"]) &&
      hash(prefix.preparationSha256) && hash(prefix.resultSha256) && p.selected.height-prefix.tip.height<=policy.maxContinuationBlocks : hash(prefix.qualificationSha256)) &&
    Array.isArray(prefix.counters) && prefix.counters.length === 4 && prefix.counters.every(nonnegative) &&
    prefix.counters[0] === prefix.tip.height - policy.anchorHeight &&
    prefix.counters.every((n, i) => n + p.suffix[i] === totals[i]), "private native prefix counters differ");
  if (generation) {
    const proof = validateGeneration(p.physicalGeneration);
    assert(equal(proof.sourceBinding,p.sourceBinding) && equal(proof.databaseIdentity,p.databaseIdentity) &&
      equal(proof.selected,p.selected) && proof.frames === p.frames &&
      equal(proof.anchor,{height:p.anchorEvidence.height,hash:p.anchorEvidence.hash}), "private native physical generation binding differs");
    for (let i = -1; i < p.nativeRows.length; i++) {
      const row = i < 0 ? p.anchorEvidence : p.nativeRows[i], bound = proof.rows[i+1];
      assert(bound.height===row.height && bound.hash===row.hash && bound.mainSha256===row.currentMainRowSha256 &&
        bound.nativeSha256===row.oldNativeSha256 && (i<0 || bound.nativeBytes===row.oldNativeBytes),
        "private native physical generation row differs");
    }
  }
  return p;
}

export function encodeNativePreparation(preparation) {
  validateNativePreparation(preparation);
  return encodePrivateNativePreparation(preparation);
}
export function readNativePreparation(bytes, expectedSha256) {
  assert(bytes instanceof Uint8Array && !(bytes.buffer instanceof SharedArrayBuffer) &&
    bytes.byteLength > 0 && bytes.byteLength <= MAX_AMO_QUALIFICATION_BYTES && hash(expectedSha256) && sha(bytes) === expectedSha256,
    "private native preparation digest or size differs");
  return validateNativePreparation(decodePrivateNativePreparation(bytes));
}
