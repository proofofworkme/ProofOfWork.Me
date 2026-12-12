#!/usr/bin/env python3
"""Synthetic pure proof tests, not production or native filesystem qualification."""
import base64
import copy
import importlib.util
from pathlib import Path
from types import SimpleNamespace
import unittest
from unittest.mock import patch

def load(name, filename):
    spec = importlib.util.spec_from_file_location(name, Path(__file__).with_name(filename))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module

B = load('bridge_tested', 'publication_completion_bridge.py')
R = load('receipt_tested', 'retirement_receipt.py')
L = load('runtime_tested', 'lifecycle_remote.py')

class BridgeTests(unittest.TestCase):
    def setUp(self):
        self.original = copy.deepcopy(B.PIN)
        pkg = B.BASE + '/cleanup-evidence/ui-lifecycle-tools-' + B.PIN['package']
        prior_config = {'controller': {'path': '/original/controller.py', 'sha256': 'a'*64}, 'policy': 'unchanged'}
        B.PIN['priorConfig'] = B.sha(B.encoded(prior_config))
        prior_pair = {'current': B.PIN['previous'], 'previous': B.PIN['third']}
        old = {'revision': B.PIN['priorRevision'], 'configSha256': B.PIN['priorConfig'],
               'status': 'complete', 'pending': None, 'activePhase': None,
               'completedContext': {'pair': prior_pair}, 'index': {'path': '/original/index', 'sha256': 'b'*64},
               'lastIntent': {'path': '/original/intent'}, 'lastCompleted': {'cycleId': 'original'},
               'lastUpgrade': {'prior': 'preserved'}, 'lastPayloadRetirement': {'proof': 'preserved'}}
        B.PIN['priorState'] = B.sha(B.encoded(old))
        config = {'package': {'path': pkg, 'sha256': B.PIN['package']},
                  'controller': {'path': pkg + '/deploy/ui-retention/lifecycle_remote.py', 'sha256': B.PIN['controller']},
                  'policy': 'unchanged'}
        B.PIN['config'] = B.sha(B.encoded(config))
        journal = B.BASE + '/cleanup-evidence/ui-lifecycle-upgrade-' + B.PIN['package']
        upgrade = {'preservedPublication': B.PIN['release'], 'priorConfigSha256': B.PIN['priorConfig'],
                   'priorStateSha256': B.PIN['priorState'], 'supersededCycleId': None,
                   'intentPath': journal+'/intent.json', 'completionPath': journal+'/completed.json',
                   'statusVerificationPath': journal+'/verified.json', 'intentSha256': 'c'*64}
        state = dict(old, configSha256=B.PIN['config'], revision=317, status='retention-incomplete', lastUpgrade=upgrade)
        forecast = {'releaseId': B.PIN['release'], 'previousPair': prior_pair, 'stateSha256': B.PIN['priorState'],
                    'index': old['index'], 'wouldRetire': B.approved_paths()}
        native = {'releaseId': B.PIN['release'], 'publicationAttempt': 'initial', 'commit': 'd'*40, 'tree': 'e'*40,
                  'retentionLifecycle': {'config': {'path': B.CONFIG_PATH, 'sha256': B.PIN['priorConfig']},
                                         'controller': prior_config['controller'], 'pair': prior_pair},
                  'privateStageRetention': forecast}
        terminal = {'releaseId': B.PIN['release'], 'attempt': 'initial', 'commit': 'd'*40, 'tree': 'e'*40,
                    'exitCode': 0, 'failure': None, 'planSha256': B.sha(B.encoded(native)), 'privateStageRetention': forecast}
        https = {'releaseId': B.PIN['release'], 'ok': True}
        def envelope(value, path):
            raw = B.encoded(value)
            return {'base64': base64.b64encode(raw).decode(), 'path': path, 'sha256': B.sha(raw)}
        pub = envelope(terminal, '/var/tmp/proofofwork-deploy/recovery-publish-'+B.PIN['release']+'-initial/receipt.json')
        hp = envelope(https, B.BASE+'/cleanup-evidence/ui-https-'+B.PIN['release']+'.json')
        B.PIN['publication'], B.PIN['https'] = pub['sha256'], hp['sha256']
        edge = {'priorConfig': prior_config, 'priorConfigSha256': B.PIN['priorConfig'], 'priorState': old,
                'proof': {'publication': pub, 'https': hp, 'context': {'pair': {'current': B.PIN['release'], 'previous': B.PIN['previous']}},
                          'retentionComplete': False, 'deletionPerformed': False, 'publicationPerformed': False}}
        self.args = {'state': state, 'state_sha': B.sha(B.encoded(state)), 'config': config, 'config_sha': B.PIN['config'],
                     'native_plan': native, 'rule': {'releasePlanSha256': terminal['planSha256'],
                                                    'publicationReceiptSha256': B.PIN['publication'], 'forecast': forecast}, 'edge': edge}
    def tearDown(self):
        B.PIN.clear(); B.PIN.update(self.original)
    def verify(self, args=None):
        return B.verify_bridge(**(args or self.args))
    def reject(self, mutation, update_state_hash=False):
        args = copy.deepcopy(self.args); mutation(args)
        if update_state_hash: args['state_sha'] = B.sha(B.encoded(args['state']))
        with self.assertRaises((ValueError, KeyError, TypeError)):
            self.verify(args)
    def test_exact_sealed_edge_preserves_all_inputs(self):
        before = copy.deepcopy(self.args); result = self.verify()
        self.assertEqual(self.args, before)
        self.assertTrue(result['stateEquivalenceVerified'])
        self.assertTrue(result['originalForecastPreserved'])
        self.assertFalse(result['deletionPerformed'])
        self.assertEqual(result['approvedPaths'], B.approved_paths())
    def test_config_package_controller_mismatch_refused(self):
        self.reject(lambda a: a.update(config_sha='f'*64))
        self.reject(lambda a: a['config']['package'].update(sha256='f'*64))
        self.reject(lambda a: a['config']['controller'].update(sha256='f'*64))
        self.reject(lambda a: a['native_plan']['retentionLifecycle']['config'].update(sha256='f'*64))
    def test_evolved_or_rebound_state_refused(self):
        self.reject(lambda a: a.update(state_sha='f'*64))
        for field, value in [('revision',318),('pending',{}),('activePhase',{}),('status','complete'),
                             ('lastIntent',{}),('lastPayloadRetirement',{}),('lastCompleted',{}),('unexpected',True)]:
            self.reject(lambda a, f=field,v=value: a['state'].__setitem__(f,v), True)
        self.reject(lambda a: a['state']['lastUpgrade'].update(priorStateSha256='f'*64), True)
        self.reject(lambda a: a['state']['lastUpgrade'].update(preservedPublication='other'), True)
    def test_receipt_bytes_bindings_and_native_plan_hash_refused(self):
        for key in ['publication','https']:
            self.reject(lambda a,k=key: a['edge']['proof'][k].update(base64=base64.b64encode(b'{}').decode()))
            self.reject(lambda a,k=key: a['edge']['proof'][k].update(path='/wrong/receipt'))
            self.reject(lambda a,k=key: a['edge']['proof'][k].update(sha256='f'*64))
        self.reject(lambda a: a['rule'].update(releasePlanSha256='f'*64))
        self.reject(lambda a: a['rule'].update(publicationReceiptSha256='f'*64))
        self.reject(lambda a: a['native_plan'].update(commit='f'*40))
    def test_missing_extra_reordered_or_different_paths_refused(self):
        for paths in [B.approved_paths()[:-1],B.approved_paths()+['/extra'],list(reversed(B.approved_paths())),['/wrong']]:
            self.reject(lambda a,p=paths: a['native_plan']['privateStageRetention'].update(wouldRetire=p))
    def test_index_and_original_evidence_refused(self):
        self.reject(lambda a: a['state'].update(index={'path':'/wrong'}), True)
        self.reject(lambda a: a['edge']['priorState'].update(index={'path':'/wrong'}))
        self.reject(lambda a: a['native_plan']['privateStageRetention'].update(index={'path':'/wrong'}))
        self.reject(lambda a: a['edge']['priorConfig'].update(policy='changed'))
        self.reject(lambda a: a['edge']['proof']['context'].update(pair={'current':'other','previous':'other'}))
        self.reject(lambda a: a['edge']['proof'].update(deletionPerformed=True))

class NativeBodyTests(unittest.TestCase):
    def test_historical_adapter_retains_its_original_native_body(self):
        # The 9f18 adapter is tied to its installed historical Runtime. Its
        # body must not follow the current Runtime's preservation branch.
        historical = Path(__file__).with_name('reconcile_publication_completion.py').read_bytes()
        self.assertEqual(B.sha(historical), 'fd087174944130394f02b815095997c09aa2af9b5f6b64484915367e67849637')


class WalletPreparationTests(unittest.TestCase):
    def setUp(self):
        self.pin = pin = copy.deepcopy(R.WALLET_PUBLICATION_UPGRADE)
        archives = R.BASE + '/releases/proofofwork-ui-release-' + pin['third'] + '.tgz'
        paths = sorted([archives + suffix for suffix in ('', '.sha256', '.provenance')] +
                       [R.BASE + '/rollback-roots/proofofwork-www-pre-' + pin['previous']])
        self.rule = {'releasePlanSha256': pin['planSha256'], 'publicationReceiptSha256': pin['publicationSha256'],
            'forecast': {'model': 'private-stage-reviewed-retirement-v1', 'releaseId': pin['live'],
                         'index': pin['index'], 'stateSha256': pin['state'], 'wouldRetire': paths,
                         'previousPair': {'current': pin['previous'], 'previous': pin['third']}}}
        self.context = {'pair': {'current': pin['live'], 'previous': pin['previous']},
                        'manifests': {'current': pin['liveManifestSha256'], 'previous': 'f'*64}}
        self.state = {'revision': pin['revision'] + 2, 'index': pin['index']}
        self.https = B.encoded({'releaseId': pin['live'], 'ok': True})
        pin['httpsSha256'] = B.sha(self.https)
        self.edge = {'proof': {'authority': pin, 'context': self.context}, 'priorState': {'index': pin['index']}}
        self.runtime = L.Runtime({'statePath': '/unused'}, 'a'*64, None,
                                 SimpleNamespace(retirement_module=lambda: R), layout=object())
        self.patch = patch.object(R, 'WALLET_PUBLICATION_UPGRADE', pin)
        self.patch.start()
        self.addCleanup(self.patch.stop)

    def verify(self, *, state=None, context=None, rule=None, https=None, sealed=True):
        # The journal verifier is the authenticated input boundary. Exercise
        # the native preparation's exact linkage to that input independently.
        with patch.object(R, 'verify_publication_upgrade_edge', return_value=self.edge if sealed else None):
            self.runtime.verify_wallet_publication_preparation(
                state or self.state, context or self.context, rule or self.rule, https or self.https)

    def test_exact_sealed_upgrade_and_original_forecast_are_accepted(self):
        before = copy.deepcopy(self.rule)
        self.verify()
        self.assertEqual(before, self.rule)
        self.assertEqual(len(self.rule['forecast']['wouldRetire']), 4)
        self.assertIs(R.publication_upgrade_pin(self.pin['config'], self.pin['state']), R.WALLET_PUBLICATION_UPGRADE)
        prior = R.PUBLICATION_UPGRADE
        self.assertIs(R.publication_upgrade_pin(prior['config'], prior['state']), prior)

    def test_no_stale_state_pair_receipts_or_alternate_forecast(self):
        with self.assertRaises(ValueError):
            self.verify(sealed=False)
        with self.assertRaises(ValueError):
            self.verify(state=dict(self.state, revision=self.state['revision'] + 1))
        with self.assertRaises(ValueError):
            self.verify(context=dict(self.context, pair=dict(self.context['pair'], previous='other')))
        with self.assertRaises(ValueError):
            self.verify(https=self.https + b' ')
        with self.assertRaises(ValueError):
            self.verify(rule=dict(self.rule, releasePlanSha256='e'*64))
        with self.assertRaises(ValueError):
            self.verify(rule=dict(self.rule, forecast=dict(self.rule['forecast'], wouldRetire=[])))
        self.assertIsNone(R.publication_upgrade_pin(self.pin['config'], R.PUBLICATION_UPGRADE['state']))

if __name__ == '__main__': unittest.main()
