"""Memory-only disjoint proof joins; no fixture has native authority."""
import copy
from pathlib import Path
import runpy
import unittest
m=runpy.run_path(str(Path(__file__).with_name('current_chain.py')))
def pin(n,size=64):return format(n,'x').zfill(size)
def fixture():
 rows=[]
 for i in range(891):rows.append({'height':977230+i,'hash':pin(i+2),'previousBlockHash':pin(i+1)})
 source={'sourceManifestSha256':pin(4000)};tip=lambda height:{'height':height,'hash':rows[height-977230]['hash']}
 held={'format':'work-amo-held-rollback-evidence-v1','rollbackOnly':True,'qualified':False,'publishAdmission':False,'publicationAuthority':False,
       'sourceBinding':source,'tip':tip(978120),'blocks':rows,'holdSha256':pin(5000)}
 history={'format':'pow-amo-private-disjoint-wal-review-v1','publicationAuthority':False,'historicalSourceManifestSha256':
  '4425fc647e6dd46804262d23d16f8fbd188a7eed4fd9d49768279cd38f7f5cd0','tip':tip(978118),'segments':[]}
 oldterms={};before=978104
 for i,count in enumerate([1,1,2,2,2,2,2,2]):
  end=before+count;inv=pin(30+i,32)
  history['segments'].append({'before':tip(before),'tip':tip(end),'diskPlanSha256':pin(50+i),'diskInvocationId':inv,
   'walReceiptSha256':pin(70+i),'generatedWalBytes':10000,'rowsSha256':m['row_pin'](rows[before-977229:end-977229])})
  oldterms[inv]={'bootId':pin(2,32)};before=end
 replay={'invocationId':pin(90,32),'planSha256':pin(91),'resultSha256':pin(92),'qualificationSha256':pin(93)}
 terminal={'bootId':pin(3,32),'invocationId':replay['invocationId'],'firstMonotonicUs':1,'terminalMonotonicUs':2,
  'applicationSha256':pin(94),'managerSha256':pin(95)}
 segments=[]
 for i,height in enumerate([978119,978120]):
  segments.append({'before':tip(height-1),'tip':tip(height),'planSha256':pin(100+i),'measurement':{'bootId':terminal['bootId'],
   'invocationId':pin(110+i,32),'evidenceSha256':pin(120+i),'rowsSha256':m['row_pin']([rows[height-977230]]),
   'generatedWalBytes':12000,'firstMonotonicUs':3+i*2,'terminalMonotonicUs':4+i*2,'publicationAuthority':False}})
 private={'format':'pow-amo-current-cold-selection-v1','sourceBinding':source,'physicalEvidenceVerified':True,'publicationAuthority':False,
  'tip':held['tip'],'replay':replay,'segments':segments}
 selected={'format':'pow-amo-current-held-cold-selection-v1','sourceBinding':source,'tip':held['tip'],'replay':replay,
  'segments':segments,'physicalEvidenceVerified':True,'publicationAuthority':False,'heldTail':None,'freshTailRequired':False,'measuredWhileHeld':False}
 return dict(held=held,historical={'review':history,'physicalTerminals':oldterms},private=private,source_binding=source,private_terminal=terminal,held_selection=selected)
class Chain(unittest.TestCase):
 def test_one_real_preparation_can_precede_disjoint_physical_jobs(self):
  out=m['join'](**fixture());self.assertEqual(len(out['records']),10);self.assertFalse(out['publicationAuthority'])
  self.assertEqual([x['type'] for x in out['records']],['retained-original']*8+['current-private']*2)
 def test_overlap_branch_identity_and_causal_failures_are_rejected(self):
  changes=[lambda x:x['private']['segments'][1]['before'].update(height=978118),
   lambda x:x['private']['segments'][0]['measurement'].update(rowsSha256=pin(999)),
   lambda x:x['private']['segments'][0]['measurement'].update(invocationId=x['private_terminal']['invocationId']),
   lambda x:x['private']['segments'][0]['measurement'].update(firstMonotonicUs=1),
   lambda x:x['held_selection'].update(measuredWhileHeld=True),
   lambda x:x['historical']['physicalTerminals'].clear(),
   lambda x:x['held'].update(format='work-amo-production-qualification-v1')]
  for change in changes:
   f=fixture();change(f)
   with self.assertRaises(ValueError):m['join'](**f)
 def test_wal_formula_retains_original_physical_cap_and_predecessor_coverage(self):
  chain=m['join'](**fixture());hist={'segmentWalBytes':[4464820784]+[1000]*5,'hotWalBytes':2000,'insertWalBytes':1000}
  census={'realPredecessorStoredBytes':100,'realOldMainJsonBytes':1000}
  hot={'measuredWhileHeld':True,'publicationAuthority':False,'predecessorCoverBytes':100,'hotWalBytes':2000,'insertWalBytes':1000}
  value=m['measured_wal_bytes'](census,hist,chain,hot);self.assertGreater(value,4464820784)
  with self.assertRaises(ValueError):m['measured_wal_bytes']({**census,'realPredecessorStoredBytes':101},hist,chain,hot)
  huge=copy.deepcopy(chain)
  for row in huge['records']:row['generatedWalBytes']=4*1024**3
  with self.assertRaisesRegex(ValueError,'physical bound'):m['measured_wal_bytes'](census,hist,huge,hot)
if __name__=='__main__':unittest.main()
