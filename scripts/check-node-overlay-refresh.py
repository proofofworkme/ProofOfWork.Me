#!/usr/bin/python3 -I
"""Private Git/evidence fixtures for the overlay list refresh; never connects to production."""
import copy, hashlib, importlib.util, json, os, subprocess, tempfile, unittest
from pathlib import Path
from unittest.mock import patch

REPO = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('overlay_refresh', REPO/'deploy/node-overlay-refresh.py')
R = importlib.util.module_from_spec(spec); spec.loader.exec_module(R)
VERIFIER = REPO/'deploy/node-overlay-source-health.py'
sha = lambda raw: hashlib.sha256(raw).hexdigest()


class OverlayRefreshTests(unittest.TestCase):
    def setUp(self):
        old = os.umask(0o022); self.addCleanup(os.umask, old)
        self.tmp = tempfile.TemporaryDirectory(); self.addCleanup(self.tmp.cleanup)
        base = Path(self.tmp.name).resolve()
        self.root = base/'runtime'; self.root.mkdir(mode=0o700)
        self.evidence = base/'retained'; self.evidence.mkdir(mode=0o700)
        self.outside = base/'settings'; self.outside.mkdir(mode=0o700)
        self.etc = base/'etc'; self.etc.mkdir(mode=0o700); self.manifest = self.etc/'node-source-overlays.json'
        self.git('init', '-q')
        for name, text in (('api.mjs', 'api v1\n'), ('engine.mjs', 'engine v1\n'), ('same.mjs', 'same\n'),
                           ('.gitignore', 'node_modules/\n')):
            (self.root/name).write_text(text)
        self.git('add', '.')
        self.git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid',
                 '-c', 'core.hooksPath=/dev/null', 'commit', '-qm', 'fixture')
        self.git('checkout', '--detach', '-q')
        # An earlier accepted overlay of api.mjs, then a newer rollout nobody recorded.
        (self.root/'api.mjs').write_text('api v2\n')
        first = self.receipt(self.evidence/'first', {'api.mjs': b'api v2\n'})
        self.value = {'format': 'pow-accepted-node-source-overlays-v1',
            'baselineHead': self.git('rev-parse', 'HEAD').strip(), 'baselineTree': self.git('rev-parse', 'HEAD^{tree}').strip(),
            'overlays': [{'path': 'api.mjs', 'sha256': sha(b'api v2\n'), 'gitMode': '100644',
                          'evidence': [{'path': str(first), 'sha256': sha(first.read_bytes())}]}]}
        self.manifest.write_text(json.dumps(self.value))
        for name, text in (('api.mjs', 'api v3\n'), ('engine.mjs', 'engine v2\n'), ('helper.mjs', 'helper v1\n')):
            (self.root/name).write_text(text)
        self.overlay = self.receipt(self.evidence/'rollout', {'api.mjs': b'api v3\n', 'engine.mjs': b'engine v2\n',
                                                                'helper.mjs': b'helper v1\n'}, manifest=True)
        verifier = base/'verifier.py'; verifier.write_bytes(VERIFIER.read_bytes()); os.chmod(verifier, 0o644)
        values = dict(ROOT=self.root, MANIFEST=self.manifest, EVIDENCE=self.evidence, VERIFIER=verifier,
                      VERIFIER_SHA256=sha(VERIFIER.read_bytes()), OWNER_UID=os.getuid())
        for key, value in values.items():
            patcher = patch.object(R, key, value); patcher.start(); self.addCleanup(patcher.stop)
        self.V = R.load_verifier()

    def git(self, *args):
        return subprocess.check_output(['git', '-C', str(self.root), *args], stderr=subprocess.PIPE, text=True)

    def receipt(self, folder, files, manifest=False, **changes):
        folder.mkdir(mode=0o700, exist_ok=True)
        doc = {'installed': True, 'rolledBack': False,
               'sources': [{'path': n, 'before': None, 'after': sha(raw)} for n, raw in files.items()], **changes}
        (folder/'receipt.json').write_text(json.dumps(doc))
        if manifest: (folder/'manifest.json').write_text('{"plan":true}')
        return folder/'receipt.json'

    def single(self, name, raw, **changes):
        path = self.outside/('update-'+name.replace('.', '-')+'.json')
        path.write_text(json.dumps({'format': 'proof-of-work-amo-forward-helper-update-receipt-v1', 'path': name,
            'afterSha256': sha(raw), 'complete': True, 'restoredPrevious': False, **changes}))
        return path

    def plan(self, *receipts, folder=None):
        return R.build_request(self.V, [str(p) for p in receipts], folder)

    def test_plan_and_apply_accept_exactly_the_receipted_rollout(self):
        request = self.plan(self.overlay)
        self.assertEqual([c['path'] for c in request['changes']], ['api.mjs', 'engine.mjs', 'helper.mjs'])
        self.assertEqual(len(request['changes'][0]['evidence']), 2); self.assertEqual(request['copies'], [])
        before = self.manifest.read_bytes()
        result = R.apply(self.V, request, 'stamp1')
        self.assertTrue(result['ok']); self.assertEqual((result['overlayCountBefore'], result['overlayCountAfter']), (1, 3))
        self.assertEqual(Path(result['previousKeptAt']).read_bytes(), before)
        rows = {r['path']: r for r in json.loads(self.manifest.read_text())['overlays']}
        self.assertEqual(rows['api.mjs']['sha256'], sha(b'api v3\n')); self.assertEqual(len(rows['api.mjs']['evidence']), 3)
        self.assertTrue(self.V['verify'](self.root, self.manifest, self.evidence, os.getuid())['ok'])
        self.assertEqual(self.plan(self.overlay)['changes'], [])

    def test_later_single_file_receipt_wins_and_is_copied_into_custody(self):
        (self.root/'engine.mjs').write_text('engine v3\n')
        update = self.single('engine.mjs', b'engine v3\n')
        with self.assertRaises(ValueError): self.plan(self.overlay, update)
        request = self.plan(self.overlay, update, folder='single-file-receipts-1')
        engine = next(c for c in request['changes'] if c['path'] == 'engine.mjs')
        copied = self.evidence/'single-file-receipts-1'/update.name
        self.assertEqual(engine['evidence'], [{'path': str(copied), 'sha256': sha(update.read_bytes())}])
        self.assertFalse(copied.exists())
        result = R.apply(self.V, request, 'stamp2')
        self.assertTrue(result['ok']); self.assertEqual(copied.read_bytes(), update.read_bytes())
        self.assertEqual(os.stat(copied).st_mode & 0o777, 0o600)

    def test_created_source_receipt_is_accepted_only_when_it_completed(self):
        (self.root/'added.mjs').write_text('added v1\n')
        made = {'restoredPrevious': None, 'created': True, 'removedCreated': False}
        for bad in ({'created': False}, {'removedCreated': True}, {'complete': False}, {'recoveryIncomplete': True}):
            with self.assertRaisesRegex(ValueError, 'did not complete'):
                self.plan(self.overlay, self.single('added.mjs', b'added v1\n', **{**made, **bad}), folder='created-receipts-1')
        update = self.single('added.mjs', b'added v1\n', **made)
        request = self.plan(self.overlay, update, folder='created-receipts-1')
        self.assertIn('added.mjs', [c['path'] for c in request['changes']])
        result = R.apply(self.V, request, 'stamp3')
        self.assertTrue(result['ok']); self.assertIn('added.mjs', result['changedPaths'])
        self.assertEqual((self.evidence/'created-receipts-1'/update.name).read_bytes(), update.read_bytes())

    def test_refuses_bytes_no_completed_receipt_accepts(self):
        (self.root/'stray.mjs').write_text('nobody approved this\n')
        with self.assertRaisesRegex(ValueError, 'stray.mjs'): self.plan(self.overlay)
        (self.root/'stray.mjs').unlink(); (self.root/'engine.mjs').write_text('edited after rollout\n')
        with self.assertRaisesRegex(ValueError, 'engine.mjs'): self.plan(self.overlay)
        (self.root/'engine.mjs').write_text('engine v2\n')
        for bad in ({'installed': False}, {'rolledBack': True}):
            self.receipt(self.evidence/'rollout', {'api.mjs': b'api v3\n', 'engine.mjs': b'engine v2\n',
                                                   'helper.mjs': b'helper v1\n'}, manifest=True, **bad)
            with self.assertRaisesRegex(ValueError, 'did not complete'): self.plan(self.overlay)
        with self.assertRaisesRegex(ValueError, 'did not complete'):
            self.plan(self.single('engine.mjs', b'engine v2\n', complete=False), folder='single-file-receipts-1')

    def test_apply_refuses_drift_after_review_and_leaves_no_trace(self):
        request = self.plan(self.overlay, self.single('helper.mjs', b'helper v1\n'), folder='single-file-receipts-1')
        self.assertEqual(len(request['copies']), 1)
        before = self.manifest.read_bytes()
        def clean():
            self.assertEqual(self.manifest.read_bytes(), before)
            self.assertEqual(sorted(p.name for p in self.etc.iterdir()), ['node-source-overlays.json'])
            self.assertFalse((self.evidence/'single-file-receipts-1').exists())
        (self.root/'helper.mjs').write_text('changed after review\n')
        with self.assertRaisesRegex(ValueError, 'differ from the runtime'): R.apply(self.V, request, 's')
        clean(); (self.root/'helper.mjs').write_text('helper v1\n')
        for edit in (lambda r: r['changes'].pop(), lambda r: r['changes'][0].update(sha256='0'*64),
                     lambda r: r.update(currentListSha256='0'*64), lambda r: r.update(extra=1),
                     lambda r: r['changes'][1]['evidence'].__setitem__(0, dict(r['changes'][1]['evidence'][0], sha256='1'*64)),
                     lambda r: r['copies'][0].update(sha256='2'*64)):
            changed = copy.deepcopy(request); edit(changed)
            with self.assertRaises(ValueError): R.apply(self.V, changed, 's')
            clean()
        self.assertTrue(R.apply(self.V, request, 's')['ok'])

    def test_apply_refuses_a_cited_receipt_that_does_not_accept_the_file(self):
        other = self.receipt(self.evidence/'other', {'unrelated.mjs': b'x'})
        request = self.plan(self.overlay)
        request['changes'][1]['evidence'] = [{'path': str(other), 'sha256': sha(other.read_bytes())}]
        with self.assertRaisesRegex(ValueError, 'does not accept'): R.apply(self.V, request, 's')
        self.assertEqual(json.loads(self.manifest.read_text()), self.value)

    def test_refuses_a_different_verifier(self):
        with patch.object(R, 'VERIFIER_SHA256', '0'*64), self.assertRaisesRegex(ValueError, 'verifier'): R.load_verifier()


if __name__ == '__main__': unittest.main()
