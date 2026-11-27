// Root-managed entry for one narrowly named launch, its hooks and boot
// reconciliation. Never invoke from an unverified checkout on production.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { lstatSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import { hostname } from 'node:os';
import { pathToFileURL } from 'node:url';
import { setTimeout as pause } from 'node:timers/promises';
import { currentBootId, readProtectedCombinedPlan } from './marketplace-standby-managed-plan.mjs';
import { observeCombinedUnit } from './marketplace-standby-managed-host.mjs';
import { withCombinedNodeLock } from './marketplace-standby-managed-lock.mjs';
import { observeReviewedPrimary } from './marketplace-standby-primary-observation.mjs';
import { reviewStandbyBudget } from './marketplace-standby-budget.mjs';
import { createStandbyStopJournal } from './marketplace-standby-stop.mjs';
import { dispatchManagedStandby, recordManagedWatchdogReadiness } from './marketplace-standby-manager-launch.mjs';
import { runProtectedWatchdogStep } from './marketplace-standby-watchdog-host-step.mjs';
import { runExactSlotSql, runNativeManagedHook } from './marketplace-standby-native-hooks.mjs';
import { reconcileManagedStandbyBoot } from './marketplace-standby-managed-reboot.mjs';

const need=(v,m)=>{if(!v)throw new Error(m);};
const clean={PATH:'/usr/bin:/bin',LC_ALL:'C'};
const mono=()=>Number(process.hrtime.bigint()/1_000_000n);
const runRoot='/var/lib/proofofwork/amo-standby/runs';
const bootUnit='proofofwork-amo-standby-reconcile.service';
const installed='/usr/local/libexec/proofofwork-amo-standby/marketplace-standby-runtime.mjs';
const servicePath='/etc/systemd/system/'+bootUnit;
const node='/opt/node-v24.18.0-linux-x64/bin/node';
const exec=(binary,args,time=2500,env=clean)=>execFileSync(binary,args,{
  cwd:'/',env,timeout:time,maxBuffer:8192,encoding:'utf8',
}).trim();
const sha=buffer=>createHash('sha256').update(buffer).digest('hex');
const has=path=>{try{lstatSync(path);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}};
const hex32=s=>typeof s==='string' && /^[0-9a-f]{32}$/.test(s);

function service(name) {
  const fields=['Id','LoadState','ActiveState','InvocationID','MainPID','FragmentPath','UnitFileState'];
  let raw;
  try {raw=exec('/usr/bin/systemctl',['show','--property='+fields.join(','),'--',name]);}
  catch(e){
    if(e.status!==1 || typeof e.stdout!=='string' || !e.stdout.split('\n').includes('LoadState=not-found')) throw e;
    raw=e.stdout.trim();
  }
  const result=Object.create(null);
  for(const line of raw.split('\n')){
    const i=line.indexOf('=');
    const key=line.slice(0,i);
    need(i>0 && fields.includes(key) && !Object.hasOwn(result,key),'Ambiguous systemd state');
    result[key]=line.slice(i+1);
  }
  need(fields.every(key=>Object.hasOwn(result,key)) && result.Id===name,'Unexpected systemd state');
  return result;
}

function assertNativePlan(plan) {
  const numeric=['postgresUid','postgresGid','qualificationGid','lockDevice','lockInode',
    'primarySocketDevice','primarySocketInode','walDevice','stageDevice','minWalFreeBytes','minStageFreeBytes',
    'minAdmissionStageFreeBytes','minWalFreeInodes','minStageFreeInodes','minSafeWalBytes','maxRetainedWalBytes','maxSampleAgeMs'];
  need(numeric.every(key=>Number.isSafeInteger(plan[key])&&plan[key]>0) &&
    plan.qualificationGroup==='proofofwork-amo-qualification' &&
    /^[a-z][a-z0-9_]{0,30}$/.test(plan.candidateOsUser??'') &&
    !['root','postgres','powadmin'].includes(plan.candidateOsUser) &&
    plan.qualificationGid!==plan.postgresGid &&
    plan.minAdmissionStageFreeBytes>plan.minStageFreeBytes &&
    /^[a-f0-9]{64}$/.test(plan.bootReconcilerSha256??'') &&
    plan.maxSampleAgeMs<=5000 &&
    BigInt(plan.minSafeWalBytes)+BigInt(plan.maxRetainedWalBytes)<16n*1024n**3n,
  'Invalid protected reserve, identity, or boot settings');
  need(plan.budget &&
    Number.isSafeInteger(plan.budget.watchdogReactionSeconds) &&
    plan.budget.watchdogReactionSeconds>=plan.watchdogHeartbeatSeconds+plan.stopSeconds &&
    plan.budget.walMinFreeBytes===plan.minWalFreeBytes &&
    plan.budget.stageMinFreeBytes===plan.minStageFreeBytes &&
    plan.budget.walMinFreeInodes===plan.minWalFreeInodes &&
    plan.budget.stageMinFreeInodes===plan.minStageFreeInodes &&
    plan.budget.minSafeWalBytes===plan.minSafeWalBytes &&
    plan.budget.maxRetainedWalBytes===plan.maxRetainedWalBytes,
  'Reviewed storage and WAL budgets cannot be substituted');
  const id=(args)=>exec('/usr/bin/id',args).split(/\s+/).map(Number);
  const group=exec('/usr/bin/getent',['group',plan.qualificationGroup]).split(':');
  const candidate=id(['-u',plan.candidateOsUser]),candidateGroups=id(['-G',plan.candidateOsUser]);
  need(id(['-u','postgres'])[0]===plan.postgresUid && id(['-g','postgres'])[0]===plan.postgresGid &&
    group.length===4 && Number(group[2])===plan.qualificationGid && candidate.length===1 &&
    candidate[0]>0 && candidate[0]!==plan.postgresUid &&
    candidateGroups.includes(plan.qualificationGid) && !candidateGroups.includes(plan.postgresGid) &&
    !candidateGroups.includes(0) && id(['-G','powadmin']).includes(plan.qualificationGid),
  'The reviewed candidate and probe accounts are not separated');
}

function verifyBootUnit(plan,{running=false}={}) {
  const status=service(bootUnit), st=lstatSync(servicePath);
  need(st.isFile() && st.uid===0 && !(st.mode&0o022) && st.nlink===1 && st.size<8192 &&
    realpathSync(servicePath)===servicePath && status.LoadState==='loaded' &&
    status.UnitFileState==='enabled' && status.FragmentPath===servicePath &&
    (running ? status.ActiveState==='activating' : status.ActiveState==='active'),
  'Protected systemd boot reconciliation is not installed and enabled');
  const content=readFileSync(servicePath,'utf8'),hash=sha(content);
  need(hash===plan.bootReconcilerSha256 && content.split('\n').includes('ExecStart='+node+' '+installed+' boot-reconcile'),
    'Boot reconciliation script/loader differs');
  if(running) need(status.InvocationID===process.env.INVOCATION_ID &&
    status.MainPID===String(process.pid) &&
    readFileSync('/proc/self/cgroup','utf8').split('\n').includes('0::/system.slice/'+bootUnit),
  'Boot recovery is not running as the protected service');
  return hash;
}

function queue(spec) {
  const [binary,...args]=spec.argv;
  need(binary==='/usr/bin/systemd-run' && spec.authorityForMutation===false,
    'Uncompiled managed service launch refused');
  exec(binary,['--no-block',...args]);
  return true;
}

function evidence(plan){
  const primary=observeReviewedPrimary(plan);
  const watchdog=service(plan.watchdogUnit), backup=service(plan.unit);
  const budget=reviewStandbyBudget({...primary,walDevice:plan.walDevice,
    stageDevice:plan.stageDevice,slotWalCapBytes:16*1024**3},plan.budget);
  return {run:plan.run,slot:plan.slot,planSha256:plan.planSha256,bootId:plan.bootId,lockHeld:true,
    watchdogUnit:plan.watchdogUnit,watchdogAbsent:watchdog.LoadState==='not-found',
    watchdogActive:watchdog.ActiveState==='active',watchdogInvocation:watchdog.InvocationID,
    backupAbsent:backup.LoadState==='not-found',primaryVerified:true,
    slotAbsent:primary.slotState===null && primary.senders.length===0,
    destinationsAbsent:!has(plan.runRoot),
    resourceBoundsPass:budget.readyForPlanReview===true && primary.walFreeBytes>plan.minWalFreeBytes &&
      primary.stageFreeBytes>plan.minAdmissionStageFreeBytes &&
      primary.walFreeInodes>plan.minWalFreeInodes && primary.stageFreeInodes>plan.minStageFreeInodes,
    bootReconcilerSha256:verifyBootUnit(plan),reconcileOnBootArmed:true};
}

async function launch(plan,journal) {
  return dispatchManagedStandby(plan,{
    withLock:fn=>withCombinedNodeLock(plan,fn),inspect:()=>evidence(plan),
    queueWatchdog:queue,queueBackup:queue,
    async awaitWatchdogReadiness(spec,timeout){
      const deadline=mono()+timeout;
      while(mono()<deadline) {
        const state=service(spec.unit);
        if(state.ActiveState==='active') return true;
        if(state.ActiveState==='failed') break;
        await pause(125);
      }
      throw new Error('Watchdog did not acknowledge managed readiness');
    },
  },journal,mono);
}

function notify(...message) {
  const target=process.env.NOTIFY_SOCKET;
  need(typeof target==='string' && /^(?:\/run\/systemd\/notify|@\/org\/freedesktop\/systemd1\/notify(?:\/[a-zA-Z0-9_-]+)?)$/.test(target),
    'systemd notification socket is unavailable');
  exec('/usr/bin/systemd-notify',['--pid=parent',...message],1000,{...clean,NOTIFY_SOCKET:target});
}

async function watch(plan,journal) {
  const invocation=process.env.INVOCATION_ID;
  need(hex32(invocation),'Watchdog requires the systemd invocation environment');
  const ready=await recordManagedWatchdogReadiness(plan,{
    withLock:fn=>withCombinedNodeLock(plan,fn),
    inspectSelf(){
      const observer=observeCombinedUnit(plan.run,'watchdog',invocation);
      return {run:plan.run,slot:plan.slot,planSha256:plan.planSha256,bootId:plan.bootId,
        watchdogUnit:plan.watchdogUnit,watchdogInvocation:invocation,lockHeld:true,
        ownInitialCgroupVerified:observer.observedMemberPids.includes(process.pid) &&
          readFileSync('/proc/self/cgroup','utf8').split('\n').includes('0::'+observer.cgroup),
        bootReconcilerSha256:verifyBootUnit(plan),reconcileOnBootArmed:true};
    },
  },journal,mono);
  notify('--ready');
  const firstWorkerDeadline=ready.atMs+(plan.startSeconds+5)*1000;
  do {
    const completed=journal.read(plan.run,'completed');
    if(completed!==null) return {status:'watchdog-observed-cleanup'};
    const owned=journal.read(plan.run,'slot-created');
    if(owned!==null) {
      const lease={watchdogUnit:plan.watchdogUnit,watchdogInvocation:invocation,
        backupUnit:plan.unit,backupInvocation:owned.invocation,bootId:plan.bootId,
        planSha256:plan.planSha256,clock:'monotonic',startedMs:ready.atMs,deadlineMs:ready.deadlineMs};
      try {
        const state=await runProtectedWatchdogStep(plan,lease);
        if(state.status!=='keep') return state;
      }catch(e){
        // A lock conflict during pre-start or stop is not a fresh WAL sample.
        // Do not heartbeat on conflict: systemd's independent timeout stops the worker.
        if(e.message!=='Managed standby lock is held') throw e;
        await pause(125);
        continue;
      }
    } else if(mono()>=firstWorkerDeadline) throw new Error('No acknowledged slot creation inside startup window');
    notify('WATCHDOG=1');
    await pause(Math.min(250,plan.watchdogHeartbeatSeconds*250));
  }while(mono()<=ready.deadlineMs);
  throw new Error('Watchdog deadline reached');
}

function newBootPrimaryRoute(plan){
  const directory='/run/postgresql';
  const st=lstatSync(directory);
  need(realpathSync(directory)===directory && st.isDirectory() && st.uid===plan.postgresUid &&
    !(st.mode&0o002) && st.gid===plan.postgresGid,'Unprotected new-boot PostgreSQL socket directory');
  const endpoint=directory+'/.s.PGSQL.5432', socket=lstatSync(endpoint);
  need(realpathSync(endpoint)===endpoint && socket.isSocket() && socket.uid===plan.postgresUid,
    'New-boot PostgreSQL socket is not native');
  // A Unix socket cannot retain its inode through reboot. In the verified
  // boot unit only, repin the current path; SQL must still match the original
  // cluster, data directory and timeline before either observation or drop.
  return {...plan,primarySocketInode:socket.ino,primarySocketDevice:socket.dev};
}

async function bootReconcile() {
  const st=lstatSync(runRoot);
  need(st.isDirectory() && st.uid===0 && !(st.mode&0o022) && realpathSync(runRoot)===runRoot,
    'Unsafe root-managed standby journal inventory');
  const names=readdirSync(runRoot);
  need(names.length<=64 && names.every(name=>/^[a-f0-9]{12}_[a-f0-9]{16}$/.test(name)),
    'Unexpected standby journal inventory');
  const results=[];
  for(const run of names) {
    const journal=createStandbyStopJournal(runRoot+'/'+run);
    const intent=journal.read(run,'watchdog-launch-intent');
    if(intent===null || intent.bootId===currentBootId()) continue;
    const plan=readProtectedCombinedPlan('/etc/proofofwork/amo-standby/'+run+'.json',intent.planSha256,{reconcileAcrossBoot:true});
    assertNativePlan(plan);
    let route;
    const result=await reconcileManagedStandbyBoot(plan,{
      withLock:fn=>withCombinedNodeLock(plan,fn),
      inspectNewBoot(){
        const bootHash=verifyBootUnit(plan,{running:true});
        route??=newBootPrimaryRoute(plan);
        const primary=observeReviewedPrimary(route);
        return {run,oldBootId:plan.bootId,currentBootId:currentBootId(),planSha256:plan.planSha256,
          systemId:plan.systemId,timeline:plan.timeline,incumbentInventorySha256:plan.incumbentInventorySha256,
          lockHeld:true,exclusiveSlotLifecycle:true,reconcilerCustodyVerified:bootHash===intent.bootReconcilerSha256,
          noCurrentUnits:[plan.unit,plan.watchdogUnit].every(name=>service(name).LoadState==='not-found'),
          senderSessionsGone:primary.senders.length===0,unknownSenders:primary.senders.length!==0,
          slotState:primary.slotState};
      },
      dropExactInactiveAfterBoot(_,boot){
        need(currentBootId()===boot,'Unexpected boot change at exact slot cleanup');
        return runExactSlotSql(route,'drop');
      },
    },journal);
    need(result.slotAbsent!==false,'An uncertain old-boot slot requires reconciliation; do not retry SQL');
    results.push({run,...result});
  }
  return {status:'boot-reconciled',results,publicationEligible:false};
}

async function main(args) {
  need(process.getuid()===0 && hostname()==='pow-bitcoin-01' && process.argv[1]===installed,
    'Require root-owned installed runner on the Node host');
  const [mode,file,digest]=args;
  if(mode==='boot-reconcile' && args.length===1) return bootReconcile();
  need(args.length===3 &&
    ['launch','watchdog-run','prepare-prestart','seed-and-recover','cleanup-poststop'].includes(mode),
  'Expected a fixed managed runner action and exact plan');
  const plan=readProtectedCombinedPlan(file,digest);
  assertNativePlan(plan);
  if(mode==='launch'||mode==='watchdog-run') {
    const journal=createStandbyStopJournal(plan.journalDirectory);
    return mode==='launch'?launch(plan,journal):watch(plan,journal);
  }
  return runNativeManagedHook(mode,plan);
}

if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  try{process.umask(0o077);console.log(JSON.stringify(await main(process.argv.slice(2))));}
  catch(e){console.error('Managed standby refused:',e.message);process.exitCode=2;}
}
