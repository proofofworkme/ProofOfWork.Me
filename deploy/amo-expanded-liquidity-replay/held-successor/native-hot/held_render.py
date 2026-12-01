"""Render a distinct held hot profile while retaining the actual SQL and physical kernel."""
import ast
from pathlib import Path
import runpy

HERE=Path(__file__).resolve().parent
R=runpy.run_path(str(HERE/'render.py'))
need,sha,inventory,replace,function=(R[k] for k in ('need','sha','inventory','replace','function'))

HELD_PREPARED = '''def check_prepared(plan, prepared):
    disk_plan.validate(plan,plan['launcherSha256'])
    need=disk_plan.need
    held=plan['held']
    need(prepared['format']=='work-amo-held-rollback-evidence-v1' and prepared['heldRollbackOnly'] is True
         and prepared['qualified'] is False and prepared['publicationAuthority'] is False
         and prepared['tip']==plan['tip'] and prepared['replaySha256']==plan['replaySha256']
         and prepared['sourceBinding']==BINDING['sourceBinding']
         and all(prepared[k]==held[k] for k in ('qualificationSha256','qualifierInvocationId','holdSha256','authorizationSha256'))
         and prepared['coldSelectionSha256']==plan['coldLineage']['selectionSha256'],
         'Held hot source is not the original held qualification and actual cold lineage')
    blocks=prepared['blocks']
    slots=hot_suffix.slot_inputs(blocks,plan['tip'])
    old=sum(b['oldNativeBytes'] for b in blocks)
    new=sum(b['newNativeBytes'] for b in blocks)
    need(all(type(b[k]) is int and 0<b[k]<=128*1024**2 for b in blocks for k in ('oldNativeBytes','newNativeBytes'))
         and 0<old<BINDING['maxNativeBytes'] and 0<new<=BINDING['maxNativeBytes']
         and prepared['slotInputSha256']==hot_suffix.sha(hot_suffix.canon(slots)), 'Held hot full native scope differs')
'''


def render(evidence,**args):
    return _render_profile(evidence,False,**args)


def render_production(evidence,**args):
    return _render_profile(evidence,True,**args)


def _render_profile(evidence,production,**args):
    def typed(code):
        if not production:return code
        for a,b in (
            ('private-current-held-hot-v1','private-current-production-hot-v1'),
            ('private-current-held-hot-requests-v1','private-current-production-hot-requests-v1'),
            ('pow-amo-current-held-hot-plan-v1','pow-amo-current-production-hot-plan-v1'),
            ('pow-amo-held-suffix-hot-pair-v1','pow-amo-production-suffix-hot-pair-v1'),
            ('held-disk-lab-custody-v1','production-disk-lab-custody-v1'),
            ('proofofwork-amo-held-hot-suffix-','proofofwork-amo-production-hot-suffix-'),
            ('/held-rehearsal-','/production-owner-'),("'held-rehearsal-'","'production-owner-'"),
            ('source.prepare_held(','source.prepare_production(')):
            code=code.replace(a,b)
        return code
    prepared=HELD_PREPARED
    if production:
        prepared=replace(prepared,"prepared['format']=='work-amo-held-rollback-evidence-v1' and prepared['heldRollbackOnly'] is True\n         and prepared['qualified'] is False",
            "prepared['format']=='work-amo-production-qualification-v1' and 'heldRollbackOnly' not in prepared\n         and prepared['qualified'] is True")
    files=R['render'](evidence,**args)
    files.pop('RUNTIME.sha256')
    old_hot=sha(files['hot_suffix.py'])
    binding={};exec(files['current_binding.py'],binding)
    binding=binding['BINDING']
    source=binding['sourceBinding'];native=binding['nativeRoot']
    binding['format']='pow-amo-current-production-hot-binding-v1' if production else 'pow-amo-current-held-hot-binding-v1'
    binding['heldOwner']={'nativeRoot':native,'releaseId':binding['releaseId'],'sourceManifestSha256':source['sourceManifestSha256'],
        'ownerUnit':'proofofwork-amo-held-rehearsal-'+source['sourceCommit'][:8]+'.service',
        'ownerEntry':native+'/private-current-owner-v1/owner_entry.py'}
    if production:
        binding['heldOwner']['ownerUnit']='proofofwork-amo-production-owner-'+source['sourceCommit'][:8]+'.service'
        binding['heldOwner']['ownerEntry']=native+'/private-production-v1/owner_entry.py'
    files['current_binding.py']=('BINDING = '+repr(binding)+'\n').encode()
    if production:
        controls=runpy.run_path(str(HERE.parent/'activation'/'control_render.py'))
        profile={'releaseId':binding['releaseId'],'sourceBinding':source,'nativeRoot':native,'bootId':binding['bootId'],
                 'ownerUnit':binding['heldOwner']['ownerUnit'],'ownerEntry':binding['heldOwner']['ownerEntry']}
        files['held_child.py']=controls['render_controls'](evidence,profile=profile)['production_held_child.py']
        files['production_child.py']=files['held_child.py']
    else:files['held_child.py']=(HERE.parent/'owner'/'held_child.py').read_bytes()
    files['held_context.py']=typed((HERE/'held_context.py').read_text()).encode()
    files['held_launch.py']=typed((HERE/'held_launch.py').read_text()).encode()
    for name,raw in list(files.items()):
        if name.endswith('.py') and name not in ('original_sources.py','held_child.py','production_child.py','held_context.py','held_launch.py'):
            code=raw.decode().replace('private-current-hot-v1','private-current-held-hot-v1').replace('amo-private-','amo-held-')
            files[name]=typed(code).encode()
    hot=files['hot_suffix.py'].decode()
    hot='import held_context\n'+hot
    hot=replace(hot,"and not os.path.lexists('/run/proofofwork-search-release.hold')",'and held_context.guard() is True')
    hot=hot.replace('pow-amo-private-suffix-hot-pair-v1','pow-amo-held-suffix-hot-pair-v1')
    hot=replace(hot,'measuredWhileHeld=False,','measuredWhileHeld=True,**held_context.receipt_binding(),')
    hot=replace(hot,"doc['measuredWhileHeld'] is False", "doc['measuredWhileHeld'] is True and all(doc.get(k)==v for k,v in authority.held.items())")
    files['hot_suffix.py']=typed(hot).encode()
    kernel_names=('original_sources.py','wal_suffix.py','lab_filesystem.py','hot_suffix.py','hot_seed.py','wal_suffix_wire.py','current_binding.py','held_child.py','held_context.py')
    kernel=sha(inventory({name:files[name] for name in kernel_names}))
    plan=files['disk_plan.py'].decode()
    lines=[x for x in plan.splitlines() if x.startswith('RUNTIME = ')]
    need(len(lines)==1,'Current hot kernel assignment differs')
    old_kernel=ast.literal_eval(lines[0].split('=',1)[1].strip())
    plan=replace(plan,repr(old_kernel),repr(kernel))
    plan=plan.replace('pow-amo-current-hot-plan-v1','pow-amo-current-held-hot-plan-v1').replace('private-current-hot-requests-v1','private-current-held-hot-requests-v1')
    plan=replace(plan,"'runtimeSha256','launcherSha256','replay','coldLineage'}", "'runtimeSha256','launcherSha256','replay','coldLineage','held','heldCold'}")
    plan=replace(plan,'    return plan','''    held=plan['held']
    need(type(held) is dict and set(held)=={'supervisorInvocationId','qualifierInvocationId','qualificationSha256','holdSha256','authorizationSha256'}
         and all(type(held[k]) is str and re.fullmatch('[a-f0-9]{32}',held[k]) and int(held[k],16)>0 for k in ('supervisorInvocationId','qualifierInvocationId'))
         and held['supervisorInvocationId']!=held['qualifierInvocationId']
         and all(pin(held[k]) for k in ('qualificationSha256','holdSha256','authorizationSha256')),
         'Exact original held qualification and owner required')
    tail=plan['heldCold']
    need(tail is None or type(tail) is dict and set(tail)=={'requestSha256','capsulePath','capsuleSha256'}
         and pin(tail['requestSha256']) and pin(tail['capsuleSha256']) and type(tail['capsulePath']) is str
         and tail['capsulePath'].startswith(BINDING['nativeRoot']+'/held-rehearsal-'+held['supervisorInvocationId']+'/held-calibration-cold-')
         and '..' not in Path(tail['capsulePath']).parts and tail['capsulePath'].endswith('.json'),
         'Exact independently reopened held cold tail required')
    return plan''')
    files['disk_plan.py']=typed(plan).encode()
    worker=files['disk_worker.py'].decode().replace(old_hot,sha(files['hot_suffix.py']))
    files['disk_worker.py']=typed(function(worker,'check_prepared',prepared)).encode()
    custody='import held_context\n'+files['disk_custody.py'].decode()
    custody=custody.replace(old_hot,sha(files['hot_suffix.py'])).replace(old_kernel,kernel).replace('pow-amo-current-hot-plan-v1','pow-amo-current-held-hot-plan-v1')
    custody=custody.replace('private-disk-lab-custody-v1','held-disk-lab-custody-v1').replace('pow-amo-private-suffix-hot-pair-v1','pow-amo-held-suffix-hot-pair-v1')
    custody=replace(custody,"and not os.path.lexists('/run/proofofwork-search-release.hold')",'and held_context.guard() is True')
    custody=replace(custody,"return ['/usr/bin/python3','-I','-B',str(ENTRY),'worker',plan_pin,launcher_pin]", "return ['/usr/bin/python3','-I','-B',str(ENTRY),'worker',plan_pin,launcher_pin,*held_context.arguments(read_plan(plan_pin),plan_pin)]")
    custody=replace(custody,"doc['measuredWhileHeld'] is False", "doc['measuredWhileHeld'] is True and all(doc.get(k)==v for k,v in held_context.receipt_binding(p,sha(encode(p))).items())")
    custody=replace(custody,"        self.key,self.kind,self.lab=key,p['kind'],chain['lab']", "        self.key,self.kind,self.lab=key,p['kind'],chain['lab']\n        self.held=held_context.receipt_binding(p,key)\n        require(held_context.verify_completed(p,key,apps,manager) is True,'Original held hot terminal interval differs')")
    custody=replace(custody,"'privateSizingOnly':True,'publicationAuthority':False}", "'privateSizingOnly':True,'publicationAuthority':False,'measuredWhileHeld':True,**self.held}")
    files['disk_custody.py']=typed(custody).encode()
    launch='import held_context\n'+files['disk_launcher.py'].decode()
    launch=replace(launch,"require(not os.path.lexists(HOLD),'Active Search hold')","require(held_context.guard() is True,'Original held owner withdrew')")
    launch=replace(launch,"require(all(x==unit for x in busy),'Another AMO or backup job is active')", "require(all(x in (unit,held_context.CONFIG['ownerUnit']) for x in busy),'Another AMO or backup job is active')")
    launch=function(launch,'healthy',"def healthy():\n    require(held_context.guard() is True,'Original held production service set changed')")
    launch=function(launch,'coordinated','''def coordinated():
    """The independent held capsule proves the existing parent's kernel locks."""
    require(held_context.guard() is True,'Original held lock owner withdrew')
    yield held_context.guard
    require(held_context.guard() is True,'Original held lock owner withdrew')''')
    # function() retains the original @contextmanager decorator, including failure unwinding.
    launch=replace(launch,"'/usr/bin/python3','-I','-B',str(ENTRY),'worker',plan_pin,launcher_pin]", "'/usr/bin/python3','-I','-B',str(ENTRY),'worker',plan_pin,launcher_pin,*held_context.arguments(plan,plan_pin)]")
    launch=replace(launch,'    native_end=start+RUN_SECONDS\n    deadline=start+disk_plan.HOT_WORK_SECONDS\n    hard_end=native_end+SYSTEMD_STOP_SECONDS','''    capsule_end=int(held_context._active.document['endMonotonicNs'])/1e9
    hard_end=min(start+RUN_SECONDS+SYSTEMD_STOP_SECONDS,capsule_end)
    native_end=min(start+RUN_SECONDS,hard_end-SYSTEMD_STOP_SECONDS)
    deadline=min(start+disk_plan.HOT_WORK_SECONDS,native_end-STOP_RESERVE)
    require(time.monotonic()<deadline,'Held dispatch consumed the complete work and stop interval')''')
    files['disk_launcher.py']=typed(launch).encode()
    entry=files['disk_entry.py'].decode()
    entry=function(entry,'invocation','''def invocation(argv):
    need(type(argv) is list and len(argv) in (3,5) and argv[0] in ('worker','verify')
         and HEX.fullmatch(argv[1]) and HEX.fullmatch(argv[2])
         and (len(argv)==5 if argv[0]=='worker' else len(argv)==3),
         'Expected exact held hot worker or completed custody readback')
    if argv[0]=='worker':
        need(type(argv[3]) is str and argv[3].startswith(str(NATIVE)+'/held-rehearsal-') and HEX.fullmatch(argv[4]),'Missing original held child capsule')
    return argv[0],argv[2]''')
    entry=replace(entry,"    work_deadline=None", "    import held_context\n    held_guard=held_context.begin_worker(p,key,argv[3],argv[4])\n    work_deadline=None")
    entry=replace(entry,'native=source.prepare(p,work_deadline)','native=source.prepare_held(p,work_deadline,held_guard)')
    # No held CLI action can reach the original private plan/launch branch.
    a=entry.index('MEMBERS = frozenset(');b=entry.index('\nHEX =',a)
    entry=entry[:a]+'MEMBERS = frozenset('+repr(tuple(sorted(files)))+')'+entry[b:]
    files['disk_entry.py']=typed(entry).encode()
    for name,raw in files.items():
        if name.endswith('.py'):ast.parse(raw,filename=name)
    files['RUNTIME.sha256']=inventory(files)
    return files
