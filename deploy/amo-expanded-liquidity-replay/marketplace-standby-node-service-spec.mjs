// Compile the fixed production service spec. Does not execute it or establish custody.
const need=(v,m)=>{if(!v)throw new Error(m);};
const hex=(s,n)=>typeof s==='string'&&s.length===n&&/^[a-f0-9]+$/.test(s);
const n=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
const SOURCE='/data/proofofwork-postgres-tablespaces/proof_indexer_large_state_v1';
const PLAN_ROOT='/etc/proofofwork/amo-standby';
const BIN='/usr/local/libexec/proofofwork-amo-standby';
const RUNNER_NODE='/opt/node-v24.18.0-linux-x64/bin/node';
const RUNNER=BIN+'/marketplace-standby-runtime.mjs';
const native=(mode,...args)=>[RUNNER_NODE,RUNNER,mode,...args];
const PRIMARY='/var/run/postgresql';
const CONNECTION='host='+PRIMARY+' port=5432 user=postgres dbname=postgres connect_timeout=5 passfile=/.proofofwork-amo-standby-no-passfile';

export function compileNodeSeedService(plan, lease, nowMs) {
  need(plan && /^[a-f0-9]{12}_[a-f0-9]{16}$/.test(plan.run) && plan.slot==='amo_'+plan.run &&
    hex(plan.planSha256,64) && hex(plan.bootId,32) && n(nowMs,1,Number.MAX_SAFE_INTEGER),
    'Invalid Node seed plan');
  const unitBase='proofofwork-amo-standby-'+plan.run.replace('_','-');
  const root='/data/proofofwork-amo-standby/'+plan.run;
  const planPath=PLAN_ROOT+'/'+plan.run+'.json';
  need(lease?.model==='amo-node-protected-watchdog-lease-v1' && lease.run===plan.run &&
    lease.slot===plan.slot && lease.planSha256===plan.planSha256 && lease.bootId===plan.bootId &&
    lease.unit===unitBase+'-watchdog.service' && hex(lease.invocation,32) &&
    lease.readiness?.ack==='watchdog-ready' && lease.readiness.invocation===lease.invocation &&
    lease.readiness.bootId===plan.bootId && lease.readiness.planSha256===plan.planSha256 &&
    lease.readiness.custodyVerified===true &&
    n(lease.readiness.atMs,Math.max(1,nowMs-5000),lease.atMs) &&
    lease.cleanupArmed===true && lease.reconcileOnBootArmed===true &&
    n(lease.atMs,Math.max(1,nowMs-5000),nowMs) &&
    n(plan.startSeconds,1,30) && n(plan.stopSeconds,1,30) &&
    n(plan.runtimeSeconds,1,14400) && n(plan.reactionReserveSeconds,1,120) &&
    n(plan.rateKiB,32,1024*1024) &&
    n(lease.deadlineMs,nowMs+(plan.startSeconds+plan.runtimeSeconds+plan.stopSeconds+plan.reactionReserveSeconds)*1000,
      nowMs+14_600_000), 'Watchdog lease missing, stale or too short');
  const unit=unitBase+'-backup.service';
  const post=[BIN+'/cleanup-poststop',planPath,plan.planSha256];
  const command=['/usr/lib/postgresql/16/bin/pg_basebackup','--dbname='+CONNECTION,'--no-password',
    '--pgdata='+root+'/cluster','--waldir='+root+'/wal',
    '--tablespace-mapping='+SOURCE+'='+root+'/tablespaces/486390',
    '--slot='+plan.slot,'--format=plain','--wal-method=stream','--checkpoint=spread',
    '--max-rate='+plan.rateKiB+'k','--manifest-checksums=SHA256','--no-clean'];
  const properties={
    Type:'exec',Slice:'system.slice',User:'postgres',Group:'postgres',
    KillMode:'control-group',Restart:'no',UMask:'0077',NoNewPrivileges:'yes',
    RemainAfterExit:'yes',TimeoutStartSec:plan.startSeconds+'s',TimeoutStopSec:plan.stopSeconds+'s',
    RuntimeMaxSec:plan.runtimeSeconds+'s',StandardInput:'null',
    // This fixed hook needs only exact-run cleanup, never candidate arguments.
    ExecStopPost:'+'+post.join(' '),
  };
  const argv=['/usr/bin/systemd-run','--quiet','--unit='+unit,
    ...Object.entries(properties).flatMap(([k,v])=>['--property',k+'='+v]),'--',...command];
  return {unit,watchdogUnit:lease.unit,watchdogInvocation:lease.invocation,properties,command,argv,
    planFile:planPath,expectedGroup:'/system.slice/'+unit,root,authorityForMutation:false};
}

// One managed service owns the slot before the seed starts and during the
// standby. No slot-creation SQL is run by the outside launcher.
export function compileNodeCombinedService(plan, lease, nowMs) {
  const seed=compileNodeSeedService(plan,lease,nowMs);
  const {unit,planFile,root}=seed;
  const bind=[planFile,plan.planSha256];
  need(n(plan.privatePort,1024,65535)&&plan.privatePort!==5432 &&
       n(plan.copyVerifySeconds,1,3600)&&n(plan.standbyCheckSeconds,1,10800)&&
       plan.copyVerifySeconds+plan.standbyCheckSeconds<plan.runtimeSeconds,
       'Invalid combined lifetime or private socket');
  const socketDirectory='/run/proofofwork-amo-standby-'+plan.run.replace('_','-');
  // RuntimeDirectory is service-owned and can vanish or be re-owned by systemd.
  // All authoritative intent/terminal evidence lives in a separate root-only tree.
  const persistentJournal='/var/lib/proofofwork/amo-standby/runs/'+plan.run;
  const properties={...seed.properties,
    BindsTo:seed.watchdogUnit,After:seed.watchdogUnit,
    User:'root',Group:'root',RemainAfterExit:'no',RuntimeDirectory:socketDirectory.slice('/run/'.length),
    RuntimeDirectoryMode:'0750',
    ExecStartPre:native('prepare-prestart',...bind).join(' '),
    ExecStopPost:native('cleanup-poststop',...bind).join(' '),
    UnsetEnvironment:'NODE_OPTIONS NODE_PATH PGHOST PGPORT PGSERVICE PGPASSWORD',
  };
  const command=native('seed-and-recover',...bind);
  const argv=['/usr/bin/systemd-run','--quiet','--unit='+unit,
    ...Object.entries(properties).flatMap(([k,v])=>['--property',k+'='+v]),'--',...command];
  return {...seed,properties,command,argv,socketDirectory,persistentJournal,privatePort:plan.privatePort,
    paths:{cluster:root+'/cluster',wal:root+'/wal',tablespace:root+'/tablespaces/486390'},
    slotCreatedByManagedPrestart:true,sameSlotUntilManagedStop:true,
    authorityForMutation:false};
}

// The independent watchdog starts first. Type=notify prevents the dependent
// worker from starting until the root runner has verified custody and armed
// cleanup; systemd independently kills the worker if this lease disappears.
export function compileNodeWatchdogService(plan) {
  need(plan && /^[a-f0-9]{12}_[a-f0-9]{16}$/.test(plan.run) && plan.slot==='amo_'+plan.run &&
    hex(plan.planSha256,64) && hex(plan.bootId,32) &&
    n(plan.startSeconds,1,30) && n(plan.stopSeconds,1,30) &&
    n(plan.runtimeSeconds,1,14400) && n(plan.reactionReserveSeconds,1,120) &&
    n(plan.watchdogHeartbeatSeconds,1,5) && plan.watchdogHeartbeatSeconds<=plan.reactionReserveSeconds,
  'Invalid independently managed watchdog plan');
  const unit='proofofwork-amo-standby-'+plan.run.replace('_','-')+'-watchdog.service';
  const planPath=PLAN_ROOT+'/'+plan.run+'.json';
  const properties={
    Type:'notify',NotifyAccess:'main',User:'root',Group:'root',Slice:'system.slice',
    Restart:'no',KillMode:'control-group',NoNewPrivileges:'yes',UMask:'0077',
    WatchdogSec:plan.watchdogHeartbeatSeconds+'s',TimeoutStartSec:plan.startSeconds+'s',
    TimeoutStopSec:plan.stopSeconds+'s',
    RuntimeMaxSec:(plan.startSeconds+plan.runtimeSeconds+plan.stopSeconds+plan.reactionReserveSeconds+5)+'s',
    StandardInput:'null',
  };
  const command=native('watchdog-run',planPath,plan.planSha256);
  return {unit,properties,command,argv:['/usr/bin/systemd-run','--quiet','--unit='+unit,
    ...Object.entries(properties).flatMap(([key,value])=>['--property',key+'='+value]),'--',...command],
    authorityForMutation:false};
}
