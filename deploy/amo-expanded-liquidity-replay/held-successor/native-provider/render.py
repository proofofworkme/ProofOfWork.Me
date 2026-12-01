"""Render candidate source bindings and the real current hot source adapter. No host writes or execution."""
import base64
import hashlib
import json
from pathlib import Path
import re
import stat
import runpy

HERE=Path(__file__).resolve().parent
OWNER=runpy.run_path(str(HERE.parent/'owner/compose.py'))
TRANSPORT_SHA='bd8999f73ea07d06c45c3ef1ea6db17130766a6316dda40e003039153f22e8fe'
RELATIVE='deploy/amo-expanded-liquidity-replay/held-successor/native-provider/'

def sha(raw):return hashlib.sha256(raw).hexdigest()
def need(ok,reason):
    if not ok:raise ValueError(reason)
def canonical(value):return (json.dumps(value,sort_keys=True,separators=(',',':'),ensure_ascii=True,allow_nan=False)+'\n').encode()
def inventory(files):return ''.join(sha(raw)+'  '+name+'\n' for name,raw in sorted(files.items())).encode()
def pin(value):return type(value) is str and re.fullmatch('[a-f0-9]{64}',value) is not None

def binding(*,source,release_id,manifest_bytes,boot_id,prefix):
    manifest=OWNER['checked_source'](manifest_bytes,source,release_id)
    need(type(boot_id) is str and re.fullmatch('[a-f0-9]{32}',boot_id) and int(boot_id,16)>0,'Observed boot required')
    fields={'entrySha256','authoritySha256','invocationId','planSha256','resultSha256','qualificationSha256'}
    need(type(prefix) is dict and set(prefix)==fields and type(prefix['invocationId']) is str and
         re.fullmatch('[a-f0-9]{32}',prefix['invocationId']) and int(prefix['invocationId'],16)>0 and
         all(pin(v) for k,v in prefix.items() if k!='invocationId') and
         prefix['entrySha256']=='e98d341b20aad2e1a3ec7012b3548fe866201edbb1c9913d4ebc5fce972f96f4' and
         prefix['authoritySha256']=='72aa1d2e274504f315a5aa60695b90ec0c642e3f9d101597581c81a3d3760193',
         'Retained e60 prefix reader and exact invocation required')
    for name in ('replay.mjs','sessions.mjs','disk_source.py','render.py'):
        need(manifest['verifier'].get(RELATIVE+name)==sha((HERE/name).read_bytes()),'Provider absent from committed manifest: '+name)
    return canonical({'format':'pow-amo-current-native-provider-v1','sourceBinding':source,'releaseId':release_id,
        'nativeRoot':OWNER['scope'](release_id,source['sourceCommit'])['nativeRoot'],'bootId':boot_id,
        'entrySha256':sha((HERE/'replay.mjs').read_bytes()),'prefix':prefix,'publicationAuthority':False})

def source_files(evidence,*,binding_bytes,binding_sha256,source,release_id,manifest_bytes,boot_id,cold_entry_sha256,cold_inventory_sha256):
    """The cold package must already be rendered and independently reviewed; its proof is reopened at runtime."""
    need(type(binding_bytes) is bytes and sha(binding_bytes)==binding_sha256,'Independent current provider binding digest differs')
    document=json.loads(binding_bytes)
    need(binding_bytes==binding(source=source,release_id=release_id,manifest_bytes=manifest_bytes,boot_id=boot_id,prefix=document['prefix']),
         'Different current provider binding')
    need(pin(cold_entry_sha256) and pin(cold_inventory_sha256),'Reviewed actual cold runtime required')
    transport=Path(evidence)/'amo-e60f04e4-protected-runtime-v1/prepared/runtime.transport.json'
    if transport.exists():
        raw=transport.read_bytes();need(sha(raw)==TRANSPORT_SHA,'Original read-only source transport differs')
        package=json.loads(raw)
        files={name:base64.b64decode(package['private-disk-e60-v1/'+name],validate=True)
               for name in ('disk_source_peer.py','original_canonical.py')}
    else:
        # Same-host source-only alternative. These are the exact raw member
        # hashes from the authenticated original transport, not a reconstructed
        # transport or a new claim about historical measurements.
        retained=Path('/var/lib/proofofwork/amo-standby/native-replay-e60f04e4-20261129/private-disk-e60-split-v2')
        pins={'disk_source_peer.py':'4dadaafc453b916b53b160f3ee0b70e8beb54c64c2ad44b058b26db51628b12a',
              'original_canonical.py':'e7fd15aa661dfe5ef4d05c60bc1e14a575acfbfec4cc73a4ef5e57db0632cd06'}
        for directory in (retained,*retained.parents):
            st=directory.lstat();need(directory.resolve(strict=True)==directory and stat.S_ISDIR(st.st_mode) and
                 st.st_uid==st.st_gid==0 and not st.st_mode&0o022,'Retained native source parent custody changed')
        files={}
        for name,expected_sha in pins.items():
            path=retained/name;st=path.lstat();raw=path.read_bytes()
            need(path.resolve(strict=True)==path and stat.S_ISREG(st.st_mode) and st.st_uid==st.st_gid==0 and
                 st.st_nlink==1 and stat.S_IMODE(st.st_mode)==0o600 and 0<len(raw)<=65536 and st==path.lstat() and
                 len(raw)==st.st_size and sha(raw)==expected_sha,'Exact retained original source member changed')
            files[name]=raw
    # Preserve original SQL/parameter/row identity and COPY binary checks. Apply
    # session-only zero-spill resource limits to the new separately rendered peer.
    old=b"OPTS = '-c default_transaction_read_only=on -c search_path=pg_catalog -c lock_timeout=1000 -c statement_timeout=22000'"
    new=b"OPTS = '-c default_transaction_read_only=on -c temp_file_limit=0 -c work_mem=65536 -c max_parallel_workers_per_gather=0 -c search_path=pg_catalog -c lock_timeout=1000 -c statement_timeout=22000'"
    need(files['disk_source_peer.py'].count(old)==1,'Original read-only peer option anchor changed')
    files['disk_source_peer.py']=files['disk_source_peer.py'].replace(old,new)
    files['disk_source.py']=(HERE/'disk_source.py').read_bytes()
    native=document['nativeRoot']
    scope={'sourceBinding':source,'releaseId':release_id,'bootId':boot_id,
        'entry':'/opt/proofofwork-api-stage-'+release_id+'/'+RELATIVE+'replay.mjs','entrySha256':document['entrySha256'],
        'bindingPath':native+'/private-current-provider-v1/binding.json','bindingSha256':binding_sha256,
        'coldEntry':native+'/private-current-cold-v1/disk_entry.py','coldEntrySha256':cold_entry_sha256,
        'coldInventorySha256':cold_inventory_sha256}
    files['provider_binding.py']=('# Current independently reviewed source and cold custody pins.\nPROVIDER = '+repr(scope)+'\n').encode()
    for name,code in files.items():compile(code,name,'exec')
    return files

def held_source_files(*,source,release_id,manifest_bytes,boot_id,producer_files):
    """Current held qualifier reader for attached calibration children; no source-type conversion."""
    manifest=OWNER['checked_source'](manifest_bytes,source,release_id)
    policy=runpy.run_path(str(HERE.parent.parent/'replay_policy.py'))['POLICY']
    names=('amo-held-supervisor-qualifier-v2.py','amo-held-native-qualifier-entry-v2.mjs')
    need(all(name in producer_files and type(producer_files[name]) is bytes for name in names),'Actual current qualifier parent and child required')
    need(type(boot_id) is str and re.fullmatch('[a-f0-9]{32}',boot_id) and int(boot_id,16)>0,'Observed held boot required')
    for name in ('held_source.py','render.py'):
        need(manifest['verifier'].get(RELATIVE+name)==sha((HERE/name).read_bytes()),'Held source helper absent from committed manifest')
    wire_path=HERE.parent/'custody/held_wire.py'
    relative='deploy/amo-expanded-liquidity-replay/held-successor/custody/held_wire.py'
    need(manifest['verifier'].get(relative)==sha(wire_path.read_bytes()),'Held wire parser absent from committed manifest')
    native=OWNER['scope'](release_id,source['sourceCommit'])['nativeRoot']
    stage='/opt/proofofwork-api-stage-'+release_id+'/deploy/amo-expanded-liquidity-replay/'
    cfg={'sourceBinding':source,'releaseId':release_id,'nativeRoot':native,'bootId':boot_id,
        'qualifierUnit':'proofofwork-amo-held-qualifier-'+source['sourceCommit'][:8]+'.service',
        'qualifierEntry':native+'/private-held-qualification-tools-v1/'+names[1],'qualifierEntrySha256':sha(producer_files[names[1]]),
        'qualifierParent':native+'/private-held-writer-tools-v1/'+names[0],'qualifierParentSha256':sha(producer_files[names[0]]),
        'node':'/opt/node-v24.18.0-linux-x64/bin/node','nodeSha256':'41a74efb34cbde5c7632cdac0cf8bd1a14d0b8d73dc1e82755014d9a9ce70f5c','codec':stage+'qualification-segments.mjs',
        'codecSha256':manifest['verifier']['deploy/amo-expanded-liquidity-replay/qualification-segments.mjs'],
        'policySourceSha256':manifest['verifier']['deploy/amo-expanded-liquidity-replay/resource-policy.mjs'],
        'policyBytesSha256':manifest['verifier']['deploy/amo-expanded-liquidity-replay/limits.json'],
        'maxQualificationBytes':policy['maxQualificationBytes'],'anchorHeight':policy['anchorHeight'],'maxReplayBlocks':policy['maxReplayBlocks']}
    wire=wire_path.read_text().replace("runpy.run_path(str(Path(__file__).resolve().parents[2] / 'replay_policy.py'))['MAX_BLOCKS']",str(policy['maxReplayBlocks']))
    return {'held_source.py':(HERE/'held_source.py').read_bytes(),'held_wire.py':wire.encode(),
            'held_source_binding.py':('# Exact current held qualifier and codec closure.\nHELD_SOURCE = '+repr(cfg)+'\n').encode()}

def production_source_files(*,source,release_id,manifest_bytes,boot_id,production_files):
    """Separately compiled official production wire reader; never reuse rollback parsing."""
    manifest=OWNER['checked_source'](manifest_bytes,source,release_id)
    inspector='inspect-entry.mjs'
    need(inspector in production_files and type(production_files[inspector]) is bytes,'Actual official production inspector source required')
    need(type(boot_id) is str and re.fullmatch('[a-f0-9]{32}',boot_id) and int(boot_id,16)>0,'Actual production boot required')
    for name in ('production_source.py','production_disk_source.py','render.py'):
        need(manifest['verifier'].get(RELATIVE+name)==sha((HERE/name).read_bytes()),'Production source helper absent from committed manifest')
    wire=HERE.parent/'activation/wire.py';relative='deploy/amo-expanded-liquidity-replay/held-successor/activation/wire.py'
    need(manifest['verifier'].get(relative)==sha(wire.read_bytes()),'Official production Python reader absent from committed source')
    native=OWNER['scope'](release_id,source['sourceCommit'])['nativeRoot']
    cfg={'sourceBinding':source,'releaseId':release_id,'nativeRoot':native,'bootId':boot_id,
         'node':'/opt/node-v24.18.0-linux-x64/bin/node','nodeSha256':'41a74efb34cbde5c7632cdac0cf8bd1a14d0b8d73dc1e82755014d9a9ce70f5c',
         'inspectEntry':native+'/private-production-v1/'+inspector,'inspectEntrySha256':sha(production_files[inspector])}
    return {'production_source.py':(HERE/'production_source.py').read_bytes(),
            'production_disk_source.py':(HERE/'production_disk_source.py').read_bytes(),
            'production_wire.py':wire.read_bytes(),'production_source_binding.py':('PRODUCTION_SOURCE = '+repr(cfg)+'\n').encode()}

def completed_held_wire_files(*,source,release_id,manifest_bytes):
    """Decode a past genuine held receipt; caller must independently reopen its terminal/restoration."""
    manifest=OWNER['checked_source'](manifest_bytes,source,release_id)
    policy=runpy.run_path(str(HERE.parent.parent/'replay_policy.py'))['POLICY']
    path=HERE.parent/'custody/held_wire.py';relative='deploy/amo-expanded-liquidity-replay/held-successor/custody/held_wire.py'
    need(manifest['verifier'].get(relative)==sha(path.read_bytes()),'Completed held parser absent from source closure')
    stage='/opt/proofofwork-api-stage-'+release_id+'/deploy/amo-expanded-liquidity-replay/'
    cfg={'sourceBinding':source,'node':'/opt/node-v24.18.0-linux-x64/bin/node','codec':stage+'qualification-segments.mjs',
         'codecSha256':manifest['verifier']['deploy/amo-expanded-liquidity-replay/qualification-segments.mjs'],
         'policySourceSha256':manifest['verifier']['deploy/amo-expanded-liquidity-replay/resource-policy.mjs'],
         'policyBytesSha256':manifest['verifier']['deploy/amo-expanded-liquidity-replay/limits.json']}
    code='''import json
from held_wire import read_held
from completed_held_binding import BINDING

def read(raw,pin,deadline):
    q=read_held(raw,pin,json.loads,node=BINDING['node'],codec=BINDING['codec'],codec_sha256=BINDING['codecSha256'],
        policy_source_sha256=BINDING['policySourceSha256'],policy_bytes_sha256=BINDING['policyBytesSha256'],deadline=deadline)
    if q['format']!='work-amo-held-rollback-evidence-v1' or q['sourceBinding']!=BINDING['sourceBinding'] or q['rollbackOnly'] is not True or any(q[k] is not False for k in ('qualified','publishAdmission','publicationAuthority')):
        raise ValueError('Completed held source differs; rehearsal evidence cannot be promoted')
    return q
'''
    wire=path.read_text().replace("runpy.run_path(str(Path(__file__).resolve().parents[2] / 'replay_policy.py'))['MAX_BLOCKS']",str(policy['maxReplayBlocks']))
    return {'completed_held_wire.py':code.encode(),'held_wire.py':wire.encode(),'completed_held_binding.py':('BINDING = '+repr(cfg)+'\n').encode()}
