#!/usr/bin/python3 -I
"""Fixture tests for the one-file verifier helper update; nothing contacts a service."""
import importlib.util, os, tempfile, unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('amo_forward_helper_update', ROOT/'helper-update-node.py')
U = importlib.util.module_from_spec(spec); spec.loader.exec_module(U)

OLD, NEW = b'export const verifier = "old";\n', b'export const verifier = "new";\n'

class Host:
    """Minimal stand-in for the scoped controller helpers and systemd."""
    def __init__(self, root):
        self.root = root; self.calls = []; self.fail_restore = False; self.drift_on_drain = None
    def helper(self):
        return {'ROOT':self.root,'safe_read':lambda path, *a, **k: Path(path).read_bytes(),
            'states':self.states,'gateway_states':self.gateway,'drain_apps':self.drain,
            'restore_apps':self.restore,'sync':lambda path: None,
            'UNITS':('proofofwork-api.service','proofofwork-indexer-worker.service'),
            'AUTHORITY':('bitcoind.service',)}
    def states(self, units):
        return {unit:{'ActiveState':'active','MainPID':'4242','WorkingDirectory':str(self.root)} for unit in units}
    def gateway(self):
        return {'proofofwork-api-wg.socket':{'ActiveState':'active','UnitFileState':'enabled','MainPID':'0'}}
    def drain(self):
        self.calls.append('drain')
        if self.drift_on_drain is not None:
            raw, self.drift_on_drain = self.drift_on_drain, None; (self.root/U.NAME).write_bytes(raw)
    def restore(self, pins):
        self.calls.append('restore')
        if self.fail_restore: self.fail_restore = False; raise RuntimeError('start failed')

class HelperUpdateTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(); self.addCleanup(self.temp.cleanup)
        base = Path(self.temp.name).resolve()
        self.runtime = base/'runtime'; self.checkout = base/'checkout'
        for root in (self.runtime, self.checkout): (root/'server').mkdir(parents=True)
        self.target = self.runtime/U.NAME; self.target.write_bytes(OLD); os.chmod(self.target, 0o644)
        peer = self.runtime/U.PEER; peer.write_bytes(b'// api\n'); os.chmod(peer, 0o644)
        self.source = self.checkout/U.NAME; self.source.write_bytes(NEW)
        self.host = Host(self.runtime); self.journal = []; self.kept = []
        for name, value in (('SOURCE', self.source), ('node_binary', lambda pid: Path('/opt/node-test/bin/node')),
                ('syntax_check', lambda node, path: self.host.calls.append('check '+path.name))):
            patcher = patch.object(U, name, value); patcher.start(); self.addCleanup(patcher.stop)

    def run_update(self, **changes):
        request = {'beforeSha256':U.sha(OLD),'afterSha256':U.sha(NEW), **changes}
        return U.apply(self.host.helper(), request, lambda value: self.journal.append(dict(value)), self.kept.append)

    def test_replaces_only_the_helper_and_keeps_previous_bytes(self):
        receipt = self.run_update()
        self.assertTrue(receipt['complete']); self.assertFalse(receipt['restoredPrevious'])
        self.assertEqual(self.target.read_bytes(), NEW); self.assertEqual(self.kept, [OLD])
        self.assertEqual(os.stat(self.target).st_mode & 0o777, 0o644)
        self.assertEqual((self.runtime/U.PEER).read_bytes(), b'// api\n')
        self.assertEqual(self.host.calls, ['check work-amo-expanded-liquidity.mjs', 'drain', 'restore'])
        self.assertEqual(sorted(path.name for path in self.target.parent.iterdir()),
            ['proof-api.mjs', 'work-amo-expanded-liquidity.mjs'])

    def test_refuses_wrong_pins_before_any_drain(self):
        for changes in ({'beforeSha256':'0'*64}, {'afterSha256':'1'*64}, {'afterSha256':U.sha(OLD)},
                {'beforeSha256':None}):
            with self.assertRaises(ValueError): self.run_update(**changes)
        os.chmod(self.target, 0o664)
        with self.assertRaises(ValueError): self.run_update()
        self.assertEqual(self.target.read_bytes(), OLD); self.assertNotIn('drain', self.host.calls)
        self.assertEqual(self.journal, [])

    def test_failed_restart_restores_previous_bytes(self):
        self.host.fail_restore = True
        with self.assertRaises(RuntimeError): self.run_update()
        self.assertEqual(self.target.read_bytes(), OLD)
        self.assertTrue(self.journal[-1]['restoredPrevious']); self.assertFalse(self.journal[-1]['complete'])
        self.assertEqual(self.host.calls[-3:], ['restore', 'drain', 'restore'])

    def test_drift_during_drain_is_never_overwritten(self):
        self.host.drift_on_drain = b'export const verifier = "foreign";\n'
        with self.assertRaises(ValueError): self.run_update()
        self.assertEqual(self.target.read_bytes(), b'export const verifier = "foreign";\n')
        self.assertTrue(self.journal[-1].get('recoveryIncomplete')); self.assertNotIn('restore', self.host.calls)

    def test_named_engine_source_is_the_only_file_replaced(self):
        name = 'server/work-amo-v5-raw.mjs'
        engine = self.runtime/name; engine.write_bytes(b'// engine old\n'); os.chmod(engine, 0o644)
        (self.checkout/name).write_bytes(b'// engine new\n')
        receipt = self.run_update(path=name, beforeSha256=U.sha(b'// engine old\n'), afterSha256=U.sha(b'// engine new\n'))
        self.assertEqual((receipt['path'], receipt['complete']), (name, True))
        self.assertEqual(engine.read_bytes(), b'// engine new\n'); self.assertEqual(self.target.read_bytes(), OLD)
        self.assertEqual(self.kept, [b'// engine old\n'])
        self.assertEqual(self.host.calls, ['check work-amo-v5-raw.mjs', 'drain', 'restore'])

    def test_named_browse_snapshot_source_is_the_only_file_replaced(self):
        name = 'server/amo-browse-snapshot.mjs'
        store = self.runtime/name; store.write_bytes(b'// browse old\n'); os.chmod(store, 0o644)
        (self.checkout/name).write_bytes(b'// browse new\n')
        receipt = self.run_update(path=name, beforeSha256=U.sha(b'// browse old\n'), afterSha256=U.sha(b'// browse new\n'))
        self.assertEqual((receipt['path'], receipt['complete']), (name, True))
        self.assertEqual(store.read_bytes(), b'// browse new\n'); self.assertEqual(self.target.read_bytes(), OLD)
        self.assertEqual(self.kept, [b'// browse old\n'])
        self.assertEqual(self.host.calls, ['check amo-browse-snapshot.mjs', 'drain', 'restore'])

    def test_unlisted_source_is_refused_before_any_read_or_drain(self):
        for name in ('server/proof-api.mjs', 'scripts/backfill-proof-indexer.mjs', '../etc/passwd', ''):
            with self.assertRaises(ValueError): self.run_update(path=name)
        self.assertEqual(self.host.calls, []); self.assertEqual(self.journal, [])

    def test_private_outputs_refuse_existing_or_shared_paths(self):
        private = Path(self.temp.name).resolve()/'receipts'; private.mkdir(mode=0o700)
        if os.geteuid() != 0:
            with self.assertRaises(ValueError): U.private_outputs(private/'receipt.json')
            return
        journal, keep = U.private_outputs(private/'receipt.json'); keep(OLD); journal({'ok': True})
        self.assertEqual((private/'receipt.json.previous.mjs').read_bytes(), OLD)
        with self.assertRaises(ValueError): U.private_outputs(private/'receipt.json')

if __name__ == '__main__': unittest.main()
