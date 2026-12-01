"""Postcommit service-order tests using an inert original-adapter-shaped host."""
from pathlib import Path
import copy
import runpy
from types import SimpleNamespace as NS
import unittest
m=runpy.run_path(str(Path(__file__).with_name('resume.py')))
H='a'*64

class ResumeTests(unittest.TestCase):
    def host(self, *, ready_after=1):
        seen=[];clock=[100];queries=[0]
        units=(*m['START'],m['SEARCH'],m['TIMER'],'bitcoind.service','postgresql@16-main.service','electrs.service')
        original={u:{'BootID':'b'*32,'InvocationID':'c'*32,'MainPID':'10','ActiveState':'inactive' if u==m['SEARCH'] else 'active'} for u in units}
        rows=copy.deepcopy(original)
        for u in (*m['STOP'],m['TIMER']):rows[u].update(ActiveState='inactive',MainPID='0')
        hold={'holdSha256':H,'tip':{'height':978300,'hash':H}}
        proof={'outcome':'committed','freshSession':True,'fullNativePublicationVerified':True,'composedRuntimeVerified':True,
               'publicationAuthority':False,'reconciliationSha256':H,'qualificationSha256':H,**hold}
        qualification={'qualificationSha256':H}
        installed={'installed':True,'newListAdmissionClosed':True,'sourceManifestSha256':H,'runtimeReceiptSha256':H}
        stock=NS(_attempted={'hold'},baseline=lambda:None)
        def search(action):
            self.assertEqual(action,'restore');self.assertNotIn('restore',stock._attempted)
            seen.append('search-restore');stock._attempted.add('restore')
            rows[m['TIMER']].update(ActiveState='active',MainPID='0',InvocationID='d'*32)
        stock.search=search
        stock.check_held=lambda:H if 'restore' not in stock._attempted else (_ for _ in ()).throw(ValueError('hold already released'))
        stock.check_restored=lambda _:H
        def command(action,unit):
            seen.append(action+':'+unit)
            rows[unit].update(ActiveState='active' if action=='start' else 'inactive',MainPID='20' if action=='start' else '0',InvocationID='d'*32)
        observer=NS(deadline=1000,cursor=lambda:'cursor',command=command,
                    transitions=lambda *a,**k:{'rows':[]})
        runtime=NS(phase='held',intent={'intentSha256':H},hold=hold,stopped=m['STOP'],original=original,original_sha=H,
                   start_issued=set(),stop_issued=set(m['STOP']),stock=stock,observer=observer,fence=lambda:None,
                   audit_drain=lambda:(m['STOP'],{}),held_scope=lambda:copy.deepcopy(rows),observed=lambda:copy.deepcopy(rows),
                   match_job_instances=lambda *a:None,clock=lambda:clock[0],sleep=lambda n:clock.__setitem__(0,clock[0]+n),
                   receipt=lambda name,**kw:(seen.append('receipt:'+name) or H))
        def ready(*_):
            queries[0]+=1;seen.append('ready')
            return {'publicationAuthority':False,'sourceManifestSha256':H,'newListAdmissionClosed':True,
                    'canonicalReadersAgree':queries[0]>=ready_after,'candidateRuntimeReady':queries[0]>=ready_after}
        adapter=m['CommittedResume'](runtime,verify_committed=lambda p:p==proof,
                                    verify_runtime=lambda:True,read_ready=ready,verify_admission_closed=lambda:True)
        return adapter,runtime,proof,qualification,installed,seen

    def test_source_bound_candidate_catches_up_before_original_search_release(self):
        a,r,p,q,i,seen=self.host(ready_after=3)
        result=a.resume(p,r.intent,r.hold,q,i)
        self.assertTrue(result['newListAdmissionClosed']);self.assertTrue(result['canonicalReadersAgree'])
        self.assertEqual([s for s in seen if s.startswith('start:')],['start:'+u for u in m['START']])
        self.assertEqual(seen[:seen.index('search-restore')].count('ready'),3)
        self.assertEqual(seen.count('search-restore'),1);self.assertEqual(r.phase,'publication-resumed')
        with self.assertRaises(ValueError):a.resume(p,r.intent,r.hold,q,i)

    def test_ambiguous_commit_or_wrong_qualification_cannot_restart(self):
        for update in ({'outcome':'ambiguous'},{'freshSession':False},{'qualificationSha256':'b'*64}):
            a,r,p,q,i,seen=self.host()
            with self.assertRaises(ValueError):a.resume({**p,**update},r.intent,r.hold,q,i)
            self.assertEqual(seen,[])

    def test_runtime_or_admission_drift_before_start_retains_hold(self):
        for key in ('verify_runtime','verify_admission_closed','verify_committed'):
            a,r,p,q,i,seen=self.host();setattr(a,key,lambda *args:False)
            with self.assertRaises(ValueError):a.resume(p,r.intent,r.hold,q,i)
            self.assertNotIn('search-restore',seen);self.assertFalse(any(s.startswith('start:') for s in seen))

    def test_readiness_failure_contains_candidate_without_incumbent_restore(self):
        a,r,p,q,i,seen=self.host()
        a.read_ready=lambda *_:{'publicationAuthority':False,'sourceManifestSha256':'b'*64,'newListAdmissionClosed':True}
        with self.assertRaises(ValueError):a.resume(p,r.intent,r.hold,q,i)
        a.contain(p,r.hold,i)
        self.assertNotIn('search-restore',seen)
        self.assertEqual([s for s in seen if s.startswith('stop:')],['stop:'+u for u in m['STOP']])
        self.assertEqual(r.phase,'publication-reconciliation-required')
        self.assertTrue(all(r.observed()[u]['ActiveState']=='inactive' for u in m['STOP']))

if __name__=='__main__':unittest.main()
