#!/usr/bin/python3 -I
"""Fixture tests for the expanded-liquidity settings switch; nothing contacts a service."""
import importlib.util, json, os, shlex, tempfile, unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('amo_forward_settings', ROOT/'settings-node.py')
S = importlib.util.module_from_spec(spec); spec.loader.exec_module(S)

PINS = {'txid':'aa'*32,'blockHeight':978900,'blockHash':'bb'*32,'blockTransactionIndex':7,'protocolVout':1,
    'recordOrdinal':0,'registryPaymentVout':0,'firstEligibleBlockOffset':36,'firstEligibleTransactionIndex':0}

class Host:
    """Minimal stand-in for the scoped controller helpers and systemd."""
    def __init__(self, test):
        self.test = test; self.calls = []; self.environment = {}; self.fail_restore = False
        self.extra_source = None
    def helper(self):
        return {'safe_read':self.safe_read,'ctl':self.ctl,'states':self.states,'gateway_states':self.gateway,
            'drain_apps':lambda: self.calls.append('drain'),'restore_apps':self.restore,
            'sync':lambda path: None,'UNITS':(S.API,'proofofwork-indexer-worker.service'),
            'AUTHORITY':('bitcoind.service',),'LOCK':None}
    def safe_read(self, path, limit=0, absent=False):
        if not os.path.lexists(path):
            if absent: return None
            raise FileNotFoundError(path)
        return Path(path).read_bytes()
    def ctl(self, *argv):
        self.calls.append(' '.join(argv))
        if argv[0] == 'show-environment': return 'LANG=C'
        if argv[0] == 'show':
            key = argv[-1]
            if key == 'FragmentPath': return str(self.test.fragment)
            if key == 'DropInPaths':
                names = [str(S.DROPIN)] if os.path.lexists(S.DROPIN) else []
                return shlex.join(names + ([str(self.extra_source)] if self.extra_source else []))
            return ''
        return ''
    def states(self, units):
        return {unit:{'ActiveState':'active','MainPID':'4242','WorkingDirectory':'/opt/proofofwork-api'} for unit in units}
    def gateway(self):
        return {'proofofwork-api-wg.socket':{'ActiveState':'active','UnitFileState':'enabled','MainPID':'0'}}
    def restore(self, pins):
        self.calls.append('restore')
        if self.fail_restore: self.fail_restore = False; raise RuntimeError('start failed')
        # A restart makes the process see whatever the drop-in now holds.
        raw = self.safe_read(S.DROPIN, absent=True)
        self.environment = S.expected_environment(S.parse(raw)) if raw else {}

class SettingsTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(); self.addCleanup(self.temp.cleanup)
        self.dropin = Path(self.temp.name).resolve()/'zzzzzzzz-work-amo-expanded-liquidity.conf'
        self.fragment = Path(self.temp.name).resolve()/'proofofwork-api.service'
        self.fragment.write_text('[Service]\nExecStart=/opt/node/bin/node server/proof-api.mjs\n')
        self.host = Host(self); self.journal = []
        for target, value in (('DROPIN', self.dropin),):
            patcher = patch.object(S, target, value); patcher.start(); self.addCleanup(patcher.stop)
        patcher = patch.object(S, 'process_environment', lambda pid: dict(self.host.environment))
        patcher.start(); self.addCleanup(patcher.stop)
        patcher = patch.object(S, 'read_current', self.read_current); patcher.start(); self.addCleanup(patcher.stop)
        patcher = patch.object(S, 'publish', self.publish); patcher.start(); self.addCleanup(patcher.stop)

    def read_current(self, h):
        raw = h['safe_read'](S.DROPIN, 65536, absent=True)
        return (None, None) if raw is None else (S.parse(raw), S.sha(raw))

    def publish(self, h, state):
        if state is None: S.DROPIN.unlink()
        else: S.DROPIN.write_bytes(S.render(state['pins'], state['enabled']))

    def run_operation(self, operation, pins=None):
        current = S.sha(self.dropin.read_bytes()) if self.dropin.exists() else None
        return S.apply(self.host.helper(), {'operation':operation,'pins':pins,'expectedCurrentSha256':current},
            self.journal.append)

    def test_rendered_drop_in_survives_systemd_style_quoting_and_round_trips(self):
        raw = S.render(PINS, False); lines = raw.decode().splitlines()
        self.assertEqual(lines[0], '[Service]')
        name, value = shlex.split(lines[1].split('=', 1)[1])[0].split('=', 1)
        self.assertEqual(name, S.PINS); self.assertEqual(json.loads(value), PINS)
        self.assertEqual(lines[2], 'Environment='+S.SWITCH+'=0')
        self.assertEqual(S.parse(raw), {'pins':PINS,'enabled':False})
        self.assertEqual(S.parse(S.render(PINS, True))['enabled'], True)

    def test_pins_refuse_the_retired_carrier_short_delays_and_extra_fields(self):
        for change in ({'txid':S.RETIRED_TXID},{'firstEligibleBlockOffset':1},{'recordOrdinal':1},
                {'registryPaymentVout':1},{'blockTransactionIndex':0},{'blockHash':'zz'},{'blockHeight':'978900'}):
            with self.assertRaises(ValueError): S.exact_pins({**PINS, **change})
        with self.assertRaises(ValueError): S.exact_pins({**PINS, 'extra':1})
        with self.assertRaises(ValueError): S.exact_pins({key:PINS[key] for key in PINS if key != 'recordOrdinal'})

    def test_foreign_or_edited_drop_in_is_refused(self):
        for raw in (b'[Service]\nEnvironment=OTHER=1\n', S.render(PINS, False)+b'Environment=X=1\n',
                S.render(PINS, False).replace(b'=0\n', b'=2\n')):
            with self.assertRaisesRegex(ValueError, 'foreign or changed'): S.parse(raw)

    def test_full_sequence_sets_pins_disabled_then_opens_and_closes_the_gate(self):
        receipt = self.run_operation('set-declaration', PINS)
        self.assertTrue(receipt['complete']); self.assertEqual(S.parse(self.dropin.read_bytes()), {'pins':PINS,'enabled':False})
        self.assertEqual(self.host.environment[S.SWITCH], '0')
        self.assertLess(self.host.calls.index('drain'), self.host.calls.index('daemon-reload'))
        self.assertLess(self.host.calls.index('daemon-reload'), self.host.calls.index('restore'))
        self.run_operation('enable-writes'); self.assertEqual(self.host.environment[S.SWITCH], '1')
        with self.assertRaisesRegex(ValueError, 'Disable writes before clearing'): self.run_operation('clear')
        self.run_operation('disable-writes'); self.assertEqual(self.host.environment[S.SWITCH], '0')
        self.run_operation('clear'); self.assertFalse(self.dropin.exists()); self.assertEqual(self.host.environment, {})

    def test_wrong_order_and_stale_review_are_refused_before_any_drain(self):
        with self.assertRaisesRegex(ValueError, 'No owned declaration'): self.run_operation('enable-writes')
        self.run_operation('set-declaration', PINS); self.host.calls.clear()
        with self.assertRaisesRegex(ValueError, 'already set'): self.run_operation('set-declaration', PINS)
        with self.assertRaisesRegex(ValueError, 'already in that state'): self.run_operation('disable-writes')
        with self.assertRaisesRegex(ValueError, 'only to set-declaration'): self.run_operation('enable-writes', PINS)
        with self.assertRaisesRegex(ValueError, 'differs from the reviewed state'):
            S.apply(self.host.helper(), {'operation':'enable-writes','expectedCurrentSha256':'0'*64}, self.journal.append)
        self.assertNotIn('drain', self.host.calls)

    def test_another_source_defining_the_settings_is_refused(self):
        other = Path(self.temp.name)/'other.conf'; other.write_text('[Service]\nEnvironment='+S.SWITCH+'=1\n')
        self.host.extra_source = other
        with self.assertRaisesRegex(ValueError, 'Foreign expanded-liquidity setting'):
            self.run_operation('set-declaration', PINS)
        self.assertFalse(self.dropin.exists()); self.assertNotIn('drain', self.host.calls)

    def test_failed_restart_restores_the_previous_settings(self):
        self.host.fail_restore = True
        with self.assertRaises(RuntimeError): self.run_operation('set-declaration', PINS)
        self.assertFalse(self.dropin.exists()); self.assertEqual(self.host.environment, {})
        self.assertTrue(self.journal[-1]['restoredPrevious']); self.assertFalse(self.journal[-1]['complete'])
        self.run_operation('set-declaration', PINS); self.host.fail_restore = True
        with self.assertRaises(RuntimeError): self.run_operation('enable-writes')
        self.assertEqual(S.parse(self.dropin.read_bytes())['enabled'], False)
        self.assertEqual(self.host.environment[S.SWITCH], '0')

    def test_process_that_did_not_take_the_settings_fails_and_rolls_back(self):
        real = self.host.restore
        def stale(pins):
            real(pins)
            if os.path.lexists(S.DROPIN) and not getattr(self, 'recovered', False):
                self.recovered = True; self.host.environment = {}
        self.host.restore = stale
        h = self.host.helper(); h['restore_apps'] = stale
        with self.assertRaisesRegex(ValueError, 'Effective API settings differ'):
            S.apply(h, {'operation':'set-declaration','pins':PINS,'expectedCurrentSha256':None}, self.journal.append)
        self.assertFalse(self.dropin.exists()); self.assertTrue(self.journal[-1]['restoredPrevious'])

if __name__ == '__main__': unittest.main()
