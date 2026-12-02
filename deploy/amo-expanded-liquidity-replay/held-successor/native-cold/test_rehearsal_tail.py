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
    def test_both_rendered_tail_profiles_accept_bounded_namespace_splits(self):
        check=runpy.run_path(str(HERE/'test_production_tail.py'))['allocation_contract']
        for name,root_name in (('production_tail.py','PRODUCTION_PREPARED_ROOT'),('held_tail.py','HELD_PREPARED_ROOT')):
            with self.subTest(profile=name):check(self,self.files[name],root_name)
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
    def test_generated_tail_origins_preserve_seed_while_accepting_authenticated_current_continuation(self):
        import copy,re
        profile={};exec(self.files['candidate_profile.py'],{'__builtins__':{}},profile)
        canonical=lambda v:(json.dumps(v,sort_keys=True,separators=(',',':'),ensure_ascii=True)+'\n').encode()
        need=lambda ok,why:None if ok else (_ for _ in ()).throw(ValueError(why))
        source=profile['SOURCE'];seed='9'*32
        replay={'invocationId':'1'*32,'planSha256':'2'*64,'resultSha256':'3'*64,'qualificationSha256':'4'*64}
        selected={'height':978315,'hash':'a'*64};tip={'height':978316,'hash':'b'*64}
        owner={'attempt':'amo-250k-fixture','supervisorInvocationId':'c'*32,'supervisorPid':'100','supervisorStartTicks':'200','supervisorSha256':'d'*64,'bootId':'e'*32}
        held={'supervisorInvocationId':owner['supervisorInvocationId'],'qualifierInvocationId':'f'*32,'qualificationSha256':'1'*64,'holdSha256':'2'*64,'authorizationSha256':'3'*64}
        cold={'requestSha256':'4'*64,'selectionSha256':'5'*64}
        selector={'runtimeSha256':'6'*64,'invocationId':'7'*32,'planSha256':'8'*64,'resultSha256':'9'*64}
        header={'sourceBinding':source,'preparedRoot':self.root,'replay':replay,'selected':selected,'frames':selected['height']-977229,'publicationAuthority':False}
        terminal={'fixtureOnly':True,'invocationId':selector['invocationId']}
        prefix={'completed':True,'publicationAuthority':False,'sourceBinding':source,'preparedRoot':self.root,'seedReplayInvocationId':seed,
                'resultSha256':selector['resultSha256'],'header':header,'selected':selected,'terminal':terminal,'terminalEvidenceSha256':renderer['sha'](canonical(terminal))}
        scope={**owner,**held,'tip':tip,'sourceManifestSha256':source['sourceManifestSha256']}
        tree=ast.parse((HERE.parent/'native-admission/calibration.py').read_bytes());fn=next(n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name=='census_origin')
        ns={'re':re,'need':need,'sha':renderer['sha'],'canonical':canonical}
        exec(compile(ast.Module(body=[fn],type_ignores=[]),'<actual-parent-census-origin>','exec'),ns)
        value=ns['census_origin'](prefix,selector,source=source,prepared_root=self.root,replay=replay,cold_lineage=cold,scope=scope)
        plan={'replay':replay,'coldLineage':cold,'before':selected,'tip':tip,'held':held,'launcherSha256':renderer['sha'](self.files['RUNTIME.sha256'])}
        doc={'owner':owner,'preparation':{'replay':replay,'coldLineage':cold,'sourceInventories':{'cold':plan['launcherSha256'],'census':selector['runtimeSha256']}}}
        report={'format':'pow-amo-completed-chunk-census-readback-v1','header':header,'terminal':terminal,'resultSha256':selector['resultSha256'],
                'seedReplayInvocationId':seed,'frames':header['frames'],'wholePreparedTreeVerified':False,'publicationAuthority':False}
        self.assertNotEqual(replay['invocationId'],seed)
        for name,prefix_name in (('production_tail.py','PRODUCTION'),('held_tail.py','HELD')):
            with self.subTest(profile=name):
                node=next(n for n in ast.parse(self.files[name]).body if isinstance(n,ast.FunctionDef) and n.name=='origin_matches')
                actual={'re':re,'need':need,'sha':renderer['sha'],'canonical':canonical,'SOURCE':source,
                        prefix_name+'_PREPARED_ROOT':self.root,prefix_name+'_PRIVATE_INVOCATION':seed}
                exec(compile(ast.Module(body=[node],type_ignores=[]),'<actual-generated-tail-origin>','exec'),actual)
                check=actual['origin_matches'];self.assertEqual(check(value,report,plan,doc),selector)
                for changed in ('descriptor_seed','chain_seed','current_replay','owner','prefix','runtime'):
                    a,b,c,d=map(copy.deepcopy,(value,report,plan,doc))
                    if changed=='descriptor_seed':a['seedReplayInvocationId']='0'*32
                    elif changed=='chain_seed':b['seedReplayInvocationId']='0'*32
                    elif changed=='current_replay':b['header']['replay']['invocationId']=seed
                    elif changed=='owner':a['owner']['supervisorInvocationId']='0'*32
                    elif changed=='prefix':b['header']['selected']['height']-=1
                    elif changed=='runtime':d['preparation']['sourceInventories']['census']='0'*64
                    with self.subTest(refusal=changed),self.assertRaises(ValueError):check(a,b,c,d)
        self.assertIn(b"/'held-prepared-census.json'",self.files['held_tail.py'])
        self.assertNotIn(b"/'production-prepared-census.json'",self.files['held_tail.py'])

    def test_one_complete_exact_bootstrap_and_root_binding(self):
        self.assertEqual(renderer['inventory']({k:v for k,v in self.files.items() if k!='RUNTIME.sha256'}),self.files['RUNTIME.sha256'])
        for entry in ('disk_entry.py','held_entry.py','production_entry.py'):
            tree=ast.parse(self.files[entry]);node=next(n for n in tree.body if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id=='MEMBERS' for t in n.targets))
            self.assertEqual(set(ast.literal_eval(node.value.args[0])),set(self.files)-{'RUNTIME.sha256'})
        with self.assertRaises(ValueError):renderer['render'](self.original,prepared_root='/tmp/arbitrary',private_invocation='9'*32)
        with self.assertRaises(ValueError):renderer['render'](self.files,prepared_root=self.root,private_invocation='9'*32)
if __name__=='__main__':unittest.main()
