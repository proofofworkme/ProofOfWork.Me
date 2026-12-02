import copy
from pathlib import Path
import runpy
import unittest
M=runpy.run_path(str(Path(__file__).with_name('prepared_stage.py')))
H='a'*64
class Stage(unittest.TestCase):
    def fixture(self):
        row={'height':978295,'hash':H,'previousBlockHash':'b'*64,'currentMainRowSha256':'c'*64,
             'oldNativeSha256':'d'*64,'newNativeSha256':'e'*64,'newNativeBytes':81879306}
        spool={'file':'978295-'+H+'.jsonb.gz','segment':'fixture','sha256':'f'*64,'bytes':123,
               'device':'64514','inode':'123','allocatedBytes':4096,'mtimeNs':'1234','ctimeNs':'1234'}
        record={'height':row['height'],'hash':row['hash'],'rowSha256':M['sha'](M['canonical'](row)),
                'oldNativeSha256':row['oldNativeSha256'],'newNativeSha256':row['newNativeSha256'],
                'newNativeBytes':row['newNativeBytes'],'spool':spool}
        return row,record
    def test_exact_q_row_and_actual_spool_identity_are_required(self):
        row,record=self.fixture();self.assertEqual(M['validate_frame'](record,row),record['spool'])
        for change in ({'rowSha256':'0'*64},{'oldNativeSha256':'0'*64},{'newNativeBytes':81879305}):
            with self.assertRaises(ValueError):M['validate_frame']({**record,**change},row)
        for change in ({'file':'../arbitrary'},{'inode':'0'},{'allocatedBytes':0},{'sha256':'bad'}):
            altered=copy.deepcopy(record);altered['spool'].update(change)
            with self.assertRaises(ValueError):M['validate_frame'](altered,row)
    def test_group_boundary_remains_compatible_with_both_three_and_four_digit_offsets(self):
        release='b'*12+'-20261201T080000Z'
        for index,offset in ((0,0),(735,720),(736,736),(741,736),(742,742),(1000,998),(1014,1014),(1151,1142),(1343,1334)):
            self.assertEqual(M['segment'](977230+index,H,release),
                'detached-spool-release-'+H[:12]+'-segment-'+str(offset).zfill(3)+'-20261201')
        with self.assertRaises(ValueError):M['segment'](978574,H,release)
    def test_completed_continuation_preserves_each_producer_namespace(self):
        self.assertEqual(M['namespace_for']({'payloadNamespaceSha256':H},977230),H)
        bound={'namespace_for':lambda height:H if height<978026 else 'b'*64}
        self.assertEqual(M['namespace_for'](bound,978025),H)
        self.assertEqual(M['namespace_for'](bound,978026),'b'*64)
        with self.assertRaises(ValueError):M['namespace_for']({'namespace_for':lambda _:None},978026)
    def test_rehearsal_profile_is_separate_and_preserves_inode_algorithm(self):
        renderer=runpy.run_path(str(Path(__file__).with_name('rehearsal_stage_render.py')))
        code=renderer['render']();ns={};exec(compile(code,'<rehearsal-stage>','exec'),ns)
        self.assertIn(b"work-amo-held-rollback-evidence-v1",code)
        self.assertNotIn(b"work-amo-production-qualification-v1",code)
        for key in ('validate_frame','file_identity','write_exact','segment'):
            self.assertEqual(ns[key].__code__.co_code,M[key].__code__.co_code)
            self.assertEqual(ns[key].__code__.co_consts,M[key].__code__.co_consts)
if __name__=='__main__':unittest.main()
