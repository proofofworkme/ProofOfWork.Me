"""Render the current bounded rollback-only owner and its exact operational closure.

Rendering returns source bytes only. The installed entry separately authenticates
its actual process, approved absolute window, source/measurement inputs and every
child before the original phase/lock/service/restoration code can run.
"""
import ast
import hashlib
import json
from pathlib import Path
import re
import runpy
import types

HERE=Path(__file__).resolve().parent
C=runpy.run_path(str(HERE/'compose.py'))
PHASES=runpy.run_path(str(HERE/'phases.py'))
OLD_N='/var/lib/proofofwork/amo-standby/native-replay-eb1c7b45-20261129'
OLD_RELEASE=C['OLD_RELEASE']
OLD_SOURCE=C['OLD_SOURCE']
OLD_BOOT='2427bc349e43459ebbeb93663786db66'
ORIGINAL={
 'entry':('amo-held-stage-owner-v3-partner/owner_entry.py','6f6cd426898c683c126c83e785c2e95617211be0c467f026aecc845862f501dc'),
 'ports':('amo-held-stage-owner-v3-partner/owner_ports_v3.py','d495e1c455ee5f58d962cdce4cabbae3f078f6a891d11d95b4a9f8df7dd3ce8e'),
 'host':('amo-held-stage-owner-v3-partner/owner_host.py','36d3631a8e3c32d688f6a1b6b8374d6423d42d1ea37f104f5b36800ccf4cfb22'),
 'restore_plan':('amo-held-runtime-restore-plan.py','8e8a47530df3e26fe81f8c0cfb965d836c4180d0eba30b92b30a33c43c59a06f'),
 'system_observer':('amo-held-runtime-effects-partner/system_observer.py','6f77ed0de4c2f0a55d62a84b05e7c0178b895ff98aa2690947b416f30ff8892c'),
 'observer':('amo-held-spool-observe.py','8b999610a266811b74c02cc5298858220d6dfa5edac8e86a8ef659da97d47f59'),
 'watcher':('amo-held-capacity-watch.py','dc1e3a5cac4b2435b3ecf67f71a828127444574214709e8be61d8d820a58499f'),
 'observe_entry':('amo-held-spool-observe-entry.mjs','d41d6845fe7e07b6afd55a01efc3e31ef1063ce84f86aafa1b0e0d6520e803b2'),
}
need=C['need'];sha=C['sha'];inventory=C['inventory'];canonical=C['canonical']
def read(e,name,pin):
    raw=(Path(e)/name).read_bytes();C['exact_pin'](raw,pin,2*1024**2);return raw

def original(e,key):return read(e,*ORIGINAL[key])
def loaded(raw,name):
    mod=types.ModuleType(name);exec(compile(raw,name,'exec'),vars(mod));return mod

def replace(s,a,b,count=1):
    need(s.count(a)==count,'Owner source anchor differs: '+a[:80]);return s.replace(a,b)
def assign(s,name,value):
    nodes=[n for n in ast.parse(s).body if isinstance(n,ast.Assign) and len(n.targets)==1 and isinstance(n.targets[0],ast.Name) and n.targets[0].id==name]
    need(len(nodes)==1,'Owner assignment differs: '+name)
    lines=s.splitlines(keepends=True);n=nodes[0]
    return ''.join(lines[:n.lineno-1])+name+' = '+value+'\n'+''.join(lines[n.end_lineno:])
def function(s,name,body):
    nodes=[n for n in ast.parse(s).body if isinstance(n,ast.FunctionDef) and n.name==name]
    need(len(nodes)==1,'Owner function differs: '+name)
    lines=s.splitlines(keepends=True);n=nodes[0]
    return ''.join(lines[:n.lineno-1])+body.rstrip()+'\n'+''.join(lines[n.end_lineno:])

def render_runtime_controllers(evidence,*,source,release,restoration_files):
    """Exact original runtime bytes shared by admission review and owner assembly."""
    native=C['scope'](release,source['sourceCommit'])['nativeRoot']
    restore=native+'/private-held-restoration-'+release;writer=native+'/private-held-writer-tools-v1'
    observer=replace(original(evidence,'system_observer').decode(),
        "RETAINED = ('bitcoind.service', 'postgresql@16-main.service')",
        "RETAINED = ('bitcoind.service', 'electrs.service', 'postgresql@16-main.service')").encode()
    plan=replace(original(evidence,'restore_plan').decode(),
        "RETAINED=('bitcoind.service','postgresql@16-main.service')",
        "RETAINED=('bitcoind.service','electrs.service','postgresql@16-main.service')").encode()
    name=C['current_name']('drain_restore_1024.py');runtime=restoration_files[name].decode()
    runtime=replace(runtime,ORIGINAL['system_observer'][1],sha(observer))
    runtime=assign(runtime,'PLAN_SHA',repr(sha(plan))).encode()
    stock_name=C['current_name']('stock_io_1024.py')
    controllers={'runtime':{'path':restore+'/'+name,'bytes':runtime},
                 'observer':{'path':restore+'/system_observer.py','bytes':observer},
                 'stock':{'path':restore+'/'+stock_name,'bytes':restoration_files[stock_name]}}
    return {'controllers':controllers,'restorePlan':{'path':writer+'/amo-held-runtime-restore-plan.py','bytes':plan}}


def render(evidence,*,source,release,source_manifest,boot_id,parts,reviewed_parts,stage_members,
           bundle_files,bundle_inventory_sha256):
    review=C['build'](evidence,source=source,release=release,source_manifest=source_manifest,
                      parts=parts,reviewed_parts=reviewed_parts,stage_members=stage_members)
    info=json.loads(review['owner-review-v4.json']);identity=info['scope'];native=identity['nativeRoot']
    need(type(boot_id) is str and re.fullmatch('[a-f0-9]{32}',boot_id) and int(boot_id,16)>0,'Observed owner boot required')
    need(type(bundle_files) is dict and {'bundle.py','bundle_binding.py','package_loader.py'}<=set(bundle_files) and
         all('/' not in n and n.endswith('.py') for n in bundle_files) and
         sha(inventory(bundle_files))==bundle_inventory_sha256,'Independently reviewed current admission closure required')
    here=native+'/private-current-owner-v1';admission=native+'/private-current-admission-v1'
    writer=native+'/private-held-writer-tools-v1';qualifier=native+'/private-held-qualification-tools-v1'
    restore=native+'/private-held-restoration-'+release
    def bind(raw):
        text=raw.decode() if isinstance(raw,bytes) else raw
        return text.replace(OLD_N,native).replace(OLD_RELEASE,release).replace(OLD_SOURCE,source['sourceManifestSha256']).replace(
            'proofofwork-amo-held-rehearsal-eb1c7b45.service',identity['heldUnit']).replace(OLD_BOOT,boot_id)
    operations={}
    def add(path,raw):
        need(path.startswith(native+'/') and '/..' not in path and type(raw) is bytes and 0<len(raw)<=2*1024**2,
             'Unbounded or foreign owner dependency')
        need(path not in operations or operations[path]==raw,'Conflicting current owner dependency: '+path)
        operations[path]=raw
    # The qualifier and writer share precisely these small read-only helper bytes.
    qnames={'qualify.mjs','preflight.mjs','amo-held-native-qualifier-entry-v2.mjs',
            'amo-held-qualification-partner/held-qualification.mjs','amo-held-node-readback.mjs','amo-prove-stationary-index.mjs'}
    for name,raw in parts['producer'].items():
        add((qualifier if name in qnames else writer)+'/'+name,raw)
        if name in ('amo-held-node-readback.mjs','amo-prove-stationary-index.mjs'):add(writer+'/'+name,raw)
    for name,raw in parts['custody'].items():
        if name.startswith(C['PREFIX']):
            name=name[len(C['PREFIX']):]
            if name in ('stage-main-v3.mjs','worker_bridge_v3.py','stage-journal-v3.mjs'):
                name='amo-held-suffix-producer-partner/'+name
        # Native calibration/admission kernels have their own exact package renderer.
        if name in ('precheck.py',) or name.startswith(('amo-held-wal-','amo-private-pre-admission-')):continue
        add(writer+'/'+name,raw)
    for name,raw in parts['restoration'].items():add(restore+'/'+name,raw)
    runtime_parts=render_runtime_controllers(evidence,source=source,release=release,restoration_files=parts['restoration'])
    for row in runtime_parts['controllers'].values():
        # runtime has two checked source-pin substitutions; stock bytes are unchanged.
        operations[row['path']]=row['bytes']
    add(runtime_parts['restorePlan']['path'],runtime_parts['restorePlan']['bytes'])
    add(native+'/review-pending-source-manifest.json',source_manifest)
    for path,raw in stage_members.items():
        if path.startswith(native+'/'):add(path,raw)
    old_entry=loaded(original(evidence,'entry'),'original_owner_entry')
    old_ports=loaded(original(evidence,'ports'),'original_owner_ports')
    owner={}
    roster={}
    # These exact kernels retain all service order, original lock ownership,
    # backup fences, phase budgets, transaction caps and restoration requirements.
    for role in ('owning','driver','clock','locks','backup','bind','cycle'):
        path,pin=old_entry.ROSTER[role]
        relative=str(path).split('/')[-1]
        raw=read(evidence,relative,pin)
        code=bind(raw) if role in ('owning','driver','locks') else raw.decode()
        code=PHASES['adapt'](role,code)
        filename='owner_'+role+'.py';owner[filename]=code.encode();roster[role]=(here+'/'+filename,sha(owner[filename]))
    # Source-bearing adapters are regenerated around their actual current children.
    for role in ('close','writer'):
        path,pin=old_ports.PINS[role];name=path.name
        code=bind(read(evidence,name,pin))
        if role=='close':
            code=replace(code,'3fe5869d1b4b6be8a77a188511098f13fc929a58bfb04bb051025d8b5f37416b',sha(operations[writer+'/amo-held-custody-close-entry-v2.mjs']))
        else:
            prior=loaded(read(evidence,name,pin),'original_writer_parent')
            for key,digest in prior.PINS.items():
                child='amo-held-writer-'+key+('-v2' if key=='child' else '')+'.py'
                code=replace(code,digest,sha(operations[writer+'/'+child]))
        add(writer+'/'+name,code.encode())
    # The observed spool child is a read-only current-node projection; the actual
    # physical/held authority remains in the independently reopened admission kernel.
    observed=bind(original(evidence,'observe_entry'))
    local={name:sha(operations[writer+'/'+name]) for name in ('amo-held-spool-host-guard.mjs',
           'amo-held-node-readback.mjs','amo-held-supervisor-lock.mjs','amo-prove-stationary-index.mjs')}
    stock_names=('preflight.mjs','publish-cli.mjs')
    stock={name:sha((HERE.parents[1]/name).read_bytes()) for name in stock_names}
    for name,pin in stock.items():
        need(json.loads(source_manifest)['verifier'].get('deploy/amo-expanded-liquidity-replay/'+name)==pin,
             'Spool observer dependency absent from current manifest: '+name)
    for label,values in (('local',local),('stock',stock)):
        pattern=r'const '+label+r'=\{\n[^}]+\n\};'
        need(len(re.findall(pattern,observed))==1,'Spool observer roster differs')
        observed=re.sub(pattern,lambda _: 'const '+label+'='+json.dumps(values,sort_keys=True,separators=(',',':'))+';',observed)
    add(writer+'/amo-held-spool-observe-entry.mjs',observed.encode())
    observer=bind(original(evidence,'observer'))
    observer=replace(observer,ORIGINAL['observe_entry'][1],sha(observed.encode()))
    add(writer+'/amo-held-spool-observe.py',observer.encode())
    add(writer+'/amo-held-capacity-watch.py',bind(original(evidence,'watcher')).encode())
    names={'incumbent':(restore,C['current_name']('amo-held-supervisor-incumbent-1024.py')),
           'runtime':(restore,C['current_name']('drain_restore_1024.py')),
           'postwriter':(restore,C['current_name']('amo-held-postwriter-supervisor-1024.py')),
           'child':(writer,'amo-held-writer-child-v2.py'),'qualify':(writer,'amo-held-supervisor-qualifier-v2.py'),
           'stage':(writer,'amo-held-supervisor-stage-v3.py'),'stage_journal':(writer,'amo-held-stage-journal.py'),
           'close':(writer,'amo-held-supervisor-close-v2.py'),'reopen':(writer,'amo-held-custody-reopen.py'),
           'writer':(writer,'amo-held-supervisor-writer-v2.py')}
    pins={role:(base+'/'+name,sha(operations[base+'/'+name])) for role,(base,name) in names.items()}
    cap={role:pins[role] for role in ('child','stage_journal')}
    cap.update({role:(writer+'/'+name,sha(operations[writer+'/'+name])) for role,name in
                (('observer','amo-held-spool-observe.py'),('watcher','amo-held-capacity-watch.py'))})
    literal=lambda mapping:'{'+','.join(repr(k)+':(Path('+repr(p)+'),'+repr(h)+')' for k,(p,h) in mapping.items())+'}'
    ports=assign(bind(original(evidence,'ports')),'PINS',literal(pins))
    ports=assign(ports,'CAPACITY_PINS',literal(cap))
    ports=PHASES['adapt']('ports',ports)
    owner['owner_ports_v3.py']=ports.encode()
    host=bind(original(evidence,'host'))
    # Original dry loading is replaced by the concrete separately pinned current
    # bundle. Keep the process/PID1/cache/owner fences available to that adapter.
    for name in ('open_owner_host','inventory_modules','clean_cache','bind_modules'):
        host=function(host,name,'')
    host=assign(host,'PINS','{}')
    owner['owner_host.py']=host.encode()
    for name,raw in bundle_files.items():add(admission+'/'+name,raw)
    add(admission+'/RUNTIME.sha256',inventory(bundle_files))
    dependencies={p:sha(raw) for p,raw in operations.items()}
    dependencies.update(info['stageSources'])
    for name,pin in json.loads(source_manifest)['verifier'].items():
        need(type(name) is str and name.startswith(('deploy/','server/','src/')) and str(Path(name))==name and '..' not in Path(name).parts and not Path(name).is_absolute(),
             'Unexpected current verifier dependency')
        dependencies['/opt/proofofwork-api-stage-'+release+'/'+name]=pin
    entry=bind(original(evidence,'entry'))
    entry=replace(entry,"phases = owner.plan_data(locks.read_authority(N/('phase-plan-'+attempt+'.json'),plan))",
        "phases = owner.plan_data(locks.read_authority(N/('phase-plan-'+attempt+'.json'),plan),allow_controlled_drain=True)")
    entry=replace(entry,"need(STOCK in path.parents, 'Outside the selected stock stage')","need(STOCK_ROOT in path.parents, 'Outside the selected stock stage')")
    entry=assign(entry,'HERE','Path('+repr(here)+')')
    entry=assign(entry,'MIXED',repr(bundle_inventory_sha256))
    entry=assign(entry,'SIBLINGS',repr({name:sha(raw) for name,raw in owner.items()}))
    entry=assign(entry,'ROSTER',literal(roster))
    entry=assign(entry,'CHILD_SOURCES','{}');entry=assign(entry,'INVENTORIES','{}')
    entry=entry.replace("DRY = N / 'private-pre-admission-review-v1'","DRY = Path("+repr(admission)+")")
    stage=info['stageSources']
    entry=function(entry,'verify_stage', '''def verify_stage(_mixed, _dry):
    dependencies = '''+repr(stage)+'''
    for path,pin in dependencies.items():
        target=Path(path)
        raw=(stock_bytes if STOCK_ROOT in target.parents else protected)(target,2*1024**2)
        need(digest(raw)==pin,'Current stage dependency changed: '+target.name)
    return len(dependencies)
''')
    entry=function(entry,'installed','''def installed(owner_runtime):
    src=package(owner_runtime)
    self_sha=digest(src['owner_entry.py'])
    host=module('host',HERE/'owner_host.py',src['owner_host.py'])
    need(host.actual_script()==HERE/'owner_entry.py' and os.uname().nodename=='pow-bitcoin-01'
         and os.getuid()==os.geteuid()==os.getgid()==os.getegid()==0 and sys.executable=='/usr/bin/python3'
         and sys.flags.isolated and sys.flags.dont_write_bytecode and os.path.samefile(sys.executable,'/proc/self/exe')
         and host.read_proc('/proc/sys/kernel/random/boot_id',128).decode('ascii').strip().replace('-','')==host.BOOT,
         'Wrong current owner executable, Node, principal or boot')
    dependencies = '''+repr(dependencies)+'''
    for path,pin in dependencies.items():
        target=Path(path)
        raw=(stock_bytes if STOCK_ROOT in target.parents else protected)(target,2*1024**2)
        need(digest(raw)==pin,'Current operational dependency changed: '+target.name)
    found={k:module(k,p,pinned(p,h)) for k,(p,h) in ROSTER.items()}
    ports=module('ports',HERE/'owner_ports_v3.py',src['owner_ports_v3.py'])
    # Exact package-local imports remain private to this source map. Do not add
    # generic bundle names to sys.path, sys.modules or a process-wide importer.
    loader_path=DRY/'package_loader.py'
    loader=module('current_bundle_loader',loader_path,pinned(loader_path,dependencies[str(loader_path)]))
    bundle_package=loader.Package(DRY,MIXED)
    mixed=bundle_package.module('bundle')
    need(bundle_package.reopen() is True,'Current admission package changed during import')
    need(found['owning'].RELEASE==mixed.RELEASE==RELEASE and found['owning'].SOURCE==mixed.SOURCE==SOURCE,
         'Current phase and admission release identity differs')
    child_path,child_sha=ports.PINS['child']
    child=module('child_hash',child_path,pinned(child_path,child_sha))
    child.pinned(child.NODE,child.NODE_PIN,256*1024**2)
    return {**found,'host':host,'ports':ports,'mixed':mixed,'dry':mixed},self_sha
''')
    entry=replace(entry,"raw = dry.checked_bytes(N/('private-pre-admission-request-'+request+'.json'),32768)\n        req = dry.read_request(raw,request)","req = dry.read_request(request)")
    entry=replace(entry,"cap_ports = modules['ports'].capacity_ports(prologue=locks,driver=driver,runtime_env=runtime_env)",
        "cap_ports = modules['ports'].capacity_ports(prologue=locks,driver=driver,runtime_env=runtime_env)\n    cap_ports['owner_host'] = modules['host']")
    owner['owner_entry.py']=entry.encode()
    for raw in owner.values():ast.parse(raw)
    for path,raw in operations.items():
        if path.endswith('.py'):ast.parse(raw)
    owner['RUNTIME.sha256']=inventory(owner)
    descriptor={'format':'pow-amo-current-native-owner-v1','sourceBinding':source,'releaseId':release,'bootId':boot_id,
                'runEntry':here+'/owner_entry.py','ownerRuntimeSha256':sha(owner['RUNTIME.sha256']),
                'admissionRuntimeSha256':bundle_inventory_sha256,'componentInventories':reviewed_parts,
                'operations':{p:sha(raw) for p,raw in sorted(operations.items())},
                'stageSources':stage,'rehearsalOnly':True,'publicationAuthority':False}
    return {'owner':owner,'operations':operations,'descriptor':canonical(descriptor)}
