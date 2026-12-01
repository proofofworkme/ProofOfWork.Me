import test from 'node:test';
import assert from 'node:assert/strict';
import {sizingRpcSpec,decodeSizingRpcResult} from './sizing-native.mjs';
const h='a'.repeat(64),p='b'.repeat(64);
test('native sizing RPC preserves stock declaration, parent and block evidence forms',()=>{
 for(const [method,args,json] of [['getblockchaininfo',[],true],['getblockhash',[977229],false],
  ['getblock',[h,0],false],['getblock',[h,1],true],['getrawtransaction',[h,false],false],
  ['getrawtransaction',[h,true],true],['getrawtransaction',[h,true,p],true]]){
  const spec=sizingRpcSpec(method,args);assert.equal(spec.json,json);assert.deepEqual(spec.argv.slice(4),[method,...args.map(String)]);
  const value=json?{hex:'abcd',confirmed:1}:'abcd';assert.deepEqual(decodeSizingRpcResult(spec,(json?JSON.stringify(value):value)+'\n'),value);
 }
});
test('native sizing RPC refuses mutation, ambiguous verbosity and unbounded parameters',()=>{
 for(const [method,args] of [['sendrawtransaction',['00']],['getblock',[h,2]],['getrawtransaction',[h,1]],
  ['getrawtransaction',[h,false,p]],['getblockhash',[977228]],['getblockhash',[978701]],
  ['getblock',[h+';stop',0]],['getblockchaininfo',['unexpected']]])assert.throws(()=>sizingRpcSpec(method,args));
});

import {classifySizingHealth,awaitSizingHealth} from './sizing-native.mjs';
function live(){return {available:true,ok:true,checks:{database:{ok:true},node:{ok:true,tipHeight:978295},
 index:{available:true,complete:true,ok:true,indexedThroughBlock:978295,lagBlocks:0,aheadBlocks:0,
  checkpointCanonical:true,checkpointHash:h,canonicalCheckpointHash:h,canonicalState:{ok:true,fault:{},rebuild:{active:false,status:'complete'}},
  summarySnapshot:{eligible:true,blockHash:h,indexedThroughBlock:978295,ok:true}},
 worker:{ok:true,error:'',consecutiveFailures:0,containment:{active:false},ageMs:20000,maxAgeMs:600000,pendingEvents:{ok:true,status:{ok:true}},phase:'running',proofReady:true}}};}
function transition(){const v=live();v.ok=false;v.checks.worker.ok=false;v.checks.worker.proofReady=false;v.checks.index.ok=false;
 v.checks.index.summarySnapshot.indexedThroughBlock--;v.checks.index.summarySnapshot.ok=false;return v;}
test('health permits only the observed clean one-block worker/summary transition',()=>{
 assert.equal(classifySizingHealth(live()),'ready');assert.equal(classifySizingHealth(transition()),'transition');
 for(const mutate of [v=>v.available=false,v=>v.checks.worker.error='failed',v=>v.checks.worker.consecutiveFailures=1,
  v=>v.checks.worker.containment.active=true,v=>v.checks.index.canonicalState.fault.active=true,
  v=>v.checks.index.canonicalState.rebuild.active=true,v=>v.checks.worker.ageMs=600001,v=>v.checks.worker.maxAgeMs=600001,v=>v.checks.worker.maxAgeMs=1000,
  v=>v.checks.worker.pendingEvents.status.ok=false,v=>v.checks.index.lagBlocks=2,
  v=>v.checks.index.summarySnapshot.indexedThroughBlock-=2,v=>v.checks.worker.phase='failed']){
  const value=transition();mutate(value);assert.throws(()=>classifySizingHealth(value));
 }
});
test('normal transition grace is bounded by the documented 600s freshness and genuine faults refuse immediately',async()=>{
 let time=0,reads=0;const clock={now:()=>time,sleep:async ms=>{time+=ms;}};
 await awaitSizingHealth(async()=>({payload:++reads===3?live():transition()}),clock);assert.equal(time,4000);
 time=0;reads=0;await assert.rejects(awaitSizingHealth(async()=>{reads++;return {payload:transition()};},clock),/600s/u);
 assert.equal(time,600000);assert.equal(reads,300);
 time=0;await assert.rejects(awaitSizingHealth(async()=>{const v=transition();v.checks.worker.error='real error';return {payload:v};},clock),/fault/u);assert.equal(time,0);
});

import {sizingHealthProbeSpec,readSizingHealthProbe} from './sizing-native.mjs';
test('health transport has a fixed local URL and independent sixty-second socket and final kill budget',()=>{
 const s=sizingHealthProbeSpec(600000);assert.equal(s.socketMs,60000);assert.deepEqual(s.argv.slice(0,6),['--kill-after=1s','64.000s','/usr/bin/python3','-I','-B','-c']);
 assert.match(s.argv[6],/127\.0\.0\.1:8081\/health\/live/u);assert.match(s.argv[6],/response\.read\(65537\)/u);
 assert.match(s.argv[6],/NoRedirect/u);assert.equal(s.argv[7],'60000');
 assert.equal(sizingHealthProbeSpec(6000).socketMs,1000);
 for(const v of [0,5000,600001,Infinity,NaN,'6000'])assert.throws(()=>sizingHealthProbeSpec(v));
});
test('health probe accepts independently timed completed output and refuses child failure, overflow and elapsed drift',async()=>{
 const good={payload:live(),probeElapsedMs:50};
 assert.deepEqual(await readSizingHealthProbe(600000,{run:async()=>({stdout:JSON.stringify(good)})}),good);
 for(const result of [{...good,probeElapsedMs:60001},{...good,probeElapsedMs:-1},{...good,unexpected:true}])
  await assert.rejects(readSizingHealthProbe(600000,{run:async()=>({stdout:JSON.stringify(result)})}));
 await assert.rejects(readSizingHealthProbe(600000,{run:async()=>({stdout:'x'.repeat(131073)})}),/unbounded/u);
 await assert.rejects(readSizingHealthProbe(600000,{run:async()=>{throw Object.assign(new Error('child'),{code:124,stderr:'TimeoutError: timed out'});}}),/exit 124 child TimeoutError/u);
});

import {EventEmitter} from 'node:events';
import {collectSizingHealthProcess} from './sizing-native.mjs';
test('independent health cancellation refuses immediately and waits for actual child closure',async()=>{
 const child=new EventEmitter();child.stdout=new EventEmitter();child.stderr=new EventEmitter();
 const signals=[];let closed=false;
 const promise=collectSizingHealthProcess(child,{guard:()=>{throw new Error('pressure');},kill:s=>signals.push(s)}).finally(()=>{closed=true;});
 await new Promise(resolve=>setImmediate(resolve));assert.deepEqual(signals,['SIGTERM']);assert.equal(closed,false);
 child.emit('close',null,'SIGTERM');await assert.rejects(promise,/pressure/u);assert.equal(closed,true);
});
