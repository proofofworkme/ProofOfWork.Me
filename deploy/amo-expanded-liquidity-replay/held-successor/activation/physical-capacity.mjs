/** Fresh production capacity census from an authenticated completed wire/chunk proof.
 * This computes no approval and grants no writer authority. The native caller
 * independently authenticates its owner, q, producer/PID1 and actual stage closure.
 */
import assert from 'node:assert/strict';
import {isDeepStrictEqual as equal} from 'node:util';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {hostname} from 'node:os';
import {AMO_REPLAY_POLICY as policy} from '../../resource-policy.mjs';
import {verifyGeneration,verifyGenerationHot} from '../../physical-generation.mjs';
import {canonical} from '../native-provider/replay.mjs';
const G=1024**3,M=1024**2,sha=b=>createHash('sha256').update(b).digest('hex');
const pin=x=>typeof x==='string'&&/^[a-f0-9]{64}$/u.test(x);
export {CHUNK_CATALOG_SQL,CAPACITY_CHUNKS_SQL,CAPACITY_METADATA_SQL} from './physical-capacity-sql.mjs';
import {CHUNK_CATALOG_SQL,CAPACITY_CHUNKS_SQL,CAPACITY_METADATA_SQL} from './physical-capacity-sql.mjs';
export const WAL_SETTINGS=Object.freeze({archive_mode:'off',checkpoint_completion_target:'0.9',checkpoint_timeout:'300',
 data_checksums:'off',full_page_writes:'on',max_wal_size:'1024',min_wal_size:'80',wal_compression:'off',wal_keep_size:'0',wal_log_hints:'off',wal_segment_size:'16777216'});
const positive=(n,limit)=>Number.isSafeInteger(n)&&n>0&&n<=limit;
export function dataReservation({missingWireBytes,missingChunks,uniqueChunks,last128WireBytes,qualificationFileBytes}){
 assert(positive(missingWireBytes,policy.maxNativeBytes)&&positive(missingChunks,uniqueChunks)&&positive(uniqueChunks,2_000_000)&&
  positive(last128WireBytes,128*policy.maxNativeFrameBytes)&&positive(qualificationFileBytes,policy.maxQualificationBytes),'exact positive measured chunk/native bounds required');
 return {additionalDataBytes:Math.ceil(5*missingWireBytes/4)+512*missingChunks+Math.ceil(5*last128WireBytes/4)+128*8192+
   Math.max(64*M,2*qualificationFileBytes)+4*G,requiredDataInodes:Math.max(16384,2*uniqueChunks+128),requiredWalInodes:256};
}
export function verifyChunkRows(observed,wanted){
 assert(Array.isArray(observed)&&observed.length===wanted.length,'actual chunk membership differs');
 let missingWireBytes=0,missingChunks=0;
 for(const [i,row]of observed.entries()){
  const [hash,size,v]=wanted[i];
  assert(row.hash===hash&&row.bytes===size,'candidate chunk query ordering differs');
  if(v===null){assert(row.tableoid===null&&row.xmin===null&&row.ctid===null&&row.actual_bytes===null,'a previously missing candidate chunk appeared without a full new verification');missingWireBytes+=size;missingChunks++;}
  else assert(row.tableoid===v.tableoid&&row.xmin===v.xmin&&row.ctid===v.ctid&&row.actual_bytes===size&&v.bytes===size,
   'actual previously hashed candidate chunk tuple/version or length changed');
 }
 return {missingWireBytes,missingChunks};
}
function chunkCatalog(raw){
 assert(raw?.contract_valid===true&&/^[1-9][0-9]*$/u.test(raw.tableoid)&&/^[1-9][0-9]*$/u.test(raw.relfilenode)&&
  /^(0|[1-9][0-9]*)$/u.test(raw.xid_epoch)&&pin(raw.catalog_sha256)&&pin(raw.storage_contract_sha256),'actual unchanged validated chunk catalog missing');
 return {tableoid:raw.tableoid,relfilenode:raw.relfilenode,xidEpoch:raw.xid_epoch,catalogSha256:raw.catalog_sha256,storageContractSha256:raw.storage_contract_sha256};
}
export async function measurePreparedCapacity({client,qualification:q,qualificationSha256,censusRows,censusHeader,qualificationFileBytes,checkDeadline,verifyOwner}){
 assert(q?.format==='work-amo-production-qualification-v1'&&q.qualified===true&&q.publicationAuthority===false&&q.physicalGeneration&&pin(qualificationSha256)&&
  typeof verifyOwner==='function'&&typeof checkDeadline==='function'&&censusRows&&censusHeader?.publicationAuthority===false,'separate genuine production scope and completed chunk proof required');
 const physical=await measureCapacity({client,q,censusRows,censusHeader,qualificationFileBytes,checkDeadline,verifyScope:verifyOwner});
 return {format:'pow-amo-production-capacity-physical-census-v1',qualificationSha256,holdSha256:q.holdSha256,
  ownerAuthoritySha256:q.ownerAuthoritySha256,...physical};
}
// Distinct pre-maintenance observation. This is never a production capacity receipt.
export async function measurePrivatePreparedCapacity({client,preparation:p,preparationSha256,censusRows,censusHeader,preparationFileBytes,checkDeadline,verifyObserver}){
 assert(p?.format==='work-amo-private-native-preparation-v2'&&p.qualified===false&&p.publicationAuthority===false&&p.calibrationOnly===true&&
  p.physicalCapacityVerified===false&&p.physicalGeneration&&pin(preparationSha256)&&typeof verifyObserver==='function'&&
  typeof checkDeadline==='function'&&censusRows&&censusHeader?.publicationAuthority===false,'actual private preparation and nonauthorizing observer required');
 const q={sourceBinding:p.sourceBinding,databaseIdentity:p.databaseIdentity,physicalGeneration:p.physicalGeneration,
  blocks:p.nativeRows,anchor:p.anchorEvidence,tip:p.selected};
 const physical=await measureCapacity({client,q,censusRows,censusHeader,qualificationFileBytes:preparationFileBytes,checkDeadline,verifyScope:verifyObserver});
 return {format:'work-amo-private-capacity-timing-v1',preparationSha256,qualified:false,calibrationOnly:true,physicalCapacityVerified:false,...physical};
}
// Existing rollback wire stays unchanged; its new closing generation is separately
// authenticated by the actual qualifier terminal before this fixed entry is called.
export async function measureHeldPreparedCapacity({client,qualification:q,qualificationSha256,physicalGeneration,censusRows,censusHeader,qualificationFileBytes,checkDeadline,verifyHeldOwner}){
 assert(q?.format==='work-amo-held-rollback-evidence-v1'&&q.qualified===false&&q.publicationAuthority===false&&q.rollbackOnly===true&&q.publishAdmission===false&&
  physicalGeneration&&pin(qualificationSha256)&&typeof verifyHeldOwner==='function'&&typeof checkDeadline==='function'&&censusRows&&censusHeader?.publicationAuthority===false,
  'actual rollback-only qualification, separately authenticated generation and held owner required');
 const physical=await measureCapacity({client,q:{...q,physicalGeneration},censusRows,censusHeader,qualificationFileBytes,checkDeadline,verifyScope:verifyHeldOwner});
 return {format:'pow-amo-held-capacity-physical-census-v1',qualificationSha256,holdSha256:q.holdSha256,rollbackOnly:true,qualified:false,...physical};
}
async function measureCapacity({client,q,censusRows,censusHeader,qualificationFileBytes,checkDeadline,verifyScope}){
 const fence=async()=>{checkDeadline();assert(await verifyScope()===true,'actual capacity observer scope withdrew');};
 await fence();
 const rows=Array.from(q.blocks);assert(rows.length>=797&&rows.length<=policy.maxReplayBlocks&&rows.length===q.tip.height-policy.anchorHeight,'finite current capacity range differs');
 await verifyGeneration(client,q.physicalGeneration,{rows,anchor:q.anchor,sourceBinding:q.sourceBinding,databaseIdentity:q.databaseIdentity,checkDeadline});
 const hotReadWork=await verifyGenerationHot(client,checkDeadline);
 await fence();
 const catalog=chunkCatalog((await client.query(CHUNK_CATALOG_SQL)).rows[0]);
 assert(equal(censusHeader.chunkCatalog,catalog),'actual chunk CHECK/catalog incarnation changed after completed data hashing');
 const metaRows=(await client.query(CAPACITY_METADATA_SQL,[JSON.stringify([q.anchor,...rows].map(r=>[r.height,r.hash]))])).rows;
 assert(metaRows.length===1,'one complete current physical metadata census required');const meta=metaRows[0].metadata;
 assert(meta?.witnesses===rows.length+1&&meta.distinctWitnesses===rows.length+1&&equal(meta.settings,WAL_SETTINGS)&&
  meta.retainingSlots===0&&meta.walSenders===0&&meta.realPredecessorRows===128&&positive(meta.realOldMainJsonBytes,96*M)&&
  positive(meta.realPredecessorStoredBytes,64*G)&&Array.isArray(meta.predecessorRows)&&meta.predecessorRows.length===128&&
  meta.predecessorRows.every((r,i)=>Array.isArray(r)&&r.length===7&&r[0]===i&&Number.isSafeInteger(r[1])&&r[1]%128===i&&
   pin(r[2])&&pin(r[3])&&r[3]===r[4]&&positive(r[5],policy.maxNativeFrameBytes)&&positive(r[6],policy.maxNativeFrameBytes))&&
  meta.predecessorRows.reduce((n,r)=>n+r[6],0)===meta.realPredecessorStoredBytes,
  'actual main pointers, WAL settings, retaining processes or hot predecessor coverage differs');
 const seen=new Map();let total=0,allocated=0,count=0;const rowDigest=createHash('sha256');
 for(const record of censusRows){
  checkDeadline();const row=rows[count];assert(row&&record.height===row.height&&record.hash===row.hash&&record.rowSha256===sha(canonical(row))&&
   record.oldNativeSha256===row.oldNativeSha256&&record.newNativeSha256===row.newNativeSha256&&record.newNativeBytes===row.newNativeBytes&&
   Array.isArray(record.chunks)&&record.chunks.length===Math.ceil(row.newNativeBytes/65536)&&Array.isArray(record.existingVersions)&&
   record.existingVersions.length===record.chunks.length,'exact current native row and independently prepared corrected chunks differ');
  assert(record.spool&&positive(record.spool.allocatedBytes,130*M),'actual protected spool allocation missing');
  allocated+=record.spool.allocatedBytes;total+=record.newNativeBytes;rowDigest.update(canonical(record));
  assert(total<=policy.maxNativeBytes&&allocated<=policy.maxAllocatedStageBytes,'current complete native/spool bounds exceeded');
  for(const [i,part]of record.chunks.entries()){
   const size=Math.min(65536,row.newNativeBytes-i*65536),v=record.existingVersions[i];
   assert(Array.isArray(part)&&part.length===2&&pin(part[0])&&part[1]===size,'complete ordered chunk census differs');
   const value=[size,v];if(seen.has(part[0]))assert(equal(seen.get(part[0]),value),'same candidate chunk has inconsistent versions');else seen.set(part[0],value);
  }
  count++;if(count%16===0)await fence();
 }
 assert(count===rows.length&&total===rows.reduce((n,r)=>n+r.newNativeBytes,0),'capacity has an unmeasured or repeated native frame');
 let missingWireBytes=0,missingChunks=0;const wanted=[...seen.entries()].map(([h,[size,v]])=>[h,size,v]).sort((a,b)=>a[0].localeCompare(b[0]));
 for(let i=0;i<wanted.length;i+=512){
  checkDeadline();const batch=wanted.slice(i,i+512),actual=(await client.query(CAPACITY_CHUNKS_SQL,[JSON.stringify(batch.map(([h,size])=>[h,size]))])).rows;
  const missing=verifyChunkRows(actual,batch);missingWireBytes+=missing.missingWireBytes;missingChunks+=missing.missingChunks;
  if(i%8192===0)await fence();
 }
 const closing=chunkCatalog((await client.query(CHUNK_CATALOG_SQL)).rows[0]);assert(equal(closing,catalog),'candidate chunk catalog changed during capacity');
 await fence();
 const last128WireBytes=rows.slice(-128).reduce((n,r)=>n+r.newNativeBytes,0),reservation=dataReservation({missingWireBytes,missingChunks,uniqueChunks:seen.size,last128WireBytes,qualificationFileBytes});
 return {sourceBinding:q.sourceBinding,tip:q.tip,frames:count,exactWireBytes:total,allocatedStageBytes:allocated,
  uniqueChunks:seen.size,missingChunks,missingWireBytes,last128WireBytes,qualificationFileBytes,chunkCatalogSha256:catalog.catalogSha256,
  orderedChunkRowsSha256:rowDigest.digest('hex'),physicalGenerationSha256:sha(canonical(q.physicalGeneration)),hotReadWork,
  ...meta,...reservation,observedAtMonotonicNs:process.hrtime.bigint().toString(),publicationAuthority:false};
}

/** The native authority calls this before claims and at every actual writer frame.
 * running is an internal capability fact established by that exact process's
 * one-use claim, never a caller field from a request or a capacity document.
 */
export function validateResourceHeadroom(reservation,physical,running=false){
 assert(typeof running==='boolean'&&reservation&&Object.keys(reservation).sort().join(',')==='additionalDataBytes,additionalWalBytes,requiredDataInodes,requiredWalInodes'&&
  Object.values(reservation).every(n=>positive(n,64*G))&&reservation.additionalDataBytes>=4*G&&Math.min(reservation.requiredDataInodes,reservation.requiredWalInodes)>=128,'complete finite measured reservation required');
 const need=running?{dataAboveFloor:4*G,walFree:22*G+512*M,dataInodes:1024,walInodes:256}:
  {dataAboveFloor:reservation.additionalDataBytes,walFree:22*G+reservation.additionalWalBytes,dataInodes:reservation.requiredDataInodes,walInodes:reservation.requiredWalInodes};
 assert(equal(Object.keys(physical).sort(),Object.keys(need).sort())&&Object.entries(need).every(([k,n])=>Number.isSafeInteger(physical[k])&&physical[k]>=n),'actual data/WAL capacity crossed preserved physical floor');return true;
}

export function readResourceHeadroom(){
 assert(process.getuid()===0&&process.getgid()===0&&hostname().split('.')[0]==='pow-bitcoin-01','actual root capacity observer required');
 const code="import os,json\nd=os.statvfs('/data');w=os.statvfs('/var/lib/postgresql/16/main/pg_wal')\nassert os.stat('/data').st_dev==64514 and os.stat('/var/lib/postgresql/16/main/pg_wal').st_dev==64512\nprint(json.dumps({'dataAboveFloor':d.f_bavail*d.f_frsize-(d.f_blocks*d.f_frsize+9)//10,'walFree':w.f_bavail*w.f_frsize,'dataInodes':d.f_favail,'walInodes':w.f_favail}))";
 const raw=execFileSync('/usr/bin/python3',['-I','-B','-c',code],{encoding:'utf8',timeout:4000,maxBuffer:1024,env:{PATH:'/usr/bin:/bin',LC_ALL:'C'},stdio:['ignore','pipe','pipe']});
 const physical=JSON.parse(raw);assert(equal(Object.keys(physical).sort(),['dataAboveFloor','dataInodes','walFree','walInodes'])&&Object.values(physical).every(Number.isSafeInteger),'physical resource precision lost');return physical;
}
