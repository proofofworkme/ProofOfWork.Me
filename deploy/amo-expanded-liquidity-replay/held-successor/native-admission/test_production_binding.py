"""In-memory source composition contracts; these fixtures convey no native authority."""
import ast,copy,runpy,sys,types,unittest
from pathlib import Path
from unittest.mock import patch
HERE=Path(__file__).resolve().parent
loader=runpy.run_path(str(HERE/'package_loader.py'))

def loaded(name):
    stubs={'production_binding':types.SimpleNamespace(BINDING={}),
        'package_loader':types.SimpleNamespace(**{k:v for k,v in loader.items() if not k.startswith('__')}),
        'calibration':types.SimpleNamespace(ProductionCalibration=object,census_origin=object),
        'current_chain':types.SimpleNamespace(), 'resource_guard':types.SimpleNamespace()}
    with patch.dict(sys.modules,stubs):return runpy.run_path(str(HERE/name))

class ProductionBindings(unittest.TestCase):
    def test_scoped_packages_do_not_share_generic_imported_globals(self):
        def package(value):
            p=loader['Package'].__new__(loader['Package']);p.root=Path('/unexecuted-fixture/'+value);p.modules={}
            p.source={'disk_plan.py':('SOURCE='+repr(value)).encode(),'entry.py':b'import disk_plan\ndef read():return disk_plan.SOURCE\n'}
            return p
        a,b=package('cold'),package('hot')
        self.assertEqual(a.module('entry').read(),'cold');self.assertEqual(b.module('entry').read(),'hot')
        a.module('disk_plan').SOURCE='changed-cold'
        self.assertEqual(b.module('entry').read(),'hot');self.assertNotIn('disk_plan',sys.modules)
        with self.assertRaises(ValueError):a.module('../unreviewed')
    def test_production_binding_exposes_all_actual_cycle_ports_only(self):
        module=loaded('production_bundle.py');cls=module['ProductionBundle']
        required={'verify_rehearsal','capture_incumbent','persist_intent','make_hold','qualify_publication','calibrate_held','stage_frames','close_stage',
            'read_current_capacity','install_candidate_runtime','run_publication','reconcile_publication','verify_no_commit','restore_original_runtime',
            'restore_exact_incumbent','resume_committed_candidate','contain_committed_candidate','record_reconciliation_needed'}
        self.assertTrue(all(callable(getattr(cls,name)) for name in required))
        tree=ast.parse((HERE/'production_bundle.py').read_text());bind=next(n for n in ast.walk(tree) if isinstance(n,ast.FunctionDef) and n.name=='bind_production')
        returned=next(n for n in ast.walk(bind) if isinstance(n,ast.DictComp))
        actual=set(ast.literal_eval(returned.generators[0].iter));self.assertEqual(actual,required)
        self.assertFalse({'verify_window','budget','record_terminal'}&actual)
    def test_runtime_plan_reader_uses_authenticated_runtime_cap_before_ports(self):
        m=loaded('production_bundle.py');b=m['ProductionBundle'].__new__(m['ProductionBundle'])
        runtime=runpy.run_path(str(HERE.parent/'activation/runtime.py'))
        cap=runtime['MAX_PLAN_BYTES'];self.assertEqual(cap,12*1024**2)
        # Exercise the actual bind/read path with a canonical plan larger than the old 8 MiB reader.
        plan={'format':'nonoperational-reader-fixture','sourceBytes':'x'*(8*1024**2+64)}
        raw=m['canonical'](plan);seen=[];captured=[]
        b.root=Path('/nonoperational-fixture');b.folder=b.root/'owner';b.owner_guard=None;b.env={}
        b.request={'attempt':'amo-250k-fixture','runtimePlanSha256':m['sha'](raw)};b.prechecked={}
        b.profile={'sourceBinding':{'sourceManifestSha256':'a'*64}}
        b.m={'runtime':types.SimpleNamespace(MAX_PLAN_BYTES=cap),
             'runtime_ports':types.SimpleNamespace(RuntimePorts=lambda **kw:captured.append(kw) or object()),
             'scoped_source':types.SimpleNamespace(__file__='/unexecuted-scoped-source.py')}
        def protected(path,pin,limit,**kw):
            seen.append((str(path),limit))
            if str(path).endswith('production-runtime-plan-amo-250k-fixture.json'):
                if len(raw)>limit:raise ValueError('bounded protected runtime read')
                self.assertEqual(pin,m['sha'](raw));return raw
            return b'{}'
        with patch.dict(b.bind_production.__globals__,{'protected':protected}),patch.object(Path,'read_bytes',return_value=b'fixture source'):
            b.bind_production(identity={},window={},phase=object(),prechecked=b.prechecked,request=b.request,
                              check_backup=lambda:True,verify_owner=lambda:True,write=lambda *a:None)
        self.assertEqual(seen[0][1],cap);self.assertEqual(captured[0]['runtime_plan'],plan)
        self.assertEqual(seen[1][1],2*1024**2) # source manifest remains separately bounded
        b.owner_guard=None;b.m['runtime'].MAX_PLAN_BYTES=len(raw)-1
        with patch.dict(b.bind_production.__globals__,{'protected':protected}):
            with self.assertRaisesRegex(ValueError,'bounded protected runtime read'):
                b.bind_production(identity={},window={},phase=object(),prechecked=b.prechecked,request=b.request,
                                  check_backup=lambda:True,verify_owner=lambda:True,write=lambda *a:None)
        self.assertEqual(len(captured),1)
    def test_production_chain_is_distinct_and_requires_real_original_prefix(self):
        f=runpy.run_path(str(HERE/'test_current_chain.py'))['fixture']();m=runpy.run_path(str(HERE/'current_chain.py'))
        f['held'].update(format='work-amo-production-qualification-v1',qualified=True)
        del f['held']['rollbackOnly'];del f['held']['publishAdmission']
        f['held_selection']['format']='pow-amo-current-production-cold-selection-v1'
        f['historical']['historicalRowsSha256']=[m['digest'](r) for r in f['held']['blocks'][:875]]
        f['historical']['historicalMeasurements']={'fixtureOnly':True}
        args={('qualification' if k=='held' else k):v for k,v in f.items()}
        self.assertFalse(m['join_production'](**args)['publicationAuthority'])
        with self.assertRaises(ValueError):m['join'](**f)
        bad=copy.deepcopy(args);bad['historical']['historicalRowsSha256'][0]='f'*64
        with self.assertRaisesRegex(ValueError,'875 native'):m['join_production'](**bad)
    def test_production_calibration_rejects_rollback_or_missing_scope(self):
        with patch.dict(sys.modules,{'package_loader':types.SimpleNamespace(**{k:v for k,v in loader.items() if not k.startswith('__')})}):
            m=runpy.run_path(str(HERE/'calibration.py'))
        q={'format':'work-amo-held-rollback-evidence-v1','qualified':False,'publicationAuthority':False}
        with self.assertRaises(ValueError):m['ProductionCalibration'](cold=None,hot=None,source={},release='fixture',preparation={},scope={},qualification=q,deadline=1,guard=lambda:True)
    def recovery_fixture(self):
        m=loaded('production_bundle.py');b=m['ProductionBundle'].__new__(m['ProductionBundle']);events=[]
        b.phase=types.SimpleNamespace(current={'phase':'restore'},remaining_forward=lambda name:events.append(('phase',name)))
        b.fence=lambda:True;b.profile={};b.identity={'attempt':'amo-250k-fixture'};b.inv='1'*32;b.folder=Path('/nonoperational-fixture')
        b.permit=None;b.recovery_absence=None;b.recovery_proof=None;b.capacity={'reservation':{'fixtureOnly':True}};b.writer_birth=None;b.current_qsha='a'*64
        b.runtime_ports=types.SimpleNamespace(recovery_deadline=lambda:events.append('recovery-deadline'))
        b.m={'writer_absence':types.SimpleNamespace(observe=lambda **kw:events.append('actual-absence') or {'writerProcessesAbsent':True,'publicationAuthority':False}),
                            'effects':types.SimpleNamespace(STOP=('stopped',))}
        proof={'proofSha256':'b'*64,'independentNoCommitObserved':True,'originalRuntimeSafeToRestore':True,'writerPermitAbsent':True,
                            'exactIncumbentObserved':True,'holdSha256':'c'*64,'publicationAuthority':False}
        b.effects=types.SimpleNamespace(audit_drain=lambda:(('stopped',),{}),
                        independent_restore_proof=lambda *a:events.append(('actual-original-proof',a[-1])) or proof,
                        gate=types.SimpleNamespace(recheck=lambda p:events.append('one-use-proof-rechecked') or p is proof))
        b.write=lambda name,value:events.append(name) or 'd'*64
        globals_=b.phase_guard.__globals__;globals_['resource_guard']=types.SimpleNamespace(observe=lambda:{},validate=lambda *a,**kw:events.append(('resource-floor',kw['writer_observed'])))
        return b,events,proof
    def test_unknown_writer_birth_uses_recovery_floor_only_after_actual_absence(self):
        b,events,_=self.recovery_fixture();b.permit={'actualPermitScope':True}
        b.phase_guard();self.assertIn(('resource-floor',False),events)
        b.enter_recovery();b.phase_guard();self.assertIn('actual-absence',events);self.assertEqual(events[-1],('resource-floor',True))
        b,events,_=self.recovery_fixture();b.m['writer_absence'].observe=lambda **k:(_ for _ in ()).throw(ValueError('actual writer remains'))
        with self.assertRaises(ValueError):b.enter_recovery()
        self.assertIsNone(b.recovery_absence)
    def test_no_permit_failure_requires_fresh_original_proof_and_reuses_one_use_gate(self):
        b,events,proof=self.recovery_fixture();hold={'tip':{'height':978316,'hash':'e'*64}}
        with patch('os.path.lexists',return_value=False):result=b.recover_without_permit({},hold,{})
        self.assertEqual(result['outcome'],'not-committed');self.assertIn(('actual-original-proof',False),events)
        self.assertIs(b.verify_no_commit({},hold,{},True,result),proof)
        self.assertEqual(events.count(('actual-original-proof',False)),1);self.assertIn('one-use-proof-rechecked',events)
        b,events,_=self.recovery_fixture()
        with patch('os.path.lexists',return_value=True):
            with self.assertRaises(ValueError):b.recover_without_permit({},hold,{})
        self.assertNotIn(('actual-original-proof',False),events)
if __name__=='__main__':unittest.main()
