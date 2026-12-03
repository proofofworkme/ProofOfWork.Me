"""Memory-only native source/terminal contracts; no host or payload mutation."""
import ast,copy,hashlib,importlib.util,json,unittest
from types import SimpleNamespace
from unittest.mock import patch
from pathlib import Path
HERE=Path(__file__).resolve().parent
def module(name):
 s=importlib.util.spec_from_file_location(name,HERE/(name+'.py'));m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
c=module('chunk_entry');r=module('chunk_render')
def h(n):return f'{n:064x}'
def canonical(x):return (json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
class NativeContracts(unittest.TestCase):
 def test_segment_boundaries_match_retained_namespace_without_history_claims(self):
  p={'replay':{'qualificationSha256':'a'*64}};b={'releaseId':'b'*12+'-20261201T120000Z'}
  for i,want in ((0,0),(15,0),(16,16),(735,720),(736,736),(741,736),(742,742),(757,742),(758,758),(1151,1142),(2047,2038)):
   self.assertEqual(c.segment({'height':977230+i},p,b),'detached-spool-release-'+'a'*12+'-segment-'+str(want).zfill(3)+'-20261201')
 def test_shared_policy_matches_copied_runtime_native_bounds(self):
  policy=json.loads((HERE.parent.parent/'limits.json').read_text())
  self.assertEqual((policy['maxReplayBlocks'],policy['maxNativeBytes']),(2048,128*1024**3))
  checks={'native-admission/chunk_census.py':{'LAST':policy['anchorHeight']+policy['maxReplayBlocks'],'NATIVE':policy['maxNativeBytes'],'FRAME':policy['maxNativeFrameBytes']},
   'native-cold/chunk_source.py':{'MAX_NATIVE':policy['maxNativeBytes']},
   'native-cold/chunk_observer.py':{'MAX_CHUNKS':policy['maxNativeBytes']//65536+policy['maxReplayBlocks']},
   'activation/wire.py':{'MAX_BLOCKS':policy['maxReplayBlocks']},
   'activation/prepared_stage.py':{'MAX_FRAMES':policy['maxReplayBlocks'],'MAX_NATIVE':policy['maxNativeBytes'],'MAX_ALLOCATED':policy['maxAllocatedStageBytes']}}
  for relative,wanted in checks.items():
   found={}
   for node in ast.parse((HERE.parent/relative).read_text()).body:
    if isinstance(node,ast.Assign) and len(node.targets)==1 and isinstance(node.targets[0],ast.Name) and node.targets[0].id in wanted:
     found[node.targets[0].id]=eval(compile(ast.Expression(node.value),relative,'eval'),{'__builtins__':{}},{})
   self.assertEqual(found,wanted,relative)
  self.assertEqual(c.MAX_FRAMES,policy['maxReplayBlocks'])
  self.assertEqual(c.MAX_HELD_TAIL_FRAMES,policy['maxContinuationBlocks'])
  self.assertEqual(c.MAX_ALLOCATED,policy['maxAllocatedStageBytes'])
 def test_allocation_accepts_every_frame_namespace_and_bounded_tail_but_refuses_foreign_or_excess(self):
  # Every continuation may add one height under a fresh qualification. Seals
  # share its payload directory; the compiled held-tail port adds at most16.
  maximum=c.MAX_FRAMES+c.MAX_HELD_TAIL_FRAMES
  self.assertEqual(c.MAX_PAYLOAD_DIRECTORIES,maximum)
  root=Path('/fixture/prepared')
  def run(count,foreign=False,allocation=512):
   names=['namespace-'+str(i) for i in range(count)];allowed={n+'/payload.jsonb.gz' for n in names}
   rows=[(str(root),names+(['foreign-empty'] if foreign else []),[])]+[(str(root/n),[],['payload.jsonb.gz']) for n in names]
   with patch.object(c.os,'walk',return_value=iter(rows)),patch.object(c,'need_dir',side_effect=lambda p:Path(p)),\
        patch.object(Path,'lstat',return_value=SimpleNamespace(st_blocks=1)),patch.object(c,'spool_stat',return_value={'allocatedBytes':allocation}):
    return c.allocation(root,allowed)
  self.assertEqual(run(maximum),(2*maximum+1)*512)
  with self.assertRaisesRegex(ValueError,'namespace count'):run(maximum+1)
  with self.assertRaisesRegex(ValueError,'Unreviewed directory'):run(1,foreign=True)
  with self.assertRaisesRegex(ValueError,'physical policy'):run(1,allocation=c.MAX_ALLOCATED)
 def terminal_fixture(self):
  root=Path('/var/lib/proofofwork/amo-standby/native-replay-aaaaaaaa-20261201/private-current-chunk-census-v1')
  b={'bootId':'b'*32,'sourceBinding':{'sourceCommit':'a'*40}};runtime,plan,result=h(1),h(2),h(3);invocation='c'*32
  sm={'phase':'amo-current-chunk-census-start','runtimeSha256':runtime,'planSha256':plan,'invocationId':invocation,'publicationAuthority':False}
  em={**sm,'phase':'amo-current-chunk-census-complete','resultSha256':result,'frames':2,'allocatedTreeBytes':12288}
  base={'_UID':'0','_PID':'123','_EXE':str(Path('/usr/bin/python3').resolve()),'_CMDLINE':'/usr/bin/python3 -I -B '+str(root/'chunk_entry.py')+' produce '+runtime+' '+plan,
        '_TRANSPORT':'stdout','_SYSTEMD_UNIT':c.unit(b),'_SYSTEMD_INVOCATION_ID':invocation,'_BOOT_ID':b['bootId']}
  start={**base,'MESSAGE':json.dumps(sm),'__CURSOR':'start','__MONOTONIC_TIMESTAMP':'100'}
  end={**base,'MESSAGE':json.dumps(em),'__CURSOR':'end','__MONOTONIC_TIMESTAMP':'200'}
  manager={'_UID':'0','_PID':'1','UNIT':c.unit(b),'INVOCATION_ID':invocation,'_BOOT_ID':b['bootId'],'MESSAGE_ID':c.SUCCESS,
           'MESSAGE':c.unit(b)+': Deactivated successfully.','__CURSOR':'pid1','__MONOTONIC_TIMESTAMP':'300'}
  return (root,b,runtime,invocation,plan,result,{'frames':2,'allocatedPayloadBytes':8192}),[start,end,manager]
 def test_completed_proof_requires_exact_source_invocation_success_and_bounded_actual_time(self):
  args,records=self.terminal_fixture();original=c.one_journal
  try:
   def run(rows):
    it=iter(rows);c.one_journal=lambda _:next(it);return c.terminal(*args)
   self.assertEqual(run(records)['invocationId'],'c'*32)
   for i,change in ((0,{'_CMDLINE':'python forged'}),(1,{'_PID':'999'}),(2,{'MESSAGE_ID':c.FAILURE}),
                    (2,{'__MONOTONIC_TIMESTAMP':str(21721*1000000)}),(2,{'__CURSOR':'end'})):
    bad=copy.deepcopy(records);bad[i].update(change)
    with self.assertRaises(ValueError):run(bad)
  finally:c.one_journal=original
 def test_continuation_plan_is_a_separate_exact_type(self):
  b={'sourceBinding':{'sourceCommit':h(1)},'preparedRoot':'/data/fixture'}
  replay={'invocationId':'1'*32,'planSha256':h(2),'resultSha256':h(3),'qualificationSha256':h(4)}
  base={'format':'pow-amo-chunk-census-plan-v1',**b,'replay':replay,'selected':{'height':977231,'hash':h(6)},'publicationAuthority':False}
  self.assertEqual(c.validate_plan(base,b),base)
  old={'runtimeSha256':h(7),'invocationId':'2'*32,'planSha256':h(8),'resultSha256':h(9)}
  continued={**base,'format':'pow-amo-chunk-census-continuation-plan-v1','previous':old,'rehearsals':[]}
  self.assertEqual(c.validate_plan(continued,b),continued)
  for mutate in (lambda p:p.update(format=base['format']),lambda p:p.update(publicationAuthority=True),
                 lambda p:p['previous'].update(invocationId='0'*32),lambda p:p.update(rehearsals=[{'qualificationSha256':h(20)}])):
   bad=copy.deepcopy(continued);mutate(bad)
   with self.assertRaises(ValueError):c.validate_plan(bad,b)
 def test_completed_continuation_requires_actual_continue_argv(self):
  args,records=self.terminal_fixture();original=c.one_journal
  try:
   it=iter(records);c.one_journal=lambda _:next(it)
   with self.assertRaises(ValueError):c.terminal(*args,action='continue')
   for row in records[:2]:row['_CMDLINE']=row['_CMDLINE'].replace(' produce ',' continue ')
   it=iter(records);c.one_journal=lambda _:next(it)
   self.assertEqual(c.terminal(*args,action='continue')['invocationId'],'c'*32)
  finally:c.one_journal=original
 def fixture_render(self):
  rows={'fixture-engine.mjs':{'active':'d'*64,'composed':'e'*64}}
  manifest={'format':'work-amo-expanded-liquidity-replay-sources-v1','sourceCommit':'a'*40,'sourceTree':'b'*40,
   'baselineCommit':'2084747c3f8c2a9928b0698254641b312edf1d1d','dependencySha256':'c'*64,
   'activeRoot':'/opt/proofofwork-api','baselineRoot':'/opt/fixture-old','candidateRoot':'/opt/fixture-current','files':rows,
   'verifier':{r.RELATIVE+n:r.sha((HERE/n).read_bytes()) for n in ('chunk_census.py','chunk_entry.py','chunk_render.py','package_loader.py')}}
  for relative in ('held-successor/custody/held_wire.py','qualification-segments.mjs','resource-policy.mjs','limits.json','held-successor/activation/rehearsal.py'):
   manifest['verifier']['deploy/amo-expanded-liquidity-replay/'+relative]=r.sha((HERE.parent.parent/relative).read_bytes())
  wire=json.dumps(manifest,separators=(',',':')).encode();source={k:manifest[k] for k in ('sourceCommit','sourceTree','baselineCommit','dependencySha256')}
  source.update(sourceManifestSha256=r.sha(wire),baselineSourceSha256=r.sha(json.dumps([[k,v['active']] for k,v in rows.items()],separators=(',',':')).encode()),
                candidateSourceSha256=r.sha(json.dumps([[k,v['composed']] for k,v in rows.items()],separators=(',',':')).encode()))
  cold={'candidate_profile.py':('SOURCE = '+repr(source)+'\n').encode(),'chunk_source.py':b'# fixture only\n','chunk_observer.py':b'# fixture only\n','current_source_wire.py':b'# fixture only\n'}
  cold['RUNTIME.sha256']=r.inventory(cold)
  return dict(source=source,release_id='a'*12+'-20261201T120000Z',manifest_bytes=wire,boot_id='1'*32,cold_files=cold,
      prepared_root=r.BASE+'/prepared-stage-'+'a'*12+'-'+'2'*32,private_invocation='2'*32,python_sha256='3'*64)
 def test_source_composition_is_exact_and_root_cannot_escape_approved_scope(self):
  args=self.fixture_render();files=r.render(**args)
  self.assertEqual(set(files),{'chunk_entry.py','chunk_census.py','census_binding.py','completed_held_wire.py','held_wire.py','completed_held_binding.py','completed_rehearsal.py','package_loader.py','RUNTIME.sha256'})
  self.assertEqual(files['chunk_entry.py'],(HERE/'chunk_entry.py').read_bytes())
  self.assertEqual(files['RUNTIME.sha256'],r.inventory({k:v for k,v in files.items() if k!='RUNTIME.sha256'}))
  for change in ({'prepared_root':'/data/arbitrary'},{'python_sha256':'bad'},{'boot_id':'0'*32}):
   with self.assertRaises(ValueError):r.render(**{**args,**change})
  bad=copy.deepcopy(args);del bad['cold_files']['chunk_observer.py']
  with self.assertRaises(ValueError):r.render(**bad)
if __name__=='__main__':unittest.main()
