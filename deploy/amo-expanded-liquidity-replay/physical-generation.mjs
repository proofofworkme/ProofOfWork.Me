/** Read-only physical-generation witness. Captured only after full native verification in the same RR snapshot.
 * SQL tuple identities are not native byte proofs by themselves. A completed
 * source-bound producer must authenticate the original full pass and this witness.
 */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as equal} from 'node:util';
import {AMO_REPLAY_POLICY as policy} from './limits.mjs';
import {GOVERNED_RELATIONAL_BINDINGS_SQL} from './relations.mjs';
import {nativeTransitionStorageContractReady,nativeTransitionStorageContractSql} from '../../server/db/native-transition-storage.mjs';

export const GENERATION_FORMAT='work-amo-physical-generation-v1';
const sha=b=>createHash('sha256').update(b).digest('hex');
const stable=x=>x&&typeof x==='object'?Array.isArray(x)?x.map(stable):Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const digest=x=>sha(JSON.stringify(stable(x)));
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/u.test(x);
const exact=(x,keys)=>x&&equal(Object.keys(x).sort(),[...keys].sort());
const point=x=>exact(x,['height','hash'])&&Number.isSafeInteger(x.height)&&hash(x.hash);
const names="'work_transition_archive_v1','work_transition_chunks_v1','work_transition_hot_slots_v1','work_amo_block_transitions','blocks'";
// Only catalog metadata. Include physical relation and TOAST identity; tuple
// versions for constraints, triggers, attributes and procedures expose a restored
// catalog after DDL. pg_class statistics changes are deliberately not authority.
export const GENERATION_CATALOG_SQL=`WITH selected AS MATERIALIZED (
 SELECT c.oid,c.reltoastrelid,c.relowner,c.relnamespace FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname='proof_indexer' AND c.relname IN (${names})),
 members AS MATERIALIZED (SELECT oid FROM selected UNION SELECT reltoastrelid FROM selected WHERE reltoastrelid<>0),
 versions AS (
 SELECT 'attribute'::text AS kind,a.attrelid::text||':'||a.attnum::text AS id,a.xmin::text AS xmin,a.ctid::text AS ctid
 FROM pg_attribute a WHERE a.attrelid IN (SELECT oid FROM members) AND a.attnum>0 AND NOT a.attisdropped
 UNION ALL SELECT 'constraint',c.oid::text,c.xmin::text,c.ctid::text FROM pg_constraint c WHERE c.conrelid IN (SELECT oid FROM members)
 UNION ALL SELECT 'trigger',t.oid::text,t.xmin::text,t.ctid::text FROM pg_trigger t WHERE t.tgrelid IN (SELECT oid FROM members)
 UNION ALL SELECT 'index',i.indexrelid::text,i.xmin::text,i.ctid::text FROM pg_index i WHERE i.indrelid IN (SELECT oid FROM members)
 UNION ALL SELECT 'function',p.oid::text,p.xmin::text,p.ctid::text FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname='proof_indexer' AND p.proname IN ('reject_work_transition_archive_mutation_v1','reconstruct_work_transition_payload_v1',
 'insert_work_transition_archive_native_v1','work_transition_metadata_v1','verify_work_transition_hot_slot_v1','encode_native_work_transition_v1','read_work_transition_payload_v1')
 UNION ALL SELECT 'role',r.oid::text,r.xmin::text,r.ctid::text FROM pg_authid r WHERE r.oid IN (SELECT relowner FROM selected)
 UNION ALL SELECT 'namespace',n.oid::text,n.xmin::text,n.ctid::text FROM pg_namespace n WHERE n.oid IN (SELECT relnamespace FROM selected))
 SELECT jsonb_build_object('xidEpoch',floor(pg_snapshot_xmax(pg_current_snapshot())::text::numeric/4294967296)::text,'relations',(SELECT jsonb_agg(jsonb_build_array(c.oid::text,c.relname,c.relkind,c.relowner::text,
 c.relnamespace::text,pg_relation_filenode(c.oid)::text,c.reltablespace::text,c.reltoastrelid::text,c.relacl,c.relrowsecurity,c.relforcerowsecurity)
 ORDER BY c.oid) FROM pg_class c WHERE c.oid IN (SELECT oid FROM members)),
 'versions',(SELECT jsonb_agg(jsonb_build_array(kind,id,xmin,ctid) ORDER BY kind,id) FROM versions)) AS generation_catalog`;
// At most sixteen frames, each <=2048 chunk references. Never select chunk.data,
// reconstruct JSON, or globally aggregate an unbounded chunk set.
export const GENERATION_ROWS_SQL=`WITH wanted AS MATERIALIZED (
 SELECT (v->>0)::integer AS height,v->>1 AS hash FROM jsonb_array_elements($1::jsonb) v),
 selected AS MATERIALIZED (
 SELECT w.height,w.hash,a.tableoid::oid AS aoid,a.xmin::text AS axmin,a.ctid::text AS actid,a.payload AS manifest,
 t.tableoid::oid AS toid,t.xmin::text AS txmin,t.ctid::text AS tctid,
 encode(sha256(jsonb_send(to_jsonb(t))),'hex') AS main_sha,
 b.tableoid::oid AS boid,b.xmin::text AS bxmin,b.ctid::text AS bctid
 FROM wanted w JOIN proof_indexer.blocks b ON b.network='livenet' AND b.height=w.height AND b.block_hash=w.hash AND b.canonical
 JOIN proof_indexer.work_amo_block_transitions t ON t.network=b.network AND t.block_height=b.height AND t.block_hash=b.block_hash
 JOIN proof_indexer.work_transition_archive_v1 a ON a.network=b.network AND a.block_height=b.height AND a.block_hash=b.block_hash),
 gathered AS (
 SELECT s.*,p.proof FROM selected s CROSS JOIN LATERAL (
 SELECT jsonb_build_object('parts',count(*)::integer,'present',count(c.hash)::integer,
 'sha256',encode(sha256(convert_to(COALESCE(jsonb_agg(jsonb_build_array(p.ord,p.hash,c.tableoid::oid::text,pg_relation_filenode(c.tableoid)::text,c.xmin::text,c.ctid::text)
 ORDER BY p.ord),'[]'::jsonb)::text,'UTF8')),'hex')) AS proof
 FROM jsonb_array_elements_text(s.manifest->'parts') WITH ORDINALITY p(hash,ord)
 LEFT JOIN proof_indexer.work_transition_chunks_v1 c ON c.hash=decode(p.hash,'hex')) p)
 SELECT height,hash,main_sha,manifest->>'sha256' AS native_sha,(manifest->>'bytes') AS native_bytes,
 encode(sha256(jsonb_send(manifest)),'hex') AS manifest_sha,(proof->>'parts')::integer AS parts,(proof->>'present')::integer AS present,
 encode(sha256(convert_to(jsonb_build_array(aoid::text,axmin,actid,toid::text,txmin,tctid,boid::text,bxmin,bctid,
 manifest->>'model',proof->>'sha256')::text,'UTF8')),'hex') AS generation_sha,
 encode(sha256(convert_to(jsonb_build_array(aoid::text,pg_relation_filenode(aoid)::text,axmin,actid)::text,'UTF8')),'hex') AS archive_generation_sha,
 encode(sha256(convert_to(jsonb_build_array(toid::text,pg_relation_filenode(toid)::text,txmin,tctid)::text,'UTF8')),'hex') AS main_generation_sha,
 encode(sha256(convert_to(jsonb_build_array(boid::text,pg_relation_filenode(boid)::text,bxmin,bctid)::text,'UTF8')),'hex') AS canonical_generation_sha,
 proof->>'sha256' AS chunks_generation_sha
 FROM gathered ORDER BY height`;
export const GENERATION_HOT_SQL=`SELECT s.slot::integer AS slot,s.block_height::integer AS height,s.block_hash AS hash,a.payload->>'bytes' AS native_bytes,
 COALESCE(b.canonical AND t.payload#>>'{__powNativeStorage,sha256}'=s.payload_sha256 AND
 s.payload_sha256=a.payload->>'sha256' AND encode(sha256(jsonb_send(s.payload)),'hex')=s.payload_sha256,false) AS verified
 FROM proof_indexer.work_transition_hot_slots_v1 s LEFT JOIN proof_indexer.work_transition_archive_v1 a
 ON a.network=s.network AND a.block_height=s.block_height AND a.block_hash=s.block_hash
 LEFT JOIN proof_indexer.blocks b ON b.network=s.network AND b.height=s.block_height AND b.block_hash=s.block_hash
 LEFT JOIN proof_indexer.work_amo_block_transitions t ON t.network=s.network AND t.block_height=s.block_height AND t.block_hash=s.block_hash
 WHERE s.network='livenet' AND s.slot BETWEEN $1 AND $2 ORDER BY s.slot`;

const fields=['format','sourceBinding','databaseIdentity','anchor','selected','frames','storageContractSha256','catalogSha256','rows','rowsSha256','publicationAuthority','fullPhysicalVerificationRequired'];
const rowFields=['height','hash','mainSha256','nativeSha256','nativeBytes','manifestSha256','parts','generationSha256','archiveGenerationSha256','mainGenerationSha256','canonicalGenerationSha256','chunksGenerationSha256'];
export function validateGeneration(p){
 assert(exact(p,fields)&&p.format===GENERATION_FORMAT&&p.publicationAuthority===false&&p.fullPhysicalVerificationRequired===true&&
  point(p.anchor)&&p.anchor.height===policy.anchorHeight&&point(p.selected)&&Number.isSafeInteger(p.frames)&&p.frames>0&&p.frames<=policy.maxReplayBlocks&&
  p.selected.height===p.anchor.height+p.frames&&hash(p.storageContractSha256)&&hash(p.catalogSha256)&&hash(p.rowsSha256)&&
  p.sourceBinding&&hash(p.sourceBinding.sourceManifestSha256)&&p.databaseIdentity&&typeof p.databaseIdentity.systemIdentifier==='string'&&
  Array.isArray(p.rows)&&p.rows.length===p.frames+1,'physical generation type, source or finite scope differs');
 for(const [i,r]of p.rows.entries())assert(exact(r,rowFields)&&r.height===p.anchor.height+i&&hash(r.hash)&&
  ['mainSha256','nativeSha256','manifestSha256','generationSha256','archiveGenerationSha256','mainGenerationSha256','canonicalGenerationSha256','chunksGenerationSha256'].every(k=>hash(r[k]))&&Number.isSafeInteger(r.nativeBytes)&&
  r.nativeBytes>0&&r.nativeBytes<=policy.maxNativeFrameBytes&&Number.isSafeInteger(r.parts)&&r.parts===Math.ceil(r.nativeBytes/65536),
  'physical generation row or complete chunk membership differs');
 assert(p.rows[0].hash===p.anchor.hash&&p.rows.at(-1).hash===p.selected.hash&&digest(p.rows)===p.rowsSha256,
  'physical generation ordered row digest differs');return p;
}
async function one(client,sql,args=[]){const out=await client.query(sql,args);assert.equal(out.rows.length,1,'one generation result required');return out.rows[0];}
async function catalog(client,checkDeadline){
 checkDeadline();const contract=(await one(client,'SELECT '+nativeTransitionStorageContractSql()+' AS contract')).contract;
 assert(nativeTransitionStorageContractReady(contract),'current immutable storage contract changed');
 const c=(await one(client,GENERATION_CATALOG_SQL)).generation_catalog;
 assert(c&&typeof c.xidEpoch==='string'&&/^(0|[1-9][0-9]*)$/u.test(c.xidEpoch)&&Array.isArray(c.relations)&&c.relations.length>=5&&c.relations.length<=10&&Array.isArray(c.versions)&&c.versions.length>0&&c.versions.length<=2048,
  'complete bounded physical catalog identity required');
 checkDeadline();return {storageContractSha256:digest(contract),catalogSha256:digest(c)};
}
function witnesses(anchor,rows){
 assert(Array.isArray(rows)&&rows.length>0&&rows.length<=policy.maxReplayBlocks&&anchor.height===policy.anchorHeight,'bounded complete generation rows required');
 const all=[anchor,...rows];
 for(const [i,r]of all.entries())assert(r.height===policy.anchorHeight+i&&hash(r.hash)&&hash(r.currentMainRowSha256)&&hash(r.oldNativeSha256)&&
  (!i||r.previousBlockHash===all[i-1].hash),'generation witness canonical range differs');
 return all;
}
async function census(client,all,checkDeadline){
 const observed=[];
 for(let start=0;start<all.length;start+=16){
  checkDeadline();const batch=all.slice(start,start+16),{rows}=await client.query(GENERATION_ROWS_SQL,[JSON.stringify(batch.map(r=>[r.height,r.hash]))]);
  assert.equal(rows.length,batch.length,'generation frame membership is incomplete or repeated');
  for(const [i,r]of rows.entries()){
   const b=batch[i],bytes=Number(r.native_bytes);
   assert(r.height===b.height&&r.hash===b.hash&&r.main_sha===b.currentMainRowSha256&&r.native_sha===b.oldNativeSha256&&
    Number.isSafeInteger(bytes)&&bytes>0&&bytes<=policy.maxNativeFrameBytes&&(b.oldNativeBytes===undefined||bytes===b.oldNativeBytes)&&
    r.parts===r.present&&r.parts===Math.ceil(bytes/65536)&&hash(r.manifest_sha)&&['generation_sha','archive_generation_sha','main_generation_sha','canonical_generation_sha','chunks_generation_sha'].every(k=>hash(r[k])),
    'generation archive, pointer, canonical membership or immutable chunks changed');
   observed.push({height:r.height,hash:r.hash,mainSha256:r.main_sha,nativeSha256:r.native_sha,nativeBytes:bytes,
    manifestSha256:r.manifest_sha,parts:r.parts,generationSha256:r.generation_sha,archiveGenerationSha256:r.archive_generation_sha,
    mainGenerationSha256:r.main_generation_sha,canonicalGenerationSha256:r.canonical_generation_sha,chunksGenerationSha256:r.chunks_generation_sha});
  }
  checkDeadline();
 }
 return observed;
}
export async function verifyGenerationHot(client,checkDeadline){
 let nativeBytes=0;
 for(let start=0;start<128;start+=8){
  checkDeadline();const {rows}=await client.query(GENERATION_HOT_SQL,[start,start+7]);
  assert(rows.length===8&&rows.every((r,i)=>r.slot===start+i&&Number.isSafeInteger(r.height)&&r.height%128===r.slot&&hash(r.hash)&&r.verified===true&&Number.isSafeInteger(Number(r.native_bytes))&&Number(r.native_bytes)>0&&Number(r.native_bytes)<=policy.maxNativeFrameBytes),
   'current 128 hot payloads failed fresh bounded physical hashing');
  nativeBytes+=rows.reduce((n,r)=>n+Number(r.native_bytes),0);checkDeadline();
 }
 return {frames:128,nativeBytes};
}
export async function captureGeneration(client,{rows,anchor,sourceBinding,databaseIdentity,checkDeadline}){
 assert.equal((await one(client,'SHOW transaction_isolation')).transaction_isolation,'repeatable read');
 assert.equal((await one(client,'SHOW transaction_read_only')).transaction_read_only,'on');
 const all=witnesses(anchor,rows),c=await catalog(client,checkDeadline),seen=await census(client,all,checkDeadline);
 const p={format:GENERATION_FORMAT,sourceBinding:structuredClone(sourceBinding),databaseIdentity:structuredClone(databaseIdentity),
  anchor:{height:anchor.height,hash:anchor.hash},selected:{height:rows.at(-1).height,hash:rows.at(-1).hash},frames:rows.length,...c,
  rows:seen,rowsSha256:digest(seen),publicationAuthority:false,fullPhysicalVerificationRequired:true};
 return validateGeneration(p);
}
export async function verifyGeneration(client,p,{rows,anchor,sourceBinding,databaseIdentity,checkDeadline}){
 validateGeneration(p);const all=witnesses(anchor,rows);
 assert(equal(p.sourceBinding,sourceBinding)&&equal(p.databaseIdentity,databaseIdentity)&&p.frames===rows.length&&
  equal(p.anchor,{height:anchor.height,hash:anchor.hash})&&equal(p.selected,{height:rows.at(-1).height,hash:rows.at(-1).hash}),
  'generation proof source, database, range or row origin differs');
 assert.equal((await one(client,'SHOW transaction_read_only')).transaction_read_only,'on');
 const c=await catalog(client,checkDeadline);
 assert(c.storageContractSha256===p.storageContractSha256&&c.catalogSha256===p.catalogSha256,'physical catalog or relation generation changed');
 assert(equal(await census(client,all,checkDeadline),p.rows),'physical tuple generation changed; full re-verification required');
 for(const row of rows){
  checkDeadline();assert(row.relationalBindings&&equal(await one(client,GOVERNED_RELATIONAL_BINDINGS_SQL,[row.height,row.hash]),row.relationalBindings),
   'original relational evidence changed during generation reuse');
 }
 checkDeadline();return true;
}
