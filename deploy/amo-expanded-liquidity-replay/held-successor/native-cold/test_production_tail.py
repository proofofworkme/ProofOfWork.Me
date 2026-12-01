"""Tiny VPS-only actual spool roundtrip; no service, DB or authority execution."""
import ast,gzip,hashlib,json,os,re,runpy,shutil,stat,tempfile,time,types,unittest,zlib
from pathlib import Path
HERE=Path(__file__).resolve().parent
TMP=Path('/data/amo-implementation-tests-20261201-xm9w4mzq/tmp')
codec=types.SimpleNamespace(**runpy.run_path(str(HERE.parent/'native-admission/chunk_census.py')))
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

if __name__=='__main__':unittest.main()
