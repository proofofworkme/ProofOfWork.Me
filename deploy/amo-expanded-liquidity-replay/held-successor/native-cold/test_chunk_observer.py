"""Small pure and opt-in isolated PG16 fixtures; no native production authority."""
import ast,hashlib,json,os,re,subprocess,time,types,unittest
from pathlib import Path
HERE=Path(__file__).resolve().parent
CATALOG=(HERE.parent/'native-admission/chunk-catalog.sql').read_text().strip()
def need(ok,why):
    if not ok:raise ValueError(why)
def pin(x):return type(x) is str and re.fullmatch('[a-f0-9]{64}',x) is not None
class Source:
    def __init__(self):self.deadline=time.monotonic()+90;self.database_identity={'fixtureOnly':True};self.current=[]
    def check(self):return True
    def verify_derived_chunks(self,rows):need(rows==self.current,'arbitrary hashes refused');return True

def module(peer=None):
    tree=ast.parse((HERE/'chunk_observer.py').read_text())
    ns={'json':json,'re':re,'time':time,'need':need,'pin':pin,'PreparedChunkSource':Source,
        'peer':peer,'wire':types.SimpleNamespace(literal=lambda _:"SELECT json_build_object('fixtureOnly',true)"),'CATALOG_SQL':CATALOG}
    exec(compile(ast.Module(body=[n for n in tree.body if not isinstance(n,(ast.Import,ast.ImportFrom))],type_ignores=[]),'<actual-observer-source-fixture>','exec'),ns)
    return ns

class Pure(unittest.TestCase):
    def test_hash_batch_bound_and_sql_injection_refusal(self):
        n=module();f=n['request_sql'];rows=[['a'*64,65536]]
        self.assertIn('sha256(c.data)',f(rows,True));self.assertNotIn('sha256(c.data)',f(rows,False))
        for invalid in [[],[['x;DROP TABLE x',1]],[['a'*64,0]],[['a'*64,65537]],rows*129]:
            with self.assertRaises(ValueError):f(invalid,True)
    def observer(self):
        n=module();s=Source();o=n['Observer'].__new__(n['Observer']);o.source=s;o.deadline=s.deadline;o.guard=lambda:True
        o.closed=False;o.finished=False;o.seen={};o.existingChunkVerificationBytes=0;o.io=None;o.backend=None
        o.catalog={'tableoid':'42','relfilenode':'43','xidEpoch':'0','catalogSha256':'a'*64,'storageContractSha256':'b'*64}
        return o,s
    def test_deduplicates_actual_payload_hashes_and_keeps_missing_absent(self):
        o,s=self.observer();a=['a'*64,4];b=['b'*64,5];s.current=[a,a,b];seen=[]
        version={'tableoid':'42','xmin':'12','ctid':'(0,1)','bytes':4}
        def batch(rows,physical):seen.append((rows,physical));return [version if p==a else None for p in rows]
        o.batch=batch;o.read_catalog=lambda:dict(o.catalog)
        self.assertEqual(o.observe(s.current),[version,version,None]);self.assertEqual(o.existingChunkVerificationBytes,4)
        self.assertEqual(len(seen),1);self.assertEqual(seen[0][0],[a,b]);o.observe(s.current);self.assertEqual(len(seen),1)
        self.assertEqual(o.finish(),o.catalog);self.assertEqual(seen[-1][1],False);self.assertTrue(o.closed)
    def test_arbitrary_hash_and_new_presence_and_tuple_rewrite_refuse(self):
        o,s=self.observer();s.current=[['a'*64,4]]
        with self.assertRaises(ValueError):o.observe([['b'*64,4]])
        o.seen={'a'*64:(4,None)};o.batch=lambda *_:[{'tableoid':'42','xmin':'12','ctid':'(0,1)','bytes':4}]
        with self.assertRaises(ValueError):o.verify_versions(s.current)
        o.seen['a'*64]=(4,{'tableoid':'42','xmin':'11','ctid':'(0,1)','bytes':4})
        with self.assertRaises(ValueError):o.verify_versions(s.current)
    def test_catalog_change_refuses_and_closes(self):
        o,s=self.observer();o.seen={'a'*64:(4,None)};o.read_catalog=lambda:{**o.catalog,'relfilenode':'44'}
        with self.assertRaises(ValueError):o.finish()
        self.assertTrue(o.closed)

    def test_completed_census_reaffirmation_uses_only_metadata_and_keeps_counters_honest(self):
        o,s=self.observer();version={'tableoid':'42','xmin':'12','ctid':'(0,1)','bytes':4}
        rows=[{'height':977230,'chunks':[['a'*64,4],['b'*64,5]],'existingVersions':[version,None]}]
        s.previous_prefix={'frames':1};s.verify_completed_row=lambda row,index:row is rows[index]
        calls=[];o.read_catalog=lambda:dict(o.catalog)
        def batch(parts,physical):calls.append(physical);return [version if h=='a'*64 else None for h,_ in parts]
        o.batch=batch
        self.assertEqual(o.reaffirm_completed(rows,o.catalog),{'uniqueChunks':2,'rows':1})
        self.assertEqual(calls,[False]);self.assertEqual(o.existingChunkVerificationBytes,0)
        self.assertEqual(o.reaffirm_completed(rows,o.catalog),{'uniqueChunks':2,'rows':1})
        self.assertEqual(o.finish(),o.catalog);self.assertTrue(all(x is False for x in calls))
    def test_completed_census_missing_appearance_and_catalog_or_row_omission_refuse(self):
        o,s=self.observer();rows=[{'chunks':[['b'*64,5]],'existingVersions':[None]}]
        s.previous_prefix={'frames':1};s.verify_completed_row=lambda *_:True;o.read_catalog=lambda:dict(o.catalog)
        o.batch=lambda *_:[{'tableoid':'42','xmin':'12','ctid':'(0,2)','bytes':5}]
        with self.assertRaisesRegex(ValueError,'formerly absent'):o.reaffirm_completed(rows,o.catalog)
        with self.assertRaises(ValueError):o.reaffirm_completed([],o.catalog)
        with self.assertRaises(ValueError):o.reaffirm_completed(rows,{**o.catalog,'xidEpoch':'1'})

@unittest.skipUnless(os.environ.get('POW_AMO_SIZING_TEST_SOCKET'),'isolated VPS fixture required')
class PostgreSQL(unittest.TestCase):
    def test_real_catalog_checks_hash_versions_absence_and_owned_backend_closure(self):
        socket=os.environ['POW_AMO_SIZING_TEST_SOCKET']
        need(re.fullmatch(r'/data/amo-implementation-tests-[A-Za-z0-9-]+/tmp/sizing-pg-[A-Za-z0-9_-]+/socket',socket),'fixture socket required')
        flags=['/usr/sbin/runuser','-u','postgres','--','/usr/bin/psql','-X','-w','-qAt','-v','ON_ERROR_STOP=1','-h',socket,'-p','55447','-d','proof_indexer']
        def admin(sql):return subprocess.run(flags+['-c',sql],check=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=10,text=True).stdout
        admin("CREATE ROLE proof_indexer_transition_storage_owner; CREATE SCHEMA proof_indexer; CREATE TABLE proof_indexer.work_transition_chunks_v1(hash bytea PRIMARY KEY,data bytea NOT NULL CHECK(octet_length(data)>=1 AND octet_length(data)<=65536),CHECK(hash=sha256(data))); ALTER TABLE proof_indexer.work_transition_chunks_v1 OWNER TO proof_indexer_transition_storage_owner; CREATE FUNCTION proof_indexer.reject_work_transition_archive_mutation_v1() RETURNS trigger LANGUAGE plpgsql AS 'BEGIN RAISE EXCEPTION ''immutable''; END'; CREATE TRIGGER immutable_chunks BEFORE DELETE OR UPDATE ON proof_indexer.work_transition_chunks_v1 FOR EACH ROW EXECUTE FUNCTION proof_indexer.reject_work_transition_archive_mutation_v1(); INSERT INTO proof_indexer.work_transition_chunks_v1 SELECT sha256(convert_to('test','UTF8')),convert_to('test','UTF8')")
        old=Path('/var/lib/proofofwork/amo-standby/native-replay-e60f04e4-20261129/private-disk-e60-split-v2/disk_source_peer.py').read_text()
        tree=ast.parse(old);nodes=[n for n in tree.body if isinstance(n,(ast.FunctionDef,ast.ClassDef)) and n.name in ('need','PsqlIO')]
        ns={k:__import__(k) for k in ('os','secrets','selectors','signal','subprocess','time')};ns['M']=1024**2;ns['SAFE_ENV']={'PATH':'/usr/bin:/bin','LC_ALL':'C'}
        exec(compile(ast.Module(body=nodes,type_ignores=[]),'<retained-source-only-transport>','exec'),ns)
        options='-c default_transaction_read_only=on -c temp_file_limit=0 -c work_mem=65536 -c max_parallel_workers_per_gather=0 -c search_path=pg_catalog -c lock_timeout=1000 -c statement_timeout=22000'
        command=['/usr/sbin/runuser','-u','postgres','--','/usr/bin/env','-i','PATH=/usr/bin:/bin','LC_ALL=C','PGOPTIONS='+options,*flags[4:]]
        n=module(types.SimpleNamespace(PsqlIO=ns['PsqlIO'],source_command=lambda:command));s=Source();o=n['Observer'](s,s.deadline,lambda:True)
        a=[hashlib.sha256(b'test').hexdigest(),4];b=[hashlib.sha256(b'absent').hexdigest(),6];s.current=[a,a,b]
        try:
            actual=o.observe(s.current);self.assertEqual(actual[0],actual[1]);self.assertIsNone(actual[2]);self.assertEqual(o.existingChunkVerificationBytes,4)
            self.assertEqual(actual[0]['bytes'],4)
            completed=[{'chunks':s.current,'existingVersions':actual}];s.previous_prefix={'frames':1};s.verify_completed_row=lambda row,index:row is completed[index]
            self.assertEqual(o.reaffirm_completed(completed,o.catalog),{'uniqueChunks':2,'rows':1})
            self.assertEqual(o.existingChunkVerificationBytes,4)
            self.assertEqual(o.finish(),o.catalog);self.assertTrue(o.closed)
            self.assertEqual(admin('SELECT count(*) FROM pg_stat_activity WHERE pid='+str(o.backend[0])).strip(),'0')
            # A fresh observer refuses a formerly absent row that appears later.
            s=Source();s.current=[b];p=n['Observer'](s,s.deadline,lambda:True)
            try:
                self.assertEqual(p.observe([b]),[None]);admin("INSERT INTO proof_indexer.work_transition_chunks_v1 SELECT sha256(convert_to('absent','UTF8')),convert_to('absent','UTF8')")
                with self.assertRaisesRegex(ValueError,'formerly absent'):p.finish()
                self.assertTrue(p.closed)
            finally:p.close()
            # Actual malformed immutable CHECK shape fails at catalog admission.
            admin('ALTER TABLE proof_indexer.work_transition_chunks_v1 DROP CONSTRAINT work_transition_chunks_v1_check')
            with self.assertRaisesRegex(ValueError,'storage contract'):n['Observer'](s,s.deadline,lambda:True)
        finally:o.close()

if __name__=='__main__':unittest.main()
