"""Fault injection through the actual rendered drain, recovery gate and restore plan.

Only OS observations and commands are simulated. No service is stopped and no
operational receipt is created. The production algorithms run unchanged.
"""
import copy
from pathlib import Path
import runpy
import sys
import types
import unittest

HERE=Path(__file__).resolve().parent
R=runpy.run_path(str(HERE/'effects_render.py'))
E=Path(sys.argv.pop(1)).resolve(strict=True) if len(sys.argv)>1 and not sys.argv[1].startswith('-') else None
H='a'*64
SOURCE={'sourceCommit':'b'*40,'sourceTree':'c'*40,'baselineCommit':'2084747c3f8c2a9928b0698254641b312edf1d1d',
        'sourceManifestSha256':'d'*64,'baselineSourceSha256':'e'*64,'candidateSourceSha256':'f'*64,'dependencySha256':H}
N='/var/lib/proofofwork/amo-standby/native-replay-bbbbbbbb-20261201'
PROFILE={'sourceBinding':SOURCE,'releaseId':'b'*12+'-20261201T080000Z','nativeRoot':N,
         'ownerUnit':'proofofwork-amo-production-owner-bbbbbbbb.service','ownerEntry':N+'/private-production-v1/owner_entry.py','bootId':'a'*32}


def module(raw,name):
    m=types.ModuleType(name);m.__file__='/source-review/'+name+'.py'
    exec(compile(raw,m.__file__,'exec'),vars(m));return m


def fixture(fail_at,*,after_effect=True):
    if E is None:raise ValueError('Pass the retained original source fixture directory')
    files=R['render_effects'](E,profile=PROFILE,baseline_sha256=H)
    effects=module(files['production_effects.py'],'fault_effects')
    recovery=module(files['production_recovery.py'],'fault_recovery')
    plan=module(files['production_restore_plan.py'],'fault_restore_plan')
    states={u:{'BootID':'1'*32,'InvocationID':format(i+1,'032x'),'MainPID':str(100+i),
               'ActiveState':'inactive' if u==effects.SEARCH else 'active'} for i,u in enumerate(effects.ALL)}
    original=copy.deepcopy(states);commands=[];events=[];receipts=[];reads=[];absence=[];marks={};clock=[100.0]
    incumbent={'tip':{'height':978300,'hash':H},'rows':978300-977228,'databaseSystemIdentifier':'7652445986754609384',
               'pointerDigestSha256':'b'*64,'catalogDigestSha256':recovery.CATALOG,'allUnambiguous':True,
               'supersessionsAbsent':True,'nativePublishers':0,'publicationAuthority':False}
    def transition(action,u):
        states[u]['ActiveState']='active' if action=='start' else 'inactive'
        if action=='start':
            states[u]['InvocationID']=format(int(states[u]['InvocationID'],16)+1000,'032x')
            states[u]['MainPID']=str(int(states[u]['MainPID'])+1000)
        events.append({'UNIT':u,'INVOCATION_ID':states[u]['InvocationID'],'action':action})
    class Observer:
        def states(self):return copy.deepcopy(states)
        def cursor(self):return len(events)
        def health(self):return {'productionReady':True,'indexedThroughBlock':incumbent['tip']['height']}
        def transitions(self,cursor,action,expected,watch):
            found=[e for e in events[cursor:] if e['action']==action and e['UNIT'] in watch]
            if set(e['UNIT'] for e in found)!=set(expected):raise ValueError('Simulated journal scope changed')
            return {'rows':copy.deepcopy(found)}
        def command(self,action,u):
            commands.append((action,u))
            if action=='stop' and u==fail_at and not after_effect:raise RuntimeError('Injected command interruption')
            transition(action,u)
            if action=='stop' and u==fail_at:raise RuntimeError('Injected lost stop reply')
    class Stock:
        deadline=0
        def guard(self):return True
        def baseline(self):return True
        def search_clear(self):return True
        def check_held(self):return H
        def check_restored(self,hold):
            if hold!=H or states[effects.TIMER]['ActiveState']!='active':raise ValueError('Search not restored')
            return 'c'*64
        def search(self,action):
            commands.append(('search',action));transition('stop' if action=='hold' else 'start',effects.TIMER)
    def read():reads.append(copy.deepcopy(incumbent));return copy.deepcopy(incumbent)
    def writer_absence():absence.append(True);return {'writerProcessesAbsent':True,'observedFixture':True}
    gate=recovery.RecoveryGate('1'*32,'amo-250k-fault',H,read_incumbent=read,
        run_postwriter=lambda:(_ for _ in ()).throw(AssertionError('No writer was launched')),
        check_held=lambda:H,verify_writer_absence=writer_absence)
    # These are the observation seams; verification and sealed recheck are real.
    gate._owner=lambda:('1'*32,'123','456',789)
    gate._marks=lambda:copy.deepcopy(marks)
    def record(name,doc):receipts.append((name,copy.deepcopy(doc)));return effects.sha(effects.canonical(doc))
    runtime=effects.RuntimeEffects(Stock(),Observer(),gate,invocation='1'*32,attempt='amo-250k-fault',plan=plan.plan,
        read_incumbent=read,record=record,check_backup=lambda _:1_000_000,
        drain_budget={'phase':'drain','publicationAuthority':False,'futureReserveMs':5_400_000,'phaseDeadlineMonoMs':200_000},
        restoration_by_ms=7_000_000,monotonic=lambda:clock[0],wall=lambda:1000.0,sleep=lambda _:None)
    window={'format':'pow-amo-production-owner-window-v1','mode':'publish','rehearsalOnly':False,
            'publicationAuthority':True,'authoritySha256':H}
    intent={'publicationAuthority':False,'intentSha256':'d'*64}
    return types.SimpleNamespace(**locals())


class ActualEffects(unittest.TestCase):
    def test_each_interrupted_stop_restores_only_attributable_units_and_search_last(self):
        for u in ('proofofwork-api-wg.socket','proofofwork-api-wg.service','proofofwork-indexer-worker.service','proofofwork-api.service'):
            for after in (False,True):
                with self.subTest(unit=u,after_effect=after):
                    f=fixture(u,after_effect=after);e=f.effects;r=f.runtime
                    with self.assertRaises(RuntimeError):r.make_hold(f.window,f.intent,f.incumbent)
                    stopped=tuple(n for n in e.STOP if f.states[n]['ActiveState']=='inactive')
                    proof=r.independent_restore_proof(f.intent,None,None,False)
                    self.assertTrue(proof['writerPermitAbsent']);self.assertTrue(proof['independentNoCommitObserved'])
                    self.assertEqual(len(f.reads),1);self.assertGreaterEqual(len(f.absence),2)
                    result=r.restore_exact_incumbent(proof,f.intent,None)
                    self.assertTrue(result['incumbentRestored']);self.assertTrue(result['productionReady'])
                    self.assertEqual(f.commands[-1],('search','restore'))
                    self.assertEqual([n for action,n in f.commands if action=='start'],[n for n in e.START if n in stopped])
                    self.assertEqual([name for name,_ in f.receipts],['original','restore-begin','restored'])
                    self.assertEqual(r.phase,'complete')
                    for n in (*e.KEEP,*(n for n in e.START if n not in stopped)):
                        self.assertEqual(f.states[n],f.original[n])
                    with self.assertRaises(ValueError):r.restore_exact_incumbent(proof,f.intent,None)
    def test_changed_untouched_runtime_or_original_database_refuses_before_any_start(self):
        for change in ('untouched','database','writer-mark'):
            f=fixture('proofofwork-api-wg.service')
            with self.assertRaises(RuntimeError):f.runtime.make_hold(f.window,f.intent,f.incumbent)
            if change=='untouched':f.states[f.effects.API]['InvocationID']='f'*32
            elif change=='database':f.incumbent['pointerDigestSha256']='f'*64
            else:f.marks['production-writer-request.json']=('f'*64,())
            with self.subTest(change=change):
                with self.assertRaises(ValueError):f.runtime.independent_restore_proof(f.intent,None,None,False)
                self.assertFalse(any(action=='start' for action,_ in f.commands))
    def test_writer_material_appearing_after_independent_proof_refuses_restoration(self):
        f=fixture('proofofwork-api-wg.service')
        with self.assertRaises(RuntimeError):f.runtime.make_hold(f.window,f.intent,f.incumbent)
        proof=f.runtime.independent_restore_proof(f.intent,None,None,False)
        f.marks['production-writer-permit.json']=('f'*64,())
        with self.assertRaises(ValueError):f.runtime.restore_exact_incumbent(proof,f.intent,None)
        self.assertFalse(any(action=='start' for action,_ in f.commands))

if __name__=='__main__':unittest.main()
