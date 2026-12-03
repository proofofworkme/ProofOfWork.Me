"""Pure bounded stream/counter tests; fixture wires carry no native authority."""
import ast,hashlib,json,time,types,unittest
from pathlib import Path
HERE=Path(__file__).resolve().parent

def need(ok,reason):
    if not ok:raise ValueError(reason)
def canonical(value):return (json.dumps(value,sort_keys=True,separators=(',',':'))+'\n').encode()
def digest(value):return hashlib.sha256(value).hexdigest()
class Stream(unittest.TestCase):
    def setUp(self):
        tree=ast.parse((HERE/'chunk_source.py').read_text());nodes=[n for n in tree.body if isinstance(n,ast.ClassDef)]
        self.ns={'hashlib':hashlib,'time':time,'need':need,'canonical':canonical,'digest':digest,'ANCHOR':977229,'LAST':979277,'MAX_NATIVE':137438953472,
                 'FORMAT':'work-amo-private-native-preparation-v2','SOURCE':{'fixtureOnly':True},'pin':lambda x:type(x) is str and len(x)==64,
                 'wal_suffix_wire':types.SimpleNamespace(read_wires=lambda row,**kw:(b'\x01old',b'\x01new'))}
        exec(compile(ast.Module(body=nodes,type_ignores=[]),'<fixture-small-wires-only>','exec'),self.ns)
        self.Type=self.ns['PreparedChunkSource']
    def fixture(self,count=17):
        source=self.Type.__new__(self.Type);source.used=False;source.deadline=time.monotonic()+60;source.guard=lambda:True
        source.replay={'invocationId':'1'*32,'planSha256':'2'*64,'resultSha256':'3'*64,'qualificationSha256':'4'*64}
        rows=[];previous='0'*64
        for i in range(count):
            row={'height':977230+i,'hash':f'{i+1:064x}','previousBlockHash':previous};rows.append(row);previous=row['hash']
        source.selected={'height':977229+count,'hash':rows[-1]['hash']};source.database_identity={'fixtureOnly':True}
        source.prefix={'frames':count,'rowSha256':[digest(canonical(r)) for r in rows],'replayTerminal':{'fixtureOnly':True}}
        source.canonical=lambda:True;source.open_source=lambda:None
        source.opening_generation={'hotReadWork':{'frames':128,'nativeBytes':128}}
        source.verify_generation=lambda previous=None:{'hotReadWork':{'frames':128,'nativeBytes':256}}
        def provider(action,before=None,end=None):
            if action=='prefix':return source.prefix
            self.assertEqual(action,'slice');self.assertLessEqual(end-before,16)
            first=before-977229;selected=rows[first:end-977229]
            return {'format':'pow-amo-current-native-replay-slice-v1','nativePreparationFormat':self.ns['FORMAT'],'qualified':False,
                'calibrationOnly':True,'publicationAuthority':False,'sourceBinding':self.ns['SOURCE'],'databaseIdentity':source.database_identity,
                'completedTip':source.selected,'before':{'height':before,'hash':'0'*64 if not first else rows[first-1]['hash']},
                'tip':{'height':end,'hash':selected[-1]['hash']},'replaySha256':source.replay['resultSha256'],
                'qualificationSha256':source.replay['qualificationSha256'],'replayTerminal':source.prefix['replayTerminal'],'blocks':selected}
        source.provider=provider;return source,rows
    def test_one_pass_exact_disjoint_slices_actual_byte_counts_and_both_hot_readbacks(self):
        source,rows=self.fixture();seen=[]
        result=source.consume(lambda row,new:seen.append((row['height'],new)))
        self.assertEqual(seen,[(r['height'],b'\x01new') for r in rows]);self.assertEqual(result['frames'],17)
        self.assertEqual((result['oldNativeBytes'],result['newNativeBytes']),(68,68))
        self.assertEqual((result['generationHotFrames'],result['generationHotNativeBytes']),(256,384))
        self.assertFalse(result['publicationAuthority']);self.assertEqual(source.rows,{})
        with self.assertRaises(ValueError):source.consume(lambda *_:None)
    def test_observer_admits_only_complete_actual_current_wire_once(self):
        source,_=self.fixture(1)
        def consumer(row,wire):
            parts=[[hashlib.sha256(wire).hexdigest(),len(wire)]]
            with self.assertRaises(ValueError):source.verify_derived_chunks([['a'*64,len(wire)]])
            self.assertTrue(source.verify_derived_chunks(parts))
            with self.assertRaises(ValueError):source.verify_derived_chunks(parts)
        source.consume(consumer)
        with self.assertRaises(ValueError):source.verify_derived_chunks([['a'*64,4]])
    def test_changed_native_row_refuses_before_callback_and_consumes_attempt(self):
        source,rows=self.fixture();rows[0]['hash']='f'*64;seen=[]
        with self.assertRaises(ValueError):source.consume(lambda *_:seen.append(True))
        self.assertEqual(seen,[]);self.assertTrue(source.used)
    def test_original_native_read_limit_is_strict_even_at_exact_ceiling(self):
        self.ns['MAX_NATIVE']=4;source,_=self.fixture(1);seen=[]
        with self.assertRaises(ValueError):source.consume(lambda *_:seen.append(True))
        self.assertEqual(seen,[])
    def test_actual_generation_change_and_backward_or_same_height_reorg_refuse(self):
        source,_=self.fixture(1)
        value={'format':'pow-amo-current-native-generation-readback-v1','sourceBinding':self.ns['SOURCE'],'selected':source.selected,
               'replay':source.replay,'physicalGenerationSha256':'f'*64,'hotReadWork':{'frames':128,'nativeBytes':128},
               'observedIndex':source.selected.copy(),'observedCore':source.selected.copy(),'generationVerified':True,'publicationAuthority':False}
        source.provider=lambda *_:value
        self.assertEqual(self.Type.verify_generation(source),value)
        for patch in [{'physicalGenerationSha256':'e'*64},{'observedIndex':{**source.selected,'height':source.selected['height']+1}},
                      {'observedCore':{**source.selected,'hash':'e'*64}}]:
            previous={**value,**patch}
            with self.assertRaises(ValueError):self.Type.verify_generation(source,previous)

    def continued(self,count=19,previous=17):
        source,rows=self.fixture(count);source.__class__=self.ns['PreparedChunkContinuationSource']
        source.before={'height':977229+previous,'hash':rows[previous-1]['hash']}
        source.previous_replay={**source.replay,'invocationId':'9'*32,'resultSha256':'8'*64}
        source.previous_prefix={'frames':previous,'rowSha256':source.prefix['rowSha256'][:previous]}
        source.previous_readback=lambda:source.previous_prefix
        return source,rows
    def test_continuation_reads_only_actual_suffix_and_keeps_distinct_work_counters(self):
        source,rows=self.continued();seen=[]
        result=source.consume(lambda row,wire:seen.append(row['height']))
        self.assertEqual(seen,[rows[-2]['height'],rows[-1]['height']]);self.assertEqual(result['suffixFrames'],2)
        self.assertEqual(result['fullFrames'],19);self.assertNotIn('frames',result)
        self.assertEqual((result['oldNativeBytes'],result['newNativeBytes']),(8,8));self.assertEqual(result['generationHotFrames'],256)
        self.assertEqual(result['previousReplay'],source.previous_replay);self.assertFalse(result['publicationAuthority'])
        self.assertEqual(result['format'],'pow-amo-corrected-native-chunk-source-readwork-v2')
    def test_continuation_completed_rows_and_exact_prior_origin_refuse_substitution(self):
        source,rows=self.continued();index=0
        row={'height':rows[0]['height'],'hash':rows[0]['hash'],'rowSha256':source.previous_prefix['rowSha256'][0]}
        self.assertTrue(source.verify_completed_row(row,index))
        for changed in [{**row,'rowSha256':'f'*64},{**row,'height':row['height']+1}]:
            with self.assertRaises(ValueError):source.verify_completed_row(changed,index)
        p=source.previous_prefix;p.update(format='pow-amo-current-native-preparation-prefix-v1',nativePreparationFormat=self.ns['FORMAT'],qualified=False,
            calibrationOnly=True,publicationAuthority=False,sourceBinding=self.ns['SOURCE'],databaseIdentity=source.database_identity,selected=source.before)
        result={**source.previous_replay,'sourceBinding':self.ns['SOURCE'],'tip':source.before,'qualified':False,'calibrationOnly':True,'publicationAuthority':False}
        # resultSha is a digest over result bytes, rather than a self-reference.
        del result['resultSha256'];source.previous_replay['resultSha256']=digest(canonical(result));p['result']=result;p['resultSha256']=source.previous_replay['resultSha256']
        source.prefix['prefix']={'kind':'private-native-generation','tip':source.before,'preparationSha256':source.previous_replay['qualificationSha256'],
            'resultSha256':source.previous_replay['resultSha256'],'counters':[17,68,68,100]}
        source.validate_previous()
        source.prefix['rowSha256'][0]='f'*64
        with self.assertRaises(ValueError):source.validate_previous()
    def test_continuation_reopens_original_completed_receipt_at_close(self):
        source,_=self.continued();source.previous_readback=lambda:{'changed':True}
        with self.assertRaises(ValueError):source.consume(lambda *_:None)

if __name__=='__main__':unittest.main()
