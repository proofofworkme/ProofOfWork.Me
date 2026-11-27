// Hold a Linux flock on the exact reviewed inode across an async hook phase.
// The subprocess locks the inherited open file description, which the parent
// retains until close. No lock file is created, replaced, or deleted here.
import { spawnSync } from 'node:child_process';
import { closeSync, constants, fstatSync, lstatSync, openSync, realpathSync } from 'node:fs';
import { dirname } from 'node:path';

const need=(v,m)=>{if(!v)throw new Error(m);};
// It must survive reboot with the same inode to reconcile a previous run.
const lockPath='/var/lib/proofofwork/amo-standby/plan.lock';

export async function withVerifiedFlock({path,device,inode,ownerUid},invoke) {
  need(typeof path==='string' && path.startsWith('/') && realpathSync(path)===path &&
    Number.isSafeInteger(device) && device>0 && Number.isSafeInteger(inode) && inode>0 &&
    Number.isSafeInteger(ownerUid) && ownerUid===process.getuid(), 'Invalid reviewed lock');
  // Permit only /tmp itself to be root-sticky for disposable non-root tests.
  const systemOwner=ownerUid===0 ? 0 : lstatSync("/").uid;
  for(let p=dirname(path);;p=dirname(p)) {
    const s=lstatSync(p);
    need(s.isDirectory() && [systemOwner,ownerUid].includes(s.uid) &&
      (!(s.mode&0o022) || (ownerUid!==0 && p==='/tmp' && s.uid===systemOwner && (s.mode&0o1000))),
    'Unprotected lock ancestor');
    if(p==='/') break;
  }
  const fd=openSync(path,constants.O_RDONLY|constants.O_NONBLOCK|constants.O_NOFOLLOW);
  try {
    const valid=s=>s.isFile() && s.uid===ownerUid && !(s.mode&0o022) && s.nlink===1 &&
      s.dev===device && s.ino===inode;
    need(valid(fstatSync(fd)) && valid(lstatSync(path)),'Lock inode differs');
    const lock=spawnSync('/usr/bin/flock',['--exclusive','--nonblock','--conflict-exit-code','75','3'],{
      stdio:['ignore','ignore','pipe',fd],cwd:'/',env:{PATH:'/usr/bin:/bin',LC_ALL:'C'},timeout:1500,
    });
    need(lock.status===0,lock.status===75?'Managed standby lock is held':'Unable to acquire managed standby lock');
    need(valid(lstatSync(path)),'Lock inode changed after acquire');
    return await invoke();
  } finally {closeSync(fd);}
}

export function withCombinedNodeLock(plan,invoke) {
  need(process.getuid()===0 && plan?.model==='amo-node-combined-managed-plan-v1',
    'Root protected standby plan required');
  return withVerifiedFlock({path:lockPath,device:plan.lockDevice,inode:plan.lockInode,ownerUid:0},invoke);
}
