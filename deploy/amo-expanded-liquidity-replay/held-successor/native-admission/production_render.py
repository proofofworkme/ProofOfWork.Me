"""Compose the concrete production admission closure; never install or execute it."""
import ast,hashlib,json,re,runpy
from pathlib import Path
HERE=Path(__file__).resolve().parent
OWNER=runpy.run_path(str(HERE.parent/'owner/compose.py'))
REL='deploy/amo-expanded-liquidity-replay/held-successor/native-admission/'
MEMBERS=('production_bundle.py','package_loader.py','calibration.py','current_chain.py','resource_guard.py','historical_reader.py')
DIRECTORIES={'cold':'private-current-cold-v1','hot':'private-current-production-hot-v1',
             'census':'private-current-chunk-census-v1','completedWire':'private-completed-held-wire-v1'}
def need(ok,why):
    if not ok:raise ValueError(why)
def sha(raw):return hashlib.sha256(raw).hexdigest()
def inventory(files):return ''.join(sha(v)+'  '+k+'\n' for k,v in sorted(files.items())).encode()
def literal(raw,name):
    for node in ast.parse(raw).body:
        if isinstance(node,ast.Assign) and len(node.targets)==1 and isinstance(node.targets[0],ast.Name) and node.targets[0].id==name:return ast.literal_eval(node.value)
    raise ValueError('Missing compiled native source binding '+name)
def render(*,source,release_id,manifest_bytes,boot_id,packages,node_files,node_runtime_sha256,provider_binding_bytes,census):
    manifest=OWNER['checked_source'](manifest_bytes,source,release_id)
    need(re.fullmatch('[a-f0-9]{32}',boot_id) and int(boot_id,16)>0 and re.fullmatch('[a-f0-9]{64}',node_runtime_sha256),
         'Actual observed boot and complete native node subset required')
    need(set(packages)==set(DIRECTORIES),'All real physical and completed-wire source packages required')
    checked={}
    for role,files in packages.items():
        need(type(files) is dict and files.get('RUNTIME.sha256')==inventory({k:v for k,v in files.items() if k!='RUNTIME.sha256'}),
             'Independently bound actual generated source package differs: '+role)
        checked[role]={'directory':DIRECTORIES[role],'inventorySha256':sha(files['RUNTIME.sha256'])}
    need(literal(packages['cold']['candidate_profile.py'],'SOURCE')==source and
         literal(packages['hot']['current_binding.py'],'BINDING')['sourceBinding']==source and
         literal(packages['completedWire']['completed_held_binding.py'],'BINDING')['sourceBinding']==source,
         'Physical and completed-rehearsal consumers belong to another candidate')
    cb=literal(packages['census']['census_binding.py'],'BINDING')
    need(cb['sourceBinding']==source and cb['bootId']==boot_id and cb['coldInventorySha256']==checked['cold']['inventorySha256'],
         'Completed wire producer does not bind the actual current cold source package')
    provider=json.loads(provider_binding_bytes)
    need(provider['sourceBinding']==source and provider['bootId']==boot_id and provider['publicationAuthority'] is False,
         'Actual private provider binding differs')
    need(set(census)=={'runtimeSha256','invocationId','planSha256','resultSha256'} and re.fullmatch('[a-f0-9]{32}',census['invocationId']) and
         all(re.fullmatch('[a-f0-9]{64}',v) for k,v in census.items() if k!='invocationId') and census['runtimeSha256']==checked['census']['inventorySha256'],
         'Exact completed census lookup and source inventory required')
    entries={k:sha(node_files[k+'-entry.mjs']) for k in ('qualify','capacity','publish','reconcile','original','inspect')}
    native=OWNER['scope'](release_id,source['sourceCommit'])['nativeRoot']
    profile={'releaseId':release_id,'sourceBinding':source,'nativeRoot':native,'bootId':boot_id,
        'ownerUnit':'proofofwork-amo-production-owner-'+source['sourceCommit'][:8]+'.service','ownerEntry':native+'/private-production-v1/owner_entry.py'}
    binding={'profile':profile,'nativeRoot':native,'bootId':boot_id,'packageRoot':native+'/private-current-production-admission-v1',
        'preparedRoot':cb['preparedRoot'],'packages':checked,'census':census,'entries':entries,
        'nodeRuntimeSha256':node_runtime_sha256,'providerBindingSha256':sha(provider_binding_bytes),
        'dependencies':{'/opt/proofofwork-api-stage-'+release_id+'/'+name:pin for name,pin in manifest['verifier'].items()}}
    out={}
    for name in (*MEMBERS,'production_render.py'):
        raw=(HERE/name).read_bytes();need(manifest['verifier'].get(REL+name)==sha(raw),'Admission implementation absent from exact committed source: '+name)
        if name!='production_render.py':out[name]=raw
    # Standalone historical readback runs isolated; inline only the reviewed
    # current process binding, preserving every original historical source pin.
    historic_binding={k:binding[k] for k in ('nativeRoot','bootId','packageRoot')}
    before=b'from bundle_binding import BINDING';need(out['historical_reader.py'].count(before)==1,'Historical source binding anchor differs')
    out['historical_reader.py']=out['historical_reader.py'].replace(before,('BINDING = '+repr(historic_binding)).encode())
    binding['historicalReaderSha256']=sha(out['historical_reader.py'])
    out['production_binding.py']=('BINDING = '+repr(binding)+'\n').encode()
    for name,raw in out.items():ast.parse(raw)
    out['RUNTIME.sha256']=inventory(out)
    return out
