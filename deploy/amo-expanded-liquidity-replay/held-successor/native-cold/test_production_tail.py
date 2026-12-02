"""Tiny VPS-only actual spool roundtrip; no service, DB or authority execution."""
import ast,copy,gzip,hashlib,json,os,re,runpy,shutil,stat,tempfile,time,types,unittest,zlib
from pathlib import Path
from unittest.mock import patch
HERE=Path(__file__).resolve().parent
TMP=Path('/data/amo-implementation-tests-20261201-xm9w4mzq/tmp')
codec=types.SimpleNamespace(**runpy.run_path(str(HERE.parent/'native-admission/chunk_census.py')))
def allocation_contract(test,raw,root_name):
    nodes=[n for n in ast.parse(raw).body if isinstance(n,ast.FunctionDef) and n.name=='allocation' or
           isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id=='MAX_FRAMES' for t in n.targets)]
    root=Path('/fixture/prepared');ns={'os':os,'need':codec.need,'need_dir':lambda p:Path(p),root_name:str(root),
        'spool_stat':lambda p:{'allocatedBytes':512}}
    exec(compile(ast.Module(body=nodes,type_ignores=[]),'<actual-tail-allocation>','exec'),ns)
    test.assertEqual(ns['MAX_FRAMES'],1344)
    def run(count,nested=False,blocks=1):
        names=['namespace-'+str(i) for i in range(count)]
        rows=[(str(root),names,[])]+[(str(root/n),['foreign-nested'] if nested else [],['payload']) for n in names]
        with patch.object(os,'walk',return_value=iter(rows)),patch.object(Path,'lstat',return_value=types.SimpleNamespace(st_blocks=blocks)):
            return ns['allocation']()
    test.assertEqual(run(1344),(2*1344+1)*512)
    with test.assertRaisesRegex(ValueError,'segment count'):run(1345)
    with test.assertRaisesRegex(ValueError,'nesting'):run(1,nested=True)
    with test.assertRaisesRegex(ValueError,'physical policy'):run(0,blocks=48*1024**3//512+1)

class MemoryAllocation(unittest.TestCase):
    def test_continued_namespaces_and_actual_allocation_remain_finite(self):
        allocation_contract(self,(HERE/'production_tail.py').read_bytes(),'PRODUCTION_PREPARED_ROOT')

@unittest.skipUnless(TMP.is_dir(),'approved isolated VPS scratch required')
class TailFiles(unittest.TestCase):
    def setUp(self):
        self.base=Path(tempfile.mkdtemp(prefix='tail-files-',dir=TMP));self.prepared=self.base/'prepared';self.prepared.mkdir(mode=0o700)
        owner=self.base/('production-owner-'+'1'*32);owner.mkdir(mode=0o700)
        raw=(HERE.parent/'native-admission/chunk_entry.py').read_text();names={'need','sha','pin','need_dir','stable','protected','fsync_dir','save','spool_stat'}
        nodes=[n for n in ast.parse(raw).body if isinstance(n,ast.FunctionDef) and n.name in names]
        files={'hashlib':hashlib,'os':os,'re':re,'stat':stat,'Path':Path};exec(compile(ast.Module(body=nodes,type_ignores=[]),'<actual-protected-file-helpers>','exec'),files)
        class Observer:
            existingChunkVerificationBytes=0
            def __init__(self,source,*_):self.source=source;self.closed=False
            def observe(self,chunks):
                codec.need(chunks==[[codec.sha(self.source.current),len(self.source.current)]],'fixture input differs');return [None]*len(chunks)
            def finish(self):self.closed=True;return {'tableoid':'1','relfilenode':'2','xidEpoch':'0','catalogSha256':'3'*64,'storageContractSha256':'4'*64}
            def close(self):self.closed=True
        self.ns={**files,'gzip':gzip,'json':json,'time':time,'zlib':zlib,'codec':codec,'need':codec.need,'sha':codec.sha,'canonical':codec.canonical,
                 'context':types.SimpleNamespace(capsule=lambda *_:('fixture','a'*64,{})),
                 'custody':types.SimpleNamespace(encode=codec.canonical),'chunk_observer':types.SimpleNamespace(Observer=Observer),
                 'SOURCE':{'fixtureOnly':True},'N':str(self.base),'RELEASE':'c'*12+'-20261201T000000Z','PRODUCTION_PREPARED_ROOT':str(self.prepared),
                 'PRODUCTION_PRIVATE_INVOCATION':'9'*32}
        nodes=[n for n in ast.parse((HERE/'production_tail.py').read_text()).body if not isinstance(n,(ast.Import,ast.ImportFrom))]
        exec(compile(ast.Module(body=nodes,type_ignores=[]),'<actual-tail-file-source>','exec'),self.ns)
        # Filesystem cases isolate physical bytes; origin contracts run independently below.
        self.ns['verify_origin']=lambda *a:'f'*64
        wire=b'\x01{}';row={'height':978295,'hash':'5'*64,'oldNativeSha256':'6'*64,'newNativeSha256':codec.sha(wire),'newNativeBytes':len(wire)}
        plan={'before':{'height':978294,'hash':'7'*64},'tip':{'height':978295,'hash':'5'*64},'replay':{'invocationId':'9'*32},
              'held':{'supervisorInvocationId':'1'*32,'qualificationSha256':'8'*64,'holdSha256':'b'*64,'authorizationSha256':'c'*64}}
        self.source=types.SimpleNamespace(plan=plan,prepared={'blocks':[row]},deadline=time.monotonic()+60,guard=lambda:True,check=lambda:True,current=wire)
        self.row,self.wire=row,wire
    def tearDown(self):
        self.assertEqual(self.base.parent,TMP);self.assertTrue(self.base.name.startswith('tail-files-'));self.assertEqual(self.base.resolve(),self.base);shutil.rmtree(self.base)
    def test_deterministic_same_pass_spool_and_bounded_proof_roundtrip(self):
        tail=self.ns['Tail'](self.source);tail.consume(self.row,self.wire);header_sha=tail.finish();self.assertTrue(tail.observer.closed)
        m={'measuredWhileHeld':True,'publicationAuthority':False,'tailCensusSha256':header_sha,'evidenceSha256':'d'*64}
        h,rows=self.ns['read'](self.source.plan,tail.key,header_sha,m,self.source.guard,time.monotonic()+30)
        self.assertEqual(len(rows),1);self.assertEqual(h['frames'],1);self.assertTrue(h['completed']);self.assertFalse(h['publicationAuthority'])
        spool=rows[0]['spool'];path=self.prepared/spool['segment']/spool['file']
        self.assertEqual(path.read_bytes(),gzip.compress(self.wire,compresslevel=3,mtime=0));self.assertEqual(gzip.decompress(path.read_bytes()),self.wire)
        self.assertEqual(rows[0]['rowSha256'],codec.sha(codec.canonical(self.row)));self.assertEqual(h['payloadNamespaceSha256'],'8'*64)
        self.assertEqual(h['terminalEvidenceSha256'],'d'*64)
        with self.assertRaises(ValueError):tail.consume(self.row,self.wire)
    def test_changed_protected_spool_or_unbound_physical_receipt_refuses(self):
        tail=self.ns['Tail'](self.source);tail.consume(self.row,self.wire);key=tail.finish();m={'measuredWhileHeld':True,'publicationAuthority':False,'tailCensusSha256':key,'evidenceSha256':'d'*64}
        with self.assertRaises(ValueError):self.ns['read'](self.source.plan,tail.key,key,{**m,'tailCensusSha256':'e'*64},self.source.guard,time.monotonic()+30)
        spool=tail.rows[0]['spool'];path=self.prepared/spool['segment']/spool['file'];raw=path.read_bytes();path.write_bytes(raw)
        with self.assertRaises(ValueError):self.ns['read'](self.source.plan,tail.key,key,m,self.source.guard,time.monotonic()+30)
    def test_zero_advance_cannot_create_tail_and_existing_spool_cannot_be_overwritten(self):
        self.source.plan['before']=dict(self.source.plan['tip'])
        with self.assertRaises(ValueError):self.ns['Tail'](self.source)
        self.assertEqual(list(self.prepared.iterdir()),[])
        self.ns['write_frame'](self.row,self.wire,'8'*64,self.source.guard)
        with self.assertRaises(FileExistsError):self.ns['write_frame'](self.row,self.wire,'8'*64,self.source.guard)

class TailOrigin(unittest.TestCase):
    def fixture(self,current='a'):
        source={'sourceCommit':'b'*40,'sourceManifestSha256':'c'*64};seed='9'*32
        root='/data/amo-implementation-tests-20261201-xm9w4mzq/prepared-stage-'+source['sourceCommit'][:12]+'-'+seed
        owner={'attempt':'amo-250k-fixture','supervisorInvocationId':'1'*32,'supervisorPid':'123','supervisorStartTicks':'456','supervisorSha256':'2'*64,'bootId':'3'*32}
        held={**{k:owner[k] for k in ('supervisorInvocationId',)},'qualifierInvocationId':'4'*32,'qualificationSha256':'5'*64,'holdSha256':'6'*64,'authorizationSha256':'7'*64}
        replay={'invocationId':current*32,'planSha256':'8'*64,'resultSha256':'9'*64,'qualificationSha256':'a'*64}
        census={'runtimeSha256':'b'*64,'invocationId':'c'*32,'planSha256':'d'*64,'resultSha256':'e'*64}
        before={'height':978300,'hash':'f'*64};tip={'height':978301,'hash':'0'*64};cold={'requestSha256':'1'*64,'selectionSha256':'2'*64}
        plan={'replay':replay,'coldLineage':cold,'before':before,'tip':tip,'held':held,'launcherSha256':'3'*64}
        header={'sourceBinding':source,'preparedRoot':root,'replay':replay,'selected':before,'frames':1071,'publicationAuthority':False}
        terminal={'actualFixtureTerminal':True,'invocationId':census['invocationId']}
        prefix={'completed':True,'publicationAuthority':False,'sourceBinding':source,'preparedRoot':root,'seedReplayInvocationId':seed,
                'resultSha256':census['resultSha256'],'header':header,'selected':before,'terminal':terminal,'terminalEvidenceSha256':codec.sha(codec.canonical(terminal))}
        scope={**owner,**held,'tip':tip,'sourceManifestSha256':source['sourceManifestSha256']}
        node=next(n for n in ast.parse((HERE.parent/'native-admission/calibration.py').read_bytes()).body if isinstance(n,ast.FunctionDef) and n.name=='census_origin')
        ns={'re':re,'need':codec.need,'sha':codec.sha,'canonical':codec.canonical};exec(compile(ast.Module(body=[node],type_ignores=[]),'<actual-owner-census-selection>','exec'),ns)
        value=ns['census_origin'](prefix,census,source=source,prepared_root=root,replay=replay,cold_lineage=cold,scope=scope)
        doc={'owner':owner,'preparation':{'replay':replay,'coldLineage':cold,'sourceInventories':{'cold':plan['launcherSha256'],'census':census['runtimeSha256'],'census-selection':codec.sha(codec.canonical(value))}}}
        report={'format':'pow-amo-completed-chunk-census-readback-v1','header':header,'terminal':terminal,'resultSha256':census['resultSha256'],
                'seedReplayInvocationId':seed,'frames':1071,'wholePreparedTreeVerified':False,'publicationAuthority':False}
        functions=[n for n in ast.parse((HERE/'production_tail.py').read_bytes()).body if isinstance(n,ast.FunctionDef) and n.name in ('origin_matches','verify_origin')]
        ns.update(Path=Path,json=json,time=time,SOURCE=source,N='/fixture/native',PRODUCTION_PREPARED_ROOT=root,PRODUCTION_PRIVATE_INVOCATION=seed)
        exec(compile(ast.Module(body=functions,type_ignores=[]),'<actual-tail-origin>','exec'),ns)
        return ns,value,report,plan,doc,prefix,scope
    def test_original_seed_and_genuine_later_current_census_are_distinct(self):
        for current in ('9','a'):
            ns,v,r,p,d,_,_=self.fixture(current);self.assertEqual(ns['origin_matches'](v,r,p,d),v['census'])
        self.assertNotEqual(v['seedReplayInvocationId'],p['replay']['invocationId'])
    def test_foreign_seed_current_root_terminal_and_owner_refuse(self):
        ns,value,report,plan,doc,_,_=self.fixture()
        mutations=[lambda v,r,p,d:v.update(seedReplayInvocationId='f'*32),lambda v,r,p,d:v.update(preparedRoot='/data/foreign'),
            lambda v,r,p,d:v['owner'].update(supervisorInvocationId='f'*32),lambda v,r,p,d:v['replay'].update(invocationId='f'*32),
            lambda v,r,p,d:v['census'].update(resultSha256='f'*64),lambda v,r,p,d:r.update(seedReplayInvocationId='f'*32),
            lambda v,r,p,d:r['header'].update(preparedRoot='/data/foreign'),lambda v,r,p,d:r['header']['selected'].update(height=978299),
            lambda v,r,p,d:r['header']['replay'].update(invocationId='f'*32),lambda v,r,p,d:r.update(wholePreparedTreeVerified=True),
            lambda v,r,p,d:r.update(frames=1070),lambda v,r,p,d:r['terminal'].update(altered=True),
            lambda v,r,p,d:r.update(publicationAuthority=True),lambda v,r,p,d:d['preparation']['sourceInventories'].update(census='f'*64)]
        for change in mutations:
            # Independently copied inputs prevent fixture shared references hiding mismatches.
            v,r,p,d=map(copy.deepcopy,(value,report,plan,doc));change(v,r,p,d)
            with self.assertRaises(ValueError):ns['origin_matches'](v,r,p,d)
    def test_fixed_readback_authenticates_selected_sources_and_both_guard_boundaries(self):
        ns,value,report,plan,doc,_,_=self.fixture();events=[];raw=codec.canonical(value);entry=b'# exact fixture entry\n'
        inventory=(codec.sha(entry)+'  chunk_entry.py\n').encode();c=value['census'];c['runtimeSha256']=codec.sha(inventory)
        doc['preparation']['sourceInventories']['census']=c['runtimeSha256'];raw=codec.canonical(value);pin=codec.sha(raw);doc['preparation']['sourceInventories']['census-selection']=pin
        path=Path('/fixture/native/production-owner-'+doc['owner']['supervisorInvocationId']);root=Path('/fixture/native/private-current-chunk-census-v1')
        inputs={str(path/'production-prepared-census.json'):raw,str(root/'RUNTIME.sha256'):inventory,str(root/'chunk_entry.py'):entry}
        def protected(p,h,n):
            events.append(('read',str(p)));b=inputs[str(p)];codec.need(codec.sha(b)==h and len(b)<=n,'fixture authenticated source differs');return b
        def command(argv,deadline):
            events.append(('command',argv));self.assertLessEqual(deadline,time.monotonic()+840)
            self.assertEqual(argv,['/usr/bin/python3','-I','-B',str(root/'chunk_entry.py'),'inspect-proof',c['runtimeSha256'],c['invocationId'],c['planSha256'],c['resultSha256']]);return report
        ns.update(protected=protected,paths=lambda *_:(path/'header',path/'piece'),context=types.SimpleNamespace(capsule=lambda *_:('original-cold-capsule','f'*64,doc)),disk_source=types.SimpleNamespace(read_command=command))
        guard=lambda:events.append(('guard',)) or True
        self.assertEqual(ns['verify_origin'](plan,'a'*64,guard,time.monotonic()+20),pin);self.assertEqual(events[0],('guard',));self.assertEqual(events[-1],('guard',))
        self.assertEqual(sum(e[0]=='command' for e in events),1)
        inputs[str(root/'chunk_entry.py')]=b'foreign';events.clear()
        with self.assertRaises(ValueError):ns['verify_origin'](plan,'a'*64,guard,time.monotonic()+20)
        self.assertFalse(any(e[0]=='command' for e in events))
        inputs[str(root/'chunk_entry.py')]=entry;del doc['preparation']['sourceInventories']['census-selection'];events.clear()
        with self.assertRaises(ValueError):ns['verify_origin'](plan,'a'*64,guard,time.monotonic()+20)
        self.assertFalse(any(e[0]=='command' for e in events))
    def test_unbound_origin_refuses_before_observer_or_payload_access(self):
        ns,value,report,plan,doc,_,_=self.fixture();events=[]
        doc['preparation']['sourceInventories'].pop('census-selection')
        ns.update(context=types.SimpleNamespace(capsule=lambda *_:('original-cold-capsule','f'*64,doc)),
                  custody=types.SimpleNamespace(encode=codec.canonical),
                  paths=lambda *_:events.append('payload-path'),need_dir=lambda *_:events.append('payload-directory'),
                  chunk_observer=types.SimpleNamespace(Observer=lambda *args:events.append('observer')))
        node=next(n for n in ast.parse((HERE/'production_tail.py').read_bytes()).body if isinstance(n,ast.ClassDef) and n.name=='Tail')
        exec(compile(ast.Module(body=[node],type_ignores=[]),'<actual-origin-before-spool>','exec'),ns)
        source=types.SimpleNamespace(plan=plan,guard=lambda:True,deadline=time.monotonic()+10)
        with self.assertRaisesRegex(ValueError,'descriptor pin'):ns['Tail'](source)
        self.assertEqual(events,[])
    def test_owner_descriptor_cannot_bind_foreign_current_census(self):
        ns,v,r,p,d,prefix,scope=self.fixture()
        for change in (lambda x:x.update(seedReplayInvocationId='f'*32),lambda x:x.update(resultSha256='f'*64),
                       lambda x:x['header']['replay'].update(invocationId='f'*32),lambda x:x.update(completed=False)):
            bad=copy.deepcopy(prefix);change(bad)
            with self.assertRaises(ValueError):ns['census_origin'](bad,v['census'],source=ns['SOURCE'],prepared_root=ns['PRODUCTION_PREPARED_ROOT'],replay=p['replay'],cold_lineage=p['coldLineage'],scope=scope)

if __name__=='__main__':unittest.main()
