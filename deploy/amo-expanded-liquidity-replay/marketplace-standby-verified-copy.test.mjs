import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { verifyStandbyCopy } from './marketplace-standby-verified-copy.mjs';

function fixture(t) {
  const root=mkdtempSync('/tmp/amo-copy-phase-test-');
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const plan={data:join(root,'data'),wal:join(root,'wal'),tablespace:join(root,'space'),
    tablespaceOid:'42',systemId:'7652445986754609384',ownerUid:process.getuid()};
  const events=[];
  const io={
    assertLease(){events.push('lease');},
    backup(){
      events.push('backup');
      for(const p of [plan.data,plan.wal,plan.tablespace,join(plan.data,'pg_tblspc')]) mkdirSync(p,{mode:0o700});
      symlinkSync(plan.wal,join(plan.data,'pg_wal'));
      symlinkSync(plan.tablespace,join(plan.data,'pg_tblspc/42'));
      writeFileSync(join(plan.data,'backup_manifest'),'fixture',{mode:0o600});
      return true;
    },
    verify(p){events.push('verify'); assert.deepEqual(p,{data:plan.data,wal:plan.wal});return true;},
    identifyCopy(){events.push('identify');return plan.systemId;},
  };
  return {plan,io,events};
}
test('sequenced backup, mapping and manifest verification, and copy identity',async t=>{
  const {plan,io,events}=fixture(t);
  const r=await verifyStandbyCopy(plan,io);
  assert(r.backupVerified && !r.recoveryStarted && !r.publicationEligible);
  assert.deepEqual(events,['lease','backup','lease','verify','identify','lease']);
  await assert.rejects(verifyStandbyCopy(plan,io),/not fresh/);
  assert.equal(events.filter(v=>v==='backup').length,1);
});
test('refuses a swapped tablespace destination before verification',async t=>{
  const {plan,io,events}=fixture(t);
  const backup=io.backup;
  io.backup=()=>{backup(); const link=join(plan.data,'pg_tblspc/42');rmSync(link);symlinkSync(plan.wal,link);return true;};
  await assert.rejects(verifyStandbyCopy(plan,io),/mapping differs/);
  assert(!events.includes('verify'));
});
test('rejects wrong system ID and manifest mutation',async t=>{
  {
    const {plan,io}=fixture(t);
    io.identifyCopy=()=> '1';
    await assert.rejects(verifyStandbyCopy(plan,io),/identifier differs/);
  }
  {
    const {plan,io}=fixture(t);
    io.identifyCopy=()=>{writeFileSync(join(plan.data,'backup_manifest'),'changed');return plan.systemId;};
    await assert.rejects(verifyStandbyCopy(plan,io),/manifest changed/);
  }
});
test('losing the lease during backup blocks verification and retry',async t=>{
  const {plan,io,events}=fixture(t);
  io.assertLease=()=>{if(events.includes('backup'))throw new Error('lease expired');};
  await assert.rejects(verifyStandbyCopy(plan,io),/lease expired/);
  await assert.rejects(verifyStandbyCopy(plan,io),/not fresh/);
  assert.deepEqual(events,['backup']);
});
test('verifier must explicitly confirm success before identity readback',async t=>{
  const {plan,io,events}=fixture(t);
  io.verify=()=>false;
  await assert.rejects(verifyStandbyCopy(plan,io),/verification did not report success/);
  assert(!events.includes('identify'));
});
