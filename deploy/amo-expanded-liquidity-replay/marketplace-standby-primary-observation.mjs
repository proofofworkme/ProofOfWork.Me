// Read-only observation of the one reviewed PostgreSQL primary. Never creates
// or drops a slot. Catalog PID/start time is not process ownership.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { lstatSync, realpathSync, statfsSync } from 'node:fs';

const need=(v,m)=>{if(!v)throw new Error(m);};
const uint=n=>Number.isSafeInteger(n)&&n>=0;
const socket='/run/postgresql/.s.PGSQL.5432';
const pgdata='/var/lib/postgresql/16/main';
const passfile='/.proofofwork-amo-standby-no-passfile';
const incumbent='audit31_offhost_recovery_v1';
const tag='proofofwork-amo-standby';
const sha=object=>createHash('sha256').update(JSON.stringify(object)).digest('hex');
const SQL=`SELECT json_build_object(
 'systemId',(SELECT system_identifier::text FROM pg_control_system()),
 'timeline',(SELECT timeline_id FROM pg_control_checkpoint()),
 'isPrimary',NOT pg_is_in_recovery(),'dataDirectory',current_setting('data_directory'),
 'readOnly',current_setting('transaction_read_only')='on',
 'unix',inet_server_addr() IS NULL,'role',current_user,'sessionRole',session_user,
 'postgres16',current_setting('server_version_num')::int BETWEEN 160000 AND 169999,
 'walCapBytes',pg_size_bytes(current_setting('max_slot_wal_keep_size')),
 'recoverySettings',json_build_array(current_setting('max_connections'),
   current_setting('max_locks_per_transaction'),current_setting('max_prepared_transactions'),
   current_setting('max_wal_senders'),current_setting('max_worker_processes'),
   current_setting('track_commit_timestamp')),
 'slots',(SELECT COALESCE(json_agg(json_build_object(
   'name',slot_name,'type',slot_type,'temporary',temporary,'active',active,'senderPid',active_pid,
   'walStatus',wal_status,'safeWalBytes',safe_wal_size,
   'retainedWalBytes',pg_wal_lsn_diff(pg_current_wal_lsn(),restart_lsn)) ORDER BY slot_name),'[]'::json)
   FROM pg_replication_slots),
 'senders',(SELECT COALESCE(json_agg(json_build_array(pid,(EXTRACT(EPOCH FROM backend_start)*1000000)::bigint::text)
   ORDER BY pid),'[]'::json) FROM pg_stat_replication))`;

export function bindPrimarySnapshot(plan,row) {
  need(plan.systemId==='7652445986754609384' && plan.timeline===1 &&
    /^[a-f0-9]{12}_[a-f0-9]{16}$/.test(plan.run) && plan.slot==='amo_'+plan.run &&
    row.systemId===plan.systemId && row.timeline===plan.timeline && row.dataDirectory===pgdata &&
    row.isPrimary===true && row.readOnly===true && row.unix===true && row.postgres16===true &&
    row.role==='postgres' && row.sessionRole==='postgres' && row.walCapBytes===16*1024**3 &&
    JSON.stringify(row.recoverySettings)===JSON.stringify(['100','64','0','10','8','off']),
  'Primary SQL identity or WAL policy differs');
  need(Array.isArray(row.slots) && Array.isArray(row.senders) && row.slots.length>=1 && row.slots.length<=2 &&
    new Set(row.slots.map(s=>s.name)).size===row.slots.length &&
    row.slots.every(s=>[plan.slot,incumbent].includes(s.name) && s.type==='physical' &&
      s.temporary===false && (s.active===true ? uint(s.senderPid)&&s.senderPid>1 :
      s.active===false&&s.senderPid===null)), 'Unexpected replication slot inventory');
  const preserved=row.slots.find(s=>s.name===incumbent);
  need(preserved?.active===false &&
    sha([preserved.name,preserved.type,preserved.temporary,preserved.active])===plan.incumbentInventorySha256,
  'Incumbent slot pin differs');
  need(row.senders.length<=2 && row.senders.every(pair=>Array.isArray(pair) && pair.length===2 &&
    uint(pair[0]) && pair[0]>1 && typeof pair[1]==='string' && /^[1-9][0-9]{0,18}$/.test(pair[1])) &&
    new Set(row.senders.map(p=>p[0])).size===row.senders.length,'Unexpected primary sender identities');
  return {slotState:row.slots.find(s=>s.name===plan.slot)??null,senders:row.senders,
    primaryVerified:true,authorityForMutation:false};
}

function space(path,device) {
  need(realpathSync(path)===path && lstatSync(path,{bigint:true}).dev===BigInt(device),'Filesystem device differs');
  const s=statfsSync(path,{bigint:true});
  const bytes=Number(s.bavail*s.bsize), inodes=Number(s.ffree);
  need(uint(bytes)&&uint(inodes),'Filesystem reserve evidence unavailable');
  return {bytes,inodes};
}

export function observeReviewedPrimary(plan,timeout=1000) {
  need(process.getuid()===0 && uint(timeout) && timeout>0 && timeout<=5000 &&
    ['primarySocketInode','primarySocketDevice','postgresUid','walDevice','stageDevice']
      .every(k=>uint(plan[k])&&plan[k]>0),'Root observer needs exact protected socket and devices');
  try {lstatSync(passfile); throw new Error('Unexpected passfile');}
  catch(error) {if(error.code!=='ENOENT') throw error;}
  const a=lstatSync(socket);
  need(realpathSync(socket)===socket && a.isSocket() && a.uid===plan.postgresUid &&
    a.ino===plan.primarySocketInode && a.dev===plan.primarySocketDevice,'Primary socket identity differs');
  const out=execFileSync('/usr/sbin/runuser',['-u','postgres','--','/usr/bin/psql','-X','-w','-Atq',
    '-v','ON_ERROR_STOP=1','-d','host=/run/postgresql port=5432 user=postgres dbname=postgres connect_timeout=2 '+
      'application_name='+tag+' passfile='+passfile+
      " options='-c default_transaction_read_only=on -c statement_timeout=1000 -c search_path=pg_catalog,pg_temp'",
    '-c',SQL],{cwd:'/',env:{PATH:'/usr/bin:/bin',LC_ALL:'C'},timeout,maxBuffer:8192,encoding:'utf8'});
  const b=lstatSync(socket);
  need(['dev','ino','ctimeMs','uid','mode'].every(k=>a[k]===b[k]),'Primary socket changed');
  const primary=bindPrimarySnapshot(plan,JSON.parse(out));
  const wal=space(pgdata+'/pg_wal',plan.walDevice);
  const stage=space('/data/proofofwork-amo-standby',plan.stageDevice);
  return {...primary,walFreeBytes:wal.bytes,walFreeInodes:wal.inodes,
    stageFreeBytes:stage.bytes,stageFreeInodes:stage.inodes};
}
