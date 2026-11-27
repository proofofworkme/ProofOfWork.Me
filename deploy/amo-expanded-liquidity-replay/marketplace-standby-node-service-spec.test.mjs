import assert from 'node:assert/strict';
import {test} from 'node:test';
import {compileNodeSeedService as compile} from './marketplace-standby-node-service-spec.mjs';
const run='aaaaaaaaaaaa_0123456789abcdef',base='proofofwork-amo-standby-'+run.replace('_','-');
const now=100000;
const plan={run,slot:'amo_'+run,planSha256:'a'.repeat(64),bootId:'b'.repeat(32),
  startSeconds:5,stopSeconds:5,runtimeSeconds:60,reactionReserveSeconds:10,rateKiB:1024};
const lease={model:'amo-node-protected-watchdog-lease-v1',run,slot:plan.slot,
  planSha256:plan.planSha256,bootId:plan.bootId,unit:base+'-watchdog.service',
  invocation:'c'.repeat(32),cleanupArmed:true,reconcileOnBootArmed:true,atMs:now-500,deadlineMs:now+80000,
  readiness:{ack:'watchdog-ready',invocation:'c'.repeat(32),bootId:plan.bootId,planSha256:plan.planSha256,
    custodyVerified:true,atMs:now-600}};
test('fixed service reserves cleanup and runs only one exact unprivileged backup',()=>{
  const s=compile(plan,lease,now);
  assert.equal(s.authorityForMutation,false);
  assert.equal(s.unit,base+'-backup.service');
  assert.equal(s.properties.User,'postgres');
  assert.equal(s.properties.KillMode,'control-group');
  assert.match(s.properties.ExecStopPost,/^\+\/usr\/local\/libexec\/proofofwork-amo-standby\/cleanup-poststop /);
  assert(!s.command.includes('--create-slot')&&!s.command.includes('--write-recovery-conf'));
  assert(s.command.includes('--slot='+plan.slot));
});
for(const [label,key,value] of [
  ['other service','unit','other.service'],['old signal','atMs',now-5001],
  ['incomplete reboot cleanup','reconcileOnBootArmed',false],['only covers runtime','deadlineMs',now+60000],
  ['different boot','bootId','d'.repeat(32)],['cleanup absent','cleanupArmed',false],
]){
  test('refuses '+label,()=>assert.throws(()=>compile(plan,{...lease,[key]:value},now),/lease missing/));
}
test('rejects arbitrary target slots',()=>{
  assert.throws(()=>compile({...plan,slot:'audit31_offhost_recovery_v1'},lease,now),/Invalid Node seed plan/);
});

const {compileNodeCombinedService:combined}=await import('./marketplace-standby-node-service-spec.mjs');
const takeover={...plan,privatePort:15467,copyVerifySeconds:20,standbyCheckSeconds:30};
test('binds pre-start, seed and recovery, and cleanup to one service and plan',()=>{
  const s=combined(takeover,lease,now);
  assert.equal(s.authorityForMutation,false);
  assert.equal(s.slotCreatedByManagedPrestart,true);
  assert.equal(s.sameSlotUntilManagedStop,true);
  assert.equal(s.properties.RemainAfterExit,'no');
  const runner=['/opt/node-v24.18.0-linux-x64/bin/node',
    '/usr/local/libexec/proofofwork-amo-standby/marketplace-standby-runtime.mjs'];
  assert.equal(s.properties.User,'root');
  assert.equal(s.properties.ExecStartPre,[...runner,'prepare-prestart',s.planFile,plan.planSha256].join(' '));
  assert.equal(s.properties.ExecStopPost,[...runner,'cleanup-poststop',s.planFile,plan.planSha256].join(' '));
  assert.deepEqual(s.command,[...runner,'seed-and-recover',s.planFile,plan.planSha256]);
  assert.equal(s.paths.tablespace,s.root+'/tablespaces/486390');
  assert.equal(s.persistentJournal,'/var/lib/proofofwork/amo-standby/runs/'+plan.run);
  assert(!s.persistentJournal.startsWith(s.socketDirectory+'/'));
  assert.equal(s.properties.StateDirectory,undefined);
  assert(!s.argv.includes('--create-slot'));
});
test('does not reuse production port or consume the entire service lifetime',()=>{
  assert.throws(()=>combined({...takeover,privatePort:5432},lease,now),/private socket/);
  assert.throws(()=>combined({...takeover,copyVerifySeconds:30},lease,now),/combined lifetime/);
});

test('exec alone cannot substitute for a readiness acknowledgement from this watchdog invocation',()=>{
  for (const readiness of [undefined,{...lease.readiness,invocation:'d'.repeat(32)},
    {...lease.readiness,atMs:now-5501},{...lease.readiness,custodyVerified:false}]) {
    assert.throws(()=>combined(takeover,{...lease,readiness},now),/lease missing/);
  }
});

test('independent root watchdog requires readiness and automatic watchdog expiry',async()=>{
  const {compileNodeWatchdogService}=await import('./marketplace-standby-node-service-spec.mjs');
  const run='aaaaaaaaaaaa_0123456789abcdef';
  const plan={run,slot:'amo_'+run,planSha256:'a'.repeat(64),bootId:'b'.repeat(32),
    startSeconds:15,stopSeconds:10,runtimeSeconds:300,reactionReserveSeconds:10,watchdogHeartbeatSeconds:3};
  const spec=compileNodeWatchdogService(plan);
  assert.equal(spec.unit,'proofofwork-amo-standby-aaaaaaaaaaaa-0123456789abcdef-watchdog.service');
  assert.equal(spec.properties.Type,'notify');
  assert.equal(spec.properties.NotifyAccess,'main');
  assert.equal(spec.properties.WatchdogSec,'3s');
  assert.equal(spec.properties.RuntimeMaxSec,'340s');
  assert.equal(spec.properties.Restart,'no');
  assert.equal(spec.authorityForMutation,false);
  assert.throws(()=>compileNodeWatchdogService({...plan,watchdogHeartbeatSeconds:10}),/Invalid/);
});
