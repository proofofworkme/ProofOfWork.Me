"""Networkless production profile composition and authority separation fixtures."""
import ast,copy,runpy,sys,types,unittest
from pathlib import Path
HERE=Path(__file__).resolve().parent
held=runpy.run_path(str(HERE/'test_held_cold.py'))
renderer=runpy.run_path(str(HERE/'production_render.py'))

def production_child():
    # Execute the exact production-only compiler slice, without its unrelated
    # historical file loader and without running any generated native code.
    path=HERE.parent/'activation/control_render.py';tree=ast.parse(path.read_bytes())
    f=next(n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name=='render_controls');nodes=[];active=False
    for n in f.body:
        if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id=='witness' for t in n.targets):active=True
        if active:nodes.append(n)
        if active and isinstance(n,ast.Assign) and any(isinstance(t,ast.Subscript) and isinstance(t.value,ast.Name) and t.value.id=='out' for t in n.targets):break
    ns={'PARENT':HERE.parent/'owner','replace':renderer['replace'],'out':{}}
    exec(compile(ast.Module(body=nodes,type_ignores=[]),'<actual-production-witness-compiler>','exec'),ns)
    return ns['out']['production_held_child.py']
class Production(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        held['HeldCold'].setUpClass();cls.held=held['HeldCold'].files;cls.args=held['HeldCold'].args
        cls.source_files={'production_source.py':(HERE.parent/'native-provider/production_source.py').read_bytes(),
            'production_wire.py':(HERE.parent/'activation/wire.py').read_bytes(),'production_source_binding.py':b'PRODUCTION_SOURCE={}\n'}
        cls.root='/data/amo-implementation-tests-20261201-xm9w4mzq/prepared-stage-'+cls.args['source']['sourceCommit'][:12]+'-'+'9'*32
        cls.files=renderer['render'](cls.held,production_source_files=cls.source_files,production_child_bytes=production_child(),prepared_root=cls.root,private_invocation='9'*32)
    def test_genuine_production_source_never_converts_rehearsal_or_private_proof(self):
        self.assertEqual(self.files['production_source.py'],self.source_files['production_source.py'])
        self.assertIn(b"q['qualified'] is True",self.files['production_source.py']);self.assertIn(b'POWAMOPA',self.files['production_wire.py'])
        self.assertNotIn(b'POWAMOHR',self.files['production_wire.py'])
        for name in ('disk_custody.py','disk_worker.py','held_custody.py','held_worker.py','held_source.py','held_child.py','wal_suffix.py'):
            self.assertEqual(self.files[name],self.held[name],name)
        self.assertIn(b'pow-amo-current-production-cold-plan-v1',self.files['production_plan.py'])
        self.assertIn(b'pow-amo-production-measured-canonical-suffix-wal-v1',self.files['production_wal_suffix.py'])
    def test_exact_complete_roster_and_actual_production_capsule_are_bound(self):
        self.assertEqual(renderer['inventory']({k:v for k,v in self.files.items() if k!='RUNTIME.sha256'}),self.files['RUNTIME.sha256'])
        for entry in ('disk_entry.py','held_entry.py','production_entry.py'):
            tree=ast.parse(self.files[entry]);node=next(n for n in tree.body if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id=='MEMBERS' for t in n.targets))
            names=ast.literal_eval(node.value.args[0]);self.assertEqual(set(names),set(self.files)-{'RUNTIME.sha256'})
        self.assertIn(b"FORMAT = 'pow-amo-production-calibration-child-v1'",self.files['production_child.py'])
        self.assertIn(b'proofofwork-amo-production-owner-',self.files['candidate_profile.py'])
        self.assertIn(b"PACKAGE/'production_entry.py'",self.files['production_entry.py'])
    def test_tail_retained_only_from_existing_verified_wire_and_bound_before_receipt(self):
        code=self.files['production_worker.py'].decode();self.assertEqual(code.count('read_wires(row'),1)
        self.assertLess(code.index('read_wires(row'),code.index('native.retain(row,out[1])'))
        self.assertLess(code.index("doc['tailCensusSha256']=native.tail_sha"),code.index('session.persist_receipt(doc)'))
        self.assertIn(b"'tailCensusSha256':r['tailCensusSha256']",self.files['production_wal_suffix.py'])
        self.assertIn(b"pin(doc.get('tailCensusSha256'))",self.files['production_custody.py'])
        self.assertIn(b'finally:\n        if native is not None:native.close()',self.files['production_entry.py'])
    def test_current_owner_inspector_fences_completed_tail_without_expired_child_attachment(self):
        code=self.files['production_readback.py'];self.assertIn(b"cfg['inspectEntry']",code)
        self.assertNotIn(b'Witness(',code);self.assertNotIn(b'.attach(',code)
        self.assertIn(b'production_selection.read_selection',code)
        self.assertIn(b"header['qualified']",code.replace(b"q['qualified']",b"header['qualified']"))
        self.assertIn(b"'tailCensus':descriptor if delta else None",self.files['production_selection.py'])
    def test_production_hot_client_has_separate_interpreter_and_exact_new_type(self):
        profile={};exec(self.files['candidate_profile.py'],{'__builtins__':{}},profile)
        client=renderer['client_files'](self.files,source=self.args['source'],native_root=profile['N'])
        self.assertEqual(set(client),{'production_cold_client.py','production_cold_binding.py'})
        self.assertIn(b"'production-selection'",client['production_cold_client.py'])
        self.assertIn(b'pow-amo-current-production-cold-selection-v1',client['production_cold_client.py'])
        self.assertNotIn(b'import disk_',client['production_cold_client.py'])
    def test_unbound_spool_root_and_rehearsal_capsule_compiler_are_rejected(self):
        for patch in [{'prepared_root':'/tmp/not-approved'},{'private_invocation':'0'*32},
            {'production_child_bytes':self.held['held_child.py']}]:
            with self.assertRaises(ValueError):renderer['render'](self.held,**{**dict(production_source_files=self.source_files,
                production_child_bytes=production_child(),prepared_root=self.root,private_invocation='9'*32),**patch})
    def test_owner_launch_preserves_full_stop_budget_and_observes_real_terminal(self):
        raw=self.files['production_launch.py'];self.assertIn(b"'RuntimeMaxSec=840'",raw);self.assertIn(b"'TimeoutStopSec=60'",raw)
        self.assertIn(b"'MemorySwapMax=0'",raw);self.assertIn(b'custody.reopen_authority',raw)
        self.assertIn(b'private-current-production-cold-requests-v1',raw)
        self.assertIn(b"'workSeconds':780,'stopSeconds':120",self.files['production_context.py'])

if __name__=='__main__':unittest.main()
