// Shared copy/verification phase. The caller owns the service, lease, exact
// slot, and destination. This module grants no authority to create or drop slots.
import { lstatSync, readdirSync, realpathSync } from 'node:fs';
import { isAbsolute, join, normalize } from 'node:path';

const require=(value, message)=>{ if(!value) throw new Error(message); };
const pathOk=p=>typeof p==='string' && isAbsolute(p) && normalize(p)===p && p!=='/' && !p.endsWith('/');
function absent(path) {
  try { lstatSync(path); return false; }
  catch(error) { if(error.code==='ENOENT') return true; throw error; }
}
function ownedDir(path,ownerUid) {
  const st=lstatSync(path);
  return st.isDirectory() && st.uid===ownerUid && (st.mode&0o022)===0 && realpathSync(path)===path;
}
function mapped(path,target,ownerUid) {
  const link=lstatSync(path);
  return link.isSymbolicLink() && link.uid===ownerUid && realpathSync(path)===target;
}

export async function verifyStandbyCopy(plan, io) {
  const {data,wal,tablespace,tablespaceOid,systemId,ownerUid}=plan;
  const targets=[data,wal,tablespace];
  require(targets.every(pathOk) && targets.every((p,i)=>targets.every((q,j)=>
    i===j || (p!==q && !p.startsWith(q+'/') && !q.startsWith(p+'/')))) &&
    typeof tablespaceOid==='string' && /^[1-9][0-9]{0,9}$/.test(tablespaceOid) &&
    typeof systemId==='string' && /^[1-9][0-9]{0,19}$/.test(systemId) &&
    Number.isSafeInteger(ownerUid) && ownerUid>0, 'Invalid copy identity or destination');
  require(targets.every(absent), 'Copy destination is not fresh; reconcile, do not retry');
  await io.assertLease();
  require(await io.backup()===true, 'Backup did not report success');
  await io.assertLease();

  const controls=()=>require(targets.every(path=>ownedDir(path,ownerUid)) &&
    ownedDir(join(data,'pg_tblspc'),ownerUid) &&
    readdirSync(join(data,'pg_tblspc')).join(',')===tablespaceOid &&
    mapped(join(data,'pg_tblspc',tablespaceOid),tablespace,ownerUid) &&
    mapped(join(data,'pg_wal'),wal,ownerUid), 'Copy directory ownership or exact mapping differs');
  controls();
  const manifest=join(data,'backup_manifest');
  const pre=lstatSync(manifest,{bigint:true});
  require(pre.isFile() && pre.uid===BigInt(ownerUid) && (pre.mode&0o022n)===0n,
    'Copy manifest is missing or untrusted');
  require(await io.verify({data,wal})===true, 'Backup verification did not report success');
  const identity=await io.identifyCopy({data});
  controls();
  const post=lstatSync(manifest,{bigint:true});
  require(['dev','ino','size','mtimeNs','ctimeNs'].every(k=>pre[k]===post[k]),
    'Copy manifest changed during verification');
  require(identity===systemId,'Copied PostgreSQL system identifier differs');
  await io.assertLease();
  return {model:'amo-standby-verified-copy-v1',data,wal,tablespace,tablespaceOid,systemId,
    backupVerified:true,recoveryStarted:false,publicationEligible:false};
}
