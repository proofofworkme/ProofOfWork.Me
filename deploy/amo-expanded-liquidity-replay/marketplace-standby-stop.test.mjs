import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { test } from 'node:test';
import { createStandbyStopJournal, standbyStopStep } from './marketplace-standby-stop.mjs';

const run = 'aaaaaaaaaaaa_1111111111111111';
const units = Object.fromEntries(['backup', 'receiver'].map((role, i) => [role, {
  name: 'proofofwork-amo-standby-' + run.replace('_', '-') + '-' + role + '.service',
  invocation: String(i + 1).repeat(32),
}]));
const plan = { run, units, slot: 'amo_' + run, systemId: '1234', timeline: 3,
  creationReceiptSha256: 'b'.repeat(64), authoritySha256: 'c'.repeat(64),
  startedMs: 10, deadlineMs: 20, minSafeWalBytes: 10, maxRetainedWalBytes: 1000,
  minPrimaryFreeBytes: 10, minStageFreeBytes: 10 };
function fixture(t) {
  const dir = mkdtempSync('/tmp/amo-watchdog-test-');
  t.after(() => rmSync(dir, { recursive: true }));
  const calls = [];
  const state = { lockHeld: true, exclusiveSlotLifecycle: true, systemId: plan.systemId,
    timeline: plan.timeline, creationReceiptSha256: plan.creationReceiptSha256,
    units: { backup: { ...units.backup, active: false, pid: 0 },
      receiver: { ...units.receiver, active: true, pid: 321 } },
    slot: { name: plan.slot, type: 'physical', temporary: false, active: true,
      activeSenderOwnerVerified: true, consumerInvocation: units.receiver.invocation, walStatus: 'reserved' },
    nowMs: 20, safeWalBytes: 100, retainedWalBytes: 300, primaryFreeBytes: 400, stageFreeBytes: 500 };
  const journal = createStandbyStopJournal(dir);
  const adapter = {
    inspect() { return structuredClone(state); },
    stopExact(item) {
      assert.equal(journal.read(run, 'stop-intent').processes[0].pid, item.pid);
      calls.push(['stop', item]); state.units.receiver.active = false; state.units.receiver.pid = 0;
      state.slot.active = false;
      return true;
    },
    dropExactInactive(item) {
      assert.equal(journal.read(run, 'drop-intent').slot, item.slot);
      calls.push(['drop', item]); state.slot = null;
      return true;
    },
  };
  return { dir, calls, state, journal, adapter };
}
test('deadline stops exact invocation, drops only inactive slot and rereads terminal absence', async t => {
  const f = fixture(t);
  assert.deepEqual(await standbyStopStep(plan, f.adapter, f.journal), { status: 'completed', reason: 'deadline' });
  assert.deepEqual(f.calls.map(x => x[0]), ['stop', 'drop']);
  const fresh = createStandbyStopJournal(f.dir);
  assert.equal((await standbyStopStep(plan, f.adapter, fresh)).status, 'completed');
  assert.equal(f.calls.length, 2);
});
test('unknown active slot ownership never invokes stop or drop', async t => {
  const f = fixture(t);
  f.state.slot.activeSenderOwnerVerified = false;
  await assert.rejects(standbyStopStep(plan, f.adapter, f.journal), /Unknown active slot consumer/);
  assert.deepEqual(f.calls, []);
});
test('a crash during drop survives restart and cannot repeat either action', async t => {
  const f = fixture(t);
  f.adapter.dropExactInactive = () => { throw new Error('interrupted'); };
  await assert.rejects(standbyStopStep(plan, f.adapter, f.journal), /interrupted/);
  assert.deepEqual(await standbyStopStep(plan, f.adapter, createStandbyStopJournal(f.dir)),
    { status: 'reconcile-only', event: 'drop-intent' });
  assert.equal(f.calls.length, 1);
});
test('healthy state stays running, but absent WAL telemetry stops an owned run', async t => {
  const f = fixture(t);
  f.state.nowMs = 19;
  assert.deepEqual(await standbyStopStep(plan, f.adapter, f.journal), { status: 'keep' });
  delete f.state.safeWalBytes;
  assert.deepEqual(await standbyStopStep(plan, f.adapter, f.journal),
    { status: 'completed', reason: 'invalid-telemetry' });
});
test('an unexpectedly still active slot never reaches drop', async t => {
  const f = fixture(t);
  f.adapter.stopExact = () => { f.state.slot.active = true; return true; };
  await assert.rejects(standbyStopStep(plan, f.adapter, f.journal), /not independently confirmed inactive/);
  assert.equal(f.journal.read(run, 'drop-intent'), null);
});
