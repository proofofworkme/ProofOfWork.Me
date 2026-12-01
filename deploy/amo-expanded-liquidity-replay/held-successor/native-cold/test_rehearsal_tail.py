"""Actual current renderer closure; no native job or qualification authority."""
import ast,json,runpy,types,unittest
from pathlib import Path
HERE=Path(__file__).resolve().parent
production=runpy.run_path(str(HERE/'test_production_cold.py'))
renderer=runpy.run_path(str(HERE/'rehearsal_tail_render.py'))
class RehearsalTail(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        production['Production'].setUpClass();cls.original=production['Production'].files
        cls.root=production['Production'].root
        cls.files=renderer['render'](cls.original,prepared_root=cls.root,private_invocation='9'*32)
    def test_same_wire_retained_before_real_receipt_and_original_kernels_preserved(self):
        code=self.files['held_worker.py'].decode();self.assertEqual(code.count('read_wires(row'),1)
        self.assertLess(code.index('read_wires(row'),code.index('native.retain(row,out[1])'))
        self.assertLess(code.index("doc['tailCensusSha256']=native.tail_sha"),code.index('session.persist_receipt(doc)'))
        for name in ('disk_worker.py','disk_custody.py','wal_suffix.py','production_worker.py','production_wal_suffix.py','production_tail.py','production_custody.py','production_source_adapter.py'):
            self.assertEqual(self.files[name],self.original[name],name)
        self.assertIn(b'pow-amo-held-tail-census-v1',self.files['held_tail.py'])
        self.assertNotIn(b'pow-amo-production-tail-census-v1',self.files['held_tail.py'])
        self.assertIn(b"'rollbackOnly':True,'qualified':False",self.files['held_tail.py'])
    def test_completed_reader_has_current_fence_and_real_old_receipt_not_expired_witness(self):
        code=self.files['held_tail_readback.py']
        for marker in (b'context.begin_readback',b'custody.reopen_authority',b'wal.verify_segment',b'held_tail.read',b"cap['endMonotonicNs']",b"'held-cold-completion.json'"):
            self.assertIn(marker,code)
        self.assertNotIn(b'Witness(',code);self.assertNotIn(b'.attach(',code)
        self.assertIn(b'held_tail_readback.persist',self.files['held_launch.py'])
        self.assertIn(b'finally:native.close()',self.files['held_entry.py'])
    def test_completion_scope_comes_from_immutable_capsule_without_caller_deadline_extras(self):
        raw=self.files['held_tail_readback.py'];tree=ast.parse(raw);fn=next(n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name=='persist')
        cap={'owner':{'supervisorInvocationId':'a'*32},'config':{'releaseId':'fixture','sourceManifestSha256':'b'*64},
             'tip':{'height':977231,'hash':'c'*64},'holdSha256':'d'*64,'authorizationSha256':'e'*64,'qualificationSha256':'f'*64,'qualifierInvocationId':'1'*32}
        scope={**cap['owner'],**{k:cap[k] for k in ('tip','holdSha256','authorizationSha256','qualificationSha256','qualifierInvocationId')},'endMonotonicNs':'1','restorationByMs':1}
        issued={'document':cap,'path':'/fixture/capsule','sha256':'2'*64};plan={};key='3'*64;inv='4'*32
        proof={'planSha256':key,'invocationId':inv,'receiptSha256':'5'*64}
        receipt={'measuredWhileHeld':True,'qualified':False,'publicationAuthority':False,'tailCensusSha256':'6'*64}
        authority=types.SimpleNamespace(proof=proof,read=lambda _:json.dumps(receipt).encode());saved=[]
        ns={'json':json,'SOURCE':{'fixtureOnly':True},'need':lambda ok,why:None if ok else (_ for _ in ()).throw(ValueError(why)),
            'context':types.SimpleNamespace(capsule=lambda *_:(issued['path'],issued['sha256'],cap),guard=lambda:True),
            'plan_codec':types.SimpleNamespace(pin=lambda value:len(value)==64),'canonical':lambda value:json.dumps(value).encode(),
            'digest':renderer['sha'],'save':lambda path,raw:saved.append(json.loads(raw)),'path':lambda owner:'/fixture/completed'}
        exec(compile(ast.Module(body=[fn],type_ignores=[]),'<actual-completion-normalization>','exec'),ns)
        ns['persist'](plan,key,'7'*64,scope,issued,inv,'fixture-unit',authority)
        self.assertNotIn('endMonotonicNs',saved[0]['scope']);self.assertNotIn('restorationByMs',saved[0]['scope'])
        self.assertEqual(saved[0]['scope']['releaseId'],cap['config']['releaseId']);self.assertFalse(saved[0]['scope']['publicationAuthority'])
    def test_current_size_cli_requires_distinct_live_observer_and_direct_node_parent(self):
        code=self.files['held_tail_inspect.py'];witness=self.files['held_size_witness.py']
        self.assertIn(b"kind='capacity'",code);self.assertIn(b'held_size_witness.attach',code)
        self.assertIn(b'held_source.read(scope',code);self.assertIn(b'held_tail_readback.read_completed',code)
        self.assertIn(b'pow-amo-held-size-observer-v1',witness);self.assertIn(b"c['MainPID'] == str(os.getppid())",witness)
        self.assertIn(b'held-phase-size.json',witness);self.assertNotIn(b'held-phase-calibrate.json',witness)
        self.assertIn(b"argv[0]=='inspect-tail'",self.files['held_entry.py'])
        self.assertIn(b"argv[0]=='inspect-size'",self.files['held_entry.py'])
        self.assertIn(b'pow-amo-held-size-observer-readback-v1',code)
    def test_one_complete_exact_bootstrap_and_root_binding(self):
        self.assertEqual(renderer['inventory']({k:v for k,v in self.files.items() if k!='RUNTIME.sha256'}),self.files['RUNTIME.sha256'])
        for entry in ('disk_entry.py','held_entry.py','production_entry.py'):
            tree=ast.parse(self.files[entry]);node=next(n for n in tree.body if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id=='MEMBERS' for t in n.targets))
            self.assertEqual(set(ast.literal_eval(node.value.args[0])),set(self.files)-{'RUNTIME.sha256'})
        with self.assertRaises(ValueError):renderer['render'](self.original,prepared_root='/tmp/arbitrary',private_invocation='9'*32)
        with self.assertRaises(ValueError):renderer['render'](self.files,prepared_root=self.root,private_invocation='9'*32)
if __name__=='__main__':unittest.main()
