import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('./proof-api.mjs',import.meta.url),'utf8');
function extract(start,end){const a=source.indexOf(start),b=source.indexOf(end,a);assert.ok(a>0&&b>a);return source.slice(a,b);}
function runtime(reader){const calls=[];const context=vm.createContext({cachedWorkFloorPayload:reader,
 summaryPayloadWithCanonicalProvenance:async(payload,network,fresh,route)=>{calls.push({stage:'canonical',network,fresh,route});return {...payload,canonical:true};},
 withWorkMarketplaceV4Metadata:async(payload,network)=>{calls.push({stage:'market',network});return {...payload,market:true};},
});vm.runInContext('const IN_FLIGHT_SUMMARY_READS = new Map();\n'+extract('async function deduplicatedSummaryRead(', '\nserver.headersTimeout')+'\n'+extract('async function workFloorResponsePayload(', '\nasync function fastLivenetWorkSummaryPayload')+'\nthis.read=workFloorResponsePayload;',context);return {read:context.read,calls};}
test('concurrent WORK floor reads share the full canonical response, with no settled cache',async()=>{
 let finish,count=0;const blocked=new Promise(resolve=>{finish=resolve;});
 const api=runtime(async()=>{count++;await blocked;return {floorQ8:'123456789012345678901234567890',snapshotId:String(count)};});
 const pending=Array.from({length:8},()=>api.read('livenet',false));await Promise.resolve();assert.equal(count,1);finish();
 const values=await Promise.all(pending);assert.ok(values.every(v=>v===values[0]));assert.equal(values[0].floorQ8,'123456789012345678901234567890');assert.equal(values[0].canonical,true);assert.equal(values[0].market,true);assert.equal(api.calls.length,2);
 const next=await api.read('livenet',false);assert.equal(count,2);assert.equal(next.snapshotId,'2');assert.equal(api.calls.length,4);
});
test('fresh and current WORK reads and networks never share an in-flight result',async()=>{
 let finish;const blocked=new Promise(resolve=>{finish=resolve;});const calls=[];const api=runtime(async(network,fresh)=>{calls.push([network,fresh]);await blocked;return {network,fresh};});
 const pending=[api.read('livenet',false),api.read('livenet',true),api.read('testnet',false)];await Promise.resolve();assert.deepEqual(calls,[['livenet',false],['livenet',true],['testnet',false]]);finish();
 const values=await Promise.all(pending);assert.equal(values[1].fresh,true);assert.equal(values[2].network,'testnet');assert.ok(api.calls.filter(c=>c.stage==='canonical').every(c=>c.route==='work-floor'));
});
test('failed WORK reads preserve the error and a subsequent request retries all checks',async()=>{
 let attempts=0;const failure=Object.assign(new Error('canonical checkpoint changed'),{statusCode:503});const api=runtime(async()=>{if(++attempts===1)throw failure;return {floorQ8:'1'};});
 const results=await Promise.allSettled([api.read('livenet'),api.read('livenet')]);assert.equal(attempts,1);assert.ok(results.every(r=>r.status==='rejected'&&r.reason===failure));assert.equal(api.calls.length,0);
 assert.equal((await api.read('livenet')).floorQ8,'1');assert.equal(attempts,2);assert.equal(api.calls.length,2);
});
const DISPLAY_LAG=Number(/^const WORK_FLOOR_DISPLAY_MAX_LAG_BLOCKS = (\d+);$/mu.exec(source)?.[1]);
const HASH_PREVIOUS='a'.repeat(64),HASH_TIP='b'.repeat(64);
// The request gate as handleRequest runs it, followed by the display reader's own checkpoint proof.
function requestGate(gate){const context=vm.createContext({URL,Number,String,CANONICAL_FRESH_LAST_GOOD_MAX_LAG_BLOCKS:1,WORK_FLOOR_DISPLAY_MAX_LAG_BLOCKS:DISPLAY_LAG,
 canonicalPublicReadGate:async()=>gate,normalizeTokenScope:value=>String(value??''),WORK_TOKEN_ID:'work',
 errorResponse:(response,status,message,details)=>{response.status=status;response.code=details?.code;}});
 vm.runInContext(['function canonicalGateCanUseBoundedLastGood('].map(name=>extract(name,'\n}\n')+'\n}\n').join('')+
  extract('function canonicalPublicReadGateApplies(','\nconst ').split('\nasync function ')[0]+
  '\nthis.run=async(href)=>{const url=new URL(href),network="livenet",response={},permissionInspectionRead=false,authenticatedLoopbackRead=false;'+
  'const freshRead=url.searchParams.get("fresh")==="1";'+extract('const workFloorDisplayRead = !freshRead','\n    if (workFloorDisplayRead &&')+
  '\nconst checkpointedRead=freshRead||workFloorDisplayRead;'+
  extract('let canonicalReadGate = null;','\n    if (url.pathname === "/api/v1/internal/registry-parity")')+'\nreturn {admitted:true,serveFreshLastGood};};',context);
 return async query=>{let refused;const run=context.run;context.errorResponse=(_response,status,_message,details)=>{refused={status,code:details?.code};};
  const result=await run(`https://work.proofofwork.me${query}`);return result?.admitted?{admitted:true}:refused;};}
function publishingGate(overrides={}){return {ok:true,available:true,atTip:true,ready:true,indexedThroughBlock:200,tipHeight:200,lagBlocks:0,
 canonicalHash:HASH_TIP,storedHash:HASH_TIP,summarySnapshotOk:false,
 summarySnapshot:{eligible:true,indexedThroughBlock:199,blockHash:HASH_PREVIOUS,snapshotId:'previous'},...overrides};}
const DISPLAY='/api/v1/work-floor?view=display',UNAVAILABLE={status:503,code:'CANONICAL_SUMMARY_UNAVAILABLE'};
test('the display floor is admitted while the next summary snapshot is being published',async()=>{
 assert.deepEqual(await requestGate(publishingGate())(DISPLAY),{admitted:true});
});
// Block 201 lands before block 200 has a snapshot: first the index is behind, then it is at the tip.
const SECOND_BLOCK=[{atTip:false,ready:false,tipHeight:201,lagBlocks:1},{indexedThroughBlock:201,tipHeight:201}];
test('the display floor stays available when a second block lands before the first is summarized',async()=>{
 assert.equal(DISPLAY_LAG,2);
 for(const change of SECOND_BLOCK)assert.deepEqual(await requestGate(publishingGate(change))(DISPLAY),{admitted:true},JSON.stringify(change));
});
test('a second block opens nothing for fresh reads or other summary routes',async()=>{
 for(const change of SECOND_BLOCK){const read=requestGate(publishingGate(change));
  for(const path of ['/api/v1/work-floor?fresh=1','/api/v1/work-floor?view=display&fresh=1','/api/v1/work-summary?fresh=1','/api/v1/growth-summary?fresh=1','/api/v1/marketplace-summary?fresh=1'])
   assert.equal((await read(path)).status,503,path);}
});
test('the display floor closes at three blocks, however the lag is split',async()=>{
 for(const change of [{atTip:false,tipHeight:202,lagBlocks:2},{indexedThroughBlock:202,tipHeight:202},{atTip:false,indexedThroughBlock:201,tipHeight:202,lagBlocks:1}])
  assert.equal((await requestGate(publishingGate(change))(DISPLAY)).status,503,JSON.stringify(change));
});
test('fresh reads and every other summary route stay closed until the exact snapshot is published',async()=>{
 const read=requestGate(publishingGate());
 for(const path of ['/api/v1/work-floor?fresh=1','/api/v1/work-floor?view=display&fresh=1','/api/v1/work-summary?fresh=1','/api/v1/growth-summary?fresh=1','/api/v1/marketplace-summary?fresh=1'])
  assert.deepEqual(await read(path),UNAVAILABLE,path);
});
test('the display floor stays closed for an unusable, older or future snapshot',async()=>{
 const snapshot=publishingGate().summarySnapshot;
 for(const change of [{eligible:false},{indexedThroughBlock:197},{indexedThroughBlock:200},{indexedThroughBlock:201},{indexedThroughBlock:0},{indexedThroughBlock:null},{blockHash:''},{blockHash:'zz'}])
  assert.deepEqual(await requestGate(publishingGate({summarySnapshot:{...snapshot,...change}}))(DISPLAY),UNAVAILABLE,JSON.stringify(change));
 assert.deepEqual(await requestGate(publishingGate({summarySnapshot:null}))(DISPLAY),UNAVAILABLE);
 assert.equal((await requestGate(publishingGate({ok:false}))(DISPLAY)).code,'CANONICAL_INDEX_UNAVAILABLE');
 for(const change of [{tipHeight:null},{tipHeight:199},{available:false}])
  assert.equal((await requestGate(publishingGate({atTip:false,...change}))(DISPLAY)).code,'CANONICAL_INDEX_CATCHING_UP',JSON.stringify(change));
});
function displayReader({coreHash=HASH_PREVIOUS,height=199,gate={}}={}){
 const context=vm.createContext({WORK_FLOOR_DISPLAY_MAX_LAG_BLOCKS:DISPLAY_LAG,assertCanonicalCreditAggregateResponse(){},
  cachedWorkFloorPayload:async()=>({floorQ8:'7',indexedThroughBlock:height,indexedThroughBlockHash:HASH_PREVIOUS,snapshotId:'previous',workAmoV8:{ready:true}}),
  canonicalPublicReadGate:async()=>publishingGate(gate),canonicalBlockHashAtHeight:async()=>coreHash,
  freshDataUnavailableError:message=>Object.assign(new Error(message),{statusCode:503}),payloadSnapshotId:payload=>payload.snapshotId,
  payloadIndexedThroughBlockHash:payload=>payload.indexedThroughBlockHash,proofIndexPayloadIndexedThroughBlock:payload=>payload.indexedThroughBlock,
  summaryPayloadRequiredComponents:payload=>[['workFloor',payload]]});
 vm.runInContext('const IN_FLIGHT_SUMMARY_READS = new Map();\n'+extract('async function deduplicatedSummaryRead(','\nserver.headersTimeout')+'\n'+
  extract('async function verifiedSummaryPayloadCheckpoint(','\nfunction growthSummaryPayloadFromLedger(')+'\n'+
  extract('function workFloorWithoutWriteStatus(','\nasync function fastLivenetWorkSummaryPayload')+'\nthis.read=workFloorDisplayResponsePayload;',context);
 return ()=>context.read('livenet');}
test('the admitted display floor is labelled last-good, bound to Core and carries no write status',async()=>{
 const quote=await displayReader()();
 assert.equal(quote.provenance.served,'last-good');assert.equal(quote.provenance.ready,false);assert.equal(quote.provenance.lagBlocks,1);
 assert.equal(quote.indexedThroughBlock,199);assert.equal(quote.indexedThroughBlockHash,HASH_PREVIOUS);assert.equal('workAmoV8' in quote,false);
 await assert.rejects(displayReader({coreHash:'c'.repeat(64)})(),error=>error.statusCode===503&&error.details.code==='CANONICAL_SUMMARY_CHECKPOINT_MISMATCH');
 for(const gate of SECOND_BLOCK){const late=await displayReader({gate})();assert.equal(late.provenance.served,'last-good');assert.equal(late.provenance.lagBlocks,2);assert.equal(late.indexedThroughBlock,199);}
 await assert.rejects(displayReader({height:197})(),error=>error.statusCode===503&&error.details.code==='CANONICAL_WORK_FLOOR_DISPLAY_STALE');
});
