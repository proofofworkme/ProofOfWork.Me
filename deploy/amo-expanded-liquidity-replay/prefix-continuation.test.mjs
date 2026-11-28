import assert from 'node:assert/strict';
import test from 'node:test';
import { qualifyExpandedLiquidityReplay,DECLARATION_PINS } from './qualify.mjs';
import { scenario } from './fixtures/replay.mjs';

const first = DECLARATION_PINS.blockHeight+1;
async function atPrefix(fixture,length) {
  const height = first + length - 1;
  const tip = {height,hash:fixture.hashes.get(height)};
  return await qualifyExpandedLiquidityReplay({...fixture.options,tip,readTip:async()=>({...tip})});
}
for(const type of [false,true,'two-recipient-bond']) {
  test('durable prefix plus new block equals uninterrupted replay: '+type,async()=>{
    const fixture = scenario({occupied:type,blockCount:3,occupiedHeights:new Set([first,first+2])});
    const p = await atPrefix(fixture,2);
    const full = await qualifyExpandedLiquidityReplay(fixture.options);
    const reads = [], parents = [];
    const resumed = await qualifyExpandedLiquidityReplay({...fixture.options,prefixReceipt:p,
      verifyPrefix:async actual=>{
        assert.deepEqual(actual,p);
        return true;
      },readRawBlock:async h=>{reads.push(h);return fixture.options.readRawBlock(h);},
      readParentTransaction:async tx=>{parents.push(tx);return fixture.options.readParentTransaction(tx);}});
    assert.deepEqual(resumed,full);
    assert.deepEqual(reads,[...(type?[fixture.hashes.get(first)]:[]),fixture.hashes.get(first+2)]);
    assert.equal(parents.length>0, Boolean(type));
  });
}
test('prefix reuse refuses stale reorg, inaccessible custody and source mismatch',async()=>{
  const f=scenario({blockCount:3}),p=await atPrefix(f,2);
  const options={...f.options,prefixReceipt:p,verifyPrefix:async()=>true};
  await assert.rejects(qualifyExpandedLiquidityReplay({...options,verifyPrefix:async()=>false}),/binding unverified/);
  await assert.rejects(qualifyExpandedLiquidityReplay({...options,
    readCanonicalHash:async height=>height===first?'a'.repeat(64):f.hashes.get(height)}),/no longer canonical/);
  const changed=structuredClone(p);
  changed.sourceBinding.sourceCommit='b'.repeat(40);
  await assert.rejects(qualifyExpandedLiquidityReplay({...options,prefixReceipt:changed}),/source, anchor or span/);
  await assert.rejects(qualifyExpandedLiquidityReplay({...options,verifyPrefix:undefined}),/source, anchor or span/);
});

test('a different verifier commit requires an explicit trusted engine bridge',async()=>{
  const f=scenario({blockCount:3}), old=await atPrefix(f,2);
  const current={...f.options.sources,binding:{...f.options.sources.binding,sourceCommit:'a'.repeat(40)}};
  current.readBinding=async()=>structuredClone(current.binding);
  const opts={...f.options,sources:current,prefixReceipt:old,verifyPrefix:async()=>true};
  await assert.rejects(qualifyExpandedLiquidityReplay(opts),/source, anchor or span/);
  let calls=0;
  const result=await qualifyExpandedLiquidityReplay({...opts,verifyPrefixSource:async(p,binding)=>{
    calls++;
    assert.deepEqual(p,old);
    assert.deepEqual(binding,current.binding);
    return true;
  }});
  assert.equal(calls,1);
  assert.deepEqual(result,await qualifyExpandedLiquidityReplay({...f.options,sources:current}));
});
