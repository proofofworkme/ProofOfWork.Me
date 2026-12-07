#!/usr/bin/python3 -I
"""Fixture tests for the pinned-backup monitor successor; nothing contacts a service."""
import copy, datetime, hashlib, importlib.util, os, tempfile, unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('pinned_backup_monitor', ROOT/'pinned_backup_monitor.py')
M = importlib.util.module_from_spec(spec); spec.loader.exec_module(M)

SUMS = ('a'*64+'  proof_indexer.dump\n'+'b'*64+'  globals.sql\n').encode()
LATEST = 'proof_indexer-20261206T031853Z.dumpset'
NOW = datetime.datetime(2026, 12, 6, 12, tzinfo=datetime.timezone.utc)
FAILED = {'role': 'node', 'ok': False, 'issues': [M.ISSUE],
          'logicalBackupRetention': dict(M.EXPECTED_FAILURE), 'historicalHeldInventory': {'ok': True}}


class PinnedBackupMonitorTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(); self.addCleanup(self.temp.cleanup)
        base = Path(self.temp.name).resolve()
        self.root = base/'logical'; self.root.mkdir(mode=0o750)
        self.policy = base/'policy.json'; self.write(self.policy, b'{"policy":1}\n', 0o600)
        self.pin = base/'pins'; self.write(self.pin, (M.PIN_NAME+'\n').encode(), 0o644)
        self.tool = base/'tool'; self.write(self.tool, b'#!/bin/sh\n', 0o755)
        (self.root/M.LOCK_NAME).write_bytes(b'')
        self.make_set(M.PIN_NAME); self.make_set(LATEST)
        self.timer = {'ActiveState': 'active', 'UnitFileState': 'enabled'}
        self.service = {'ActiveState': 'inactive'}; self.listed = []
        values = dict(POLICY_PATH=str(self.policy), POLICY_SHA256=hashlib.sha256(b'{"policy":1}\n').hexdigest(),
            PIN_FILE=str(self.pin), TOOL_PATH=str(self.tool), TOOL_SHA256=hashlib.sha256(b'#!/bin/sh\n').hexdigest(),
            BACKUP_ROOT=str(self.root), PIN_SUMS_SHA256=hashlib.sha256(SUMS).hexdigest(), OWNER_UID=os.getuid(),
            postgres_uid=os.getuid, now=lambda: NOW, catalog_readable=self.listed.append,
            unit_state=lambda unit, *names: self.timer if unit.endswith('.timer') else self.service)
        for name, value in values.items():
            patcher = patch.object(M, name, value); patcher.start(); self.addCleanup(patcher.stop)

    def write(self, path, raw, mode):
        path.write_bytes(raw); os.chmod(path, mode)

    def make_set(self, name, sums=SUMS):
        folder = self.root/name; folder.mkdir(mode=0o700)
        for member, raw in (('SHA256SUMS', sums), ('globals.sql', b'g'), ('proof_indexer.dump', b'd')):
            self.write(folder/member, raw, 0o600)
        return folder

    def refused(self, text):
        state = M.pinned_backup_state()
        self.assertFalse(state['ok']); self.assertIn(text, state['reason'])

    def test_accepts_the_named_pin_beside_one_fresh_routine_backup(self):
        state = M.pinned_backup_state()
        self.assertTrue(state['ok'], state)
        self.assertEqual((state['fixedBackupPins'], state['routineBackupCount']), ([M.PIN_NAME], 1))
        self.assertEqual(state['latestBackup'], str(self.root/LATEST))
        self.assertFalse(state['pinnedBackupFullRestoreClaimedByThisHealthRun'])
        self.assertEqual([p.parent.name for p in self.listed], [LATEST, M.PIN_NAME])

    def test_refuses_any_other_pin_file_content(self):
        for raw in (b'', b'proof_indexer-20261206T031853Z.dumpset\n', (M.PIN_NAME+'\n'+LATEST+'\n').encode(),
                    M.PIN_NAME.encode()):
            self.write(self.pin, raw, 0o644); self.refused('Evidence hash mismatch')
        self.write(self.pin, (M.PIN_NAME+'\n').encode(), 0o664); self.refused('Unsafe evidence file')
        os.chmod(self.pin, 0o600); self.refused('Pin policy mode differs')

    def test_refuses_missing_or_changed_pinned_backup(self):
        (self.root/M.PIN_NAME/'SHA256SUMS').write_bytes(SUMS.replace(b'a'*64, b'c'*64))
        self.refused('Pinned backup checksum manifest differs')
        for member in M.MEMBERS: (self.root/M.PIN_NAME/member).unlink()
        (self.root/M.PIN_NAME).rmdir(); self.refused('Pinned backup is missing')

    def test_refuses_wrong_routine_inventory(self):
        extra = self.make_set('proof_indexer-20261205T031853Z.dumpset')
        self.refused('Expected one routine backup')
        self.service = {'ActiveState': 'activating'}; self.assertTrue(M.pinned_backup_state()['ok'])
        self.service = {'ActiveState': 'inactive'}
        for member in M.MEMBERS: (extra/member).unlink()
        extra.rmdir(); (self.root/'stray').write_bytes(b''); self.refused('Unexpected logical backup root member')
        (self.root/'stray').unlink()
        for member in M.MEMBERS: (self.root/LATEST/member).unlink()
        (self.root/LATEST).rmdir(); self.refused('Expected one routine backup')

    def test_refuses_stale_backup_stopped_timer_changed_tool_or_policy(self):
        with patch.object(M, 'now', lambda: NOW+datetime.timedelta(hours=49)): self.refused('stale')
        self.timer = {'ActiveState': 'inactive', 'UnitFileState': 'enabled'}; self.refused('timer')
        self.timer = {'ActiveState': 'active', 'UnitFileState': 'enabled'}
        self.write(self.tool, b'#!/bin/sh\nfalse\n', 0o755); self.refused('Evidence hash mismatch')
        self.write(self.tool, b'#!/bin/sh\n', 0o755); self.write(self.policy, b'{}', 0o600)
        self.refused('Evidence hash mismatch')

    def test_refuses_unsafe_member_modes(self):
        os.chmod(self.root/LATEST/'proof_indexer.dump', 0o644); self.refused('Unsafe complete backup member')
        os.chmod(self.root/LATEST/'proof_indexer.dump', 0o600); os.chmod(self.root/M.PIN_NAME, 0o755)
        self.refused('Unsafe complete backup directory')

    def test_amend_replaces_only_the_exact_pin_failure(self):
        good = {'ok': True, 'policy': M.POLICY_NAME}
        fixed = M.amend(copy.deepcopy(FAILED), good)
        self.assertEqual((fixed['ok'], fixed['issues'], fixed['logicalBackupRetention']), (True, [], good))
        other = copy.deepcopy(FAILED); other['issues'].append('historical-held-path-missing-or-retirement-invalid')
        fixed = M.amend(other, good)
        self.assertEqual((fixed['ok'], fixed['issues']), (False, ['historical-held-path-missing-or-retirement-invalid']))
        bad = {'ok': False, 'policy': M.POLICY_NAME, 'reason': 'Pinned backup is missing'}
        kept = M.amend(copy.deepcopy(FAILED), bad)
        self.assertEqual((kept['ok'], kept['issues'], kept['logicalBackupRetention']), (False, [M.ISSUE], bad))

    def test_amend_passes_every_other_result_through_untouched(self):
        def never(): raise AssertionError('successor state must not run')
        for change in ({'reason': 'Expected one complete backup outside active publication'},
                       {'reason': 'Retention evidence hash mismatch'}, {'errorClass': 'OSError'}, {'extra': 1}):
            result = copy.deepcopy(FAILED); result['logicalBackupRetention'].update(change)
            self.assertEqual(M.amend(copy.deepcopy(result), never), result)
        healthy = {'role': 'node', 'ok': True, 'issues': [], 'logicalBackupRetention': {'ok': True}}
        self.assertEqual(M.amend(copy.deepcopy(healthy), never), healthy)

    def test_amend_refuses_malformed_predecessor_results(self):
        for result in ({'role': 'ui', 'ok': False, 'issues': [M.ISSUE]}, {'role': 'node', 'ok': True, 'issues': [M.ISSUE]},
                       {'role': 'node', 'ok': False, 'issues': ['x', 'x']},
                       {'role': 'node', 'ok': False, 'issues': ['x'], 'logicalBackupRetention': dict(M.EXPECTED_FAILURE)}):
            with self.assertRaises(ValueError): M.amend(result, {'ok': True})


    def run_main(self, body):
        import contextlib, io, json, sys
        script = Path(self.temp.name).resolve()/'checker-before.py'; self.write(script, body.encode(), 0o600)
        out = io.StringIO()
        with patch.object(M, 'PREVIOUS_PATH', str(script)), patch.object(sys, 'argv', ['monitor', '--role', 'node']), \
                patch.object(M, 'PREVIOUS_SHA256', hashlib.sha256(body.encode()).hexdigest()), contextlib.redirect_stdout(out):
            code = M.main()
        return code, json.loads(out.getvalue())

    def test_main_runs_the_pinned_predecessor_and_reports_the_amended_result(self):
        import sys
        if not sys.flags.isolated: self.skipTest('main requires isolated mode')
        body = 'import json\ndef main():\n    print(json.dumps(%r)); return 1\n' % (FAILED,)
        code, result = self.run_main(body)
        self.assertEqual((code, result['ok'], result['issues']), (0, True, []))
        self.assertEqual(result['logicalBackupRetention']['fixedBackupPins'], [M.PIN_NAME])
        self.write(self.pin, b'', 0o644); code, result = self.run_main(body)
        self.assertEqual((code, result['ok'], result['issues']), (1, False, [M.ISSUE]))
        code, result = self.run_main(body.replace('return 1', 'return 0'))
        self.assertEqual((code, result['issues']), (1, ['pinned-backup-monitor-evidence-invalid']))

if __name__ == '__main__': unittest.main()
