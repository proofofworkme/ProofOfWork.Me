/** Tiny real PostgreSQL16 fixture. Requires an explicitly provisioned isolated Unix socket; never accepts a production URL. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import pg from 'pg';
import {captureGeneration,verifyGeneration,verifyGenerationHot,GENERATION_ROWS_SQL} from './physical-generation.mjs';
import {nativeTransitionStorageContractReady,nativeTransitionStorageContractSql} from '../../server/db/native-transition-storage.mjs';
import {GOVERNED_RELATIONAL_BINDINGS_SQL} from './relations.mjs';
const base='/data/amo-implementation-tests-20261201-xm9w4mzq';
const socket=process.env.AMO_GENERATION_TEST_SOCKET,tablespace=process.env.AMO_GENERATION_TEST_TABLESPACE;
assert(socket?.startsWith(base+'/tmp/generation-')&&socket.endsWith('/socket')&&tablespace===socket.slice(0,-7)+'/tablespace');
const root=base+'/source';
const writer=new pg.Client({host:socket,port:55448,user:'postgres',database:'postgres'});
const reader=new pg.Client({host:socket,port:55448,user:'postgres',database:'postgres',options:'-c default_transaction_read_only=on -c temp_file_limit=32768 -c work_mem=4096 -c statement_timeout=40000'});
const hash=n=>n.toString(16).padStart(64,'0');
const sourceBinding={sourceCommit:'a'.repeat(40),sourceTree:'b'.repeat(40),baselineCommit:'2084747c3f8c2a9928b0698254641b312edf1d1d',
 sourceManifestSha256:hash(1),baselineSourceSha256:hash(2),candidateSourceSha256:hash(3),dependencySha256:hash(4)};
let checks=0,rows,anchor,db,proof;
const deadline=Date.now()+240000;
const checkDeadline=()=>assert(Date.now()<deadline,'fixture deadline');
const one=async(c,q,a=[])=>{const r=await c.query(q,a);assert.equal(r.rows.length,1);return r.rows[0];};
const file=p=>readFileSync(root+'/'+p,'utf8');
async function snapshot(fn){await reader.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');try{return await fn();}finally{await reader.query('ROLLBACK');}}
async function witness(){
 const found=(await writer.query(`SELECT t.block_height AS height,t.block_hash AS hash,t.previous_block_hash AS "previousBlockHash",
 encode(sha256(jsonb_send(to_jsonb(t))),'hex') AS "currentMainRowSha256",a.payload->>'sha256' AS "oldNativeSha256",
 (a.payload->>'bytes')::integer AS "oldNativeBytes" FROM proof_indexer.work_amo_block_transitions t JOIN proof_indexer.work_transition_archive_v1 a
 USING(network,block_height,block_hash) ORDER BY t.block_height`)).rows;
 anchor=found[0];rows=found.slice(1);
 for(const row of rows)row.relationalBindings=await one(writer,GOVERNED_RELATIONAL_BINDINGS_SQL,[row.height,row.hash]);
}
async function capture(){
 await witness();proof=await snapshot(async()=>{
  const valid=await one(reader,`SELECT count(*)::int AS n FROM proof_indexer.work_transition_archive_v1 a
   WHERE proof_indexer.reconstruct_work_transition_payload_v1(a.payload) IS NOT NULL`);
  assert.equal(valid.n,130);
  return captureGeneration(reader,{rows,anchor,sourceBinding,databaseIdentity:db,checkDeadline});
 });
 await snapshot(()=>verifyGeneration(reader,proof,{rows,anchor,sourceBinding,databaseIdentity:db,checkDeadline}));
}
async function rejectGeneration(pattern){await assert.rejects(snapshot(()=>verifyGeneration(reader,proof,{rows,anchor,sourceBinding,databaseIdentity:db,checkDeadline})),pattern);checks++;}
async function mutate(sql,args=[]){await writer.query('BEGIN');try{await writer.query('SET LOCAL session_replication_role=replica');await writer.query(sql,args);await writer.query('COMMIT');}catch(e){await writer.query('ROLLBACK');throw e;}}
try{
 await writer.connect();await reader.connect();
 assert.equal((await one(writer,"SELECT current_setting('server_version_num')::int AS v")).v>=160000,true);
 const baseline=JSON.parse(file('deploy/work-batch-replay/catalog-baseline.json'));
 const archive=baseline.relations.find(r=>r.name==='work_transition_archive_v1');
 const columns=archive.columns.map(([name,type,required,,,initial])=>'"'+name+'" '+type+(required?' NOT NULL':'')+(initial?' DEFAULT '+initial:''));
 await writer.query("CREATE TABLESPACE proof_indexer_large_state_v1 LOCATION '"+tablespace+"'");
 await writer.query(`CREATE ROLE proof_indexer NOLOGIN; CREATE ROLE fixture_api LOGIN IN ROLE proof_indexer;
 REVOKE EXECUTE ON FUNCTION pg_catalog.pg_control_system() FROM PUBLIC;CREATE SCHEMA proof_indexer AUTHORIZATION proof_indexer;
 CREATE TABLE proof_indexer.work_amo_block_transitions (${columns.join(',')},PRIMARY KEY(network,block_height),UNIQUE(network,block_hash));
 ALTER TABLE proof_indexer.work_amo_block_transitions OWNER TO proof_indexer;
 CREATE FUNCTION proof_indexer.reject_work_amo_block_transitions_update() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN RAISE EXCEPTION 'Immutable transition';END$$;
 CREATE TRIGGER work_amo_block_transitions_immutable BEFORE UPDATE ON proof_indexer.work_amo_block_transitions FOR EACH ROW EXECUTE FUNCTION proof_indexer.reject_work_amo_block_transitions_update();
 CREATE FUNCTION proof_indexer.enqueue_livenet_readiness_epoch() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN RETURN NULL;END$$;
 CREATE TRIGGER readiness_epoch_work_amo_block_transitions AFTER INSERT OR DELETE OR UPDATE OR TRUNCATE ON proof_indexer.work_amo_block_transitions FOR EACH STATEMENT EXECUTE FUNCTION proof_indexer.enqueue_livenet_readiness_epoch();
 ALTER TABLE proof_indexer.work_amo_block_transitions ENABLE ALWAYS TRIGGER readiness_epoch_work_amo_block_transitions;`);
 for(const[name,kind,,definition]of archive.constraints)if(kind==='c')await writer.query('ALTER TABLE proof_indexer.work_amo_block_transitions ADD CONSTRAINT "'+name+'" '+definition);
 await writer.query(file('server/db/fixtures/native-runtime-storage-v2.sql'));await writer.query(file('deploy/work-batch-replay/storage-extension.sql'));
 const contract=(await one(writer,'SELECT '+nativeTransitionStorageContractSql()+' AS contract')).contract;
 assert(nativeTransitionStorageContractReady(contract),'fixture must reproduce actual accepted storage catalog');
 await writer.query(`CREATE TABLE proof_indexer.blocks(network text,height integer,block_hash text,canonical boolean,PRIMARY KEY(network,height));
 CREATE TABLE proof_indexer.transactions(network text,txid text,block_index integer,fee_sats bigint,status text,block_height integer,block_hash text);
 CREATE TABLE proof_indexer.events(network text,txid text,event_id text,status text,protocol text,block_height integer);
 CREATE TABLE proof_indexer.op_returns(network text,txid text,protocol text);`);
 const scalar=JSON.parse(file('deploy/work-batch-replay/storage-case-fixture.json')).rows[1].oldScalarMetadata;
 for(let i=0;i<130;i++){
  const height=977229+i,blockHash=hash(i+10);
  await writer.query("INSERT INTO proof_indexer.blocks VALUES('livenet',$1,$2,true)",[height,blockHash]);
  const row={...scalar,network:'livenet',block_height:height,block_hash:blockHash,previous_block_hash:hash(i+9),
   payload:{closingSufficientState:{fixture:'x'.repeat(70000),height},fixtureHeight:height}};
  await writer.query('INSERT INTO proof_indexer.work_amo_block_transitions SELECT (jsonb_populate_record(NULL::proof_indexer.work_amo_block_transitions,$1::jsonb)).*',[JSON.stringify(row)]);
 }
 db=await one(writer,"SELECT current_database() AS \"databaseName\",system_identifier::text AS \"systemIdentifier\",current_setting('port')::integer AS port,current_setting('unix_socket_directories') AS \"unixSocketDirectories\",(extract(epoch FROM pg_postmaster_start_time())*1000000)::numeric::text AS \"postmasterStartedUs\" FROM pg_control_system()");
 await capture();checks++;
 const hot=await snapshot(()=>verifyGenerationHot(reader,checkDeadline));assert.equal(hot.frames,128);assert(hot.nativeBytes>128*65536);checks++;
 await mutate('UPDATE proof_indexer.work_transition_chunks_v1 SET data=data WHERE hash=(SELECT hash FROM proof_indexer.work_transition_chunks_v1 LIMIT 1)');
 await rejectGeneration(/generation changed/);await capture();
 const chunk=(await writer.query('SELECT hash,data FROM proof_indexer.work_transition_chunks_v1 LIMIT 1')).rows[0];
 await mutate('DELETE FROM proof_indexer.work_transition_chunks_v1 WHERE hash=$1',[chunk.hash]);
 await rejectGeneration(/immutable chunks changed/);
 await writer.query('INSERT INTO proof_indexer.work_transition_chunks_v1 VALUES($1,$2)',[chunk.hash,chunk.data]);
 await rejectGeneration(/generation changed/);await capture();
 await writer.query('ALTER TABLE proof_indexer.work_transition_chunks_v1 DISABLE TRIGGER immutable_chunks');
 await writer.query('ALTER TABLE proof_indexer.work_transition_chunks_v1 ENABLE TRIGGER immutable_chunks');
 await rejectGeneration(/catalog or relation generation changed/);await capture();
 await writer.query('CREATE TEMP TABLE saved_chunks AS SELECT * FROM proof_indexer.work_transition_chunks_v1');
 await writer.query('TRUNCATE proof_indexer.work_transition_chunks_v1');
 await writer.query('INSERT INTO proof_indexer.work_transition_chunks_v1 SELECT * FROM saved_chunks');
 await rejectGeneration(/catalog or relation generation changed/);await capture();
 const frame=(await writer.query('SELECT block_height,payload FROM proof_indexer.work_transition_archive_v1 WHERE block_height=977229')).rows[0];
 const reversed={...frame.payload,parts:[...frame.payload.parts].reverse()};
 await mutate('UPDATE proof_indexer.work_transition_archive_v1 SET payload=$1 WHERE block_height=$2',[JSON.stringify(reversed),frame.block_height]);
 await rejectGeneration(/generation changed/);
 await mutate('UPDATE proof_indexer.work_transition_archive_v1 SET payload=$1 WHERE block_height=$2',[JSON.stringify(frame.payload),frame.block_height]);await capture();
 const hotrow=(await writer.query('SELECT slot,payload FROM proof_indexer.work_transition_hot_slots_v1 LIMIT 1')).rows[0];
 await mutate("UPDATE proof_indexer.work_transition_hot_slots_v1 SET payload=payload||'{\"damaged\":true}'::jsonb WHERE slot=$1",[hotrow.slot]);
 await assert.rejects(snapshot(()=>verifyGenerationHot(reader,checkDeadline)),/fresh bounded physical hashing/);checks++;
 await mutate('UPDATE proof_indexer.work_transition_hot_slots_v1 SET payload=$1 WHERE slot=$2',[JSON.stringify(hotrow.payload),hotrow.slot]);
 await assert.rejects(snapshot(()=>verifyGeneration(reader,proof,{rows,anchor,sourceBinding:{...sourceBinding,sourceCommit:'c'.repeat(40)},databaseIdentity:db,checkDeadline})),/source, database/);checks++;
 await assert.rejects(snapshot(()=>verifyGeneration(reader,proof,{rows,anchor,sourceBinding,databaseIdentity:{...db,systemIdentifier:'1'},checkDeadline})),/source, database/);checks++;
 const changed=structuredClone(proof);changed.rows.pop();
 await assert.rejects(snapshot(()=>verifyGeneration(reader,changed,{rows,anchor,sourceBinding,databaseIdentity:db,checkDeadline})),/finite scope/);checks++;
 await mutate('DELETE FROM proof_indexer.blocks WHERE height=977229');await rejectGeneration(/membership is incomplete/);
 console.log(JSON.stringify({format:'amo-generation-tiny-pg16-test-v1',checks,frames:130,hotFrames:128,publicationAuthority:false}));
}finally{await Promise.allSettled([reader.end(),writer.end()]);}
