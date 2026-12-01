"""Read the immutable original eight cold jobs in an isolated interpreter.

The same original read-only verifier used by the retained held reader reopens
its source, physical files, replay receipts and PID 1 clocks. No idle-only launch
entry is invoked and no original module or receipt is changed.
"""
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import sys
import time
from types import ModuleType
from bundle_binding import BINDING

ROOT=Path('/var/lib/proofofwork/amo-standby/native-replay-e60f04e4-20261129')
ENTRY=ROOT/'private-lineage-e60-v1/native.py'
ENTRY_SHA='bb3d82b10017e41158fa1222aa2c20df995783a1b8c40e0a63d2ca9d5c353175'
RUNTIME='13c3024d2ca60cfe6c2619f19ece83885e253fb6e6b89e49968ac583fe6aab7e'
REQUEST='39172d96bcec85bf04f158839bf44cee36d1761287751585d11002dc15117652'
MIXED='664ecaf0178d89a075f9c393560a9182930b27a5cdc002a2316ffca056aea150'
OLD_ENTRY='0f4ebacdfdadc8703aee07b11e08c0de9e748cc7beb0d6598b3755987fd9f6d3'
OLD_RUNTIME='fb943b11e5fca4f88824d97dacee4c5a3d2148a9fd3b0cef739194ee120e9d9c'

def need(ok,why):
    if not ok:raise ValueError(why)
def sha(raw):return hashlib.sha256(raw).hexdigest()
def protected(path,maximum,pin):
    for parent in path.parents:
        st=parent.lstat()
        need(parent.resolve(strict=True)==parent and stat.S_ISDIR(st.st_mode) and st.st_uid==st.st_gid==0 and not st.st_mode&0o022,
             'Original historical source parent custody changed')
    with os.fdopen(os.open(path,os.O_RDONLY|os.O_NOFOLLOW|os.O_NOATIME|os.O_NONBLOCK),'rb') as stream:
        st=os.fstat(stream.fileno())
        need(stat.S_ISREG(st.st_mode) and (st.st_uid,st.st_gid,st.st_nlink,stat.S_IMODE(st.st_mode))==(0,0,1,0o600) and
             0<st.st_size<=maximum,'Original historical source custody differs')
        raw=stream.read(maximum+1)
        need(len(raw)==st.st_size and sha(raw)==pin and st==os.fstat(stream.fileno())==path.lstat(),'Original historical source digest changed')
        return raw

def original():
    raw=protected(ENTRY,256*1024,ENTRY_SHA)
    module=ModuleType('retained_historical_native');module.__file__=str(ENTRY)
    exec(compile(raw,str(ENTRY),'exec'),vars(module))
    def inventory():
        inv=module.protected(ENTRY.parent/'RUNTIME.sha256',8192)
        need(sha(inv)==RUNTIME and set(p.name for p in ENTRY.parent.iterdir())=={'RUNTIME.sha256','native.py','mixed.py'},
             'Original retained native inventory changed')
        need(inv==b''.join((sha(module.protected(ENTRY.parent/name,256*1024))+'  '+name+'\n').encode() for name in ('mixed.py','native.py')),
             'Original retained native member bytes changed')
    inventory();return module,inventory

def read(deadline):
    need(0<deadline-time.monotonic()<=900 and os.getuid()==os.geteuid()==os.getgid()==os.getegid()==0 and
         os.uname().nodename=='pow-bitcoin-01' and sys.executable=='/usr/bin/python3' and sys.flags.isolated and sys.flags.dont_write_bytecode and
         Path(__file__)==Path(BINDING.get('packageRoot',str(Path(BINDING['nativeRoot'])/'private-current-admission-v1')))/'historical_reader.py' and
         Path('/proc/sys/kernel/random/boot_id').read_text().strip().replace('-','')==BINDING['bootId'],
         'Exact bounded current historical reader process required')
    native,inventory=original()
    mixed=native.module(ENTRY.parent/'mixed.py',MIXED)
    dry=native.module(native.OLD/'review_entry.py',OLD_ENTRY)
    old=dry.Native(OLD_RUNTIME)
    path=ROOT/('private-lineage-request-'+REQUEST+'.json')
    raw=native.protected(path,65536);request=native.strict(raw)
    need(sha(raw)==REQUEST and raw==mixed.canon(request)+b'\n' and request['candidateWal']==[] and
         request['tip']['height']==978118 and request['sourceBinding']==native.PROFILE['sourceBinding'],
         'Original historical selection changed')
    review=mixed.review_wal_prefix(request,old,None,native.PROFILE['sourceBinding'],deadline)
    need(review['tip']==request['tip'] and review['publicationAuthority'] is False,'Original historical review has wrong scope')
    custody=old.modules[0];terminals={}
    for reference,record in zip(request['legacyWal'],review['segments'],strict=True):
        need(time.monotonic()<deadline,'Historical physical reopen deadline expired')
        plan=custody.read_plan(reference['planSha256'])
        authority=old.bridge.open_authority() if reference['planSha256']==mixed.DS105B else custody.reopen_authority(reference['planSha256'],mixed.V3)
        proof=mixed.disk_proof(authority,reference,plan)
        need(proof['invocationId']==record['diskInvocationId'] and proof['receiptSha256']==record['walReceiptSha256'],
             'Original physical proof changed after full replay verification')
        manager=native.strict(authority.read('manager'))
        need(manager['_BOOT_ID']==proof['bootId'] and manager['INVOCATION_ID']==proof['invocationId'] and manager['_PID']=='1',
             'Original physical terminal identity changed')
        terminals[proof['invocationId']]={'bootId':proof['bootId'],'proofSha256':sha(mixed.canon(proof)),
             'managerSha256':proof['managerSha256'],'applicationSha256':proof['applicationSha256']}
    source=old.modules[1];stock=source.stock;frame=stock.frame
    replays=stock.io.Replays(stock.io.protected);wires=[];row_pins=[];envelope=None;previous=frame.ANCHOR_HASH
    for name in ('859','873','875'):
        q=replays[name]
        if envelope is None:envelope={k:q[k] for k in ('sourceBinding','databaseIdentity','declaration','anchor')}
        for row in q['blocks']:
            need(row['height']==frame.ANCHOR+len(wires)+1 and row['previousBlockHash']==previous,'Original historical native prefix is discontinuous')
            previous=row['hash'];wires.append(row['newNativeBytes']);row_pins.append(frame.digest(row))
        frame.check_replay(name,q,envelope,row_pins)
    need(len(wires)==875 and previous==frame.expected_tip('875')['hash'],'Original complete875 prefix differs')
    for name in ('q1','q2','q5','833','835'):frame.check_replay(name,replays[name],envelope,row_pins)
    sizes={b:sum(wires[a:b]) for a,b in zip((0,*frame.COVER[:-1]),frame.COVER,strict=True)}
    jobs=stock.io.NativeJournals(source.roster.historical_launch,stock.measurement.PHASES,deadline)
    measurements=stock.measurement.verify_measurements(jobs,replays.pins,sizes)
    need(measurements['comparatorWireBytes']==sum(wires[796-128:796]),'Original comparator wire scope differs')
    old.reaffirm_runtime();inventory()
    need(native.protected(path,65536)==raw and time.monotonic()<deadline,'Original selection or bounded deadline changed')
    return {'review':review,'physicalTerminals':terminals,'historicalMeasurements':measurements,'historicalRowsSha256':row_pins}

if __name__=='__main__':
    try:
        need(len(sys.argv)==2 and re.fullmatch('[1-9][0-9]{0,19}',sys.argv[1]),'Exact historical deadline required')
        print(json.dumps(read(int(sys.argv[1])/1e9),sort_keys=True,separators=(',',':'),ensure_ascii=True,allow_nan=False))
    except Exception:
        print('Original physical history readback refused',file=sys.stderr);sys.exit(78)
