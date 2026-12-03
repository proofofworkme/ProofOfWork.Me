"""Lazy production rows after a separate actual official native inspection.

POWAMOPA alone is insufficient: the native child reopens protected bytes, source,
original owner, hold and producer terminal before returning this header.
"""
import hashlib
import json
import math
import os
from pathlib import Path
import re
import stat
import struct
import subprocess
import time
import zlib
from collections.abc import Sequence

MIB=1024**2
MAX_HEADER_BYTES=2 * 1024 ** 2
MAGIC=b'POWAMOPA'
MAX_BLOCKS=2048


def need(ok,why):
    if not ok:raise ValueError(why)


def sha(raw):return hashlib.sha256(raw).hexdigest()


class Rows(Sequence):
    def __init__(self,data,descriptors,indices,logical_bytes):
        self._data,self._rows,self._indices,self.logical_bytes=data,descriptors,indices,logical_bytes
    def __len__(self):return len(self._indices)
    def __getitem__(self,index):
        if isinstance(index,slice):return Rows(self._data,self._rows,self._indices[index],self.logical_bytes)
        length,digest,pieces=self._rows[self._indices[index]];raw=bytearray()
        for pos,size in pieces:
            expected=min(16*MIB,length-len(raw));inflate=zlib.decompressobj(-zlib.MAX_WBITS)
            part=inflate.decompress(self._data[pos:pos+size],expected+1)
            need(len(part)==expected and inflate.eof and not inflate.unused_data and not inflate.unconsumed_tail,
                 'Production row compression differs')
            raw.extend(part)
        need(len(raw)==length and hashlib.sha256(raw).digest()==digest,'Production row SHA changed')
        return json.loads(raw)


def indexed_rows(raw,verified,pin):
    need(type(raw) is bytes and 0<len(raw)<=128*MIB and sha(raw)==pin and raw[:9]==MAGIC+b'\x01'
         and type(verified) is dict and set(verified)=={'phase','format','filePin','count','header','publicationAuthority'}
         and verified['phase']=='production-inspection-complete' and verified['format']=='pow-amo-production-inspection-v1' and verified['filePin']==pin
         and verified['publicationAuthority'] is False and type(verified['count']) is int and 797<=verified['count']<=MAX_BLOCKS,
         'Official production inspection and bounded distinct wire required')
    header=verified['header']
    need(header['format']=='work-amo-production-qualification-v1' and header['qualified'] is True
         and header['publicationAuthority'] is False and 'blocks' not in header
         and 'rollbackOnly' not in header and 'publishAdmission' not in header,
         'Production inspection cannot promote rehearsal evidence')
    def u32(pos):
        need(pos+4<=len(raw),'Truncated production row descriptor')
        return struct.unpack_from('>I',raw,pos)[0]
    size=u32(9);pos=45+size
    need(0<size<=MAX_HEADER_BYTES and pos<=len(raw),'Truncated or unbounded production wire header')
    logical=json.loads(raw[45:pos])['logical']
    need(type(logical) is int and 0<logical<=192*MIB,'Expanded production receipt exceeds bound')
    rows=[]
    for _ in range(verified['count']):
        length=u32(pos);need(0<length<=128*MIB and pos+36<=len(raw),'Unbounded production row')
        digest=raw[pos+4:pos+36];pos+=36;pieces=[]
        for _ in range(0,length,16*MIB):
            size=u32(pos);pos+=4
            need(0<size<=16*MIB+65536 and pos+size<=len(raw),'Unbounded production piece')
            pieces.append((pos,size));pos+=size
        rows.append((length,digest,tuple(pieces)))
    need(pos==len(raw),'Production wire has trailing or missing rows')
    return dict(header,blocks=Rows(memoryview(raw),tuple(rows),range(len(rows)),logical))


def read_production(raw,pin,*,node,inspect_entry,inspect_sha256,owner_invocation,deadline,guard):
    need(type(raw) is bytes and raw.startswith(MAGIC) and len(raw)<=128*MIB and sha(raw)==pin
         and re.fullmatch('[a-f0-9]{32}',owner_invocation) and re.fullmatch('[a-f0-9]{64}',inspect_sha256)
         and math.isfinite(deadline) and deadline>time.monotonic() and callable(guard) and guard() is True,
         'Exact production reader identity, wire, owner and finite deadline required')
    entry=Path(inspect_entry)
    for parent in entry.parents:
        st=parent.lstat();need(parent.resolve(strict=True)==parent and stat.S_ISDIR(st.st_mode) and
                              st.st_uid==0 and not st.st_mode&0o022,'Unprotected production inspector ancestor')
    with os.fdopen(os.open(entry,os.O_RDONLY|os.O_NOFOLLOW|os.O_NONBLOCK),'rb') as stream:
        first=os.fstat(stream.fileno());code=stream.read(2*MIB+1)
        need(stat.S_ISREG(first.st_mode) and first.st_uid==first.st_gid==0 and first.st_nlink==1
             and stat.S_IMODE(first.st_mode)==0o600 and 0<len(code)==first.st_size<=2*MIB and sha(code)==inspect_sha256
             and first==os.fstat(stream.fileno())==entry.lstat(),'Actual production inspector source changed')
    result=subprocess.run([node,str(entry),owner_invocation,pin],stdin=subprocess.DEVNULL,
        stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,check=True,timeout=min(60,deadline-time.monotonic()),
        env={'PATH':'/usr/bin:/bin','LC_ALL':'C'})
    need(0<len(result.stdout)<=MAX_HEADER_BYTES+512 and guard() is True and time.monotonic()<deadline,
         'Production inspection failed to return inside original owner interval')
    return indexed_rows(raw,json.loads(result.stdout),pin)
