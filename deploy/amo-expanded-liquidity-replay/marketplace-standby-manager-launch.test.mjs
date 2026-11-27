import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dispatchManagedStandby,recordManagedWatchdogReadiness } from './marketplace-standby-manager-launch.mjs';

function fixture() {
  const run='aaaaaaaaaaaa_0123456789abcdef';
  const plan={run,slot:'amo_'+run,bootId:'b'.repeat(32),planSha256:'c'.repeat(64),
    startSeconds:10,stopSeconds:10,runtimeSeconds:600,reactionReserveSeconds:8,
    rateKiB:8192,watchdogHeartbeatSeconds:3,privatePort:15467,copyVerifySeconds:120,standbyCheckSeconds:360};
  const state={...plan,watchdogUnit:'proofofwork-amo-standby-'+run.replace('_','-')+'-watchdog.service',
    watchdogInvocation:'d'.repeat(32),watchdogAbsent:true,backupAbsent:true,primaryVerified:true,
    slotAbsent:true,destinationsAbsent:true,resourceBoundsPass:true,reconcileOnBootArmed:true,
    bootReconcilerSha256:'1'.repeat(64),ownInitialCgroupVerified:true,lockHeld:true};
  let time=1000,locked=false;
  const calls=[];
  const data={};
  const journal={
    read(id,event){assert.equal(id,run);return data[event]??null;},
    record(id,event,value){assert.equal(id,run);assert.equal(locked,true);assert.equal(data[event],undefined);
      data[event]={...value,event};calls.push(event);},
  };
  const io={
    async withLock(fn){assert.equal(locked,false);locked=true;try{return await fn();}finally{locked=false;}},
    inspect(){assert.equal(locked,true);return state;},
    inspectSelf(){assert.equal(locked,true);return state;},
    queueWatchdog(){assert.equal(locked,true);calls.push('queue-watchdog');state.watchdogAbsent=false;return true;},
    async awaitWatchdogReadiness(){
      assert.equal(locked,false);
      time+=20;
      await recordManagedWatchdogReadiness(plan,io,journal,()=>time);
      state.watchdogActive=true;
      time+=470;
    },
    queueBackup(spec){assert.equal(locked,true);calls.push('queue-worker');assert(spec.properties.BindsTo===state.watchdogUnit);return true;},
  };
  return {state,io,calls,run:()=>dispatchManagedStandby(plan,io,journal,()=>time),
    advance:n=>{time+=n;}};
}

test('queues one worker only after actual matching readiness and releases the lock while waiting',async()=>{
  const f=fixture();
  assert.equal((await f.run()).status,'standby-service-queued');
  assert.deepEqual(f.calls,['watchdog-launch-intent','queue-watchdog','watchdog-ready','worker-launch-intent','queue-worker']);
  await assert.rejects(f.run(),/not fresh/);
});

test('no source launch if boot reconciliation is not independently armed',async()=>{
  const f=fixture();f.state.reconcileOnBootArmed=false;
  await assert.rejects(f.run(),/not armed/);
  assert.deepEqual(f.calls,[]);
});

test('refuses changed or stale readiness without retry',async()=>{
  for(const change of [f=>{f.state.watchdogInvocation='2'.repeat(32);},f=>{f.advance(6000);}]){
    const f=fixture();
    const good=f.io.awaitWatchdogReadiness;
    f.io.awaitWatchdogReadiness=async(...a)=>{await good(...a);change(f);};
    await assert.rejects(f.run(),/watchdog|Watchdog/);
    assert.deepEqual(f.calls,['watchdog-launch-intent','queue-watchdog','watchdog-ready']);
  }
});

test('lost backup acknowledgement never queues another service',async()=>{
  const f=fixture();
  f.io.queueBackup=async()=>{f.calls.push('queue-worker');throw new Error('fixture acknowledgement loss');};
  await assert.rejects(f.run(),/acknowledgement/);
  await assert.rejects(f.run(),/not fresh/);
  assert.equal(f.calls.filter(c=>c==='queue-worker').length,1);
});
