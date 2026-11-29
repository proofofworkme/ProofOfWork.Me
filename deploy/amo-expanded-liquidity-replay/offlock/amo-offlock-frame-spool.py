"""Bounded detachable spool prototype: same-host files, no DB and no release authority."""
import ctypes
import errno
import gzip
import hashlib
import json
import os
import re
import secrets
import stat
import zlib
from pathlib import Path

FORMAT='pow-amo-detached-compressed-frame-v1'
MAX_RAW=128*1024**2
MAX_GZIP=MAX_RAW+1024**2
FLOOR_PERCENT=10
RECORD_MAX=8192
LIBC=ctypes.CDLL(None,use_errno=True)
def require(ok,msg):
    if not ok: raise ValueError(msg)
def digest(raw): return hashlib.sha256(raw).hexdigest()
def key(raw): return isinstance(raw,str) and re.fullmatch('[a-f0-9]{64}',raw) is not None
def bounds(meta):
    fields={'releaseId','height','blockHash','nativeSha256','nativeBytes','qualificationSha256','databaseIdentitySha256','sourceManifestSha256'}
    require(isinstance(meta,dict) and set(meta)==fields,'Exact frame identity required')
    require(isinstance(meta['releaseId'],str) and re.fullmatch('[a-f0-9]{12}-[0-9]{8}T[0-9]{6}Z',meta['releaseId']) is not None
        and type(meta['height']) is int and 977230<=meta['height']<=2147483647
        and type(meta['nativeBytes']) is int and 2<=meta['nativeBytes']<=MAX_RAW
        and all(key(meta[k]) for k in fields-{'releaseId','height','nativeBytes'}),'Bad frame identity')
    return f"{meta['height']}-{meta['blockHash']}"
def directory(p):
    p=Path(p)
    require(p.is_absolute() and p.resolve(strict=True)==p,'Noncanonical spool directory')
    fd=os.open(p,os.O_RDONLY|os.O_DIRECTORY|os.O_NOFOLLOW)
    s=os.fstat(fd)
    try:
        require(s.st_uid==os.getuid() and s.st_gid==os.getgid() and stat.S_IMODE(s.st_mode)==0o700
             and (s.st_dev,s.st_ino)==(p.lstat().st_dev,p.lstat().st_ino),'Unprotected spool directory')
    except Exception:
        os.close(fd);raise
    return fd
def read(fd,n,lim):
    with os.fdopen(os.open(n,os.O_RDONLY|os.O_NOFOLLOW|os.O_NONBLOCK,dir_fd=fd),'rb') as stream:
        a=os.fstat(stream.fileno())
        require(stat.S_ISREG(a.st_mode) and a.st_uid==os.getuid() and a.st_gid==os.getgid() and a.st_nlink==1
                and stat.S_IMODE(a.st_mode)==0o600 and 0<a.st_size<=lim,'Unprotected frame input')
        raw=stream.read(lim+1)
        b=os.fstat(stream.fileno()); c=os.stat(n,dir_fd=fd,follow_symlinks=False)
        require(len(raw)==a.st_size and a.st_ctime_ns==b.st_ctime_ns==c.st_ctime_ns
                and a.st_ino==b.st_ino==c.st_ino and a.st_dev==b.st_dev==c.st_dev,'Frame changed during verification')
        return raw,a.st_blocks*512
def maybe(fd,n,lim):
    try:return read(fd,n,lim)
    except FileNotFoundError:return None
def atomic_create(fd,name,raw):
    tmp='.new-'+secrets.token_hex(16)
    opened=os.open(tmp,os.O_WRONLY|os.O_CREAT|os.O_EXCL|os.O_NOFOLLOW,0o600,dir_fd=fd)
    try:
        with os.fdopen(opened,'wb') as f:
            f.write(raw);f.flush();os.fchmod(f.fileno(),0o600);os.fsync(f.fileno())
        ret=LIBC.renameat2(fd,os.fsencode(tmp),fd,os.fsencode(name),1) # RENAME_NOREPLACE
        if ret:
            code=ctypes.get_errno()
            if code==errno.EEXIST:raise FileExistsError(code,'Detached frame already exists')
            raise OSError(code,'Atomic no-overwrite admission unavailable')
        os.fsync(fd)
    finally:
        try:os.unlink(tmp,dir_fd=fd)
        except FileNotFoundError:pass
def raw_identity(packed,meta):
    dec=zlib.decompressobj(31)
    raw=dec.decompress(packed,meta['nativeBytes']+1)
    require(dec.eof and not dec.unused_data and not dec.unconsumed_tail
          and len(raw)==meta['nativeBytes'] and digest(raw)==meta['nativeSha256'],'Spool native digest or length differs')
def frame_receipt(meta,blob,allocated):
    return {**meta,'format':FORMAT,'compressedBytes':len(blob),'compressedSha256':digest(blob),
            'allocatedBytes':allocated,'publicationAuthority':False}
def encode(doc):
    return (json.dumps(doc,sort_keys=True,separators=(',',':'))+'\n').encode()
def spool_frame(directory_path,meta,raw=None,additional_reservation=64*1024**2):
    """Write one exact wire frame or reconcile an interrupted frame/receipt pair.
    The caller must separately authorize the filesystem scope and independently attest the wire.
    """
    require(type(additional_reservation) is int and 64*1024**2<=additional_reservation<=8*1024**3,'Bad incremental reserve')
    name=bounds(meta)
    frm=name+'.jsonb.gz'
    rec=name+'.seal.json'
    fd=directory(directory_path)
    try:
        old=maybe(fd,frm,MAX_GZIP)
        receipt=maybe(fd,rec,RECORD_MAX)
        require(not (old is None and receipt is not None),'Receipt without exact frame')
        if raw is not None:
            require(isinstance(raw,bytes) and len(raw)==meta['nativeBytes'] and digest(raw)==meta['nativeSha256'],'Rejected unqualified input bytes')
        if old is None:
            require(raw is not None,'No qualified frame to stage')
            packed=gzip.compress(raw,compresslevel=3,mtime=0)
            require(len(packed)<=MAX_GZIP,'Compressed frame exceeds cap')
            fs=os.fstatvfs(fd)
            floor=(fs.f_blocks*fs.f_frsize+FLOOR_PERCENT-1)//FLOOR_PERCENT
            require(fs.f_bavail*fs.f_frsize>=floor+additional_reservation+len(packed)+RECORD_MAX and fs.f_favail>=130,
                'Insufficient actual space or inodes for a frame')
            atomic_create(fd,frm,packed)
            old=read(fd,frm,MAX_GZIP)
            require(old[0]==packed,'Atomic frame validation differs')
        packed,allocated=old
        raw_identity(packed,meta)
        expected=frame_receipt(meta,packed,allocated)
        expected_bytes=encode(expected)
        if receipt is None:
            atomic_create(fd,rec,expected_bytes)
            receipt=read(fd,rec,RECORD_MAX)
        require(receipt[0]==expected_bytes,'Stale or altered frame receipt')
        return expected|{'receiptSha256':digest(expected_bytes)}
    finally:
        os.close(fd)
