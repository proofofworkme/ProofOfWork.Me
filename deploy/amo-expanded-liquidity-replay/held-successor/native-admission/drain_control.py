"""Read-only evidence for a first rehearsal's abort deadline, never elapsed timing."""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import time

UNITS=('proofofwork-api-wg.socket','proofofwork-api-wg.service','proofofwork-indexer-worker.service',
       'proofofwork-api.service','proofofwork-search-index.timer','proofofwork-search-index.service')
FIELDS=('Id','LoadState','ActiveState','SubState','Job','NeedDaemonReload','TimeoutStopUSec',
        'JobTimeoutUSec','JobRunningTimeoutUSec','KillMode','SendSIGKILL','FragmentPath','DropInPaths')
CONTROLS={'phase':'drain','deadlineMs':240000,'completionMeasured':False,'publicationAuthority':False,
          'serviceCommandCeilingMs':90000,'searchCommandCeilingMs':90000,
          'commandDeadlinesClippedToPhase':True,'successfulCompletionBounded':False}


def need(ok,why):
    if not ok:raise ValueError(why)


def sha(raw):return hashlib.sha256(raw).hexdigest()


def canonical(value):return (json.dumps(value,sort_keys=True,separators=(',',':'),allow_nan=False)+'\n').encode()


def command(args,deadline):
    left=deadline-time.monotonic();need(left>0,'First drain observation deadline elapsed')
    raw=subprocess.run(args,stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,
        timeout=min(4,left),check=True,cwd='/',env={'PATH':'/usr/bin:/bin','LC_ALL':'C','HOME':'/root'}).stdout
    need(len(raw)<=65536 and time.monotonic()<deadline,'First drain observation exceeded its bound')
    return raw


def source_pins(controller_files):
    need(type(controller_files) is dict and set(controller_files)=={'runtime','observer','stock'}
         and all(type(v) is bytes and 0<len(v)<=256*1024 for v in controller_files.values()),
         'Exact authenticated rendered original controller sources required')
    # These narrow anchors detect accidental substitution of a controller with
    # different timeout behavior. The complete source hashes are separately bound.
    checks={'runtime':(b'self.forward_end = drain_budget[',b'self.stock.deadline = self.observer.deadline = end'),
            'observer':(b'timeout = min(timeout, self.deadline - time.monotonic())',b'self._run([SYSTEMCTL, action, unit], 90, 4096)'),
            'stock':(b'timeout = min(timeout, deadline - time.monotonic())',b'run(args, timeout=90, deadline=self.deadline)')}
    need(all(all(anchor in controller_files[role] for anchor in anchors) for role,anchors in checks.items()),
         'Original shared-deadline controls changed; review before first drain')
    return {role:sha(raw) for role,raw in controller_files.items()}


def observe(*,source_binding,controller_files,guard,deadline):
    need(callable(guard) and guard() is True and type(source_binding) is dict
         and set(source_binding)=={'sourceCommit','sourceTree','baselineCommit','sourceManifestSha256',
             'baselineSourceSha256','candidateSourceSha256','dependencySha256'}
         and all(type(v) is str and re.fullmatch('[a-f0-9]{'+str(40 if k in ('sourceCommit','sourceTree','baselineCommit') else 64)+'}',v)
                 for k,v in source_binding.items()), 'Current exact source and nonauthorizing observation guard required')
    pins=source_pins(controller_files);boot=Path('/proc/sys/kernel/random/boot_id').read_text().strip().replace('-','');units={}
    for unit in UNITS:
        need(guard() is True,'First drain observation guard withdrew')
        raw=command(('/usr/bin/systemctl','show',unit,'--property='+','.join(FIELDS)),deadline)
        pairs=[line.split('=',1) for line in raw.decode().splitlines()]
        need(all(len(p)==2 and p[0] in FIELDS for p in pairs) and len({p[0] for p in pairs})==len(pairs),
             'Ambiguous actual first-drain service properties')
        row=dict(pairs)
        need(set(FIELDS)-{'TimeoutStopUSec','KillMode','SendSIGKILL'}<=set(row) and row['Id']==unit
             and row['LoadState']=='loaded' and row['NeedDaemonReload']=='no' and row['Job']==''
             and row['ActiveState']==('inactive' if unit=='proofofwork-search-index.service' else 'active'),
             'Original first-drain units are not in the expected settled state')
        units[unit]=row
    need(guard() is True and time.monotonic()<deadline
         and Path('/proc/sys/kernel/random/boot_id').read_text().strip().replace('-','')==boot,
         'Current first-drain owner/boot/observation deadline changed')
    return {'format':'pow-amo-first-drain-control-evidence-v1','sourceBinding':dict(source_binding),
            'controllerSha256':pins,'bootId':boot,'units':units,'controls':dict(CONTROLS),
            'completionMeasured':False,'publicationAuthority':False}


def verify(evidence,**kwargs):
    need(type(evidence) is dict and evidence==observe(**kwargs),
         'First-drain source or actual unit control evidence changed')
    return True
