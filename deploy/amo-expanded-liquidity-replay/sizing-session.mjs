/** Sizing only: fixed read queries over owner-held PostgreSQL admin sessions.
 * No credentials, role changes, schema writes, publication command or qualification output.
 * The root owner keeps protected source manifests; only psql drops to OS postgres.
 */
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {lstatSync,realpathSync} from 'node:fs';
import {hostname} from 'node:os';
import pg from 'pg';
import {DATABASE_IDENTITY_SQL} from '../work-batch-replay/preflight.mjs';
import {nativeTransitionStorageContractSql} from '../../server/db/native-transition-storage.mjs';
import {HEADER,INDEX_TIP_SQL,DECLARATION_POSITION_SQL,DECODED_FRAME_SQL,NATIVE_DIGEST_SQL,
 SUFFIX_CENSUS_SQL,physicalFrame,peerIdentitySql} from './preflight.mjs';
import {GOVERNED_RELATIONAL_BINDINGS_SQL,projectionSql} from './relations.mjs';
import {HISTORICAL_RANGE_SQL} from './sizing.mjs';
import {GENERATION_CATALOG_SQL,GENERATION_ROWS_SQL,GENERATION_HOT_SQL} from './physical-generation.mjs';
import {AMO_REPLAY_POLICY} from './limits.mjs';
import {CHUNK_CATALOG_SQL,CAPACITY_CHUNKS_SQL,CAPACITY_METADATA_SQL} from './held-successor/activation/physical-capacity-sql.mjs';

export const SIZING_PG_OPTIONS='-c default_transaction_read_only=on -c temp_file_limit=0 -c work_mem=65536 -c max_parallel_workers_per_gather=0 -c statement_timeout=40000 -c lock_timeout=1000 -c idle_in_transaction_session_timeout=300000 -c idle_session_timeout=300000 -c search_path=pg_catalog,pg_temp -c timezone=UTC -c standard_conforming_strings=on -c client_min_messages=error';
const MAX_JSON=128*1024**2, MAX_RESPONSE=320*1024**2, REQUEST_MS=45000, SESSION_MS=(12*60+5)*60*1000;
const hash=x=>typeof x==='string'&&/^[0-9a-f]{64}$/u.test(x);
const int=x=>Number.isSafeInteger(x)&&x>=0&&x<=2147483647;
const scalar=['network','block_height','block_hash','previous_block_hash','model','state_commitment_model',
 'work_token_state_model','opening_network_value_q8','closing_network_value_q8','opening_state_sha256','closing_state_sha256',
 'opening_state_payload_bytes','closing_state_payload_bytes','protocol_record_count','raw_protocol_candidate_count',
 'transaction_count','event_count','event_set_model','event_set_sha256','event_set_payload_bytes','block_atomic','fee_once','invalid_zero','complete'];
const catalog=new Map();
const add=(sql,types,columns,executionSql=sql)=>catalog.set(sql,{types,columns,executionSql});
add(DATABASE_IDENTITY_SQL,[],['name','role','backend_pid','port','server_address','server_port','postmaster_started_us','backend_started_us']);
add(HEADER,['height','hash'],[...scalar,'payload','current_main_row_sha256','native_bytes','native_sha256']);
add(INDEX_TIP_SQL,[],['rebuild','height','block_hash']);
add(DECLARATION_POSITION_SQL,['hash'],['txid','blockIndex','blockHeight','blockHash']);
add(DECODED_FRAME_SQL,['height','hash'],['decoded']);
add(NATIVE_DIGEST_SQL,['json'],['sha256','bytes']);
add(SUFFIX_CENSUS_SQL,['height','height'],['frame_count','native_bytes','largest_frame_bytes']);
add(physicalFrame,['height','hash','hash'],['verified']);
add(GOVERNED_RELATIONAL_BINDINGS_SQL,['height','hash'],['eventCount','eventRowsSha256','recordCount','recordRowsSha256']);
add(projectionSql,['height','hash'],['records','events']);
add(HISTORICAL_RANGE_SQL,['height','height'],['height','block_hash','previous_block_hash','available']);
add(CHUNK_CATALOG_SQL,[],['tableoid','relfilenode','xid_epoch','contract_valid','storage_contract_sha256','catalog_sha256']);
add(CAPACITY_CHUNKS_SQL,['capacityChunks'],['hash','bytes','tableoid','xmin','ctid','actual_bytes']);
add(CAPACITY_METADATA_SQL,['capacityRows'],['metadata']);
add(GENERATION_CATALOG_SQL,[],['generation_catalog']);
add(GENERATION_ROWS_SQL,['generationRows'],['height','hash','main_sha','native_sha','native_bytes','manifest_sha','parts','present','generation_sha','archive_generation_sha','main_generation_sha','canonical_generation_sha','chunks_generation_sha']);
add(GENERATION_HOT_SQL,['height','height'],['slot','height','hash','native_bytes','verified']);
add('SELECT '+nativeTransitionStorageContractSql()+' AS contract',[],['contract']);
add('SHOW transaction_read_only',[],['transaction_read_only'],"SELECT current_setting('transaction_read_only') AS transaction_read_only");
add('SHOW transaction_isolation',[],['transaction_isolation'],"SELECT current_setting('transaction_isolation') AS transaction_isolation");
export const SIZING_IDENTITY_SQL="SELECT current_user AS effective_role,session_user AS login_role,pg_backend_pid() AS backend_pid,(SELECT usename FROM pg_stat_activity WHERE pid=pg_backend_pid()) AS backend_role";
add(SIZING_IDENTITY_SQL,[],['effective_role','login_role','backend_pid','backend_role']);
const controls=new Set(['BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY','ROLLBACK']);
const guardSql="json_build_object('database',current_database(),'effectiveRole',current_user,'loginRole',session_user,'backendPid',pg_backend_pid(),'backendRole',(SELECT usename FROM pg_stat_activity WHERE pid=pg_backend_pid()),'readOnly',current_setting('transaction_read_only'),'defaultReadOnly',current_setting('default_transaction_read_only'),'spill',current_setting('temp_file_limit'),'workMem',current_setting('work_mem'),'parallel',current_setting('max_parallel_workers_per_gather'),'statementTimeout',current_setting('statement_timeout'),'lockTimeout',current_setting('lock_timeout'),'standardStrings',current_setting('standard_conforming_strings'),'idleTransactionTimeout',current_setting('idle_in_transaction_session_timeout'),'idleSessionTimeout',current_setting('idle_session_timeout'))";
function parameter(value,type){
 if(type==='capacityChunks'){
  assert(typeof value==='string'&&Buffer.byteLength(value)<=65536,'capacity chunk metadata bound');
  const rows=JSON.parse(value);assert(Array.isArray(rows)&&rows.length>0&&rows.length<=512&&rows.every((r,i)=>
   Array.isArray(r)&&r.length===2&&hash(r[0])&&Number.isSafeInteger(r[1])&&r[1]>=1&&r[1]<=65536&&(!i||r[0]>rows[i-1][0])),
   'capacity requires sorted unique actual chunk hashes and lengths');type='json';
 }
 if(type==='capacityRows'){
  assert(typeof value==='string'&&Buffer.byteLength(value)<=128*1024,'capacity native metadata bound');
  const rows=JSON.parse(value),anchor=AMO_REPLAY_POLICY.anchorHeight;
  assert(Array.isArray(rows)&&rows.length>0&&rows.length<=AMO_REPLAY_POLICY.maxReplayBlocks+1&&rows.every((r,i)=>
   Array.isArray(r)&&r.length===2&&r[0]===anchor+i&&hash(r[1])),'capacity requires complete contiguous anchor-bound actual rows');type='json';
 }
 if(type==='generationRows'){
  assert(typeof value==='string'&&Buffer.byteLength(value)<=4096,'generation row parameter exceeds metadata bound');
  const rows=JSON.parse(value),anchor=AMO_REPLAY_POLICY.anchorHeight,last=anchor+AMO_REPLAY_POLICY.maxReplayBlocks;
  assert(Array.isArray(rows)&&rows.length>0&&rows.length<=16&&rows.every((r,i)=>Array.isArray(r)&&r.length===2&&
   Number.isSafeInteger(r[0])&&r[0]>=anchor&&r[0]<=last&&hash(r[1])&&(!i||r[0]===rows[i-1][0]+1)),
   'generation metadata requires1..16 contiguous finite exact blocks');
  type='json';
 }
 if(type==='height'){assert(int(value),'invalid bounded height');return String(value)+'::integer';}
 if(type==='hash'){assert(hash(value),'invalid exact hash');return "'"+value+"'::text";}
 assert(type==='json'&&typeof value==='string'&&Buffer.byteLength(value)<=MAX_JSON,'invalid JSON parameter bound');
 JSON.parse(value);
 // standard_conforming_strings is fixed and verified on every response. A SQL
 // literal never crosses psql's command boundary, including newlines/backslashes.
 return "'"+value.replaceAll("'","''")+"'::jsonb";
}
export function sizingRequestSql(sql,values=[],request=1){
 assert(typeof sql==='string'&&Array.isArray(values)&&int(request)&&request>0,'invalid sizing request');
 if(controls.has(sql)){
  assert(values.length===0);return sql+`;\nSELECT json_build_object('request',${request},'guard',${guardSql},'rows','[]'::json);\n`;
 }
 let entry=catalog.get(sql);
 if(!entry){
  const m=/WHERE pid=([1-9][0-9]{0,9})\)\) AS evidence$/u.exec(sql);
  if(m&&int(Number(m[1]))&&sql===peerIdentitySql({backend_pid:Number(m[1])}))entry={types:[],columns:['evidence'],executionSql:sql};
 }
 assert(entry,'query outside fixed sizing read catalog');assert.equal(values.length,entry.types.length);
 if(sql===GENERATION_HOT_SQL)assert(Number.isSafeInteger(values[0])&&values[0]>=0&&values[0]<=120&&values[0]%8===0&&values[1]===values[0]+7,'generation hot probe requires one exact eight-slot batch');
 const substitutions=entry.types.map((t,i)=>parameter(values[i],t));
 const body=entry.executionSql.replace(/\$([1-9][0-9]*)/gu,(_,n)=>{assert(Number(n)<=substitutions.length);return substitutions[Number(n)-1];});
 const cells=entry.columns.map(name=>{assert(/^[A-Za-z_][A-Za-z0-9_]*$/u.test(name));const col='_amo."'+name+'"';return "'"+name+"',json_build_object('oid',pg_typeof("+col+")::oid::integer,'value',"+col+'::text)';}).join(',');
 return `SELECT json_build_object('request',${request},'guard',${guardSql},'rows',COALESCE((SELECT json_agg(json_build_object(${cells})) FROM (${body}) AS _amo),'[]'::json));\n`;
}
export function checkSizingGuard(g,backendPid){
 assert(g?.database==='proof_indexer'&&g.effectiveRole==='postgres'&&g.loginRole==='postgres'&&g.backendRole==='postgres'&&
  int(g.backendPid)&&g.backendPid>0&&(!backendPid||backendPid===g.backendPid)&&g.readOnly==='on'&&g.defaultReadOnly==='on'&&
  g.spill==='0'&&g.workMem==='64MB'&&g.parallel==='0'&&g.statementTimeout==='40s'&&g.lockTimeout==='1s'&&g.standardStrings==='on'&&g.idleTransactionTimeout==='5min'&&g.idleSessionTimeout==='5min',
  'sizing administrative identity or resource guard changed');
 return g.backendPid;
}
export function decodeSizingRows(rows){
 assert(Array.isArray(rows)&&rows.length<=65537,'sizing response row bound');
 return rows.map(row=>Object.fromEntries(Object.entries(row).map(([name,cell])=>{
  assert(cell&&int(cell.oid)&&cell.oid>0&&(cell.value===null||typeof cell.value==='string'),'invalid typed sizing cell');
  return [name,cell.value===null?null:pg.types.getTypeParser(cell.oid,'text')(cell.value)];
 })));
}
export function sizingDatabaseErrorReason(chunk){
 const first=Buffer.from(chunk).subarray(0,4096).toString('utf8').split('\n',1)[0];
 const code=/(?:ERROR|FATAL):\s+([0-9A-Z]{5})(?:\s|$)/u.exec(first)?.[1];
 if(code)return 'sizing database refused SQLSTATE '+code;
 for(const [pattern,label]of [[/idle-in-transaction timeout/u,'idle transaction timeout'],[/idle-session timeout/u,'idle session timeout'],
  [/statement timeout/u,'statement timeout'],[/lock timeout/u,'lock timeout'],[/temp_file_limit/u,'zero-spill refusal'],
  [/administrator command/u,'administrator cancellation'],[/server closed the connection/u,'server connection closed']])
  if(pattern.test(first))return 'sizing database '+label;
 return 'sizing database query refused (unclassified)';
}
/** Transport seam also used by the isolated PostgreSQL fixture; it grants no OS/DB authority. */
export function sizingTransport(child,stop){
 assert(child?.stdin&&child?.stdout&&typeof stop==='function');
 let active,parts=[],bytes=0,sequence=0,backendPid,closed=false,failure,chain=Promise.resolve();
 const exited=new Promise(resolve=>child.once('close',resolve));
 const waitExit=async()=>{let timer;try{await Promise.race([exited,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('sizing process closure unverified')),5000);})]);}finally{clearTimeout(timer);}};
 const fail=error=>{if(closed)return;failure=error;closed=true;clearTimeout(lifetime);if(active){clearTimeout(active.timer);active.reject(error);active=null;}stop();};
 const lifetime=setTimeout(()=>fail(new Error('sizing session lifetime exceeded')),SESSION_MS);lifetime.unref();
 child.on('error',()=>fail(new Error('sizing database process unavailable')));
 child.on('exit',()=>{if(!closed)fail(new Error('sizing database process exited'));});
 child.stdin.on('error',error=>fail(new Error('sizing database input unavailable '+(['EPIPE','ECONNRESET','ERR_STREAM_DESTROYED'].includes(error.code)?error.code:'IO'))));
 child.stdout.on('error',()=>fail(new Error('sizing database output unavailable')));
 child.stderr.on('error',()=>fail(new Error('sizing database diagnostics unavailable')));
 child.stderr.on('data',chunk=>fail(new Error(sizingDatabaseErrorReason(chunk))));
 child.stdout.on('data',chunk=>{
  if(closed)return;
  try{
   assert(active,'unsolicited sizing output');bytes+=chunk.length;assert(bytes<=MAX_RESPONSE,'sizing response too large');parts.push(chunk);
   if(!chunk.includes(10))return;
   const raw=Buffer.concat(parts);assert(raw.at(-1)===10&&raw.indexOf(10)===raw.length-1,'ambiguous sizing framing');
   const message=JSON.parse(raw.toString('utf8'));assert.equal(message.request,active.id);
   backendPid=checkSizingGuard(message.guard,backendPid);const rows=decodeSizingRows(message.rows);
   const done=active;active=null;parts=[];bytes=0;clearTimeout(done.timer);done.resolve({rows,rowCount:rows.length});
  }catch(e){fail(e);}
 });
 const query=(sql,values=[])=>{
  // Validate synchronously before joining the queue; rejected SQL never enters stdin.
  const id=++sequence;const wire=sizingRequestSql(sql,values,id);
  const operation=chain.then(()=>new Promise((resolve,reject)=>{
   if(closed){reject(failure??new Error('sizing session closed'));return;}
   active={id,resolve,reject,timer:setTimeout(()=>fail(new Error('sizing query deadline exceeded')),REQUEST_MS)};
   child.stdin.write(wire,error=>{if(error)fail(new Error('sizing database input failed'));});
  }));chain=operation.catch(()=>{});return operation;
 };
 let connected;
 return Object.freeze({sizingOnly:true,connect(){return connected??=query(SIZING_IDENTITY_SQL);},query,
  async end(){if(closed){await waitExit();if(failure)throw failure;return;}try{await query('ROLLBACK');}finally{closed=true;clearTimeout(lifetime);child.stdin.end('\\q\n');stop();await waitExit();}},
  cancel(reason=new Error('sizing owner cancelled')){assert(reason instanceof Error);fail(reason);return waitExit();}});
}
function nativeSession(){
 const env={PATH:'/usr/bin:/bin',LC_ALL:'C',TZ:'UTC'};
 const child=spawn('/usr/sbin/runuser',['-u','postgres','--','/usr/bin/env','-i',...Object.entries(env).map(([k,v])=>k+'='+v),
  'PGOPTIONS='+SIZING_PG_OPTIONS,'/usr/bin/psql','-X','-w','-qAt','-v','ON_ERROR_STOP=1','-v','VERBOSITY=sqlstate','-h','/var/run/postgresql','-p','5432','-d','proof_indexer'],
  {env,cwd:'/',stdio:['pipe','pipe','pipe'],detached:true});
 const stop=()=>{if(child.exitCode!==null||child.signalCode!==null)return;try{process.kill(-child.pid,'SIGTERM');}catch(e){if(e.code!=='ESRCH')throw e;}
  const timer=setTimeout(()=>{if(child.exitCode===null&&child.signalCode===null)try{process.kill(-child.pid,'SIGKILL');}catch{}},1500);timer.unref();};
 return sizingTransport(child,stop);
}
export async function verifySizingPeers(client,peer){
 const a=(await client.query(SIZING_IDENTITY_SQL)).rows[0],b=(await peer.query(SIZING_IDENTITY_SQL)).rows[0],starts=new Map();
 assert(a.backend_pid!==b.backend_pid,'independent sizing backend required');
 for(const [subject,observer]of [[a,peer],[b,client]]){
  assert(subject.effective_role==='postgres'&&subject.login_role==='postgres'&&subject.backend_role==='postgres');
  const evidence=(await observer.query(peerIdentitySql(subject))).rows[0]?.evidence;
  assert(evidence?.databaseName==='proof_indexer'&&evidence.port===5432&&evidence.unixSocketDirectories==='/var/run/postgresql'&&
   evidence.apiBackend?.pid===subject.backend_pid&&evidence.apiBackend.role==='postgres'&&evidence.apiBackend.databaseName==='proof_indexer'&&
   evidence.apiBackend.clientAddress===null&&typeof evidence.apiBackend.startedUs==='string','independent sizing backend differs');
  starts.set(subject.backend_pid,evidence.apiBackend.startedUs);
 }
 return {clientPid:a.backend_pid,peerPid:b.backend_pid,clientStartedUs:starts.get(a.backend_pid),peerStartedUs:starts.get(b.backend_pid)};
}
async function nativeBackendsClosed(identities){
 const pins=[[identities.clientPid,identities.clientStartedUs],[identities.peerPid,identities.peerStartedUs]];
 assert(pins.every(([pid,start])=>int(pid)&&pid>0&&typeof start==='string'&&/^\d+(?:\.0+)?$/u.test(start)));
 const where=pins.map(([pid,start])=>`(pid=${pid} AND (extract(epoch FROM backend_start)*1000000)::numeric::text='${start}')`).join(' OR ');
 const sql=`SELECT count(*)::int FROM pg_stat_activity WHERE datname='proof_indexer' AND usename='postgres' AND (${where})`;
 const deadline=Date.now()+55000;
 do{
  const n=execFileSync('/usr/sbin/runuser',['-u','postgres','--','/usr/bin/env','-i','PATH=/usr/bin:/bin','LC_ALL=C',
   'PGOPTIONS=-c default_transaction_read_only=on -c temp_file_limit=0 -c statement_timeout=4000 -c lock_timeout=500',
   '/usr/bin/psql','-X','-w','-qAt','-h','/var/run/postgresql','-p','5432','-d','proof_indexer','-c',sql],
   {cwd:'/',env:{PATH:'/usr/bin:/bin',LC_ALL:'C'},encoding:'utf8',timeout:6000,maxBuffer:4096,stdio:['ignore','pipe','pipe']}).trim();
  if(n==='0')return;assert(n==='1'||n==='2','backend closure observation invalid');
  await new Promise(resolve=>setTimeout(resolve,500));
 }while(Date.now()<deadline);
 throw new Error('owned sizing database backends did not close within statement deadline');
}
export async function openSizingSessions(){
 assert(process.getuid()===0&&hostname().split('.')[0]==='pow-bitcoin-01','Node administration owner required');
 const socket='/var/run/postgresql/.s.PGSQL.5432',s=lstatSync(socket);
 const uid=Number(execFileSync('/usr/bin/id',['-u','postgres'],{encoding:'utf8',timeout:5000}));
 assert(s.isSocket()&&!s.isSymbolicLink()&&s.uid===uid&&realpathSync(socket)==='/run/postgresql/.s.PGSQL.5432','fixed postgres peer socket differs');
 const client=nativeSession(),freshClient=nativeSession();
 let identities;
 try{await Promise.all([client.connect(),freshClient.connect()]);identities=await verifySizingPeers(client,freshClient);}
 catch(e){await Promise.allSettled([client.cancel(),freshClient.cancel()]);throw e;}
 let heartbeatPending=false;
 const heartbeat=setInterval(()=>{
  if(heartbeatPending)return;heartbeatPending=true;
  Promise.all([client.query(SIZING_IDENTITY_SQL),freshClient.query(SIZING_IDENTITY_SQL)])
   .catch(error=>Promise.allSettled([client.cancel(error),freshClient.cancel(error)])).finally(()=>{heartbeatPending=false;});
 },30000);heartbeat.unref();
 return Object.freeze({client,freshClient,readPeer:async api=>{
   assert([identities.clientPid,identities.peerPid].includes(api.backend_pid),'unowned sizing backend');
   const observer=api.backend_pid===identities.clientPid?freshClient:client;
   return (await observer.query(peerIdentitySql(api))).rows[0].evidence;
  },
  close:async()=>{
   clearInterval(heartbeat);const results=await Promise.allSettled([client.end(),freshClient.end()]);
   await nativeBackendsClosed(identities);
   for(const result of results)if(result.status==='rejected')throw result.reason;
   return {ownedProcessesExited:true,ownedDatabaseBackendsExited:true};
  },
  cancel:async(reason=new Error('sizing owner cancelled'))=>{
   clearInterval(heartbeat);const results=await Promise.allSettled([client.cancel(reason),freshClient.cancel(reason)]);
   await nativeBackendsClosed(identities);
   for(const result of results)if(result.status==='rejected')throw result.reason;
   return {ownedProcessesExited:true,ownedDatabaseBackendsExited:true};
  }});
}
