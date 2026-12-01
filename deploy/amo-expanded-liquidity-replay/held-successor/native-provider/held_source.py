"""Read the genuine current held rollback qualifier under an independently attached owner fence."""
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import time
from types import ModuleType
from held_source_binding import HELD_SOURCE
from held_wire import read_held

def need(ok,reason):
    if not ok:raise ValueError(reason)
def sha(raw):return hashlib.sha256(raw).hexdigest()
def pin(s,n=64):return type(s) is str and re.fullmatch('[a-f0-9]{'+str(n)+'}',s) is not None

def protected(path,maximum,pin=None):
    path=Path(path)
    for parent in path.parents:
        st=parent.lstat()
        need(parent.resolve(strict=True)==parent and stat.S_ISDIR(st.st_mode) and st.st_uid==st.st_gid==0 and not st.st_mode&0o022,
             'Held source parent custody changed')
    with os.fdopen(os.open(path,os.O_RDONLY|os.O_NOFOLLOW|os.O_NONBLOCK|os.O_NOATIME),'rb') as stream:
        s=os.fstat(stream.fileno())
        need(stat.S_ISREG(s.st_mode) and (s.st_uid,s.st_gid,s.st_nlink,stat.S_IMODE(s.st_mode))==(0,0,1,0o600) and
             0<s.st_size<=maximum,'Held source file custody differs')
        raw=stream.read(maximum+1)
        need(s==os.fstat(stream.fileno())==path.lstat() and len(raw)==s.st_size and (pin is None or sha(raw)==pin),
             'Held source digest or inode changed')
        return raw

def document(raw):
    def pairs(items):
        out=dict(items);need(len(out)==len(items),'Duplicate held source field');return out
    return json.loads(raw,object_pairs_hook=pairs)

def one_journal(terms,deadline):
    left=deadline-time.monotonic();need(0<left<=2760,'Expired or excessive held source phase')
    raw=subprocess.check_output(['/usr/bin/journalctl','--quiet','--no-pager','--all','-o','json','-n','2','_UID=0',*terms],
         timeout=min(12,left),env={'PATH':'/usr/bin:/bin','LC_ALL':'C'},stderr=subprocess.DEVNULL)
    need(0<len(raw)<=256*1024,'Unbounded held journal result')
    rows=[document(line) for line in raw.splitlines()]
    need(len(rows)==1,'Ambiguous held native journal')
    return rows[0]

def scope_from_guard(guard):
    need(callable(guard) and guard() is True,'Actual attached held guard required')
    doc=guard.document
    return {**doc['owner'],'releaseId':doc['config']['releaseId'],'sourceManifestSha256':doc['config']['sourceManifestSha256'],
            **{key:doc[key] for key in ('tip','holdSha256','authorizationSha256','qualificationSha256','qualifierInvocationId')},
            'publicationAuthority':False}

def executable(path,digest):
    path=Path(path)
    for parent in path.parents:
        st=parent.lstat()
        need(parent.resolve(strict=True)==parent and stat.S_ISDIR(st.st_mode) and st.st_uid==0 and not st.st_mode&0o022,'Held source executable parent changed')
    with os.fdopen(os.open(path,os.O_RDONLY|os.O_NOFOLLOW|os.O_NONBLOCK),'rb') as stream:
        st=os.fstat(stream.fileno())
        need(stat.S_ISREG(st.st_mode) and st.st_uid==0 and st.st_nlink==1 and not st.st_mode&0o022 and 0<st.st_size<=256*1024**2,'Held source executable custody differs')
        raw=stream.read(256*1024**2+1)
        need(st==os.fstat(stream.fileno())==path.lstat() and len(raw)==st.st_size and sha(raw)==digest,'Held source executable digest changed')

def read(scope,*,guard,deadline):
    """guard is the real held_child.attach result, never a selector supplied by a request file."""
    need(callable(guard) and guard() is True and 0<deadline-time.monotonic()<=2760,'Actual held child fence required')
    cfg=HELD_SOURCE
    need(scope==scope_from_guard(guard),'Held source scope was not independently attached')
    need(scope['sourceManifestSha256']==cfg['sourceBinding']['sourceManifestSha256'] and scope['bootId']==cfg['bootId'] and
         scope['publicationAuthority'] is False and pin(scope['qualificationSha256']) and pin(scope['qualifierInvocationId'],32) and
         pin(scope['supervisorInvocationId'],32) and scope['qualifierInvocationId']!=scope['supervisorInvocationId'],
         'Fresh held source identity differs')
    root=Path(cfg['nativeRoot'])/('held-rehearsal-'+scope['supervisorInvocationId'])
    request_raw=protected(root/'held-qualifier-request.json',65536)
    request=document(request_raw)
    need(request['releaseId']==cfg['releaseId'] and request['mode']=='rehearse-only' and request['format']=='work-amo-held-readonly-request-v1' and
         all(request[k]==scope[k] for k in ('tip','holdSha256','sourceManifestSha256','authorizationSha256','supervisorInvocationId',
             'supervisorPid','supervisorStartTicks','supervisorSha256','bootId','attempt')) and request['publicationAuthority'] is False,
         'Fresh qualifier request belongs to another owner or held checkpoint')
    child=document(protected(root/'held-qualifier-child.json',65536))
    need(child['scopeSha256']==sha(request_raw) and child['invocationId']==scope['qualifierInvocationId'] and
         child['supervisorInvocationId']==scope['supervisorInvocationId'] and child['bootId']==scope['bootId'] and
         child['publicationAuthority'] is False,'Fresh qualifier child claim differs')
    unit=cfg['qualifierUnit'];inv=scope['qualifierInvocationId'];boot=scope['bootId']
    app=one_journal(['_BOOT_ID='+boot,'_SYSTEMD_UNIT='+unit,'_SYSTEMD_INVOCATION_ID='+inv,'--grep=held-readonly-rollback-evidence-complete'],deadline)
    manager=one_journal(['_BOOT_ID='+boot,'_PID=1','UNIT='+unit,'INVOCATION_ID='+inv,'MESSAGE_ID=7ad2d189f7e94e70a38c781354912448'],deadline)
    node=cfg['node'];entry=cfg['qualifierEntry']
    executable(node,cfg['nodeSha256'])
    need(app.get('_EXE')==node and app.get('_CMDLINE')==' '.join((node,entry,scope['supervisorInvocationId'],sha(request_raw))) and
         app.get('_TRANSPORT')=='stdout','Held qualifier actual executable/argv differs')
    wrapper=Path(cfg['qualifierParent']);code=protected(wrapper,256*1024,cfg['qualifierParentSha256'])
    module=ModuleType('exact_current_held_terminal');module.__file__=str(wrapper)
    exec(compile(code,str(wrapper),'exec'),vars(module))
    module.verify_terminal(inv,[app,manager],scope,scope['qualificationSha256'])
    protected(entry,2*1024**2,cfg['qualifierEntrySha256'])
    raw=protected(root/'held-rollback-evidence.json',cfg['maxQualificationBytes'],scope['qualificationSha256'])
    q=read_held(raw,scope['qualificationSha256'],document,node=node,codec=cfg['codec'],codec_sha256=cfg['codecSha256'],
        policy_source_sha256=cfg['policySourceSha256'],policy_bytes_sha256=cfg['policyBytesSha256'],deadline=deadline)
    need(q['format']=='work-amo-held-rollback-evidence-v1' and q['rollbackOnly'] is True and
         all(q[k] is False for k in ('qualified','publishAdmission','publicationAuthority')) and q['sourceBinding']==cfg['sourceBinding'] and
         q['tip']==scope['tip'] and q['holdSha256']==scope['holdSha256'] and q['attempt']==scope['attempt'] and
         len(q['blocks'])==q['tip']['height']-cfg['anchorHeight']<=cfg['maxReplayBlocks'],
         'Current held rollback bytes or finite source scope differ')
    need(guard() is True and time.monotonic()<deadline,'Held source fence withdrew during readback')
    return q

def same_qualification(a,b):
    return ({k:v for k,v in a.items() if k!='blocks'}=={k:v for k,v in b.items() if k!='blocks'} and
            len(a['blocks'])==len(b['blocks']) and all(x==y for x,y in zip(a['blocks'],b['blocks'])))
