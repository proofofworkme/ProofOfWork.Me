#!/usr/bin/env python3
"""Temp-root tests for the one-time retirement of never-published UI release archives."""

import fcntl
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import subprocess
import tempfile
import types
import unittest

SOURCE = Path(__file__).resolve().parent / 'unadmitted_archive_retirement.py'
ROOT = SOURCE.parents[2]
FIRST = 'aaaaaaaaaaaa-20260101T000000Z'
SECOND = 'dddddddddddd-20260104T000000Z'
PAIR = {'current': 'cccccccccccc-20260103T000000Z', 'previous': 'bbbbbbbbbbbb-20260102T000000Z'}


def load():
    spec = importlib.util.spec_from_file_location('unadmitted_archive_retirement_under_test', SOURCE)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


class Fixture:
    def __init__(self, base):
        self.tool = load()
        self.tool.emit = lambda *args, **values: None
        self.base = Path(base).resolve()
        self.backups = self.base / 'backups'
        self.archives = self.backups / 'releases'
        self.lock_path = self.base / 'deploy.lock'
        self.config = self.base / 'ui-lifecycle.json'
        self.state = self.base / 'state.json'
        self.held = False
        for path in (self.archives, self.backups / 'cleanup-evidence', self.backups / 'transport-evidence'):
            path.mkdir(parents=True)
        self.lock_path.write_bytes(b'')
        self.config.write_text('{"config":1}\n')
        tool = self.tool
        tool.CONFIG_SHA = sha(self.config)
        tool.EXPECTED_PAIR = dict(PAIR)
        tool.ARCHIVES = {}
        for release, body in ((FIRST, b'first archive bytes\n'), (SECOND, b'second archive bytes, longer\n')):
            self.build(release, body)
        # The live and rollback archives sit in the same folder and must survive.
        for release in PAIR.values():
            name = tool.archive_name(release)
            for suffix in ('', '.sha256', '.provenance'):
                (self.archives / (name + suffix)).write_text('protected ' + release + suffix + '\n')
        (self.archives / '.proofofwork-ui-archive-aaaaaaaaaaaa-20260101T000000Z-initial').mkdir()
        self.index = self.backups / 'cleanup-evidence' / (
            'audit30-policy-admission-index-ordinary-%s.json' % PAIR['current'])
        self.index.write_text(json.dumps({'admissions': [PAIR['current'], PAIR['previous']]}))
        self.write_state(PAIR)

    def build(self, release, body):
        tool = self.tool
        name = tool.archive_name(release)
        path = self.archives / name
        path.write_bytes(body)
        os.chmod(path, 0o644)
        digest = hashlib.sha256(body).hexdigest()
        sidecar = self.archives / (name + '.sha256')
        sidecar.write_text(digest + '  ' + name + '\n')
        os.chmod(sidecar, 0o644)
        commit, tree = release[:12] + '0' * 28, '1' * 40
        folder = self.backups / 'transport-evidence' / release
        folder.mkdir()
        receipt = folder / 'incoming-receipt.json'
        receipt.write_text(json.dumps({'releaseId': release, 'commit': commit, 'tree': tree}))
        tool.ARCHIVES[release] = {'commit': commit, 'tree': tree, 'bytes': len(body), 'inode': path.stat().st_ino,
                                  'sha256': digest, 'receiptSha256': sha(receipt)}

    def write_state(self, pair):
        self.state.write_text(json.dumps({
            'status': 'complete', 'pending': None, 'activePhase': None, 'configSha256': self.tool.CONFIG_SHA,
            'lastCompleted': {'retainedPair': pair},
            'completedContext': {'guards': {'heldIdentityModel': 'model'}, 'manifests': {'current': 'm1'}}}))

    def runtime(self, _context):
        fixture = self

        def lock(_layout):
            fd = os.open(fixture.lock_path, os.O_RDONLY)
            try:
                fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BaseException:
                os.close(fd)
                raise
            return fd

        def held_boundary(paths, _review, _layout):
            if fixture.held:
                raise ValueError('Individually held candidate or descendant')
            return [{'candidate': path, 'ancestor': str(fixture.archives), 'releaseGate': 'gate'} for path in paths]

        storage = types.SimpleNamespace(
            lock=lock, require_execution_lock=lambda fd, layout, expected=None: {'fd': fd},
            safeguards=lambda layout, model=None: ({}, {'retain': []}), held_boundary=held_boundary)
        return types.SimpleNamespace(
            S=storage, layout=None, require_no_pending_payload_retirement=lambda: None,
            unfinished_intents=lambda: [],
            current=lambda guard_model=None: (None, {'pair': dict(PAIR), 'manifests': {'current': 'm1'}}))

    def context(self):
        return types.SimpleNamespace(backups=self.backups, config=self.config, state=self.state,
                                     runtime=self.runtime, require_host=lambda: None,
                                     scan_references=lambda paths: {'processes': 0}, lock_wait_seconds=0)

    def files(self):
        return sorted((str(path.relative_to(self.backups)), path.read_bytes())
                      for path in self.backups.rglob('*') if path.is_file())

    def evidence(self):
        return self.backups / 'cleanup-evidence' / self.tool.EVIDENCE_NAME

    def archive(self, release):
        return self.archives / self.tool.archive_name(release)


class UnadmittedArchiveRetirement(unittest.TestCase):
    def setUp(self):
        self.previous_umask = os.umask(0o077)
        self.temp = tempfile.TemporaryDirectory()
        self.f = Fixture(self.temp.name)

    def tearDown(self):
        self.temp.cleanup()
        os.umask(self.previous_umask)

    def refuses(self, pattern, mode='apply'):
        before = self.f.files()
        with self.assertRaisesRegex((RuntimeError, ValueError, BlockingIOError), pattern):
            self.f.tool.run(mode, self.f.context())
        self.assertEqual(self.f.files(), before)
        self.assertFalse(self.f.evidence().exists())

    def test_inventory_and_check_read_only(self):
        before = self.f.files()
        for mode in ('inventory', 'check'):
            result = self.f.tool.run(mode, self.f.context())
            self.assertTrue(result['ok'] and result['archives'] == 2 and result['wouldFreeBytes'] > 0)
            self.assertEqual(self.f.files(), before)
            self.assertFalse(self.f.evidence().exists())

    def test_apply_removes_only_the_listed_archives(self):
        f = self.f
        before = dict(f.files())
        result = f.tool.run('apply', f.context())
        self.assertEqual(result['removedArchives'], 2)
        after = dict(f.files())
        removed = {'releases/' + f.tool.archive_name(release) for release in (FIRST, SECOND)}
        evidence = 'cleanup-evidence/' + f.tool.EVIDENCE_NAME
        kept = {name: data for name, data in after.items() if not name.startswith(evidence)}
        self.assertEqual(kept, {name: data for name, data in before.items() if name not in removed})
        for release in (FIRST, SECOND):
            self.assertTrue((f.archives / (f.tool.archive_name(release) + '.sha256')).is_file())
            self.assertTrue((f.backups / 'transport-evidence' / release / 'incoming-receipt.json').is_file())
        for release in PAIR.values():
            self.assertTrue(f.archive(release).is_file())
        self.assertTrue((f.archives / '.proofofwork-ui-archive-aaaaaaaaaaaa-20260101T000000Z-initial').is_dir())
        names = sorted(p.name for p in f.evidence().iterdir())
        self.assertEqual(names, sorted([FIRST + '-completed.json', FIRST + '-started.json',
                                        SECOND + '-completed.json', SECOND + '-started.json',
                                        'completed.json', 'intent.json', 'ui-metadata.json.gz']))
        with self.assertRaisesRegex(RuntimeError, 'already exists'):
            f.tool.run('apply', f.context())

    def test_changed_archive_refuses(self):
        f = self.f
        path = f.archive(FIRST)
        body = path.read_bytes()
        path.write_bytes(body[:-2] + b'X\n')
        self.refuses('content differs')
        path.write_bytes(body + b'more')
        self.refuses('identity differs')
        path.write_bytes(body)
        os.chmod(path, 0o664)
        self.refuses('identity differs')

    def test_replaced_or_hard_linked_archive_refuses(self):
        f = self.f
        path = f.archive(SECOND)
        os.link(path, f.base / 'outside.tgz')
        self.refuses('identity differs')
        os.unlink(f.base / 'outside.tgz')
        body = path.read_bytes()
        os.rename(path, f.base / 'moved.tgz')
        path.write_bytes(body)
        os.chmod(path, 0o644)
        self.refuses('identity differs')

    def test_symlinked_archive_refuses(self):
        f = self.f
        path = f.archive(FIRST)
        os.rename(path, f.base / 'moved.tgz')
        os.symlink(f.base / 'moved.tgz', path)
        self.refuses('identity differs')

    def test_missing_archive_refuses_before_any_removal(self):
        os.unlink(self.f.archive(SECOND))
        with self.assertRaises(FileNotFoundError):
            self.f.tool.run('apply', self.f.context())
        self.assertTrue(self.f.archive(FIRST).is_file())
        self.assertFalse(self.f.evidence().exists())

    def test_checksum_file_or_transfer_record_mismatch_refuses(self):
        f = self.f
        sidecar = f.archives / (f.tool.archive_name(FIRST) + '.sha256')
        original = sidecar.read_text()
        sidecar.write_text('0' * 64 + original[64:])
        self.refuses('Checksum file disagrees')
        sidecar.write_text(original)
        receipt = f.backups / 'transport-evidence' / FIRST / 'incoming-receipt.json'
        kept = receipt.read_text()
        receipt.write_text(kept + ' ')
        self.refuses('Transfer record differs')
        receipt.write_text(json.dumps({'releaseId': FIRST, 'commit': 'e' * 40, 'tree': '1' * 40}))
        f.tool.ARCHIVES[FIRST]['receiptSha256'] = sha(receipt)
        self.refuses('names another release, commit or tree')

    def test_admitted_release_refuses(self):
        f = self.f
        provenance = f.archives / (f.tool.archive_name(FIRST) + '.provenance')
        provenance.write_text('admitted\n')
        self.refuses('provenance file')
        provenance.unlink()
        f.index.write_text(json.dumps({'admissions': ['audit30-policy-admission-release-%s.json' % SECOND]}))
        self.refuses('Lifecycle authority names a selected release')
        f.index.write_text('{}')
        f.config.write_text(json.dumps({'preserved': SECOND[:12]}))
        f.tool.CONFIG_SHA = sha(f.config)
        f.write_state(PAIR)
        self.refuses('Lifecycle authority names a selected release')

    def test_live_or_rollback_scope_and_pair_mismatch_refuse(self):
        f = self.f
        f.tool.EXPECTED_PAIR = {'current': FIRST, 'previous': PAIR['previous']}
        self.refuses('Live or rollback release is in scope')
        f.tool.EXPECTED_PAIR = dict(PAIR)
        f.write_state({'current': PAIR['current'], 'previous': 'eeeeeeeeeeee-20260101T000000Z'})
        self.refuses('expected completed state')

    def test_held_lock_and_held_path_refuse(self):
        fd = os.open(self.f.lock_path, os.O_RDONLY)
        fcntl.flock(fd, fcntl.LOCK_EX)
        try:
            self.refuses('Deployment lock is held')
        finally:
            os.close(fd)
        self.f.held = True
        self.refuses('held candidate')

    def test_live_reference_refuses(self):
        f = self.f
        context = f.context()

        def scan(paths):
            raise RuntimeError('Live reference to a selected archive in unit')

        context.scan_references = scan
        before = f.files()
        with self.assertRaisesRegex(RuntimeError, 'Live reference'):
            f.tool.run('apply', context)
        self.assertEqual(f.files(), before)

    def test_interruption_stops_and_records_progress(self):
        f = self.f
        original = f.tool.kept_identity
        calls = []

        def failing(context, release):
            calls.append(release)
            # Two calls qualify the archives; the third follows the first removal.
            if len(calls) == 3:
                raise RuntimeError('simulated interruption')
            return original(context, release)

        f.tool.kept_identity = failing
        with self.assertRaisesRegex(RuntimeError, 'simulated interruption'):
            f.tool.run('apply', f.context())
        self.assertFalse(f.archive(FIRST).exists())
        self.assertTrue(f.archive(SECOND).is_file())
        record = json.loads((f.evidence() / 'interrupted.json').read_text())
        self.assertEqual(record['progress'], {FIRST: 'started'})
        self.assertFalse((f.evidence() / 'completed.json').exists())
        f.tool.kept_identity = original
        with self.assertRaisesRegex(RuntimeError, 'already exists'):
            f.tool.run('apply', f.context())

    def test_production_scope_is_the_eleven_reviewed_archives(self):
        tool = load()
        self.assertEqual(len(tool.ARCHIVES), 11)
        self.assertEqual(sum(pin['bytes'] for pin in tool.ARCHIVES.values()), 3656723272)
        self.assertEqual(tool.EXPECTED_PAIR, {'current': '6975e2c9e105-20261220T041546Z',
                                              'previous': 'f130a5bf7ce2-20261218T212737Z'})
        self.assertFalse(set(tool.ARCHIVES) & set(tool.EXPECTED_PAIR.values()))
        # Releases under the 12 December preservation hold are never in scope.
        for held in ('bffb1db58e8a', 'dfc6a98a4de6', 'a2f7de9792d6'):
            self.assertFalse(any(release.startswith(held) for release in tool.ARCHIVES))
        for release, pin in tool.ARCHIVES.items():
            self.assertRegex(release, r'^[0-9a-f]{12}-2026\d{4}T\d{6}Z$')
            self.assertTrue(release.startswith(pin['commit'][:12] + '-'))
            for key in ('sha256', 'receiptSha256'):
                self.assertRegex(pin[key], '^[0-9a-f]{64}$')
            for key in ('commit', 'tree'):
                self.assertRegex(pin[key], '^[0-9a-f]{40}$')
        self.assertEqual(len({pin['sha256'] for pin in tool.ARCHIVES.values()}), 11)
        self.assertEqual(len({pin['inode'] for pin in tool.ARCHIVES.values()}), 11)

    def test_every_pinned_commit_and_tree_is_on_main(self):
        if not (ROOT / '.git').exists():
            self.skipTest('needs the Git checkout')
        tool = load()
        git = ['git', '-C', str(ROOT)]
        if subprocess.run(git + ['rev-parse', '--verify', '-q', 'origin/main'], capture_output=True).returncode:
            self.skipTest('needs origin/main')
        for release, pin in tool.ARCHIVES.items():
            if subprocess.run(git + ['cat-file', '-e', pin['commit'] + '^{commit}'], capture_output=True).returncode:
                self.skipTest('shallow checkout lacks ' + pin['commit'][:12])
            tree = subprocess.check_output(git + ['rev-parse', pin['commit'] + '^{tree}'], text=True).strip()
            self.assertEqual(tree, pin['tree'], release)
            self.assertEqual(subprocess.run(git + ['merge-base', '--is-ancestor', pin['commit'], 'origin/main']
                                            ).returncode, 0, release)


if __name__ == '__main__':
    unittest.main()
