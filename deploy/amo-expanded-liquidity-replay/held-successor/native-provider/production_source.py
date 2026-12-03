"""Separate genuine production qualification reader; no rehearsal conversion."""
import hashlib,os,re,stat,time
from pathlib import Path
from production_source_binding import PRODUCTION_SOURCE
from production_wire import read_production

def need(ok,why):
    if not ok:raise ValueError(why)
def pin(v,n=64):return type(v) is str and re.fullmatch('[a-f0-9]{'+str(n)+'}',v) is not None

def protected(path,expected,maximum,private=True):
    path=Path(path)
    for parent in path.parents:
        s=parent.lstat();need(parent.resolve(strict=True)==parent and stat.S_ISDIR(s.st_mode) and s.st_uid==0 and not s.st_mode&0o022,
             'Production source parent custody changed')
    fd=os.open(path,os.O_RDONLY|os.O_NOFOLLOW|os.O_NONBLOCK|os.O_NOATIME)
    try:
        s=os.fstat(fd);need(stat.S_ISREG(s.st_mode) and s.st_uid==s.st_gid==0 and s.st_nlink==1 and not s.st_mode&0o022 and
             0<s.st_size<=maximum and (not private or stat.S_IMODE(s.st_mode)==0o600),'Production source file custody differs')
        with os.fdopen(os.dup(fd),'rb') as stream:raw=stream.read(maximum+1)
        need(s==os.fstat(fd)==path.lstat() and len(raw)==s.st_size and hashlib.sha256(raw).hexdigest()==expected,
             'Production source bytes or inode changed');return raw
    finally:os.close(fd)

def scope_from_guard(guard):
    need(callable(guard) and guard() is True,'Actual production calibration child fence required')
    d=guard.document
    need(d['format']=='pow-amo-production-calibration-child-v1','Production source rejects rehearsal capsule')
    return {**d['owner'],'releaseId':d['config']['releaseId'],'sourceManifestSha256':d['config']['sourceManifestSha256'],
         **{k:d[k] for k in ('tip','holdSha256','authorizationSha256','qualificationSha256','qualifierInvocationId')},'publicationAuthority':False}

def validate(q,scope,cfg):
    need(type(q) is dict and q['format']=='work-amo-production-qualification-v1' and q['qualified'] is True and
         q['publicationAuthority'] is False and not any(k in q for k in ('rollbackOnly','heldRollbackOnly','publishAdmission')) and
         q['sourceBinding']==cfg['sourceBinding'] and q['tip']==scope['tip'] and q['attempt']==scope['attempt'] and
         q['holdSha256']==scope['holdSha256'] and q['ownerAuthoritySha256']==scope['authorizationSha256'] and
         len(q['blocks'])==q['tip']['height']-977229 and 797<=len(q['blocks'])<=2048,
         'Genuine fresh production source scope differs')
    return q

def read(scope,*,guard,deadline):
    cfg=PRODUCTION_SOURCE
    need(scope==scope_from_guard(guard) and 0<deadline-time.monotonic()<=2760 and scope['bootId']==cfg['bootId'] and
         scope['sourceManifestSha256']==cfg['sourceBinding']['sourceManifestSha256'] and scope['releaseId']==cfg['releaseId'] and
         pin(scope['supervisorInvocationId'],32) and pin(scope['qualifierInvocationId'],32) and
         scope['qualifierInvocationId']!=scope['supervisorInvocationId'] and pin(scope['qualificationSha256']),
         'Actual production source owner/qualifier identity differs')
    root=Path(cfg['nativeRoot'])/('production-owner-'+scope['supervisorInvocationId'])
    raw=protected(root/'production-qualification.bin',scope['qualificationSha256'],128*1024**2)
    protected(cfg['node'],cfg['nodeSha256'],256*1024**2,False)
    # The official inspector independently reopens exact protected owner/hold,
    # source closure, genuine qualifier app and successful PID1 terminal.
    q=read_production(raw,scope['qualificationSha256'],node=cfg['node'],inspect_entry=cfg['inspectEntry'],
        inspect_sha256=cfg['inspectEntrySha256'],owner_invocation=scope['supervisorInvocationId'],deadline=deadline,guard=guard)
    validate(q,scope,cfg);need(guard() is True and time.monotonic()<deadline,'Production source owner withdrew');return q

def same_qualification(a,b):
    return ({k:v for k,v in a.items() if k!='blocks'}=={k:v for k,v in b.items() if k!='blocks'} and
            len(a['blocks'])==len(b['blocks']) and all(x==y for x,y in zip(a['blocks'],b['blocks'])))
