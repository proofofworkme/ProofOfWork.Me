/** Read-only first-rehearsal timing. Never produces a qualification or readiness authority. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as equal} from 'node:util';
import {readNativePreparation,continueHistoricalNativeReplay} from './native-preparation.mjs';
import {historicalSizingBoundary,historicalSizingSample} from './sizing.mjs';
import {readDatabaseIdentity} from './preflight.mjs';
import {measurePrivatePreparedCapacity} from './held-successor/activation/physical-capacity.mjs';
import {AMO_REPLAY_POLICY as policy} from './limits.mjs';
import {canonical} from './held-successor/native-provider/replay.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const pin=x=>typeof x==='string'&&/^[a-f0-9]{64}$/u.test(x);
export const TIMING_FORMAT='work-amo-private-preparation-timing-v1';
export function timingCoverage(previous,current){
 assert(previous?.format==='work-amo-private-native-preparation-v2'&&current?.format===previous.format&&
  previous.qualified===false&&current.qualified===false&&previous.publicationAuthority===false&&current.publicationAuthority===false&&
  equal(previous.sourceBinding,current.sourceBinding)&&equal(previous.databaseIdentity,current.databaseIdentity),
  'same-source actual private generation pair required');
 const tail=current.selected.height-previous.selected.height;
 assert(Number.isSafeInteger(tail)&&tail>=1&&tail<=policy.maxContinuationBlocks&&current.prefix?.kind==='private-native-generation'&&
  equal(current.prefix.tip,previous.selected),'timing must repeat an actual bounded continuation');
 return tail;
}
export async function measurePreparationTiming({client,freshClient,readPeer,rpc,sources,preparationSource,previousReader,currentReader,censusReader,verifyObserver}){
 assert(client!==freshClient&&client?.sizingOnly===true&&freshClient?.sizingOnly===true&&
  [previousReader,currentReader,censusReader,verifyObserver].every(x=>typeof x==='function')&&pin(preparationSource?.sha256),
  'independent restricted read-only timing sessions and actual protected readers required');
 const start=performance.now(),deadline=start+5400000,source=structuredClone(sources.binding);
 const checkDeadline=()=>assert(performance.now()<deadline,'read-only preparation timing deadline expired');
 async function fence(){checkDeadline();assert(await verifyObserver()===true&&equal(await sources.readBinding(),source)&&
  await preparationSource.verify()===preparationSource.sha256,'read-only observer/source changed');return true;}
 async function inspect(reader){
  await fence();const opened=await reader(),p=readNativePreparation(opened.preparationBytes,opened.preparationSha256);
  assert(p.format==='work-amo-private-native-preparation-v2'&&equal(p.sourceBinding,source)&&pin(opened.resultSha256)&&
   typeof opened.verify==='function'&&await opened.verify(p,source)===true,'actual completed timing producer unverified');
  return {opened,p};
 }
 const qualifyStarted=performance.now(),previous=await inspect(previousReader),current=await inspect(currentReader),tailFrames=timingCoverage(previous.p,current.p);
 assert(current.p.prefix.preparationSha256===previous.opened.preparationSha256&&current.p.prefix.resultSha256===previous.opened.resultSha256,
  'actual current continuation does not consume the inspected previous producer');
 const replayed=await continueHistoricalNativeReplay({client,freshClient,readPeer,rpc,sources,selected:current.p.selected,
  preparationSource:{sha256:preparationSource.sha256,verify:async()=>{await fence();return preparationSource.sha256;}},nativePreparationReader:previousReader});
 assert(equal(replayed.nativeRows,current.p.nativeRows)&&equal(replayed.anchorEvidence,current.p.anchorEvidence)&&equal(replayed.counters,current.p.counters)&&
  equal(replayed.sourceBinding,current.p.sourceBinding)&&equal(replayed.databaseIdentity,current.p.databaseIdentity),
  'independent repeated preparation differs from actual completed current producer');
 const qualifyObservedMs=Math.max(1,Math.ceil(performance.now()-qualifyStarted));
 const sizeStarted=performance.now();const census=await censusReader(current.p,current.opened);
 assert(census?.publicationAuthority===false&&census.header?.publicationAuthority===false&&equal(census.header.sourceBinding,source)&&
  equal(census.header.selected,current.p.selected)&&census.header.physicalGenerationSha256===sha(canonical(current.p.physicalGeneration))&&
  Array.isArray(census.rows)&&census.rows.length===current.p.nativeRows.length&&pin(census.resultSha256)&&census.terminal,
  'actual completed current corrected-wire census differs');
 const db=current.p.databaseIdentity;
 assert(equal(await readDatabaseIdentity(client,readPeer),db)&&equal(await readDatabaseIdentity(freshClient,readPeer),db),'timing database identity changed');
 const boundary=historicalSizingBoundary(current.p.selected,historicalSizingSample({peer:freshClient,rpc,readPeer,databaseIdentity:db,
  selected:current.p.selected,checkSource:fence,checkDeadline}));
 const observe=async()=>{await fence();await boundary();return true;};
 let physical;await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
 try{
  assert((await client.query('SHOW transaction_read_only')).rows[0]?.transaction_read_only==='on'&&
   (await client.query('SHOW transaction_isolation')).rows[0]?.transaction_isolation==='repeatable read','timing capacity snapshot is not read-only RR');
  physical=await measurePrivatePreparedCapacity({client,preparation:current.p,preparationSha256:current.opened.preparationSha256,
   censusRows:census.rows,censusHeader:census.header,preparationFileBytes:current.opened.preparationBytes.length,checkDeadline,verifyObserver:observe});
 }finally{await client.query('ROLLBACK');}
 const observation=await boundary();
 for(const [reader,first]of [[previousReader,previous],[currentReader,current]]){
  const last=await inspect(reader);assert(last.opened.preparationSha256===first.opened.preparationSha256&&last.opened.resultSha256===first.opened.resultSha256,
   'private timing producer changed at closing');
 }
 await fence();const sizeObservedMs=Math.max(1,Math.ceil(performance.now()-sizeStarted));
 return {format:TIMING_FORMAT,sourceBinding:source,databaseIdentity:db,selected:current.p.selected,
  observedCore:observation.observedCore,observedIndex:observation.observedIndex,tailFrames,
  previous:{preparationSha256:previous.opened.preparationSha256,resultSha256:previous.opened.resultSha256,selected:previous.p.selected},
  current:{preparationSha256:current.opened.preparationSha256,resultSha256:current.opened.resultSha256},
  census:{resultSha256:census.resultSha256,terminal:census.terminal},
  observations:{qualify:{observedMs:qualifyObservedMs},size:{observedMs:sizeObservedMs}},
  replayReadWork:replayed.readWork,physical,elapsedMs:Math.max(1,Math.ceil(performance.now()-start)),
  qualified:false,publicationAuthority:false,heldServices:false,maintenanceReady:false,physicalCapacityVerified:false};
}
