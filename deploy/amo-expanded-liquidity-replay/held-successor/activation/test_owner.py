"""Production control source/approval checks; no owner or service is launched."""
import copy
import hashlib
from pathlib import Path
import runpy
import sys
import types
import unittest
HERE=Path(__file__).resolve().parent
owner=runpy.run_path(str(HERE/'owner.py'))
renderer=runpy.run_path(str(HERE/'control_render.py'))
E=Path(sys.argv.pop(1)).resolve(strict=True) if len(sys.argv)>1 and not sys.argv[1].startswith('-') else None
H='a'*64
PROFILE={'releaseId':'b'*12+'-20261201T080000Z','sourceBinding':{'sourceCommit':'b'*40,'sourceManifestSha256':H},
         'nativeRoot':'/var/lib/proofofwork/amo-standby/native-replay-bbbbbbbb-20261201',
         'ownerUnit':'proofofwork-amo-production-owner-bbbbbbbb.service',
         'ownerEntry':'/var/lib/proofofwork/amo-standby/native-replay-bbbbbbbb-20261201/private-production-v1/owner_entry.py','bootId':'c'*32}
ALLOC={'drain':120000,'qualify':1440000,'calibrate':2760000,'stage':300000,'size':750000,'transaction':4530000,'restore':900000}

class OwnerTests(unittest.TestCase):
    def window(self):
        return {'format':'pow-amo-production-owner-window-v1','mode':'publish','releaseId':PROFILE['releaseId'],
                'sourceManifestSha256':H,'supervisorSha256':H,'phasePlanSha256':H,'runtimePlanSha256':H,
                'rehearsalEvidenceSha256':H,'attempt':'amo-250k-fixture','ownerApprovalMessageId':'Sentinel_'+'d'*32,
                'notBeforeMs':99999,'notAfterMs':11000000,'maxPlannedUnavailableMs':10800000,'databaseBudgetMs':4500000,
                'rehearsalOnly':False,'publicationAuthority':True}
    def validate(self,doc,phases=None):
        return owner['validate_window'](doc,H,profile=PROFILE,attempt='amo-250k-fixture',supervisor_sha=H,
                                       plan_sha=H,now_ms=100000,phases=ALLOC if phases is None else phases)
    def test_production_has_distinct_exact_approval_and_same_finite_ceiling(self):
        out=self.validate(self.window());self.assertEqual(out['restorationByMs'],10900000)
        for mutation in ({'publicationAuthority':False},{'rehearsalOnly':True},{'mode':'rehearse-only'},
                         {'format':'pow-amo-held-owner-window-v2'},{'maxPlannedUnavailableMs':10800001},
                         {'runtimePlanSha256':'bad'},{'rehearsalEvidenceSha256':'bad'},{'notAfterMs':10899999}):
            with self.subTest(mutation=mutation):
                with self.assertRaises(ValueError):self.validate({**self.window(),**mutation})
        with self.assertRaises(ValueError):self.validate(self.window(),{**ALLOC,'restore':899999})
        with self.assertRaises(ValueError):self.validate(self.window(),{**ALLOC,'transaction':4529999})

    def test_render_preserves_original_backup_kernel_and_distinguishes_every_scope(self):
        if E is None:self.fail('Pass historical source fixture directory')
        files=renderer['render_controls'](E,profile=PROFILE)
        backup=files['owner_backup.py']
        self.assertEqual(hashlib.sha256(backup).hexdigest(),hashlib.sha256((E/'amo-held-backup-deadline-fence.py').read_bytes()).hexdigest())
        locks=files['owner_locks.py'].decode();driver=files['owner_driver.py'].decode()
        self.assertIn('production-owner-window-consumed-',locks);self.assertIn("'production-owner-'",driver)
        self.assertIn(PROFILE['ownerUnit'],driver)
        witness=files['production_held_child.py'].decode()
        self.assertIn('pow-amo-production-calibration-child-v1',witness)
        self.assertIn("approval['publicationAuthority'] is True",witness)
        self.assertIn("doc['publicationAuthority'] is False",witness)
        plan=types.ModuleType('production_plan_fixture');exec(compile(files['production_phase_plan.py'],'<production-plan>','exec'),vars(plan))
        self.assertEqual(tuple(plan.CLOCK),tuple(ALLOC));self.assertEqual(plan.CLOCK['transaction'],(4530000,4530000))
        self.assertEqual(plan.CLOCK['calibrate'],(2760000,2760000))

    def test_recovery_after_expired_forward_phase_cannot_extend_absolute_end(self):
        if E is None:self.fail('Pass historical source fixture directory')
        files=renderer['render_controls'](E,profile=PROFILE)
        clock=types.ModuleType('fixture_clock');import sys
        sys.modules[clock.__name__]=clock
        exec(compile(files['owner_clock.py'],'<clock>','exec'),vars(clock))
        driver=types.ModuleType('fixture_driver');exec(compile(files['owner_driver.py'],'<driver>','exec'),vars(driver))
        now=[100000,1000];written=[]
        obj=driver.PhaseDriver(clock,{'maxPlannedUnavailableMs':10800000,'restorationByMs':10900000},ALLOC,
            lambda *_:True,tuple(now),lambda n,v:written.append((n,v)),wall=lambda:now[0],ticks=lambda:now[1])
        obj.budget('drain')
        now[:]=[10800000,10701000]
        row=obj.budget('restore')
        self.assertTrue(row['reserveBreached']);self.assertEqual(row['phaseMaxMs'],100000)
        self.assertEqual(row['phaseDeadlineMonoMs'],10801000)
        with self.assertRaises(ValueError):obj.budget('restore')
if __name__=='__main__':unittest.main()
