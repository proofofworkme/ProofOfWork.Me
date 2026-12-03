import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { isDeepStrictEqual as equal } from "node:util";
import { scenario } from "./fixtures/replay.mjs";
import { encodeAmoQualification } from "./limits.mjs";
import { encodeSegmentedQualification, isSegmentedRows } from "./qualification-segments.mjs";
import { qualifyExpandedLiquidityReplay } from "./qualify.mjs";
import { verifyPrefixSourceBridge } from "./prefix-source-bridge.mjs";
import { readQualification } from "./publish.mjs";
import { checkRawQualification } from "./publish-cli.mjs";

const sha = value => createHash("sha256").update(value).digest("hex");
const compact = doc => Buffer.from(JSON.stringify(doc) + "\n");
const databaseIdentity = {databaseName:"fixture",systemIdentifier:"7",port:5432,
  unixSocketDirectories:"/var/run/postgresql",postmasterStartedUs:"1"};

function fixtureSource(revision) {
  const files = {"engine.mjs":{active:sha("baseline engine fixture"),composed:sha("candidate engine fixture")}};
  const manifest = {format:"work-amo-expanded-liquidity-replay-sources-v1",sourceCommit:revision.repeat(40),
    sourceTree:sha("tree " + revision).slice(0,40),baselineCommit:"0".repeat(40),activeRoot:"/fixture/active",
    dependencySha256:sha("fixture dependencies"),files,verifier:{"qualify.mjs":sha("qualifier " + revision)}};
  const bytes = compact(manifest);
  const enginePin = key => sha(JSON.stringify(Object.entries(files).map(([name,data])=>[name,data[key]])));
  const binding = {baselineCommit:manifest.baselineCommit,sourceCommit:manifest.sourceCommit,sourceTree:manifest.sourceTree,
    sourceManifestSha256:sha(bytes),dependencySha256:manifest.dependencySha256,
    baselineSourceSha256:enginePin("active"),candidateSourceSha256:enginePin("composed")};
  return {bytes,binding};
}

for (const blockCount of [1152,1344,2048]) test(`a verified legacy 742-frame prefix continues through ${blockCount} governed blocks and reopens in the publisher`, async () => {
  const lastHeight=977229+blockCount;
  const fixture = scenario({blockCount,occupied:true,occupiedHeights:new Set([lastHeight])});
  const {options,rows,hashes} = fixture;
  const old = fixtureSource("1"), current = fixtureSource("2");
  Object.assign(options.sources.binding,old.binding);
  const tip = {height:977971,hash:hashes.get(977971)};
  const oldProof = await qualifyExpandedLiquidityReplay({...options,tip,readTip:async()=>tip});
  const legacy = encodeAmoQualification({...oldProof,databaseIdentity});
  assert.deepEqual(legacy,compact({...oldProof,databaseIdentity}));
  const oldPin = sha(legacy), original = readQualification(legacy,oldPin);
  assert.equal(original.blocks.length,742);
  const invocation = "a".repeat(32);
  const bridge = {
    priorManifestBytes:old.bytes,currentManifestBytes:current.bytes,qualificationSha256:oldPin,
    historicalSuccess:{qualified:true,receiptSha256:oldPin},observedInvocation:invocation,expectedInvocation:invocation,
    reviewedVerifierChanges:["qualify.mjs"],checkDescendant:(a,b)=>a===old.binding.sourceCommit && b===current.binding.sourceCommit
  };
  Object.assign(options.sources.binding,current.binding);
  let checked=0;
  const proof=await qualifyExpandedLiquidityReplay({...options,prefixReceipt:original,
    verifyPrefixSource:(past,next)=>verifyPrefixSourceBridge({...bridge,priorBinding:past.sourceBinding,currentBinding:next}),
    verifyPrefix:async checkpoint=>{
      for(const b of checkpoint.blocks) {
        const native=rows.get(b.height);
        assert.equal(b.hash,hashes.get(b.height));
        assert.equal(b.currentMainRowSha256,native.current_main_row_sha256);
        assert.equal(b.oldNativeSha256,native.native_sha256);
        assert.equal(b.oldNativeBytes,native.native_bytes);
        const relations=await options.readRelations(b.height);
        assert.deepEqual(b.relationalBindings,relations.bindings);
        assert.deepEqual(relations.records,[]);
        assert.deepEqual(relations.events,[]);
        checked++;
      }
      return checked===742;
    }});
  const qualified = {...proof,databaseIdentity,revalidatedPrefix:{qualificationSha256:oldPin,
    sourceManifestSha256:old.binding.sourceManifestSha256,sourceCommit:old.binding.sourceCommit,tip,invocationId:invocation}};
  const wire=encodeSegmentedQualification(qualified), reopened=readQualification(wire,sha(wire));
  assert.ok(isSegmentedRows(reopened.blocks));
  assert.equal(reopened.tip.height,lastHeight);
  assert.equal(reopened.blocks.length,blockCount);
  assert.deepEqual(reopened.blocks[741],original.blocks.at(-1));
  assert.equal(reopened.blocks[742].previousBlockHash,original.tip.hash);
  assert.ok(reopened.blocks.at(-1).protocolCounts.protocolRecordCount>0);
  assert.deepEqual(reopened.blocks.at(-1).replacementFields,proof.blocks.at(-1).replacementFields);
  assert.deepEqual(reopened.revalidatedPrefix,qualified.revalidatedPrefix);
  await checkRawQualification(reopened,options);
  const last=reopened.blocks.at(-1);
  await assert.rejects(checkRawQualification(reopened,{...options,readRawBlock:async hash=>
    hash===last.hash?"00":options.readRawBlock(hash)}),/Qualified Core block bytes differ/);
  await assert.rejects(verifyPrefixSourceBridge({...bridge,priorBinding:original.sourceBinding,currentBinding:current.binding,
    observedInvocation:"b".repeat(32)}),/does not attest/);
  assert.ok(equal(readQualification(legacy,oldPin).tip,original.tip));
});
