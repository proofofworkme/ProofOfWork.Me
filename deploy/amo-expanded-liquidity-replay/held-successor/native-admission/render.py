"""Compose exact current rollback admission and its separate capacity child."""
import ast,hashlib,json,re,runpy
from pathlib import Path
HERE=Path(__file__).resolve().parent
OWNER=runpy.run_path(str(HERE.parent/'owner/compose.py'))
REL='deploy/amo-expanded-liquidity-replay/held-successor/'
def need(ok,why):
    if not ok:raise ValueError(why)
def sha(raw):return hashlib.sha256(raw).hexdigest()
def inventory(files):return ''.join(sha(raw)+'  '+name+'\n' for name,raw in sorted(files.items())).encode()
def literal(raw,name):
    for n in ast.parse(raw).body:
        if isinstance(n,ast.Assign) and len(n.targets)==1 and isinstance(n.targets[0],ast.Name) and n.targets[0].id==name:return ast.literal_eval(n.value)
    raise ValueError('Missing exact generated binding '+name)

def render(*,source,release_id,manifest_bytes,boot_id,attempt,packages,producer_files,controller_files,provider_binding_bytes,census):
    manifest=OWNER['checked_source'](manifest_bytes,source,release_id)
    need(re.fullmatch('[a-f0-9]{32}',boot_id) and int(boot_id,16)>0 and re.fullmatch('amo-250k-[a-z0-9-]{1,16}',attempt),'Actual boot and one reviewed rehearsal attempt required')
    native=OWNER['scope'](release_id,source['sourceCommit'])['nativeRoot'];stage='/opt/proofofwork-api-stage-'+release_id
    directories={'cold':'private-current-cold-v1','hot':'private-current-held-hot-v1','census':'private-current-chunk-census-v1','completedWire':'private-completed-held-wire-v1'}
    need(set(packages)==set(directories),'All real current rollback native packages required')
    checked={}
    for role,files in packages.items():
        need(type(files) is dict and files.get('RUNTIME.sha256')==inventory({k:v for k,v in files.items() if k!='RUNTIME.sha256'}),'Exact actual generated package inventory differs: '+role)
        checked[role]={'directory':directories[role],'inventorySha256':sha(files['RUNTIME.sha256'])}
    cold,hot=packages['cold'],packages['hot'];cb=literal(packages['census']['census_binding.py'],'BINDING')
    need(literal(cold['candidate_profile.py'],'SOURCE')==source and literal(hot['current_binding.py'],'BINDING')['sourceBinding']==source and
        literal(packages['completedWire']['completed_held_binding.py'],'BINDING')['sourceBinding']==source and cb['sourceBinding']==source and
        cb['bootId']==boot_id and cb['coldInventorySha256']==checked['cold']['inventorySha256'] and
        {'held_tail.py','held_tail_readback.py','held_tail_inspect.py','held_size_witness.py'}<=set(cold),'Current source-bound completed tail/size consumers required')
    need(set(census)=={'runtimeSha256','invocationId','planSha256','resultSha256'} and re.fullmatch('[a-f0-9]{32}',census['invocationId']) and
        all(re.fullmatch('[a-f0-9]{64}',v) for k,v in census.items() if k!='invocationId') and census['runtimeSha256']==checked['census']['inventorySha256'],'Actual completed census selector and source inventory required')
    provider=json.loads(provider_binding_bytes);need(provider['sourceBinding']==source and provider['bootId']==boot_id and provider['publicationAuthority'] is False,'Actual private provider binding differs')
    prefix=native+'/private-held-writer-tools-v1/';qroot=native+'/private-held-qualification-tools-v1/'
    required={'amo-held-writer-partner/held-guarded-publish.mjs','amo-held-current-custody.mjs','amo-held-writer-partner/held-writer-host.mjs','amo-held-supervisor-qualifier-v2.py','amo-held-native-qualifier-entry-v2.mjs','amo-held-node-readback.mjs','amo-held-supervisor-lock.mjs','amo-prove-stationary-index.mjs','amo-read-held-qualifier-terminal.mjs'}
    need(type(producer_files) is dict and required<=set(producer_files),'Concrete current qualifier/writer helpers required')
    need(('\"preparedRoot\":'+json.dumps(cb['preparedRoot'])).encode() in producer_files['amo-held-writer-partner/held-writer-host.mjs'] and b'openHeldCurrentCustody' in producer_files['amo-held-writer-partner/held-writer-host.mjs'],'Legacy742 writer custody cannot compose with current all-frame prepared stage')
    qnames={'qualify.mjs','preflight.mjs','amo-held-native-qualifier-entry-v2.mjs','amo-held-qualification-partner/held-qualification.mjs'}
    dependencies={stage+'/'+name:pin for name,pin in manifest['verifier'].items()}
    for name,raw in producer_files.items():
        need(type(raw) is bytes and 0<len(raw)<=2*1024**2 and '..' not in Path(name).parts and not Path(name).is_absolute(),'Invalid actual generated producer source')
        dependencies[(qroot if name in qnames else prefix)+name]=sha(raw)
    for name in ('amo-held-node-readback.mjs','amo-prove-stationary-index.mjs'):dependencies[qroot+name]=sha(producer_files[name])
    need(type(controller_files) is dict and set(controller_files)=={'runtime','observer','stock'},'All exact original rendered drain controller sources required')
    controllers={}
    for role,row in controller_files.items():
        need(type(row) is dict and set(row)=={'path','bytes'} and row['path'].startswith(native+'/') and '/..' not in row['path'] and type(row['bytes']) is bytes and 0<len(row['bytes'])<=256*1024,'Actual independently reviewed rendered controller source required')
        controllers[role]={'path':row['path'],'sha256':sha(row['bytes'])};dependencies[row['path']]=sha(row['bytes'])
    profile={'sourceBinding':source,'releaseId':release_id,'nativeRoot':native,'bootId':boot_id,'ownerUnit':'proofofwork-amo-held-rehearsal-'+source['sourceCommit'][:8]+'.service','ownerEntry':native+'/private-current-owner-v1/owner_entry.py'}
    size_config={k:profile[k] for k in ('releaseId','nativeRoot','ownerUnit','ownerEntry')};size_config['sourceManifestSha256']=source['sourceManifestSha256']
    members=('bundle.py','package_loader.py','calibration.py','rehearsal_calibration.py','current_chain.py','resource_guard.py','historical_reader.py','drain_control.py')
    def reviewed(relative):
        file=HERE.parent/relative;raw=file.read_bytes();need(manifest['verifier'].get(REL+relative)==sha(raw),'Current helper absent from exact committed source: '+relative);return raw
    files={name:reviewed('native-admission/'+name) for name in members}
    reviewed('native-admission/render.py');entry=reviewed('native-admission/held-capacity-entry.mjs')
    for name in ('rehearsal_stage_render.py','prepared_stage.py','runtime_ports.py','rehearsal_child_render.py','children.py','size_witness_render.py'):reviewed('activation/'+name)
    files['rehearsal_prepared_stage.py']=runpy.run_path(str(HERE.parent/'activation/rehearsal_stage_render.py'))['render']()
    files.update(runpy.run_path(str(HERE.parent/'activation/rehearsal_child_render.py'))['render_held_capacity_child']())
    files.update(runpy.run_path(str(HERE.parent/'activation/size_witness_render.py'))['render_size_witness']())
    need(files['held_size_witness.py']==cold['held_size_witness.py'],'Owner/current size observer implementations differ')
    files['held_fence.py']=reviewed('activation/runtime_ports.py');files['owner_locks.py']=reviewed('owner/held_child.py')
    helpers={role:{'path':prefix+name,'sha256':sha(producer_files[name])} for role,name in {'reader':'amo-held-writer-partner/held-guarded-publish.mjs','readback':'amo-held-node-readback.mjs','lock':'amo-held-supervisor-lock.mjs','stationary':'amo-prove-stationary-index.mjs','terminal':'amo-read-held-qualifier-terminal.mjs'}.items()}
    seed=cb['preparedRoot'].rsplit('-',1)[-1];need(re.fullmatch('[a-f0-9]{32}',seed),'Prepared root seed invocation missing')
    cp={**profile,'stage':stage,'replayRoot':stage+'/deploy/amo-expanded-liquidity-replay','sourceManifest':native+'/review-pending-source-manifest.json',
        'preparedRoot':cb['preparedRoot'],'privateReplayInvocationId':seed,'node':'/opt/node-v24.18.0-linux-x64/bin/node','nodeSha256':'41a74efb34cbde5c7632cdac0cf8bd1a14d0b8d73dc1e82755014d9a9ce70f5c',
        'dependencies':dependencies,'helpers':helpers,'qualifierUnit':'proofofwork-amo-held-qualifier-'+source['sourceCommit'][:8]+'.service',
        'qualifierEntry':qroot+'amo-held-native-qualifier-entry-v2.mjs','census':{**census,'entrySha256':sha(packages['census']['chunk_entry.py'])},
        'cold':{'entrySha256':sha(cold['held_entry.py']),'inventorySha256':checked['cold']['inventorySha256']}}
    capacity={'capacity-entry.mjs':entry,'profile.mjs':('export const PROFILE=Object.freeze('+json.dumps(cp,sort_keys=True,separators=(',',':'))+');\n').encode()}
    capacity['RUNTIME.sha256']=inventory(capacity)
    dependencies.update({native+'/private-held-capacity-v1/'+name:sha(raw) for name,raw in capacity.items() if name!='RUNTIME.sha256'})
    binding={'profile':profile,'attempt':attempt,'packageRoot':native+'/private-current-admission-v1','nativeRoot':native,'bootId':boot_id,
        'preparedRoot':cb['preparedRoot'],'privateReplayInvocationId':seed,'packages':checked,'census':census,'dependencies':dependencies,'controllers':controllers,
        'node':cp['node'],'providerEntry':cp['replayRoot']+'/held-successor/native-provider/replay.mjs','providerBindingSha256':sha(provider_binding_bytes),
        'qualifierEntry':cp['qualifierEntry'],'qualifierParent':{'path':prefix+'amo-held-supervisor-qualifier-v2.py','sha256':sha(producer_files['amo-held-supervisor-qualifier-v2.py'])},
        'sizeConfig':size_config,'capacityEntrySha256':sha(entry)}
    old=b'from bundle_binding import BINDING';need(files['historical_reader.py'].count(old)==1,'Historical reader source binding anchor changed')
    files['historical_reader.py']=files['historical_reader.py'].replace(old,('BINDING = '+repr({k:binding[k] for k in ('nativeRoot','bootId','packageRoot')})).encode())
    binding['historicalReaderSha256']=sha(files['historical_reader.py']);files['bundle_binding.py']=('BINDING = '+repr(binding)+'\n').encode()
    for name,raw in files.items():ast.parse(raw)
    operations={native+'/private-held-capacity-v1/'+name:raw for name,raw in capacity.items() if name!='RUNTIME.sha256'}
    return {'bundle':files,'bundleInventorySha256':sha(inventory(files)),'capacity':capacity,'operations':operations}
