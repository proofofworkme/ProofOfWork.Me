"""In-memory held hot profile, native SQL rollback, source and authority regressions."""
import ast
import builtins
import copy
import runpy
import sys
import types
from pathlib import Path
import unittest
from unittest.mock import patch

HERE=Path(__file__).resolve().parent
E=Path(sys.argv.pop(1)).resolve() if len(sys.argv)>1 else None
if E is None:raise ValueError('Pass authenticated historical evidence directory')
sys.argv.append(str(E))
base=runpy.run_path(str(HERE/'test_render.py'))
r=runpy.run_path(str(HERE/'held_render.py'))
FILES=r['render'](E,**base['ARGS'])
VIRTUAL=Path('/fixture-held-hot')
MODULES={'original_sources':base['MODULES']['original_sources']}

class MemoryPath(type(Path())):
    def read_bytes(self):
        if self.parent==VIRTUAL and self.name in FILES:return FILES[self.name]
        return super().read_bytes()

def imported(name,globals=None,locals=None,fromlist=(),level=0):
    if level==0 and name in MODULES:return MODULES[name]
    return builtins.__import__(name,globals,locals,fromlist,level)

def load(name,raw=None,path=None):
    m=types.ModuleType(name);m.__file__=str(path or VIRTUAL/(name+'.py'))
    m.__dict__['__builtins__']={**vars(builtins),'__import__':imported}
    exec(compile(raw if raw is not None else FILES[name+'.py'],m.__file__,'exec'),vars(m))
    m.Path=MemoryPath;MODULES[name]=m
    return m

for name in ('current_binding','held_child','held_context','lab_filesystem','wal_suffix','hot_suffix','wal_suffix_wire','hot_seed',
             'disk_plan','disk_peer','disk_worker','disk_custody','disk_launcher','disk_source','disk_entry','held_launch'):
    load(name)

HELD_PINS={'heldCalibrationCapsuleSha256':'1'*64,'holdSha256':'2'*64,'qualificationSha256':'3'*64}
context=MODULES['held_context']

def fixture(name):
    path=E/'amo-held-wal-suffix-partner'/(name+'.py')
    raw=path.read_bytes().replace(b'-suffix-eb1c7b45-',b'-suffix-aaaaaaaa-').replace(b'amo-private-',b'amo-held-')
    return load('held_'+name,raw,path)
pair=fixture('test_hot_suffix');seed=fixture('test_hot_seed')
pair.Terminal.held=HELD_PINS

class Pair(pair.SuffixHot):
    def setUp(self):
        super().setUp()
        p=patch.object(context,'receipt_binding',return_value=dict(HELD_PINS));p.start();self.addCleanup(p.stop)
    def test_private_flag_or_different_capsule_cannot_be_held(self):
        authority=pair.Terminal(self.lab,self.measure(),self.seed)
        self.assertTrue(authority.doc['measuredWhileHeld'])
        self.assertEqual(authority.doc['format'],'pow-amo-held-suffix-hot-pair-v1')
        authority.doc['measuredWhileHeld']=False
        with self.assertRaises(ValueError):self.check(authority)
        authority.doc['measuredWhileHeld']=True
        authority.held={**HELD_PINS,'holdSha256':'9'*64}
        with self.assertRaises(ValueError):self.check(authority)

class Seed(seed.Seed):
    pass

class Profile(unittest.TestCase):
    def test_closed_held_context_and_no_lock_reacquisition(self):
        with self.assertRaisesRegex(ValueError,'Actual held'):context.guard()
        with self.assertRaisesRegex(ValueError,'No active'):context.receipt_binding()
        launch=MODULES['disk_launcher']
        with patch.object(context,'guard',return_value=True) as guard,patch.object(launch.fcntl,'flock',side_effect=AssertionError('must retain parent locks')):
            with launch.coordinated() as held:self.assertTrue(held())
        self.assertEqual(guard.call_count,3)
    def test_completed_hot_interval_reopens_without_active_child(self):
        import json
        row=lambda n:json.dumps({'__MONOTONIC_TIMESTAMP':str(n)}).encode()
        document={'issuedAtMonotonicNs':'1000000','endMonotonicNs':'9000000'}
        with patch.object(context,'capsule',return_value=('/protected','1'*64,document)),patch.object(context,'guard',side_effect=AssertionError('expired child must not attach')):
            self.assertTrue(context.verify_completed({},'2'*64,[row(1000),row(8000)],row(9000)))
            for apps,manager in (([row(999)],row(9000)),([row(1000)],row(9001))):
                with self.assertRaisesRegex(ValueError,'original child interval'):context.verify_completed({},'2'*64,apps,manager)

    def test_distinct_plan_and_exact_entry_contract(self):
        p=base['plan']();module=MODULES['disk_plan']
        p.update(format='pow-amo-current-held-hot-plan-v1',runtimeSha256=module.RUNTIME,
                 held={'supervisorInvocationId':'4'*32,'qualifierInvocationId':'5'*32,'qualificationSha256':'6'*64,
                       'holdSha256':'7'*64,'authorizationSha256':'8'*64},heldCold=None)
        self.assertEqual(module.validate(p,p['launcherSha256']),p)
        for change in ({'format':'pow-amo-current-hot-plan-v1'},{'heldCold':{}},{'held':{}},{'publicationAuthority':True}):
            with self.assertRaises(ValueError):module.validate({**p,**change},p['launcherSha256'])
        entry=MODULES['disk_entry']
        for argv in (['plan','1'*64,'2'*64],['launch','1'*64,'2'*64],['worker','1'*64,'2'*64]):
            with self.assertRaises(ValueError):entry.invocation(argv)
        self.assertEqual(entry.invocation(['verify','1'*64,'2'*64]),('verify','2'*64))
        self.assertEqual(entry.invocation(['worker','1'*64,'2'*64,str(entry.NATIVE)+'/held-rehearsal-'+('3'*32)+'/held-calibration-hot-x.json','4'*64]),('worker','2'*64))
        with self.assertRaises(ValueError):MODULES['disk_worker'].check_prepared(p,{'format':'work-amo-private-native-preparation-v1'})
    def test_original_sql_and_physical_reserves_preserved(self):
        def functions(raw):
            return {n.name:ast.dump(n,include_attributes=False) for n in ast.parse(raw).body if isinstance(n,(ast.FunctionDef,ast.ClassDef))}
        original=functions(base['FILES']['disk_launcher.py']);held=functions(FILES['disk_launcher.py'])
        for name in ('Cluster','DirectWorker','end_child','watch_child','wal_allocated','physical_mount','check_layout','memory_group','service_start','sustained_memory'):
            self.assertEqual(held[name],original[name],name)
        plan=MODULES['disk_plan']
        self.assertEqual((plan.HOT_WORK_SECONDS,plan.HOT_STOP_SECONDS,plan.HOT_RUN_SECONDS,plan.HOT_SYSTEMD_STOP_SECONDS),(1680,60,1740,60))
        self.assertEqual(MODULES['hot_suffix'].UPDATE,base['MODULES']['hot_suffix'].UPDATE)
        self.assertEqual(MODULES['hot_suffix'].INSERT,base['MODULES']['hot_suffix'].INSERT)
        self.assertEqual(MODULES['hot_seed'].COPY,base['MODULES']['hot_seed'].COPY)
        self.assertIn(b"deadline=min(start+disk_plan.HOT_WORK_SECONDS,native_end-STOP_RESERVE)",FILES['disk_launcher.py'])
        self.assertIn(b"authority.held.items()",FILES['hot_suffix.py'])

if __name__=='__main__':unittest.main()
