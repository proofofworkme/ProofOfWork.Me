#!/usr/bin/env python3
"""Temp-root tests for the files-only UI staging cleanup."""

import copy
import fcntl
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import subprocess
import tarfile
import tempfile
import types
import unittest

SOURCE = Path(__file__).resolve().parent / 'scratch_working_files.py'
RELEASE = 'aaaaaaaaaaaa-20260101T000000Z'
PAIR = {'current': 'cccccccccccc-20260103T000000Z', 'previous': 'bbbbbbbbbbbb-20260102T000000Z'}
GIT_ENV = {'PATH': '/usr/bin:/bin', 'LC_ALL': 'C', 'GIT_CONFIG_NOSYSTEM': '1', 'GIT_CONFIG_GLOBAL': '/dev/null',
           'GIT_AUTHOR_NAME': 't', 'GIT_AUTHOR_EMAIL': 't@example.invalid', 'GIT_COMMITTER_NAME': 't',
           'GIT_COMMITTER_EMAIL': 't@example.invalid', 'GIT_AUTHOR_DATE': '2026-01-01T00:00:00Z',
           'GIT_COMMITTER_DATE': '2026-01-01T00:00:00Z'}


def load():
    spec = importlib.util.spec_from_file_location('scratch_working_files_under_test', SOURCE)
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
        self.scratch = self.base / 'scratch'
        self.backups = self.base / 'backups'
        self.lock_path = self.base / 'deploy.lock'
        self.config = self.base / 'ui-lifecycle.json'
        self.state = self.base / 'state.json'
        self.held = False
        self.dependency = {'sha256': 'd' * 64, 'entryCount': 1, 'regularBytes': 2}
        for path in (self.scratch, self.backups / 'cleanup-evidence', self.backups / 'releases',
                     self.backups / 'rollback-roots' / 'manifest-root'):
            path.mkdir(parents=True)
        self.lock_path.write_bytes(b'')
        self.source = self.scratch / ('proofofwork-ui-source-' + RELEASE)
        self.surfaces = self.scratch / ('proofofwork-ui-surfaces-' + RELEASE)
        self.build_source()
        self.build_surfaces()
        archive = self.backups / 'releases' / ('proofofwork-ui-release-' + RELEASE + '.tgz')
        with tarfile.open(archive, 'w:gz', dereference=True) as tar:
            tar.add(self.surfaces / 'surfaces', arcname='surfaces')
        self.receipt('source', 'a' * 64, 11)
        self.receipt('surfaces', 'b' * 64, 12)
        (self.scratch / ('recovery-plan-' + RELEASE + '-initial.json')).write_text('{"plan":1}\n')
        publish = self.scratch / ('recovery-publish-' + RELEASE + '-initial')
        publish.mkdir()
        (publish / 'receipt.json').write_text('{"ok":true}\n')
        self.config.write_text('{"config":1}\n')
        tool = self.tool
        tool.CONFIG_SHA = sha(self.config)
        tool.EXPECTED_PAIR = dict(PAIR)
        tool.DEPENDENCY = dict(self.dependency)
        head, tree = subprocess.check_output(['git', '-C', str(self.source), 'rev-parse', 'HEAD', 'HEAD^{tree}'],
                                             env=GIT_ENV, text=True).split()
        (self.backups / 'rollback-roots' / 'manifest-root' / '.proofofwork-ui-release').write_text(''.join(
            '%s=%s\n' % row for row in (
                ('release_id', RELEASE), ('commit', head), ('source_tree', tree), ('archive_sha256', sha(archive)),
                ('archive_payload_model', 'surfaces-v1'), ('source_dependency_model', 'node-modules-recursive-v1'),
                ('source_dependency_sha256', 'd' * 64), ('source_dependency_entry_count', '1'),
                ('source_dependency_bytes', '2'))))
        tool.RELEASES = {RELEASE: {
            'commit': head, 'tree': tree, 'manifestRoot': 'manifest-root', 'managedArchiveSha256': sha(archive),
            'source': {'archiveSha256': 'a' * 64, 'compressedBytes': 11, 'inode': 0, 'mode': 0o700,
                       'entries': 0, 'contentSha256': ''},
            'surfaces': {'archiveSha256': 'b' * 64, 'compressedBytes': 12, 'inode': 0, 'mode': 0o755,
                         'entries': 0, 'contentSha256': ''}}}
        self.write_state(PAIR)
        pins = tool.run('inventory', self.context())['pins']
        for kind in tool.KINDS:
            inode, entries, content = pins['%s %s' % (RELEASE, kind)]
            tool.RELEASES[RELEASE][kind].update(inode=inode, entries=entries, contentSha256=content)

    def build_source(self):
        root = self.source
        (root / 'src').mkdir(parents=True, mode=0o700)
        (root / 'deploy').mkdir(mode=0o700)
        (root / 'node_modules' / 'pkg').mkdir(parents=True, mode=0o700)
        os.chmod(root, 0o700)
        (root / '.gitignore').write_text('node_modules/\n')
        (root / 'src' / 'app.ts').write_text('export const a = 1;\n')
        (root / 'deploy' / 'publish-receipt.json').write_text('{"kept":true}\n')
        os.symlink('app.ts', root / 'src' / 'link.ts')
        (root / 'node_modules' / 'pkg' / 'index.js').write_text('module.exports = 2;\n')
        for args in (['init', '-q'], ['add', '-A'], ['commit', '-q', '-m', 'fixture'], ['checkout', '-q', '--detach']):
            subprocess.run(['git', '-C', str(root)] + args, env=GIT_ENV, check=True, stdout=subprocess.DEVNULL)

    def build_surfaces(self):
        app = self.surfaces / 'surfaces' / 'app'
        app.mkdir(parents=True)
        for path in (self.surfaces, self.surfaces / 'surfaces', app):
            os.chmod(path, 0o755)
        (app / 'index.html').write_text('<p>one</p>\n')
        (app / 'main.js').write_text('1;\n')
        os.link(app / 'main.js', app / 'main.copy.js')

    def receipt(self, kind, digest, size):
        (self.scratch / ('audit5-stream-%s-%s.json' % (kind, RELEASE))).write_text(json.dumps({
            'status': 'verified', 'kind': kind, 'releaseId': RELEASE, 'archiveSha256': digest,
            'compressedBytes': size, 'extractedRoot': str(self.scratch / ('proofofwork-ui-%s-%s' % (kind, RELEASE)))}))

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

        storage = types.SimpleNamespace(
            lock=lock, require_execution_lock=lambda fd, layout, expected=None: {'fd': fd},
            safeguards=lambda layout, model=None: ({}, {'retain': []}), held_boundary=held_boundary,
            snapshot=lambda path, links=False: path, dependency_fingerprint=lambda _fp: dict(fixture.dependency))
        return types.SimpleNamespace(
            S=storage, layout=None, require_no_pending_payload_retirement=lambda: None,
            unfinished_intents=lambda: [],
            current=lambda guard_model=None: (None, {'pair': dict(PAIR), 'manifests': {'current': 'm1'}}))

    def context(self):
        return types.SimpleNamespace(scratch=self.scratch, backups=self.backups, config=self.config,
                                     state=self.state, pin_inodes=True, runtime=self.runtime,
                                     require_host=lambda: None, scan_references=lambda paths: {'processes': 0},
                                     lock_wait_seconds=0)

    def files(self):
        return sorted(str(path.relative_to(self.scratch)) for path in self.scratch.rglob('*')
                      if not path.is_dir() and '/.git/' not in str(path))

    def evidence(self):
        return self.backups / 'cleanup-evidence' / self.tool.EVIDENCE_NAME


class ScratchWorkingFiles(unittest.TestCase):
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

    def test_check_reads_only(self):
        before = self.f.files()
        result = self.f.tool.run('check', self.f.context())
        self.assertTrue(result['ok'] and result['wouldFreeBytes'] > 0)
        self.assertEqual(self.f.files(), before)
        self.assertFalse(self.f.evidence().exists())

    def test_apply_removes_only_verified_working_files(self):
        f = self.f
        git_before = sorted((str(p), p.stat().st_mtime_ns) for p in (f.source / '.git').rglob('*') if p.is_file())
        result = f.tool.run('apply', f.context())
        self.assertEqual(result['removedFiles'], {RELEASE + '-source': 4, RELEASE + '-surfaces': 3})
        self.assertEqual([p for p in f.files() if p.startswith('proofofwork-ui-')],
                         ['proofofwork-ui-source-%s/deploy/publish-receipt.json' % RELEASE])
        for kept in (f.source / 'src', f.source / 'node_modules' / 'pkg', f.surfaces / 'surfaces' / 'app'):
            self.assertTrue(kept.is_dir())
        self.assertEqual(sorted((str(p), p.stat().st_mtime_ns) for p in (f.source / '.git').rglob('*') if p.is_file()),
                         git_before)
        subprocess.run(['git', '-C', str(f.source), 'checkout', '-q', '--', '.'], env=GIT_ENV, check=True)
        self.assertEqual((f.source / 'src' / 'app.ts').read_text(), 'export const a = 1;\n')
        names = sorted(p.name for p in f.evidence().iterdir())
        self.assertEqual(names, [RELEASE + '-source-completed.json', RELEASE + '-source-started.json',
                                 RELEASE + '-surfaces-completed.json', RELEASE + '-surfaces-started.json',
                                 'completed.json', 'intent.json', 'ui-metadata.json.gz'])
        self.assertTrue((f.scratch / ('recovery-publish-' + RELEASE + '-initial') / 'receipt.json').is_file())
        with self.assertRaisesRegex(RuntimeError, 'already exists'):
            f.tool.run('apply', f.context())

    def test_changed_or_extra_checkout_file_refuses(self):
        (self.f.source / 'src' / 'app.ts').write_text('export const a = 2;\n')
        self.refuses('differs from its commit')
        subprocess.run(['git', '-C', str(self.f.source), 'checkout', '-q', '--', '.'], env=GIT_ENV, check=True)
        (self.f.source / 'src' / 'extra.ts').write_text('x\n')
        self.refuses('differs from its commit')

    def test_changed_dependency_file_or_fingerprint_refuses(self):
        self.f.dependency['sha256'] = 'e' * 64
        self.refuses('dependencies differ')
        self.f.dependency['sha256'] = 'd' * 64
        (self.f.source / 'node_modules' / 'pkg' / 'index.js').write_text('module.exports = 3;\n')
        self.refuses('differs from its reviewed pin')

    def test_surface_file_differing_from_the_archive_refuses(self):
        os.chmod(self.f.source, 0o700)
        target = self.f.surfaces / 'surfaces' / 'app' / 'index.html'
        target.write_text('<p>two</p>\n')
        os.chmod(target, 0o644)
        self.refuses('differs from the managed archive')

    def test_surface_file_linked_outside_the_bundle_refuses(self):
        os.link(self.f.surfaces / 'surfaces' / 'app' / 'index.html', self.f.scratch / 'outside.html')
        self.refuses('linked outside its bundle')

    def test_symlinked_directory_refuses(self):
        app = self.f.surfaces / 'surfaces' / 'app'
        os.rename(app, self.f.scratch / 'moved')
        os.symlink(self.f.scratch / 'moved', app)
        self.refuses('symbolic link|differs|Unsupported')

    def test_live_or_rollback_scope_and_pair_mismatch_refuse(self):
        self.f.tool.EXPECTED_PAIR = {'current': RELEASE, 'previous': PAIR['previous']}
        self.refuses('Live or rollback release is in scope')
        self.f.tool.EXPECTED_PAIR = dict(PAIR)
        self.f.write_state({'current': PAIR['current'], 'previous': 'dddddddddddd-20260101T000000Z'})
        self.refuses('expected completed state')

    def test_held_lock_held_path_and_changed_receipt_refuse(self):
        fd = os.open(self.f.lock_path, os.O_RDONLY)
        fcntl.flock(fd, fcntl.LOCK_EX)
        try:
            self.refuses('Deployment lock is held')
        finally:
            os.close(fd)
        self.f.held = True
        self.refuses('held candidate')
        self.f.held = False
        self.f.receipt('source', 'c' * 64, 11)
        self.refuses('Stream receipt disagrees')

    def test_unlisted_release_is_never_touched(self):
        other = self.f.scratch / 'proofofwork-ui-source-eeeeeeeeeeee-20260104T000000Z'
        other.mkdir()
        (other / 'keep.txt').write_text('keep\n')
        self.f.tool.run('apply', self.f.context())
        self.assertEqual((other / 'keep.txt').read_text(), 'keep\n')

    def test_production_scope_is_the_two_reviewed_releases(self):
        tool = load()
        self.assertEqual(sorted(tool.RELEASES), ['bffb1db58e8a-20261210T095302Z', 'dfc6a98a4de6-20261211T041635Z'])
        self.assertFalse(set(tool.RELEASES) & set(tool.EXPECTED_PAIR.values()))
        self.assertEqual(tool.EXPECTED_PAIR, {'current': '0b5182fbb954-20261212T022750Z',
                                              'previous': 'a2f7de9792d6-20261211T202413Z'})
        for pin in tool.RELEASES.values():
            for kind in tool.KINDS:
                self.assertRegex(pin[kind]['contentSha256'], '^[0-9a-f]{64}$')
                self.assertGreater(pin[kind]['entries'], 0)


if __name__ == '__main__':
    unittest.main()
