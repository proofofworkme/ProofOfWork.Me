"""Memory-only current hot kernel/plan regression tests. No native authority is produced."""
import ast
import builtins
import copy
import hashlib
import importlib.util
import json
from pathlib import Path
import sys
import types
import unittest

HERE = Path(__file__).resolve().parent
EVIDENCE = Path(sys.argv[1]) if len(sys.argv) == 2 else HERE.parents[4] / 'amo-release-resume-evidence'
if len(sys.argv) == 2:
    sys.argv[:] = sys.argv[:1]
spec = importlib.util.spec_from_file_location('current_hot_render', HERE / 'render.py')
r = importlib.util.module_from_spec(spec)
spec.loader.exec_module(r)


def canonical(value):
    return json.dumps(value, sort_keys=True, separators=(',', ':'), ensure_ascii=True).encode()


SOURCE_ROWS = {'fixture-engine.mjs':{'active':'d'*64,'composed':'e'*64}}
MANIFEST = canonical({'format':'work-amo-expanded-liquidity-replay-sources-v1',
                      'sourceCommit':'a'*40, 'sourceTree':'b'*40,
                      'baselineCommit':'2084747c3f8c2a9928b0698254641b312edf1d1d',
                      'dependencySha256':'c'*64, 'activeRoot':'/opt/proofofwork-api',
                      'baselineRoot':'/opt/fixture-original', 'candidateRoot':'/opt/fixture-candidate',
                      'files':SOURCE_ROWS,'verifier':{'fixture.mjs':'9'*64}})
SOURCE = {k:json.loads(MANIFEST)[k] for k in ('sourceCommit','sourceTree','baselineCommit','dependencySha256')}
SOURCE['sourceManifestSha256']=r.sha(MANIFEST)
for field, slot in (('baselineSourceSha256','active'),('candidateSourceSha256','composed')):
    SOURCE[field]=r.sha(canonical([[name,row[slot]] for name,row in SOURCE_ROWS.items()]))
ADAPTER = {'disk_source.py':b'"""Fixture only: cannot open a native source."""\ndef prepare(*args):\n    raise ValueError("fixture has no native source")\n'}
ARGS = dict(source=SOURCE, release_id='a'*12+'-20261201T120000Z', manifest_bytes=MANIFEST,
            boot_id='b'*32, source_files=ADAPTER, source_inventory_sha256=r.sha(r.inventory(ADAPTER)))
FILES = r.render(EVIDENCE, **ARGS)
VIRTUAL = Path('/fixture-only-current-hot')
MODULES = {}


class MemoryPath(type(Path())):
    def read_bytes(self):
        if self.parent == VIRTUAL and self.name in FILES:
            return FILES[self.name]
        return super().read_bytes()


def imported(name, globals=None, locals=None, fromlist=(), level=0):
    if level == 0 and name in MODULES:
        return MODULES[name]
    return builtins.__import__(name, globals, locals, fromlist, level)


def load(name, raw=None, path=None):
    module = types.ModuleType(name)
    module.__file__ = str(path or VIRTUAL / (name + '.py'))
    module.__dict__['__builtins__'] = {**vars(builtins), '__import__':imported}
    exec(compile(raw if raw is not None else FILES[name+'.py'], module.__file__, 'exec'), vars(module))
    module.Path = MemoryPath
    MODULES[name] = module
    return module


# Test-only dependency reader. Production rendering retains its exact protected
# historical origin and reopens the independent resolver with its original __file__.
origin = types.ModuleType('original_sources')
origin.FIXED = EVIDENCE / 'amo-held-wal-capacity-partner'
origin.WIRE_PATH = EVIDENCE / 'amo-held-wal-suffix-partner' / 'native_suffix_wire.mjs'
origin.read_source = lambda p:p.read_bytes()
origin._protected = lambda p, limit:p.read_bytes()
MODULES['original_sources'] = origin
for name in ('current_binding','lab_filesystem','wal_suffix','hot_suffix','wal_suffix_wire','hot_seed',
             'disk_plan','disk_peer','disk_worker','disk_custody','disk_launcher','disk_source','disk_entry'):
    load(name)


def original_fixture(name):
    path = EVIDENCE / 'amo-held-wal-suffix-partner' / (name+'.py')
    # Only synthetic fixture names change. Production native SQL is retained and
    # byte-pinned by the rendered loader, and the original SQL peer fixture pins itself.
    raw = path.read_bytes().replace(b'-suffix-eb1c7b45-', b'-suffix-aaaaaaaa-')
    return load('current_'+name, raw, path)


suffix_tests = original_fixture('test_hot_suffix')
seed_tests = original_fixture('test_hot_seed')


def plan():
    p = MODULES['disk_plan']
    return {'format':'pow-amo-current-hot-plan-v1', 'kind':'hot', 'attempt':'fixture',
            'publicationAuthority':False, 'tip':{'height':p.LAST,'hash':'f'*64},
            'replaySha256':'1'*64,'sourceManifestSha256':p.SOURCE,
            'runtimeSha256':p.RUNTIME,'launcherSha256':'5'*64,
            'replay':{'invocationId':'6'*32,'planSha256':'2'*64,'resultSha256':'1'*64,'qualificationSha256':'3'*64},
            'coldLineage':{'requestSha256':'7'*64,'selectionSha256':'8'*64}}


class CurrentHot(unittest.TestCase):
    def test_finite_full_replay_plan_and_current_namespace(self):
        p, module = plan(), MODULES['disk_plan']
        self.assertEqual(module.validate(p, p['launcherSha256']), p)
        self.assertEqual(p['tip']['height'], 978381)
        for mutate in (lambda q:q['tip'].update(height=978382), lambda q:q.update(publicationAuthority=True),
                       lambda q:q.update(segments=[]), lambda q:q['replay'].update(resultSha256='9'*64),
                       lambda q:q.update(sourceManifestSha256='0'*64),
                       lambda q:q.update(runtimeSha256='0'*64), lambda q:q.update(kind='wal')):
            q=copy.deepcopy(p); mutate(q)
            with self.assertRaises(ValueError):module.validate(q, p['launcherSha256'])
        self.assertIn(b'private-current-hot-v1', FILES['disk_entry.py'])
        self.assertIn(b'native.selected==p[\'tip\']', FILES['disk_entry.py'])
        self.assertIn(b"SOURCE = '"+SOURCE['sourceManifestSha256'].encode()+b"'", FILES['hot_suffix.py'])
        self.assertNotEqual(MODULES['hot_suffix'].SOURCE, MODULES['hot_suffix'].stock.SOURCE)

    def test_counters_only_sizing_cannot_supply_native_preparation(self):
        fixture=suffix_tests.SuffixHot(); fixture.prepare(978381)
        p=plan(); p['tip']=fixture.tip; p['replaySha256']=fixture.replay
        p['replay']['resultSha256']=fixture.replay
        prepared={'privateSizingOnly':True,'publicationAuthority':False,'nativePreparationQualified':False,
                  'nativePreparationFormat':'work-amo-private-native-preparation-v2','calibrationOnly':True,
                  'tip':fixture.tip,'replaySha256':fixture.replay,'sourceBinding':SOURCE,
                  'qualificationSha256':p['replay']['qualificationSha256'],
                  'coldSelectionSha256':p['coldLineage']['selectionSha256'],
                  'blocks':fixture.blocks,'slotInputSha256':MODULES['hot_suffix'].sha(MODULES['hot_suffix'].canon(MODULES['hot_suffix'].slot_inputs(fixture.blocks,fixture.tip)))}
        check=MODULES['disk_worker'].check_prepared
        check(p,prepared)
        for mutate in (lambda x:x.update(nativePreparationQualified=True), lambda x:x.update(publicationAuthority=True),
                       lambda x:x.update(nativePreparationFormat='work-amo-historical-sizing-v1'), lambda x:x.update(calibrationOnly=False),
                       lambda x:x.update(sourceBinding={}), lambda x:x.update(coldSelectionSha256='0'*64),
                       lambda x:x['blocks'][0].update(oldNativeBytes=True)):
            changed=copy.deepcopy(prepared); mutate(changed)
            with self.assertRaises(ValueError):check(p,changed)
        # Same shape and total cannot hide a different canonical branch.
        changed=copy.deepcopy(prepared); changed['blocks'][875]['previousBlockHash']='0'*64
        with self.assertRaisesRegex(ValueError,'reordered'):check(p,changed)

    def test_original_sql_seed_and_resource_guards_preserved(self):
        # All PG16 seed SQL and per-wire/transaction timeouts remain exact bytes.
        self.assertEqual(FILES['hot_seed.py'], r.original(EVIDENCE,'hot_seed.py').encode())
        hot=MODULES['hot_suffix']; original=hot.stock
        for key in ('IDENTITY','SCHEMA','UPDATE','INSERT','LSN','CONFIG','TABLES'):
            self.assertEqual(getattr(hot,key),getattr(original,key))
        def fn(raw, names):
            nodes=ast.parse(raw).body
            return {n.name:ast.dump(n, include_attributes=False) for n in nodes if isinstance(n,ast.FunctionDef) and n.name in names}
        for filename,names in (
            ('disk_custody.py',{'_capacity','_physical','_manager','reopen_authority'}),
            ('disk_launcher.py',{'precheck','supervise','_capacity','_memory','_physical','_peak'}),
            ('hot_suffix.py',{'host_guard','measure_pair','verify_pair','predecessor_inputs'})):
            a=fn(r.original(EVIDENCE,filename),names); b=fn(FILES[filename],names)
            self.assertTrue(a)
            self.assertEqual(a,b)
        self.assertNotIn(b"role in ('wal',",FILES['disk_peer.py'])
        self.assertIn(b"role in ('seed', 'pair')",FILES['disk_peer.py'])

    def test_inventory_and_source_cannot_shadow_native_controls(self):
        self.assertEqual(FILES['RUNTIME.sha256'],r.inventory({k:v for k,v in FILES.items() if k!='RUNTIME.sha256'}))
        for member in ('disk_entry.py','disk_plan.py','disk_custody.py','hot_suffix.py'):
            adapter={**ADAPTER,member:b'# never executable\n'}
            with self.assertRaisesRegex(ValueError,'shadows'):
                r.render(EVIDENCE,**{**ARGS,'source_files':adapter,'source_inventory_sha256':r.sha(r.inventory(adapter))})
        for change in ({'source_inventory_sha256':'0'*64},{'manifest_bytes':MANIFEST+b' '},{'boot_id':'0'*32},
                       {'source':{**SOURCE,'dependencySha256':'f'*64}},
                       {'source':{**SOURCE,'candidateSourceSha256':'f'*64}},
                       {'source':{**SOURCE,'baselineSourceSha256':'f'*64}}):
            with self.assertRaises(ValueError):r.render(EVIDENCE,**{**ARGS,**change})

    def test_current_source_never_relabels_original_dependencies(self):
        raw=FILES['original_sources.py']
        self.assertIn(r.OLD_ROOT.encode(),raw)
        self.assertIn(b'module.__file__ = str(ORIGIN)',raw)
        self.assertIn(b'6ece10c518965904f07c194167c4566a0226670d7f699d526660bdefd5954449',raw)
        self.assertIn(r.OLD_ROOT.encode()+b'/private-held-writer-tools-v1/',FILES['disk_launcher.py'])
        self.assertIn(b"'/opt/proofofwork-api-stage-eb1c7b45063c-20261129T002239Z/node_modules'",FILES['disk_entry.py'])
        self.assertFalse(MODULES['current_binding'].BINDING['publicationAuthority'])


def load_tests(loader, tests, pattern):
    tests.addTests(loader.loadTestsFromTestCase(suffix_tests.SuffixHot))
    tests.addTests(loader.loadTestsFromTestCase(seed_tests.Seed))
    return tests


if __name__ == '__main__':
    unittest.main(verbosity=2)
