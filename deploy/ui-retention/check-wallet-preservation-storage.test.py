#!/usr/bin/env python3
"""Regression tests for the exact deferred-publication storage fence."""

from copy import deepcopy
import importlib.util
from pathlib import Path
import unittest


SOURCE = Path(__file__).resolve().parents[1] / 'audit30' / 'ui-storage.py'
SPEC = importlib.util.spec_from_file_location('wallet_preservation_storage', SOURCE)
S = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(S)


class WalletPreservationStorageTests(unittest.TestCase):
    def setUp(self):
        self.layout = S.Layout()
        current = S.WALLET_PRESERVATION_RELEASE
        prior = S.WALLET_PRESERVATION_PRIOR
        older = S.WALLET_PRESERVATION_OLDER
        base = S.RETIREMENT_BASE
        terminal_sha = '1' * 64
        forecast = {
            'model': 'private-stage-reviewed-retirement-v1',
            'stateSha256': 'e1c218fa4ca2d833cb8709e181afd923a860e5766b11ff67dd07c3f679bc6fa2',
            'index': {
                'path': str(self.layout.evidence / ('audit30-policy-admission-index-ordinary-' + prior + '.json')),
                'sha256': '2ac4f1b43d047ff6e9c29815d48f0ea192b2c58eceb36c1816a235202725dab0',
            },
            'releaseId': current,
            'previousPair': {'current': prior, 'previous': older},
            'wouldRetire': sorted(S.wallet_preservation_group(self.layout, older, prior)),
            'verifiedRetiredPayloads': {
                'model': 'intentionally-retired-payloads-retained-evidence-v1',
                'proposalSha256': '6fd05dc1e04e6fbcab293683c5a0d10d184ff0bd83039a66d7f2c7ec53161004',
                'receipt': {'path': S.RETIREMENT_EVIDENCE + '/completed.json', 'sha256': terminal_sha},
                'receiptSha256': terminal_sha,
                'journalHeadSha256': terminal_sha,
                'policyCodeSha256': terminal_sha,
                'retiredPayloadPaths': [base + '/' + path for path in (
                    'releases/proofofwork-ui-release-1042efea2aa1-20261112T074918Z.tgz',
                    'rollback-roots/proofofwork-www-pre-e2669bc1fd32-20261112T163804Z',
                    'releases/proofofwork-ui-release-c3969c39c2b2-20261101T051206Z.tgz',
                    'rollback-roots/proofofwork-www-pre-54088ca155bc-20261103T032112Z',
                )],
                'retirementRetainedPair': S.RETIRED_PAIR,
                'sourceIndex': {
                    'path': base + '/cleanup-evidence/audit30-policy-admission-index-ordinary-064b6991ae2a-20261114T020148Z.json',
                    'sha256': '5a7b025d95cd55a2b40f2a69b0189b74d75484ff237bac327f920a6b2a231c54',
                },
                'recoveryVerification': 'isolated-static-only',
            },
        }
        hold = {
            'model': 'wallet-publication-preservation-v1',
            'introducedBy': current,
            'admissions': {**S.WALLET_PRESERVATION_ADMISSIONS, current: '2' * 64},
            'snapshotSha256': {p: '3' * 64 for p in S.wallet_preservation_paths(self.layout)},
        }
        self.plan = {
            'kind': 'future-retention',
            'protected': {'current': {'fields': {'release_id': current}},
                          'previous': {'fields': {'release_id': prior}}},
            'delete': [],
            'moves': [],
            'policyScope': {'eligible': [], 'historicalPayloadHolds': {'walletPublicationPreservation': hold}},
            'walletPublicationPreservation': deepcopy(hold),
            'privateStageRetention': {
                'releasePlanSha256': '3df873ecfc6366747ceec06ccac510bde2da2e1b9d92add51466fccdfdca70bb',
                'publicationReceiptSha256': '4cb4c5fd1cbadc5915f2cacb8f5020ad92a285016fa4438b6ee3310b46daebfc',
                'forecast': forecast,
            },
        }

    def test_exact_no_action_completion(self):
        self.assertEqual(S.wallet_retirement_paths(self.plan, self.layout), [])

    def test_original_and_successor_forecasts_are_replayed(self):
        del self.plan['walletPublicationPreservation']
        forecast = self.plan['privateStageRetention']['forecast']
        self.assertEqual(S.wallet_retirement_paths(self.plan, self.layout), forecast['wouldRetire'])
        forecast.update(releaseId='successor', wouldRetire=[])
        self.assertEqual(S.wallet_retirement_paths(self.plan, self.layout), [])

    def test_next_ordinary_rotation_retires_only_the_a2f7_group_outside_the_hold(self):
        live, outgoing = '0b5182fbb954-20261212T022750Z', S.WALLET_PRESERVATION_RELEASE
        del self.plan['walletPublicationPreservation']
        forecast = self.plan['privateStageRetention']['forecast']
        group = sorted(S.wallet_preservation_group(self.layout, outgoing, live))
        forecast.update(releaseId='abcdefabcdef-20261231T090000Z', wouldRetire=group,
                        previousPair={'current': live, 'previous': outgoing})
        self.assertTrue(S.reviewed_forecast(forecast))
        self.assertEqual(S.wallet_retirement_paths(self.plan, self.layout), group)
        self.assertTrue(set(group).isdisjoint(S.wallet_preservation_paths(self.layout)))
        self.assertEqual(S.REVIEWED_RETIRED_PAIRS[-8], (live, outgoing))
        for held in sorted(S.wallet_preservation_paths(self.layout)):
            with self.subTest(held=held):
                self.assertFalse(S.reviewed_forecast({**forecast, 'wouldRetire': sorted(group + [held])}))
        self.assertFalse(S.reviewed_forecast({**forecast, 'previousPair': {'current': 'abcdefabcdef-20261231T090000Z', 'previous': live}}))

    def test_liquidity_rotation_retires_only_the_0b51_group_outside_the_hold(self):
        live, outgoing = '416c2c1e5d99-20261215T221008Z', '0b5182fbb954-20261212T022750Z'
        del self.plan['walletPublicationPreservation']
        forecast = self.plan['privateStageRetention']['forecast']
        group = sorted(S.wallet_preservation_group(self.layout, outgoing, live))
        forecast.update(releaseId='abcdefabcdef-20261231T090000Z', wouldRetire=group,
                        previousPair={'current': live, 'previous': outgoing})
        self.assertTrue(S.reviewed_forecast(forecast))
        self.assertTrue(set(group).isdisjoint(S.wallet_preservation_paths(self.layout)))
        for held in sorted(S.wallet_preservation_paths(self.layout)):
            with self.subTest(held=held):
                self.assertFalse(S.reviewed_forecast({**forecast, 'wouldRetire': sorted(group + [held])}))
        self.assertFalse(S.reviewed_forecast({**forecast, 'previousPair': {'current': 'abcdefabcdef-20261231T090000Z', 'previous': live}}))

    def test_tweet_snapshot_rotation_retires_only_the_416c_group_outside_the_hold(self):
        live, outgoing = 'f130a5bf7ce2-20261218T212737Z', '416c2c1e5d99-20261215T221008Z'
        del self.plan['walletPublicationPreservation']
        forecast = self.plan['privateStageRetention']['forecast']
        group = sorted(S.wallet_preservation_group(self.layout, outgoing, live))
        forecast.update(releaseId='abcdefabcdef-20261231T090000Z', wouldRetire=group,
                        previousPair={'current': live, 'previous': outgoing})
        self.assertTrue(S.reviewed_forecast(forecast))
        self.assertTrue(set(group).isdisjoint(S.wallet_preservation_paths(self.layout)))
        for held in sorted(S.wallet_preservation_paths(self.layout)):
            with self.subTest(held=held):
                self.assertFalse(S.reviewed_forecast({**forecast, 'wouldRetire': sorted(group + [held])}))
        self.assertFalse(S.reviewed_forecast({**forecast, 'previousPair': {'current': 'abcdefabcdef-20261231T090000Z', 'previous': live}}))

    def test_reserved_coin_rotation_retires_only_the_f130_group_outside_the_hold(self):
        live, outgoing = '6975e2c9e105-20261220T041546Z', 'f130a5bf7ce2-20261218T212737Z'
        del self.plan['walletPublicationPreservation']
        forecast = self.plan['privateStageRetention']['forecast']
        group = sorted(S.wallet_preservation_group(self.layout, outgoing, live))
        forecast.update(releaseId='abcdefabcdef-20261231T090000Z', wouldRetire=group,
                        previousPair={'current': live, 'previous': outgoing})
        self.assertTrue(S.reviewed_forecast(forecast))
        self.assertTrue(set(group).isdisjoint(S.wallet_preservation_paths(self.layout)))
        for held in sorted(S.wallet_preservation_paths(self.layout)):
            with self.subTest(held=held):
                self.assertFalse(S.reviewed_forecast({**forecast, 'wouldRetire': sorted(group + [held])}))
        self.assertFalse(S.reviewed_forecast({**forecast, 'previousPair': {'current': 'abcdefabcdef-20261231T090000Z', 'previous': live}}))

    def test_shared_registry_balance_rotation_retires_only_the_6975_group_outside_the_hold(self):
        live, outgoing = '835bd2326e2c-20261222T202214Z', '6975e2c9e105-20261220T041546Z'
        del self.plan['walletPublicationPreservation']
        forecast = self.plan['privateStageRetention']['forecast']
        group = sorted(S.wallet_preservation_group(self.layout, outgoing, live))
        forecast.update(releaseId='abcdefabcdef-20261231T090000Z', wouldRetire=group,
                        previousPair={'current': live, 'previous': outgoing})
        self.assertTrue(S.reviewed_forecast(forecast))
        self.assertTrue(set(group).isdisjoint(S.wallet_preservation_paths(self.layout)))
        for held in sorted(S.wallet_preservation_paths(self.layout)):
            with self.subTest(held=held):
                self.assertFalse(S.reviewed_forecast({**forecast, 'wouldRetire': sorted(group + [held])}))
        self.assertFalse(S.reviewed_forecast({**forecast, 'previousPair': {'current': 'abcdefabcdef-20261231T090000Z', 'previous': live}}))

    def test_app_runner_isolation_rotation_retires_only_the_835b_group_outside_the_hold(self):
        live, outgoing = '0b476bf0869e-20261226T214953Z', '835bd2326e2c-20261222T202214Z'
        del self.plan['walletPublicationPreservation']
        forecast = self.plan['privateStageRetention']['forecast']
        group = sorted(S.wallet_preservation_group(self.layout, outgoing, live))
        forecast.update(releaseId='abcdefabcdef-20261231T090000Z', wouldRetire=group,
                        previousPair={'current': live, 'previous': outgoing})
        self.assertTrue(S.reviewed_forecast(forecast))
        self.assertTrue(set(group).isdisjoint(S.wallet_preservation_paths(self.layout)))
        for held in sorted(S.wallet_preservation_paths(self.layout)):
            with self.subTest(held=held):
                self.assertFalse(S.reviewed_forecast({**forecast, 'wouldRetire': sorted(group + [held])}))
        self.assertFalse(S.reviewed_forecast({**forecast, 'previousPair': {'current': 'abcdefabcdef-20261231T090000Z', 'previous': live}}))

    def test_log_recovery_rotation_retires_only_the_0b47_group_outside_the_hold(self):
        self.assert_ordinary_rotation('71967d1811bb-20261228T114944Z', '0b476bf0869e-20261226T214953Z')

    def test_amo_tier_rotation_retires_only_the_7196_group_outside_the_hold(self):
        live, outgoing = '5f69f8fe599f-20261229T201652Z', '71967d1811bb-20261228T114944Z'
        self.assertEqual(S.REVIEWED_RETIRED_PAIRS[-1], (live, outgoing))
        self.assert_ordinary_rotation(live, outgoing)

    def assert_ordinary_rotation(self, live, outgoing):
        del self.plan['walletPublicationPreservation']
        forecast = self.plan['privateStageRetention']['forecast']
        group = sorted(S.wallet_preservation_group(self.layout, outgoing, live))
        forecast.update(releaseId='abcdefabcdef-20261231T090000Z', wouldRetire=group,
                        previousPair={'current': live, 'previous': outgoing})
        self.assertTrue(S.reviewed_forecast(forecast))
        self.assertTrue(set(group).isdisjoint(S.wallet_preservation_paths(self.layout)))
        self.assertEqual(len(group), 4)
        self.assertEqual(S.wallet_retirement_paths(self.plan, self.layout), group)
        for held in sorted(S.wallet_preservation_paths(self.layout)):
            with self.subTest(held=held):
                self.assertFalse(S.reviewed_forecast({**forecast, 'wouldRetire': sorted(group + [held])}))
        self.assertFalse(S.reviewed_forecast({**forecast, 'previousPair': {'current': 'abcdefabcdef-20261231T090000Z', 'previous': live}}))

    def test_wrong_pair_and_forecast_receipt_fail(self):
        for target, key in (
            (self.plan['protected']['previous']['fields'], 'release_id'),
            (self.plan['privateStageRetention'], 'releasePlanSha256'),
            (self.plan['privateStageRetention'], 'publicationReceiptSha256'),
            (self.plan['privateStageRetention']['forecast'], 'stateSha256'),
            (self.plan['privateStageRetention']['forecast']['index'], 'sha256'),
        ):
            with self.subTest(key=key):
                original = target[key]
                target[key] = '4' * 64
                with self.assertRaisesRegex(ValueError, 'exact zero-action scope'):
                    S.wallet_retirement_paths(self.plan, self.layout)
                target[key] = original

    def test_missing_sidecar_or_old_admission_mismatch_fail(self):
        hold = self.plan['policyScope']['historicalPayloadHolds']['walletPublicationPreservation']
        sidecar = next(path for path in hold['snapshotSha256'] if path.endswith('.provenance'))
        for container, key in ((hold['snapshotSha256'], sidecar), (hold['admissions'], S.WALLET_PRESERVATION_OLDER)):
            with self.subTest(key=key):
                original = container.pop(key)
                with self.assertRaisesRegex(ValueError, 'hold scope differs'):
                    S.wallet_retirement_paths(self.plan, self.layout)
                container[key] = original

    def test_delete_move_or_eligible_actions_fail(self):
        for target, key in ((self.plan, 'delete'), (self.plan, 'moves'), (self.plan['policyScope'], 'eligible')):
            with self.subTest(key=key):
                target[key] = [{'path': '/var/www'}]
                with self.assertRaisesRegex(ValueError, 'exact zero-action scope'):
                    S.wallet_retirement_paths(self.plan, self.layout)
                target[key] = []


if __name__ == '__main__':
    unittest.main()
