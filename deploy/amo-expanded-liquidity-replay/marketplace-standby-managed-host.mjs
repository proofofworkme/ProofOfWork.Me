// Read-only systemd/cgroup observation for the combined Node service.
// No watchdog lease, stop permission, or slot ownership is inferred here.
import { execFileSync } from 'node:child_process';
import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';

const keys = ['Id','LoadState','ActiveState','SubState','MainPID','ControlPID','InvocationID','ControlGroup','KillMode'];
const hex32 = s => typeof s==='string' && /^[0-9a-f]{32}$/.test(s) && s!=='0'.repeat(32);
const need = (v,m) => { if(!v) throw new Error(m); };

export function combinedUnitName(run,kind) {
  need(typeof run==='string' && /^[0-9a-f]{12}_[0-9a-f]{16}$/.test(run) &&
    ['watchdog','backup'].includes(kind),'Invalid exact combined service name');
  return 'proofofwork-amo-standby-'+run.replace('_','-')+'-'+kind+'.service';
}

export function parseCombinedService(raw, expected) {
  const value=Object.create(null);
  for(const line of raw.trimEnd().split('\n')) {
    const i=line.indexOf('=');
    const key=line.slice(0,i);
    need(i>0 && keys.includes(key) && !Object.hasOwn(value,key),'Ambiguous systemd response');
    value[key]=line.slice(i+1);
  }
  need(keys.every(k=>Object.hasOwn(value,k)) && value.Id===expected && value.LoadState==='loaded' &&
    value.KillMode==='control-group' && hex32(value.InvocationID) &&
    value.ControlGroup==='/system.slice/'+expected &&
    ['MainPID','ControlPID'].every(k=>/^(0|[1-9][0-9]{0,9})$/.test(value[k])),
  'Exact managed systemd service identity unavailable');
  return {unit:expected,invocation:value.InvocationID,cgroup:value.ControlGroup,
    mainPid:Number(value.MainPID),controlPid:Number(value.ControlPID),
    active:value.ActiveState,substate:value.SubState};
}

const hostReader = {
  systemd(name,timeout) {
    return execFileSync('/usr/bin/systemctl',['show','--property='+keys.join(','),'--',name],{
      cwd:'/',env:{PATH:'/usr/bin:/bin',LC_ALL:'C'},timeout,maxBuffer:8192,encoding:'utf8',
    });
  },
  pidGroup(pid) { return readFileSync('/proc/'+pid+'/cgroup','utf8'); },
  members(cgroup) {
    const path=join('/sys/fs/cgroup',cgroup);
    const s=lstatSync(path);
    need(s.isDirectory() && s.uid===0 && !(s.mode&0o022) && realpathSync(path)===path,
      'Unprotected systemd control group');
    const raw=readFileSync(join(path,'cgroup.procs'),'utf8').trim();
    if (!raw) return [];
    return raw.split('\n').map(s=>{
      need(/^[1-9][0-9]{0,9}$/.test(s),'Invalid process in exact group');
      return Number(s);
    });
  },
};

export function observeCombinedUnit(run,kind,expectedInvocation,reader=hostReader,timeout=1500) {
  need(hex32(expectedInvocation) && Number.isSafeInteger(timeout) && timeout>0 && timeout<=5000,
    'Exact invocation and observation timeout required');
  const unit=combinedUnitName(run,kind);
  const inspect=()=>parseCombinedService(reader.systemd(unit,timeout),unit);
  const a=inspect();
  need(a.invocation===expectedInvocation,'Combined invocation replaced');
  const pids=reader.members(a.cgroup);
  // Prove membership of the reported main/control processes independently.
  const actors=[...new Set([a.mainPid,a.controlPid].filter(Boolean))];
  need(actors.every(pid=>pids.includes(pid) &&
    reader.pidGroup(pid).split('\n').includes('0::'+a.cgroup)),'Managed PID escaped exact group');
  const b=inspect();
  need(JSON.stringify(a)===JSON.stringify(b),'Service changed during observation');
  return {...b,cgroupObserved:true,leaderPids:actors,observedMemberPids:pids,authorityForMutation:false};
}
