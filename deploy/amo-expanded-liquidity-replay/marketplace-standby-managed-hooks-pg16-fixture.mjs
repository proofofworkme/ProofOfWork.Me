// Disposable PostgreSQL only. No external socket, role, database or path inputs.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createStandbyStopJournal } from './marketplace-standby-stop.mjs';
import { standbySlotSql } from './marketplace-standby-slot-action.mjs';
import { prepareManagedStandby,seedManagedStandby,cleanupManagedStandby } from './marketplace-standby-managed-hooks.mjs';

assert(process.getuid()>0 && process.argv.length===2);
const root=mkdtempSync('/tmp/amo-managed-pg16-');
const d=name=>root+'/'+name;
const env={PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',HOME:root,PGPASSFILE:d('no-passfile'),PGCONNECT_TIMEOUT:'3'};
const pg=(cmd,args)=>execFileSync('/usr/lib/postgresql/16/bin/'+cmd,args,
  {cwd:root,env,encoding:'utf8',timeout:24000,maxBuffer:100000}).trim();
const c=['-h',d('primary-socket'),'-p','15466','-U','amo_hook_fixture'];
const replica=['-h',d('standby-socket'),'-p','15467','-U','amo_hook_fixture'];
const sql=(s,route=c)=>pg('psql',[...route,'-X','-w','-Atq','-v','ON_ERROR_STOP=1','-d','postgres','-c',s]);
const start=(data,socket,port)=>pg('pg_ctl',['-D',data,'-l',d(port+'.log'),'-w','-t','10',
  '-o',`-p ${port} -k ${socket} -c listen_addresses='' -c hot_standby=on`,'start']);
const stop=data=>pg('pg_ctl',['-D',data,'-m','fast','-w','-t','10','stop']);
const run='aaaaaaaaaaaa_0123456789abcdef';
const slot='amo_'+run, incumbent='amo_fixture_incumbent';
const slotState=name=>JSON.parse(sql(`SELECT COALESCE((SELECT json_build_object(
  'name',slot_name,'type',slot_type,'temporary',temporary,'active',active,'senderPid',active_pid)
  FROM pg_replication_slots WHERE slot_name='${name}')::text,'null')`));
let primaryStarted=false, replicaStarted=false;
try {
  assert.match(pg('postgres',['--version']),/PostgreSQL\) 16\./);
  for(const path of ['primary-socket','standby-socket','source-ts','journal']) mkdirSync(d(path),{mode:0o700});
  pg('initdb',['-D',d('primary'),'-U','amo_hook_fixture','--no-locale','-A','trust']);
  start(d('primary'),d('primary-socket'),15466); primaryStarted=true;
  assert.equal(sql('SHOW data_directory'),d('primary'));
  assert.equal(sql('SHOW listen_addresses'),'');
  sql(`CREATE TABLESPACE fixture_space LOCATION '${d('source-ts')}'`);
  sql('CREATE TABLE fixture(id int) TABLESPACE fixture_space');
  sql('INSERT INTO fixture VALUES (42)');
  sql(`SELECT pg_create_physical_replication_slot('${incumbent}')`);
  const original=slotState(incumbent);
  const plan={run,slot,systemId:sql('SELECT system_identifier::text FROM pg_control_system()'),
    timeline:Number(sql('SELECT timeline_id FROM pg_control_checkpoint()')),
    dataDirectory:d('primary'),incumbent,planSha256:'1'.repeat(64),bootId:'2'.repeat(32),
    incumbentInventorySha256:'3'.repeat(64)};
  const copy={data:d('copy'),wal:d('copy-wal'),tablespace:d('copy-ts'),ownerUid:process.getuid(),
    tablespaceOid:sql("SELECT oid::text FROM pg_tablespace WHERE spcname='fixture_space'"),
    systemId:plan.systemId};
  const binding={...plan,unit:'proofofwork-amo-standby-'+run.replace('_','-')+'-backup.service',
    invocation:'4'.repeat(32),watchdogInvocation:'5'.repeat(32)};
  const journal=createStandbyStopJournal(d('journal'));
  let lock=false,recoveryVerified=false,copyStarted=false;
  const observe=()=>{
    assert.equal(lock,true);
    assert.deepEqual(slotState(incumbent),original);
    const senders=Number(sql("SELECT count(*) FROM pg_stat_activity WHERE backend_type='walsender'"));
    return {...binding,lockHeld:true,exclusiveSlotLifecycle:true,cgroupObserved:true,
      primaryVerified:true,watchdogReady:true,resourceBoundsPass:true,destinationsAbsent:!copyStarted,
      copyDestinations:copy,slotState:slotState(slot),serviceWorkersGone:!replicaStarted,
      senderSessionsGone:senders===0,unknownSenders:senders>0};
  };
  const io={
    async withLock(fn){assert.equal(lock,false);lock=true;try{return await fn();}finally{lock=false;}},
    inspect:observe,
    inspectCleanup(_,receipt){return {...observe(),creationReceiptSha256:receipt.receiptSha256};},
    createExactInactive(b){assert.equal(b.slot,slot);sql(standbySlotSql(plan,'create'));return true;},
    backupExact(b){
      assert.equal(b.slot,slot);assert.equal(lock,false);copyStarted=true;
      pg('pg_basebackup',[...c,'--no-password','--pgdata='+copy.data,'--waldir='+copy.wal,
        '--tablespace-mapping='+d('source-ts')+'='+copy.tablespace,'--slot='+slot,
        '--wal-method=stream','--checkpoint=fast','--manifest-checksums=SHA256','--write-recovery-conf']);
      return true;
    },
    verifyCopy(){pg('pg_verifybackup',['--wal-directory='+copy.wal,copy.data]);return true;},
    identifyCopy(){return pg('pg_controldata',[copy.data]).match(/^Database system identifier:\s+(\d+)$/m)[1];},
    runRecoveryForeground(){
      start(copy.data,d('standby-socket'),15467);replicaStarted=true;
      assert.equal(sql('SELECT pg_is_in_recovery()',replica),'t');
      assert.equal(sql('SELECT id FROM fixture',replica),'42');
      assert.equal(sql('SHOW transaction_read_only',replica),'on');
      recoveryVerified=true;stop(copy.data);replicaStarted=false;
      return {status:'fixture-recovery-exited'};
    },
    dropExactInactive(b){assert.equal(b.slot,slot);sql(standbySlotSql(plan,'drop'));return true;},
  };
  await prepareManagedStandby(plan,io,journal);
  await seedManagedStandby(plan,copy,io,journal);
  const cleanup=await cleanupManagedStandby(plan,io,journal);
  assert.equal(cleanup.slotAbsent,true);
  assert.deepEqual(slotState(incumbent),original);
  console.log(JSON.stringify({prepared:true,backupVerified:true,recoveryVerified,
    ownedSlotAbsent:true,incumbentSlotUnchanged:true,production:false,systemdCustodyAttested:false}));
} finally {
  if(replicaStarted) stop(d('copy'));
  if(primaryStarted) stop(d('primary'));
  rmSync(root,{recursive:true,force:true});
}
