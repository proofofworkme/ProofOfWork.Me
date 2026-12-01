/** Production-only independent installed generation verification.
 * New tuples must originate in the protected, source-bound atomic writer
 * transaction. Existing chunk bytes were actually hashed by the completed wire
 * census; tuple/catalog identities preserve that proof. No writer reply or caller
 * availability flag is a substitute for those independent observations.
 */
import assert from 'node:assert/strict';
import {isDeepStrictEqual as equal} from 'node:util';
import {createHash} from 'node:crypto';
import {canonical} from '../native-provider/replay.mjs';
import {verifyChunkRows} from './physical-capacity.mjs';
import {GENERATION_ROWS_SQL,validateGeneration} from '../../physical-generation.mjs';
import {GOVERNED_RELATIONAL_BINDINGS_SQL} from '../../relations.mjs';
import {supersessions} from '../../storage.mjs';
import {CHUNK_CATALOG_SQL} from './physical-capacity-sql.mjs';
const pin=x=>typeof x==='string'&&/^[a-f0-9]{64}$/u.test(x);
export const CANDIDATE_TRANSACTION_SQL=`SELECT pg_current_xact_id_if_assigned()::text AS current_xid,
 pg_snapshot_xmax(pg_current_snapshot())::text AS horizon,pg_xact_status($1::xid8) AS status`;
export const CANDIDATE_CHUNKS_SQL=`WITH wanted AS MATERIALIZED (SELECT v->>0 AS hash,(v->>1)::integer AS bytes FROM jsonb_array_elements($1::jsonb) v)
 SELECT w.hash,w.bytes,c.tableoid::oid::text AS tableoid,c.xmin::text AS xmin,c.ctid::text AS ctid,
 octet_length(c.data)::integer AS actual_bytes FROM wanted w LEFT JOIN proof_indexer.work_transition_chunks_v1 c
 ON c.hash=decode(w.hash,'hex') ORDER BY w.hash`;
export const CANDIDATE_FRAME_SQL=`SELECT d.qualification_sha256=$3 AND d.manifest_sha256=$4 AND d.source_commit=$5 AND d.source_tree=$6
 AND d.through_height=$7 AND d.through_hash=$8 AND d.incident_txid=$9 AND d.relational_bindings=$10::jsonb
 AND encode(sha256(jsonb_send(d.old_main)),'hex')=$11 AND d.xmin::text=$12 AS provenance,
 to_jsonb(t)-ARRAY['payload','event_set_sha256']=d.old_main-ARRAY['payload','event_set_sha256']
 AND d.old_main->>'event_set_sha256'=$13 AND t.event_set_sha256=$14 AND t.xmin::text=$12
 AND t.payload->'__powNativeStorage'=jsonb_build_object('model','proof-indexer-native-transition-chunks-v1','sha256',$15::text)
 AND t.payload-'__powNativeStorage'=proof_indexer.work_transition_metadata_v1(((d.old_main->'payload')-'__powNativeStorage'::text)||$16::jsonb)
 AND d.old_archive_sha256=$17 AND a.payload->>'sha256'=$17 AND d.new_manifest=$18::jsonb AS pointers
 FROM proof_indexer.work_amo_block_transitions t JOIN ${supersessions} d USING(network,block_height,block_hash)
 JOIN proof_indexer.work_transition_archive_v1 a USING(network,block_height,block_hash)
 JOIN proof_indexer.blocks b ON b.network=t.network AND b.height=t.block_height AND b.block_hash=t.block_hash AND b.canonical
 WHERE t.network='livenet' AND t.block_height=$1 AND t.block_hash=$2`;
export const CANDIDATE_HOT_SQL=`SELECT s.slot::integer AS slot,s.block_height::integer AS height,s.block_hash AS hash,
 d.new_manifest->>'bytes' AS native_bytes,s.xmin::text AS xmin,
 COALESCE(b.canonical AND t.payload#>>'{__powNativeStorage,sha256}'=s.payload_sha256 AND
 s.payload_sha256=d.new_manifest->>'sha256' AND encode(sha256(jsonb_send(s.payload)),'hex')=s.payload_sha256 AND
 proof_indexer.work_transition_metadata_v1(s.payload)=t.payload-'__powNativeStorage',false) AS verified
 FROM proof_indexer.work_transition_hot_slots_v1 s LEFT JOIN ${supersessions} d
 ON d.network=s.network AND d.block_height=s.block_height AND d.block_hash=s.block_hash
 LEFT JOIN proof_indexer.blocks b ON b.network=s.network AND b.height=s.block_height AND b.block_hash=s.block_hash
 LEFT JOIN proof_indexer.work_amo_block_transitions t ON t.network=s.network AND t.block_height=s.block_height AND t.block_hash=s.block_hash
 WHERE s.network='livenet' AND s.slot BETWEEN $1 AND $2 ORDER BY s.slot`;
export function verifyCandidateChunkRows(observed,wanted,catalog,transaction){
 assert(observed.length===wanted.length,'candidate chunk membership incomplete');
 for(const [i,r]of observed.entries()){
  const [hash,size,old]=wanted[i];assert(r.hash===hash&&r.bytes===size&&r.actual_bytes===size&&r.tableoid===catalog.tableoid,'candidate chunk hash identity or length differs');
  if(old===null)assert(r.xmin===transaction.transactionXmin&&transaction.transactionEpoch===catalog.xidEpoch,'new chunk was not created by the actual source-bound publication transaction');
  else assert(r.xmin===old.xmin&&r.ctid===old.ctid&&r.tableoid===old.tableoid&&old.bytes===size,'previously hashed chunk tuple changed');
 }
}
function catalog(raw){
 assert(raw?.contract_valid===true&&pin(raw.catalog_sha256)&&pin(raw.storage_contract_sha256),'validated immutable candidate chunk CHECK/catalog missing');
 return {tableoid:raw.tableoid,relfilenode:raw.relfilenode,xidEpoch:raw.xid_epoch,catalogSha256:raw.catalog_sha256,storageContractSha256:raw.storage_contract_sha256};
}
export async function verifyCandidatePrewrite(client,proof){
 const c=catalog((await client.query(CHUNK_CATALOG_SQL)).rows[0]);assert(equal(c,proof.header.chunkCatalog),'pre-write chunk catalog changed');
 const seen=new Map(),digest=createHash('sha256');
 for(const r of proof.rows){digest.update(canonical(r));for(const [i,[h,size]]of r.chunks.entries()){
  const value=[size,r.existingVersions[i]];if(seen.has(h))assert(equal(seen.get(h),value),'pre-write repeated chunk differs');else seen.set(h,value);
 }}
 const wanted=[...seen].map(([h,[size,v]])=>[h,size,v]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
 let absent=0;
 for(let i=0;i<wanted.length;i+=512){const batch=wanted.slice(i,i+512),rows=(await client.query(CANDIDATE_CHUNKS_SQL,[JSON.stringify(batch.map(([h,size])=>[h,size]))])).rows;
  absent+=verifyChunkRows(rows,batch).missingChunks;
 }
 assert(equal(catalog((await client.query(CHUNK_CATALOG_SQL)).rows[0]),c),'pre-write catalog changed at close');
 return {orderedChunkRowsSha256:digest.digest('hex'),chunkCatalog:c,prewriteAbsentChunks:absent,prewriteChunkKeys:wanted.length};
}
export async function verifyCandidateGeneration({client,qualification:q,qualificationSha256,manifestSha256,proof,transaction,checkDeadline,verifyOwner}){
 validateGeneration(q.physicalGeneration);
 assert(q.format==='work-amo-production-qualification-v1'&&q.qualified===true&&q.publicationAuthority===false&&pin(qualificationSha256)&&pin(manifestSha256)&&
  proof?.publicationAuthority===false&&Array.isArray(proof.rows)&&proof.rows.length===q.blocks.length&&
  transaction?.format==='pow-amo-production-transaction-v1'&&transaction.commitProved===false&&transaction.publicationAuthority===false&&
  transaction.databaseIdentity&&equal(transaction.databaseIdentity,q.databaseIdentity)&&transaction.backendStartedUs&&transaction.prewrite&&
  transaction.qualificationSha256===qualificationSha256&&transaction.holdSha256===q.holdSha256&&equal(transaction.sourceBinding,q.sourceBinding)&&
  /^[1-9][0-9]*$/u.test(transaction.transactionId)&&String(BigInt(transaction.transactionId)>>32n)===transaction.transactionEpoch&&
  String(BigInt(transaction.transactionId)&0xffffffffn)===transaction.transactionXmin,'authenticated real producer transaction required');
 const fence=async()=>{checkDeadline();assert(await verifyOwner()===true,'actual production owner changed');};
 const digest=createHash('sha256');for(const r of proof.rows)digest.update(canonical(r));
 assert(transaction.prewrite.orderedChunkRowsSha256===digest.digest('hex')&&equal(transaction.prewrite.chunkCatalog,proof.header.chunkCatalog),'actual transaction pre-write absence census differs');
 await fence();const observed=(await client.query(CANDIDATE_TRANSACTION_SQL,[transaction.transactionId])).rows;
 assert(observed.length===1&&/^[1-9][0-9]*$/u.test(observed[0].horizon)&&
  (observed[0].current_xid===transaction.transactionId&&observed[0].status==='in progress'||
   observed[0].status==='committed'&&BigInt(observed[0].horizon)>BigInt(transaction.transactionId)),
  'full transaction status/horizon does not prove this installed generation');
 const c=catalog((await client.query(CHUNK_CATALOG_SQL)).rows[0]);assert(equal(c,proof.header.chunkCatalog)&&c.xidEpoch===transaction.transactionEpoch,'chunk physical/catalog generation changed');
 const all=[q.anchor,...q.blocks];
 for(let start=0;start<all.length;start+=16){
  const batch=all.slice(start,start+16),got=(await client.query(GENERATION_ROWS_SQL,[JSON.stringify(batch.map(r=>[r.height,r.hash]))])).rows;
  assert(got.length===batch.length,'original generation row omitted');
  for(const [i,r]of got.entries()){
   const old=q.physicalGeneration.rows[start+i],b=batch[i];
   assert(r.height===b.height&&r.hash===b.hash&&r.native_sha===old.nativeSha256&&Number(r.native_bytes)===old.nativeBytes&&r.manifest_sha===old.manifestSha256&&
    r.parts===old.parts&&r.present===old.parts&&r.archive_generation_sha===old.archiveGenerationSha256&&r.canonical_generation_sha===old.canonicalGenerationSha256&&
    r.chunks_generation_sha===old.chunksGenerationSha256,'immutable original archive, canonical row or ordered chunks changed');
   if(start+i===0)assert(r.main_sha===old.mainSha256&&r.main_generation_sha===old.mainGenerationSha256,'original anchor changed');
  }
  await fence();
 }
 const seen=new Map();
 for(const [i,b]of q.blocks.entries()){
  const r=proof.rows[i];assert(r.height===b.height&&r.hash===b.hash&&r.oldNativeSha256===b.oldNativeSha256&&r.newNativeSha256===b.newNativeSha256&&r.newNativeBytes===b.newNativeBytes,'corrected source row differs');
  const expected={model:'audit31-native-jsonb-chunks-v1',sha256:r.newNativeSha256,bytes:r.newNativeBytes,parts:r.chunks.map(p=>p[0])};
  const observed=(await client.query(CANDIDATE_FRAME_SQL,[b.height,b.hash,qualificationSha256,manifestSha256,q.sourceBinding.sourceCommit,q.sourceBinding.sourceTree,
   q.tip.height,q.tip.hash,q.declaration.txid,JSON.stringify(b.relationalBindings),b.currentMainRowSha256,transaction.transactionXmin,
   b.oldEventSetCommitment.sha256,b.newEventSetCommitment.sha256,b.newNativeSha256,JSON.stringify(b.replacementFields),b.oldNativeSha256,JSON.stringify(expected)])).rows;
  assert(observed.length===1&&observed[0].provenance===true&&observed[0].pointers===true,'installed exact publication row/provenance differs');
  const relational=(await client.query(GOVERNED_RELATIONAL_BINDINGS_SQL,[b.height,b.hash])).rows;
  assert(relational.length===1&&equal(relational[0],b.relationalBindings),'governed relational rows changed');
  for(const [j,[h,size]]of r.chunks.entries()){const v=[size,r.existingVersions[j]];if(seen.has(h))assert(equal(seen.get(h),v),'repeated chunk census differs');else seen.set(h,v);}
  if(i%16===0)await fence();
 }
 const wanted=[...seen].map(([h,[size,v]])=>[h,size,v]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
 for(let i=0;i<wanted.length;i+=512){const batch=wanted.slice(i,i+512);checkDeadline();verifyCandidateChunkRows((await client.query(CANDIDATE_CHUNKS_SQL,[JSON.stringify(batch.map(([h,size])=>[h,size]))])).rows,batch,c,transaction);if(i%8192===0)await fence();}
 let hotBytes=0;
 for(let start=0;start<128;start+=8){
  const rows=(await client.query(CANDIDATE_HOT_SQL,[start,start+7])).rows;
  assert(rows.length===8,'current hot membership incomplete');
  for(const [i,r]of rows.entries())assert(r.slot===start+i&&r.height%128===r.slot&&r.height>q.tip.height-128&&r.height<=q.tip.height&&
   q.blocks[r.height-q.anchor.height-1]?.hash===r.hash&&r.xmin===transaction.transactionXmin&&r.verified===true&&Number(r.native_bytes)===q.blocks[r.height-q.anchor.height-1]?.newNativeBytes,'current corrected hot payload failed actual hashing');
  hotBytes+=rows.reduce((n,r)=>n+Number(r.native_bytes),0);await fence();
 }
 assert(equal(catalog((await client.query(CHUNK_CATALOG_SQL)).rows[0]),c),'candidate chunk catalog changed at close');await fence();
 return {frames:q.blocks.length,chunks:seen.size,hotFrames:128,hotNativeBytes:hotBytes,publicationAuthority:false};
}
