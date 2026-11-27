// Read and bind the production hook plan. This establishes file custody and
// identity only, not live admission, exclusive lock custody or SQL permission.
import { createHash } from 'node:crypto';
import { closeSync, constants, fstatSync, lstatSync, openSync, readFileSync, readSync, realpathSync } from 'node:fs';
import { dirname } from 'node:path';
import { combinedUnitName } from './marketplace-standby-managed-host.mjs';

const hex=(s,n)=>typeof s==='string'&&s.length===n&&/^[a-f0-9]+$/.test(s);
const need=(v,m)=>{if(!v)throw new Error(m);};
const maxSize=32768;
const digest=raw=>createHash('sha256').update(raw).digest('hex');

export function bindCombinedPlan(raw,path,expectedHash,liveBoot) {
  need(Buffer.isBuffer(raw) && raw.length>0 && raw.length<=maxSize && hex(expectedHash,64) &&
    digest(raw)===expectedHash, 'Standby plan digest differs');
  const plan=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));
  need(plan?.model==='amo-node-combined-managed-plan-v1' && typeof plan.run==='string' &&
    /^[a-f0-9]{12}_[a-f0-9]{16}$/.test(plan.run) && !Object.hasOwn(plan,'planSha256') &&
    path==='/etc/proofofwork/amo-standby/'+plan.run+'.json' &&
    plan.slot==='amo_'+plan.run && hex(plan.bootId,32) && plan.bootId===liveBoot &&
    hex(plan.incumbentInventorySha256,64) && plan.systemId==='7652445986754609384' &&
    plan.timeline===1 && plan.primaryPort===5432 &&
    plan.tablespaceOid==='486390' && Number.isSafeInteger(plan.privatePort) &&
    plan.privatePort>=1024 && plan.privatePort<=65535 && plan.privatePort!==5432,
  'Managed standby plan is not for this exact run, boot or database');
  const pathsRoot='/data/proofofwork-amo-standby/'+plan.run;
  const privateName=plan.run.replace('_','-');
  // Derive all execution paths. Ignore neither a candidate path nor a
  // conflicting field: the protected source is the sole owner of endpoints.
  const fixed={
    unit:combinedUnitName(plan.run,'backup'),watchdogUnit:combinedUnitName(plan.run,'watchdog'),
    primarySocket:'/run/postgresql',primaryData:'/var/lib/postgresql/16/main',
    sourceTablespace:'/data/proofofwork-postgres-tablespaces/proof_indexer_large_state_v1',
    runRoot:pathsRoot,data:pathsRoot+'/cluster',wal:pathsRoot+'/wal',
    tablespace:pathsRoot+'/tablespaces/486390',socketDirectory:'/run/proofofwork-amo-standby-'+privateName,
    journalDirectory:'/var/lib/proofofwork/amo-standby/runs/'+plan.run,
  };
  need(Object.keys(fixed).every(k=>!Object.hasOwn(plan,k)),'Standby plan may not supply derived execution paths');
  return {...plan,...fixed,planSha256:expectedHash,authorityForMutation:false};
}

export function currentBootId() {
  return readFileSync('/proc/sys/kernel/random/boot_id','utf8').trim().replaceAll('-','');
}

export function readProtectedCombinedPlan(path,expectedHash,{reconcileAcrossBoot=false}={}) {
  need(/^\/etc\/proofofwork\/amo-standby\/[a-f0-9]{12}_[a-f0-9]{16}\.json$/.test(path) &&
    realpathSync(path)===path,'Invalid protected standby plan path');
  for (let p=dirname(path); ;p=dirname(p)) {
    const s=lstatSync(p);
    need(s.isDirectory() && s.uid===0 && !(s.mode&0o022),'Unprotected standby plan ancestor');
    if(p==='/') break;
  }
  const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  try {
    const a=fstatSync(fd,{bigint:true});
    need(a.isFile() && a.uid===0n && a.nlink===1n && !(a.mode&0o022n) &&
      a.size>0n && a.size<=BigInt(maxSize), 'Unprotected standby plan file');
    const raw=Buffer.alloc(Number(a.size));
    // Read only the reviewed byte count, even if the file grows mid-read.
    let pos=0;
    while(pos<raw.length) {
      const count=readSync(fd,raw,pos,raw.length-pos,pos);
      need(count>0,'Standby plan truncated during read');
      pos+=count;
    }
    const b=fstatSync(fd,{bigint:true}), c=lstatSync(path,{bigint:true});
    need(['dev','ino','size','mode','uid','nlink','mtimeNs','ctimeNs']
      .every(k=>a[k]===b[k]&&a[k]===c[k]),'Standby plan changed during read');
    const current=currentBootId();
    if(!reconcileAcrossBoot) return bindCombinedPlan(raw,path,expectedHash,current);
    const original=JSON.parse(raw).bootId;
    need(hex(original,32) && original!==current,'Reconciliation needs a different live boot');
    return bindCombinedPlan(raw,path,expectedHash,original);
  } finally {closeSync(fd);}
}
