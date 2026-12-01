"""Fixed rehearsal capacity child identity/resource contract; no launch effects."""
import runpy
from pathlib import Path
import types
import unittest
R=runpy.run_path(str(Path(__file__).with_name('rehearsal_child_render.py')))

class HeldChild(unittest.TestCase):
    def test_fixed_capacity_only_namespace_argv_and_budget(self):
        raw=R['render_held_capacity_child']()['held_capacity_child.py'];m=types.ModuleType('held_capacity_fixture')
        exec(compile(raw,'<held-capacity-source>','exec'),vars(m))
        self.assertEqual(m.PHASES,{'capacity':'held-capacity-census-complete'})
        self.assertEqual(m.CONTROL_RESERVE,90);self.assertEqual(m.CEILINGS,{'capacity':900})
        root='/var/lib/proofofwork/amo-standby/native-replay-bbbbbbbb-20261201'
        args=dict(profile={'sourceBinding':{'sourceCommit':'b'*40},'nativeRoot':root},action='capacity',
                  attempt='amo-250k-fixture',owner_invocation='a'*32,request_sha256='c'*64,permit_sha256=None,work_seconds=900)
        unit,entry,argv,cmd=m.launch_args(**args)
        self.assertEqual(unit,'proofofwork-amo-held-capacity-bbbbbbbb-amo-250k-fixture.service')
        self.assertEqual(entry,root+'/private-held-capacity-v1/capacity-entry.mjs')
        self.assertEqual(argv[2:],['a'*32,'c'*64])
        self.assertIn('--property=RuntimeMaxSec=900',cmd);self.assertIn('--property=TimeoutStopSec=30',cmd)
        self.assertNotIn(b"write('production-'",raw)
        for change in ({'action':'publish'},{'action':'qualify'},{'permit_sha256':'d'*64},{'work_seconds':901}):
            with self.assertRaises(ValueError):m.launch_args(**{**args,**change})
    def test_wrapper_rejects_production_owner_before_any_child_operation(self):
        m=types.ModuleType('held_capacity_wrapper')
        exec(compile(R['render_held_capacity_child']()['held_capacity_child.py'],'<held-capacity-source>','exec'),vars(m))
        p={'sourceBinding':{'sourceCommit':'b'*40},'nativeRoot':'/fixture','ownerUnit':'proofofwork-amo-production-owner-bbbbbbbb.service',
           'ownerEntry':'/fixture/private-production-v1/owner_entry.py','bootId':'a'*32}
        with self.assertRaises(ValueError):m.run_capacity(profile=p,attempt='amo-250k-fixture',owner_invocation='a'*32,
            request_sha256='b'*64,deadline=10,runtime_env={},entry_sha256='c'*64,protected=None,guard=None,write=None)
if __name__=='__main__':unittest.main()
