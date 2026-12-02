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
 await assert.rejects(readSizingHealthProbe(600000,{run:async()=>{throw Object.assign(new Error('child'),{code:124,stderr:'TimeoutError: timed out'});}}),e=>{const d=sizingHealthFailure(e);assert.equal(d.transport.exitCode,124);assert.equal(d.transport.timedOut,true);return true;});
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

import {sizingHealthFailure,SIZING_WORKER_ADVANCE_SQL} from './sizing-native.mjs';
// Actual structured worker event at 2026-12-01T14:19:43.690371Z; the health
// projection below is a contract fixture, not a claim that the lost probe survived.
function deferredRecord(){
 const before={height:978339,blockHash:'000000000000000000008ae41fcfb51a1abb5950994ee5634997193c9071cd80'};
 const after={height:978340,blockHash:'000000000000000000014692f70ba1d1fcfd017abf3ca6999f714f8e3c03fc1d'};
 const worker={network:'livenet',state:'canonical-tip-deferred',ok:false,consecutiveFailures:0,retrying:true,retryDelayMs:1000,
  deferredAt:'2026-12-01T14:19:43.689Z',nextRetryAt:'2026-12-01T14:19:44.689Z',lastSuccessAt:'2026-12-01T14:18:29.182Z',
  coreTipAdvance:{before,after,phase:'confirmed-index-tip-lag',retainedPriorTip:true},
  error:`Proof index worker deferred after Core advanced from ${before.height}:${before.blockHash} to ${after.height}:${after.blockHash}.`};
 const workerAdvance={database:'proof_indexer',role:'postgres',readOnly:'on',tempFileLimit:'0',observedAt:'2026-12-01T14:19:43.900Z',updatedAt:'2026-12-01T14:19:43.691Z',worker};
 const payload=live();payload.ok=false;
 Object.assign(payload.checks.node,{tipHeight:after.height,bestBlockHash:after.blockHash});
 Object.assign(payload.checks.index,{ok:false,indexedThroughBlock:before.height,lagBlocks:1,checkpointHash:before.blockHash,canonicalCheckpointHash:before.blockHash,
  summarySnapshot:{eligible:true,ok:true,indexedThroughBlock:before.height,blockHash:before.blockHash}});
 Object.assign(payload.checks.worker,{ok:false,proofReady:false,phase:worker.state,error:worker.error,lastSuccessAt:worker.lastSuccessAt,ageMs:74718});
 return {payload,workerAdvance,probeElapsedMs:170};
}
const observedNow=Date.parse('2026-12-01T14:19:44.000Z');
function classifyDeferred(v){return classifySizingHealth(v.payload,{workerAdvance:v.workerAdvance,nowMs:observedNow});}
test('actual typed worker deferral is a bounded transition only with independent matching metadata',()=>{
 assert.equal(classifyDeferred(deferredRecord()),'transition');
 const v=deferredRecord();assert.throws(()=>classifySizingHealth(v.payload),/witness differs/u);
 assert.throws(()=>classifySizingHealth(live(),{workerAdvance:v.workerAdvance}),/unexpected/u);
 for(const mutate of [
  v=>v.workerAdvance.role='proof_indexer',v=>v.workerAdvance.database='other',v=>v.workerAdvance.readOnly='off',v=>v.workerAdvance.tempFileLimit='1MB',
  v=>v.workerAdvance.worker.network='testnet',v=>v.workerAdvance.worker.state='running',v=>v.workerAdvance.worker.ok=true,
  v=>v.workerAdvance.worker.retrying=false,v=>v.workerAdvance.worker.retryDelayMs=0,v=>v.workerAdvance.worker.retryDelayMs=300001,
  v=>v.workerAdvance.worker.consecutiveFailures=1,v=>v.workerAdvance.worker.coreTipAdvance.retainedPriorTip=false,
  v=>v.workerAdvance.worker.coreTipAdvance.phase='unknown',v=>v.workerAdvance.worker.coreTipAdvance.before.height--,
  v=>v.workerAdvance.worker.coreTipAdvance.after.height++,v=>v.workerAdvance.worker.coreTipAdvance.before.blockHash=p,
  v=>v.workerAdvance.worker.coreTipAdvance.after.blockHash=p,v=>v.workerAdvance.worker.error+=' unrelated failure',
  v=>v.workerAdvance.worker.lastSuccessAt='2026-12-01T14:18:30.182Z',v=>v.workerAdvance.worker.nextRetryAt='2026-12-01T14:19:45.689Z',
  v=>v.workerAdvance.worker.deferredAt='2026-12-01T14:09:43.689Z',v=>v.workerAdvance.updatedAt='2026-12-01T14:19:43.688Z',
  v=>v.workerAdvance.observedAt='2026-12-01T14:19:46.000Z',v=>v.workerAdvance.observedAt='2026-12-01T14:18:00.000Z',
  v=>v.payload.checks.worker.error='different',v=>v.payload.checks.worker.proofReady=true,v=>v.payload.ok=true,
  v=>v.payload.checks.worker.consecutiveFailures=1,v=>v.payload.checks.worker.containment.active=true,
  v=>v.payload.checks.worker.ageMs=600001,v=>v.payload.checks.worker.pendingEvents.ok=false,
  v=>v.payload.checks.worker.pendingEvents.status.ok=false,v=>v.payload.checks.index.canonicalState.fault.active=true,
  v=>v.payload.checks.index.canonicalState.rebuild.active=true,v=>v.payload.checks.index.checkpointCanonical=false,
  v=>v.payload.checks.index.canonicalCheckpointHash=p,v=>v.payload.checks.index.lagBlocks=2,
  v=>v.payload.checks.index.summarySnapshot.indexedThroughBlock-=2,v=>v.payload.checks.node.bestBlockHash=p,
  v=>v.payload.available=false]){const changed=deferredRecord();mutate(changed);assert.throws(()=>classifyDeferred(changed));}
});
test('fixed metadata probe carries only a bounded read-only zero-spill projection in the existing deadline',async()=>{
 const spec=sizingHealthProbeSpec(600000),code=spec.argv[6];
 for(const text of [SIZING_WORKER_ADVANCE_SQL,'search_path=pg_catalog','default_transaction_read_only=on','temp_file_limit=0','statement_timeout=1000','lock_timeout=500','idle_session_timeout=2000','timeout=3','len(row.stdout)<=8192'])assert(code.includes(text)||code.includes(JSON.stringify(text).slice(1,-1)));
 assert.match(SIZING_WORKER_ADVANCE_SQL,/WHERE key='worker:lastRun'/u);assert.match(SIZING_WORKER_ADVANCE_SQL,/octet_length\(worker::text\)<=4096/u);
 const v=deferredRecord();assert.deepEqual(await readSizingHealthProbe(600000,{run:async()=>({stdout:JSON.stringify(v)})}),v);
 for(const bad of [{...v,extra:true},{...v,payload:live()}])await assert.rejects(readSizingHealthProbe(600000,{run:async()=>({stdout:JSON.stringify(bad)})}));
});
test('health refusal retains bounded scalar evidence and original error without raw errors or credentials',async()=>{
 const value={payload:live(),probeElapsedMs:150};value.payload.checks.worker.error='SECRET SQL credential body';
 let error;try{await awaitSizingHealth(async()=>value);}catch(e){error=e;}
 assert(error);const proof=sizingHealthFailure(error),raw=JSON.stringify(proof);
 assert.equal(proof.reason,'production health fault or unavailable state');assert.equal(proof.lastObservation.workerErrorPresent,true);
 assert.equal(proof.lastObservation.phase,'running');assert.equal(proof.lastObservation.probeElapsedMs,150);
 assert.equal(proof.publicationAuthority,false);assert.equal(proof.ready,false);assert(raw.length<4096);assert(!raw.includes('SECRET'));
 const hostile=Object.assign(new Error('SECRET SQL credential body'),{name:'SECRET',code:'SECRET'});
 assert(!JSON.stringify(sizingHealthFailure(hostile)).includes('SECRET'));
 const original=new Error('transport SECRET');await assert.rejects(awaitSizingHealth(async()=>{throw original;}),e=>e===original);
 assert.equal(sizingHealthFailure(original).lastObservation,null);
});

import {execFileSync as runPurePython} from 'node:child_process';
function pythonHealthFixture(responses,{times=[0,1,2,3,4,5],metadata=deferredRecord().workerAdvance,metadataExit=0,core=[]}={}){
 const harness=`import contextlib,io,json,sys,urllib.request,urllib.error,subprocess,time
config=json.load(sys.stdin);sys.argv=['fixture','60000'];calls=[];queries=[];clock=iter(config['times']);time.monotonic=lambda:next(clock)
class Response(io.BytesIO):
 def __init__(self,body,status):super().__init__(json.dumps(body).encode());self.status=status
class Opener:
 def open(self,url,timeout):
  calls.append({'url':url,'timeout':timeout});row=config['responses'].pop(0)
  if row['status']!=200:raise urllib.error.HTTPError(url,row['status'],'fixture',{},Response(row['body'],row['status']))
  return Response(row['body'],row['status'])
urllib.request.build_opener=lambda *args:Opener()
def query(args,**kwargs):
 queries.append({'args':args,'timeout':kwargs['timeout']})
 if args[0]=='/usr/local/bin/bitcoin-cli':
  answer=config['core'].pop(0)
  if answer is None:raise subprocess.TimeoutExpired(args,kwargs['timeout'])
  return subprocess.CompletedProcess(args,0,(answer+'\\n').encode(),b'')
 return subprocess.CompletedProcess(args,config['metadataExit'],json.dumps(config['metadata']).encode(),b'')
subprocess.run=query;output=io.StringIO();errors=io.StringIO();status=0
with contextlib.redirect_stdout(output),contextlib.redirect_stderr(errors):
 try:exec(config['code'],{})
 except SystemExit as error:status=error.code
print(json.dumps({'status':status,'stdout':output.getvalue(),'stderr':errors.getvalue(),'calls':calls,'queries':queries}))`;
 return JSON.parse(runPurePython('/usr/bin/python3',['-I','-B','-c',harness],{input:JSON.stringify({code:sizingHealthProbeSpec(600000).argv[6],responses,times,metadata,metadataExit,core}),encoding:'utf8',maxBuffer:65536,timeout:5000}));
}
test('actual probe program makes one uncached observation only for deferred phase and shares its deadline',()=>{
 const cached=deferredRecord().payload;
 for(const [phase,status] of [['ready',200],['running',503],['deferred',503],['fault',503],['unavailable',503],['idle',503]]){
  const fresh=phase==='ready'?live():phase==='deferred'?deferredRecord().payload:transition();
  fresh.ready=fresh.ok;
  if(phase==='fault')fresh.checks.worker.error='real failure';
  if(phase==='unavailable')fresh.available=false;
  if(phase==='idle')fresh.checks.worker.phase='idle';
  const observed=pythonHealthFixture([{status:200,body:cached},{status,body:fresh}]);
  assert.equal(observed.status,0,observed.stderr);assert.equal(observed.calls.length,2);
  assert.deepEqual(observed.calls.map(v=>v.url),['http://127.0.0.1:8081/health/live','http://127.0.0.1:8081/health']);
  assert(observed.calls[1].timeout<observed.calls[0].timeout);assert.equal(observed.queries.length,phase==='deferred'?1:0);
  const value=JSON.parse(observed.stdout);
  if(['fault','unavailable','idle'].includes(phase))assert.throws(()=>classifySizingHealth(value.payload));
  else assert.equal(classifySizingHealth(value.payload,{workerAdvance:value.workerAdvance,nowMs:observedNow}),phase==='ready'?'ready':'transition');
  if(phase==='deferred'){
   const query=observed.queries[0];assert.equal(query.timeout,3);
   assert.deepEqual(query.args.slice(0,8),['/usr/sbin/runuser','-u','postgres','--','/usr/bin/env','-i','PATH=/usr/bin:/bin','LC_ALL=C']);
   assert.equal(query.args.at(-1),SIZING_WORKER_ADVANCE_SQL);
  }
 }
 const ordinary=pythonHealthFixture([{status:200,body:live()}]);assert.equal(ordinary.status,0);assert.equal(ordinary.calls.length,1);assert.equal(ordinary.queries.length,0);
 const expired=pythonHealthFixture([{status:200,body:cached}],{times:[0,1,58]});assert.equal(expired.status,1);assert.equal(expired.calls.length,1);assert.equal(expired.queries.length,0);
 for(const status of [301,404,500])assert.equal(pythonHealthFixture([{status:200,body:cached},{status,body:live()}]).status,1);
 assert.equal(pythonHealthFixture([{status:200,body:cached},{status:503,body:live()}]).status,1);
 assert.equal(pythonHealthFixture([{status:200,body:cached},{status:503,body:{...cached,ready:false}}],{metadataExit:1}).status,1);
});

test('transport diagnostics preserve typed timeout, exit and signal without child source or stderr',async()=>{
 for(const [cause,expected] of [
  [{code:1,stderr:JSON.stringify({format:'pow-amo-health-transport-refusal-v1',errorType:'HTTPError',reason:'HTTP status',httpStatus:503})},{exitCode:1,signal:null,timedOut:false,errorType:'HTTPError',reason:'HTTP status',httpStatus:503}],
  [{code:null,signal:'SIGKILL',stderr:'SECRET source argv'}, {exitCode:null,signal:'SIGKILL',timedOut:false,errorType:'Error',reason:'transport error',httpStatus:null}],
  [{code:'ETIMEDOUT'}, {exitCode:null,signal:null,timedOut:true,errorType:'Error',reason:'transport error',httpStatus:null}],
  [{code:1,stderr:JSON.stringify({format:'pow-amo-health-transport-refusal-v1',errorType:'TimeoutExpired',reason:'worker metadata timeout',httpStatus:null})},{exitCode:1,signal:null,timedOut:true,errorType:'TimeoutExpired',reason:'worker metadata timeout',httpStatus:null}],
 ])await assert.rejects(readSizingHealthProbe(600000,{run:async()=>{throw Object.assign(new Error('SECRET'),cause);}}),error=>{
  const d=sizingHealthFailure(error),{elapsedMs,...transport}=d.transport;assert(elapsedMs>=0);assert.deepEqual(transport,expected);
  assert(!JSON.stringify(d).includes('SECRET'));assert.equal(d.reason,'health transport refused');return true;
 });
});

function idleRecord(){
 const value=deferredRecord(),m=value.workerAdvance.worker,tip=m.coreTipAdvance.before;
 const replay={era:'q16',ready:true,replayRequired:true,tipHeight:tip.height,tipHash:tip.blockHash,mempoolCount:0,mempoolSha256:h,pendingMembershipCount:0,pendingMembershipSha256:p,pendingProjectionSha256:h};
 for(const key of ['error','coreTipAdvance','deferredAt','nextRetryAt','retryDelayMs','retrying'])delete m[key];
 Object.assign(m,{state:'idle',ok:true,noProgress:{active:false},workPrecisionRecoveryError:null,
  workPrecision:{era:'q16',readinessRecoveryRequired:null,readinessError:null,replay:structuredClone(replay)},
  lastSuccess:{finishedAt:m.lastSuccessAt,workPrecision:{era:'q16',replay:structuredClone(replay)}}});
 Object.assign(value.payload.checks.worker,{phase:'idle',error:'',proofSource:'idle-confirmed-replay'});return value;
}
test('source-proven idle gap waits only on an authenticated successful prior checkpoint',()=>{
 const valid=idleRecord();assert.equal(classifyDeferred(valid),'transition');
 assert.throws(()=>classifySizingHealth(valid.payload),/witness differs/u);
 const explicit=idleRecord();for(const replay of [explicit.workerAdvance.worker.workPrecision.replay,explicit.workerAdvance.worker.lastSuccess.workPrecision.replay])replay.confirmed={ready:true,replayRequired:true,tipHeight:978339,tipHash:valid.payload.checks.index.checkpointHash};
 assert.equal(classifyDeferred(explicit),'transition');
 for(const mutate of [
  v=>v.workerAdvance.worker.state='running',v=>v.workerAdvance.worker.ok=false,v=>v.workerAdvance.worker.error='failure',
  v=>v.workerAdvance.worker.noProgress.active=true,v=>v.workerAdvance.worker.workPrecisionRecoveryError='failure',
  v=>v.workerAdvance.worker.workPrecision.readinessRecoveryRequired=true,v=>v.workerAdvance.worker.workPrecision.readinessError='failure',
  v=>v.workerAdvance.worker.workPrecision.era='old',v=>v.workerAdvance.worker.workPrecision.replay.mempoolSha256=p,
  v=>v.workerAdvance.worker.lastSuccess.finishedAt='2026-12-01T14:18:30.182Z',
  v=>v.workerAdvance.worker.lastSuccess.workPrecision.replay.ready=false,
  v=>v.workerAdvance.worker.lastSuccess.workPrecision.replay.pendingProjectionSha256='bad',
  v=>v.workerAdvance.worker.lastSuccess.workPrecision.replay.tipHeight++,
  v=>v.workerAdvance.worker.lastSuccess.workPrecision.replay.confirmed=null,
  v=>v.workerAdvance.worker.lastSuccess.workPrecision.replay.confirmed={ready:true,replayRequired:true,tipHeight:978340,tipHash:p},
  v=>v.payload.checks.worker.proofSource='current-confirmed-replay',v=>v.payload.checks.worker.lastSuccessAt='2026-12-01T14:18:30.182Z',
  v=>v.payload.checks.index.summarySnapshot.blockHash=p,v=>v.payload.checks.index.summarySnapshot.indexedThroughBlock--,
  v=>v.payload.checks.index.summarySnapshot.ok=false,v=>v.payload.checks.node.tipHeight++,v=>v.payload.checks.index.lagBlocks=0,
  v=>v.payload.checks.worker.pendingEvents.status.ok=false,v=>v.payload.checks.worker.ageMs=600001,
  v=>v.payload.checks.index.canonicalState.fault.active=true,v=>v.payload.checks.worker.containment.active=true,
 ]){const bad=idleRecord();mutate(bad);assert.throws(()=>classifyDeferred(bad));}
 const ready=idleRecord();ready.payload.ok=true;assert.throws(()=>classifyDeferred(ready),/unexpected/u);
});
test('idle one-block gap gets one fresh observation and retains strict prior-proof semantics',()=>{
 const idle=idleRecord();idle.payload.ready=false;
 for(const fresh of [live(),idle.payload]){
  fresh.ready=fresh.ok;
  const out=pythonHealthFixture([{status:200,body:idle.payload},{status:fresh.ok?200:503,body:fresh}],{metadata:idle.workerAdvance});
  assert.equal(out.status,0,out.stderr);assert.equal(out.calls.length,2);assert.equal(out.queries.length,fresh.ok?0:1);
  const value=JSON.parse(out.stdout);assert.equal(classifySizingHealth(value.payload,{workerAdvance:value.workerAdvance,nowMs:observedNow}),fresh.ok?'ready':'transition');
 }
 const fault=structuredClone(idle.payload);fault.checks.worker.error='real error';
 const out=pythonHealthFixture([{status:200,body:fault}]);assert.equal(out.status,0);assert.equal(out.calls.length,1);assert.equal(out.queries.length,0);
 assert.throws(()=>classifySizingHealth(JSON.parse(out.stdout).payload));
});

function twoBlockGap(){
 const v=transition(),c=v.checks;
 v.ready=false;c.node.bestBlockHash=h;
 Object.assign(c.index.summarySnapshot,{indexedThroughBlock:c.node.tipHeight-2,blockHash:p});
 return v;
}
const summaryChain={summaryHeight:978293,summaryHash:p,openingTipHash:h,closingTipHash:h};
test('two-block operating gap may wait only with a positively matched canonical ancestor and stable tip',()=>{
 const classify=(v,witness=summaryChain)=>classifySizingHealth(v,{summaryChain:witness});
 assert.equal(classify(twoBlockGap()),'transition');
 assert.throws(()=>classifySizingHealth(twoBlockGap()),/witness differs/u);
 assert.throws(()=>classify(live()),/unexpected/u);
 for(const change of [{summaryHash:h},{summaryHeight:978294},{openingTipHash:p},{closingTipHash:p}]){
  assert.throws(()=>classify(twoBlockGap(),{...summaryChain,...change}),/witness differs/u);
 }
 for(const change of [
  v=>v.checks.index.summarySnapshot.indexedThroughBlock--,
  v=>v.checks.index.summarySnapshot.eligible=false,
  v=>v.checks.index.summarySnapshot.ok=true,
  v=>v.checks.index.canonicalCheckpointHash=p,
  v=>v.checks.index.aheadBlocks=1,
  v=>v.checks.worker.phase='starting',
  v=>v.checks.worker.proofReady=true,
  v=>v.checks.worker.pendingEvents.status.ok=false,
  v=>v.checks.worker.containment.active=true,
  v=>v.checks.worker.ageMs=600001,
  v=>v.checks.index.canonicalState.fault.active=true,
 ]){
  const bad=twoBlockGap();change(bad);assert.throws(()=>classify(bad));
 }
});
test('two-block wait returns only an exact ready sample and keeps the original deadline',async()=>{
 let time=0,reads=0;
 const clock={now:()=>time,sleep:async ms=>{time+=ms;}};
 const gap={payload:twoBlockGap(),summaryChain};
 const ready={payload:live()};
 assert.equal(await awaitSizingHealth(async()=>++reads===3?ready:gap,clock),ready);
 assert.equal(time,4000);
 time=0;
 await assert.rejects(awaitSizingHealth(async()=>gap,clock),/600s/u);
 assert.equal(time,600000);
});
test('actual two-block probe confirms fresh health and checks Core tip before and after the ancestor',async()=>{
 const gap=twoBlockGap();
 const responses=[{status:200,body:gap},{status:503,body:gap}];
 const run=(core,times=[0,1,2,3,4,5,6])=>pythonHealthFixture(responses,{core,times});
 const out=run([h,p,h]);
 assert.equal(out.status,0,out.stderr);
 assert.deepEqual(out.calls.map(v=>v.url),['http://127.0.0.1:8081/health/live','http://127.0.0.1:8081/health']);
 assert.deepEqual(out.queries.map(v=>v.args.slice(3)),[['getbestblockhash'],['getblockhash','978293'],['getbestblockhash']]);
 assert(out.queries.every(v=>v.timeout===3));
 const probe=JSON.parse(out.stdout);
 assert.deepEqual(probe.summaryChain,summaryChain);
 assert.deepEqual(await readSizingHealthProbe(600000,{run:async()=>({stdout:out.stdout})}),probe);
 for(const payload of [{...probe,payload:live()},{...probe,summaryChain:{...summaryChain,other:true}}])
  await assert.rejects(readSizingHealthProbe(600000,{run:async()=>({stdout:JSON.stringify(payload)})}));
 const changed=JSON.parse(run([h,p,p]).stdout);
 assert.throws(()=>classifySizingHealth(changed.payload,{summaryChain:changed.summaryChain}),/witness differs/u);
 const recovered=live();recovered.ready=true;
 const after=pythonHealthFixture([{status:200,body:gap},{status:200,body:recovered}]);
 assert.equal(after.status,0,after.stderr);assert.equal(after.calls.length,2);assert.equal(after.queries.length,0);
 for(const [core,times,reason] of [
  [[null],undefined,'bounded witness subprocess timeout'],
  [['invalid'],undefined,'summary chain query refused'],
  [[],[0,1,2,58],'summary chain has no health reserve'],
 ]){
  const failed=run(core,times);assert.equal(failed.status,1);assert.equal(JSON.parse(failed.stderr).reason,reason);
 }
});
