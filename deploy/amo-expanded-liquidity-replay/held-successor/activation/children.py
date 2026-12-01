"""Launch one source-bound production child under PID 1 and prove its terminal."""
import hashlib
import json
import math
import os
from pathlib import Path
import re
import subprocess
import time

ENV_KEYS=('POW_INDEX_DATABASE_URL','BITCOIN_RPC_URL','BITCOIN_RPC_USER','BITCOIN_RPC_PASSWORD')
ENV={'PATH':'/usr/bin:/bin','LC_ALL':'C','HOME':'/root'}
SUCCESS='7ad2d189f7e94e70a38c781354912448'
PHASES={'qualify':'production-qualification-complete','publish':'production-writer-complete',
        'reconcile':'production-reconciliation-complete','original':'production-original-generation-complete','capacity':'production-capacity-census-complete'}
CEILINGS={'qualify':3900,'publish':4500,'reconcile':900,'original':120,'capacity':900}
PROPS=('Id','LoadState','ActiveState','SubState','InvocationID','MainPID','ControlGroup',
       'Result','ExecMainCode','ExecMainStatus','Transient','Type','RemainAfterExit','User','Group',
       'UMask','MemoryMax','MemorySwapMax','CPUQuotaPerSecUSec','TasksMax','Nice','IOWeight',
       'RuntimeMaxUSec','TimeoutStopUSec','KillMode','StandardOutput','StandardError','NoNewPrivileges')
CONTROL_RESERVE=90


def need(ok,why):
    if not ok:raise ValueError(why)


def digest(raw):return hashlib.sha256(raw).hexdigest()


def command(args,timeout=4,limit=65536,env=None):
    p=subprocess.run(args,stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,
                     check=True,timeout=timeout,env=ENV if env is None else env,cwd='/')
    need(len(p.stdout)<=limit,'Unbounded production child control response')
    return p.stdout


def manager(unit):
    rows=[line.split('=',1) for line in command(('/usr/bin/systemctl','show',unit,'--property='+','.join(PROPS))).decode().splitlines()]
    need(len(rows)==len(PROPS) and all(len(r)==2 for r in rows) and len({r[0] for r in rows})==len(PROPS),
         'Ambiguous production child manager state')
    value=dict(rows)
    need(set(value)==set(PROPS) and value['Id']==unit,'Production child unit differs')
    return value


def duration_us(value):
    """Parse systemd's finite human duration without accepting an omitted bound."""
    units={'h':3600000000,'min':60000000,'s':1000000,'ms':1000,'us':1}
    parts=value.split()
    need(0<len(parts)<=5,'Missing production child duration bound')
    result=0;seen=set()
    for part in parts:
        match=re.fullmatch(r'([0-9]+)(h|min|s|ms|us)',part)
        need(match is not None and match[2] not in seen,'Ambiguous production child duration bound')
        seen.add(match[2]);result+=int(match[1])*units[match[2]]
    return result


def resource_limits(row,work_seconds):
    exact={'Type':'exec','RemainAfterExit':'yes','User':'root','Group':'root','UMask':'0077',
           'MemoryMax':str(4*1024**3),'MemorySwapMax':'0','TasksMax':'64','Nice':'19','IOWeight':'10',
           'KillMode':'control-group','StandardOutput':'journal','StandardError':'journal','NoNewPrivileges':'yes'}
    need(all(row.get(k)==v for k,v in exact.items()) and
         duration_us(row.get('RuntimeMaxUSec',''))==work_seconds*1000000 and
         duration_us(row.get('TimeoutStopUSec',''))==30000000 and
         duration_us(row.get('CPUQuotaPerSecUSec',''))==1000000,
         'Actual production child resource or termination limits differ')
    return True


def launch_args(*,profile,action,attempt,owner_invocation,request_sha256,permit_sha256,work_seconds):
    need(action in PHASES and re.fullmatch('amo-250k-[a-z0-9-]{1,16}',attempt)
         and re.fullmatch('[a-f0-9]{32}',owner_invocation) and re.fullmatch('[a-f0-9]{64}',request_sha256)
         and (action in ('qualify','capacity') and permit_sha256 is None or action not in ('qualify','capacity') and re.fullmatch('[a-f0-9]{64}',permit_sha256 or ''))
         and type(work_seconds) is int and 1<=work_seconds<=CEILINGS[action],'Exact finite production child launch required')
    unit='proofofwork-amo-production-'+action+'-'+profile['sourceBinding']['sourceCommit'][:8]+'-'+attempt+'.service'
    entry=profile['nativeRoot']+'/private-production-v1/'+action+'-entry.mjs'
    argv=['/opt/node-v24.18.0-linux-x64/bin/node',entry,owner_invocation]
    if permit_sha256 is not None:argv.append(permit_sha256)
    argv.append(request_sha256)
    props=('Type=exec','RemainAfterExit=yes','User=root','Group=root','UMask=0077','MemoryMax=4G',
           'MemorySwapMax=0','CPUQuota=100%','TasksMax=64','Nice=19','IOWeight=10',
           'RuntimeMaxSec='+str(work_seconds),'TimeoutStopSec=30','KillMode=control-group',
           'StandardOutput=journal','StandardError=journal','NoNewPrivileges=yes')
    cmd=['/usr/bin/systemd-run','--quiet','--no-ask-password','--unit='+unit,'--working-directory=/']
    cmd.extend('--property='+p for p in props)
    # Values are inherited by systemd-run; secrets never appear in argv or receipts.
    cmd.extend('--setenv='+name for name in ENV_KEYS)
    cmd.extend(('--setenv=PATH=/usr/bin:/bin','--setenv=LC_ALL=C.UTF-8','--setenv=HOME=/root','--'))
    cmd.extend(argv)
    return unit,entry,argv,cmd


def journal(*,unit,invocation,boot,phase):
    def read(*terms):
        raw=command(('/usr/bin/journalctl','-q','--no-pager','-o','json','--lines=3',
            '_UID=0','_BOOT_ID='+boot,*terms),timeout=8,limit=256*1024)
        return [json.loads(line) for line in raw.splitlines() if line]
    app=read('_SYSTEMD_UNIT='+unit,'_SYSTEMD_INVOCATION_ID='+invocation,'--grep='+phase)
    terminal=read('_PID=1','UNIT='+unit,'INVOCATION_ID='+invocation,'MESSAGE_ID='+SUCCESS)
    need(len(app)==len(terminal)==1,'Exact application and PID 1 terminal records required')
    a,m=app[0],terminal[0]
    need(a['_UID']=='0' and a['_SYSTEMD_UNIT']==unit and a['_SYSTEMD_INVOCATION_ID']==invocation
         and a['_BOOT_ID']==boot and m['_UID']=='0' and m['_PID']=='1' and m['UNIT']==unit
         and m['INVOCATION_ID']==invocation and m['_BOOT_ID']==boot and m['MESSAGE_ID']==SUCCESS
         and m['MESSAGE']==unit+': Deactivated successfully.'
         and int(m['__MONOTONIC_TIMESTAMP'])>=int(a['__MONOTONIC_TIMESTAMP']),
         'Production child application/manager identity or terminal order differs')
    result=json.loads(a['MESSAGE'])
    need(result['phase']==phase and result.get('publicationAuthority') is False,'Production terminal phase differs')
    return result,{'application':a,'manager':m,'publicationAuthority':False}


def no_processes(unit,entry):
    cgroup=Path('/sys/fs/cgroup/system.slice')/unit
    if cgroup.exists():
        need(not any(p.is_dir() for p in cgroup.iterdir()) and not (cgroup/'cgroup.procs').read_text().strip(),
             'Production child cgroup is not empty')
    end=time.monotonic()+12
    for p in Path('/proc').iterdir():
        if not p.name.isdecimal():continue
        need(time.monotonic()<end,'Production child absence census exceeded its bound')
        try:
            with (p/'cmdline').open('rb') as f:raw=f.read(65537)
            need(len(raw)<=65536 and os.fsencode(entry) not in raw.split(b'\0'),'A production child process remains')
        except (FileNotFoundError,ProcessLookupError):continue
    return True


def run(*,profile,action,attempt,owner_invocation,request_sha256,permit_sha256,deadline,
        runtime_env,entry_sha256,protected,guard,write,observe_child=None):
    need(type(deadline) in (int,float) and math.isfinite(deadline) and guard() is True
         and all(type(runtime_env.get(k)) is str and runtime_env[k] for k in ENV_KEYS)
         and (callable(observe_child) if action=='publish' else observe_child is None),
         'Actual owner guard, phase deadline and original runtime configuration required')
    remaining=deadline-time.monotonic()
    if action=='publish':
        need(remaining>=4503,'Full original 4500-second transaction interval is unavailable')
        work_seconds=4500
    else:
        work_seconds=min(math.floor(remaining-CONTROL_RESERVE),CEILINGS[action])
    control_reserve=30 if action=='publish' else CONTROL_RESERVE
    unit,entry,argv,cmd=launch_args(profile=profile,action=action,attempt=attempt,owner_invocation=owner_invocation,
        request_sha256=request_sha256,permit_sha256=permit_sha256,work_seconds=work_seconds)
    need(digest(protected(Path(entry),entry_sha256))==entry_sha256,'Current production child source differs')
    need(manager(unit)['LoadState']=='not-found','Production child name has already been used')
    intent={'format':'pow-amo-production-child-launch-v1','unit':unit,'action':action,'entrySha256':entry_sha256,
            'ownerInvocationId':owner_invocation,'requestSha256':request_sha256,'permitSha256':permit_sha256,
            'endMonotonicNs':str(int(deadline*1e9)),'publicationAuthority':False}
    launch_pin=write('production-'+action+'-launch.json',intent)
    need(guard() is True,'Production owner withdrew before exact child launch')
    inv=None;observed=None;failure=None;launched=False;birth=None
    try:
        launched=True
        command(cmd,timeout=min(8,deadline-time.monotonic()),env={**ENV,**{k:runtime_env[k] for k in ENV_KEYS}})
        while True:
            need(time.monotonic()<deadline-(3 if action=='publish' else control_reserve-8) and guard() is True,'Production child phase ended before terminal')
            row=manager(unit)
            need(row['LoadState']=='loaded' and row['Transient']=='yes' and re.fullmatch('[a-f0-9]{32}',row['InvocationID'])
                 and row['InvocationID']!=owner_invocation and (inv is None or inv==row['InvocationID']),
                 'Exact transient production child instance changed')
            resource_limits(row,work_seconds)
            inv=row['InvocationID']
            if row['MainPID']!='0':
                pid=row['MainPID'];need(re.fullmatch('[1-9][0-9]*',pid),'Invalid production child PID')
                try:
                    before=Path('/proc/'+pid+'/stat').read_text().rsplit(')',1)[1].split()[19]
                    actual=Path('/proc/'+pid+'/cmdline').read_bytes().split(b'\0')
                    need(actual==[*(os.fsencode(v) for v in argv),b''] and
                         Path('/proc/'+pid+'/cgroup').read_text().strip()=='0::/system.slice/'+unit,
                         'Production child command or cgroup differs')
                    after=Path('/proc/'+pid+'/stat').read_text().rsplit(')',1)[1].split()[19]
                    need(before==after and before.isdecimal(),'Production child birth changed')
                    observed_birth=(unit,inv,pid,before,tuple(argv))
                    need(birth is None or birth==observed_birth,'Production child process identity changed')
                    if birth is None and observe_child is not None:
                        need(observe_child(unit=unit,invocation=inv,pid=pid,start_ticks=before,argv=tuple(argv)) is True,
                             'Source-bound writer resource watch refused actual child birth')
                    birth=observed_birth
                except (FileNotFoundError,ProcessLookupError):
                    continue
            if row['ActiveState']=='active' and row['SubState']=='exited':
                need(row['MainPID']=='0' and row['ExecMainCode']=='1' and row['ExecMainStatus']=='0' and row['Result']=='success',
                     'Production child did not exit successfully')
                observed=row;break
            need(row['ActiveState']=='active' and row['SubState']=='running','Production child failed before successful terminal')
            time.sleep(.5)
    except BaseException as error:
        failure=error
    finally:
        if launched:
            row=manager(unit)
            if inv is None and row['LoadState']=='loaded' and row['Transient']=='yes':
                # No second launch is attempted. A failed start is only cleaned
                # up when the exact fixed entry can still be attributed.
                pid=row['MainPID']
                if pid.isdecimal() and int(pid)>0:
                    actual=Path('/proc/'+pid+'/cmdline').read_bytes().split(b'\0')
                    need(actual==[*(os.fsencode(v) for v in argv),b''],'Unknown process after uncertain child launch')
                    inv=row['InvocationID']
            if inv is not None and row['LoadState']=='loaded':
                need(row['InvocationID']==inv,'Refuse to stop a different production child instance')
                command(('/usr/bin/systemctl','stop',unit),timeout=35)
            no_processes(unit,entry)
    if failure is not None:raise failure
    need(observed is not None and guard() is True and time.monotonic()<deadline,'Production terminal exceeded owner phase')
    app,evidence=journal(unit=unit,invocation=inv,boot=profile['bootId'],phase=PHASES[action])
    need(app.get('ownerInvocationId',owner_invocation)==owner_invocation
         and app.get('requestSha256',request_sha256)==request_sha256,'Production child returned another scope')
    need(guard() is True and time.monotonic()<deadline,'Production journal verification exceeded owner phase')
    pin=write('production-'+action+'-terminal.json',{**intent,'format':'pow-amo-production-child-terminal-v1','invocationId':inv,'successfulManagerState':observed,'journal':evidence,'publicationAuthority':False})
    return {'application':app,'invocationId':inv,'terminalProved':True,'terminalEvidenceSha256':pin,
            'launchEvidenceSha256':launch_pin,'publicationAuthority':False}
