import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { workAmoV5CanonicalPayloadCommitment } from "../../server/work-amo-v5.mjs";
import { restorePrefixClosingFrame } from './prefix-closing-frame.mjs';
const hash = c => c.repeat(64);
const digest = v => {
  const b = Buffer.from(JSON.stringify(v));
  return {sha256:createHash('sha256').update(b).digest('hex'),bytes:b.length};
};
const seal = c => ({model:'canonical-work-amo-raw-transition-chain-sha256-v1',payloadBytes:47,sha256:hash(c)});
function fixture() {
  const old=seal('a'), next=seal('b');
  const original={blockHeight:977230,blockHash:hash('c'),previousBlockHash:hash('d'),transitionChainCommitment:old,
    closingWorkProjection:{transfers:[{id:1,parentTransitionChainCommitmentAfter:old},{id:2}],misc:['untouched']}};
  const replacementFields={expandedLiquidity:{proof:true},transitionChainCommitment:next};
  const corrected={...original,...replacementFields,closingWorkProjection:{...original.closingWorkProjection,
    transfers:[{id:1,parentTransitionChainCommitmentAfter:next},{id:2}]}};
  const oldNative=digest(original), newNative=digest(corrected);
  const block={height:original.blockHeight, hash:original.blockHash, previousBlockHash:original.previousBlockHash,
    oldTransitionChainCommitment:old,newTransitionChainCommitment:next, replacementFields,
    oldPayloadCommitment:workAmoV5CanonicalPayloadCommitment(original).sha256,
    newPayloadCommitment:workAmoV5CanonicalPayloadCommitment(corrected).sha256,
    oldNativeSha256:oldNative.sha256,oldNativeBytes:oldNative.bytes,newNativeSha256:newNative.sha256,newNativeBytes:newNative.bytes,
    projectionPatch:{transfers:[[0,old,next]]}};
  return {original,block,corrected};
}
test('restores both byte-pinned closing frames without modifying the original', async () => {
  const {original,block,corrected}=fixture(), before=structuredClone(original);
  assert.deepEqual(await restorePrefixClosingFrame(original,block,digest),{original:before,corrected});
  assert.deepEqual(original,before);
});
for(const [name,change,error] of [
  ['wrong earlier block',b=>b.previousBlockHash=hash('e'),/identity/],
  ['wrong old native digest',b=>b.oldNativeSha256=hash('e'),/original closing bytes/],
  ['mismatched old witness',b=>b.projectionPatch.transfers[0][1]=seal('e'),/prior witness/],
  ['duplicate offset',b=>b.projectionPatch.transfers.push(b.projectionPatch.transfers[0]),/offset/],
  ['unrecognized collection',b=>b.projectionPatch.other=b.projectionPatch.transfers,/compact projection/],
  ['wrong reconstructed content',b=>b.replacementFields.expandedLiquidity.proof=false,/corrected closing bytes/],
  ['wrong native length',b=>b.newNativeBytes++,/corrected closing bytes/]
]) test('rejects '+name,async()=>{
  const {original,block}=fixture();
  change(block);
  await assert.rejects(restorePrefixClosingFrame(original,block,digest),error);
});
