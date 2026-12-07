#!/usr/bin/python3 -I
"""Private fixtures for the archive-only runtime publisher; never connects to production."""
import hashlib, importlib.util, json, os, tarfile, tempfile, unittest
from pathlib import Path
from unittest.mock import patch

REPO = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('node_runtime_archive', REPO/'deploy/node-runtime-archive.py')
A = importlib.util.module_from_spec(spec); spec.loader.exec_module(A)
STAMP = '20261207T010203Z'


class RuntimeArchiveTests(unittest.TestCase):
    def setUp(self):
        old = os.umask(0o022); self.addCleanup(os.umask, old)
        self.tmp = tempfile.TemporaryDirectory(); self.addCleanup(self.tmp.cleanup)
        base = Path(self.tmp.name).resolve()
        self.root = base/'opt'/'proofofwork-api'; (self.root/'server').mkdir(parents=True)
        (self.root/'server'/'api.mjs').write_text('api\n'); (self.root/'package.json').write_text('{}\n')
        self.base = base/'release-backups'; self.managed = self.base/'managed'; self.managed.mkdir(parents=True, mode=0o700)
        self.lock = base/'ops.lock'; self.lock.write_bytes(b''); os.chmod(self.lock, 0o600)
        self.source = {'ok': True, 'baselineHead': 'a'*40, 'baselineTree': 'b'*40, 'overlayCount': 3, 'manifestSha256': 'c'*64}
        self.health = {'exitCode': 0, 'output': 'release ok'}; self.dependency_error = None; self.after_tar = None
        self.old('1'*12, 'd'*64)
        real_write = A.write_archive
        def write(archive):
            real_write(archive)
            if self.after_tar: self.after_tar()
        def dependencies():
            if self.dependency_error: raise ValueError(self.dependency_error)
        values = dict(ROOT=self.root, BASE=self.base, MANAGED=self.managed, LOCK=self.lock, OWNER_UID=os.getuid(),
            MIN_FREE_BYTES=0, MAX_RUNTIME_BYTES=1024**2, source_verified=lambda: dict(self.source),
            dependencies_verified=dependencies, release_health=lambda: dict(self.health), commit_time=lambda: '2026-10-04T00:00:00+00:00',
            write_archive=write, load=lambda path, digest, name: {'live_model': self.live_model, 'archive_model': self.archive_model})
        for key, value in values.items():
            patcher = patch.object(A, key, value); patcher.start(); self.addCleanup(patcher.stop)

    def old(self, short, runtime):
        name = 'proofofwork-node-release-'+short+'-accepted-overlays-20261124T000000Z.tgz'
        (self.managed/name).write_bytes(b'old'); os.chmod(self.managed/name, 0o600)
        for suffix, text in (('.sha256', 'x  '+name+'\n'), ('.provenance', 'archive='+name+'\nruntime_sha256='+runtime+'\n')):
            (self.managed/(name+suffix)).write_text(text); os.chmod(self.managed/(name+suffix), 0o600)

    @staticmethod
    def model(rows):
        rows = sorted(rows)
        return '%d\t%d\t%s' % (len(rows), sum(len(raw) for _, raw in rows),
                                hashlib.sha256(repr(rows).encode()).hexdigest())

    def live_model(self):
        return self.model((str(p.relative_to(self.root.parent)), p.read_bytes()) for p in self.root.rglob('*') if p.is_file())

    def archive_model(self, archive):
        with tarfile.open(archive) as tar:
            return self.model((m.name, tar.extractfile(m).read()) for m in tar if m.isfile())

    def inventory(self):
        return sorted(p.name for p in self.managed.iterdir())

    def test_publishes_one_matching_archive_and_keeps_every_older_one(self):
        before = self.inventory()
        result = A.publish(STAMP)
        name = 'proofofwork-node-release-'+'a'*12+'-accepted-overlays-'+STAMP+'.tgz'
        self.assertTrue(result['ok']); self.assertEqual(result['archive'], str(self.managed/name))
        self.assertEqual(self.inventory(), sorted(before+[name, name+'.sha256', name+'.provenance']))
        fields = dict(line.split('=', 1) for line in (self.managed/(name+'.provenance')).read_text().splitlines())
        self.assertEqual(fields['runtime_sha256'], self.live_model().split('\t')[2])
        self.assertEqual(fields['archive_sha256'], A.file_sha(self.managed/name))
        self.assertEqual((self.managed/(name+'.sha256')).read_text(), fields['archive_sha256']+'  '+name+'\n')
        self.assertEqual((fields['commit'], fields['tree']), ('a'*40, 'b'*40))
        self.assertEqual(os.stat(self.managed/name).st_mode & 0o777, 0o600)
        receipt = json.loads((self.base/('runtime-archive-'+'a'*12+'-'+STAMP)/'completion.json').read_text())
        self.assertEqual((receipt['olderArchivesRetired'], receipt['runtimeSourceModified']), ([], False))
        self.assertEqual(self.archive_model(self.managed/name), self.live_model())

    def test_refuses_when_an_archive_already_covers_the_runtime(self):
        A.publish(STAMP); before = self.inventory()
        with self.assertRaisesRegex(ValueError, 'already covers'): A.publish('20261207T010204Z')
        self.assertEqual(self.inventory(), before)

    def test_runtime_change_during_archive_publishes_nothing(self):
        before = self.inventory()
        self.after_tar = lambda: (self.root/'server'/'api.mjs').write_text('changed while archiving\n')
        with self.assertRaisesRegex(ValueError, 'Archive and runtime differ'): A.publish(STAMP)
        self.assertEqual(self.inventory(), before); self.assertEqual([p.name for p in self.base.iterdir()], ['managed'])

    def test_refuses_stale_acceptance_failed_dependencies_or_drift(self):
        before = self.inventory()
        self.dependency_error = 'Dependency custody failed'
        with self.assertRaisesRegex(ValueError, 'Dependency'): A.publish(STAMP)
        self.dependency_error = None
        with patch.object(A, 'source_verified', side_effect=ValueError('Source acceptance is not current')), \
                self.assertRaisesRegex(ValueError, 'not current'): A.publish(STAMP)
        calls = iter([dict(self.source), dict(self.source, manifestSha256='e'*64)])
        with patch.object(A, 'source_verified', lambda: next(calls)), self.assertRaisesRegex(ValueError, 'changed during'):
            A.publish(STAMP)
        with patch.object(A, 'MAX_RUNTIME_BYTES', 3), self.assertRaisesRegex(ValueError, 'Unbounded'): A.publish(STAMP)
        self.assertEqual(self.inventory(), before); self.assertEqual([p.name for p in self.base.iterdir()], ['managed'])

    def test_failing_release_check_is_reported_and_the_archive_is_kept(self):
        self.health = {'exitCode': 2, 'output': 'CRITICAL something else'}
        result = A.publish(STAMP)
        self.assertFalse(result['ok']); self.assertTrue(Path(result['archive']).exists())
        self.assertEqual(result['releaseHealth']['exitCode'], 2)

    def test_refuses_unsafe_lock_or_bad_stamp(self):
        with self.assertRaises(ValueError): A.publish('today')
        os.chmod(self.lock, 0o666)
        with self.assertRaisesRegex(ValueError, 'lock'): A.publish(STAMP)


if __name__ == '__main__': unittest.main()
