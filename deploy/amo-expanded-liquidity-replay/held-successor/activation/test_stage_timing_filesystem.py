"""VPS-only tiny metadata timing fixture. No production/private payload is copied."""
import gzip,hashlib,json,os,pathlib,runpy,shutil,tempfile,types,unittest
HERE=pathlib.Path(__file__).resolve().parent
APPROVED=pathlib.Path('/data/amo-implementation-tests-20261201-xm9w4mzq')

@unittest.skipUnless(os.environ.get('AMO_STAGE_TIMING_FIXTURE')=='1','VPS-only explicitly enabled synthetic fixture')
class TimingFilesystem(unittest.TestCase):
    def setUp(self):
        self.assertEqual(os.getuid(),0);self.assertEqual(APPROVED.stat().st_dev,64514)
        self.folder=pathlib.Path(tempfile.mkdtemp(prefix='stage-timing-fixture-',dir=APPROVED));self.folder.chmod(0o700)
        self.stage=runpy.run_path(str(HERE/'stage_timing.py'));self.kernel=types.SimpleNamespace(**runpy.run_path(str(HERE/'prepared_stage.py')))
        self.stage['measure_stage'].__globals__['BASE']=self.folder
        self.payload=self.folder/'actual-payload';self.payload.mkdir(mode=0o700);directory=self.payload/'detached-spool-release-aaaaaaaaaaaa-segment-000-20261201';directory.mkdir(mode=0o700)
        self.records=[];self.rows=[];self.identities={}
        for i in range(2):
            height=977230+i;h=str(i+1).zfill(64);file=directory/(str(height)+'-'+h+'.jsonb.gz');raw=gzip.compress(('tiny-synthetic-'+str(i)).encode(),mtime=0);file.write_bytes(raw);file.chmod(0o600);s=file.stat()
            row={'height':height,'hash':h,'previousBlockHash':'2'*64,'currentMainRowSha256':'3'*64,'newNativeSha256':'4'*64,'newNativeBytes':20+i,'rowSha256':'5'*64}
            spool={'file':file.name,'segment':directory.name,'sha256':hashlib.sha256(raw).hexdigest(),'bytes':len(raw),'device':str(s.st_dev),'inode':str(s.st_ino),
                'allocatedBytes':s.st_blocks*512,'mtimeNs':str(s.st_mtime_ns),'ctimeNs':str(s.st_ctime_ns)}
            self.rows.append(row);self.records.append({**row,'spool':spool});self.identities[file]=s
        self.profile={'sourceBinding':{'sourceCommit':'feedface'*5},'releaseId':'feedfacefeed-20261201T000000Z','invocationId':'1'*32,
            'current':{'qualificationSha256':'a'*64},'databaseIdentitySha256':'b'*64,'read_piece':lambda k:None}
        self.opened={'header':{'preparedRoot':str(self.payload),'sourceBinding':self.profile['sourceBinding'],'frames':2,'selected':{'height':977231,'hash':self.rows[-1]['hash']},
            'replay':self.profile['current']},'terminal':{'synthetic':True},'resultSha256':'c'*64}
        self.target=self.folder/('stage-timing-feedfacefeed-'+'1'*32)
    def tearDown(self):
        self.assertTrue(str(self.folder).startswith(str(APPROVED)+'/stage-timing-fixture-'));shutil.rmtree(self.folder)
    def measure(self,guard=lambda:True):
        return self.stage['measure_stage'](kernel=self.kernel,codec=types.SimpleNamespace(read_rows=lambda h,r:iter(self.records)),profile=self.profile,
            opened=self.opened,input_rows=self.rows,metadata_root=self.target,guard=guard,reopen=lambda:self.opened)
    def test_durable_distinct_metadata_and_independent_close_preserve_payloads(self):
        result=self.measure();self.assertEqual(result['format'],'work-amo-private-stage-timing-v1');self.assertFalse(result['publicationAuthority'])
        self.assertTrue(result['independentMetadataCloseVerified']);self.assertEqual(result['frames'],2)
        self.assertEqual(len(list(self.target.iterdir())),3);self.assertFalse(any('.seal.' in p.name for p in self.target.iterdir()))
        for p,s in self.identities.items():self.assertEqual(p.stat(),s)
        with self.assertRaises(FileExistsError):self.measure()
    def test_changed_payload_identity_refuses_before_a_completed_result(self):
        path=next(iter(self.identities));path.chmod(0o640)
        with self.assertRaisesRegex(ValueError,'inode, allocation or bytes'):self.measure()
    def test_withdrawn_nonauthorizing_observer_cannot_complete_metadata(self):
        calls=0
        def guard():
            nonlocal calls
            calls+=1;return calls<4
        with self.assertRaisesRegex(ValueError,'owner withdrew|observer withdrew|Owner or metadata'):self.measure(guard)

if __name__=='__main__':unittest.main()
