"""Separate owner-held cold namespace over the exact private physical kernels.

The private package remains usable only without a hold. These clones require
an independently attached current owner capsule, actual held rollback rows and
an immutable, distinct source inventory. Rendering performs no installation.
"""
import ast,hashlib,json,runpy
from pathlib import Path
HERE=Path(__file__).resolve().parent
base=runpy.run_path(str(HERE/'render.py'))
need,replace,sha,inventory=(base[k] for k in ('need','replace','sha','inventory'))

def function(text,name,body):
    nodes=[x for x in ast.parse(text).body if isinstance(x,(ast.FunctionDef,ast.AsyncFunctionDef)) and x.name==name]
    need(len(nodes)==1,'Exact reviewed cold function absent: '+name)
    node=nodes[0];lines=text.splitlines(keepends=True)
    return ''.join(lines[:node.lineno-1])+body+'\n'+''.join(lines[node.end_lineno:])

def render(private_files,*,held_source_files,held_child_bytes):
    files=dict(private_files);original_inventory=files.pop('RUNTIME.sha256')
    need(inventory(files)==original_inventory and len(files)==17,'Exact rendered private cold source required')
    need(set(held_source_files)=={'held_source.py','held_wire.py','held_source_binding.py'} and
         all(type(v) is bytes and 0<len(v)<=256*1024 for v in held_source_files.values()),'Exact source-bound genuine held qualifier reader required')
    need(type(held_child_bytes) is bytes and held_child_bytes==(HERE.parent/'owner/held_child.py').read_bytes(),'Actual current owner child witness required')
    profile={};exec(compile(files['candidate_profile.py'],'<current-cold-profile>','exec'),{'__builtins__':{}},profile)
    source,native,release=profile['SOURCE'],profile['N'],profile['RELEASE']
    config={'nativeRoot':native,'releaseId':release,'sourceManifestSha256':source['sourceManifestSha256'],
            'ownerUnit':'proofofwork-amo-held-rehearsal-'+source['sourceCommit'][:8]+'.service',
            'ownerEntry':native+'/private-current-owner-v1/owner_entry.py'}
    files.update(held_source_files);files['held_child.py']=held_child_bytes
    for name in ('held_plan.py','held_context.py','held_source_adapter.py','held_selection.py','held_launch.py'):
        files[name]=(HERE/name).read_bytes()
    renames={'disk_custody':'held_custody','disk_launcher':'held_launcher','disk_worker':'held_worker','disk_peer':'held_peer','wal_suffix':'held_wal_suffix'}
    for old,new in renames.items():
        text=files[old+'.py'].decode().replace('amo-private-','amo-held-').replace('amo-held-disk-calibration','amo-private-disk-calibration')
        text=text.replace('private-current-cold-custody-v1','private-current-held-cold-custody-v1')
        text=text.replace('private-current-cold-v1/disk_entry.py','private-current-cold-v1/held_entry.py')
        # Only the exact private module references are switched, never stock
        # wal_suffix_wire or original_canonical dependencies.
        for a,b in renames.items():
            text=text.replace('import '+a+'\n','import '+b+' as '+a+'\n')
        if old=='disk_worker':
            text=replace(text,'import disk_peer, disk_plan, wal_suffix, wal_suffix_wire',
                         'import held_peer as disk_peer\nimport held_plan as disk_plan\nimport held_wal_suffix as wal_suffix\nimport wal_suffix_wire')
            text=replace(text,'from candidate_profile import WAL_PRODUCER','from candidate_profile import HELD_WAL_PRODUCER as WAL_PRODUCER')
        elif old=='disk_custody':text=replace(text,'import disk_plan\n','import held_plan as disk_plan\n')
        files[new+'.py']=text.encode()
    wal='import held_context\n'+files['held_wal_suffix.py'].decode()
    wal=replace(wal,"and not os.path.lexists('/run/proofofwork-search-release.hold')",'and held_context.guard() is True')
    wal=wal.replace('pow-amo-private-measured-canonical-suffix-wal-v1','pow-amo-held-measured-canonical-suffix-wal-v1')
    wal=replace(wal,"return {**scope,'format':", "return {**scope,**held_context.receipt_binding(),'format':")
    wal=replace(wal,"and all(r[k] is False for k in ('qualified','publicationAuthority','wholeProductionTransactionEquivalent'))",
                "and all(r[k] is False for k in ('qualified','publicationAuthority','wholeProductionTransactionEquivalent')) and all(r.get(k)==v for k,v in authority.held.items())")
    wal=replace(wal,"return {'generatedWalBytes':", "return {**authority.held,'generatedWalBytes':")
    files['held_wal_suffix.py']=wal.encode();wal_pin=sha(files['held_wal_suffix.py'])
    kernel=sha(inventory({k:files[k] for k in ('held_wal_suffix.py','held_context.py','held_child.py','held_source.py','held_wire.py','held_source_binding.py','original_canonical.py','disk_source_peer.py')}))
    files['candidate_profile.py']+=('HELD_RUNTIME='+repr(kernel)+'\nHELD_WAL_PRODUCER='+repr(wal_pin)+'\nCOLD_HELD_CONFIG='+repr(config)+'\n').encode()
    custody='import held_context\n'+files['held_custody.py'].decode()
    custody=custody.replace(profile['REPLAY_RUNTIME'],kernel).replace(profile['WAL_PRODUCER'],wal_pin)
    custody=replace(custody,"and not os.path.lexists('/run/proofofwork-search-release.hold')",'and held_context.guard() is True')
    custody=replace(custody,"return ['/usr/bin/python3','-I','-B',str(ENTRY),'worker',plan_pin,launcher_pin]",'return held_context.argv(read_plan(plan_pin),plan_pin)')
    custody=custody.replace('pow-amo-private-measured-canonical-suffix-wal-v1','pow-amo-held-measured-canonical-suffix-wal-v1')
    custody=replace(custody,"and doc['rowsSha256']==claim['scopeSha256']", "and doc['rowsSha256']==claim['scopeSha256'] and all(doc.get(k)==v for k,v in held_context.receipt_binding(p,sha(encode(p))).items())")
    custody=replace(custody,"        self.key,self.kind,self.lab=key,p['kind'],chain['lab']", "        self.key,self.kind,self.lab=key,p['kind'],chain['lab']\n        self.held=held_context.receipt_binding(p,key)")
    custody=replace(custody,"'privateSizingOnly':True,'publicationAuthority':False}", "'privateSizingOnly':True,'publicationAuthority':False,**self.held}")
    files['held_custody.py']=custody.encode()
    launch='import held_context\n'+files['held_launcher.py'].decode()
    launch=replace(launch,'RUN_SECONDS = 900','RUN_SECONDS = 840')
    launch=replace(launch,"require(not os.path.lexists(HOLD),'Active Search hold')","require(held_context.guard() is True,'Actual held cold owner withdrew')")
    launch=replace(launch,"require(all(x==unit for x in busy),'Another AMO or backup job is active')","require(all(x in (unit,held_context.CONFIG['ownerUnit']) for x in busy),'Another AMO or backup job is active')")
    launch=function(launch,'healthy',"def healthy():\n    require(held_context.guard() is True,'Original held production services changed')")
    launch=function(launch,'check_timer',"def check_timer(until):\n    require(held_context.guard() is True,'Original held backup coordination withdrew')")
    launch=function(launch,'coordinated',"def coordinated():\n    require(held_context.guard() is True,'Actual owner kernel locks absent')\n    yield held_context.guard\n    require(held_context.guard() is True,'Actual owner kernel locks withdrew')")
    launch=function(launch,'service_argv','def service_argv(plan,plan_pin,launcher_pin):\n    return held_context.verify_service(plan,plan_pin,launcher_pin)')
    launch=function(launch,'submit',"def submit(*args,**kwargs):\n    raise ValueError('Only the existing owner may dispatch an immutable held child')")
    launch=replace(launch,'deadline=time.monotonic()+RUN_SECONDS-STOP_RESERVE','deadline=held_context.work_deadline()')
    files['held_launcher.py']=launch.encode()
    # Two entries authenticate exactly the same complete roster before any
    # package import; the original private action branches remain unchanged.
    entry=files['disk_entry.py'].decode()
    members=sorted(set(files)|{'held_entry.py'})
    start=entry.index('MEMBERS=frozenset(');end=entry.index('\nHEX =',start)
    entry=entry[:start]+'MEMBERS=frozenset('+repr(members)+')'+entry[end:]
    entry=replace(entry,'    action=argv[0]',"""    action=argv[0]
    if action=='held-selection':
        need(len(argv) in (4,7) and HEX.fullmatch(argv[1]),'Exact held selection caller required')
        import held_selection
        return held_selection.run(argv[2:],argv[1])""")
    entry=replace(entry,"'inspect','selection')","'inspect','selection','held-selection')")
    entry=replace(entry,"('launch','plan','selection')","('launch','plan','selection','held-selection')")
    files['disk_entry.py']=entry.encode()
    lines=entry.splitlines(keepends=True);node=next(x for x in ast.parse(entry).body if isinstance(x,ast.FunctionDef) and x.name=='run')
    bootstrap=''.join(lines[:node.lineno-1])
    bootstrap=replace(bootstrap,"Path(__file__)==PACKAGE/'disk_entry.py'","Path(__file__)==PACKAGE/'held_entry.py'")
    files['held_entry.py']=(bootstrap+(HERE/'held_entry.py').read_text()).encode()
    for name,raw in files.items():
        need(len(raw)<=256*1024,'Held cold member exceeds bound')
        if name.endswith('.py'):ast.parse(raw,filename=name)
    files['RUNTIME.sha256']=inventory(files)
    return files

def client_files(rendered,*,source,native_root):
    files=dict(rendered);pin=sha(files.pop('RUNTIME.sha256'))
    need(inventory(files)==rendered['RUNTIME.sha256'] and source['sourceManifestSha256'] and 'held_selection.py' in files,'Complete actual held cold source required')
    profile={};exec(compile(files['candidate_profile.py'],'<actual-cold-client-source>','exec'),{'__builtins__':{}},profile)
    need(profile['SOURCE']==source and profile['N']==native_root,'Hot client must bind the actual rendered cold source')
    value={'sourceBinding':source,'nativeRoot':native_root,'entry':native_root+'/private-current-cold-v1/disk_entry.py',
           'entrySha256':sha(files['disk_entry.py']),'inventorySha256':pin}
    return {'held_cold_client.py':(HERE/'held_cold_client.py').read_bytes(),'held_cold_binding.py':('COLD='+repr(value)+'\n').encode()}
