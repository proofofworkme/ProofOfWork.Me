import test from "node:test";
import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import {scenario,hashOf} from "../../fixtures/replay.mjs";
import {renderOperations} from "./render.mjs";
const evidence=process.env.AMO_HELD_REVIEW_INPUTS;

test("held-only private cache preserves full row truth and refuses stale, changed or unverified prefixes",{skip:!evidence},async()=>{
  const ops=renderOperations(evidence), url=new URL("../../qualify.mjs?held-private-prefix-test",import.meta.url).href;
  const hook=registerHooks({load(spec,context,next){return spec===url?{format:"module",source:ops["qualify.mjs"],shortCircuit:true}:next(spec,context);}});
  try{
    const engine=await import(url),D=engine.DECLARATION_PINS;
    const f=scenario({blockCount:18,occupied:true,occupiedHeights:new Set([D.blockHeight+1,D.blockHeight+17])});
    const selected={height:D.blockHeight+2,hash:f.hashes.get(D.blockHeight+2)};
    const prepared=await engine.prepareExpandedLiquidityNative({...f.options,tip:selected,
      readHistoricalBoundary:async()=>({selected,observedCore:f.options.tip,observedIndex:f.options.tip,publicationAuthority:false})});
    const stages=[],windows=[];let checks=0,reads=0;
    const run=extra=>engine.replayHeldExpandedLiquidityRange({...f.options,readTip:undefined,nativePreparationPrefix:prepared,
      verifyNativePreparation:async(p,binding,deadline,stage)=>{stages.push(stage);deadline();assert.equal(p.format,"work-amo-private-native-preparation-v1");
        assert.equal(p.qualified,false);assert.equal(p.blocks,undefined);assert.deepEqual(p.sourceBinding,binding);return true;},
      verifyWindow:async w=>{windows.push(w.blocks.length);return true;},
      readRawBlock:async hash=>{reads++;return f.options.readRawBlock(hash);},...extra},
      {checkDeadline(){checks++;},async assertHeld(target){assert.deepEqual(target,f.options.tip);}});
    const result=await run({});
    assert.deepEqual(stages,["opening","closing"]);assert.deepEqual(windows,[16]);assert.ok(checks>10);assert.ok(reads>=17);
    const full=await engine.qualifyExpandedLiquidityReplay(f.options);
    assert.deepEqual([...result.blocks],[...full.blocks]);assert.equal(result.qualified,undefined);assert.equal(result.format,undefined);
    assert.equal(prepared.qualified,false);assert.equal(prepared.blocks,undefined);
    await assert.rejects(run({verifyNativePreparation:async()=>false}),/prefix native or relational/);
    await assert.rejects(run({nativePreparationPrefix:{...prepared,counters:[2,1,1,1]}}),/cumulative evidence/);
    await assert.rejects(run({nativePreparationPrefix:{...prepared,sourceBinding:{...prepared.sourceBinding,sourceTree:"c".repeat(40)}}}),/prefix source/);
    await assert.rejects(run({nativePreparationPrefix:{...prepared,qualified:true}}),/prefix source/);
    await assert.rejects(run({prefixReceipt:full}),/mixed private preparation/);
    await assert.rejects(run({readCanonicalHash:async height=>height===D.blockHeight+1?hashOf(991):f.options.readCanonicalHash(height)}),/cached block no longer canonical/);
    const short={height:D.blockHeight+1,hash:f.hashes.get(D.blockHeight+1)};
    const stale=await engine.prepareExpandedLiquidityNative({...f.options,tip:short,
      readHistoricalBoundary:async()=>({selected:short,publicationAuthority:false})});
    await assert.rejects(run({nativePreparationPrefix:stale}),/prefix source/);
    let closing=false;
    await assert.rejects(run({verifyNativePreparation:async(_p,_b,_d,stage)=>{closing ||= stage==="closing";return stage!=="closing";}}),/terminal or source changed/);
    assert.ok(closing);
  }finally{hook.deregister();}
});
