"""Fresh read-only PID 1 and procfs absence checks before original restoration."""
import os
from pathlib import Path
import re
import subprocess
import time


def need(ok, reason):
    if not ok:raise ValueError(reason)


def parse_manager(raw, unit):
    fields={'Id','LoadState','ActiveState','SubState','InvocationID','MainPID','ControlGroup'}
    rows=[line.split('=',1) for line in raw.splitlines()]
    need(len(rows)==len(fields) and all(len(row)==2 for row in rows) and len({r[0] for r in rows})==len(fields),
         'Ambiguous writer manager state')
    value=dict(rows)
    need(set(value)==fields and value['Id']==unit and value['MainPID']=='0'
         and value['LoadState'] in ('loaded','not-found') and value['ActiveState'] in ('inactive','failed')
         and value['SubState'] in ('dead','failed') and
         (not value['InvocationID'] or re.fullmatch('[a-f0-9]{32}',value['InvocationID']))
         and value['ControlGroup'] in ('','/system.slice/'+unit), 'Writer has not reached a process-free terminal state')
    return value


def manager(unit):
    keys='Id,LoadState,ActiveState,SubState,InvocationID,MainPID,ControlGroup'
    result=subprocess.run(('/usr/bin/systemctl','show',unit,'--property='+keys),check=True,
        stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,timeout=4,
        env={'PATH':'/usr/bin:/bin','LC_ALL':'C','HOME':'/root'})
    need(0<len(result.stdout)<=16384,'Unbounded writer manager response')
    return parse_manager(result.stdout.decode('ascii'),unit)


def is_writer(argv, cgroup, *, entry, unit, folder):
    # Includes a leftover shell/timeout wrapper which mentions the exact entry.
    return (entry in argv or any(value.startswith(folder+'/') and 'writer' in value for value in argv)
            or any(line.partition('::')[2]=='/system.slice/'+unit or
                   line.partition('::')[2].startswith('/system.slice/'+unit+'/') for line in cgroup.splitlines()))


def observe(*,profile,attempt,owner_invocation,guard):
    need(re.fullmatch('amo-250k-[a-z0-9-]{1,16}',attempt) and re.fullmatch('[a-f0-9]{32}',owner_invocation)
         and guard() is True,'Original owner authority missing before writer absence observation')
    unit='proofofwork-amo-production-publish-'+profile['sourceBinding']['sourceCommit'][:8]+'-'+attempt+'.service'
    entry=profile['nativeRoot']+'/private-production-v1/publish-entry.mjs'
    folder=profile['nativeRoot']+'/production-owner-'+owner_invocation
    first=manager(unit)
    limit=time.monotonic()+12
    seen=0
    for directory in Path('/proc').iterdir():
        if not directory.name.isdecimal():continue
        seen+=1
        need(seen<=65536 and time.monotonic()<limit,'Writer process census exceeded its finite bound')
        try:
            raw=(directory/'cmdline').read_bytes()
            cgroup=(directory/'cgroup').read_text()
            need(len(raw)<=65536 and len(cgroup)<=16384,'Oversized process census identity')
            argv=[os.fsdecode(part) for part in raw.split(b'\0') if part]
            need(not is_writer(argv,cgroup,entry=entry,unit=unit,folder=folder),'An exact writer process or cgroup remains')
        except (FileNotFoundError,ProcessLookupError):
            continue
    cg=Path('/sys/fs/cgroup/system.slice')/unit
    if cg.exists():
        # No nested process may survive a terminal MainPID. The launch contract
        # forbids delegated child cgroups; an unexpected subgroup fails closed.
        need(not any(child.is_dir() for child in cg.iterdir()),'Unexpected nested writer cgroup')
        need(not (cg/'cgroup.procs').read_text().strip(),'Writer cgroup still contains processes')
    need(manager(unit)==first and guard() is True,'Writer or original owner changed during absence census')
    return {'unit':unit,'manager':first,'writerProcessesAbsent':True,'publicationAuthority':False}
