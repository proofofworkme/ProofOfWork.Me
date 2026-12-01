"""Resume only an independently verified committed AMO runtime generation.

The caller supplies the actual source-pinned original drain adapter, keeping its
hold, service inventory, journal, backup barrier and operation deadlines. This
is a distinct postcommit path; it never calls incumbent restoration.
"""
import re

STOP = ('proofofwork-api-wg.socket','proofofwork-api-wg.service',
        'proofofwork-indexer-worker.service','proofofwork-api.service')
START = ('proofofwork-api-wg.socket','proofofwork-api-wg.service',
         'proofofwork-api.service','proofofwork-indexer-worker.service')
API, WORKER = 'proofofwork-api.service','proofofwork-indexer-worker.service'
SOCKET, GATEWAY = 'proofofwork-api-wg.socket','proofofwork-api-wg.service'
SEARCH, TIMER = 'proofofwork-search-index.service','proofofwork-search-index.timer'
JOURNALED = (*START,TIMER)


def need(ok, reason):
    if not ok:raise ValueError(reason)


def pin(value):return type(value) is str and re.fullmatch('[a-f0-9]{64}',value) is not None


def lifetime(row):
    return row['BootID'],row['InvocationID'],row.get('MainPID')


class CommittedResume:
    def __init__(self, runtime, *, verify_committed, verify_runtime, read_ready, verify_admission_closed):
        self.runtime=runtime
        self.verify_committed=verify_committed
        self.verify_runtime=verify_runtime
        self.read_ready=read_ready
        self.verify_admission_closed=verify_admission_closed
        need(all(callable(v) for v in (verify_committed,verify_runtime,read_ready,verify_admission_closed)),
             'Independently bound publication, runtime and reader probes required')
        self.proof=None
        self.started=False

    def check(self, *, held=True):
        r=self.runtime
        r.fence()
        need(self.proof is not None and self.verify_committed(self.proof) is True
             and self.verify_runtime() is True and self.verify_admission_closed() is True,
             'Committed native generation, exact runtime or closed admission changed')
        r.stock.baseline()
        if held:need(r.stock.check_held()==r.hold['holdSha256'],'Original Search hold changed')
        r.fence()
        return True

    def resume(self, proof, intent, hold, qualification, installed):
        r=self.runtime
        need(not self.started and r.phase=='held' and intent==r.intent and hold==r.hold and r.stopped==STOP
             and type(proof) is dict and proof.get('outcome')=='committed' and proof.get('freshSession') is True
             and proof.get('fullNativePublicationVerified') is True and proof.get('composedRuntimeVerified') is True
             and proof.get('publicationAuthority') is False and pin(proof.get('reconciliationSha256'))
             and proof.get('qualificationSha256')==qualification['qualificationSha256']
             and proof.get('holdSha256')==hold['holdSha256'] and proof.get('tip')==hold['tip']
             and installed.get('installed') is True and installed.get('newListAdmissionClosed') is True,
             'A complete committed generation and original drain are required')
        self.proof=proof
        self.check()
        need(r.audit_drain()[0]==STOP,'Original drained unit set changed before candidate restart')
        self.started=True
        r.phase='resuming-committed'
        r.start_cursor=r.observer.cursor()
        r.receipt('publication-resume-begin',originalSha256=r.original_sha,
                  reconciliationSha256=proof['reconciliationSha256'],runtimeReceiptSha256=installed['runtimeReceiptSha256'],
                  holdSha256=hold['holdSha256'],cursor=r.start_cursor)
        for unit in START:
            self.check()
            rows=r.held_scope()
            if rows[unit]['ActiveState']=='active':
                induced=(unit==API and bool(r.start_issued & {GATEWAY,WORKER}) or unit==GATEWAY and SOCKET in r.start_issued)
                need(induced and lifetime(rows[unit])!=lifetime(r.original[unit]),'Unexplained early candidate activation')
                continue
            need(rows[unit]['ActiveState']=='inactive','Candidate unit has an ambiguous activation state')
            r.start_issued.add(unit)
            r.observer.command('start',unit)
        self.check()
        rows=r.held_scope()
        need(all(rows[u]['ActiveState']=='active' and lifetime(rows[u])!=lifetime(r.original[u]) for u in START),
             'Candidate did not start as fresh source-bound invocations')
        journal=r.observer.transitions(r.start_cursor,'start',STOP,watch=JOURNALED)
        r.match_job_instances(journal,rows)
        observations=[]
        while True:
            self.check()
            ready=self.read_ready(qualification,installed)
            need(type(ready) is dict and ready.get('publicationAuthority') is False
                 and ready.get('sourceManifestSha256')==installed['sourceManifestSha256']
                 and ready.get('newListAdmissionClosed') is True,'Candidate readiness source or admission differs')
            observations.append(ready)
            if ready.get('canonicalReadersAgree') is True and ready.get('candidateRuntimeReady') is True:break
            need(len(observations)<150 and r.clock()+4<r.observer.deadline,'Candidate catch-up exceeds restoration window')
            r.sleep(4)
        # Search remains held throughout native verification and reader catch-up.
        # The exact original controller owns the single restore effect and receipt.
        self.check()
        r.stock.search('restore')
        search_sha=r.stock.check_restored(hold['holdSha256'])
        need(pin(search_sha),'Original Search restoration receipt missing')
        self.check(held=False)
        final=self.read_ready(qualification,installed)
        need(final.get('canonicalReadersAgree') is True and final.get('candidateRuntimeReady') is True
             and final.get('newListAdmissionClosed') is True
             and final.get('sourceManifestSha256')==installed['sourceManifestSha256'],
             'Candidate readiness changed after exact Search release')
        rows=r.observed()
        need(all(rows[u]['ActiveState']==r.original[u]['ActiveState'] for u in rows)
             and all(lifetime(rows[u])!=lifetime(r.original[u]) for u in (*STOP,TIMER)),
             'Candidate or Search activation inventory differs')
        journal=r.observer.transitions(r.start_cursor,'start',(*STOP,TIMER),watch=JOURNALED)
        r.match_job_instances(journal,rows)
        digest=r.receipt('publication-resumed',reconciliationSha256=proof['reconciliationSha256'],
                         runtimeReceiptSha256=installed['runtimeReceiptSha256'],stockRestoredSha256=search_sha,
                         states=rows,journal=journal,health=observations+[final],newListAdmissionClosed=True)
        r.phase='publication-resumed'
        return {'resumeSha256':digest,'candidateRuntimeReady':True,'canonicalReadersAgree':True,
                'newListAdmissionClosed':True,'sourceManifestSha256':installed['sourceManifestSha256'],
                'publicationAuthority':False}

    def contain(self, proof, hold, installed):
        """Never reinstall old source or touch native pointers after commit.

        If Search's original one-shot restore may have happened, its state needs
        explicit reconciliation; this method does not forge a second hold.
        """
        r=self.runtime
        need(proof==self.proof and hold==r.hold,'Unrelated postcommit containment request')
        r.fence()
        cursor=r.observer.cursor()
        rows=r.observed()
        for unit in STOP:
            if rows[unit]['ActiveState']!='inactive':
                r.stop_issued.add(unit)
                r.observer.command('stop',unit)
                rows=r.observed()
        need(all(rows[u]['ActiveState']=='inactive' for u in STOP),'Postcommit app containment is incomplete')
        # Record actual Search state even when restoration had already completed.
        # A failure to prove the original hold remains is material, not success.
        held=r.stock.check_held()==hold['holdSha256'] if 'restore' not in r.stock._attempted else False
        r.phase='publication-reconciliation-required'
        return r.receipt('publication-contained',reconciliationSha256=proof['reconciliationSha256'],
                         runtimeReceiptSha256=installed['runtimeReceiptSha256'],states=rows,
                         originalSearchHoldRetained=held,cursor=cursor,newListAdmissionClosed=True)
