"""Pure bounded codec tests. Fixtures never claim actual native execution."""
import copy,gzip,hashlib,importlib.util,json,unittest
from pathlib import Path
P=Path(__file__).with_name('chunk_census.py');s=importlib.util.spec_from_file_location('census',P);c=importlib.util.module_from_spec(s);s.loader.exec_module(c)
def h(n):return f'{n:064x}'
class Census(unittest.TestCase):
 def fixture(self,n=3):
  pieces={};frames={};source={'sourceManifestSha256':h(1)};replay={'invocationId':'1'*32,'planSha256':h(2),'resultSha256':h(3),'qualificationSha256':h(4)}
  def write_frame(row,raw):
   name=str(row['height'])+'-'+row['hash']+'.jsonb.gz';frames[name]=raw
   return {'file':name,'segment':'detached-spool-release-444444444444-segment-000-20261201','sha256':c.sha(raw),'bytes':len(raw),'device':'1','inode':str(row['height']),
           'allocatedBytes':4096,'mtimeNs':'123','ctimeNs':'456'}
  def existing(parts):return [None if i%2 else {'tableoid':'123','xmin':'456','ctid':f'(0,{i+1})','bytes':p[1]} for i,p in enumerate(parts)]
  b=c.Builder(lambda key,raw:pieces.__setitem__(key,raw),existing,write_frame);previous=h(100)
  for i in range(n):
   wire=b'\x01'+bytes([i+65])*70000;row={'height':c.ANCHOR+i+1,'hash':h(101+i),'previousBlockHash':previous,
        'oldNativeSha256':h(200+i),'newNativeSha256':c.sha(wire),'newNativeBytes':len(wire)}
   b.consume(row,wire);previous=row['hash']
  generation={'physicalGenerationSha256':h(10)}
  r={'format':'pow-amo-corrected-native-chunk-source-readwork-v1','nativePreparationFormat':'work-amo-private-native-preparation-v2',
      'sourceBinding':source,'replay':replay,'selected':{'height':c.ANCHOR+n,'hash':previous},'frames':n,'oldNativeBytes':n*70000,
      'newNativeBytes':n*70001,'openingGeneration':generation,'closingGeneration':generation,
      'generationHotFrames':256,'generationHotNativeBytes':256,'publicationAuthority':False}
  catalog={'tableoid':'123','relfilenode':'234','xidEpoch':'0','catalogSha256':h(11),'storageContractSha256':h(12)}
  return b,r,catalog,pieces,frames
 def test_real_bytes_chunk_order_spool_and_roundtrip(self):
  b,r,cat,pieces,frames=self.fixture();header=b.finish(r,cat,'/data/fixture-only');rows=list(c.read_rows(header,pieces.__getitem__))
  self.assertEqual(len(rows),3);self.assertFalse(header['publicationAuthority']);self.assertEqual(header['existingChunkVerificationBytes'],3*65536)
  for row in rows:
   wire=gzip.decompress(frames[row['spool']['file']]);self.assertEqual(c.sha(wire),row['newNativeSha256'])
   self.assertEqual(row['chunks'],[[c.sha(wire[:65536]),65536],[c.sha(wire[65536:]),4465]])
  with self.assertRaises(ValueError):b.finish(r,cat,'/data/fixture-only')
 def test_mutated_piece_source_range_or_tuple_observation_refuses(self):
  b,r,cat,pieces,_=self.fixture();header=b.finish(r,cat,'/data/fixture-only')
  for mutation in (lambda h:h.update(frames=2),lambda d:d.update(rowsSha256=h(999)),lambda h:h['pieces'].reverse(),
                   lambda h:h['sourceReadWork'].update(newNativeBytes=1)):
   bad=copy.deepcopy(header);mutation(bad)
   if bad==header:continue
   with self.assertRaises(ValueError):list(c.read_rows(bad,pieces.__getitem__))
  key=header['pieces'][0]['sha256'];badpieces={**pieces,key:pieces[key]+b'x'}
  with self.assertRaises(ValueError):list(c.read_rows(header,badpieces.__getitem__))
 def test_wrong_wire_never_emits_a_frame_and_missing_versions_refuse(self):
  b,r,cat,pieces,frames=self.fixture(1);before=len(frames)
  row={'height':c.ANCHOR+2,'hash':h(102),'previousBlockHash':h(101),'oldNativeSha256':h(999),'newNativeSha256':h(2),'newNativeBytes':2}
  with self.assertRaises(ValueError):b.consume(row,b'\x01x')
  self.assertEqual(len(frames),before)
  row['newNativeSha256']=c.sha(b'\x01x');b.observe_existing=lambda _:[]
  with self.assertRaises(ValueError):b.consume(row,b'\x01x')
 def test_full_source_completion_and_catalog_identity_required(self):
  for change in ({'frames':2},{'nativePreparationFormat':'work-amo-private-native-preparation-v1'},
                 {'oldNativeBytes':c.NATIVE},{'newNativeBytes':1},{'publicationAuthority':True}):
   b,r,cat,_,_=self.fixture();r.update(change)
   with self.assertRaises(ValueError):b.finish(r,cat,'/data/fixture-only')
  b,r,cat,_,_=self.fixture();cat['relfilenode']='0'
  with self.assertRaises(ValueError):b.finish(r,cat,'/data/fixture-only')
 def test_duplicate_json_fields_and_concatenated_gzip_refuse(self):
  b,r,cat,pieces,_=self.fixture();header=b.finish(r,cat,'/data/fixture-only');p=header['pieces'][0]
  raw=pieces[p['sha256']]+gzip.compress(b'[]\n',mtime=0);p['sha256']=c.sha(raw);p['encodedBytes']=len(raw)
  with self.assertRaises(ValueError):list(c.read_rows(header,lambda _:raw))
 def test_finite_policy_and_spool_stat_are_required(self):
  b,r,cat,_,_=self.fixture();cat['xidEpoch']='x'
  with self.assertRaises(ValueError):b.finish(r,cat,'/data/fixture-only')
  b,r,cat,pieces,_=self.fixture();header=b.finish(r,cat,'/data/fixture-only');rows=list(c.read_rows(header,pieces.__getitem__));rows[0]['spool']['inode']='0'
  with self.assertRaises(ValueError):c.validate_row(rows[0])
 def test_continuation_preserves_old_pieces_and_reports_only_new_wire_work(self):
  first,r,cat,pieces,frames=self.fixture(2);old=first.finish(r,cat,'/data/fixture-only');prior=list(c.read_rows(old,pieces.__getitem__))
  b=c.Builder(lambda key,raw:pieces.__setitem__(key,raw),lambda parts:[None for _ in parts],first.write_frame)
  c.seed_completed(b,old,prior);self.assertEqual(len(frames),2)
  wire=b'\x01'+b'new actual wire';row={'height':c.ANCHOR+3,'hash':h(103),'previousBlockHash':h(102),
    'oldNativeSha256':h(203),'newNativeSha256':c.sha(wire),'newNativeBytes':len(wire)}
  b.consume(row,wire);generation={'physicalGenerationSha256':h(20)}
  read={**r,'format':'pow-amo-corrected-native-chunk-source-readwork-v2','replay':{**r['replay'],'invocationId':'2'*32,'qualificationSha256':h(40)},
    'previousReplay':r['replay'],'before':r['selected'],'selected':{'height':row['height'],'hash':row['hash']},
    'suffixFrames':1,'fullFrames':3,'oldNativeBytes':7,'newNativeBytes':len(wire),'openingGeneration':generation,'closingGeneration':generation}
  del read['frames'];selector={'runtimeSha256':h(21),'invocationId':'a'*32,'planSha256':h(22),'resultSha256':h(23)}
  final=c.finish_continuation(b,old,selector,read,cat,'b'*32,{'uniqueChunks':4,'rows':2})
  self.assertEqual(final['pieces'][:len(old['pieces'])],old['pieces']);self.assertEqual(final['pieceRuns'][0],'a'*32)
  self.assertEqual(final['format'],c.CONTINUATION_FORMAT);self.assertEqual(final['sourceReadWork']['newNativeBytes'],len(wire))
  self.assertEqual(list(c.read_rows(final,pieces.__getitem__))[:2],prior);self.assertEqual(len(frames),3)
  bad=copy.deepcopy(final);bad['sourceReadWork']['newNativeBytes']=final['newNativeBytes']
  with self.assertRaises(ValueError):list(c.read_rows(bad,pieces.__getitem__))
  bad=copy.deepcopy(final);bad['payloadNamespaces'][1]['first']-=1
  with self.assertRaises(ValueError):list(c.read_rows(bad,pieces.__getitem__))
if __name__=='__main__':unittest.main()
