/** Current qualification owner. Only the pure fixed-query transport is shared with sizing. */
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {lstatSync,realpathSync} from 'node:fs';
import {hostname} from 'node:os';
import {SIZING_PG_OPTIONS,sizingTransport,verifySizingPeers,SIZING_IDENTITY_SQL} from '../../sizing-session.mjs';
import {peerIdentitySql} from '../../preflight.mjs';
const env={PATH:'/usr/bin:/bin',LC_ALL:'C',TZ:'UTC'};
function session(){
 const child=spawn('/usr/sbin/runuser',['-u','postgres','--','/usr/bin/env','-i',...Object.entries(env).map(([k,v])=>k+'='+v),
  'PGOPTIONS='+SIZING_PG_OPTIONS,'/usr/bin/psql','-X','-w','-qAt','-v','ON_ERROR_STOP=1','-h','/var/run/postgresql','-p','5432','-d','proof_indexer'],
  {env,cwd:'/',stdio:['pipe','pipe','pipe'],detached:true});
 const stop=()=>{if(child.exitCode!==null||child.signalCode!==null)return;try{process.kill(-child.pid,'SIGTERM');}catch(e){if(e.code!=='ESRCH')throw e;}
  const timer=setTimeout(()=>{if(child.exitCode===null&&child.signalCode===null)try{process.kill(-child.pid,'SIGKILL');}catch{}},1500);timer.unref();};
 return sizingTransport(child,stop);
}
export async function openQualificationSessions(){
 assert(process.getuid()===0&&process.getgid()===0&&hostname().split('.')[0]==='pow-bitcoin-01','native qualification owner required');
 const socket='/var/run/postgresql/.s.PGSQL.5432',s=lstatSync(socket);
 const uid=Number(execFileSync('/usr/bin/id',['-u','postgres'],{encoding:'utf8',timeout:5000}));
 assert(s.isSocket()&&!s.isSymbolicLink()&&s.uid===uid&&realpathSync(socket)==='/run/postgresql/.s.PGSQL.5432','postgres socket owner differs');
 const client=session(),freshClient=session();let identities;
 try{await Promise.all([client.connect(),freshClient.connect()]);identities=await verifySizingPeers(client,freshClient);}
 catch(e){await Promise.allSettled([client.cancel(),freshClient.cancel()]);throw e;}
 const readPeer=async api=>{assert([identities.clientPid,identities.peerPid].includes(api.backend_pid),'unowned qualifier backend');
  return (await (api.backend_pid===identities.clientPid?freshClient:client).query(peerIdentitySql(api))).rows[0].evidence;};
 let pending=false;
 const heartbeat=setInterval(()=>{if(pending)return;pending=true;
  Promise.all([client.query(SIZING_IDENTITY_SQL),freshClient.query(SIZING_IDENTITY_SQL)])
   .catch(()=>Promise.allSettled([client.cancel(),freshClient.cancel()])).finally(()=>{pending=false;});
 },30000);heartbeat.unref();
 async function close(){
  clearInterval(heartbeat);
  const results=await Promise.allSettled([client.end(),freshClient.end()]);
  const pins=[[identities.clientPid,identities.clientStartedUs],[identities.peerPid,identities.peerStartedUs]];
  assert(pins.every(([pid,start])=>Number.isSafeInteger(pid)&&pid>0&&typeof start==='string'&&/^\d+(?:\.0+)?$/u.test(start)));
  const where=pins.map(([pid,start])=>`(pid=${pid} AND (extract(epoch FROM backend_start)*1000000)::numeric::text='${start}')`).join(' OR ');
  const sql=`SELECT count(*)::int FROM pg_stat_activity WHERE datname='proof_indexer' AND usename='postgres' AND (${where})`;
  const deadline=Date.now()+55000;
  for(;;){
   const count=execFileSync('/usr/sbin/runuser',['-u','postgres','--','/usr/bin/env','-i','PATH=/usr/bin:/bin','LC_ALL=C',
    'PGOPTIONS=-c default_transaction_read_only=on -c temp_file_limit=0 -c statement_timeout=4000 -c lock_timeout=500',
    '/usr/bin/psql','-X','-w','-qAt','-h','/var/run/postgresql','-p','5432','-d','proof_indexer','-c',sql],
    {cwd:'/',env,encoding:'utf8',timeout:6000,maxBuffer:4096,stdio:['ignore','pipe','pipe']}).trim();
   if(count==='0')break;
   assert((count==='1'||count==='2')&&Date.now()<deadline,'owned qualification backends did not close');
   await new Promise(resolve=>setTimeout(resolve,500));
  }
  for(const result of results)if(result.status==='rejected')throw result.reason;
  return {ownedProcessesExited:true,ownedDatabaseBackendsExited:true};
 }
 return Object.freeze({client,freshClient,readPeer,close});
}
