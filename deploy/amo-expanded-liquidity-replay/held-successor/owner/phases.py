"""Exact source adaptation for measured seven-phase, rollback-only maintenance."""
import ast

ORDER = ('drain', 'qualify', 'calibrate', 'stage', 'size', 'transaction', 'restore')


def replace(code, before, after):
    if code.count(before) != 1:
        raise ValueError('Current owner phase anchor differs: ' + before[:80])
    return code.replace(before, after)


def function(code, name, body):
    nodes = [n for n in ast.walk(ast.parse(code)) if isinstance(n, ast.FunctionDef) and n.name == name]
    if len(nodes) != 1:
        raise ValueError('Current owner phase function differs: ' + name)
    lines = code.splitlines(keepends=True)
    n = nodes[0]
    return ''.join(lines[:n.lineno - 1]) + body.rstrip() + '\n' + ''.join(lines[n.end_lineno:])


PLAN_DATA = '''def plan_data(doc, *, allow_controlled_drain=False):
    need(type(doc) is dict and set(doc)=={'format','releaseId','sourceManifestSha256','allocationsMs','measurements','publicationAuthority'}
         and doc['format'] in ('pow-amo-held-phase-plan-v2','pow-amo-first-rehearsal-phase-plan-v1') and doc['releaseId']==RELEASE and doc['sourceManifestSha256']==SOURCE
         and doc['publicationAuthority'] is False and type(doc['allocationsMs']) is dict and set(doc['allocationsMs'])==set(CLOCK),
         'Incorrect measured phase plan authority')
    a={k:doc['allocationsMs'][k] for k in CLOCK}
    need(all(type(a[k]) is int and CLOCK[k][0]<=a[k]<=CLOCK[k][1] for k in CLOCK)
         and sum(a.values())<=10_800_000,'Unsupported or overfull phase budget')
    measured=doc['measurements']
    need(type(measured) is dict and set(measured)=={'drain','qualify','stage','size'},'Missing independently measured phase bounds')
    first=doc['format']=='pow-amo-first-rehearsal-phase-plan-v1'
    need(not first or allow_controlled_drain is True,'First rehearsal drain deadline cannot enter production')
    for name,row in measured.items():
        if name=='drain' and first:
            need(type(row) is dict and set(row)=={'kind','evidenceSha256','sourceManifestSha256','deadlineMs','completionMeasured','publicationAuthority'}
                 and row['kind']=='deadline-controlled-first-drain-v1' and row['sourceManifestSha256']==SOURCE
                 and isinstance(row['evidenceSha256'],str) and len(row['evidenceSha256'])==64
                 and all(c in '0123456789abcdef' for c in row['evidenceSha256'])
                 and type(row['deadlineMs']) is int and row['deadlineMs']==a[name]==240_000
                 and row['completionMeasured'] is False and row['publicationAuthority'] is False,
                 'First drain must retain its original abort deadline without claiming measured completion')
            continue
        need(type(row) is dict and set(row)=={'evidenceSha256','observedMs','marginMs','upperBoundMs'}
             and isinstance(row['evidenceSha256'],str) and len(row['evidenceSha256'])==64
             and all(c in '0123456789abcdef' for c in row['evidenceSha256'])
             and all(type(row[k]) is int and row[k]>0 for k in ('observedMs','marginMs','upperBoundMs'))
             and row['upperBoundMs']==row['observedMs']+row['marginMs'] and a[name]>=row['upperBoundMs'],
             'Measured upper bound and explicit margin do not fit: '+name)
    return a
'''

CALIBRATE = '''    def calibrate_held(self,hold,qual,window):
        need(qual is self.qualification and self.calibration is None,'Different or repeated held calibration')
        args={**self.held(hold,window,'calibrate'),
              **{k:qual[k] for k in ('qualifierInvocationId','qualificationSha256')}}
        self.calibration=self.m['calibrate'](args,lambda:self.pre_writer('calibrate'))
        return self.calibration

'''


def adapt(role, code):
    if role == 'clock':
        code = replace(code, "ORDER = ('drain', 'qualify', 'stage', 'size', 'transaction', 'restore')", 'ORDER = ' + repr(ORDER))
    elif role == 'driver':
        code = replace(code, "FORWARD=('drain','qualify','stage','size','transaction')", 'FORWARD=' + repr(ORDER[:-1]))
    elif role == 'owning':
        code = replace(code, "CLOCK={'drain':(10_000,240_000),'qualify':(300_000,3_900_000),'stage':(300_000,3_900_000),", "CLOCK={'drain':(10_000,240_000),'qualify':(300_000,3_900_000),'calibrate':(2_760_000,2_760_000),'stage':(300_000,3_900_000),")
        code = function(code, 'plan_data', PLAN_DATA)
        code = replace(code, 'phases=plan_data(plan)', 'phases=plan_data(plan,allow_controlled_drain=True)')
        code = replace(code, "need(reviewed.get('exactCurrentScope') is True and reviewed.get('publicationAuthority') is False\n         and reviewed.get('liveHeadroomVerified') is True and isinstance(reviewed.get('checkpoint'),dict),\n         'Current exact capacity precheck failed; do not consume the window')", "need(reviewed.get('maintenanceReady') is True and reviewed.get('exactCurrentScope') is False\n         and reviewed.get('publicationAuthority') is False and reviewed.get('liveHeadroomVerified') is True\n         and isinstance(reviewed.get('selectedTip'),dict) and reviewed.get('phaseMeasurements')==plan['measurements'],\n         'Measured maintenance readiness failed; do not consume the window')")
        code = replace(code, 'capacity,watch=capacity_bundle.build(identity=identity,window=window,phase=phase,prechecked=reviewed)', 'calibrate,capacity,watch=capacity_bundle.build(identity=identity,window=window,phase=phase,prechecked=reviewed)')
        code = replace(code, 'adapters=ports.bind_ports(identity,window,guard,runtime_env,capacity=capacity,capacity_watch=watch)', 'adapters=ports.bind_ports(identity,window,guard,runtime_env,calibrate=calibrate,capacity=capacity,capacity_watch=watch,prepare_qualification=capacity_bundle.prepare_qualification,capacity_bundle=capacity_bundle)')
        code = replace(code, 'v=original(deadline,read_guard,prefix_height)', "v=original(deadline,read_guard,reviewed['selectedTip']['height'] if prefix_height is None else prefix_height)")
        code = replace(code, "need(v['tip']==reviewed['checkpoint'],'Checkpoint changed before hold; leave services running')", "need(capacity_bundle.bind_incumbent(v) is True,'Current checkpoint exceeds measured maintenance readiness; leave services running')")
    elif role == 'bind':
        code = replace(code, "        self.qualification=self.m['qualify'](self.held(hold,window,'qualify'),", "        scope=self.held(hold,window,'qualify')\n        need(self.pre_writer('qualify') is True and self.m['prepare_qualification'](scope,lambda:self.pre_writer('qualify')) is True and self.pre_writer('qualify') is True,'Native preparation prefix custody unavailable')\n        self.qualification=self.m['qualify'](scope,")
        code = replace(code, 'self.pins=None', 'self.pins=None\n        self.calibration=None')
        code = replace(code, '    def stage_frames(self,hold,qual,window):', CALIBRATE + '    def stage_frames(self,hold,qual,window):')
        code = replace(code, "need(qual is self.qualification,'Different held qualification')", "need(qual is self.qualification and self.calibration is not None,'Missing exact held calibration before staging')")
        code = replace(code, "'make_hold','qualify_held','stage_frames'", "'make_hold','qualify_held','calibrate_held','stage_frames'")
    elif role == 'cycle':
        code = replace(code, "        ops['budget']('stage')", """        ops['budget']('calibrate')
        calibration=ops['calibrate_held'](hold,qual,window)
        need(private(calibration) and calibration.get('measuredWhileHeld') is True
             and calibration.get('tip')==hold['tip'] and calibration.get('holdSha256')==hold['holdSha256']
             and calibration.get('qualificationSha256')==qual['qualificationSha256']
             and exact(calibration,'calibrationSha256'),'Fresh held physical calibration not verified')
        ops['budget']('stage')""")
        code = replace(code, """        need(private(stage) and stage['result']['qualificationSha256']==qual['qualificationSha256'] and
             exact(stage,'requestSha256'),'Actual stage terminal could not be tied to held qualification')""", """        need(private(stage) and set(stage)=={'journalPins','publicationAuthority'}
             and type(stage.get('journalPins')) is dict
             and set(stage['journalPins'])=={'qualificationSha256','qualifierInvocationId','stageResultSha256'}
             and stage['journalPins']['qualificationSha256']==qual['qualificationSha256']
             and stage['journalPins']['qualifierInvocationId']==qual['qualifierInvocationId']
             and exact(stage['journalPins'],'stageResultSha256'),
             'Actual owner metadata stage is not bound to the held qualification and persisted result')""")
    elif role == 'ports':
        code = replace(code, 'def bind_ports(identity,window,check_backup,runtime_env,*,capacity,capacity_watch):', 'def bind_ports(identity,window,check_backup,runtime_env,*,calibrate,capacity,capacity_watch,prepare_qualification,capacity_bundle):')
        code = replace(code, "need(callable(capacity) and callable(capacity_watch),'No exact held capacity implementation')", "need(callable(prepare_qualification) and callable(calibrate) and callable(capacity) and callable(capacity_watch),'No exact held calibration/capacity implementation')")
        code = replace(code, "'close':close,'verify_custody':verify_custody,'capacity':capacity,'capacity_watch':capacity_watch,", "'close':close,'verify_custody':verify_custody,'calibrate':calibrate,'prepare_qualification':prepare_qualification,'capacity':capacity,'capacity_watch':capacity_watch,")
        code = replace(code, "    nodes={k:load(k,*v) for k,v in PINS.items()}",
            "    need(all(callable(getattr(capacity_bundle,k,None)) for k in ('stage','close','verify_custody','bind_runtime')), 'Actual current custody ports required')\n"
            "    nodes={k:load(k,*v) for k,v in PINS.items() if k in ('incumbent','child','runtime','qualify','writer','postwriter')}")
        code = function(code,'close',"    def close(p,guard,armed):\n        return capacity_bundle.close(p,guard,armed)\n")
        code = function(code,'verify_custody',"    def verify_custody(custody,qual):\n        return capacity_bundle.verify_custody(custody,qual)\n")
        before="""      'bind_runtime':lambda phase,incumbent,post:nodes['runtime'].bind_original_node(
                      attempt=identity['attempt'],supervisor_sha=identity['supervisorSha256'],
                      restore_plan_path=W/'amo-held-runtime-restore-plan.py',read_incumbent_bounded=incumbent,
                      run_postwriter_bounded=post,check_backup=check_backup,drain_budget=phase,
                      restoration_by_ms=window['restorationByMs']),"""
        code = replace(code,before,"      'bind_runtime':bind_runtime,")
        code = replace(code,"    return {\n      'read_incumbent':", """    def bind_runtime(phase,incumbent,post):
        runtime=nodes['runtime'].bind_original_node(
            attempt=identity['attempt'],supervisor_sha=identity['supervisorSha256'],
            restore_plan_path=W/'amo-held-runtime-restore-plan.py',read_incumbent_bounded=incumbent,
            run_postwriter_bounded=post,check_backup=check_backup,drain_budget=phase,
            restoration_by_ms=window['restorationByMs'])
        need(capacity_bundle.bind_runtime(runtime) is True,'Original runtime was not bound to current custody')
        return runtime
    return {
      'read_incumbent':""")
        code = replace(code,"'stage':lambda a,g:nodes['stage'].stage(a,pre_writer=g,runtime_env=runtime_env,child=child),",
                            "'stage':lambda a,g:capacity_bundle.stage(a,g),")

    ast.parse(code)
    return code
