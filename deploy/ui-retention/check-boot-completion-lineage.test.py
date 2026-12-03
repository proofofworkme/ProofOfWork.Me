#!/usr/bin/env python3
"""Narrow boot-completion successor against real historical ancestry validators.

Only synthetic authority pins and in-memory evidence transport are substituted.
No installed state, private observation, draft builder or remote host is needed.
"""
import base64
import copy
import importlib.util
from pathlib import Path
import unittest
from types import SimpleNamespace
from unittest.mock import patch

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('boot_monthly_lineage_fixture', HERE/'check-monthly-lineage.test.py')
N = importlib.util.module_from_spec(spec)
spec.loader.exec_module(N)
M, R = N.M, N.R


class BootCompletion(unittest.TestCase):
    setUp = N.Monthly.setUp
    put = N.Monthly.put
    remember = N.Monthly.remember
    exchange_records = N.Monthly.exchange_records
    add_ordinary_child = N.Monthly.add_ordinary_child
    add_reviewed_successor = N.Monthly.add_reviewed_successor
    append = N.Monthly.append
    add_monthly = N.Monthly.add_monthly
    verify_current = N.Monthly.verify_current

    def add_boot(self, mutate=None, files_mutate=None, seal=True):
        p = self.add_monthly()
        self.boot_parent = p
        pin = {'config':M.H(p['config']), 'state':M.H(p['state']),
               'package':p['config']['package']['sha256'],
               'context':M.H(p['state']['completedContext']), 'cycle':p['state']['lastCompleted']['cycleId']}
        pin.update({name:M.sha(self.files[str(p['journal']/name)])
                    for name in ('intent.json','completed.json','verified.json')})
        self.stack.enter_context(patch.dict(R.SEALED_349, pin))
        files = {name:self.files[str(Path(p['config']['package']['path'])/name)]
                 for name in p['intent']['plan']['payload']['manifest']['files']}
        for name in R.SEALED_349_SUCCESSOR_FILES:
            files[name] = b'bounded boot completion successor: '+name.encode()
        if files_mutate:
            files_mutate(files)
        original = M.W.projection
        def projection(plan):
            payload = plan['payload']
            payload['files'] = {name:{'sha256':M.sha(raw),'bytes':len(raw),
                    'base64':base64.b64encode(raw).decode()} for name,raw in files.items()}
            verification = copy.deepcopy(payload)
            verification['config'] = {k:v for k,v in verification['config'].items()
                    if k not in ('payloadRetirement','payloadRetirementSourceConfig')}
            verification['configSha256'] = M.H(verification['config'])
            plan['request'].update(bootExecutionCompletion=copy.deepcopy(R.BOOT_EXECUTION_COMPLETION),
                                   verificationPayload=verification)
            claim = copy.deepcopy(R.BOOT_EXECUTION_COMPLETION_CLAIM)
            plan['before']['completedReview'] = {'bootExecutionCompletion':claim}
            plan['before']['completionVerification']['bootExecutionCompletion'] = copy.deepcopy(claim)
            if mutate:
                mutate(plan)
            return original(plan)
        with patch.object(M.W,'projection',projection):
            self.boot = self.append(351, files, {}, None, seal)
        return self.boot

    def verify_boot(self, plan=None, prior_config=None, prior_state=None):
        p, old = self.boot, self.boot_parent
        return R.verify_349_child(plan or p['intent']['plan'], p['config'],
                prior_config or old['config'], prior_state or old['state'], R.read_bound, R.os.path.lexists)

    def completion(self, claim=None):
        f, L = self.f, M.L
        f.fixture.layout.prefix = Path('/synthetic-prefix')
        self.storage_calls = []
        def verify(prefix):
            self.storage_calls.append(prefix)
            return copy.deepcopy(R.BOOT_EXECUTION_COMPLETION_CLAIM if claim is None else claim)
        rt = L.Runtime(f.config, f.config_sha, SimpleNamespace(verify_boot_execution_completion=verify),
                       SimpleNamespace(retirement_module=lambda:R), layout=f.fixture.layout, retirement=f.context)
        def read(path, expected=None, maximum=L.MAX_FRAME):
            raw = f.fixture.read(path, maximum)
            if expected is not None and expected != M.sha(raw):
                raise ValueError('Wrong fixture completion digest')
            return raw, M.sha(raw)
        with patch.object(L,'read',read):
            return rt.completion_transitions(f.state)

    def reseal_completed(self, mutate):
        p = self.boot
        mutate(p['completed'])
        self.put(p['journal']/'completed.json', p['completed'])
        p['verified']['upgradeReceipt']['sha256'] = M.H(p['completed'])
        self.put(p['journal']/'verified.json', p['verified'])

    def test_exact_successor_preserves_full_history_and_context(self):
        self.add_boot()
        before = dict(self.files)
        self.assertEqual(self.verify_current()['configSha256'], self.f.origin_sha)
        self.assertEqual(self.files, before)
        self.assertEqual(self.f.state['completedContext'], self.boot_parent['state']['completedContext'])
        self.assertEqual(self.f.state['lastCompleted'], self.boot_parent['state']['lastCompleted'])
        self.assertNotIn('monthlyLogRotation', self.boot['completed']['completionVerification'])

    def test_runtime_full_walk_uses_actual_intermediate_monthly_config(self):
        self.add_boot(); calls = []; actual = R.verify_347_child
        def check(plan, config, *args):
            calls.append(copy.deepcopy(config))
            self.assertEqual(config, self.boot_parent['config'])
            self.assertNotEqual(config, self.f.config)
            return actual(plan, config, *args)
        with patch.object(R,'verify_347_child',check):
            self.assertEqual(len(self.completion()), 8)
        self.assertEqual(len(calls), 1)
        self.assertEqual(self.storage_calls, [self.f.fixture.layout.prefix])

    def test_runtime_rechecks_actual_storage_claim(self):
        self.add_boot()
        with self.assertRaisesRegex(ValueError,'attestation differs'):
            self.completion({'ok':True})

    def test_runtime_rejects_type_substitution_and_duplicate_monthly_origin(self):
        self.add_boot(); original = copy.deepcopy(self.boot['completed'])
        for kind in ('typed-claim','monthly-origin'):
            self.boot['completed'] = copy.deepcopy(original)
            def mutate(done):
                proof = done['completionVerification']
                if kind == 'typed-claim':
                    proof['bootExecutionCompletion']['rawExecStartPreRecovered'] = 0
                else:
                    proof['monthlyLogRotation'] = R.MONTHLY_LOG_ROTATION
            self.reseal_completed(mutate)
            with self.subTest(kind=kind), self.assertRaisesRegex(ValueError,'attestation differs'):
                self.completion()

    def test_runtime_refuses_changed_intermediate_config(self):
        self.add_boot(); actual = R.verify_347_child
        def changed(plan, config, *args):
            config = copy.deepcopy(config); config['sourceCommit'] = 'f'*40
            return actual(plan, config, *args)
        with patch.object(R,'verify_347_child',changed), self.assertRaisesRegex(ValueError,'verification source|package or policy'):
            self.completion()

    def test_unsealed_successor_is_only_prospective(self):
        self.add_boot(seal=False)
        self.assertEqual(self.verify_current(False)['configSha256'], self.f.origin_sha)
        with self.assertRaises(FileNotFoundError):
            self.verify_current()

    def test_exact_parent_records_and_failed_terminal_required(self):
        self.add_boot()
        p = self.boot_parent
        for name in ('intent.json','completed.json','verified.json'):
            path = str(p['journal']/name)
            raw = self.files.pop(path)
            with self.subTest(name=name), self.assertRaises(FileNotFoundError):
                self.verify_boot()
            self.files[path] = raw
        for parent in (p,self.boot):
            path = parent['journal']/'verification-failed.json'
            self.put(path, {'failed':True})
            with self.subTest(parent=parent['state']['revision']), self.assertRaisesRegex(ValueError,'failed native status'):
                self.verify_boot()
            del self.files[str(path)]

    def test_descriptor_and_request_are_closed(self):
        self.add_boot()
        for key,value in (('schema','unknown'),('attestationSha256','0'*64)):
            wrong = copy.deepcopy(self.boot['intent']['plan'])
            wrong['request']['bootExecutionCompletion'][key] = value
            with self.subTest(key=key), self.assertRaisesRegex(ValueError,'exact sealed 349'):
                self.verify_boot(wrong)
        for key,value in (('monthlyLogRotation',R.MONTHLY_LOG_ROTATION),('extra',True)):
            wrong = copy.deepcopy(self.boot['intent']['plan']); wrong['request'][key] = value
            with self.subTest(key=key), self.assertRaisesRegex(ValueError,'exact sealed 349'):
                self.verify_boot(wrong)

    def test_parent_config_state_context_cycle_are_exact(self):
        self.add_boot()
        for key,value in (('revision',347),('completedContext',{}),('lastCompleted',{'cycleId':'foreign'})):
            wrong = copy.deepcopy(self.boot_parent['state']); wrong[key] = value
            with self.subTest(key=key), self.assertRaisesRegex(ValueError,'exact sealed 349'):
                self.verify_boot(prior_state=wrong)
        wrong = copy.deepcopy(self.boot_parent['config']); wrong['sourceCommit'] = '0'*40
        with self.assertRaisesRegex(ValueError,'exact sealed 349'):
            self.verify_boot(prior_config=wrong)

    def test_reviewed_claim_cannot_be_a_boolean_or_changed_execution(self):
        self.add_boot()
        for claim in (True, {}, dict(R.BOOT_EXECUTION_COMPLETION_CLAIM, rawExecStartPreRecovered=True),
                      dict(R.BOOT_EXECUTION_COMPLETION_CLAIM, rawExecStartPreRecovered=0),
                      dict(R.BOOT_EXECUTION_COMPLETION_CLAIM, execution={})):
            wrong = copy.deepcopy(self.boot['intent']['plan'])
            wrong['before']['completedReview']['bootExecutionCompletion'] = claim
            with self.subTest(claim=claim), self.assertRaisesRegex(ValueError,'reviewed claim'):
                self.verify_boot(wrong)

    def test_native_claim_requires_exact_fields_even_with_resealed_record(self):
        self.add_boot()
        self.reseal_completed(lambda done:done['completionVerification'].__setitem__('bootExecutionCompletion',True))
        with self.assertRaisesRegex(ValueError,'native claim'):
            self.verify_current()

    def test_monthly_origin_cannot_be_relabelled_as_new_completion(self):
        self.add_boot()
        self.reseal_completed(lambda done:done['completionVerification'].__setitem__('monthlyLogRotation',R.MONTHLY_LOG_ROTATION))
        with self.assertRaisesRegex(ValueError,'native claim'):
            self.verify_current()

    def test_unrelated_and_added_package_files_refuse(self):
        self.add_boot(files_mutate=lambda files:files.__setitem__('foreign.py',b'unrelated'))
        with self.assertRaisesRegex(ValueError,'file scope'):
            self.verify_current()

    def test_changed_unrelated_existing_module_refuses(self):
        self.add_boot(files_mutate=lambda files:files.__setitem__('deploy/proofofwork-ui-capacity.py',b'changed'))
        with self.assertRaisesRegex(ValueError,'file scope'):
            self.verify_current()

    def test_each_of_five_reviewed_modules_must_change(self):
        def unchanged(files):
            name = 'deploy/audit30/ui-storage.py'
            files[name] = self.files[str(Path(self.boot_parent['config']['package']['path'])/name)]
        self.add_boot(files_mutate=unchanged)
        with self.assertRaisesRegex(ValueError,'file scope'):
            self.verify_current()

    def test_matching_false_transport_cannot_replace_installed_bytes(self):
        self.add_boot()
        wrong = copy.deepcopy(self.boot['intent']['plan']); name = next(iter(wrong['payload']['files']))
        wrong['payload']['files'][name]['base64'] = base64.b64encode(b'false').decode()
        wrong['request']['verificationPayload']['files'] = copy.deepcopy(wrong['payload']['files'])
        with self.assertRaisesRegex(ValueError,'package bytes'):
            self.verify_boot(wrong)
        wrong = copy.deepcopy(self.boot['intent']['plan'])
        wrong['request']['verificationPayload']['config']['retentionPolicy'] = 'foreign'
        wrong['request']['verificationPayload']['configSha256'] = M.H(wrong['request']['verificationPayload']['config'])
        with self.assertRaisesRegex(ValueError,'verification source'):
            self.verify_boot(wrong)

    def test_missing_old_seal_and_arbitrary_extra_edge_still_refuse(self):
        self.add_boot()
        path = str(self.monthly['journal']/'verified.json'); raw = self.files.pop(path)
        with self.assertRaises(FileNotFoundError):
            self.verify_current()
        self.files[path] = raw
        self.f.upgrade(23)
        with self.assertRaisesRegex(ValueError,'direct package successor'):
            self.verify_current()
        with self.assertRaisesRegex(ValueError,'direct completed-cycle successor'):
            self.completion()


if __name__ == '__main__':
    unittest.main()
