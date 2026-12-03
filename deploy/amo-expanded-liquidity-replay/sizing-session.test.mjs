import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {PassThrough} from 'node:stream';
import {spawn} from 'node:child_process';
import {SIZING_PG_OPTIONS,SIZING_IDENTITY_SQL,sizingRequestSql,checkSizingGuard,decodeSizingRows,sizingTransport} from './sizing-session.mjs';
import {NATIVE_DIGEST_SQL,HEADER,peerIdentitySql} from './preflight.mjs';
import {HISTORICAL_RANGE_SQL} from './sizing.mjs';
assert.match(HISTORICAL_RANGE_SQL,/LIMIT 2305$/u);
const guard={database:'proof_indexer',effectiveRole:'postgres',loginRole:'postgres',backendPid:123,backendRole:'postgres',
 readOnly:'on',defaultReadOnly:'on',spill:'0',workMem:'64MB',parallel:'0',statementTimeout:'40s',lockTimeout:'1s',standardStrings:'on',idleTransactionTimeout:'5min',idleSessionTimeout:'5min'};
const cell=(oid,value)=>({oid,value});
test('sizing catalog refuses mutation, arbitrary reads, role switches and injected parameters',()=>{
 for(const sql of ['COMMIT','SET ROLE proof_indexer','SET SESSION AUTHORIZATION postgres','SELECT 1','SELECT pg_sleep(1)','COPY x TO PROGRAM x','ROLLBACK;SELECT 1'])assert.throws(()=>sizingRequestSql(sql));
 assert.throws(()=>sizingRequestSql(HEADER,[978285,"x'; DROP TABLE x;--"]));
 assert.throws(()=>sizingRequestSql(HEADER,[-1,'a'.repeat(64)]));
 assert.throws(()=>sizingRequestSql(peerIdentitySql({backend_pid:123})+';SELECT 1'));
 assert.throws(()=>sizingRequestSql(NATIVE_DIGEST_SQL,['invalid JSON']));
 assert.match(sizingRequestSql(HISTORICAL_RANGE_SQL,[977229,978288]),/977229::integer AND 978288::integer/u);
 assert.throws(()=>sizingRequestSql(HISTORICAL_RANGE_SQL,[977229,'978288 OR true']));
 const json=JSON.stringify({value:"';\n\\! /bin/false\n--",unicode:'💻'});
 const wire=sizingRequestSql(NATIVE_DIGEST_SQL,[json],12);
 assert(wire.includes(json.replaceAll("'","''")));assert(wire.startsWith('SELECT json_build_object('));
 assert.match(wire,/'request',12/u);assert.equal((wire.match(/ AS _amo/g)||[]).length,1);
});
test('typed PostgreSQL values retain bigint and numeric precision, JSON, null and booleans',()=>{
 const [row]=decodeSizingRows([{n:cell(20,'9223372036854775807'),q:cell(1700,'12345678901234567890123456789'),
  integer:cell(23,'978285'),json:cell(3802,'{"value":"1234567890123456789"}'),empty:cell(25,null),yes:cell(16,'t')}]);
 assert.deepEqual(row,{n:'9223372036854775807',q:'12345678901234567890123456789',integer:978285,json:{value:'1234567890123456789'},empty:null,yes:true});
});
test('real admin identity, stable backend and zero-spill guard are mandatory',()=>{
 assert.equal(checkSizingGuard(guard),123);
 for(const patch of [{effectiveRole:'proof_indexer'},{loginRole:'proof_indexer'},{backendRole:'proof_indexer'},{readOnly:'off'},
  {spill:'1GB'},{parallel:'2'},{standardStrings:'off'},{statementTimeout:'0'}])assert.throws(()=>checkSizingGuard({...guard,...patch}));
 assert.throws(()=>checkSizingGuard(guard,124));
 assert.match(SIZING_PG_OPTIONS,/-c temp_file_limit=0/u);assert.doesNotMatch(SIZING_PG_OPTIONS,/password|SESSION AUTHORIZATION|SET ROLE/u);
});
function fake(){const child=new EventEmitter();child.stdin=new PassThrough();child.stdout=new PassThrough();child.stderr=new PassThrough();let stops=0;return {child,session:sizingTransport(child,()=>{stops++;queueMicrotask(()=>child.emit('close',0,null));}),stops:()=>stops};}
test('persistent transport serializes requests and keeps one guarded backend',async()=>{
 const {child,session}=fake();let writes=[];child.stdin.on('data',b=>writes.push(b.toString()));
 const first=session.query(SIZING_IDENTITY_SQL),second=session.query('SHOW transaction_read_only');
 await new Promise(r=>setImmediate(r));assert.equal(writes.length,1);
 const a=Buffer.from(JSON.stringify({request:1,guard,rows:[{backend_pid:cell(23,'123')}]})+'\n');
 child.stdout.write(a.subarray(0,14));child.stdout.write(a.subarray(14));assert.equal((await first).rows[0].backend_pid,123);
 await new Promise(r=>setImmediate(r));assert.equal(writes.length,2);
 child.stdout.write(JSON.stringify({request:2,guard,rows:[{transaction_read_only:cell(25,'on')}]})+'\n');
 assert.equal((await second).rows[0].transaction_read_only,'on');session.cancel();
});
test('a changed backend terminates the owned transport and rejects further work',async()=>{
 const {child,session,stops}=fake();const a=session.query(SIZING_IDENTITY_SQL);await new Promise(r=>setImmediate(r));
 child.stdout.write(JSON.stringify({request:1,guard,rows:[]})+'\n');await a;
 const b=session.query(SIZING_IDENTITY_SQL);await new Promise(r=>setImmediate(r));
 child.stdout.write(JSON.stringify({request:2,guard:{...guard,backendPid:124},rows:[]})+'\n');await assert.rejects(b);
 assert.equal(stops(),1);await assert.rejects(session.query(SIZING_IDENTITY_SQL));
});
// This opt-in test must point at an isolated VPS PG16 fixture created by the test
// supervisor. It never provisions a database or accepts a production socket.
const fixture=process.env.POW_AMO_SIZING_TEST_SOCKET;
test('isolated PG16: persistent identity, typed JSON digest and peer evidence',{skip:!fixture},async()=>{
 assert(/^\/data\/amo-implementation-tests-[A-Za-z0-9-]+\/tmp\/sizing-pg-[A-Za-z0-9-]+\/socket$/u.test(fixture));
 const sessions=[];
 const make=()=>{
  const c=spawn('/usr/sbin/runuser',['-u','postgres','--','/usr/bin/env','-i','PATH=/usr/bin:/bin','LC_ALL=C','PGOPTIONS='+SIZING_PG_OPTIONS,
   '/usr/bin/psql','-X','-w','-qAt','-v','ON_ERROR_STOP=1','-h',fixture,'-p','55447','-d','proof_indexer'],{stdio:['pipe','pipe','pipe']});
  const s=sizingTransport(c,()=>c.kill());sessions.push(s);return s;
 };
 try{
  const a=make(),b=make();await Promise.all([a.connect(),b.connect()]);
  const initial=(await a.query(SIZING_IDENTITY_SQL)).rows[0];assert.equal(initial.login_role,'postgres');
  await a.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  const json=JSON.stringify({value:"';\n\\! /bin/false\n--",unicode:'💻',large:'999999999999999999999999'});
  const digest=(await a.query(NATIVE_DIGEST_SQL,[json])).rows[0];assert.match(digest.sha256,/^[a-f0-9]{64}$/u);assert(Number.isSafeInteger(digest.bytes));
  const seen=(await b.query(peerIdentitySql(initial))).rows[0].evidence;
  assert.equal(seen.apiBackend.pid,initial.backend_pid);assert.equal(seen.apiBackend.role,'postgres');assert.equal(seen.unixSocketDirectories,fixture);
  await a.query('ROLLBACK');assert.equal((await a.query(SIZING_IDENTITY_SQL)).rows[0].backend_pid,initial.backend_pid);
  assert.throws(()=>a.query('CREATE TABLE forbidden(n int)'));
 }finally{await Promise.allSettled(sessions.map(s=>s.end()));}
});

import {GENERATION_CATALOG_SQL,GENERATION_ROWS_SQL,GENERATION_HOT_SQL} from './physical-generation.mjs';
test('physical generation catalog admits only exact bounded metadata requests',()=>{
 assert.match(sizingRequestSql(GENERATION_CATALOG_SQL),/generation_catalog/u);
 assert.match(sizingRequestSql(GENERATION_HOT_SQL,[0,7]),/native_bytes/u);
 assert.match(sizingRequestSql(GENERATION_HOT_SQL,[120,127]),/verified/u);
 for(const v of [[],[0,127],[1,8],[128,135],[0,8],[0,-1]])assert.throws(()=>sizingRequestSql(GENERATION_HOT_SQL,v));
 const rows=Array.from({length:16},(_,i)=>[977229+i,'a'.repeat(64)]);
 assert.match(sizingRequestSql(GENERATION_ROWS_SQL,[JSON.stringify(rows)]),/generation_sha/u);
 for(const values of [[],Array.from({length:17},(_,i)=>[977229+i,'a'.repeat(64)]),[[977228,'a'.repeat(64)]],
  [[979278,'a'.repeat(64)]],[[977229,'a'.repeat(64)],[977231,'b'.repeat(64)]],[[977229,'a'.repeat(63)]],[[977229,'a'.repeat(64),1]]])
  assert.throws(()=>sizingRequestSql(GENERATION_ROWS_SQL,[JSON.stringify(values)]));
 assert.throws(()=>sizingRequestSql(GENERATION_ROWS_SQL,[' '.repeat(4097)]));
 assert.throws(()=>sizingRequestSql(GENERATION_CATALOG_SQL,['unexpected']));
});

import {sizingDatabaseErrorReason} from './sizing-session.mjs';
test('pipe failure is handled and preserves an earlier actual cancellation cause',async()=>{
 const {child,session,stops}=fake();const pending=session.query(SIZING_IDENTITY_SQL);
 await new Promise(r=>setImmediate(r));
 const rejected=assert.rejects(pending,/actual first cause/u);
 const closure=session.cancel(new Error('actual first cause'));
 assert.doesNotThrow(()=>child.stdin.emit('error',Object.assign(new Error('pipe closed'),{code:'EPIPE'})));
 await rejected;await closure;assert.equal(stops(),1);
 await assert.rejects(session.query(SIZING_IDENTITY_SQL),/actual first cause/u);
 await assert.rejects(session.end(),/actual first cause/u);
});
test('unexpected stdin failure refuses the current request without an unhandled event',async()=>{
 const {child,session}=fake();const pending=session.query(SIZING_IDENTITY_SQL);
 await new Promise(r=>setImmediate(r));const refused=assert.rejects(pending,/EPIPE/u);
 child.stdin.emit('error',Object.assign(new Error('pipe closed'),{code:'EPIPE'}));await refused;await session.cancel();
});
test('PostgreSQL diagnostics retain a bounded classification without logging SQL or native payloads',()=>{
 assert.equal(sizingDatabaseErrorReason(Buffer.from('FATAL:  25P03\nSTATEMENT: secret-native-json')),'sizing database refused SQLSTATE 25P03');
 assert.equal(sizingDatabaseErrorReason(Buffer.from('ERROR: canceling statement due to statement timeout\nSQL payload')),'sizing database statement timeout');
 assert.equal(sizingDatabaseErrorReason(Buffer.from('ERROR: unexpected sensitive payload')),'sizing database query refused (unclassified)');
});

import {CHUNK_CATALOG_SQL,CAPACITY_CHUNKS_SQL,CAPACITY_METADATA_SQL} from './held-successor/activation/physical-capacity-sql.mjs';
test('capacity catalog accepts only complete finite rows and sorted unique chunk metadata',()=>{
 assert.match(sizingRequestSql(CHUNK_CATALOG_SQL),/catalog_sha256/u);
 assert.match(sizingRequestSql(CAPACITY_CHUNKS_SQL,[JSON.stringify([['a'.repeat(64),65536],['b'.repeat(64),1]])]),/actual_bytes/u);
 assert.match(sizingRequestSql(CAPACITY_METADATA_SQL,[JSON.stringify([[977229,'a'.repeat(64)],[977230,'b'.repeat(64)]])]),/metadata/u);
 for(const v of [[],[['a'.repeat(64),0]],[['a'.repeat(64),65537]],[['a'.repeat(64),1],['a'.repeat(64),1]],
  [['b'.repeat(64),1],['a'.repeat(64),1]],Array.from({length:513},(_,i)=>[i.toString(16).padStart(64,'0'),1])])
  assert.throws(()=>sizingRequestSql(CAPACITY_CHUNKS_SQL,[JSON.stringify(v)]));
 for(const v of [[],[[977230,'a'.repeat(64)]],[[977229,'a'.repeat(64)],[977231,'b'.repeat(64)]],
  Array.from({length:2050},(_,i)=>[977229+i,'a'.repeat(64)])])assert.throws(()=>sizingRequestSql(CAPACITY_METADATA_SQL,[JSON.stringify(v)]));
});
