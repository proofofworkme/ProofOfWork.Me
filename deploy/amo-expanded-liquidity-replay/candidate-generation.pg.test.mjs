/** Actual isolated PG16 candidate reconciliation fixture. Synthetic chain only; never accepts a production URL. */
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import pg from 'pg';
import {scenario,declarationEvidence} from './fixtures/replay.mjs';
import {nativeFunctionDefinitions,sha256,stableJson} from './storage.mjs';
import {assertNativeTransitionStorageContract} from '../../server/db/native-transition-storage.mjs';
import {runReadOnlyQualification,readIndexTip,readPeerDatabaseIdentity} from './preflight.mjs';
import {publishExpandedLiquidityReplay} from './publish.mjs';
import {captureGeneration,verifyGenerationHot} from './physical-generation.mjs';
import {canonical} from './held-successor/native-provider/replay.mjs';
import {CHUNK_CATALOG_SQL} from './held-successor/activation/physical-capacity-sql.mjs';
import {verifyCandidateGeneration,verifyCandidatePrewrite,CANDIDATE_CHUNKS_SQL,CANDIDATE_TRANSACTION_SQL} from './held-successor/activation/candidate-generation.mjs';
const base='/data/amo-implementation-tests-20261201-xm9w4mzq';
const socket=process.env.AMO_GENERATION_TEST_SOCKET,tablespace=process.env.AMO_GENERATION_TEST_TABLESPACE;
assert(/^\/data\/amo-implementation-tests-20261201-xm9w4mzq\/tmp\/generation-[A-Za-z0-9_-]+\/socket$/.test(socket)&&tablespace===socket.slice(0,-7)+'/tablespace');
const source=path=>readFile(new URL(path,import.meta.url),'utf8');
const client=new pg.Client({host:socket,port:55448,user:'postgres',database:'postgres',options:'-c statement_timeout=40000 -c work_mem=65536 -c max_parallel_workers_per_gather=0'});
const makeReader=()=>new pg.Client({host:socket,port:55448,user:'fixture_api',database:'postgres',options:'-c default_transaction_read_only=on -c timezone=UTC -c statement_timeout=40000 -c work_mem=65536 -c max_parallel_workers_per_gather=0'});
const observer=new pg.Client({host:socket,port:55448,user:'postgres',database:'postgres',options:'-c default_transaction_read_only=on -c temp_file_limit=0 -c statement_timeout=40000 -c work_mem=65536 -c max_parallel_workers_per_gather=0'});
const one=async(c,sql,args=[])=>{const v=await c.query(sql,args);assert.equal(v.rows.length,1);return v.rows[0];};
const deadline=Date.now()+300000,checkDeadline=()=>assert(Date.now()<deadline,'bounded fixture expired');
const fixtureHash=s=>sha256(Buffer.from(s));let checks=0;
async function installAcceptedStorage(client) {
  const { rows: [version] } = await client.query("SELECT current_setting('server_version_num')::int AS major");
  assert.equal(Math.trunc(version.major / 10000), 16);
  // The historical installation appended work_token_state_model to an existing
  // relation. Use its recorded physical column order and constraints.
  const baseline = JSON.parse(await source("../work-batch-replay/catalog-baseline.json"));
  const archive = baseline.relations.find(r => r.name === "work_transition_archive_v1");
  const columns = archive.columns.map(([name, type, required, , , initial]) =>
    `"${name}" ${type}${required ? " NOT NULL" : ""}${initial ? " DEFAULT " + initial : ""}`);
  await client.query("CREATE TABLESPACE proof_indexer_large_state_v1 LOCATION '"+tablespace+"'");
  await client.query(`
    CREATE ROLE proof_indexer NOLOGIN;
    CREATE ROLE fixture_api LOGIN IN ROLE proof_indexer;
    REVOKE EXECUTE ON FUNCTION pg_catalog.pg_control_system() FROM PUBLIC;
    CREATE SCHEMA proof_indexer AUTHORIZATION proof_indexer;
    CREATE TABLE proof_indexer.work_amo_block_transitions (${columns.join(",")}, PRIMARY KEY(network,block_height), UNIQUE(network,block_hash));
    ALTER TABLE proof_indexer.work_amo_block_transitions OWNER TO proof_indexer;
    CREATE FUNCTION proof_indexer.reject_work_amo_block_transitions_update() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN RAISE EXCEPTION 'Immutable transition';END$$;
    CREATE TRIGGER work_amo_block_transitions_immutable BEFORE UPDATE ON proof_indexer.work_amo_block_transitions FOR EACH ROW EXECUTE FUNCTION proof_indexer.reject_work_amo_block_transitions_update();
    CREATE FUNCTION proof_indexer.enqueue_livenet_readiness_epoch() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN RETURN NULL;END$$;
    CREATE TRIGGER readiness_epoch_work_amo_block_transitions AFTER INSERT OR DELETE OR UPDATE OR TRUNCATE ON proof_indexer.work_amo_block_transitions FOR EACH STATEMENT EXECUTE FUNCTION proof_indexer.enqueue_livenet_readiness_epoch();
    ALTER TABLE proof_indexer.work_amo_block_transitions ENABLE ALWAYS TRIGGER readiness_epoch_work_amo_block_transitions;`);
  for (const [name, kind, , definition] of archive.constraints) {
    if (kind === "c") await client.query(`ALTER TABLE proof_indexer.work_amo_block_transitions ADD CONSTRAINT "${name}" ${definition}`);
  }
  await client.query(await source("../../server/db/fixtures/native-runtime-storage-v2.sql"));
  await client.query(await source("../work-batch-replay/storage-extension.sql"));
}
async function installIndexTables(client) {
  // Use the exact production table shapes queried by the publisher, including
  // projection foreign keys. Preserve the previously installed physical archive.
  const schema = await source("../../server/sql/proof-indexer-v1.sql");
  for (const table of ["meta","blocks","transactions","tx_outputs","op_returns","events","ledger_snapshots"]) {
    const start = schema.indexOf("CREATE TABLE IF NOT EXISTS proof_indexer." + table + " (");
    const end = schema.indexOf("\n);", start);
    assert.ok(start >= 0 && end > start);
    await client.query(schema.slice(start, end + 3));
    await client.query("GRANT SELECT ON proof_indexer." + table + " TO proof_indexer");
  }
}

async function insertFixtureBlock(client, fixture, height) {
  const row = fixture.rows.get(height);
  await client.query("INSERT INTO proof_indexer.blocks(network,height,block_hash,previous_block_hash) VALUES ('livenet',$1,$2,$3)",
    [height,row.block_hash,row.previous_block_hash]);
  await client.query(`INSERT INTO proof_indexer.work_amo_block_transitions
    SELECT (jsonb_populate_record(NULL::proof_indexer.work_amo_block_transitions,$1::jsonb)).*`,
    [JSON.stringify({ ...row, payload:row.decoded, created_at:"2026-11-22T15:00:00.123456Z" })]);
  const group = fixture.relations.get(height);
  if (!group) return;
  const events = group.events;
  const txid = events[0].txid;
  await client.query(`INSERT INTO proof_indexer.transactions(network,txid,status,block_hash,block_height,block_index,fee_sats)
    VALUES('livenet',$1,'confirmed',$2,$3,$4,$5)`, [txid,fixture.hashes.get(height),height,events[0].blockIndex,events[0].feeSats]);
  for (const r of group.records) {
    await client.query("INSERT INTO proof_indexer.tx_outputs(network,txid,vout) VALUES('livenet',$1,$2)", [txid,r.vout]);
    await client.query(`INSERT INTO proof_indexer.op_returns(network,txid,vout,output_index,protocol,payload_text,payload_hex,data_bytes)
      VALUES('livenet',$1,$2,$3,$4,$5,$6,$7)`, [txid,r.vout,r.outputIndex,r.protocol,r.payloadText,r.payloadHex,r.dataBytes]);
  }
  for (const e of events) {
    const payload = {_workAmoV5ReplayBound:e.bound, workAmoV5RawCandidate:e.rawCandidate,
      workAmoV5ReplayOutcome:e.outcome, workAmoV5ReplayRawWitness:e.rawWitness,
      workAmoV5ReplayOutput:e.replayOutput, derivedId:e.derivedId,transactionMinerFeeSats:e.feeSats,
      amountSats:e.amountSats,dataBytes:e.dataBytes};
    await client.query(`INSERT INTO proof_indexer.events(network,event_key,txid,op_return_vout,record_ordinal,
      protocol,kind,status,valid,block_height,block_index,raw_payload,payload,validation_errors,amount_sats,data_bytes)
      VALUES('livenet',$1,$2,$3,$4,$5,$6,'confirmed',$7,$8,$9,$10,$11::jsonb,$12,$13,$14)`,
      [txid+":"+e.vout+":"+e.ordinal,txid,e.vout,e.ordinal,e.protocol,e.kind,e.valid,height,e.blockIndex,
        e.rawPayload,JSON.stringify(payload),e.validationErrors,e.amountSats,e.dataBytes]);
  }
}

async function setFixtureIndexTip(client, tip) {
  await client.query(`INSERT INTO proof_indexer.meta(key,value) VALUES ('canonical:rebuild',$1::jsonb)
    ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value`,
    [JSON.stringify({ network:"livenet",status:"complete",active:false,complete:true,indexedThroughBlock:tip.height,indexedThroughBlockHash:tip.hash })]);
}

async function seedTransitionEvidence(client, occupied, throughHeight) {
  const fixture = scenario({occupied,blockCount:128});
  await installIndexTables(client);
  const tip = throughHeight === undefined ? fixture.options.tip : { height:throughHeight, hash:fixture.hashes.get(throughHeight) };
  for (const height of fixture.rows.keys()) {
    if (height <= tip.height) await insertFixtureBlock(client, fixture, height);
  }
  const { indexedPosition:pos, transaction, prevoutTransactionHex, canonicalBlock } = declarationEvidence;
  await client.query("INSERT INTO proof_indexer.transactions(network,txid,status,block_hash,block_height,block_index) VALUES ('livenet',$1,'confirmed',$2,$3,$4)",
    [pos.txid,pos.blockHash,pos.blockHeight,pos.blockIndex]);
  await setFixtureIndexTip(client, tip);
  assert.deepEqual(await readIndexTip(client), tip);
  const rpc = async (method, params) => {
    if (method === "getblockchaininfo") return {chain:"main",blocks:tip.height,bestblockhash:tip.hash,initialblockdownload:false};
    if (method === "getblockhash") return fixture.hashes.get(params[0]);
    if (method === "getblock") return params[1] === 0 ? fixture.blocks.get(params[0]) : canonicalBlock;
    assert.equal(method,"getrawtransaction");
    if (fixture.parents.has(params[0])) {
      const hex = fixture.parents.get(params[0]);
      return params[1] ? {txid:params[0],hex,confirmations:1} : hex;
    }
    return {txid:params[0],hex:params[0] === pos.txid ? transaction.hex : prevoutTransactionHex,
      confirmations:1,blockhash:pos.blockHash};
  };
  return { fixture, rpc, tip };
}

await client.connect();
try{
 await installAcceptedStorage(client);await assertNativeTransitionStorageContract(client);
 const {fixture,rpc}=await seedTransitionEvidence(client,false);
 await observer.connect();
 fixture.options.sources.binding.sourceManifestSha256=fixtureHash('fixture-only-source-manifest');
 const q=await runReadOnlyQualification({client:makeReader(),freshClient:makeReader(),rpc,tip:fixture.options.tip,sources:fixture.options.sources,readPeer:api=>readPeerDatabaseIdentity(client,api)});
 assert.equal(q.blocks.length,128);checks++;
 await observer.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
 let generation;
 try{generation=await captureGeneration(observer,{rows:q.blocks,anchor:q.anchor,sourceBinding:q.sourceBinding,databaseIdentity:q.databaseIdentity,checkDeadline});
  assert.equal((await verifyGenerationHot(observer,checkDeadline)).frames,128);
 }finally{await observer.query('ROLLBACK');}
 const rawCatalog=await one(observer,CHUNK_CATALOG_SQL);assert.equal(rawCatalog.contract_valid,true);
 const chunkCatalog={tableoid:rawCatalog.tableoid,relfilenode:rawCatalog.relfilenode,xidEpoch:rawCatalog.xid_epoch,catalogSha256:rawCatalog.catalog_sha256,storageContractSha256:rawCatalog.storage_contract_sha256};
 const proof={header:{chunkCatalog},rows:[],publicationAuthority:false};const derived=new Map();
 for(const b of q.blocks){
  checkDeadline();const {wire}=await one(observer,`SELECT jsonb_send(proof_indexer.reconstruct_work_transition_payload_v1(a.payload)||$3::jsonb) AS wire FROM proof_indexer.work_transition_archive_v1 a WHERE network='livenet' AND block_height=$1 AND block_hash=$2`,[b.height,b.hash,JSON.stringify(b.replacementFields)]);
  assert.equal(sha256(wire),b.newNativeSha256);assert.equal(wire.length,b.newNativeBytes);
  const chunks=[];for(let i=0;i<wire.length;i+=65536){const part=wire.subarray(i,i+65536),hash=sha256(part);chunks.push([hash,part.length]);derived.set(hash,part);}
  const versions=[];for(const [hash,size]of chunks){const row=await one(observer,`SELECT c.tableoid::text AS tableoid,c.xmin::text AS xmin,c.ctid::text AS ctid,octet_length(c.data)::int AS bytes,c.hash=sha256(c.data) AS verified FROM (SELECT 1) n LEFT JOIN proof_indexer.work_transition_chunks_v1 c ON c.hash=decode($1,'hex')`,[hash]);
   if(row.tableoid===null)versions.push(null);else{assert.equal(row.verified,true);assert.equal(row.bytes,size);delete row.verified;versions.push(row);}}
  proof.rows.push({height:b.height,hash:b.hash,oldNativeSha256:b.oldNativeSha256,newNativeSha256:b.newNativeSha256,newNativeBytes:b.newNativeBytes,chunks,existingVersions:versions});
 }
 const qbytes=Buffer.from(JSON.stringify(q)),qsha=sha256(qbytes),holdSha256=fixtureHash('fixture-only-held-scope');
 const productionFixture={...q,format:'work-amo-production-qualification-v1',qualified:true,publicationAuthority:false,holdSha256,physicalGeneration:generation};
 // The reconciliation type is fixture-only. Its rows, SQL publication, physical
 // generation and full transaction IDs below are actual PostgreSQL evidence.
 let transaction,insideVerified=false,manifestSha;
 const wrapped={async query(sql,args){
  const result=await client.query(sql,args);
  if(typeof sql==='string'&&sql.startsWith('LOCK TABLE proof_indexer.work_amo_block_transitions')){
   const before=await verifyCandidatePrewrite(client,proof);
   const actual=await one(client,`SELECT pg_current_xact_id()::text AS xid,(extract(epoch FROM backend_start)*1000000)::numeric::text AS started FROM pg_stat_activity WHERE pid=pg_backend_pid()`);
   transaction={format:'pow-amo-production-transaction-v1',sourceBinding:q.sourceBinding,databaseIdentity:q.databaseIdentity,backendStartedUs:actual.started,
    qualificationSha256:qsha,holdSha256,transactionId:actual.xid,transactionXmin:String(BigInt(actual.xid)&0xffffffffn),transactionEpoch:String(BigInt(actual.xid)>>32n),
    prewrite:before,publicationAuthority:false,commitProved:false};
   const first=proof.rows.flatMap(r=>r.chunks.map((p,i)=>[...p,r.existingVersions[i]])).find(p=>p[2]===null);assert(first);
   await client.query('SAVEPOINT appeared');await client.query('INSERT INTO proof_indexer.work_transition_chunks_v1(hash,data) VALUES(decode($1,\'hex\'),$2)',[first[0],derived.get(first[0])]);
   await assert.rejects(verifyCandidatePrewrite(client,proof),/previously missing/);checks++;await client.query('ROLLBACK TO SAVEPOINT appeared');await client.query('RELEASE SAVEPOINT appeared');
  }
  return result;
 }};
 const published=await publishExpandedLiquidityReplay({client:wrapped,mode:'publish',qualificationBytes:qbytes,qualificationSha256:qsha,
  readTip:fixture.options.readTip,readCanonicalHash:fixture.options.readCanonicalHash,verifySource:async binding=>stableJson(binding)===stableJson(q.sourceBinding)});
 manifestSha=published.manifestSha256;assert(published.committed);assert(transaction);checks++;
 const verify=(overrides={})=>verifyCandidateGeneration({client:observer,qualification:productionFixture,qualificationSha256:qsha,manifestSha256:manifestSha,proof,transaction,checkDeadline,verifyOwner:async()=>true,...overrides});
 const got=await verify();assert.equal(got.hotFrames,128);assert.equal(got.frames,128);checks++;
 const actualTx=await one(observer,CANDIDATE_TRANSACTION_SQL,[transaction.transactionId]);assert.equal(actualTx.status,'committed');assert(BigInt(actualTx.horizon)>BigInt(transaction.transactionId));checks++;
 await assert.rejects(verify({transaction:{...transaction,transactionEpoch:String(BigInt(transaction.transactionEpoch)+1n)}}),/authenticated real producer/);checks++;
 await assert.rejects(verify({proof:{...proof,header:{chunkCatalog:{...chunkCatalog,relfilenode:String(BigInt(chunkCatalog.relfilenode)+1n)}}}}),/pre-write absence|physical\/catalog/);checks++;
 for(const [sql,pattern]of [
  ['UPDATE proof_indexer.work_transition_archive_v1 SET payload=payload WHERE block_height=977230',/immutable original archive/],
  ['UPDATE proof_indexer.blocks SET canonical=canonical WHERE height=977230',/immutable original archive/],
  ['UPDATE proof_indexer.work_amo_block_transitions SET payload=payload WHERE block_height=977229',/original anchor changed/],
  ['UPDATE proof_indexer.work_transition_hot_slots_v1 SET payload=payload WHERE slot=0',/corrected hot payload/],
 ]){
  await client.query('BEGIN');
  try{await client.query('SET LOCAL session_replication_role=replica');await client.query(sql);
   await assert.rejects(verify({client}),pattern);checks++;
  }finally{await client.query('ROLLBACK');}
 }
 const first=proof.rows.flatMap(r=>r.chunks.map((p,i)=>[...p,r.existingVersions[i]])).find(p=>p[2]===null);assert(first);
 // On the isolated fixture only, rewrite one exact chunk in another actual
 // transaction with triggers bypassed. CHECK constraints remain enforced.
 const original=(await client.query('SELECT hash,data FROM proof_indexer.work_transition_chunks_v1 WHERE hash=decode($1,\'hex\')',[first[0]])).rows[0];
 await client.query('BEGIN');await client.query('SET LOCAL session_replication_role=replica');await client.query('UPDATE proof_indexer.work_transition_chunks_v1 SET data=data WHERE hash=$1',[original.hash]);await client.query('COMMIT');
 await assert.rejects(verify(),/actual source-bound publication transaction/);checks++;
 // Freshly re-hashing cannot rehabilitate a foreign writer transaction.
 assert.equal(sha256(original.data),first[0]);
 const hot=(await client.query('SELECT slot,payload FROM proof_indexer.work_transition_hot_slots_v1 ORDER BY slot LIMIT 1')).rows[0];
 await client.query('BEGIN');await client.query('SET LOCAL session_replication_role=replica');await client.query(`UPDATE proof_indexer.work_transition_hot_slots_v1 SET payload=payload||'{"fixtureDamage":true}'::jsonb WHERE slot=$1`,[hot.slot]);await client.query('COMMIT');
 // Independently exercise the exact fixed hot SQL despite the earlier foreign chunk.
 const {CANDIDATE_HOT_SQL}=await import('./held-successor/activation/candidate-generation.mjs');
 const hotRows=(await observer.query(CANDIDATE_HOT_SQL,[Math.floor(hot.slot/8)*8,Math.floor(hot.slot/8)*8+7])).rows;
 assert.equal(hotRows.find(r=>r.slot===hot.slot).verified,false);checks++;
 console.log(JSON.stringify({format:'amo-candidate-generation-tiny-pg16-test-v1',checks,frames:128,hotFrames:128,actualFullXid:true,actualPrewriteAbsence:true,fixtureOnly:true,syntheticProductionType:true,publicationAuthority:false}));
}finally{await Promise.allSettled([observer.end(),client.end()]);}
