#!/usr/bin/python3 -I
"""Private folder fixtures for the summary-build unit installer; never contacts systemd or a service."""
import copy, importlib.util, os, tempfile, unittest
from pathlib import Path
from unittest.mock import patch

REPO = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('summary_build_units', REPO/'deploy/node-summary-build-units.py')
T = importlib.util.module_from_spec(spec); spec.loader.exec_module(T)


class Systemd:
    """Stand-in that derives each unit's environment from the files really installed, in systemd's order."""
    def __init__(self, root):
        self.root = root; self.calls = []; self.healthy = True; self.worker_restarts = True
        self.state = {T.API: ['active', 'enabled', 100], T.WORKER: ['active', 'enabled', 200],
                      T.BUILD: ['inactive', 'disabled', 0]}
    def systemctl(self, *args):
        self.calls.append(' '.join(args))
        if args[0] == 'start': self.state[args[1]][0] = 'active'; self.state[args[1]][2] = 300
        if args[0] == 'enable': self.state[args[1]][1] = 'enabled'
        if args[:2] == ('disable', '--now'): self.state[args[2]] = ['inactive', 'disabled', 0]
        if args[0] == 'restart':
            if self.worker_restarts: self.state[args[1]][2] += 1
            else: self.state[args[1]][0] = 'failed'
        return ''
    def unit_state(self, unit):
        active, enabled, pid = self.state[unit]
        return {'ActiveState': active, 'UnitFileState': enabled, 'MainPID': str(pid), 'LoadState': 'loaded'}
    def environment(self, unit, names):
        files = [self.root/unit] + sorted((self.root/(unit+'.d')).glob('*.conf'))
        values = {}
        for path in files:
            if not path.exists(): continue
            for line in path.read_text().splitlines():
                if line.startswith('Environment='):
                    name, _, value = line[len('Environment='):].partition('=')
                    if name in names: values[name] = value
        return values
    def probe(self, path):
        if self.state[T.BUILD][0] != 'active' or not self.healthy: return None
        return 200 if path in ('/health', T.BUILD_PATH) else 404


class UnitInstallerTests(unittest.TestCase):
    def setUp(self):
        old = os.umask(0o022); self.addCleanup(os.umask, old)
        self.tmp = tempfile.TemporaryDirectory(); self.addCleanup(self.tmp.cleanup)
        base = Path(self.tmp.name).resolve()
        self.systemd = base/'systemd'; self.runtime = base/'runtime'; self.cache = base/'data'/'build-cache'
        self.health = base/'sbin'/'proofofwork-api-observation-health'
        for folder in (self.systemd/(T.API+'.d'), self.systemd/(T.WORKER+'.d'), self.runtime/'server',
                       self.runtime/'scripts', base/'data', base/'sbin'):
            folder.mkdir(parents=True)
        (self.systemd/T.API).write_text('[Service]\nEnvironment=HOST=127.0.0.1\nEnvironment=PORT=8081\n')
        (self.systemd/T.WORKER).write_text('[Service]\n')
        self.shared = self.systemd/(T.API+'.d')
        (self.shared/'override.conf').write_text('[Service]\nEnvironment=HOST=10.0.0.1\n')
        (self.shared/'proof-index.conf').write_text('[Service]\nEnvironment=POW_API_CACHE_DIR=/data/public-cache\n')
        (self.shared/'zzzzzzzz-late.conf').write_text('[Service]\nEnvironment=OTHER=1\n')
        (self.shared/'override.conf.bak').write_text('[Service]\nEnvironment=PORT=1\n')
        (self.runtime/'server/summary-build-api-base.mjs').write_text('export {};\n')
        for name in ('server/proof-api.mjs', 'scripts/backfill-proof-indexer.mjs'):
            (self.runtime/name).write_text('import "./summary-build-api-base.mjs";\n')
        self.health.write_text('old health\n'); os.chmod(self.health, 0o755)
        self.fake = Systemd(self.systemd)
        role = T.ROLE_ENVIRONMENT | {'POW_API_CACHE_DIR': str(self.cache)}
        real_source, real_cache = T.source, str(T.CACHE).encode()
        def source(key):
            raw = real_source(key)
            return raw.replace(real_cache, str(self.cache).encode()) if key == 'role' else raw
        for name, value in (('SYSTEMD', self.systemd), ('RUNTIME', self.runtime), ('HEALTH', self.health),
                ('CACHE', self.cache), ('OWNER_UID', os.getuid()), ('ROLE_ENVIRONMENT', role), ('source', source),
                ('runtime_owner', lambda: (os.getuid(), os.getgid())), ('systemctl', self.fake.systemctl),
                ('unit_state', self.fake.unit_state), ('environment', self.fake.environment),
                ('probe', self.fake.probe), ('START_WAIT_SECONDS', 0), ('RESTART_WAIT_SECONDS', 0)):
            patcher = patch.object(T, name, value); patcher.start(); self.addCleanup(patcher.stop)
        patcher = patch.object(T.time, 'sleep', lambda seconds: None); patcher.start(); self.addCleanup(patcher.stop)
        self.build_folder = self.systemd/(T.BUILD+'.d')
        self.worker_drop_in = self.systemd/(T.WORKER+'.d')/T.WORKER_NAME

    def install(self):
        return T.apply(T.describe('build-service'), 'stamp')

    def test_build_service_shares_every_drop_in_and_the_role_wins(self):
        plan = T.describe('build-service')
        self.assertEqual(plan['sharedDropIns'], ['override.conf', 'proof-index.conf', 'zzzzzzzz-late.conf'])
        self.assertNotIn('10.0.0.1', str(plan)); self.assertEqual(self.fake.calls, [])
        result = T.apply(plan, 'stamp')
        self.assertTrue(result['ok']); self.assertEqual(result['environment'], T.ROLE_ENVIRONMENT)
        self.assertEqual(sorted(p.name for p in self.build_folder.iterdir()), plan['sharedDropIns'] + [T.ROLE_NAME])
        for name in plan['sharedDropIns']:
            self.assertEqual(os.readlink(self.build_folder/name), str(self.shared/name))
        self.assertEqual((self.cache.stat().st_mode & 0o777), 0o750)
        self.assertEqual(self.fake.calls, ['daemon-reload', 'start '+T.BUILD, 'enable '+T.BUILD])
        self.assertEqual(self.fake.state[T.API], ['active', 'enabled', 100])
        self.assertEqual(self.fake.state[T.WORKER], ['active', 'enabled', 200])
        with self.assertRaises(ValueError): T.describe('build-service')

    def test_build_service_refuses_unsafe_starting_points(self):
        late = self.shared/'zzzzzzzzzzzzz-after-role.conf'; late.write_text('[Service]\nEnvironment=PORT=9\n')
        with self.assertRaises(ValueError): T.describe('build-service')
        late.unlink()
        (self.runtime/'server/proof-api.mjs').write_text('// no split\n')
        with self.assertRaises(ValueError): T.describe('build-service')
        (self.runtime/'server/proof-api.mjs').write_text('import "./summary-build-api-base.mjs";\n')
        os.chmod(self.shared/'override.conf', 0o666)
        with self.assertRaises(ValueError): T.describe('build-service')
        self.assertFalse(os.path.lexists(self.build_folder)); self.assertEqual(self.fake.calls, [])

    def test_apply_refuses_a_plan_that_no_longer_matches(self):
        plan = T.describe('build-service')
        for change in ({'unitSha256': '0'*64}, {'toolSha256': '0'*64}, {'sharedDropIns': ['override.conf']},
                       {'environment': {'PORT': '80'}}, {'action': 'rollback'}, {'format': 'other'}):
            with self.assertRaises(ValueError): T.apply({**copy.deepcopy(plan), **change}, 'stamp')
        (self.shared/'proof-index.conf').write_text('[Service]\nEnvironment=POW_API_CACHE_DIR=/data/moved\n')
        with self.assertRaises(ValueError): T.apply(plan, 'stamp')
        self.assertFalse(os.path.lexists(self.build_folder)); self.assertEqual(self.fake.calls, [])

    def test_unhealthy_build_service_is_removed_again(self):
        self.fake.healthy = False
        with self.assertRaises(ValueError): self.install()
        self.assertFalse(os.path.lexists(self.build_folder)); self.assertFalse(os.path.lexists(self.systemd/T.BUILD))
        self.assertFalse(os.path.lexists(self.cache))
        self.assertEqual(self.fake.calls, ['daemon-reload', 'start '+T.BUILD, 'disable --now '+T.BUILD, 'daemon-reload'])
        self.assertEqual(self.fake.state[T.API], ['active', 'enabled', 100])
        self.assertEqual(sorted(p.name for p in self.shared.iterdir()),
            ['override.conf', 'override.conf.bak', 'proof-index.conf', 'zzzzzzzz-late.conf'])

    def test_worker_switch_restarts_only_the_worker(self):
        with self.assertRaises(ValueError): T.describe('worker-switch')
        self.install(); self.fake.calls.clear()
        result = T.apply(T.describe('worker-switch'), 'stamp')
        self.assertTrue(result['ok']); self.assertEqual(result['worker']['MainPID'], '201')
        self.assertEqual(self.worker_drop_in.read_bytes(), (REPO/'deploy'/T.SOURCES['worker']).read_bytes())
        self.assertEqual(self.fake.calls, ['daemon-reload', 'restart '+T.WORKER])
        self.assertEqual(self.fake.state[T.API], ['active', 'enabled', 100])
        with self.assertRaises(ValueError): T.describe('worker-switch')

    def test_failed_worker_switch_removes_its_drop_in(self):
        self.install(); self.fake.worker_restarts = False
        with self.assertRaises(ValueError): T.apply(T.describe('worker-switch'), 'stamp')
        self.assertFalse(os.path.lexists(self.worker_drop_in))
        self.assertEqual(self.fake.calls[-3:], ['restart '+T.WORKER, 'daemon-reload', 'restart '+T.WORKER])
        self.assertEqual(self.fake.environment(T.WORKER, {'POW_SUMMARY_BUILD_API_BASE'}), {})

    def test_rollback_returns_the_build_to_the_public_api_and_keeps_the_files(self):
        with self.assertRaises(ValueError): T.describe('rollback')
        self.install(); T.apply(T.describe('worker-switch'), 'stamp'); self.fake.calls.clear()
        result = T.apply(T.describe('rollback'), 'stamp')
        self.assertTrue(result['ok']); self.assertFalse(os.path.lexists(self.worker_drop_in))
        self.assertEqual(self.fake.calls, ['daemon-reload', 'restart '+T.WORKER, 'disable --now '+T.BUILD])
        self.assertEqual(self.fake.state[T.BUILD], ['inactive', 'disabled', 0])
        self.assertTrue((self.systemd/T.BUILD).is_file()); self.assertTrue(self.build_folder.is_dir())
        self.assertEqual(self.fake.state[T.API], ['active', 'enabled', 100])

    def test_observation_health_script_is_replaced_and_the_previous_kept(self):
        plan = T.describe('observation-health')
        with self.assertRaises(ValueError): T.apply({**plan, 'beforeSha256': '0'*64}, 'stamp')
        result = T.apply(plan, 'stamp')
        self.assertEqual(self.health.read_bytes(), (REPO/'deploy'/T.SOURCES['health']).read_bytes())
        self.assertEqual(os.stat(self.health).st_mode & 0o777, 0o755)
        self.assertEqual(Path(result['previousKeptAt']).read_text(), 'old health\n')
        self.assertEqual(self.fake.calls, [])
        with self.assertRaises(ValueError): T.describe('observation-health')


if __name__ == '__main__':
    unittest.main()
