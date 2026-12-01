"""VPS-only networkless held cold composition and refusal tests."""
import ast,copy,runpy,sys,types,unittest
from pathlib import Path
HERE=Path(__file__).resolve().parent
cold=runpy.run_path(str(HERE/'test_cold.py'))
render=runpy.run_path(str(HERE/'held_render.py'))

def function(raw,name):
    return next(n for n in ast.parse(raw).body if isinstance(n,(ast.FunctionDef,ast.ClassDef)) and n.name==name)

class HeldCold(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.args=cold['fixture']();cls.private=cold['renderer']['render'](cold['RETAINED'],**cls.args)
        cls.files=render['render'](cls.private,held_source_files={
            'held_source.py':(HERE.parent/'native-provider/held_source.py').read_bytes(),
            'held_wire.py':b'# Explicit composition fixture only; no native entry executes.\n',
            'held_source_binding.py':b'HELD_SOURCE={}\n'},held_child_bytes=(HERE.parent/'owner/held_child.py').read_bytes())
    def setUp(self):
        self.saved={k:sys.modules.get(k) for k in ('candidate_profile','held_plan','held_child','held_context')}
        for module,file in [('candidate_profile','candidate_profile.py'),('held_plan','held_plan.py'),('held_child','held_child.py'),('held_context','held_context.py')]:
            m=types.ModuleType(module);sys.modules[module]=m;exec(compile(self.files[file],file,'exec'),vars(m))
        self.profile=sys.modules['candidate_profile'];self.plan=sys.modules['held_plan'];self.context=sys.modules['held_context']
    def tearDown(self):
        for k,v in self.saved.items():
            if v is None:sys.modules.pop(k,None)
            else:sys.modules[k]=v
    def sample(self):
        held={'supervisorInvocationId':'1'*32,'qualifierInvocationId':'2'*32,'qualificationSha256':'3'*64,'holdSha256':'4'*64,'authorizationSha256':'5'*64}
        p={'format':self.plan.FORMAT,'kind':'wal','attempt':'fixture-held','publicationAuthority':False,'sourceManifestSha256':self.args['source']['sourceManifestSha256'],
           'runtimeSha256':self.profile.HELD_RUNTIME,'launcherSha256':'6'*64,'before':{'height':978294,'hash':'7'*64},'tip':{'height':978295,'hash':'8'*64},
           'replaySha256':held['qualificationSha256'],'replay':{'invocationId':'9'*32,'planSha256':'a'*64,'resultSha256':'b'*64,'qualificationSha256':'c'*64},
           'coldLineage':{'requestSha256':'d'*64,'selectionSha256':'e'*64},'held':held}
        doc={'format':'pow-amo-held-calibration-child-v1','config':self.context.CONFIG,'owner':{'attempt':'amo-250k-fixture','supervisorInvocationId':'1'*32,
            'supervisorPid':'123','supervisorStartTicks':'456','supervisorSha256':'f'*64,'bootId':self.profile.BOOT},
            **{k:v for k,v in held.items() if k!='supervisorInvocationId'},'holdIdentity':[1,2,3,4,5,0,0],'tip':p['tip'],
            'phaseSha256':'a'*64,'phaseEndMonotonicNs':'2760000000001','restorationByMs':10800001,'issuedAtMs':1,'issuedAtMonotonicNs':'1','endMonotonicNs':'900000000001',
            'child':{'kind':'cold','unit':'proofofwork-amo-held-wal-suffix-current-cccccccc-fixture-held.service',
                'entry':self.profile.N+'/private-current-cold-v1/held_entry.py','entrySha256':'b'*64,'planSha256':'c'*64,'workSeconds':780,'stopSeconds':120},
            'preparation':{'replay':p['replay'],'coldLineage':p['coldLineage'],'sourceInventories':{'cold':'6'*64}},'measuredWhileHeld':True,'publicationAuthority':False}
        return p,doc
    def test_distinct_held_plan_refuses_unbounded_tail_and_private_authority(self):
        p,_=self.sample();self.plan.validate(p,p['launcherSha256'])
        for patch in [{'format':'pow-amo-current-cold-wal-plan-v1'},{'publicationAuthority':True},{'kind':'hot'},
                      {'tip':{'height':978311,'hash':'8'*64}},{'tip':p['before']},{'replaySha256':'0'*64}]:
            with self.assertRaises(ValueError):self.plan.validate({**p,**patch},p['launcherSha256'])
    def test_actual_capsule_binds_fresh_rows_original_preparation_and_full900seconds(self):
        p,d=self.sample();self.context.check_plan(p,'c'*64,d)
        for mutate in [lambda x:x['child'].update(workSeconds=840,stopSeconds=60),lambda x:x.update(holdSha256='0'*64),
                       lambda x:x['preparation']['replay'].update(resultSha256='0'*64),lambda x:x.update(qualificationSha256='0'*64)]:
            changed=copy.deepcopy(d);mutate(changed)
            with self.assertRaises(ValueError):self.context.check_plan(p,'c'*64,changed)
    def test_same_completed_capsule_reopens_under_current_guard_without_using_expired_guard(self):
        p,doc=self.sample();key='c'*64;path='/fixture/original-capsule';cap='f'*64
        self.context.capsule=lambda *_:(path,cap,doc)
        self.context._active=lambda:(_ for _ in ()).throw(AssertionError('Expired witness must not run'))
        self.context._selected=(p,key);calls=[]
        guard=lambda:calls.append(True) or True
        self.context.begin_readback(p,key,path,cap,guard)
        self.context.begin_readback(p,key,path,cap,guard)
        self.assertGreaterEqual(len(calls),4)
        with self.assertRaises(ValueError):self.context.begin_readback({**p,'attempt':'different'},key,path,cap,guard)
    def test_original_pg_mount_sampling_stop_and_sql_kernels_are_retained(self):
        for name in ('physical_mount','check_layout','wal_allocated','watch_child','init_layout','postgres_args','pg_spawn','DirectWorker','end_child','ready_postmaster','ctl','Cluster','interruptions'):
            self.assertEqual(ast.dump(function(self.private['disk_launcher.py'],name),include_attributes=False),
                             ast.dump(function(self.files['held_launcher.py'],name),include_attributes=False),name)
        for name in ('_physical','_verified_rows'):
            self.assertEqual(ast.dump(function(self.private['disk_custody.py'].replace(b'pow-amo-private-',b'pow-amo-held-'),name),include_attributes=False),
                             ast.dump(function(self.files['held_custody.py'],name),include_attributes=False),name)
        for name in ('segment_scope','binary_row','control_fields'):
            self.assertEqual(ast.dump(function(self.private['wal_suffix.py'],name),include_attributes=False),
                             ast.dump(function(self.files['held_wal_suffix.py'],name),include_attributes=False),name)
        self.assertIn(b'held_context.work_deadline()',self.files['held_launcher.py'])
        self.assertIn(b'RUN_SECONDS = 840',self.files['held_launcher.py'])
        self.assertIn(b"'stopSeconds']==120",self.files['held_context.py'])
        self.assertIn(b'and held_context.guard() is True',self.files['held_wal_suffix.py'])
    def test_private_nohold_path_and_completed_capsule_identity_remain_separate(self):
        for name in ('disk_launcher.py','disk_custody.py','disk_worker.py','wal_suffix.py','disk_peer.py'):
            self.assertEqual(self.files[name],self.private[name])
        readback=ast.unparse(function(self.files['held_context.py'],'begin_readback'))
        self.assertIn('caller_guard()',readback);self.assertNotIn('Witness(',readback);self.assertNotIn('attach(',readback)
        self.assertIn(b"measured['terminalMonotonicUs']<=int(cold['endMonotonicNs'])//1000",self.files['held_selection.py'])
        self.assertIn(b"len(selector)==0 and q['tip']==prefix['selected']==private['tip']",self.files['held_selection.py'])
        client=render['client_files'](self.files,source=self.args['source'],native_root=self.profile.N)
        self.assertEqual(set(client),{'held_cold_client.py','held_cold_binding.py'})
        self.assertNotIn(b'import disk_',client['held_cold_client.py'])
        self.assertIn(b'child.wait()',client['held_cold_client.py'])
        self.assertEqual(render['inventory']({k:v for k,v in self.files.items() if k!='RUNTIME.sha256'}),self.files['RUNTIME.sha256'])

if __name__=='__main__':unittest.main()
