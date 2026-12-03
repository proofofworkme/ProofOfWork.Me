"""Read held rows lazily after the exact candidate Node codec has authenticated this file.

The parent provides immutable bytes read from protected custody and its independent SHA-256.
This module has no launcher, database, filesystem output, or admission operation.
"""
import hashlib
import runpy
from pathlib import Path
MAX_BLOCKS = runpy.run_path(str(Path(__file__).resolve().parents[2] / 'replay_policy.py'))['MAX_BLOCKS']
import json
import math
import struct
import subprocess
import time
import zlib
from collections.abc import Sequence

MIB = 1 << 20
MAX_HEADER_BYTES = 2 * 1024 ** 2
MAGIC = b'POWAMOQS'
VERIFY = """
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,join} from 'node:path';
const sha=b=>createHash('sha256').update(b).digest('hex');
const [file,sourcePin,filePin,policySourcePin,policyBytesPin]=process.argv.slice(1);
const size=fs.statSync(file).size;
if(size<1||size>2*1024**2)throw Error('codec source size');
const src=fs.readFileSync(file);
if(src.length!==size||sha(src)!==sourcePin)throw Error('codec identity');
const directory=dirname(file);
const policySource=fs.readFileSync(join(directory,'resource-policy.mjs'));
const policyBytes=fs.readFileSync(join(directory,'limits.json'));
if(policySource.length>2*1024**2||policyBytes.length>4096||sha(policySource)!==policySourcePin||sha(policyBytes)!==policyBytesPin)
 throw Error('codec policy identity');
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('codec dependency source shape');return s.replace(a,()=>b);};
const resource=once(policySource.toString('utf8'),'readFileSync(new URL("./limits.json", import.meta.url), "utf8")',JSON.stringify(policyBytes.toString('utf8')));
const resourceUrl='data:text/javascript;base64,'+Buffer.from(resource).toString('base64');
const code=once(src.toString('utf8'),'from "./resource-policy.mjs"','from '+JSON.stringify(resourceUrl));
const codec=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const bytes=fs.readFileSync(0);
if(bytes.length>128*1024**2||sha(bytes)!==filePin)throw Error('receipt identity');
const q=codec.decodeSegmentedQualification(bytes);
if(q.format!=='work-amo-held-rollback-evidence-v1'||q.rollbackOnly!==true||q.qualified!==false||
   q.publishAdmission!==false||q.publicationAuthority!==false)throw Error('distinct held scope required');
const header=Object.fromEntries(Object.keys(q).filter(k=>k!=='blocks').map(k=>[k,q[k]]));
process.stdout.write(JSON.stringify({filePin,sourcePin,policySourcePin,policyBytesPin,count:q.blocks.length,header}));
"""

def require(value, reason):
    if not value:
        raise ValueError(reason)

def sha(raw):
    return hashlib.sha256(raw).hexdigest()

class Rows(Sequence):
    """All slices are views. Only the requested original row is inflated into Python objects."""
    def __init__(self, data, descriptors, indices, logical_bytes):
        self.logical_bytes=logical_bytes
        self._data = data
        self._rows = descriptors
        self._indices = indices

    def __len__(self):
        return len(self._indices)

    def __getitem__(self, idx):
        if isinstance(idx, slice):
            return Rows(self._data, self._rows, self._indices[idx], self.logical_bytes)
        length, row_hash, pieces = self._rows[self._indices[idx]]
        raw = bytearray()
        for pos, packed_size in pieces:
            expected = min(16*MIB, length-len(raw))
            inflate = zlib.decompressobj(-zlib.MAX_WBITS)
            piece = inflate.decompress(self._data[pos:pos+packed_size], expected+1)
            require(len(piece)==expected and inflate.eof and not inflate.unused_data and not inflate.unconsumed_tail,
                    'Wrong bounded held piece')
            raw.extend(piece)
        require(len(raw)==length and hashlib.sha256(raw).digest()==row_hash, 'Held row digest changed')
        return json.loads(raw)

def read_held(raw, pin, fallback, *, node, codec, codec_sha256, policy_source_sha256, policy_bytes_sha256, deadline):
    require(type(raw) is bytes and 0 < len(raw) <= 128*MIB and sha(raw)==pin, 'Held input pin or bound differs')
    require(math.isfinite(deadline) and time.monotonic()<deadline, 'Held read deadline expired')
    if not raw.startswith(MAGIC):
        return fallback(raw)
    try:
        run = subprocess.run([node,'--input-type=module','-e',VERIFY,'--',str(codec),codec_sha256,pin,policy_source_sha256,policy_bytes_sha256],
                             input=raw,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,
                             env={'PATH':'/usr/bin:/bin','LC_ALL':'C'},check=True,
                             timeout=deadline-time.monotonic())
    except (OSError,subprocess.SubprocessError) as exc:
        raise ValueError('Official held codec refused or exceeded deadline') from exc
    require(0<len(run.stdout)<=MAX_HEADER_BYTES+512 and time.monotonic()<deadline,'Invalid or late held metadata')
    verified=json.loads(run.stdout)
    require(verified['filePin']==pin and verified['sourcePin']==codec_sha256 and
            verified['policySourcePin']==policy_source_sha256 and verified['policyBytesPin']==policy_bytes_sha256 and
            type(verified['count']) is int and 1<=verified['count']<=MAX_BLOCKS,'Held verification binding differs')
    view=memoryview(raw)
    def u32(pos):
        require(pos+4<=len(raw), 'Truncated held frame descriptor')
        return struct.unpack_from('>I',raw,pos)[0]
    require(raw[:9]==MAGIC+b'\x01', 'Unsupported held frame version')
    size=u32(9);pos=45+size
    require(0<size<=MAX_HEADER_BYTES and pos<=len(raw),'Invalid held metadata bound')
    logical=json.loads(raw[45:pos])['logical']
    require(type(logical) is int and 0<logical<=192*MIB,'Invalid checked expanded length')
    rows=[]
    for _ in range(verified['count']):
        length=u32(pos)
        require(0<length<=128*MIB and pos+36<=len(raw),'Unbounded held row')
        row_hash=raw[pos+4:pos+36]
        pos+=36
        pieces=[]
        for _ in range(0,length,16*MIB):
            size=u32(pos)
            pos+=4
            require(0<size<=16*MIB+65536 and pos+size<=len(raw),'Unbounded held compressed piece')
            pieces.append((pos,size))
            pos+=size
        rows.append((length,row_hash,tuple(pieces)))
    require(pos==len(raw) and time.monotonic()<deadline,'Held index trailing bytes or deadline')
    return dict(verified['header'],blocks=Rows(view,tuple(rows),range(len(rows)),logical))
