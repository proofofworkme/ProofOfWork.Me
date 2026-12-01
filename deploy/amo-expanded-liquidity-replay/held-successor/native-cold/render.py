"""Render the current cold adapter around the exact retained split physical kernel.

Rendering grants no execution, measurement, qualification or publication authority.
Historical receipts retain their original source identity and independent verifier.
"""
import ast
import hashlib
import json
import re
import runpy
from pathlib import Path
HERE=Path(__file__).resolve().parent
POLICY=runpy.run_path(str(HERE.parent.parent/'replay_policy.py'))['POLICY']
OLD_N='/var/lib/proofofwork/amo-standby/native-replay-e60f04e4-20261129'
OLD_RELEASE='e60f04e4980d-20261129T232248Z'
OLD_PACKAGE='private-disk-e60-split-v2'
RETAINED_INVENTORY='deea66848fec2278f7f45f5bc325c3449c7d093ad6afb1e6c370c0247549d981'
FIELDS={'sourceCommit','sourceTree','baselineCommit','sourceManifestSha256','dependencySha256','baselineSourceSha256','candidateSourceSha256'}
def need(ok,message):
    if not ok:raise ValueError(message)
def sha(raw):return hashlib.sha256(raw).hexdigest()
def inventory(files):return ''.join(sha(raw)+'  '+name+'\n' for name,raw in sorted(files.items())).encode()
def canonical(value):return (json.dumps(value,sort_keys=True,separators=(',',':'),ensure_ascii=True,allow_nan=False)+'\n').encode()
def replace(text,old,new,count=1):
    need(text.count(old)==count,'Reviewed cold source anchor differs: '+old[:60]);return text.replace(old,new)
def source_binding(value):
    need(type(value) is dict and set(value)==FIELDS and all(type(v) is str and re.fullmatch('[a-f0-9]{'+str(40 if k.endswith('Commit') or k=='sourceTree' else 64)+'}',v) for k,v in value.items()),'Exact current seven-field source required')
    need(value['baselineCommit']=='2084747c3f8c2a9928b0698254641b312edf1d1d' and value['baselineSourceSha256']!=value['candidateSourceSha256'],'Current cold baseline differs')
    return value

def render(retained_package,*,source,release_id,manifest_bytes,boot_id,provider_binding_bytes):
    source_binding(source)
    need(type(release_id) is str and re.fullmatch(source['sourceCommit'][:12]+r'-[0-9]{8}T[0-9]{6}Z',release_id),'Current release identity differs')
    need(type(boot_id) is str and re.fullmatch('[a-f0-9]{32}',boot_id) and int(boot_id,16)>0,'Observed boot required')
    need(type(manifest_bytes) is bytes and 0<len(manifest_bytes)<=2*1024**2 and sha(manifest_bytes)==source['sourceManifestSha256'],'Current committed manifest digest differs')
    manifest=json.loads(manifest_bytes)
    need(manifest.get('sourceCommit')==source['sourceCommit'] and manifest.get('sourceTree')==source['sourceTree'],'Current committed source differs')
    need(type(provider_binding_bytes) is bytes and 0<len(provider_binding_bytes)<=65536,'Exact current provider binding required')
    binding=json.loads(provider_binding_bytes)
    need(provider_binding_bytes==canonical(binding) and set(binding)=={'format','sourceBinding','releaseId','nativeRoot','bootId','entrySha256','prefix','publicationAuthority'} and
         binding['format']=='pow-amo-current-native-provider-v1' and binding['sourceBinding']==source and binding['releaseId']==release_id and
         binding['bootId']==boot_id and binding['publicationAuthority'] is False and re.fullmatch('[a-f0-9]{64}',binding['entrySha256']),
         'Current private provider binding differs')
    native='/var/lib/proofofwork/amo-standby/native-replay-'+source['sourceCommit'][:8]+'-'+release_id.split('-')[1][:8]
    need(binding['nativeRoot']==native,'Current provider namespace differs')
    relative='deploy/amo-expanded-liquidity-replay/held-successor/native-provider/replay.mjs'
    need(manifest.get('verifier',{}).get(relative)==binding['entrySha256'],'Current provider absent from reviewed committed source')
    # Read the already installed original source only on the VPS. Its exact
    # reviewed inventory authenticates every source member; no source archive,
    # historical receipt payload, or historical identity is re-exported.
    retained=Path(retained_package)
    need(retained==Path(OLD_N)/OLD_PACKAGE and retained.resolve(strict=True)==retained,'Exact retained cold source required')
    for directory in (retained,*retained.parents):
        st=directory.lstat();need(directory.is_dir() and st.st_uid==st.st_gid==0 and not st.st_mode&0o022,'Retained source parent custody changed')
    original_inventory=(retained/'RUNTIME.sha256').read_bytes()
    need(sha(original_inventory)==RETAINED_INVENTORY,'Retained source inventory changed')
    files={}
    for row in original_inventory.splitlines(keepends=True):
        match=re.fullmatch(rb'([a-f0-9]{64})  ([a-z][a-z0-9_]+\.(?:py|mjs))\n',row)
        need(match is not None,'Retained source inventory row differs')
        digest,name=(x.decode() for x in match.groups());file=retained/name;st=file.lstat()
        need(file.is_file() and not file.is_symlink() and st.st_uid==st.st_gid==0 and st.st_nlink==1 and st.st_mode&0o7777==0o600 and 0<st.st_size<=256*1024 and name not in files,'Retained source member custody changed')
        raw=file.read_bytes();need(len(raw)==st.st_size and sha(raw)==digest,'Retained source member changed');files[name]=raw
    need(len(files)==13 and inventory(files)==original_inventory and {p.name for p in retained.iterdir()}==set(files)|{'RUNTIME.sha256'},'Retained source roster changed')
    profile={};exec(compile(files['candidate_profile.py'],'<original-profile>','exec'),{'__builtins__':{}},profile)
    need(profile['N']==OLD_N and profile['RELEASE']==OLD_RELEASE,'Retained source identity differs')
    split_profile=profile
    short=source['sourceCommit'][:8];last=POLICY['anchorHeight']+POLICY['maxReplayBlocks']
    # Change only the current producer namespace. Fixed original source readers
    # retain their historical roots and exact recorded identities.
    for name in ('disk_custody.py','disk_entry.py','disk_launcher.py','disk_peer.py','disk_worker.py','wal_suffix.py','client.py'):
        text=files[name].decode()
        for old,new in ((OLD_N,native),(OLD_PACKAGE,'private-current-cold-v1'),
                        ('private-disk-e60-split-custody-v2','private-current-cold-custody-v1'),
                        ('private-disk-e60-split-requests-v2','private-current-cold-requests-v1'),
                        ('-split-e60f04e4-','-current-'+short+'-')):
            text=text.replace(old,new)
        if name in ('disk_entry.py','disk_launcher.py'):
            text=replace(text,'2427bc349e43459ebbeb93663786db66',boot_id)
        if name=='wal_suffix.py':
            text=replace(text,"START, LAST = 978104, 978253",'START, LAST = 978104, '+str(last))
            text=replace(text,source_binding(profile['SOURCE'])['sourceManifestSha256'],source['sourceManifestSha256'])
            need(POLICY['maxNativeFrameBytes']==128*1024**2,'Reviewed cold native frame policy changed')
            text=replace(text,'bounded(b[k],64*M)',"bounded(b[k],128*M)")
            text=replace(text,'1<=len(rows)<=21','1<=len(rows)<=16')
        if name=='disk_peer.py':
            text=replace(text,"'hot': 4*(64*M+32)+64, 'controls': 8*(96*M+128)+64","'hot': 4*(128*M+32)+64, 'controls': 8*(160*M+128)+64")
        files[name]=text.encode()
    # Native reads keep the original real postgres peer and exact SQL, with
    # session-only zero-spill and memory/parallel bounds for this current source.
    peer_old=b"OPTS = '-c default_transaction_read_only=on -c search_path=pg_catalog -c lock_timeout=1000 -c statement_timeout=22000'"
    peer_new=b"OPTS = '-c default_transaction_read_only=on -c temp_file_limit=0 -c work_mem=65536 -c max_parallel_workers_per_gather=0 -c search_path=pg_catalog -c lock_timeout=1000 -c statement_timeout=22000'"
    need(files['disk_source_peer.py'].count(peer_old)==1,'Original cold peer option source differs')
    files['disk_source_peer.py']=files['disk_source_peer.py'].replace(peer_old,peer_new)
    # The old suffix wire SQL is valid for the complete prepared prefix, but its
    # historical lower guard excluded early frames. Render a separately pinned
    # current reader; never edit or reinterpret the historical installed file.
    wire=Path('/var/lib/proofofwork/amo-standby/native-replay-eb1c7b45-20261129/private-moving-suffix-tools-v1/wal_suffix_wire.py')
    for directory in wire.parents:
        st=directory.lstat();need(directory.resolve(strict=True)==directory and directory.is_dir() and st.st_uid==0 and not st.st_mode&0o022,'Original native wire parent changed')
    st=wire.lstat();raw=wire.read_bytes()
    need(wire.resolve(strict=True)==wire and wire.is_file() and st==wire.lstat() and st.st_uid==st.st_gid==0 and
         st.st_nlink==1 and st.st_mode&0o7777==0o600 and 0<len(raw)<=65536 and
         sha(raw)=='f6f32ad4dfde2d08e43e8c1d7a7b3f3f87370e2a5788486f3e181c126849147c','Original native wire source changed')
    text=replace(raw.decode(),"START+1-127<=row['height']","977230<=row['height']")
    need(POLICY['anchorHeight']==977229,'Current native wire anchor changed')
    files['current_source_wire.py']=text.encode()
    files['disk_source_peer.py']=replace(files['disk_source_peer.py'].decode(),'import wal_suffix_wire as wire','import current_source_wire as wire').encode()
    wal_sha=sha(files['wal_suffix.py'])
    kernel_sha=sha(inventory({'wal_suffix.py':files['wal_suffix.py'],'original_canonical.py':files['original_canonical.py'],
                              'disk_source_peer.py':files['disk_source_peer.py'],'current_source_wire.py':files['current_source_wire.py'],'provider-binding.json':provider_binding_bytes}))
    current={'N':native,'RELEASE':release_id,'SOURCE':source,'BOOT':boot_id,'LAST':last,'REPLAY_RUNTIME':kernel_sha,
             'PROVIDER_ENTRY':'/opt/proofofwork-api-stage-'+release_id+'/'+relative,
             'PROVIDER_BINDING':native+'/private-current-provider-v1/binding.json','PROVIDER_BINDING_SHA256':sha(provider_binding_bytes),
             'REPLAY_ENTRY':binding['entrySha256'],'WAL_PRODUCER':wal_sha}
    files['candidate_profile.py']=''.join(k+'='+repr(v)+'\n' for k,v in current.items()).encode()
    custody=files['disk_custody.py'].decode()
    custody=replace(custody,profile['SOURCE']['sourceManifestSha256'],source['sourceManifestSha256'])
    custody=replace(custody,split_profile['REPLAY_RUNTIME'],kernel_sha)
    custody=replace(custody,split_profile['WAL_PRODUCER'],wal_sha)
    custody=replace(custody,'proofofwork-release-backups/amo-expanded-'+OLD_RELEASE+'-scoped','proofofwork-amo-private-custody/'+release_id)
    files['disk_custody.py']=custody.encode()
    files['disk_plan.py']=(HERE/'plan.py').read_bytes()
    files['disk_split.py']=(HERE/'split.py').read_bytes()
    files['disk_source.py']=(HERE/'source_slice.py').read_bytes()
    files['chunk_source.py']=(HERE/'chunk_source.py').read_bytes()
    files['chunk_observer.py']=(HERE/'chunk_observer.py').read_bytes()
    catalog=(HERE.parent/'native-admission/chunk-catalog.sql').read_text().strip()
    need(catalog and ';' not in '\n'.join(line for line in catalog.splitlines() if not line.lstrip().startswith('--')) and len(catalog.encode())<=32768,'Fixed shared chunk catalog SQL differs')
    files['chunk_catalog.py']=('SQL = '+repr(catalog)+'\n').encode()
    text=files['disk_entry.py'].decode()
    start=text.index('MEMBERS=frozenset(');end=text.index('\nHEX =',start)
    text=text[:start]+'MEMBERS=frozenset('+repr(sorted(files))+')'+text[end:]
    text=replace(text,'    action=argv[0]', '''    action=argv[0]
    if action=='selection':
        need(len(argv)==4 and all(HEX.fullmatch(v) for v in argv[1:]),'Exact cold selection pins required')
        pin,key,selected=argv[1:]
        p=plan.validate(custody.read_plan(key),pin)
        return disk_split.completed_selection(p,key,selected,source,custody,wal,now()+840)''')
    text=replace(text,"argv[0] in ('launch','plan','worker','inspect')","argv[0] in ('launch','plan','worker','inspect','selection')")
    text=replace(text,"argv[1] if argv[0] in ('launch','plan') else argv[2]","argv[1] if argv[0] in ('launch','plan','selection') else argv[2]")
    files['disk_entry.py']=text.encode()
    for name,raw in files.items():
        need(len(raw)<=256*1024,'Current cold source member exceeds guard')
        if name.endswith('.py'):ast.parse(raw.decode(),filename=name)
    files['RUNTIME.sha256']=inventory(files)
    return files
