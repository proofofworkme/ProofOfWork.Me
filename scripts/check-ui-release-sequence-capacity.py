#!/usr/bin/env python3
"""Whole-release budget and transport-order fixtures. No remote calls."""
import ast
import copy
import importlib.util
import io
import json
import os
from pathlib import Path
import tempfile
import types
import unittest
from unittest.mock import patch

PATH = Path(__file__).resolve().parents[1] / 'deploy/publish/sequence_capacity.py'
SPEC = importlib.util.spec_from_file_location('sequence_capacity', PATH)
M = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(M)


class CompleteSequence(unittest.TestCase):
    def setUp(self):
        self.plan = {'inputStorage': 'release-evidence-v1',
                     'admissions': {'surfaces-receive': {'bytes': 300000000, 'inodes': 4000},
                                    'source-receive': {'bytes': 400000000, 'inodes': 15000}},
                     'sourceAllocatedBytes': 350000000, 'stageArchiveUpperBoundBytes': 450000000}
        self.census = {'limits': dict(M.LIMITS), 'usage': {'backup': 0, 'transport': 0, 'scratch': 0},
                       'availableBytes': 30 * 1024**3, 'availableInodes': 1000000,
                       'liveTree': {'additionalBytes': 500000000, 'additionalInodes': 3000}}
        self.required = M.requirements(self.plan, self.census)

    def exact_fit(self):
        census = copy.deepcopy(self.census)
        for name in ('backup', 'transport', 'scratch'):
            census['usage'][name] = M.LIMITS[name + 'BudgetBytes'] - self.required['additionalBytes'][name]
        census['availableBytes'] = (M.LIMITS['rootReserveBytes'] + M.LIMITS['growthReserveBytes'] +
                                    self.required['additionalBytes']['root'])
        census['availableInodes'] = M.LIMITS['inodeReserve'] + self.required['additionalInodes']
        return census

    def test_transport_only_calibration_and_retained_failure_measurement(self):
        self.assertEqual(M.LIMITS, {
            'backupBudgetBytes': 18 * 1024**3,
            'transportBudgetBytes': 9 * 1024**3 + 64 * 1024**2,
            'scratchBudgetBytes': 8 * 1024**3,
            'rootReserveBytes': 8 * 1024**3,
            'growthReserveBytes': 64 * 1024**2, 'inodeReserve': 128})
        census = self.exact_fit()
        census['usage']['transport'] = 8008511488
        required = copy.deepcopy(self.required)
        required['additionalBytes']['transport'] = 1667156555
        self.assertEqual(M.admit(required, census)['headroom']['transport'], 55117237)
        self.assertEqual(8008511488 + 1667156555 - 9 * 1024**3, 11991627)
        historical = copy.deepcopy(census)
        historical['limits']['transportBudgetBytes'] = 9 * 1024**3
        with self.assertRaisesRegex(ValueError, 'cannot credit'):
            M.admit(required, historical)
        census['usage']['transport'] += 55117238
        with self.assertRaisesRegex(ValueError, 'before upload'):
            M.admit(required, census)

    def test_catchup_census_preserves_both_private_stages(self):
        # The recorded 31d whole-sequence requirement is a reference workload.
        # A new build still has to bind its own complete admission estimate.
        census = copy.deepcopy(self.census)
        census.update(usage={'backup': 12116897792, 'transport': 2955350016, 'scratch': 6887280640},
                      availableBytes=14052438016, availableInodes=2169165)
        required = copy.deepcopy(self.required)
        required.update(additionalBytes={'root': 1388491817, 'backup': 1175499817, 'transport': 67108864,
                                          'scratch': 960884736}, additionalInodes=34366)
        result = M.admit(required, census)
        self.assertEqual(result['headroom'], {'backup': 6034955223, 'transport': 6708326400, 'scratch': 741769216,
                                             'root': 4006902743, 'inodes': 2134671})
        self.assertEqual(result['cleanupCreditBytes'], 0)
        with patch.dict(M.LIMITS, scratchBudgetBytes=7 * 1024**3):
            prior = {**required, 'limits': dict(M.LIMITS)}
            with self.assertRaisesRegex(ValueError, '"scratch": 331972608'):
                M.admit(prior, {**census, 'limits': dict(M.LIMITS)})
        for metric, threshold in [('availableBytes', 8 * 1024**3 + 64 * 1024**2 + required['additionalBytes']['root']),
                                  ('availableInodes', 128 + required['additionalInodes'])]:
            with self.subTest(metric=metric), self.assertRaisesRegex(ValueError, 'before upload'):
                M.admit(required, {**census, metric: threshold - 1})

    def test_fresh_stage_keeps_all_measured_roots_and_physical_floor(self):
        # Observed aggregate use with two complete old stages and the 5058 surface stage.
        # The modeled addition includes controller custody and the full fresh stage.
        census = {**self.census, 'usage': {'backup': 12462993408, 'transport': 2955370496,
                                           'scratch': 7228813312},
                  'availableBytes': 13393760256, 'availableInodes': 2166061}
        required = {**self.required, 'additionalBytes': {'root': 1550586921, 'backup': 1246802985,
                    'transport': 67108864, 'scratch': 1032802304}, 'additionalInodes': 38014}
        self.assertEqual(M.admit(required, census)['headroom'], {'backup': 5617556439,
            'transport': 6708305920, 'scratch': 328318976, 'root': 3186129879, 'inodes': 2127919})
        with patch.dict(M.LIMITS, scratchBudgetBytes=15 * 1024**3 // 2):
            with self.assertRaisesRegex(ValueError, '"scratch": 208551936'):
                M.admit({**required, 'limits': dict(M.LIMITS)}, {**census, 'limits': dict(M.LIMITS)})

    def test_only_new_release_plans_use_the_eight_gib_floor(self):
        original = json.loads((PATH.parents[2] / 'audits/2026-10-16-ui-retention-repair-approval.json').read_bytes())
        self.assertEqual(original['limits']['rootReserveBytes'], 10 * 1024**3)
        current = self.exact_fit()
        self.assertEqual(M.admit(self.required, current)['headroom']['root'], 0)
        self.assertLess(current['availableBytes'], 10 * 1024**3 + M.LIMITS['growthReserveBytes'] + self.required['additionalBytes']['root'])
        old_plan = copy.deepcopy(self.required)
        old_plan['limits']['rootReserveBytes'] = original['limits']['rootReserveBytes']
        with self.assertRaisesRegex(ValueError, 'Unknown whole-release capacity contract'):
            M.admit(old_plan, current)
        old_census = copy.deepcopy(current)
        old_census['limits']['rootReserveBytes'] = original['limits']['rootReserveBytes']
        with self.assertRaisesRegex(ValueError, 'Capacity cannot credit'):
            M.admit(self.required, old_census)

    def test_exact_fit_then_one_byte_or_inode_over_each_limit(self):
        census = self.exact_fit()
        self.assertTrue(M.admit(self.required, census)['ok'])
        for name in ('backup', 'transport', 'scratch', 'root', 'inodes'):
            with self.subTest(boundary=name):
                changed = copy.deepcopy(census)
                if name in changed['usage']:
                    changed['usage'][name] += 1
                else:
                    changed['availableBytes' if name == 'root' else 'availableInodes'] -= 1
                with self.assertRaisesRegex(ValueError, 'before upload'):
                    M.admit(self.required, changed)

    def test_live_root_rename_charges_backup_even_without_physical_copy(self):
        larger = copy.deepcopy(self.census)
        larger['liveTree']['additionalBytes'] += 300000000
        new = M.requirements(self.plan, larger)
        self.assertEqual(new['additionalBytes']['backup'] - self.required['additionalBytes']['backup'], 300000000)
        self.assertEqual(new['charges']['liveToRollbackPool'], 800000000)
        # Old roots can be shared with other retained roots. No guessed
        # cross-pool hardlink saving can admit an otherwise over-budget rename.
        with self.assertRaisesRegex(ValueError, 'before upload'):
            M.admit(new, self.exact_fit())

    def test_new_preserved_input_charges_transport_and_backup(self):
        plan = copy.deepcopy(self.plan)
        plan['admissions']['surfaces-receive']['bytes'] += 1
        required = M.requirements(plan, self.census)
        for name in ('transport', 'backup'):
            self.assertEqual(required['additionalBytes'][name] - self.required['additionalBytes'][name], 1)
        with self.assertRaisesRegex(ValueError, 'before upload'):
            M.admit(required, self.exact_fit())

    def test_provenance_extraction_is_charged_while_archive_exists(self):
        charges = self.required['charges']
        self.assertGreaterEqual(charges['provenanceExtraction'], charges['candidateCopy'])
        self.assertGreater(self.required['additionalBytes']['root'],
                           charges['managedArchiveAndSidecars'] + charges['candidateCopy'] + charges['preservedSource'])

    def test_nonoverlapping_scratch_phases_keep_other_projections_unchanged(self):
        charges = self.required['charges']
        incoming, source = charges['receivedSurfaces'], charges['preservedSource']
        candidate, verification = charges['candidateCopy'], charges['provenanceExtraction']
        archive, old = charges['managedArchiveAndSidecars'], charges['liveToRollbackPool']
        self.assertEqual(self.required['additionalBytes'], {
            'root': incoming + source + candidate + archive + verification + M.EVIDENCE_BYTES,
            'backup': incoming + source + archive + old + M.EVIDENCE_BYTES,
            'transport': incoming + source + M.EVIDENCE_BYTES,
            'scratch': max(incoming, candidate + verification) + M.EVIDENCE_BYTES,
        })
        self.assertEqual(self.required['additionalInodes'], 33512)
        # At the new exact boundary the old sum falsely charges the already
        # preserved input a second time. One additional real scratch byte
        # still refuses; no deletion, deduplication or limit change is credited.
        census = self.exact_fit()
        old_requirement = copy.deepcopy(self.required)
        old_requirement['additionalBytes']['scratch'] += incoming
        with self.assertRaisesRegex(ValueError, 'before upload'):
            M.admit(old_requirement, census)
        self.assertEqual(M.admit(self.required, census)['headroom']['scratch'], 0)
        census['usage']['scratch'] += 1
        with self.assertRaisesRegex(ValueError, 'before upload'):
            M.admit(self.required, census)

    def test_new_archive_growth_charges_backup_and_root_but_never_transport(self):
        plan = copy.deepcopy(self.plan)
        plan['stageArchiveUpperBoundBytes'] += 4096
        required = M.requirements(plan, self.census)
        for name in ('backup', 'root'):
            self.assertEqual(required['additionalBytes'][name] - self.required['additionalBytes'][name], 4096)
        for name in ('transport', 'scratch'):
            self.assertEqual(required['additionalBytes'][name], self.required['additionalBytes'][name])
        with self.assertRaisesRegex(ValueError, 'before upload'):
            M.admit(required, self.exact_fit())

    def test_scratch_inputs_charge_all_simultaneous_copies_and_keep_every_limit(self):
        plan = {**self.plan, 'inputStorage': 'deploy-scratch-v1'}
        required = M.requirements(plan, self.census)
        both_inputs = 700000000
        self.assertEqual(required['additionalBytes']['root'], self.required['additionalBytes']['root'])
        self.assertEqual(required['additionalBytes']['scratch'], self.required['additionalBytes']['scratch'] + both_inputs)
        for pool in ('backup', 'transport'):
            self.assertEqual(required['additionalBytes'][pool], self.required['additionalBytes'][pool] - both_inputs)
        self.assertEqual(required['additionalBytes']['transport'], M.EVIDENCE_BYTES)
        self.assertEqual(required['limits'], M.LIMITS)
        self.assertEqual(required['retirementCreditBytes'], 0)
        self.assertEqual(required['futureHardlinkCreditBytes'], 0)
        census = copy.deepcopy(self.census)
        for pool in ('backup', 'transport', 'scratch'):
            census['usage'][pool] = M.LIMITS[pool + 'BudgetBytes'] - required['additionalBytes'][pool]
        census['availableBytes'] = M.LIMITS['rootReserveBytes'] + M.LIMITS['growthReserveBytes'] + required['additionalBytes']['root']
        self.assertTrue(M.admit(required, census)['ok'])
        for pool in ('backup', 'transport', 'scratch', 'root'):
            changed = copy.deepcopy(census)
            if pool == 'root': changed['availableBytes'] -= 1
            else: changed['usage'][pool] += 1
            with self.subTest(pool=pool), self.assertRaisesRegex(ValueError, 'before upload'):
                M.admit(required, changed)
        for key in ('resumeSurfaces', 'preservedStageResume', 'preservedCapacityResume'):
            with self.subTest(key=key), self.assertRaisesRegex(ValueError, 'reconciliation'):
                M.requirements({**plan, key: {}}, self.census)
        with self.assertRaisesRegex(ValueError, 'known preserved input pool'):
            M.requirements({**plan, 'inputStorage': 'arbitrary-pool'}, self.census)

    def test_archive_pool_allocation_admits_observed_refusal_without_retirement_credit(self):
        plan = copy.deepcopy(self.plan)
        plan['admissions']['surfaces-receive']['bytes'] = 393461760
        plan['admissions']['source-receive']['bytes'] = 415391744
        plan['sourceAllocatedBytes'] = 361689088
        plan['stageArchiveUpperBoundBytes'] = 801087643 - 65536
        census = copy.deepcopy(self.census)
        census['usage'] = {'backup': 16332455936, 'transport': 8758210560, 'scratch': 1622282240}
        census['availableBytes'] = 16224972800
        census['liveTree']['additionalBytes'] = 646123520
        required = M.requirements(plan, census)
        result = M.admit(required, census)
        self.assertEqual(result['headroom']['transport'], 96612352)
        self.assertEqual(required['retirementCreditBytes'], 0)
        self.assertEqual(required['futureHardlinkCreditBytes'], 0)
        previous = copy.deepcopy(required)
        previous['additionalBytes']['transport'] += required['charges']['managedArchiveAndSidecars']
        with self.assertRaisesRegex(ValueError, '"transport": 704475291'):
            M.admit(previous, census)

    def test_refused_release_is_admitted_without_touching_existing_scratch(self):
        plan = copy.deepcopy(self.plan)
        plan['admissions']['surfaces-receive']['bytes'] = 391208960
        census = copy.deepcopy(self.census)
        census['liveTree']['additionalBytes'] = 640266240
        census['usage']['scratch'] = 2874064896
        required = M.requirements(plan, census)
        self.assertEqual(required['additionalBytes']['scratch'], 2130059264)
        self.assertEqual(M.admit(required, census)['headroom']['scratch'], 3585810432)
        self.assertEqual(7 * 1024**3 - census['usage']['scratch']
                         - required['additionalBytes']['scratch'], 2512068608)
        self.assertEqual(6 * 1024**3 - census['usage']['scratch']
                         - required['additionalBytes']['scratch'], 1438326784)
        # The same allocations left exactly this much room under the sealed Boost predecessor.
        self.assertEqual(11 * 1024**3 // 2 - census['usage']['scratch']
                         - required['additionalBytes']['scratch'], 901455872)
        for different_limit in (11 * 1024**3 // 2, 6 * 1024**3, 13 * 1024**3 // 2, 7 * 1024**3, 15 * 1024**3 // 2, 8 * 1024**3 + 1):
            with self.subTest(scratch_limit=different_limit):
                mismatched = copy.deepcopy(census)
                mismatched['limits']['scratchBudgetBytes'] = different_limit
                with self.assertRaisesRegex(ValueError, 'different storage limits'):
                    M.requirements(plan, mismatched)
        # Retain the earlier five-GiB refusal arithmetic as well.
        with patch.dict(M.LIMITS, scratchBudgetBytes=5 * 1024**3):
            historical = copy.deepcopy(census)
            historical['limits'] = dict(M.LIMITS)
            previous = M.requirements(plan, historical)
            self.assertEqual(M.admit(previous, historical)['headroom']['scratch'], 364584960)
            previous['additionalBytes']['scratch'] += 391208960
            with self.assertRaisesRegex(ValueError, '"scratch": 26624000'):
                M.admit(previous, historical)

    def test_promised_cleanup_and_deduplication_never_create_headroom(self):
        for key in ('retirementCreditBytes', 'futureHardlinkCreditBytes'):
            changed = copy.deepcopy(self.required)
            changed[key] = 1
            with self.assertRaisesRegex(ValueError, 'cannot credit'):
                M.admit(changed, self.census)

    def test_concurrent_allocation_requires_fresh_admission(self):
        census = self.exact_fit()
        self.assertTrue(M.admit(self.required, census)['ok'])
        census['usage']['backup'] += 4096
        with self.assertRaisesRegex(ValueError, 'before upload'):
            M.admit(self.required, census)

    def test_limits_cannot_be_raised_and_unknown_partial_states_refuse(self):
        changed = copy.deepcopy(self.census)
        changed['limits']['backupBudgetBytes'] += 1
        with self.assertRaises(ValueError):
            M.requirements(self.plan, changed)
        for key in ('resumeSurfaces', 'preservedStageResume', 'preservedCapacityResume'):
            plan = {**self.plan, key: {}}
            with self.assertRaisesRegex(ValueError, 'reconciliation'):
                M.requirements(plan, self.census)
        for value in (True, -1, '100'):
            plan = copy.deepcopy(self.plan)
            plan['sourceAllocatedBytes'] = value
            with self.assertRaises(ValueError):
                M.requirements(plan, self.census)


class TransportPhaseOrder(unittest.TestCase):
    """Execute the real fresh transport branch through its stager boundary.

    Receiver/process and root-owner boundaries are fixture adapters; the
    production rename, absence/inode assertions and branch ordering run intact.
    No systemd, SSH, archive creation or production module preamble executes.
    """
    def run_transport(self, *, ineffective_rename=False, scratch_inputs=False):
        path = PATH.with_name('remote_transport.py')
        nodes = ast.parse(path.read_bytes()).body
        def assignment(node, name):
            return isinstance(node, ast.Assign) and any(
                isinstance(target, ast.Name) and target.id == name for target in node.targets)
        start = next(i for i, node in enumerate(nodes) if assignment(node, 'kind'))
        finish = next(i for i in range(start, len(nodes)) if isinstance(nodes[i], ast.If)
                      and ast.unparse(nodes[i].test) == "phase != 'source'")
        definitions = [node for node in nodes if isinstance(node, (ast.Import, ast.ImportFrom))
                       or assignment(node, 'RECEIVE_TIMEOUT_SECONDS')
                       or assignment(node, 'STAGE_TIMEOUT_SECONDS')
                       or isinstance(node, ast.FunctionDef) and node.name in
                       ('sync', 'durable_json', 'rename_new')]
        scope = {'__name__': '_transport_order_fixture'}
        exec(compile(ast.Module(body=definitions, type_ignores=[]), str(path), 'exec'), scope)
        direct = next(node for node in nodes if assignment(node, 'direct'))
        code = compile(ast.Module(body=[direct, *nodes[start:finish + 1]], type_ignores=[]), str(path), 'exec')
        class ReachedStager(Exception):
            pass
        with tempfile.TemporaryDirectory(prefix='pow-scratch-order-') as temporary:
            root = Path(temporary)
            scratch, evidence, archives, out = [root / name for name in ('scratch', 'evidence', 'archives', 'out')]
            for directory in (scratch, evidence, archives, out):
                directory.mkdir()
            release = 'aaaaaaaaaaaa-20261018T082109Z'
            payload = scratch / ('proofofwork-ui-surfaces-' + release)
            evidence_root = evidence / release
            preserved = payload if scratch_inputs else evidence_root / payload.name
            stage = scratch / ('proofofwork-www-stage-' + release)
            fingerprint = {'sha256': 'f' * 64, 'entries': 3, 'regularBytes': 7}
            events, received_identity = [], []
            def directory(path, create=False):
                if create:
                    path.mkdir(exist_ok=True)
                self.assertTrue(path.is_dir())
            def fingerprint_at(path):
                self.assertEqual((path / 'surfaces' / 'payload').read_bytes(), b'fixture')
                return fingerprint
            def run(argv, name, **kwargs):
                if name == 'receive-admission.log':
                    events.append('admitted')
                elif name == 'receiver.log':
                    self.assertFalse(stage.exists())
                    self.assertFalse(evidence_root.exists())
                    (payload / 'surfaces').mkdir(parents=True)
                    (payload / 'surfaces' / 'payload').write_bytes(b'fixture')
                    received_identity.append((payload.stat().st_dev, payload.stat().st_ino))
                    receipt = {'status': 'verified', 'archiveSha256': 'a' * 64,
                               'compressedBytes': 7, 'releaseId': release, 'kind': 'surfaces',
                               'extractedRoot': str(payload), 'entries': 3, 'logicalBytes': 7}
                    (scratch / ('audit5-stream-surfaces-' + release + '.json')).write_text(json.dumps(receipt))
                    events.append('received')
                elif name in ('stage-model.json', 'stager.log'):
                    # Both model and real stage launch must observe receipt
                    # completion and the same inode outside the scratch pool.
                    self.assertEqual(payload.exists(), scratch_inputs)
                    self.assertEqual((preserved.stat().st_dev, preserved.stat().st_ino), received_identity[0])
                    self.assertTrue((evidence_root / 'incoming-receipt.json').is_file())
                    self.assertIn(str(preserved / 'surfaces'), argv)
                    if name == 'stage-model.json':
                        (out / name).write_text(json.dumps({'inputStabilityVerified': True,
                            'installedStagerSha256': 's' * 64, 'peakAdditionalBytes': 4096}))
                        events.append('modeled')
                    else:
                        self.assertIn(str(stage), argv)
                        self.assertEqual(kwargs['timeout'], scope['STAGE_TIMEOUT_SECONDS'])
                        events.append('stager')
                        raise ReachedStager()
                else:
                    self.fail('Unexpected process boundary: ' + name)
            scope.update(BASE=scratch, EVIDENCE=evidence, ARCHIVES=archives, out=out,
                phase='surfaces-stage', release=release, evidence_root=evidence_root,
                scratch_inputs=scratch_inputs, private_staging=False, input_parent=scratch if scratch_inputs else evidence_root,
                plan_sha='p' * 64, lock_fd=123, tools=root / 'tools', EVIDENCE_RESERVE=32*1024**2,
                phase_capacity_source='fixture phase model', SURFACES=['fixture'],
                helpers={'capacity': {'sha256': 'c' * 64}, 'stager': {'path': '/fixture/stager', 'sha256': 's' * 64}},
                p={'admissions': {'surfaces-receive': {'bytes': 4096, 'inodes': 32}},
                   'inputStorage': 'deploy-scratch-v1' if scratch_inputs else 'release-evidence-v1',
                   'surfaces': {'compressedBytes': 7, 'sha256': 'a' * 64},
                   'publicationAttempt': 'fixture', 'commit': 'a' * 40, 'tree': 'b' * 40,
                   'surfacesPayloadFingerprint': fingerprint, 'stageArchiveUpperBoundBytes': 8192},
                sys=types.SimpleNamespace(stdin=types.SimpleNamespace(buffer=io.BytesIO())),
                run=run, directory=directory, capacity=lambda *args, **kwargs: None,
                validate_evidence_ancestors=lambda *args, **kwargs: None,
                payload_fingerprint=fingerprint_at, modeled_managed_archive_upper=lambda *args: 8192)
            if ineffective_rename:
                class FakeRename:
                    def __call__(self, *args):
                        return 0
                with patch.object(scope['ctypes'], 'CDLL', return_value=types.SimpleNamespace(renameat2=FakeRename())):
                    with self.assertRaises(AssertionError):
                        exec(code, scope)
                self.assertEqual(events, ['admitted', 'received'])
                self.assertTrue(payload.exists())
                self.assertFalse((evidence_root / 'incoming-receipt.json').exists())
            else:
                with self.assertRaises(ReachedStager):
                    exec(code, scope)
                self.assertEqual(events, ['admitted', 'received', 'modeled', 'stager'])

    def test_received_surfaces_leave_scratch_before_model_and_stager(self):
        self.run_transport()

    def test_failed_move_cannot_reach_model_or_stager(self):
        self.run_transport(ineffective_rename=True)

    def test_scratch_input_keeps_same_received_inode_and_receipt_through_staging(self):
        self.run_transport(scratch_inputs=True)

    def test_scratch_source_uses_native_receiver_and_scratch_receipt_with_full_admission(self):
        path = PATH.with_name('remote_transport.py')
        nodes = ast.parse(path.read_bytes()).body
        def assignment(node, name):
            return isinstance(node, ast.Assign) and any(isinstance(t, ast.Name) and t.id == name for t in node.targets)
        start = next(i for i, node in enumerate(nodes) if assignment(node, 'kind'))
        end = next(i for i in range(start, len(nodes)) if isinstance(nodes[i], ast.If) and ast.unparse(nodes[i].test) == "phase != 'source'")
        receipt_assignment = next(node for node in nodes[end].orelse if assignment(node, 'source_receipt_path'))
        code = compile(ast.Module(body=[*nodes[start:end], receipt_assignment], type_ignores=[]), str(path), 'exec')
        with tempfile.TemporaryDirectory(prefix='pow-scratch-source-') as temporary:
            root = Path(temporary); scratch, archives, evidence = [root / name for name in ('scratch', 'archives', 'evidence')]
            for directory in (scratch, archives, evidence): directory.mkdir()
            release = 'aaaaaaaaaaaa-20261101T024536Z'
            archive = archives / ('proofofwork-ui-release-' + release + '.tgz')
            archive.write_bytes(b'fixture archive')
            Path(str(archive) + '.sha256').write_text('a' * 64 + '  ' + archive.name + '\n')
            tools = root / 'tools'; admissions = []; received = []
            def run(argv, name, **kwargs):
                self.assertEqual(argv, ['/usr/bin/python3', '-I', '-B', str(tools / 'stream-ui-bundle.py'),
                    'source', release, '7', 'b' * 64])
                self.assertEqual(name, 'receiver.log')
                self.assertEqual(kwargs['source'].read(kwargs['length']), b'fixture')
                received.append(True)
                (scratch / ('audit5-stream-source-' + release + '.json')).write_text('{"status":"verified"}')
            scope = {'__name__': '_scratch_source_fixture', 'Path': Path, 'json': json,
                'direct': False, 'source_ready': False,
                'phase': 'source', 'release': release, 'scratch_inputs': True, 'private_staging': False, 'input_parent': scratch,
                'BASE': scratch, 'ARCHIVES': archives, 'EVIDENCE': evidence, 'evidence_root': evidence,
                'tools': tools, 'EVIDENCE_RESERVE': 32*1024**2, 'RECEIVE_TIMEOUT_SECONDS': 1800,
                'p': {'admissions': {'source-receive': {'bytes': 4096, 'inodes': 15000}},
                      'source': {'compressedBytes': 7, 'sha256': 'b' * 64}},
                'sys': types.SimpleNamespace(stdin=types.SimpleNamespace(buffer=io.BytesIO(b'fixture'))),
                'bound': lambda *args: archive.read_bytes(), 'directory': lambda *args: None,
                'validate_evidence_ancestors': lambda *args, **kwargs: None, 'run': run,
                'capacity': lambda *args, **kwargs: admissions.append((args, kwargs)),
                'source_receiver_code': lambda *args: self.fail('Scratch mode must use unchanged native receiver')}
            exec(code, scope)
            self.assertEqual(received, [True])
            self.assertEqual(scope['source_receipt_path'], scratch / ('audit5-stream-source-' + release + '.json'))
            self.assertTrue(scope['source_receipt_path'].is_file())
            self.assertEqual([r[0] for r in admissions], [
                ('check-scratch', scratch, 4096 + 32*1024**2, 'source-evidence'),
                ('check', scratch, 4096 + 32*1024**2, 'source-receive')])
            self.assertTrue(all(r[1]['inodes'] == 15000 for r in admissions))


class ArchivePoolWork(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix='pow-archive-pool-')
        self.root = Path(self.temporary.name).resolve()
        self.archives, self.evidence = self.root / 'archives', self.root / 'evidence'
        self.archives.mkdir(mode=0o700); self.evidence.mkdir(mode=0o700)
        self.release, self.attempt = 'aaaaaaaaaaaa-20261101T021451Z', 'initial'
        self.workspace = self.archives / ('.proofofwork-ui-archive-' + self.release + '-' + self.attempt)
        path = PATH.with_name('remote_transport.py')
        nodes = ast.parse(path.read_bytes()).body
        definitions = [node for node in nodes if isinstance(node, (ast.Import, ast.ImportFrom))
            or isinstance(node, ast.FunctionDef) and node.name in ('directory', 'sync', 'rename_new', 'archive_workspace', 'input_paths', 'admit_fresh_scratch_inputs')]
        self.scope = {'__name__': '_archive_pool_fixture', 'BASE': self.root, 'ARCHIVES': self.archives, 'EVIDENCE': self.evidence}
        exec(compile(ast.Module(body=definitions, type_ignores=[]), str(path), 'exec'), self.scope)
        # Only numeric root ownership is adapted for unprivileged test runners.
        # Real path, device, mode, symlink and exclusive-mkdir checks remain.
        lstat = Path.lstat
        def owned(path, *args, **kwargs):
            value = lstat(path, *args, **kwargs)
            result = types.SimpleNamespace(**{key: getattr(value, key) for key in dir(value) if key.startswith('st_')})
            result.st_uid = result.st_gid = 0
            return result
        self.owner = patch.object(Path, 'lstat', owned)
        self.owner.start()

    def tearDown(self):
        self.owner.stop()
        self.temporary.cleanup()

    def test_archive_workspace_is_exclusive_canonical_and_in_archive_pool(self):
        work = self.scope['archive_workspace'](self.release, self.attempt)
        self.assertEqual(work, self.workspace)
        self.assertEqual(work.stat().st_mode & 0o777, 0o700)
        self.assertEqual(work.stat().st_dev, self.archives.stat().st_dev)
        with self.assertRaises(FileExistsError):
            self.scope['archive_workspace'](self.release, self.attempt)

    def scratch_plan(self):
        return {'releaseId': self.release, 'inputStorage': 'deploy-scratch-v1',
                'preservedSourceCheckout': str(self.root / ('proofofwork-ui-source-' + self.release)),
                'preservedSurfacesRoot': str(self.root / ('proofofwork-ui-surfaces-' + self.release) / 'surfaces')}

    def test_scratch_input_namespace_refuses_occupied_paths_and_dangling_links(self):
        plan = self.scratch_plan()
        self.scope['admit_fresh_scratch_inputs'](plan)
        for path in (Path(plan['preservedSourceCheckout']), Path(plan['preservedSurfacesRoot']).parent):
            for kind in ('file', 'directory', 'symlink'):
                with self.subTest(path=path.name, kind=kind):
                    if kind == 'file': path.write_bytes(b'prior evidence')
                    elif kind == 'directory': path.mkdir()
                    else: path.symlink_to(self.root / 'absent')
                    before = path.lstat()
                    with self.assertRaisesRegex(AssertionError, 'namespace already occupied'):
                        self.scope['admit_fresh_scratch_inputs'](plan)
                    self.assertEqual(path.lstat().st_ino, before.st_ino)
                    if kind == 'directory': path.rmdir()
                    else: path.unlink()

    def test_scratch_binding_refuses_other_pools_resume_keys_and_symlink_parent(self):
        plan = self.scratch_plan()
        with self.assertRaises(AssertionError):
            self.scope['input_paths']({**plan, 'releaseId': 'bbbbbbbbbbbb-20261101T024536Z'})
        for key in ('preservedSourceCheckout', 'preservedSurfacesRoot'):
            with self.subTest(key=key), self.assertRaises(AssertionError):
                self.scope['input_paths']({**plan, key: str(self.evidence / Path(plan[key]).name)})
        for key in ('resumeSurfaces', 'preservedStageResume', 'preservedCapacityResume'):
            with self.subTest(key=key), self.assertRaises(AssertionError):
                self.scope['input_paths']({**plan, key: {}})
        for storage in ('arbitrary', None):
            with self.assertRaises(AssertionError): self.scope['input_paths']({**plan, 'inputStorage': storage})
        alias = self.root / 'scratch-alias'; alias.symlink_to(self.root, target_is_directory=True)
        self.scope['BASE'] = alias
        forged = {**plan, 'preservedSourceCheckout': str(alias / Path(plan['preservedSourceCheckout']).name),
                  'preservedSurfacesRoot': str(alias / Path(plan['preservedSurfacesRoot']).parent.name / 'surfaces')}
        with self.assertRaises(AssertionError): self.scope['admit_fresh_scratch_inputs'](forged)

    def test_publisher_binds_storage_mode_source_path_and_refuses_every_resume_key(self):
        path = PATH.with_name('publish.py'); nodes = ast.parse(path.read_bytes()).body
        start = next(i for i, node in enumerate(nodes) if isinstance(node, ast.Assert)
                     and ast.unparse(node.test).startswith("plan['inputStorage'] in"))
        end = next(i for i in range(start, len(nodes)) if isinstance(nodes[i], ast.Assert)
                   and ast.unparse(nodes[i].test) == "plan['preservedSourceCheckout'] == source")
        code = compile(ast.Module(body=nodes[start:end + 1], type_ignores=[]), str(path), 'exec')
        plan = {'inputStorage': 'deploy-scratch-v1',
                'preservedSourceCheckout': '/var/tmp/proofofwork-deploy/proofofwork-ui-source-' + self.release}
        scope = {'plan': plan, 'release': self.release}; exec(code, scope)
        self.assertEqual(scope['source'], plan['preservedSourceCheckout'])
        altered = [{**plan, 'inputStorage': 'release-evidence-v1'},
                   {**plan, 'inputStorage': 'other'},
                   {**plan, 'preservedSourceCheckout': plan['preservedSourceCheckout'] + '-different'}]
        altered += [{**plan, key: {}} for key in ('resumeSurfaces', 'preservedStageResume', 'preservedCapacityResume')]
        for changed in altered:
            with self.subTest(plan=changed), self.assertRaises(AssertionError):
                exec(code, {'plan': changed, 'release': self.release})

    def test_occupied_file_and_dangling_symlink_refuse_without_replacing_evidence(self):
        for kind in ('file', 'symlink'):
            with self.subTest(kind=kind):
                if kind == 'file': self.workspace.write_bytes(b'prior evidence')
                else: self.workspace.symlink_to(self.root / 'absent')
                before = self.workspace.lstat()
                with self.assertRaises(FileExistsError):
                    self.scope['archive_workspace'](self.release, self.attempt)
                self.assertEqual(self.workspace.lstat().st_ino, before.st_ino)
                if kind == 'file': self.assertEqual(self.workspace.read_bytes(), b'prior evidence')
                else: self.assertFalse((self.root / 'absent').exists())
                self.workspace.unlink()

    def test_unsafe_archive_parent_and_unbound_attempt_refuse_before_creation(self):
        alias = self.root / 'alias'; alias.symlink_to(self.archives, target_is_directory=True)
        self.scope['ARCHIVES'] = alias
        with self.assertRaises(AssertionError): self.scope['archive_workspace'](self.release, self.attempt)
        self.assertFalse(self.workspace.exists())
        self.scope['ARCHIVES'] = self.archives
        for release, attempt in ((self.release, '../old'), ('../old', self.attempt), (self.release, '')):
            with self.subTest(release=release, attempt=attempt), self.assertRaises(AssertionError):
                self.scope['archive_workspace'](release, attempt)
        self.assertEqual(list(self.archives.iterdir()), [])

    def test_real_archive_branch_allocates_and_renames_only_within_archive_pool(self):
        path = PATH.with_name('remote_transport.py')
        nodes = ast.parse(path.read_bytes()).body
        branch = next(node for node in nodes if isinstance(node, ast.If)
            and ast.unparse(node.test) == "phase != 'source'")
        start = next(i for i, node in enumerate(branch.body) if isinstance(node, ast.Expr)
            and isinstance(node.value, ast.Call) and ast.unparse(node.value).startswith("capacity('check', ARCHIVES,"))
        finish = next(i for i in range(start, len(branch.body)) if isinstance(branch.body[i], ast.Expr)
            and ast.unparse(branch.body[i].value) == 'rename_new(temporary, archive)')
        code = compile(ast.Module(body=branch.body[start:finish + 1], type_ignores=[]), str(path), 'exec')
        archive = self.archives / ('proofofwork-ui-release-' + self.release + '.tgz')
        admissions = []
        def run(argv, name, **kwargs):
            self.assertEqual(name, 'archive.log')
            temporary = Path(argv[argv.index('--file') + 1])
            self.assertEqual(temporary.parent, self.workspace)
            self.assertFalse(os.path.lexists(temporary))
            self.assertEqual(admissions, [('check', self.archives, 4096 + 65536, 'archive')])
            with temporary.open('xb') as output: output.write(b'fixture managed archive')
        self.scope.update(release=self.release, p={'publicationAttempt': self.attempt},
            evidence_root=self.evidence, archive=archive, upper=4096, stage=self.root / 'stage',
            SURFACES=['computer'], run=run,
            capacity=lambda *args, **kwargs: admissions.append(args))
        exec(code, self.scope)
        self.assertEqual(archive.read_bytes(), b'fixture managed archive')
        self.assertEqual(Path(str(archive) + '.sha256').read_text(),
            self.scope['hashlib'].sha256(archive.read_bytes()).hexdigest() + '  ' + archive.name + '\n')
        self.assertEqual(list(self.workspace.iterdir()), [])
        self.assertEqual([path.name for path in self.evidence.iterdir()], ['archive-base'])


if __name__ == '__main__':
    unittest.main()
