"""Memory-only distinct production source and lazy-row identity regressions."""
import ast,copy,hashlib,unittest
from collections.abc import Sequence
from pathlib import Path
HERE=Path(__file__).resolve().parent

def selected(path,names):
 t=ast.parse(path.read_bytes());ns={};nodes=[n for n in t.body if isinstance(n,ast.FunctionDef) and n.name in names]
 exec(compile(ast.Module(body=nodes,type_ignores=[]),str(path),'exec'),ns);return ns
class Lazy(Sequence):
 def __init__(self,rows):self.rows=rows
 def __len__(self):return len(self.rows)
 def __getitem__(self,i):return self.rows[i]
class Source(unittest.TestCase):
 def test_strict_production_reader_never_promotes_private_or_rollback_headers(self):
  ns=selected(HERE/'production_source.py',{'need','validate'});source={'sourceManifestSha256':'a'*64};scope={'tip':{'height':978026,'hash':'b'*64},'attempt':'c'*32,'holdSha256':'d'*64,'authorizationSha256':'e'*64}
  q={'format':'work-amo-production-qualification-v1','qualified':True,'publicationAuthority':False,'sourceBinding':source,
     'tip':scope['tip'],'attempt':scope['attempt'],'holdSha256':scope['holdSha256'],'ownerAuthoritySha256':scope['authorizationSha256'],'blocks':Lazy([{}]*797)}
  self.assertIs(ns['validate'](q,scope,{'sourceBinding':source}),q)
  for patch in ({'format':'work-amo-held-rollback-evidence-v1'},{'format':'work-amo-private-native-preparation-v2'},
                {'qualified':False},{'rollbackOnly':False},{'heldRollbackOnly':True},{'publishAdmission':False},
                {'ownerAuthoritySha256':'f'*64},{'blocks':Lazy([{}]*796)}):
   with self.assertRaises(ValueError):ns['validate']({**q,**patch},scope,{'sourceBinding':source})
 def test_distinct_lazy_reads_compare_actual_rows_and_detect_source_row_drift(self):
  for file in ('production_source.py','held_source.py'):
   ns=selected(HERE/file,{'same_qualification'})
   a={'format':'fixture-only','blocks':Lazy([{'height':1},{'height':2}])};b={'format':'fixture-only','blocks':Lazy([{'height':1},{'height':2}])}
   self.assertNotEqual(a,b);self.assertTrue(ns['same_qualification'](a,b))
   b['blocks'].rows[1]['height']=3;self.assertFalse(ns['same_qualification'](a,b))
   b['blocks']=Lazy([{'height':1},{'height':2}]);b['format']='changed';self.assertFalse(ns['same_qualification'](a,b))
 def test_production_factory_is_separate_and_preserves_actual_heads(self):
  code=(HERE/'production_disk_source.py').read_text();compile(code,str(HERE/'production_disk_source.py'),'exec')
  self.assertIn("self.previous=base.chain_guard(self.selected",code)
  self.assertIn("self.previous[0]==self.selected",code)
  self.assertIn("self.origin=base.provider('full'",code)
  self.assertIn("'qualified':True",code);self.assertNotIn("'heldRollbackOnly'",code)
if __name__=='__main__':unittest.main()
