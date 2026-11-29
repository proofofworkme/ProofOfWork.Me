"""Render into the measured frame validator. Reopen the protected native Q5 source bridge in this scope."""
import contextlib
import contextvars
import hashlib
import json
import math
import os
from pathlib import Path
import re
import secrets
import stat
import subprocess
import time

_Q5='fdf300c0990f1944371c27cf7e85dbd704681c2fb20d629027ce170bf69a3bfa'
_NODE=Path('/opt/node-v24.18.0-linux-x64/bin/node')
_NODE_PIN='41a74efb34cbde5c7632cdac0cf8bd1a14d0b8d73dc1e82755014d9a9ce70f5c'
_normalized=contextvars.ContextVar('authenticated_q5_dependency_scope',default=None)

def measured_engine_scope(old,current):
    return old==_MEASURED and current==_CURRENT and all(old[k]==current[k] for k in
        ('baselineCommit','baselineSourceSha256','candidateSourceSha256'))

def same_measured_source(old,current):
    if not measured_engine_scope(old,current):
        return False
    if old['dependencySha256']==current['dependencySha256']:
        return True
    scope=_normalized.get()
    return scope is not None and time.monotonic()<scope[0]

def _pins(path,pin,maximum):
    for parent in path.parents:
        s=parent.lstat()
        if parent.resolve(strict=True)!=parent or not stat.S_ISDIR(s.st_mode) or s.st_uid!=0 or s.st_mode&0o022:
            raise ValueError('Unprotected Q5 checker directory')
    fd=os.open(path, os.O_RDONLY|os.O_NOFOLLOW|os.O_NONBLOCK|os.O_CLOEXEC)
    with os.fdopen(fd,'rb') as stream:
        start=os.fstat(fd)
        identify=lambda s:(s.st_dev,s.st_ino,s.st_ctime_ns,s.st_size)
        if (not stat.S_ISREG(start.st_mode) or start.st_uid!=0 or start.st_mode&0o022 or start.st_nlink!=1
                or not 0<start.st_size<=maximum or identify(start)!=identify(path.lstat())):
            raise ValueError('Unexpected Q5 checker input')
        h=hashlib.sha256()
        while part:=stream.read(1<<20):
            h.update(part)
        original=identify(start)
        if h.hexdigest()!=pin or identify(os.fstat(fd))!=original or identify(path.lstat())!=original:
            raise ValueError('Q5 checker identity changed')
        return original

def _native_q5(scope,nonce,deadline):
    if os.getuid()!=0 or os.getgid()!=0 or os.uname().nodename!='pow-bitcoin-01':
        raise ValueError('Protected native Q5 source checker required')
    entry=Path(_Q5_ENTRY)
    files=((_NODE,_NODE_PIN,256<<20),(entry,_Q5_ENTRY_PIN,2<<20))
    before=[_pins(*f) for f in files]
    remaining=deadline-time.monotonic()
    if remaining<=0: raise ValueError('Q5 dependency window expired before execution')
    result=subprocess.run([str(_NODE),str(entry),'verify-q5-source-only',nonce,scope],
        stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,
        env={'PATH':'/usr/bin:/bin','HOME':'/root','LC_ALL':'C'},timeout=remaining,check=True)
    after=[(s.st_dev,s.st_ino,s.st_ctime_ns,s.st_size) for f,_,_ in files for s in (f.lstat(),)]
    if len(result.stdout)>8192 or after!=before:
        raise ValueError('Q5 verifier changed or returned unbounded evidence')
    return result.stdout

def _unique(fields):
    doc=dict(fields)
    if len(doc)!=len(fields): raise ValueError('Ambiguous Q5 native proof')
    return doc

@contextlib.contextmanager
def with_verified_q5_source(deadline,scope_sha256):
    if (not isinstance(scope_sha256,str) or not re.fullmatch(r'[a-f0-9]{64}',scope_sha256) or
            not isinstance(deadline,(float,int)) or not math.isfinite(deadline) or time.monotonic()>=deadline or
            not measured_engine_scope(_MEASURED,_CURRENT) or _normalized.get() is not None):
        raise ValueError('Missing exact bounded Q5 dependency scope')
    if _MEASURED['dependencySha256']==_CURRENT['dependencySha256']:
        yield
        return
    nonce=secrets.token_hex(32)
    try:
        raw=_native_q5(scope_sha256,nonce,deadline)
        observed=json.loads(raw,object_pairs_hook=_unique)
    except (OSError,subprocess.SubprocessError,UnicodeError,ValueError) as exc:
        raise ValueError('Native normalized dependency proof unavailable') from exc
    expected=dict(format='pow-amo-verified-q5-source-v1',priorSource=_MEASURED,currentSource=_CURRENT,
                  q5Sha256=_Q5,scopeSha256=scope_sha256,nonce=nonce)
    if observed!=expected or time.monotonic()>=deadline:
        raise ValueError('Normalized dependency proof is late or belongs to another source, scope or request')
    token=_normalized.set((deadline,scope_sha256))
    try:
        yield
    finally:
        _normalized.reset(token)
