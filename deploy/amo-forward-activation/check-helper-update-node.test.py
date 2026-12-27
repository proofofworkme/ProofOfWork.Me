#!/usr/bin/python3 -I
"""Fixture tests for the one-file verifier helper update; nothing contacts a service."""
import importlib.util, os, subprocess, tempfile, unittest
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

    def test_named_database_pool_source_is_the_only_file_replaced(self):
        name = 'server/db/postgres.mjs'
        store = self.runtime/name; store.parent.mkdir(exist_ok=True)
        store.write_bytes(b'// pool old\n'); os.chmod(store, 0o644)
        (self.checkout/name).parent.mkdir(exist_ok=True); (self.checkout/name).write_bytes(b'// pool new\n')
        receipt = self.run_update(path=name, beforeSha256=U.sha(b'// pool old\n'), afterSha256=U.sha(b'// pool new\n'))
        self.assertEqual((receipt['path'], receipt['complete']), (name, True))
        self.assertEqual(store.read_bytes(), b'// pool new\n'); self.assertEqual(self.target.read_bytes(), OLD)
        self.assertEqual(self.kept, [b'// pool old\n'])
        self.assertEqual(self.host.calls, ['check postgres.mjs', 'drain', 'restore'])

    def test_named_canonical_order_source_is_the_only_file_replaced(self):
        name = 'server/canonical-order.mjs'
        order = self.runtime/name; order.write_bytes(b'// order old\n'); os.chmod(order, 0o644)
        (self.checkout/name).write_bytes(b'// order new\n')
        receipt = self.run_update(path=name, beforeSha256=U.sha(b'// order old\n'), afterSha256=U.sha(b'// order new\n'))
        self.assertEqual((receipt['path'], receipt['complete']), (name, True))
        self.assertEqual(order.read_bytes(), b'// order new\n'); self.assertEqual(self.target.read_bytes(), OLD)
        self.assertEqual(self.kept, [b'// order old\n'])
        self.assertEqual(self.host.calls, ['check canonical-order.mjs', 'drain', 'restore'])

    def test_named_batch_reader_sources_are_each_the_only_file_replaced(self):
        for name in ('server/db/work-batch-reader.mjs', 'server/db/work-mail-batch-reader.mjs'):
            with self.subTest(name=name):
                self.host.calls.clear(); self.kept.clear()
                store = self.runtime/name; store.parent.mkdir(exist_ok=True)
                store.write_bytes(b'// batch old\n'); os.chmod(store, 0o644)
                (self.checkout/name).parent.mkdir(exist_ok=True); (self.checkout/name).write_bytes(b'// batch new\n')
                receipt = self.run_update(path=name, beforeSha256=U.sha(b'// batch old\n'),
                    afterSha256=U.sha(b'// batch new\n'))
                self.assertEqual((receipt['path'], receipt['complete']), (name, True))
                self.assertEqual(store.read_bytes(), b'// batch new\n'); self.assertEqual(self.target.read_bytes(), OLD)
                self.assertEqual(self.kept, [b'// batch old\n'])
                self.assertEqual(self.host.calls, ['check '+Path(name).name, 'drain', 'restore'])

    def test_named_observer_source_is_the_only_file_replaced(self):
        name = 'server/wallet-read-observation.mjs'
        observer = self.runtime/name; observer.write_bytes(b'// observer old\n'); os.chmod(observer, 0o644)
        (self.checkout/name).write_bytes(b'// observer new\n')
        receipt = self.run_update(path=name, beforeSha256=U.sha(b'// observer old\n'),
            afterSha256=U.sha(b'// observer new\n'))
        self.assertEqual((receipt['path'], receipt['complete']), (name, True))
        self.assertEqual(observer.read_bytes(), b'// observer new\n'); self.assertEqual(self.target.read_bytes(), OLD)
        self.assertEqual(self.kept, [b'// observer old\n'])
        self.assertEqual(self.host.calls, ['check wallet-read-observation.mjs', 'drain', 'restore'])

    def test_observer_source_is_not_an_overlay_merge(self):
        with self.assertRaises(ValueError):
            self.run_update(path='server/wallet-read-observation.mjs', baseCommit='0'*40, targetCommit='1'*40)
        self.assertEqual(self.host.calls, []); self.assertEqual(self.journal, [])

    def test_named_response_source_is_the_only_file_replaced(self):
        name = 'server/http/responses.mjs'
        (self.runtime/'server/http').mkdir(); (self.checkout/'server/http').mkdir()
        responses = self.runtime/name; responses.write_bytes(b'// responses old\n'); os.chmod(responses, 0o644)
        (self.checkout/name).write_bytes(b'// responses new\n')
        receipt = self.run_update(path=name, beforeSha256=U.sha(b'// responses old\n'),
            afterSha256=U.sha(b'// responses new\n'))
        self.assertEqual((receipt['path'], receipt['complete']), (name, True))
        self.assertEqual(responses.read_bytes(), b'// responses new\n'); self.assertEqual(self.target.read_bytes(), OLD)
        self.assertEqual((self.runtime/U.PEER).read_bytes(), b'// api\n')
        self.assertEqual(self.kept, [b'// responses old\n'])
        self.assertEqual(self.host.calls, ['check responses.mjs', 'drain', 'restore'])

    def test_response_source_is_not_an_overlay_merge(self):
        with self.assertRaises(ValueError):
            self.run_update(path='server/http/responses.mjs', baseCommit='0'*40, targetCommit='1'*40)
        self.assertEqual(self.host.calls, []); self.assertEqual(self.journal, [])

    def test_unlisted_source_is_refused_before_any_read_or_drain(self):
        self.assertIn('scripts/run-proof-indexer-worker.mjs', U.OVERLAY_NAMES)
        for name in ('server/proof-api.mjs', 'scripts/backfill-proof-indexer.mjs', 'scripts/run-proof-indexer-worker.mjs', '../etc/passwd', '',
                'server/db/proof-index-reader.mjs', 'server/db/expanded-batch-parent.mjs'):
            with self.assertRaises(ValueError): self.run_update(path=name)
        self.assertEqual(self.host.calls, []); self.assertEqual(self.journal, [])

    def commit_source(self, name, raw, message):
        git = lambda *args: subprocess.run(['/usr/bin/git', '-C', str(self.checkout), '-c', 'user.name=t',
            '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', *args], check=True,
            capture_output=True, env=U.GIT_ENV).stdout.decode().strip()
        if not (self.checkout/'.git').exists(): git('init', '-q')
        source = self.checkout/name; source.parent.mkdir(exist_ok=True)
        source.write_bytes(raw); git('add', '-A'); git('commit', '-q', '-m', message)
        return git('rev-parse', 'HEAD')

    def overlay_fixture(self):
        lines = ['// line %d\n' % n for n in range(40)]
        base = ''.join(lines).encode()
        target = ''.join(lines[:30] + ['// committed change\n'] + lines[30:]).encode()
        installed = ''.join(lines[:5] + ['// production overlay\n'] + lines[5:]).encode()
        merged = ''.join(lines[:5] + ['// production overlay\n'] + lines[5:30] + ['// committed change\n']
            + lines[30:]).encode()
        commits = self.commit_source(U.PEER, base, 'base'), self.commit_source(U.PEER, target, 'target')
        (self.runtime/U.PEER).write_bytes(installed)
        work = Path(self.temp.name).resolve()/'work'; work.mkdir(mode=0o700)
        return installed, merged, commits, work

    def test_overlay_source_receives_only_the_committed_change(self):
        installed, merged, (base, target), work = self.overlay_fixture()
        receipt = U.apply(self.host.helper(), {'path': U.PEER, 'baseCommit': base, 'targetCommit': target,
            'beforeSha256': U.sha(installed), 'afterSha256': U.sha(merged)},
            lambda value: self.journal.append(dict(value)), self.kept.append, work)
        self.assertTrue(receipt['complete'])
        self.assertEqual((receipt['mergeBaseCommit'], receipt['mergeTargetCommit']), (base, target))
        self.assertEqual((self.runtime/U.PEER).read_bytes(), merged); self.assertIn(b'production overlay', merged)
        self.assertEqual(self.kept, [installed]); self.assertEqual(self.target.read_bytes(), OLD)
        self.assertEqual(self.host.calls, ['check candidate.mjs', 'drain', 'restore'])

    def test_index_reader_merge_applies_and_reverses_without_replacing_overlay(self):
        name = 'server/db/proof-index-reader.mjs'
        original = b'export const overlay = "committed";\n' + b'\n' * 10 + b'export const narrow = false;\n'
        changed = original.replace(b'narrow = false', b'narrow = true')
        installed = original.replace(b'"committed"', b'"production"')
        merged = changed.replace(b'"committed"', b'"production"')
        base = self.commit_source(name, original, 'reader base')
        target = self.commit_source(name, changed, 'Wallet display')
        reverse = self.commit_source(name, original, 'reverse Wallet display')

        reader = self.runtime/name
        reader.parent.mkdir()
        reader.write_bytes(installed)
        os.chmod(reader, 0o640)
        peer = self.runtime/U.PEER
        os.chmod(peer, 0o640)
        metadata = U.owner_mode(reader)

        with self.assertRaisesRegex(ValueError, 'Source is not a reviewed one-file update'):
            self.run_update(path=name, beforeSha256=U.sha(installed), afterSha256=U.sha(original))
        self.assertEqual(reader.read_bytes(), installed)
        self.assertEqual((self.host.calls, self.journal, self.kept), ([], [], []))

        for label, older, newer, before, after in (
                ('forward', base, target, installed, merged), ('reverse', target, reverse, merged, installed)):
            with self.subTest(label=label):
                work = Path(self.temp.name)/label
                work.mkdir(mode=0o700)
                receipt = U.apply(self.host.helper(), {'path': name, 'baseCommit': older, 'targetCommit': newer,
                    'beforeSha256': U.sha(before), 'afterSha256': U.sha(after)},
                    lambda value: self.journal.append(dict(value)), self.kept.append, work)
                self.assertEqual(reader.read_bytes(), after)
                self.assertEqual(U.owner_mode(reader), metadata)
                self.assertEqual(self.kept[-1], before)
                self.assertEqual((receipt['mergeBaseCommit'], receipt['mergeTargetCommit']), (older, newer))
                self.assertTrue(receipt['complete'])

        self.assertEqual(self.kept, [installed, merged])
        self.assertEqual(peer.read_bytes(), b'// api\n')
        self.assertEqual(self.target.read_bytes(), OLD)
        self.assertEqual(self.host.calls, ['check candidate.mjs', 'drain', 'restore'] * 2)

    def test_overlay_merge_refuses_before_any_drain(self):
        installed, merged, (base, target), work = self.overlay_fixture()
        good = {'path': U.PEER, 'baseCommit': base, 'targetCommit': target,
            'beforeSha256': U.sha(installed), 'afterSha256': U.sha(merged)}
        conflicted = installed.replace(b'// line 29\n', b'// line 29 changed in production\n')
        cases = [dict(good, afterSha256='2'*64), dict(good, beforeSha256='3'*64),
            dict(good, baseCommit=target, targetCommit=base), dict(good, baseCommit=base, targetCommit=base),
            dict(good, baseCommit='4'*40), dict(good, targetCommit='HEAD'),
            {key: value for key, value in good.items() if key != 'baseCommit'},
            dict(good, path=U.NAME), dict(good, path='server/work-amo-v5-raw.mjs')]
        for number, request in enumerate(cases):
            fresh = work/('case-%d' % number); fresh.mkdir(mode=0o700)
            with self.assertRaises(ValueError, msg=str(number)):
                U.apply(self.host.helper(), request, self.journal.append, self.kept.append, fresh)
        (self.runtime/U.PEER).write_bytes(conflicted)
        with self.assertRaises(ValueError):
            U.apply(self.host.helper(), dict(good, beforeSha256=U.sha(conflicted)), self.journal.append,
                self.kept.append, work)
        self.assertEqual((self.runtime/U.PEER).read_bytes(), conflicted)
        self.assertEqual(self.host.calls, []); self.assertEqual(self.journal, []); self.assertEqual(self.kept, [])

    def test_private_outputs_refuse_existing_or_shared_paths(self):
        private = Path(self.temp.name).resolve()/'receipts'; private.mkdir(mode=0o700)
        if os.geteuid() != 0:
            with self.assertRaises(ValueError): U.private_outputs(private/'receipt.json')
            return
        journal, keep = U.private_outputs(private/'receipt.json'); keep(OLD); journal({'ok': True})
        self.assertEqual((private/'receipt.json.previous.mjs').read_bytes(), OLD)
        with self.assertRaises(ValueError): U.private_outputs(private/'receipt.json')

    def new_file(self):
        name = U.NEW_NAMES[0]; fresh = self.checkout/name; fresh.write_bytes(NEW)
        patcher = patch.object(U, 'SOURCE', self.checkout/U.NAME); patcher.start(); self.addCleanup(patcher.stop)
        return name, self.runtime/name

    def run_create(self, name, **changes):
        request = {'create':True, 'path':name, 'afterSha256':U.sha(NEW), **changes}
        return U.create(self.host.helper(), request, lambda value: self.journal.append(dict(value)))

    def test_creates_only_the_listed_new_source_without_a_restart(self):
        name, target = self.new_file()
        receipt = self.run_create(name)
        self.assertTrue(receipt['complete'] and receipt['created']); self.assertFalse(receipt['removedCreated'])
        self.assertEqual(target.read_bytes(), NEW); self.assertEqual(os.stat(target).st_mode & 0o777, 0o644)
        self.assertEqual(os.stat(target).st_nlink, 1); self.assertEqual(self.target.read_bytes(), OLD)
        self.assertEqual(self.host.calls, ['check '+Path(name).name])
        self.assertEqual(sorted(path.name for path in target.parent.iterdir()),
            sorted(['proof-api.mjs', 'work-amo-expanded-liquidity.mjs', Path(name).name]))

    def test_create_never_overwrites_and_refuses_unlisted_or_unpinned_sources(self):
        name, target = self.new_file()
        for changes in ({'afterSha256':'1'*64}, {'afterSha256':None}):
            with self.assertRaises(ValueError): self.run_create(name, **changes)
        for other in (U.NAME, U.PEER, 'server/other.mjs', '../'+name, None):
            with self.assertRaises(ValueError): self.run_create(other)
        target.write_bytes(b'// already here\n')
        with self.assertRaises(ValueError): self.run_create(name)
        self.assertEqual(target.read_bytes(), b'// already here\n')
        target.unlink(); target.symlink_to(self.target)
        with self.assertRaises(ValueError): self.run_create(name)
        self.assertEqual(self.target.read_bytes(), OLD)
        self.assertEqual(self.journal, []); self.assertEqual(self.host.calls, [])

    def test_each_boost_tweet_source_is_created_alone_and_never_replaced_or_merged(self):
        names = ('server/boost-tweet.mjs', 'server/boost-tweet-hide-list.mjs', 'server/boost-tweet-hides.mjs',
            'server/boost-tweet-preview.mjs')
        self.assertEqual(U.NEW_NAMES[1:5], names)
        patcher = patch.object(U, 'SOURCE', self.checkout/U.NAME); patcher.start(); self.addCleanup(patcher.stop)
        made = []
        for name in names:
            self.assertNotIn(name, U.NAMES + U.OVERLAY_NAMES)
            (self.checkout/name).write_bytes(NEW)
            receipt = self.run_create(name); made.append(Path(name).name)
            self.assertTrue(receipt['complete'] and receipt['created'])
            self.assertEqual((self.runtime/name).read_bytes(), NEW)
            self.assertEqual(sorted(path.name for path in (self.runtime/name).parent.iterdir()),
                sorted(['proof-api.mjs', 'work-amo-expanded-liquidity.mjs', *made]))
            # Once present it can be neither created again nor replaced or merged by this controller.
            with self.assertRaises(ValueError): self.run_create(name)
            for extra in ({}, {'baseCommit':'1'*40, 'targetCommit':'2'*40}):
                with self.assertRaises(ValueError):
                    U.apply(self.host.helper(), {'path':name, 'beforeSha256':U.sha(NEW), 'afterSha256':U.sha(OLD), **extra},
                        lambda value: self.journal.append(dict(value)), lambda raw: None, self.checkout)
            self.assertEqual((self.runtime/name).read_bytes(), NEW)
        self.assertEqual(self.target.read_bytes(), OLD)
        self.assertEqual(self.host.calls, ['check '+name for name in made])

    def test_summary_serve_source_is_created_alone_and_never_replaced_or_merged(self):
        name = 'server/summary-serve-while-refreshing.mjs'
        self.assertEqual(U.NEW_NAMES[5:], (name,))
        self.assertNotIn(name, U.NAMES + U.OVERLAY_NAMES)
        patcher = patch.object(U, 'SOURCE', self.checkout/U.NAME); patcher.start(); self.addCleanup(patcher.stop)
        (self.checkout/name).write_bytes(NEW)
        receipt = self.run_create(name)
        self.assertTrue(receipt['complete'] and receipt['created'])
        self.assertEqual((self.runtime/name).read_bytes(), NEW)
        self.assertEqual(sorted(path.name for path in (self.runtime/name).parent.iterdir()),
            sorted(['proof-api.mjs', 'work-amo-expanded-liquidity.mjs', Path(name).name]))
        # Once present it can be neither created again nor replaced or merged by this controller.
        with self.assertRaises(ValueError): self.run_create(name)
        for extra in ({}, {'baseCommit':'1'*40, 'targetCommit':'2'*40}):
            with self.assertRaises(ValueError):
                U.apply(self.host.helper(), {'path':name, 'beforeSha256':U.sha(NEW), 'afterSha256':U.sha(OLD), **extra},
                    lambda value: self.journal.append(dict(value)), lambda raw: None, self.checkout)
        self.assertEqual((self.runtime/name).read_bytes(), NEW)
        self.assertEqual(self.target.read_bytes(), OLD)
        # Creating it restarts nothing: the only host call is the syntax check of the new file.
        self.assertEqual(self.host.calls, ['check '+Path(name).name])

    def test_failed_create_removes_only_the_file_it_made(self):
        name, target = self.new_file()
        states = self.host.states; seen = []
        def moved(units):
            seen.append(1); rows = states(units)
            if len(seen) > 1: rows = {unit:{**row, 'MainPID':'9'} for unit, row in rows.items()}
            return rows
        self.host.states = moved
        with self.assertRaises(ValueError): self.run_create(name)
        self.assertFalse(os.path.lexists(target)); self.assertTrue(self.journal[-1]['removedCreated'])
        self.assertFalse(self.journal[-1]['complete'])
        self.assertEqual(sorted(path.name for path in target.parent.iterdir()),
            ['proof-api.mjs', 'work-amo-expanded-liquidity.mjs'])

if __name__ == '__main__': unittest.main()
