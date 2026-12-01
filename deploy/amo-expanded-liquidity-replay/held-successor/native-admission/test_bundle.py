"""Pure rollback integration contracts; fixtures never issue runtime authority."""
import copy,importlib.util,json,runpy,sys,types,unittest
from pathlib import Path
HERE=Path(__file__).resolve().parent
SOURCE={key:('a'*40 if key in ('sourceCommit','sourceTree','baselineCommit') else 'b'*64) for key in ('sourceCommit','sourceTree','baselineCommit','sourceManifestSha256','baselineSourceSha256','candidateSourceSha256','dependencySha256')}
PROFILE={'sourceBinding':SOURCE,'releaseId':'a'*12+'-20261201T120000Z','nativeRoot':'/var/lib/fixture','bootId':'c'*32}
def load(name,path):
 spec=importlib.util.spec_from_file_location(name,path);module=importlib.util.module_from_spec(spec);sys.modules[name]=module;spec.loader.exec_module(module);return module
saved=dict(sys.modules)
try:
 binding=types.ModuleType('bundle_binding');binding.BINDING={'profile':PROFILE,'preparedRoot':'/data/fixture','census':{'runtimeSha256':'d'*64}};sys.modules['bundle_binding']=binding
 for name in ('package_loader','current_chain','resource_guard','calibration','rehearsal_calibration'):load(name,HERE/(name+'.py'))
 for name in ('owner_locks','rehearsal_prepared_stage','held_fence','held_capacity_child'):sys.modules[name]=types.ModuleType(name)
 b=load('current_bundle_fixture',HERE/'bundle.py');cal=sys.modules['rehearsal_calibration'];resources=sys.modules['resource_guard']
finally:
 for name in set(sys.modules)-set(saved):sys.modules.pop(name,None)
 for name,module in saved.items():sys.modules[name]=module
class BundleContracts(unittest.TestCase):
 def test_current_rehearsal_request_has_no_production_mode_or_unbound_root(self):
  p={'format':'pow-amo-current-rehearsal-admission-request-v1','releaseId':PROFILE['releaseId'],'sourceBinding':SOURCE,'preparedRoot':'/data/fixture',
   'tip':{'height':978300,'hash':'1'*64},'replay':{},'coldLineage':{},'census':{'runtimeSha256':'d'*64},'timing':{},'phasePlanSha256':'2'*64,'publicationAuthority':False}
  original=b.document
  try:
   b.document=lambda *args:p;self.assertEqual(b.read_request('3'*64),p)
   for key,value in (('format','pow-amo-current-production-admission-request-v1'),('preparedRoot','/data/foreign'),('publicationAuthority',True)):
    changed=copy.deepcopy(p);changed[key]=value;b.document=lambda *args:changed
    with self.assertRaises(ValueError):b.read_request('3'*64)
  finally:b.document=original
 def test_distinct_rehearsal_calibration_rejects_production(self):
  q={'format':'work-amo-production-qualification-v1','qualified':True,'publicationAuthority':False,'sourceBinding':SOURCE,
     'tip':{'height':978300,'hash':'1'*64},'holdSha256':'2'*64}
  scope={'tip':q['tip'],'holdSha256':q['holdSha256'],'authorizationSha256':'3'*64}
  with self.assertRaises(ValueError):cal.RehearsalCalibration(cold=None,hot=None,source=SOURCE,release=PROFILE['releaseId'],preparation={},scope=scope,qualification=q,deadline=1,guard=lambda:True)
 def test_capacity_watch_switches_floors_only_after_actual_dispatch_reader(self):
  obj=b.Bundle.__new__(b.Bundle);reservation={'additionalDataBytes':8*1024**3,'additionalWalBytes':10*1024**3,'requiredDataInodes':16384,'requiredWalInodes':256}
  proof={'reservation':reservation,'capacitySha256':'a'*64};obj.capacity=proof;obj.folder=Path('/fixture');obj.current_hold=lambda:True;obj.fence=lambda:True
  original_document,original_observe=b.document,resources.observe
  try:
   b.document=lambda *args:{'reservation':reservation};resources.observe=lambda:{'dataAboveFloor':4*1024**3,'walFree':23*1024**3,'dataInodes':1024,'walInodes':256}
   obj.dispatched=lambda *_:False
   with self.assertRaises(ValueError):obj.watch({},proof)
   obj.dispatched=lambda *_:True;self.assertTrue(obj.watch({},proof))
   with self.assertRaises(ValueError):obj.watch({},dict(proof))
  finally:b.document=original_document;resources.observe=original_observe
 def test_actual_incumbent_must_prove_selected_ancestry_and_measured_tail(self):
  obj=b.Bundle.__new__(b.Bundle);obj.fence=lambda:True;obj.selected={'height':978300,'hash':'1'*64};obj.timing={'result':{'tailFrames':2}}
  current={'prefix':dict(obj.selected,rows=978300-977229+1,pointerDigestSha256='4'*64),'tip':{'height':978302,'hash':'2'*64}};self.assertTrue(obj.bind_incumbent(current))
  for change in ({'prefix':dict(current['prefix'],hash='3'*64)},{'prefix':dict(current['prefix'],rows=1)},{'prefix':dict(current['prefix'],pointerDigestSha256='bad')},{'prefix':dict(obj.selected)},{'tip':{'height':978303,'hash':'2'*64}}):
   with self.assertRaises(ValueError):obj.bind_incumbent({**current,**change})
if __name__=='__main__':unittest.main()
