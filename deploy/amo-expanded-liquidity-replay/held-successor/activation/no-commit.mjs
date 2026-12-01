/** Independent original-generation observer. Failure is always indeterminate. */
import {createHash} from "node:crypto";
import {isDeepStrictEqual as equal} from "node:util";
const sha=x=>createHash("sha256").update(x).digest("hex");
const hash=x=>typeof x==="string"&&/^[a-f0-9]{64}$/u.test(x);
const need=(x,m)=>{if(!x)throw Error(m);};
const SQL=`WITH p AS (SELECT * FROM jsonb_to_recordset($1::jsonb) AS j(height integer,hash text,main text,native text))
 SELECT count(*)::int AS matched FROM p JOIN proof_indexer.work_amo_block_transitions t ON t.network='livenet' AND t.block_height=p.height AND t.block_hash=p.hash
 JOIN proof_indexer.blocks b ON b.network=t.network AND b.height=t.block_height AND b.block_hash=t.block_hash AND b.canonical
 JOIN proof_indexer.work_transition_archive_v1 a ON a.network=t.network AND a.block_height=t.block_height AND a.block_hash=t.block_hash
 WHERE encode(sha256(jsonb_send(to_jsonb(t))),'hex')=p.main AND t.payload#>>'{__powNativeStorage,sha256}'=p.native AND a.payload->>'sha256'=p.native`;

export async function observeOriginalProductionGeneration({qualificationBytes,qualificationSha256,
 readProductionQualification,request,profile,readDrainFence,client,readDatabaseIdentity,
 readIndexTip,readActualMainnetHash,storageSql,catalogPin,stableJson,supersessions,openSession,closeSession}){
 need(Buffer.isBuffer(qualificationBytes)&&qualificationBytes.length>0&&qualificationBytes.length<=128*1024**2&&
  hash(qualificationSha256)&&sha(qualificationBytes)===qualificationSha256&&hash(catalogPin),"Protected production qualification required");
 const q=readProductionQualification(qualificationBytes,qualificationSha256);
 need(q.format==="work-amo-production-qualification-v1"&&q.qualified===true&&q.publicationAuthority===false&&
  equal(q.sourceBinding,profile.sourceBinding)&&q.ownerAuthoritySha256===request.ownerAuthoritySha256&&
  q.holdSha256===request.holdSha256&&q.attempt===request.attempt&&equal(q.tip,request.tip)&&
  q.databaseIdentity.systemIdentifier==="7652445986754609384"&&q.databaseIdentity.databaseName==="proof_indexer"&&
  q.databaseIdentity.port===5432&&q.anchor.height===profile.anchorHeight&&q.blocks.length===q.tip.height-profile.anchorHeight&&
  q.blocks.length>=797&&q.tip.height<=profile.lastHeight,"Wrong fresh production qualification scope");
 const rows=[q.anchor,...q.blocks].map((r,i)=>{
  need(r.height===profile.anchorHeight+i&&[r.hash,r.currentMainRowSha256,r.oldNativeSha256].every(hash)&&
   (!i||r.previousBlockHash===(i===1?q.anchor:q.blocks[i-2]).hash),"Original pointer lineage differs");
  return {height:r.height,hash:r.hash,main:r.currentMainRowSha256,native:r.oldNativeSha256};
 });
 need(rows.at(-1).hash===q.tip.hash,"Original pointer endpoint differs");
 const drain=await readDrainFence();
 need(drain?.holdSha256===q.holdSha256&&drain.supervisorInvocationId===request.supervisorInvocationId&&
  drain.exclusiveSupervisor===true&&drain.writerProcessesAbsent===true&&drain.controlledUnitsDrained===true,
  "No independently observed writer absence and retained hold");
 let document;
 await openSession();
 try{
  need(equal(await readDatabaseIdentity(client),q.databaseIdentity),"Independent session used another database");
  await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE READ ONLY DEFERRABLE");
  await client.query("SET LOCAL statement_timeout='35s'");
  await client.query("SET LOCAL lock_timeout='1s'");
  need(equal(await readIndexTip(client),q.tip)&&await readActualMainnetHash(q.tip.height)===q.tip.hash,"Original held checkpoint changed");
  const {rows:[catalog]}=await client.query("SELECT "+storageSql()+" AS catalog,to_regclass($1)::text AS supersessions",[supersessions]);
  need(catalog.supersessions===null&&sha(stableJson(catalog.catalog))===catalogPin,"Original native catalog differs");
  const {rows:[found]}=await client.query(SQL,[JSON.stringify(rows)]);
  need(found.matched===rows.length,"Original main or archive pointers differ");
  const {rows:[other]}=await client.query("SELECT count(*)::int AS publishers FROM pg_stat_activity WHERE pid<>pg_backend_pid() AND application_name='amo-expanded-native-publication'");
  need(other.publishers===0,"A native publication session still exists");
  const pointerDigestSha256=sha(rows.map(r=>[r.height,r.hash,r.main,r.native].join("|")).join("\n"));
  document={format:"pow-amo-production-original-generation-v1",outcome:"not-committed",freshSession:true,
   originalPointersVerified:true,writerProcessesAbsent:true,nativeSupersessionsAbsent:true,
   pointerDigestSha256,baselineCatalogSha256:catalogPin,checkedUnchangedPointers:rows.length,
   qualificationSha256,holdSha256:q.holdSha256,tip:q.tip,sourceBinding:q.sourceBinding,
   ownerAuthoritySha256:q.ownerAuthoritySha256,supervisorInvocationId:request.supervisorInvocationId,
   independentNoCommitObserved:true,originalRuntimeSafeToRestore:true,publicationAuthority:false};
 }finally{try{await client.query("ROLLBACK");}finally{await closeSession();}}
 need(equal(await readDrainFence(),drain),"Writer process, hold or source changed across original-generation readback");
 return Object.freeze(document);
}
