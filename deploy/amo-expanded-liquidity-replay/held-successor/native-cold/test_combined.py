"""Actual retained-kernel/provider/production cross-package compiler fixture.

Uses synthetic review identities and no native jobs/claims. Generated source is
written only to a tiny isolated fixture tree to exercise actual scoped imports.
"""
import ast,base64,hashlib,json,os,runpy,shutil,subprocess,tempfile,types
from pathlib import Path
HERE=Path(__file__).resolve().parent;REPO=HERE.parents[3];ROOT=HERE.parent.parent
BASE=Path('/data/amo-implementation-tests-20261201-xm9w4mzq');EVIDENCE=BASE/'combined-inputs'
NODE='/opt/node-v24.18.0-linux-x64/bin/node'
def sha(raw):return hashlib.sha256(raw).hexdigest()
def canonical(v):return (json.dumps(v,sort_keys=True,separators=(',',':'),ensure_ascii=True)+'\n').encode()
def load(path):return runpy.run_path(str(path))
P=load(HERE.parent/'native-provider/render.py');C=load(HERE/'render.py');H=load(HERE/'held_render.py');PC=load(HERE/'production_render.py')
HOT=load(HERE.parent/'native-hot/production_render.py');CR=load(HERE.parent/'native-admission/chunk_render.py');AR=load(HERE.parent/'native-admission/production_render.py')
CONTROL=load(HERE.parent/'activation/control_render.py');RT=load(HERE/'rehearsal_tail_render.py')
LOCAL=load(HERE.parent/'owner/local_review.py');OWNER=load(HERE.parent/'owner/native_render.py')
HR=load(HERE.parent/'native-hot/held_render.py');ROLLBACK=load(HERE.parent/'native-admission/render.py')

def check_owner_entry(files):
    """Execute the actual rendered entry with only external ports replaced."""
    def module(name):
        out=types.ModuleType('fixture_'+name);exec(compile(files[name+'.py'],'<actual-generated-'+name+'>','exec'),vars(out));return out
    entry=module('owner_entry');owner=module('owner_owning');driver=module('owner_driver');backup=module('owner_backup')
    allocations={'drain':240000,'qualify':1320000,'calibrate':2760000,'stage':300000,'size':750000,'transaction':4530000,'restore':900000}
    plan={'format':'pow-amo-first-rehearsal-phase-plan-v1','releaseId':owner.RELEASE,'sourceManifestSha256':owner.SOURCE,
        'allocationsMs':allocations,'measurements':{k:{'evidenceSha256':'1'*64,'observedMs':allocations[k]-10000,'marginMs':10000,'upperBoundMs':allocations[k]}for k in ('qualify','stage','size')},'publicationAuthority':False}
    plan['measurements']['drain']={'kind':'deadline-controlled-first-drain-v1','evidenceSha256':'2'*64,'sourceManifestSha256':owner.SOURCE,'deadlineMs':240000,'completionMeasured':False,'publicationAuthority':False}
    # This same parser is used by production without the rollback-only option.
    try:owner.plan_data(plan)
    except ValueError:pass
    else:raise AssertionError('Production-strict parser accepted first-drain bootstrap')
    attempt='amo-250k-fixture';request='3'*64;approval='4'*64;plan_pin='5'*64;supervisor='6'*64;runtime='7'*64;inv='8'*32;now=1000000
    window={'format':'pow-amo-held-owner-window-v2','releaseId':owner.RELEASE,'sourceManifestSha256':owner.SOURCE,
        'supervisorSha256':supervisor,'phasePlanSha256':plan_pin,'attempt':attempt,'ownerApprovalMessageId':'Sentinel_'+'9'*32,
        'notBeforeMs':now-1,'notAfterMs':now+sum(allocations.values())+100,'maxPlannedUnavailableMs':sum(allocations.values()),
        'databaseBudgetMs':4500000,'rehearsalOnly':True,'publicationAuthority':False}
    events=[];bundle=object();folder=entry.N/('held-rehearsal-'+inv)
    def authority(path,pin):
        events.append(('authority',path.name,pin))
        if path.name=='phase-plan-'+attempt+'.json':assert pin==plan_pin;return plan
        assert path.name=='owner-window-'+attempt+'.json' and pin==approval;return window
    driver.root_scope=lambda value:folder if value==inv else None
    backup.clock=lambda:(now,2000000);backup.observe_stock_next_backup=lambda:(window['notAfterMs']+86400000)//1000
    def run_window(**kw):
        events.append(('run_window',));assert kw['capacity_bundle'] is bundle and kw['inv']==inv and kw['modules'] is modules
        assert kw['approval_sha']==approval and kw['plan_sha']==plan_pin and kw['supervisor_sha']==supervisor
        return {'fixtureOnly':True,'publicationAuthority':False}
    owner.run_window=run_window
    ports=types.SimpleNamespace(capacity_ports=lambda **kw:{'runtime_env':kw['runtime_env']})
    def open_bundle(**kw):
        events.append(('bundle',));assert kw['ports']['owner_host'] is host and kw['request_sha256']==request;return bundle
    host=object();modules={'owning':owner,'driver':driver,'locks':types.SimpleNamespace(read_authority=authority),
        'backup':backup,'ports':ports,'host':host,'mixed':types.SimpleNamespace(open_bundle=open_bundle),
        'dry':types.SimpleNamespace(read_request=lambda key:{'tip':{'height':978300,'hash':'a'*64}})}
    entry.os=types.SimpleNamespace(path=types.SimpleNamespace(lexists=lambda _:False),environ={})
    entry.runtime_environment=lambda env:{'fixtureOnly':True}
    def installed(pin):assert pin==runtime;events.append(('installed',));return modules,supervisor
    def authenticated(_host,value):assert value==inv;events.append(('authenticated',))
    result=entry.perform(['run',runtime,request,attempt,approval,plan_pin],open_installed=installed,
        authenticate=authenticated,read_stage=lambda *args:28,environ={'INVOCATION_ID':inv})
    assert result['fixtureOnly'] and events[-1]==('run_window',) and ('bundle',) in events
    before=list(events);result=entry.perform(['verify',runtime,request],open_installed=installed,
        authenticate=lambda *_:(_ for _ in ()).throw(AssertionError('Verify attempted owner authentication')),
        read_stage=lambda *args:28,environ={})
    assert result['publicationAuthority'] is False and events[len(before):]==[('installed',)]
    return {'actualRenderedPerform':True,'firstDrainReachedRunWindow':True,'productionDefaultRefused':True,'verifyHasNoOwnerEffects':True}

def main():
    assert os.getuid()==0 and EVIDENCE.is_dir() and BASE.is_dir()
    source={'sourceCommit':'c'*40,'sourceTree':'d'*40,'baselineCommit':'2084747c3f8c2a9928b0698254641b312edf1d1d','dependencySha256':'e'*64}
    engine={'fixture-only-engine.mjs':{'active':'1'*64,'composed':'2'*64}}
    for field,slot in (('baselineSourceSha256','active'),('candidateSourceSha256','composed')):
        source[field]=sha(json.dumps([[name,row[slot]] for name,row in engine.items()],separators=(',',':')).encode())
    verifier={str(p.relative_to(REPO)):sha(p.read_bytes()) for p in ROOT.rglob('*') if p.is_file() and p.suffix in ('.mjs','.py','.sql','.json')}
    manifest=canonical({**source,'format':'work-amo-expanded-liquidity-replay-sources-v1','activeRoot':'/opt/proofofwork-api','baselineRoot':'/fixture/baseline',
        'candidateRoot':'/fixture/candidate','files':engine,'verifier':verifier});source['sourceManifestSha256']=sha(manifest)
    release='c'*12+'-20261201T120000Z';boot='b'*32;private='9'*32;native='/var/lib/proofofwork/amo-standby/native-replay-cccccccc-20261201'
    prepared=str(BASE/('prepared-stage-'+'c'*12+'-'+private))
    parts,stage_members=LOCAL['prepare'](EVIDENCE,source=source,source_manifest=manifest,release=release,advance=1,
        baseline_sha256=sha(b'fixture-only-original-retained-baseline'),prepared_root=prepared,private_invocation=private)
    review={'sourceBinding':source,'sourceManifestBase64':base64.b64encode(manifest).decode(),'releaseId':release,'bootId':boot,
        'preparedRoot':prepared,'privateReplayInvocationId':private,
        'census':{'entrySha256':'4'*64,'runtimeSha256':'5'*64,'invocationId':'6'*32,'planSha256':'7'*64,'resultSha256':'8'*64},
        'cold':{'entrySha256':'9'*64,'inventorySha256':'a'*64},
        'custodyNormalizerSha256':sha(parts['custody']['amo-normalize-held-spool-evidence.mjs'])}
    def operations():
        result=subprocess.run([NODE,str(HERE/'test_combined_node.mjs')],input=json.dumps({'evidence':str(EVIDENCE),'review':review}).encode(),
            stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=60,check=False,cwd=REPO,env={'PATH':'/usr/bin:/bin','LC_ALL':'C','TZ':'UTC'})
        if result.returncode:raise ValueError(result.stderr[:4096].decode())
        assert len(result.stdout)<=4*1024**2
        return json.loads(result.stdout)
    generated=operations();node_files={k:v.encode() for k,v in generated['production']['files'].items()};held_files={k:v.encode() for k,v in generated['held'].items()}
    assert held_files==parts['producer'],'Actual prepared-root producer composition drift'
    prefix={'entrySha256':'e98d341b20aad2e1a3ec7012b3548fe866201edbb1c9913d4ebc5fce972f96f4','authoritySha256':'72aa1d2e274504f315a5aa60695b90ec0c642e3f9d101597581c81a3d3760193',
        'invocationId':'1'*32,'planSha256':'2'*64,'resultSha256':'3'*64,'qualificationSha256':'4'*64}
    binding=P['binding'](source=source,release_id=release,manifest_bytes=manifest,boot_id=boot,prefix=prefix)
    cold=C['render'](Path(C['OLD_N'])/C['OLD_PACKAGE'],source=source,release_id=release,manifest_bytes=manifest,boot_id=boot,provider_binding_bytes=binding)
    held_reader=P['held_source_files'](source=source,release_id=release,manifest_bytes=manifest,boot_id=boot,producer_files=held_files)
    cold=H['render'](cold,held_source_files=held_reader,held_child_bytes=(HERE.parent/'owner/held_child.py').read_bytes())
    profile={'sourceBinding':source,'releaseId':release,'nativeRoot':native,'bootId':boot,'ownerUnit':'proofofwork-amo-production-owner-cccccccc.service','ownerEntry':native+'/private-production-v1/owner_entry.py'}
    controls=CONTROL['render_controls'](EVIDENCE,profile=profile)
    production_reader=P['production_source_files'](source=source,release_id=release,manifest_bytes=manifest,boot_id=boot,production_files=node_files)
    cold=PC['render'](cold,production_source_files={k:v for k,v in production_reader.items() if k!='production_disk_source.py'},
        production_child_bytes=controls['production_held_child.py'],prepared_root=prepared,private_invocation=private)
    cold=RT['render'](cold,prepared_root=prepared,private_invocation=private)
    census=CR['render'](source=source,release_id=release,manifest_bytes=manifest,boot_id=boot,cold_files=cold,prepared_root=prepared,
        private_invocation=private,python_sha256=sha(Path('/usr/bin/python3').resolve().read_bytes()))
    review['cold']={'entrySha256':sha(cold['production_entry.py']),'inventorySha256':sha(cold['RUNTIME.sha256'])}
    review['census']={**review['census'],'entrySha256':sha(census['chunk_entry.py']),'runtimeSha256':sha(census['RUNTIME.sha256'])}
    final=operations();final_node={k:v.encode() for k,v in final['production']['files'].items()}
    assert node_files['inspect-entry.mjs']==final_node['inspect-entry.mjs'],'Cold/inspector source binding cycle'
    adapter=P['source_files'](EVIDENCE,binding_bytes=binding,binding_sha256=sha(binding),source=source,release_id=release,manifest_bytes=manifest,
        boot_id=boot,cold_entry_sha256=sha(cold['disk_entry.py']),cold_inventory_sha256=sha(cold['RUNTIME.sha256']))
    adapter.update(production_reader);adapter.update(PC['client_files'](cold,source=source,native_root=native))
    hot=HOT['render'](EVIDENCE,source=source,release_id=release,manifest_bytes=manifest,boot_id=boot,source_files=adapter,source_inventory_sha256=sha(C['inventory'](adapter)))
    completed=P['completed_held_wire_files'](source=source,release_id=release,manifest_bytes=manifest);completed['RUNTIME.sha256']=C['inventory'](completed)
    census_refs={k:review['census'][k] for k in ('runtimeSha256','invocationId','planSha256','resultSha256')}
    packages={'cold':cold,'hot':hot,'census':census,'completedWire':completed}
    admission=AR['render'](source=source,release_id=release,manifest_bytes=manifest,boot_id=boot,packages=packages,node_files=final_node,
        node_runtime_sha256=final['production']['nodeRuntimeSha256'],provider_binding_bytes=binding,census=census_refs)
    packages['admission']=admission
    held_adapter={**P['source_files'](EVIDENCE,binding_bytes=binding,binding_sha256=sha(binding),source=source,release_id=release,manifest_bytes=manifest,
        boot_id=boot,cold_entry_sha256=sha(cold['disk_entry.py']),cold_inventory_sha256=sha(cold['RUNTIME.sha256'])),**held_reader,
        **H['client_files'](cold,source=source,native_root=native)}
    held_hot=HR['render'](EVIDENCE,source=source,release_id=release,manifest_bytes=manifest,boot_id=boot,
        source_files=held_adapter,source_inventory_sha256=sha(C['inventory'](held_adapter)))
    controllers=OWNER['render_runtime_controllers'](EVIDENCE,source=source,release=release,restoration_files=parts['restoration'])
    rollback=ROLLBACK['render'](source=source,release_id=release,manifest_bytes=manifest,boot_id=boot,attempt='amo-250k-fixture',
        packages={'cold':cold,'hot':held_hot,'census':census,'completedWire':completed},producer_files=held_files,
        controller_files=controllers['controllers'],provider_binding_bytes=binding,census=census_refs)
    pins={k:sha(C['inventory'](v)) for k,v in parts.items()}
    owner=OWNER['render'](EVIDENCE,source=source,release=release,source_manifest=manifest,boot_id=boot,parts=parts,reviewed_parts=pins,
        stage_members={**stage_members,**rollback['operations']},bundle_files=rollback['bundle'],bundle_inventory_sha256=rollback['bundleInventorySha256'])
    owner_entry_check=check_owner_entry(owner['owner'])
    for row in [*controllers['controllers'].values(),controllers['restorePlan']]:
        assert owner['operations'][row['path']]==row['bytes'],'Actual owner controller closure differs from admission'
    rollback_files={**rollback['bundle'],'RUNTIME.sha256':C['inventory'](rollback['bundle'])}
    packages.update(heldHot=held_hot,rollbackAdmission=rollback_files,heldCapacity=rollback['capacity'],rollbackOwner=owner['owner'])
    # Exercise actual generated imports, never operational constructors. Package
    # source and original dependencies independently authenticate their bytes.
    temporary=Path(tempfile.mkdtemp(prefix='combined-source-',dir=BASE/'tmp'));loaded={}
    try:
        Package=load(HERE.parent/'native-admission/package_loader.py')['Package']
        for role,files in packages.items():
            directory=temporary/role;directory.mkdir(mode=0o700)
            for name,raw in files.items():
                path=directory/name;path.write_bytes(raw);path.chmod(0o600)
            loaded[role]=Package(directory,sha(files['RUNTIME.sha256']))
        for name in ('production_launch','production_source_adapter','production_selection','production_readback','chunk_source','chunk_observer','held_tail_readback'):
            loaded['cold'].module(name)
        for name in ('held_launch','disk_source','production_disk_source','production_cold_client'):
            loaded['hot'].module(name)
        loaded['census'].module('chunk_entry');loaded['completedWire'].module('completed_held_wire');loaded['admission'].module('production_bundle')
        loaded['rollbackAdmission'].module('bundle');loaded['heldHot'].module('held_launch');loaded['heldHot'].module('disk_source')
        loaded['rollbackOwner'].module('owner_entry')
        assert loaded['cold'].module('disk_plan') is not loaded['hot'].module('disk_plan')
        assert loaded['cold'].module('production_source').PRODUCTION_SOURCE==loaded['hot'].module('production_source').PRODUCTION_SOURCE
        hot_binding=loaded['hot'].module('production_cold_binding').COLD
        assert hot_binding['entry']==native+'/private-current-cold-v1/production_entry.py' and hot_binding['entrySha256']==sha(cold['production_entry.py'])
        assert hot_binding['inventorySha256']==sha(cold['RUNTIME.sha256'])
        result={'format':'amo-combined-source-composition-fixture-v1','fixtureOnly':True,'syntheticReviewIdentity':True,
            'packages':{k:{'members':len(v)-1,'bytes':sum(len(b) for b in v.values()),'inventorySha256':sha(v['RUNTIME.sha256'])} for k,v in packages.items()},
            'nodeRuntimeSha256':final['production']['nodeRuntimeSha256'],'productionInspectorSha256':sha(final_node['inspect-entry.mjs']),
            'ownerEntryCheck':owner_entry_check,'actualScopedImports':True,'nativeJobsStarted':False,'publicationAuthority':False}
        print(json.dumps(result,sort_keys=True))
    finally:
        assert temporary.parent==BASE/'tmp' and temporary.resolve()==temporary and temporary.name.startswith('combined-source-');shutil.rmtree(temporary)
if __name__=='__main__':main()
