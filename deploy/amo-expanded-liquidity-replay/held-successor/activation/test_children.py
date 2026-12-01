"""Finite launcher contract tests; actual PID1 fixture is VPS-only."""
from pathlib import Path
import runpy
import unittest
M=runpy.run_path(str(Path(__file__).with_name('children.py')))
class Children(unittest.TestCase):
    def args(self,action='publish',**changes):
        args={'profile':{'sourceBinding':{'sourceCommit':'a'*40},'nativeRoot':'/var/lib/proofofwork/amo-standby/native-replay-aaaaaaaa-20261201'},
              'action':action,'attempt':'amo-250k-fixture','owner_invocation':'b'*32,'request_sha256':'c'*64,
              'permit_sha256':None if action in ('qualify','capacity') else 'd'*64,'work_seconds':120}
        args.update(changes);return M['launch_args'](**args)
    def test_separate_fixed_native_children_and_original_runtime_env_names(self):
        for action in M['PHASES']:
            unit,entry,argv,cmd=self.args(action)
            self.assertIn('-'+action+'-',unit);self.assertTrue(entry.endswith('/'+action+'-entry.mjs'))
            self.assertEqual(argv[-1],'c'*64)
            self.assertIn('--property=RemainAfterExit=yes',cmd)
            self.assertIn('--property=MemoryMax=4G',cmd);self.assertIn('--property=MemorySwapMax=0',cmd)
            self.assertIn('--property=KillMode=control-group',cmd)
            self.assertIn('--property=TimeoutStopSec=30',cmd)
            self.assertTrue(all('--setenv='+key in cmd for key in M['ENV_KEYS']))
            self.assertFalse(any(v.startswith('--setenv=BITCOIN_RPC_PASSWORD=') for v in cmd))
    def test_mode_attempt_and_phase_cannot_bypass_finite_limits(self):
        for change in ({'action':'shell'},{'attempt':'../outside'},{'owner_invocation':'a'},
                       {'request_sha256':'bad'},{'work_seconds':4501},{'work_seconds':0},{'permit_sha256':None}):
            with self.subTest(change=change):
                with self.assertRaises(ValueError):self.args(**change)
        with self.assertRaises(ValueError):self.args('qualify',permit_sha256='d'*64)
    def test_actual_manager_resource_limits_are_required(self):
        row={'Type':'exec','RemainAfterExit':'yes','User':'root','Group':'root','UMask':'0077',
             'MemoryMax':str(4*1024**3),'MemorySwapMax':'0','TasksMax':'64','Nice':'19','IOWeight':'10',
             'KillMode':'control-group','StandardOutput':'journal','StandardError':'journal','NoNewPrivileges':'yes',
             'RuntimeMaxUSec':'1h 15min','TimeoutStopUSec':'30s','CPUQuotaPerSecUSec':'1s'}
        self.assertTrue(M['resource_limits'](row,4500))
        for key,value in (('RuntimeMaxUSec','infinity'),('CPUQuotaPerSecUSec','2s'),('MemoryMax','infinity'),
                          ('TimeoutStopUSec','1min'),('TasksMax','infinity'),('KillMode','process')):
            with self.subTest(key=key):
                with self.assertRaises(ValueError):M['resource_limits']({**row,key:value},4500)
        with self.assertRaises(ValueError):self.args('capacity',permit_sha256='d'*64)
        with self.assertRaises(ValueError):self.args('capacity',work_seconds=901)
if __name__=='__main__':unittest.main()
