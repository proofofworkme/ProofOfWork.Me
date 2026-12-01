import assert from 'node:assert/strict';
import test from 'node:test';
import { qualifyExpandedLiquidityReplay,DECLARATION_PINS,replayFailureContext,fullBlock,replayInput } from './qualify.mjs';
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


test('post-prefix failures retain exact operation/height and original identity without payloads',async()=>{
 const f=scenario({occupied:true,blockCount:3}),p=await atPrefix(f,2),last=first+1,tail=first+2;
 const cases=[
  ['prefix-canonical',first,(e)=>({readCanonicalHash:async()=>{throw e;}})],
  ['prefix-native-read',first,(e)=>({readTransition:async(h,...a)=>{if(h===first)throw e;return f.options.readTransition(h,...a);}})],
  ['prefix-raw-read',first,(e)=>({readRawBlock:async()=>{throw e;}})],
  ['prefix-parent-read',first,(e)=>({readParentTransaction:async()=>{throw e;}})],
  ['prefix-closing',last,(e)=>({nativeDigest:async v=>{if(v.blockHeight===last)throw e;return f.options.nativeDigest(v);}})],
  ['suffix-baseline',tail,(e)=>({sources:{...f.options.sources,baselineRaw:{...f.options.sources.baselineRaw,replayWorkAmoV5RawBlock(){throw e;}}}})],
  ['suffix-candidate',tail,(e)=>({sources:{...f.options.sources,candidateRaw:{...f.options.sources.candidateRaw,replayWorkAmoV5RawBlock(){throw e;}}}})],
 ];
 for(const [operation,height,patch]of cases){
  const error=Object.freeze(new TypeError('private payload must never be copied'));
  // Preserve declaration/anchor reads, then inject only after the full prefix fence.
  let opened=false;const overrides=patch(error),args={...f.options,prefixReceipt:p,verifyPrefix:async()=>{opened=true;return true;}};
  for(const [key,value]of Object.entries(overrides))args[key]=typeof value==='function'?((...a)=>opened?value(...a):f.options[key](...a)):value;
  await assert.rejects(qualifyExpandedLiquidityReplay(args),value=>value===error);
  assert.deepEqual(replayFailureContext(error),{operation,height});
  const copy=replayFailureContext(error);copy.height++;assert.equal(replayFailureContext(error).height,height);
 }
 assert.equal(replayFailureContext(new Error('foreign')),null);
});

test('diagnostic progress preserves receipt bytes and reports only completed replay rows',async()=>{
 const f=scenario({blockCount:3,occupied:true}),p=await atPrefix(f,2),events=[];
 const q=await qualifyExpandedLiquidityReplay({...f.options,prefixReceipt:p,verifyPrefix:async()=>true,onReplayProgress:async value=>events.push(value)});
 assert.deepEqual(q,await qualifyExpandedLiquidityReplay(f.options));
 assert.deepEqual(events,[{phase:'prefix-recovery-start',height:first-1},{phase:'prefix-recovery-complete',height:first+1},
  {phase:'suffix-replay-start',height:first+1},{phase:'suffix-replay',height:first+2}]);
 assert.equal(typeof fullBlock,'function');assert.equal(typeof replayInput,'function');
});
