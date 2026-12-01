"""Inert cutover fault injection; no services, database, or files are changed."""
from pathlib import Path
import runpy
import unittest
m=runpy.run_path(str(Path(__file__).with_name('cycle.py')))
H='a'*64

def private(**kw):return {'publicationAuthority':False, **kw}

class CutoverTests(unittest.TestCase):
    def ports(self, *, outcome='committed', fail=None):
        seen=[];tip={'height':978300,'hash':H}
        scope={'holdSha256':H,'tip':tip,'qualificationSha256':H}
        def step(name, value=None):
            def action(*args):
                seen.append(name)
                if fail==name:raise RuntimeError('injected '+name)
                return value
            return action
        ops={
         'verify_window':step('window',{'format':'pow-amo-production-owner-window-v1','mode':'publish',
              'rehearsalOnly':False,'publicationAuthority':True,'authoritySha256':H,'sourceManifestSha256':H}),
         'verify_rehearsal':step('rehearsal',private(rehearsalEvidenceSha256=H,rollbackAcknowledged=True,runtimeRestored=True,sourceAndPrefixVerified=True)),
         'capture_incumbent':step('capture',private(pointerDigestSha256=H,catalogDigestSha256=H,tip=tip)),
         'persist_intent':step('intent',private(intentSha256=H)), 'budget':lambda phase:seen.append('budget:'+phase),
         'make_hold':step('hold',private(holdSha256=H,tip=tip)),
         'qualify_publication':step('qualify',private(**scope,format='pow-amo-production-qualification-terminal-v1',
                    qualified=True,terminalProved=True,ownerAuthoritySha256=H)),
         'calibrate_held':step('calibrate',private(**scope,calibrationSha256=H,measuredWhileHeld=True)),
         'stage_frames':step('stage',private(requestSha256=H,result={'qualificationSha256':H})),
         'close_stage':step('close',private(qualificationSha256=H,custodySha256=H,custodyEvidenceSha256='b'*64)),
         'read_current_capacity':step('capacity',private(capacitySha256=H,fullExactScope=True,available=True,qualificationSha256=H,custodySha256=H)),
         'install_candidate_runtime':step('install',private(runtimeReceiptSha256=H,installed=True,servicesStillHeld=True,
                   newListAdmissionClosed=True,sourceManifestSha256=H)),
         'run_publication':step('writer',{'committed':True}),
         'reconcile_publication':step('reconcile',private(**scope,reconciliationSha256=H,freshSession=True,outcome=outcome,
                   fullNativePublicationVerified=True,composedRuntimeVerified=True,originalPointersVerified=True,writerProcessesAbsent=True)),
         'verify_no_commit':step('no-commit',private(proofSha256=H,independentNoCommitObserved=True,originalRuntimeSafeToRestore=True)),
         'restore_original_runtime':step('restore-source'),
         'restore_exact_incumbent':step('restore-incumbent',private(restorationSha256=H,incumbentRestored=True,productionReady=True)),
         'resume_committed_candidate':step('resume-candidate',private(resumeSha256=H,candidateRuntimeReady=True,
                   canonicalReadersAgree=True,newListAdmissionClosed=True,sourceManifestSha256=H)),
         'contain_committed_candidate':step('contain-candidate'), 'record_reconciliation_needed':step('record-reconcile'),
         'record_terminal':step('terminal',H)}
        return ops,seen

    def test_success_requires_independent_commit_and_keeps_public_gate_closed(self):
        ops,seen=self.ports();out=m['complete_cutover'](ops)
        self.assertTrue(out['committed']);self.assertTrue(out['newListAdmissionClosed'])
        self.assertTrue(out['releaseSynchronizationRequired']);self.assertFalse(out['publicationAuthority'])
        self.assertLess(seen.index('install'),seen.index('writer'))
        self.assertLess(seen.index('reconcile'),seen.index('resume-candidate'))
        self.assertLess(seen.index('budget:restore'),seen.index('reconcile'))
        self.assertEqual(seen.count('budget:restore'),1)
        self.assertNotIn('restore-source',seen);self.assertNotIn('restore-incumbent',seen)

    def test_lost_commit_reply_can_resume_only_after_fresh_full_verification(self):
        ops,seen=self.ports(fail='writer');out=m['complete_cutover'](ops)
        self.assertTrue(out['writerReplyFailed']);self.assertIn('reconcile',seen)
        self.assertNotIn('restore-incumbent',seen)

    def test_ambiguous_outcome_never_restores_or_resumes(self):
        for fail in (None,'writer'):
            ops,seen=self.ports(outcome='ambiguous',fail=fail)
            with self.assertRaises(BaseException):m['complete_cutover'](ops)
            for name in ('restore-source','restore-incumbent','resume-candidate'):self.assertNotIn(name,seen)
            self.assertEqual(seen[-1],'record-reconcile')

    def test_verified_no_commit_restores_source_before_original_services(self):
        ops,seen=self.ports(outcome='not-committed',fail='writer')
        with self.assertRaisesRegex(RuntimeError,'writer'):m['complete_cutover'](ops)
        self.assertLess(seen.index('reconcile'),seen.index('no-commit'))
        self.assertLess(seen.index('no-commit'),seen.index('restore-source'))
        self.assertLess(seen.index('restore-source'),seen.index('restore-incumbent'))
        self.assertNotIn('resume-candidate',seen)

    def test_partial_runtime_install_still_checks_original_source_journal(self):
        ops,seen=self.ports(fail='install')
        with self.assertRaisesRegex(RuntimeError,'install'):m['complete_cutover'](ops)
        self.assertNotIn('writer',seen);self.assertNotIn('reconcile',seen)
        self.assertIn('no-commit',seen);self.assertIn('restore-source',seen);self.assertIn('restore-incumbent',seen)

    def test_postcommit_resume_failure_contains_candidate_never_old_runtime(self):
        ops,seen=self.ports(fail='resume-candidate')
        with self.assertRaisesRegex(RuntimeError,'resume-candidate'):m['complete_cutover'](ops)
        self.assertEqual(seen[-2:],['contain-candidate','record-reconcile'])
        self.assertNotIn('restore-source',seen);self.assertNotIn('restore-incumbent',seen)

    def test_rehearsal_authority_is_rejected_before_any_hold(self):
        ops,seen=self.ports();ops['verify_window']=lambda:private(format='pow-amo-held-owner-window-v2',rehearsalOnly=True,authoritySha256=H)
        with self.assertRaisesRegex(ValueError,'distinct exact production'):m['complete_cutover'](ops)
        self.assertEqual(seen,[])

    def test_unverified_or_mismatched_reconciliation_retains_hold(self):
        for mutation in ({'freshSession':False},{'qualificationSha256':'b'*64},{'composedRuntimeVerified':False},
                         {'fullNativePublicationVerified':False}):
            ops,seen=self.ports();base=ops['reconcile_publication']()
            seen.clear();ops['reconcile_publication']=lambda *_:{**base,**mutation}
            with self.assertRaises(ValueError):m['complete_cutover'](ops)
            self.assertNotIn('restore-incumbent',seen);self.assertNotIn('resume-candidate',seen)
            self.assertEqual(seen[-1],'record-reconcile')

if __name__=='__main__':unittest.main()
