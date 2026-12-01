"""Execute the adapted original clock and restore path with inert callbacks only."""
import copy
import hashlib
from pathlib import Path
import runpy
import sys
import types
import unittest
HERE=Path(__file__).resolve().parent
adapt=runpy.run_path(str(HERE/'phases.py'))['adapt']
render=runpy.run_path(str(HERE/'native_render.py'))
E=Path(sys.argv.pop(1)).resolve(strict=True) if len(sys.argv)>1 and not sys.argv[1].startswith('-') else None
H='a'*64

def module(name, source):
    value=types.ModuleType('phase_fixture_'+name)
    sys.modules[value.__name__]=value
    exec(compile(source,'<pinned-phase-fixture-'+name+'>','exec'),vars(value))
    return value

def original(role):
    entry=module('entry',render['original'](E,'entry'))
    path,pin=entry.ROSTER[role]
    raw=(E/path.name).read_bytes()
    if hashlib.sha256(raw).hexdigest()!=pin: raise ValueError('Historical phase source changed')
    return module(role,adapt(role,raw.decode()))

ALLOC={'drain':120000,'qualify':1440000,'calibrate':2760000,'stage':300000,'size':750000,
       'transaction':4530000,'restore':900000}

class PhaseTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if E is None: raise ValueError('Pass protected historical source fixture directory')
        cls.clock=original('clock');cls.owner=original('owning');cls.cycle=original('cycle')

    def plan(self):
        return {'format':'pow-amo-held-phase-plan-v2','releaseId':self.owner.RELEASE,
                'sourceManifestSha256':self.owner.SOURCE,'allocationsMs':dict(ALLOC),
                'measurements':{k:{'evidenceSha256':H,'observedMs':ALLOC[k]-10000,'marginMs':10000,'upperBoundMs':ALLOC[k]}
                                for k in ('drain','qualify','stage','size')},'publicationAuthority':False}

    def test_real_plan_adapter_requires_all_measured_bounds_and_unchanged_reserves(self):
        self.assertEqual(self.owner.plan_data(self.plan()),ALLOC)
        for mutation in (lambda d:d.update(format='pow-amo-held-phase-plan-v1'),
                         lambda d:d['allocationsMs'].update(restore=899999),
                         lambda d:d['allocationsMs'].update(transaction=4529999),
                         lambda d:d['allocationsMs'].update(calibrate=2759999),
                         lambda d:d['allocationsMs'].update(stage=300001),
                         lambda d:d['measurements']['qualify'].update(marginMs=0),
                         lambda d:d['measurements']['qualify'].update(upperBoundMs=1440001),
                         lambda d:d['measurements'].pop('stage')):
            doc=self.plan();mutation(doc)
            with self.assertRaises(ValueError):self.owner.plan_data(doc)

    def test_first_drain_is_explicit_abort_deadline_and_never_production_measurement(self):
        doc=self.plan();doc['format']='pow-amo-first-rehearsal-phase-plan-v1'
        doc['allocationsMs']['drain']=240000;doc['allocationsMs']['qualify']-=120000
        doc['measurements']['qualify'].update(observedMs=doc['allocationsMs']['qualify']-10000,upperBoundMs=doc['allocationsMs']['qualify'])
        doc['measurements']['drain']={'kind':'deadline-controlled-first-drain-v1','evidenceSha256':H,
            'sourceManifestSha256':self.owner.SOURCE,'deadlineMs':240000,'completionMeasured':False,'publicationAuthority':False}
        with self.assertRaises(ValueError):self.owner.plan_data(doc)
        self.assertEqual(self.owner.plan_data(doc,allow_controlled_drain=True),doc['allocationsMs'])
        for change in ({'completionMeasured':True},{'publicationAuthority':True},{'deadlineMs':239999},
                       {'sourceManifestSha256':'b'*64},{'observedMs':1},{'upperBoundMs':240000}):
            bad=copy.deepcopy(doc);bad['measurements']['drain'].update(change)
            with self.subTest(change=change):
                with self.assertRaises(ValueError):self.owner.plan_data(bad,allow_controlled_drain=True)
        bad=copy.deepcopy(doc);bad['format']='pow-amo-held-phase-plan-v2'
        with self.assertRaises(ValueError):self.owner.plan_data(bad,allow_controlled_drain=True)

    def test_actual_ports_route_prepared_custody_and_preserve_original_runtime_object(self):
        ports=module('ports',adapt('ports',render['original'](E,'ports').decode()))
        seen=[];runtime=object()
        def loaded(role,*_):
            seen.append('load:'+role)
            if role=='runtime':return types.SimpleNamespace(STOP=('original-stop',),bind_original_node=lambda **kw:runtime)
            if role=='incumbent':return types.SimpleNamespace(read_incumbent=lambda *a,**kw:'original-incumbent')
            if role=='qualify':return types.SimpleNamespace(qualify=lambda *a,**kw:'original-qualification')
            if role=='writer':return types.SimpleNamespace(execute=lambda *a,**kw:'original-writer')
            if role=='postwriter':return types.SimpleNamespace(run_postwriter=lambda *a,**kw:'original-postwriter')
            return types.SimpleNamespace()
        ports.load=loaded
        def bound(value):seen.append(value);return value is runtime
        bundle=types.SimpleNamespace(bind_runtime=bound,stage=lambda *a:'prepared-stage',close=lambda *a:'prepared-close',
                                     verify_custody=lambda *a:'prepared-reopen')
        a=ports.bind_ports({'attempt':'fixture','supervisorSha256':H,'supervisorInvocationId':'a'*32},
            {'restorationByMs':100},lambda _:True,{},calibrate=lambda *a:None,capacity=lambda *a:None,
            capacity_watch=lambda *a:None,prepare_qualification=lambda *a:None,capacity_bundle=bundle)
        self.assertIs(a['bind_runtime']({},lambda:None,lambda:None),runtime)
        self.assertIs(seen[-1],runtime)
        self.assertEqual(a['stage']({},lambda:True),'prepared-stage')
        self.assertEqual(a['close']({},lambda:True,False),'prepared-close')
        self.assertEqual(a['verify_custody']({},{}),'prepared-reopen')
        self.assertEqual(a['qualify']({},lambda:True),'original-qualification')
        self.assertFalse(set(seen[:-1]) & {'load:stage','load:close','load:reopen','load:stage_journal'})

    def test_clock_cannot_skip_calibration_or_borrow_transaction_restore(self):
        c=self.clock.PhaseClock(self.clock.Clock(100000,1000),10800000,10900000,ALLOC)
        c.plan_next('drain',self.clock.Clock(100000,1000))
        c.plan_next('qualify',self.clock.Clock(220000,121000))
        with self.assertRaises(ValueError):c.plan_next('stage',self.clock.Clock(220001,121001))
        row=c.plan_next('calibrate',self.clock.Clock(1660000,1561000))
        self.assertEqual(row['futureReserveMs'],6480000)
        with self.assertRaises(ValueError):c.plan_next('stage',self.clock.Clock(4420001,4321001))
        self.assertTrue(c.restore_only(self.clock.Clock(10400000,10301000))['reserveBreached'])

    def test_wall_clock_discontinuity_prevents_forward_work(self):
        c=self.clock.PhaseClock(self.clock.Clock(100000,1000),10800000,10900000,ALLOC)
        c.plan_next('drain',self.clock.Clock(100000,1000))
        with self.assertRaises(ValueError):c.plan_next('qualify',self.clock.Clock(103001,2000))

    def exercise(self, bad=False, stage_ops=None):
        seen=[]
        private=lambda **kw:{'publicationAuthority':False,**kw}
        tip={'height':978300,'hash':H}
        hold=private(holdSha256=H,tip=tip)
        qual=private(rollbackOnly=True,terminalProved=True,holdSha256=H,tip=tip,qualificationSha256=H,qualifierInvocationId='c'*32)
        def calibrate(*_):
            seen.append('calibrate')
            return private(measuredWhileHeld=bad is not True,tip=tip,holdSha256=H,qualificationSha256=H,calibrationSha256=H)
        def stage(*_):
            seen.append('stage');return private(journalPins={'qualificationSha256':H,'qualifierInvocationId':'c'*32,'stageResultSha256':'d'*64})
        def writer(*_):
            seen.append('writer');return private(independentRollbackProofRequired=True,acknowledgementSha256=H)
        def restore(*_):
            seen.append('restore');return private(incumbentRestored=True,productionReady=True,restorationSha256=H)
        ops={'verify_window':lambda:private(rehearsalOnly=True,authoritySha256=H),
             'capture_incumbent':lambda _:private(pointerDigestSha256=H,catalogDigestSha256=H,tip=tip),
             'persist_intent':lambda *_:private(intentSha256=H),'budget':lambda p:seen.append('budget:'+p),
             'make_hold':lambda *_:hold,'qualify_held':lambda *_:qual,'calibrate_held':calibrate,'stage_frames':stage,
             'close_stage':lambda *_:private(qualificationSha256=H,custodySha256=H,custodyEvidenceSha256='b'*64),
             'read_current_capacity':lambda *_:private(fullExactScope=True,available=True,capacitySha256=H,qualificationSha256=H,custodySha256=H),
             'run_writer':writer,'independent_restore_proof':lambda *_:private(proofSha256=H,originalRuntimeSafeToRestore=True,independentNoCommitObserved=True),
             'restore_exact_incumbent':restore,'record_reconciliation_needed':lambda *_:seen.append('reconcile')}
        if stage_ops is not None:
            ops['stage_frames'],ops['close_stage']=stage_ops
        if isinstance(bad,str):
            with self.assertRaisesRegex(ValueError,bad):self.cycle.complete_inside_window(ops)
        elif bad:
            with self.assertRaisesRegex(ValueError,'Fresh held'):self.cycle.complete_inside_window(ops)
        else:self.assertTrue(self.cycle.complete_inside_window(ops)['runtimeRestored'])
        return seen

    def current_stage_ports(self, *, mutate=None, tamper_result=False):
        # Execute the actual Bundle.stage/close and adapted BoundCycle boundary.
        # Only payload/OS custody I/O is inert; returned control shapes are real.
        b=runpy.run_path(str(HERE.parent/'native-admission/test_bundle.py'))['b']
        bindings=original('bind');records={};events=[]
        obj=b.Bundle.__new__(b.Bundle)
        obj.profile=b.PROFILE if hasattr(b,'PROFILE') else b.BINDING['profile']
        obj.current_qsha=H;obj.qualifier_inv='c'*32;obj.folder=Path('/fixture-stage')
        obj.deadline=lambda:100;obj.runtime=object();obj.fence=lambda:True
        obj.read_q=lambda p,g:{'tip':p['tip'],'holdSha256':p['holdSha256']}
        obj.open_tail=lambda:None;obj.prefix=lambda:None
        def write(name,value):
            records[name]=copy.deepcopy(value)
            return hashlib.sha256(b.canonical(value)).hexdigest()
        obj.write=write
        result={'format':'pow-amo-rehearsal-stage-complete-v1','qualificationSha256':H,
                'custodySha256':H,'custodyEvidenceSha256':'b'*64,'publicationAuthority':False}
        class Stage:
            def __init__(self,**kw):
                self.kw=kw
                if kw['qualification_sha256']!=H or not kw['guard']():raise ValueError('Fixture stage scope')
            def prepare(self):events.append('prepare');return dict(result)
        class Fence:
            def __init__(self,**kw):self.check=kw['owner_guard']
            def close(self):events.append('fence-close')
        def close_stage(**kw):
            if kw['result']!=result or not kw['guard']():raise ValueError('Fixture independent custody')
            events.append('independent-close');return dict(result,independentCustodyVerified=True)
        b.rehearsal_prepared_stage.PreparedStage=Stage
        b.rehearsal_prepared_stage.close_stage=close_stage
        b.held_fence.HeldFence=Fence
        def read(path,pin):
            value=copy.deepcopy(records[path.name])
            if tamper_result:value['custodySha256']='e'*64
            if hashlib.sha256(b.canonical(value)).hexdigest()!=pin:raise ValueError('Stage result bytes changed')
            return value
        b.document=read
        bound=bindings.BoundCycle.__new__(bindings.BoundCycle)
        bound.m={'stage':obj.stage,'close':obj.close};bound.pre_writer=lambda phase:True
        bound.writer_material_present=lambda:False;bound.calibration={'actual-test-calibration':True}
        bound.held=lambda hold,window,phase:{'tip':hold['tip'],'holdSha256':hold['holdSha256']}
        def stage(hold,qual,window):
            bound.qualification=qual
            value=bound.stage_frames(hold,qual,window)
            self.assertEqual(records['held-prepared-stage.json'],result)
            if mutate:mutate(value)
            return value
        return (stage,bound.close_stage),events

    def test_actual_bundle_stage_and_pinned_close_reach_compiled_writer_then_restore(self):
        ports,events=self.current_stage_ports()
        sequence=self.exercise(stage_ops=ports)
        self.assertEqual(events,['prepare','independent-close','fence-close'])
        self.assertIn('writer',sequence);self.assertEqual(sequence[-1],'restore')

    def test_actual_stage_foreign_or_legacy_control_refuses_before_close_and_writer(self):
        mutations=(lambda v:v['journalPins'].update(qualificationSha256='f'*64),
                   lambda v:v['journalPins'].update(qualifierInvocationId='f'*32),
                   lambda v:v['journalPins'].update(stageResultSha256='bad'),
                   lambda v:v['journalPins'].update(requestSha256=H),
                   lambda v:v.update(publicationAuthority=True),
                   lambda v:(v.clear(),v.update(result={'qualificationSha256':H},requestSha256=H,publicationAuthority=False)))
        for mutation in mutations:
            with self.subTest(mutation=mutation):
                ports,events=self.current_stage_ports(mutate=mutation)
                sequence=self.exercise(bad='Actual owner metadata stage',stage_ops=ports)
                self.assertEqual(events,['prepare']);self.assertNotIn('writer',sequence)
                self.assertEqual(sequence[-1],'restore')

    def test_actual_persisted_stage_drift_refuses_before_writer_and_restores(self):
        ports,events=self.current_stage_ports(tamper_result=True)
        sequence=self.exercise(bad='Stage result bytes changed',stage_ops=ports)
        self.assertEqual(events,['prepare']);self.assertNotIn('writer',sequence)
        self.assertEqual(sequence[-1],'restore')

    def test_cycle_calibration_precedes_stage_and_writer(self):
        sequence=self.exercise()
        self.assertLess(sequence.index('calibrate'),sequence.index('stage'))
        self.assertLess(sequence.index('stage'),sequence.index('writer'))
        self.assertEqual(sequence[-1],'restore')

    def test_failed_held_calibration_restores_before_any_writer(self):
        sequence=self.exercise(True)
        self.assertNotIn('stage',sequence);self.assertNotIn('writer',sequence)
        self.assertEqual(sequence[-1],'restore')

if __name__=='__main__':unittest.main()
