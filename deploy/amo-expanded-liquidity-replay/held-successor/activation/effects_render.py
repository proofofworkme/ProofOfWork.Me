"""Separate production profile of the exact original drain/restoration kernels."""
import ast
import hashlib
from pathlib import Path
import runpy

HERE=Path(__file__).resolve().parent
BASE=runpy.run_path(str(HERE/'control_render.py'))['base']
RESTORE=runpy.run_path(str(HERE.parent/'restoration/render.py'))


def need(ok,why):
    if not ok:raise ValueError(why)


def sha(raw):return hashlib.sha256(raw.encode() if isinstance(raw,str) else raw).hexdigest()


def method(code,name,replacement):
    nodes=[n for n in ast.walk(ast.parse(code)) if isinstance(n,ast.FunctionDef) and n.name==name]
    need(len(nodes)==1,'Production method anchor changed: '+name)
    n=nodes[0];lines=code.splitlines(keepends=True)
    return ''.join(lines[:n.lineno-1])+replacement.rstrip()+'\n'+''.join(lines[n.end_lineno:])


def render_effects(evidence,*,profile,baseline_sha256):
    need(type(baseline_sha256) is str and len(baseline_sha256)==64,'Independently measured original baseline required')
    source,release=profile['sourceBinding'],profile['releaseId']
    RESTORE['binding'](source)
    def current(text):
        return text.replace(BASE['OLD_N'],profile['nativeRoot']).replace(BASE['OLD_RELEASE'],release).replace(
            'proofofwork-amo-held-rehearsal-eb1c7b45.service',profile['ownerUnit']).replace(
            "'held-rehearsal-'", "'production-owner-'")
    out={}
    plan=BASE['original'](evidence,'restore_plan').decode()
    plan=BASE['replace'](plan,"RETAINED=('bitcoind.service','postgresql@16-main.service')",
                        "RETAINED=('bitcoind.service','electrs.service','postgresql@16-main.service')")
    out['production_restore_plan.py']=plan.encode()
    observer=BASE['original'](evidence,'system_observer').decode()
    observer=BASE['replace'](observer,"RETAINED = ('bitcoind.service', 'postgresql@16-main.service')",
                            "RETAINED = ('bitcoind.service', 'electrs.service', 'postgresql@16-main.service')")
    out['production_observer.py']=observer.encode()
    stock=(Path(evidence)/'amo-held-runtime-effects-partner/stock_io_v2.py').read_bytes()
    need(sha(stock)=='7c07b7b2cee212247113414861f7a95d0e5e2ac2fa880f459adcb77b0d027d7d','Original stock IO source changed')
    stock=current(stock.decode()).replace('node-live-cutover-baseline-eb1c7b45.json','node-live-cutover-baseline-'+release[:8]+'.json')
    stock=BASE['replace'](stock,'9bf3f2b25d7428886eae3b35f71700477eea3e8d0c9f992b8b9ee25dd6ad9b81',baseline_sha256)
    out['production_stock.py']=stock.encode()
    gate=current(RESTORE['render_gate'](evidence,source,16))
    gate=BASE['assign'](gate,'MARKS',repr(('production-writer-permit.json','production-writer-request.json','production-writer-claim.json')))
    for name,value in (('REQUEST','production-original-request.json'),('RESULT','production-original-generation.json'),('QUAL','production-qualification.bin')):
        gate=BASE['assign'](gate,name,repr(value))
    gate=BASE['replace'](gate,'read_incumbent, run_postwriter, check_held):','read_incumbent, run_postwriter, check_held, verify_writer_absence):')
    gate=BASE['replace'](gate,'        self.used = False','        need(callable(verify_writer_absence), "Actual writer absence observer required")\n        self.verify_writer_absence=verify_writer_absence\n        self.absence=None\n        self.used = False')
    gate=BASE['replace'](gate,'        owner = self._owner()','        owner = self._owner()\n        absence=self.verify_writer_absence()\n        need(absence.get("writerProcessesAbsent") is True and (self.absence is None or absence==self.absence), "Writer absence changed")\n        self.absence=absence')
    gate=method(gate,'_observe_post',POST_OBSERVER)
    # The pre-writer route also performs a fresh complete scalar pointer/catalog
    # observation and actual writer absence census. It is not inferred from a
    # failed committed verifier or a missing writer reply.
    gate=BASE['replace'](gate,"proof = {'proofSha256': sha(serialized(evidence)), 'writerPermitAbsent': True, 'exactIncumbentObserved': True}",
                         "proof = {'proofSha256': sha(serialized(evidence)), 'writerPermitAbsent': True, 'exactIncumbentObserved': True, 'independentNoCommitObserved': True}")
    out['production_recovery.py']=gate.encode()
    drain=current(RESTORE['original'](evidence,'drain'))
    drain=BASE['replace'](drain,'height <= 978125','height <= '+str(RESTORE['LAST_HEIGHT']))
    drain=BASE['replace'](drain,"KEEP = ('bitcoind.service', 'postgresql@16-main.service')",
                          "KEEP = ('bitcoind.service', 'electrs.service', 'postgresql@16-main.service')")
    drain=BASE['replace'](drain,"NAMES = {'original', 'drained', 'restore-begin', 'restored'}",
                          "NAMES = {'original', 'drained', 'restore-begin', 'restored', 'publication-resume-begin', 'publication-resumed', 'publication-contained'}")
    drain=BASE['replace'](drain,"window.get('rehearsalOnly') is True", "window.get('format') == 'pow-amo-production-owner-window-v1' and window.get('mode') == 'publish' and window.get('rehearsalOnly') is False")
    drain=BASE['replace'](drain,"window.get('publicationAuthority') is False", "window.get('publicationAuthority') is True")
    drain=BASE['replace'](drain,"self.phase = 'held'\n        return frozen(self.hold)","self.stopped=STOP\n        self.phase = 'held'\n        return frozen(self.hold)")
    drain=drain.replace("'pow-amo-held-runtime-'","'pow-amo-production-runtime-'").replace("'held-runtime-'","'production-runtime-'")
    drain=BASE['replace'](drain,"post = proof.get('independentNoCommitObserved') is True",
                          "post = proof.get('independentNoCommitObserved') is True and proof.get('writerPermitAbsent') is not True")
    drain=BASE['assign'](drain,'PLAN_SHA',repr(sha(plan)))
    # No old dynamic module loader remains in the production bind function.
    drain=BASE['function'](drain,'bind_original_node',BIND)
    out['production_effects.py']=drain.encode()
    for raw in out.values():ast.parse(raw)
    return out


POST_OBSERVER='''    def _observe_post(self, hold_sha, qual_sha, original, owner):
        need(not os.path.lexists(self.scope / REQUEST) and not os.path.lexists(self.scope / RESULT),
             'Production original-generation observation already exists')
        terminal=self.run_postwriter()
        need(terminal.get('independentNoCommitObserved') is True and terminal.get('terminalProved') is True
             and terminal.get('publicationAuthority') is False and pin(terminal.get('proofSha256')),
             'No actual terminal production original-generation observer')
        raw_req,req_id=read_record(self.scope,REQUEST)
        raw_proof,proof_id=read_record(self.scope,RESULT)
        raw_permit,permit_id=read_record(self.scope,'production-writer-permit.json')
        packed_sha,q_id=digest_protected(self.scope,QUAL,128*1024**2,key)
        r,p,permit=map(json.loads,(raw_req,raw_proof,raw_permit))
        need(packed_sha==qual_sha and sha(raw_proof)==terminal['proofSha256']
             and r['format']=='pow-amo-production-original-request-v1' and r['ownerInvocationId']==self.inv
             and r['permitSha256']==sha(raw_permit) and r['sourceManifestSha256']==SOURCE['sourceManifestSha256']
             and r['publicationAuthority'] is False and p['requestSha256']==sha(raw_req)
             and permit['owner']['attempt']==self.attempt and permit['owner']['supervisorInvocationId']==self.inv
             and permit['qualificationSha256']==qual_sha and permit['holdSha256']==hold_sha
             and permit['sourceBinding']==SOURCE and permit['tip']==original['tip']
             and p['format']=='pow-amo-production-original-generation-v1' and p['outcome']=='not-committed'
             and p['sourceBinding']==SOURCE and p['qualificationSha256']==qual_sha and p['holdSha256']==hold_sha
             and p['tip']==original['tip'] and p['supervisorInvocationId']==self.inv
             and p['ownerAuthoritySha256']==permit['ownerAuthoritySha256']
             and p['pointerDigestSha256']==original['pointerDigestSha256']
             and p['checkedUnchangedPointers']==original['rows'] and p['baselineCatalogSha256']==CATALOG
             and all(p.get(k) is True for k in ('freshSession','originalPointersVerified','writerProcessesAbsent',
                 'nativeSupersessionsAbsent','independentNoCommitObserved','originalRuntimeSafeToRestore'))
             and p['publicationAuthority'] is False,'Production original-generation readback differs')
        self.files={REQUEST:req_id,RESULT:proof_id,QUAL:q_id,'production-writer-permit.json':permit_id}
        return {'proofSha256':terminal['proofSha256'],'independentNoCommitObserved':True}
'''

BIND='''def bind_production_node(*,modules,attempt,supervisor_sha,read_incumbent_bounded,
                         run_original_bounded,verify_writer_absence,check_backup,drain_budget,restoration_by_ms):
    stock,observer=modules['stock'].Stock(attempt),modules['observer'].SystemObserver()
    def incumbent():return read_incumbent_bounded(stock.deadline)
    def original():return run_original_bounded(stock.deadline)
    gate=modules['recovery'].RecoveryGate(stock.invocation,attempt,supervisor_sha,
        read_incumbent=incumbent,run_postwriter=original,check_held=stock.check_held,
        verify_writer_absence=verify_writer_absence)
    return RuntimeEffects(stock,observer,gate,invocation=stock.invocation,attempt=attempt,
        plan=modules['restore_plan'].plan,read_incumbent=incumbent,record=Evidence(stock.invocation).write,
        check_backup=check_backup,drain_budget=drain_budget,restoration_by_ms=restoration_by_ms)
'''
