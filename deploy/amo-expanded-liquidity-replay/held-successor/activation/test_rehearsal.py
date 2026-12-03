"""Pure adversarial completion-chain fixtures; they create no rehearsal authority."""
import ast
import copy
from pathlib import Path
import runpy
import unittest
M=runpy.run_path(str(Path(__file__).with_name('rehearsal.py')))
sha,canonical=M['sha'],M['canonical']


def fixture():
    source={'sourceCommit':'a'*40,'sourceTree':'b'*40,'sourceManifestSha256':'c'*64,
            'baselineCommit':'d'*40,'baselineSourceSha256':'e'*64,'candidateSourceSha256':'f'*64,'dependencySha256':'1'*64}
    owner={'invocationId':'2'*32,'bootId':'3'*32,'attempt':'amo-250k-fixture','entrySha256':'4'*64,
           'runtimeSha256':'5'*64,'authorizationSha256':'6'*64,'phasePlanSha256':'7'*64}
    pins={k:sha(k.encode()) for k in M['FILES']};release='a'*12+'-20261201T080000Z'
    def row(height):return {'height':height,'hash':sha(str(height).encode()),'currentMainRowSha256':'8'*64,'oldNativeSha256':'9'*64}
    rows=[row(h) for h in range(977230,978027)];tip={'height':rows[-1]['height'],'hash':rows[-1]['hash']};hold='0'*64
    q={'format':'work-amo-held-rollback-evidence-v1','qualified':False,'rollbackOnly':True,'publishAdmission':False,
       'publicationAuthority':False,'sourceBinding':source,'attempt':owner['attempt'],'holdSha256':hold,'tip':tip,
       'databaseIdentity':{'databaseName':'proof_indexer','systemIdentifier':'7652445986754609384','port':5432},
       'anchor':row(977229),'blocks':rows}
    prefix={'completed':True,'publicationAuthority':False,'sourceBinding':source,'selected':tip,
            'censusSha256':'a'*64,'physicalGenerationSha256':'b'*64,
            'rows':[{'height':r['height'],'hash':r['hash'],'rowSha256':sha(canonical(r))} for r in rows]}
    s={'format':'pow-amo-rehearsal-completion-selection-v1','releaseId':release,'sourceBinding':source,'owner':owner,
       'prefix':{k:prefix[k] for k in ('selected','censusSha256','physicalGenerationSha256')},'files':pins,'publicationAuthority':False}
    pointer=sha('\n'.join('|'.join((str(r['height']),r['hash'],r['currentMainRowSha256'],r['oldNativeSha256']))
                for r in [q['anchor'],*rows]).encode())
    d={'intent':{'format':'pow-amo-held-rehearsal-intent-v1','rehearsalOnly':True,'supervisorInvocationId':owner['invocationId'],
                 'supervisorSha256':owner['entrySha256'],'attempt':owner['attempt'],'authoritySha256':owner['authorizationSha256'],
                 'incumbent':{'tip':tip,'pointerDigestSha256':pointer},'publicationAuthority':False},
       'terminal':{'format':'pow-amo-held-supervisor-terminal-v1','authorizationSha256':owner['authorizationSha256'],
                   'supervisorInvocationId':owner['invocationId'],'publicationAuthority':False,
                   'result':{'rollbackAcknowledged':True,'runtimeRestored':True,'restorationSha256':pins['restored'],'publicationAuthority':False}}}
    fields={'permitSha256':pins['permit'],'qualificationSha256':pins['qualification'],'custodySha256':'d'*64,
            'holdSha256':hold,'supervisorInvocationId':owner['invocationId'],'tip':tip,'publicationAuthority':False}
    d['writerAck']={**fields,'format':'pow-amo-held-writer-ack-v1','rollbackAcknowledged':True,'committed':False,
                    'independentRollbackProofRequired':True,'requestSha256':pins['writerRequest'],'frames':797,'childStdoutSha256':'e'*64}
    d['writerRequest']=fields.copy()
    d['permit']={**fields,**{k:source[k] for k in ('sourceCommit','sourceTree','sourceManifestSha256')},'mode':'rehearse-only',
                  'authorizationSha256':owner['authorizationSha256'],'supervisorSha256':owner['entrySha256']}
    d['postwriterRequest']={'format':'pow-amo-held-postwriter-request-v1','mode':'rehearse-only','publicationAuthority':False,
        'attempt':owner['attempt'],'tip':tip,'supervisorInvocationId':owner['invocationId'],'bootId':owner['bootId'],
        'qualificationSha256':pins['qualification'],'holdSha256':hold}
    d['noCommit']={'format':'pow-amo-held-no-native-commit-v1','requestSha256':pins['postwriterRequest'],
        'supervisorInvocationId':owner['invocationId'],'qualificationSha256':pins['qualification'],'holdSha256':hold,
        'completeHeldTip':tip,'checkedUnchangedPointers':798,'baselineCatalogSha256':M['CATALOG'],
        'nativeSupersessionsAbsent':True,'exclusivePublisherAbsent':True,'noNativeCommitObserved':True,'publicationAuthority':False}
    for kind in ('original','drained','restoreBegin','restored'):
        d[kind]={'format':'pow-amo-held-runtime-'+{'restoreBegin':'restore-begin'}.get(kind,kind)+'-v1',
            'releaseId':release,'supervisorInvocationId':owner['invocationId'],'attempt':owner['attempt'],
            'intentSha256':pins['intent'],'authoritySha256':owner['authorizationSha256'],'publicationAuthority':False}
        if kind!='original':d[kind].update(originalSha256=pins['original'],holdSha256=hold)
        if kind in ('restoreBegin','restored'):d[kind]['proofSha256']=pins['noCommit']
    prior={};after={}
    for i,unit in enumerate((*M['START'],M['SEARCH'],M['TIMER'],*M['KEEP'])):
        prior[unit]={'BootID':owner['bootId'],'ActiveState':'inactive' if unit==M['SEARCH'] else 'active',
                     'InvocationID':str(i+1)*32,'MainPID':str(i+20)}
        after[unit]={**prior[unit],'InvocationID':prior[unit]['InvocationID'] if unit in M['KEEP'] else str(i+2)*32}
    d['original']['states']=prior
    d['restored'].update(states=after,incumbentRestored=True,productionReady=True,stockRestoredSha256='f'*64,
                        health=[{'productionReady':True,'indexedThroughBlock':tip['height']}])
    for i,phase in enumerate(M['ORDER']):d[phase]={'phase':phase,'phaseDeadlineMonoMs':200+i*10,'phaseMaxMs':100,'publicationAuthority':False}
    return s,d,q,source,prefix


class Completed(unittest.TestCase):
    def test_complete_original_chain_returns_actual_phase_durations(self):
        result=M['verify_chain'](*fixture())
        self.assertTrue(result['rollbackAcknowledged']);self.assertTrue(result['runtimeRestored'])
        self.assertEqual(set(result['phaseObservations']),{'drain','qualify','stage','size'})
        self.assertEqual({v['observedMs'] for v in result['phaseObservations'].values()},{10})
        self.assertFalse(result['publicationAuthority'])
    def test_completed_tail_cannot_relabel_another_owner_or_qualification(self):
        s,d,q,source,_=fixture();o=s['owner'];d['postwriterRequest'].update(supervisorPid='123',supervisorStartTicks='456')
        scope={'attempt':o['attempt'],'supervisorInvocationId':o['invocationId'],'bootId':o['bootId'],
            'supervisorPid':'123','supervisorStartTicks':'456','supervisorSha256':o['entrySha256'],
            'releaseId':s['releaseId'],'sourceManifestSha256':source['sourceManifestSha256'],'tip':q['tip'],
            'holdSha256':q['holdSha256'],'authorizationSha256':o['authorizationSha256'],
            'qualificationSha256':s['files']['qualification'],'qualifierInvocationId':'f'*32,'publicationAuthority':False}
        cold={'format':'pow-amo-held-cold-completion-v1','sourceBinding':source,'scope':scope,
            **{k:'a'*64 for k in ('requestSha256','inventorySha256','capsuleSha256','receiptSha256','tailCensusSha256')},
            'capsulePath':'/verified-cold-capsule','invocationId':'e'*32,'unit':'verified-cold-unit',
            'measuredWhileHeld':True,'publicationAuthority':False}
        self.assertEqual(M['completed_cold_scope'](cold,s,d,q),scope)
        for change in ({'supervisorPid':'999'},{'supervisorInvocationId':'d'*32},
                       {'qualificationSha256':'e'*64},{'qualifierInvocationId':o['invocationId']},
                       {'publicationAuthority':True}):
            bad=copy.deepcopy(cold);bad['scope'].update(change)
            with self.subTest(change=change):
                with self.assertRaises(ValueError):M['completed_cold_scope'](bad,s,d,q)
        bad=copy.deepcopy(cold);bad['format']='pow-amo-production-cold-completion-v1'
        with self.assertRaises(ValueError):M['completed_cold_scope'](bad,s,d,q)

    def test_owner_flags_cannot_replace_writer_reconciliation_and_restoration(self):
        for key,field,value in (('writerAck','rollbackAcknowledged',False),('writerAck','committed',True),
            ('noCommit','noNativeCommitObserved',False),('noCommit','exclusivePublisherAbsent',False),
            ('restored','productionReady',False),('postwriterRequest','bootId','f'*32),('permit','mode','publish')):
            args=fixture();args[1][key][field]=value
            with self.subTest(key=key,field=field):
                with self.assertRaises(ValueError):M['verify_chain'](*args)
    def test_changed_prefix_and_original_pointer_are_refused(self):
        args=fixture();args[4]['rows'][1]['rowSha256']='0'*64
        with self.assertRaises(ValueError):M['verify_chain'](*args)
        args=fixture();args[1]['intent']['incumbent']['pointerDigestSha256']='0'*64
        with self.assertRaises(ValueError):M['verify_chain'](*args)
    def test_service_replacement_and_phase_overrun_are_refused(self):
        args=fixture();args[1]['restored']['states']['bitcoind.service']['MainPID']='9999'
        with self.assertRaises(ValueError):M['verify_chain'](*args)
        args=fixture();args[1]['qualify']['phaseDeadlineMonoMs']=999999
        with self.assertRaises(ValueError):M['verify_chain'](*args)

class ControlBounds(unittest.TestCase):
    def test_only_original_pointer_proof_gets_derived_control_allowance(self):
        tree=ast.parse(Path(__file__).with_name('rehearsal.py').read_text())
        method=next(n for n in ast.walk(tree) if isinstance(n,ast.FunctionDef) and n.name=='read_rehearsal')
        limits=[n.args[2] for n in ast.walk(method) if isinstance(n,ast.Call) and isinstance(n.func,ast.Name) and
                n.func.id=='protected' and len(n.args)==3 and isinstance(n.args[2],ast.IfExp)]
        self.assertEqual(len(limits),2)
        for expression in limits:
            code=compile(ast.Expression(expression),'<actual-rehearsal-proof-open-and-close>','eval')
            for key in [*M['FILES'],*M['TAIL_FILE']]:
                self.assertEqual(eval(code,{},dict(key=key)),128*1024**2 if key=='qualification' else 448 * 1024 if key=='noCommit' else 256*1024)

if __name__=='__main__':unittest.main()
