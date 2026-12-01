"""Separate current size capsule contracts; no service or file effects."""
import ast
import copy
from pathlib import Path
import runpy
import types
import unittest
HERE=Path(__file__).resolve().parent
R=runpy.run_path(str(HERE/'size_witness_render.py'))
F=runpy.run_path(str(HERE.parent/'owner/test_held_child.py'))
RAW=R['render_size_witness']()['held_size_witness.py'];M=types.ModuleType('size_witness_fixture')
exec(compile(RAW,'<size-witness>','exec'),vars(M))

def fixture():
    d=F['fixture']();d['format']=M.FORMAT;c=d['child'];c['kind']='capacity'
    c['unit']='proofofwork-amo-held-capacity-aaaaaaaa-amo-250k-fixture.service'
    c['entry']=d['config']['nativeRoot']+'/private-held-capacity-v1/capacity-entry.mjs'
    c['workSeconds']=810;c['stopSeconds']=90
    return d

class CurrentSize(unittest.TestCase):
    def test_current_size_type_cannot_reuse_old_calibration_or_expand_budget(self):
        d=fixture();self.assertIs(M.validate(d,F['CONFIG'],'capacity',F['H']),d)
        for change in ({'format':'pow-amo-held-calibration-child-v1'},{'publicationAuthority':True},
                       {'phaseEndMonotonicNs':'899000000000'}):
            bad=copy.deepcopy(d);bad.update(change)
            with self.assertRaises(ValueError):M.validate(bad,F['CONFIG'],'capacity',F['H'])
        for change in ({'kind':'cold'},{'stopSeconds':60},{'workSeconds':811},
                       {'entry':d['config']['nativeRoot']+'/private-current-cold-v1/held_entry.py'},
                       {'unit':'proofofwork-amo-current-cold-fixture.service'}):
            bad=copy.deepcopy(d);bad['child'].update(change)
            with self.assertRaises(ValueError):M.validate(bad,F['CONFIG'],'capacity',F['H'])
    def test_original_owner_and_kernel_lock_algorithms_are_preserved(self):
        original=(HERE.parent/'owner/held_child.py').read_text()
        def fn(raw,name):
            return ast.dump(next(n for n in ast.parse(raw).body if isinstance(n,ast.FunctionDef) and n.name==name),include_attributes=False)
        for name in ('parents','protected','lock_identity','flock_owner','process'):
            self.assertEqual(fn(original,name),fn(RAW,name),name)
        self.assertIn(b"held-phase-size.json",RAW);self.assertNotIn(b"held-phase-calibrate.json",RAW)
        self.assertIn(b"c['MainPID'] == str(os.getppid())",RAW)
        self.assertIn(b"'sizeCapsulePath','sizeCapsuleSha256'",RAW)
if __name__=='__main__':unittest.main()
