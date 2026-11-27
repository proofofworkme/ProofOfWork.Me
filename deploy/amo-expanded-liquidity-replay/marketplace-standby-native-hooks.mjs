// Production hook I/O. Call only from the protected systemd entrypoint with
// the exact root-reviewed plan and package. The pure lifecycle owns ordering.
import { execFileSync, spawn } from 'node:child_process';
import { chmodSync,chownSync,lstatSync,mkdirSync,readFileSync,realpathSync,writeFileSync } from 'node:fs';
import { createStandbyStopJournal } from './marketplace-standby-stop.mjs';
import { observeCombinedUnit } from './marketplace-standby-managed-host.mjs';
import { withCombinedNodeLock } from './marketplace-standby-managed-lock.mjs';
import { observeReviewedPrimary } from './marketplace-standby-primary-observation.mjs';
import { prepareManagedStandby, seedManagedStandby, cleanupManagedStandby } from './marketplace-standby-managed-hooks.mjs';
import { standbySlotSql } from './marketplace-standby-slot-action.mjs';

const need=(v,m)=>{if(!v)throw new Error(m);};
const programs='/usr/lib/postgresql/16/bin/';
const incumbent='audit31_offhost_recovery_v1';
const noPass='/.proofofwork-amo-standby-no-passfile';
const env={PATH:'/usr/bin:/bin',LC_ALL:'C',LANG:'C',HOME:'/',PGPASSFILE:noPass};
const conn='host=/run/postgresql port=5432 user=postgres dbname=postgres connect_timeout=3 passfile='+noPass;
const has=path=>{try{lstatSync(path);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}};
const ownDir=(path,uid,mode)=>{
  const st=lstatSync(path);
  return realpathSync(path)===path && st.isDirectory() && st.uid===uid && (st.mode&0o777)===mode;
};
const mono=()=>Number(process.hrtime.bigint()/1_000_000n);
const exactBinding=(plan,invocation)=>({run:plan.run,slot:plan.slot,planSha256:plan.planSha256,
  bootId:plan.bootId,systemId:plan.systemId,timeline:plan.timeline,unit:plan.unit,invocation,
  incumbentInventorySha256:plan.incumbentInventorySha256});

function asPostgres(plan,bin,args) {
  return ['/usr/bin/setpriv',['--reuid='+plan.postgresUid,'--regid='+plan.postgresGid,
    '--groups='+plan.qualificationGid,'--no-new-privs','--',bin,...args]];
}

function pg(plan,program,args,timeout,input) {
  const exe=program==='psql'?'/usr/bin/psql':programs+program;
  const [cmd,argv]=asPostgres(plan,exe,args);
  return execFileSync(cmd,argv,{cwd:'/',env,input,timeout,maxBuffer:131072,encoding:'utf8'}).trim();
}

export function runExactSlotSql(plan,op,observe=observeReviewedPrimary) {
  const before=observe(plan);
  need(before.senders.length===0 && (op==='create' ? before.slotState===null :
    before.slotState?.name===plan.slot && before.slotState.active===false),
  'Primary is not idle with the exact expected slot state');
  const sql=standbySlotSql({...plan,dataDirectory:plan.primaryData,incumbent},op);
  pg(plan,'psql',['-X','-w','-Atq','-v','ON_ERROR_STOP=1','-d',conn,'-f','-'],6500,sql);
  const after=observe(plan);
  return after.senders.length===0 && (op==='create' ?
    after.slotState?.name===plan.slot && after.slotState.active===false : after.slotState===null);
}

function prepareCopyPaths(plan) {
  need(ownDir('/data/proofofwork-amo-standby',0,0o755) &&
    ownDir(plan.socketDirectory,0,0o750) && !has(plan.runRoot),
  'Fresh production copy and runtime directories required');
  mkdirSync(plan.runRoot,{mode:0o700});
  mkdirSync(plan.runRoot+'/tablespaces',{mode:0o700});
  chownSync(plan.runRoot+'/tablespaces',plan.postgresUid,plan.postgresGid);
  chownSync(plan.runRoot,plan.postgresUid,plan.postgresGid);
  chownSync(plan.socketDirectory,plan.postgresUid,plan.qualificationGid);
  const cfg='/var/lib/proofofwork/amo-standby/runconf/'+plan.run;
  need(ownDir('/var/lib/proofofwork/amo-standby/runconf',0,0o755) && !has(cfg),
    'Protected per-run standby configuration missing or not fresh');
  mkdirSync(cfg,{mode:0o700});
  for(const [name,value] of Object.entries({
    'pg_hba.conf':
      'local postgres postgres peer\n'+
      'local proof_indexer postgres peer map=amo_trusted_probe\n'+
      'local proof_indexer proof_indexer peer map=amo_candidate\n'+'local all all reject\n',
    'pg_ident.conf':'amo_trusted_probe powadmin postgres\namo_candidate '+plan.candidateOsUser+' proof_indexer\n',
    'postgresql.conf':`listen_addresses = ''
port = ${plan.privatePort}
unix_socket_directories = '${plan.socketDirectory}'
unix_socket_permissions = 0770
unix_socket_group = '${plan.qualificationGroup}'
hba_file = '${cfg}/pg_hba.conf'
ident_file = '${cfg}/pg_ident.conf'
hot_standby = on
max_connections = 100
max_locks_per_transaction = 64
max_prepared_transactions = 0
max_wal_senders = 10
max_worker_processes = 8
track_commit_timestamp = off
default_transaction_read_only = on
archive_mode = off
shared_preload_libraries = ''
primary_conninfo = '${conn} application_name=amo_${plan.run}'
primary_slot_name = '${plan.slot}'
`,
  })) {
    const file=cfg+'/'+name;
    writeFileSync(file,value,{flag:'wx',mode:0o600});
    chmodSync(file,0o644);
  }
  // The unit uses UMask 0077. Set read access deliberately after all three
  // root-owned files exist; the PostgreSQL worker cannot replace any of them.
  chmodSync(cfg,0o755);
}

function recovery(plan) {
  const conf='/var/lib/proofofwork/amo-standby/runconf/'+plan.run+'/postgresql.conf';
  const script=`import os, sys
from pathlib import Path
data=Path(sys.argv[1])
assert data.is_dir() and data.resolve()==data
tmp=data/'.amo-empty-autoconf'
fd=os.open(tmp,os.O_WRONLY|os.O_CREAT|os.O_EXCL|os.O_NOFOLLOW,0o600)
os.fsync(fd); os.close(fd); os.replace(tmp,data/'postgresql.auto.conf')
fd=os.open(data/'standby.signal',os.O_WRONLY|os.O_CREAT|os.O_EXCL|os.O_NOFOLLOW,0o600)
os.fsync(fd); os.close(fd)
fd=os.open(data,os.O_DIRECTORY|os.O_RDONLY|os.O_NOFOLLOW)
os.fsync(fd); os.close(fd)`;
  const [setupCmd,setupArgs]=asPostgres(plan,'/usr/bin/python3',['-I','-B','-c',script,plan.data]);
  execFileSync(setupCmd,setupArgs,{cwd:'/',env,timeout:3000});
  const [cmd,argv]=asPostgres(plan,programs+'postgres',['-D',plan.data,'-c','config_file='+conf]);
  return new Promise((resolve,reject)=>{
    const child=spawn(cmd,argv,{cwd:'/',env,stdio:'inherit'});
    child.once('error',reject);
    child.once('exit',(code,signal)=>{
      if(code===0) resolve({status:'recovery-exited',publicationEligible:false});
      else reject(new Error('Standby server exited: '+(code??signal)));
    });
  });
}

export async function runNativeManagedHook(mode,plan) {
  const invocation=process.env.INVOCATION_ID;
  need(process.getuid()===0 && /^[a-f0-9]{32}$/.test(invocation??'') &&
    /^[a-z][a-z0-9_]{0,30}$/.test(plan.candidateOsUser??'') &&
    !['root','postgres','powadmin'].includes(plan.candidateOsUser),
  'Exact root managed hook and isolated candidate account required');
  const journal=createStandbyStopJournal(plan.journalDirectory);
  const binding=exactBinding(plan,invocation);
  const ready=journal.read(plan.run,'watchdog-ready');
  const launch=journal.read(plan.run,'worker-launch-intent');
  need(ready?.planSha256===plan.planSha256 && ready.bootId===plan.bootId &&
    launch?.backupUnit===plan.unit && launch.watchdogInvocation===ready.invocation &&
    launch.planSha256===plan.planSha256 && launch.bootId===plan.bootId,'Worker has no protected launch intent');
  const copy={data:plan.data,wal:plan.wal,tablespace:plan.tablespace,
    tablespaceOid:plan.tablespaceOid,ownerUid:plan.postgresUid,systemId:plan.systemId};
  const context=phase=>{
    const b=observeCombinedUnit(plan.run,'backup',invocation);
    const self=readFileSync('/proc/self/cgroup','utf8').split('\n');
    need(self.includes('0::'+b.cgroup) && b.observedMemberPids.includes(process.pid),'Native hook is outside its unit');
    const primary=observeReviewedPrimary(plan);
    const live=phase!=='poststop';
    const w=live?observeCombinedUnit(plan.run,'watchdog',ready.invocation):null;
    return {...binding,lockHeld:true,cgroupObserved:true,exclusiveSlotLifecycle:true,primaryVerified:true,
      copyDestinations:copy,destinationsAbsent:![plan.data,plan.wal,plan.tablespace].some(has),
      slotState:primary.slotState,watchdogInvocation:ready.invocation,
      watchdogReady:live && w.active==='active' && w.substate==='running' && mono()<ready.deadlineMs,
      resourceBoundsPass:primary.walFreeBytes>plan.minWalFreeBytes && primary.stageFreeBytes>plan.minStageFreeBytes &&
        primary.walFreeInodes>plan.minWalFreeInodes && primary.stageFreeInodes>plan.minStageFreeInodes,
      serviceWorkersGone:b.observedMemberPids.length===1 && b.observedMemberPids[0]===process.pid,
      senderSessionsGone:primary.senders.length===0,unknownSenders:primary.senders.length!==0};
  };
  const io={
    withLock:fn=>withCombinedNodeLock(plan,fn), inspect:context,
    createExactInactive(){
      prepareCopyPaths(plan);
      return runExactSlotSql(plan,'create');
    },
    // Stream outside the lock; the whole subtree is stopped by systemd.
    backupExact(){
      pg(plan,'pg_basebackup',['--dbname='+conn,'--no-password','--pgdata='+plan.data,
        '--waldir='+plan.wal,'--tablespace-mapping='+plan.sourceTablespace+'='+plan.tablespace,
        '--slot='+plan.slot,'--format=plain','--wal-method=stream','--checkpoint=spread',
        '--max-rate='+plan.rateKiB+'k','--manifest-checksums=SHA256','--no-clean'],plan.runtimeSeconds*1000);
      return true;
    },
    verifyCopy(){pg(plan,'pg_verifybackup',['--wal-directory='+plan.wal,plan.data],plan.copyVerifySeconds*1000);return true;},
    identifyCopy(){return pg(plan,'pg_controldata',[plan.data],3000).match(/^Database system identifier:\s+([0-9]+)$/m)?.[1];},
    runRecoveryForeground:()=>recovery(plan),
    inspectCleanup:(_,receipt)=>({...context('poststop'),creationReceiptSha256:receipt.receiptSha256}),
    dropExactInactive:()=>runExactSlotSql(plan,'drop'),
  };
  if(mode==='prepare-prestart') return prepareManagedStandby(plan,io,journal);
  if(mode==='seed-and-recover') return seedManagedStandby(plan,copy,io,journal);
  if(mode==='cleanup-poststop') return cleanupManagedStandby(plan,io,journal);
  throw new Error('Unknown exact managed hook');
}
