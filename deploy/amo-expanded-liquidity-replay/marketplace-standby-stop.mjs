// Local watchdog transition. A separately reviewed operator provides locked,
// independently observed state and the narrowly scoped stop/drop adapters.
import { createHash } from 'node:crypto';
import { closeSync, constants, fstatSync, fsyncSync, openSync, readFileSync, lstatSync,
  realpathSync, writeFileSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';

const hex = (value, n) => typeof value === 'string' && value.length === n && /^[0-9a-f]+$/.test(value);
const uint = value => Number.isSafeInteger(value) && value >= 0;
const need = (ok, msg) => { if (!ok) throw new Error(msg); };
const fields = ['backup', 'receiver'];
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

export function createStandbyStopJournal(directory) {
  need(isAbsolute(directory) && realpathSync(directory) === directory, 'Untrusted journal directory');
  const systemOwner = lstatSync('/').uid;
  for (let parent = directory; ; parent = join(parent, '..')) {
    const node = lstatSync(parent);
    need(node.isDirectory() && !node.isSymbolicLink() &&
      (node.uid === systemOwner || node.uid === process.getuid()) &&
      (!(node.mode & 0o022) || (parent === '/tmp' && node.uid === systemOwner && (node.mode & 0o1000))),
    'Untrusted journal ancestor');
    if (parent === '/') break;
  }
  const dir = lstatSync(directory);
  need(dir.uid === process.getuid() && (dir.mode & 0o777) === 0o700, 'Untrusted journal directory');
  const path = (run, event) => {
    need(/^[a-f0-9]{12}_[a-f0-9]{16}$/.test(run) &&
      ['watchdog-launch-intent', 'watchdog-ready', 'worker-launch-intent',
        'create-intent', 'slot-created', 'seed-intent', 'copy-verified',
        'stop-intent', 'drop-intent', 'completed'].includes(event), 'Invalid journal name');
    return join(directory, run + '.' + event + '.json');
  };
  return {
    read(run, event) {
      let fd;
      try {
        fd = openSync(path(run, event), constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
        const node = fstatSync(fd);
        need(node.isFile() && node.uid === dir.uid && node.nlink === 1 &&
          (node.mode & 0o777) === 0o600 && node.size <= 4096, 'Unsafe journal record');
        return JSON.parse(readFileSync(fd, 'utf8'));
      } catch (error) {
        if (fd === undefined && error.code === 'ENOENT') return null;
        throw error;
      } finally {
        if (fd !== undefined) closeSync(fd);
      }
    },
    record(run, event, value) {
      const record = JSON.stringify({ ...value, run, event }) + '\n';
      need(Buffer.byteLength(record) <= 4096, 'Oversized journal record');
      const fd = openSync(path(run, event), constants.O_WRONLY | constants.O_CREAT |
        constants.O_EXCL | constants.O_NOFOLLOW, 0o600);
      try { writeFileSync(fd, record); fsyncSync(fd); } finally { closeSync(fd); }
      const dirFd = openSync(directory, constants.O_DIRECTORY | constants.O_RDONLY | constants.O_NOFOLLOW);
      try { fsyncSync(dirFd); } finally { closeSync(dirFd); }
    },
  };
}

function checkPlan(plan) {
  need(plan && /^[a-f0-9]{12}_[a-f0-9]{16}$/.test(plan.run) &&
    plan.slot === 'amo_' + plan.run && hex(plan.authoritySha256, 64) &&
    hex(plan.creationReceiptSha256, 64) && /^\d{1,20}$/.test(plan.systemId) &&
    uint(plan.timeline) && plan.timeline > 0 && uint(plan.startedMs) &&
    uint(plan.deadlineMs) && plan.deadlineMs > plan.startedMs &&
    plan.deadlineMs - plan.startedMs <= 86_400_000 &&
    ['minSafeWalBytes', 'maxRetainedWalBytes', 'minPrimaryFreeBytes',
      'minStageFreeBytes'].every(key => uint(plan[key]) && plan[key] > 0) &&
    plan.maxRetainedWalBytes < 16 * 1024 ** 3 &&
    fields.every(role => plan.units?.[role]?.name === 'proofofwork-amo-standby-' +
      plan.run.replace('_', '-') + '-' + role + '.service' &&
      hex(plan.units[role].invocation, 32)), 'Invalid standby stop plan');
}

function sameAuthority(state, p) {
  need(state && state.lockHeld === true && state.exclusiveSlotLifecycle === true &&
    state.systemId === p.systemId && state.timeline === p.timeline &&
    state.creationReceiptSha256 === p.creationReceiptSha256, 'Standby stop authority uncertain');
}
function sameSlot(state, p) {
  need(state.slot?.name === p.slot && state.slot.type === 'physical' &&
    state.slot.temporary === false && typeof state.slot.active === 'boolean',
    'Staged slot identity uncertain');
}
function ownedProcesses(state, p) {
  return fields.flatMap(role => {
    const item = state.units?.[role];
    const expected = p.units[role];
    need(item?.name === expected.name && item.invocation === expected.invocation &&
      typeof item.active === 'boolean' && uint(item.pid) && (item.active ? item.pid > 1 : item.pid === 0),
    'Process ownership uncertain');
    return item.active ? [{ ...expected, pid: item.pid }] : [];
  });
}
function stopReason(s, p) {
  const values = ['nowMs', 'safeWalBytes', 'retainedWalBytes', 'primaryFreeBytes', 'stageFreeBytes'];
  if (values.some(key => !uint(s[key])) || s.nowMs < p.startedMs) return 'invalid-telemetry';
  if (s.nowMs >= p.deadlineMs) return 'deadline';
  if (!['reserved', 'extended'].includes(s.slot.walStatus) ||
      s.safeWalBytes <= p.minSafeWalBytes || s.retainedWalBytes >= p.maxRetainedWalBytes) return 'wal-pressure';
  if (s.primaryFreeBytes <= p.minPrimaryFreeBytes || s.stageFreeBytes <= p.minStageFreeBytes) return 'disk-pressure';
  if (s.stopRequested === true) return 'operator-stop';
  return null;
}

function priorDecision(plan, journal, planSha256) {
  for (const event of ['completed', 'drop-intent', 'stop-intent']) {
    const prior = journal.read(plan.run, event);
    if (prior !== null) {
      need(prior.run === plan.run && prior.event === event && prior.planSha256 === planSha256,
        'Standby journal differs from reviewed plan');
      return { status: event === 'completed' ? 'completed' : 'reconcile-only', event };
    }
  }
  return null;
}

export function planStandbyStop(plan, start, journal) {
  checkPlan(plan);
  const planSha256 = digest(plan);
  const prior = priorDecision(plan, journal, planSha256);
  if (prior) return prior;
  sameAuthority(start, plan);
  sameSlot(start, plan);
  const processes = ownedProcesses(start, plan);
  if (start.slot.active) {
    need(start.slot.activeSenderOwnerVerified === true &&
      processes.some(item => item.invocation === start.slot.consumerInvocation), 'Unknown active slot consumer');
  }
  const reason = stopReason(start, plan);
  return reason ? { status: 'would-stop-exact', reason, processes, planSha256 } : { status: 'keep' };
}

export async function standbyStopStep(plan, adapter, journal) {
  checkPlan(plan);
  const previous = priorDecision(plan, journal, digest(plan));
  if (previous) return previous;
  const start = await adapter.inspect();
  const value = planStandbyStop(plan, start, journal);
  if (value.status !== 'would-stop-exact') return value;
  const { planSha256, reason, processes } = value;
  journal.record(plan.run, 'stop-intent', { planSha256, reason, processes });
  for (const process of processes) {
    // Adapter must atomically recheck invocation/PID and wait for terminal status.
    need(await adapter.stopExact(process) === true, 'Exact stop unverified');
  }
  const stopped = await adapter.inspect();
  sameAuthority(stopped, plan);
  sameSlot(stopped, plan);
  need(ownedProcesses(stopped, plan).length === 0 && stopped.slot.active === false,
    'Staged slot is not independently confirmed inactive');
  journal.record(plan.run, 'drop-intent', { planSha256, slot: plan.slot });
  // Adapter must preserve the same exclusive lock across identity check and drop.
  need(await adapter.dropExactInactive({ slot: plan.slot, systemId: plan.systemId,
    creationReceiptSha256: plan.creationReceiptSha256 }) === true, 'Exact slot drop unverified');
  const end = await adapter.inspect();
  sameAuthority(end, plan);
  need(end.slot === null && ownedProcesses(end, plan).length === 0, 'Slot absence unverified');
  journal.record(plan.run, 'completed', { planSha256, reason, slot: plan.slot });
  return { status: 'completed', reason };
}
