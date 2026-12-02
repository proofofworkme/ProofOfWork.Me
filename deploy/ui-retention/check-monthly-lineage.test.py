#!/usr/bin/env python3
"""Exact monthly successor proof using native repository ancestry validators.

Only synthetic authority pins and the in-memory evidence transport are replaced.
No private host receipt, /tmp builder, copied checkout or installed state is used.
"""
import base64
import copy
import importlib.util
from pathlib import Path
import unittest
from unittest.mock import patch

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('monthly_ancestry_fixture',
        HERE / 'check-amo-341-recovery.test.py')
M = importlib.util.module_from_spec(spec)
spec.loader.exec_module(M)
R = M.R


class Monthly(unittest.TestCase):
    setUp = M.Rehearsal.setUp
    put = M.Rehearsal.put
    remember = M.Rehearsal.remember
    exchange_records = M.Rehearsal.exchange_records
    add_ordinary_child = M.Rehearsal.add_ordinary_child
    add_reviewed_successor = M.Rehearsal.add_reviewed_successor
    completion = M.Rehearsal.completion
    def append(self,revision,files,extra,request,seal):
        if revision==341:
            files['deploy/audit30/ui-storage.py']=b'unchanged prior storage source'
            files['deploy/ui-retention/install_lifecycle.py']=b'unchanged prior installer source'
        return M.Rehearsal.append(self,revision,files,extra,request,seal)
    def add_monthly(self,mutate=None,files_mutate=None,seal=True):
        self.parent=self.add_reviewed_successor()
        p=self.parent
        pin={'config':M.H(p['config']),'state':M.H(p['state']),'package':p['config']['package']['sha256']}
        for n in ('intent.json','completed.json','verified.json'):pin[n]=M.sha(self.files[str(p['journal']/n)])
        self.stack.enter_context(patch.dict(R.SEALED_347,pin))
        files={name:self.files[str(Path(p['config']['package']['path'])/name)] for name in p['intent']['plan']['payload']['manifest']['files']}
        for name in R.SEALED_347_SUCCESSOR_FILES:files[name]=b'bounded monthly successor: '+name.encode()
        if files_mutate:files_mutate(files)
        original=M.W.projection
        def projection(plan):
            payload=plan['payload'];payload['files']={name:{'sha256':M.sha(raw),'bytes':len(raw),'base64':base64.b64encode(raw).decode()} for name,raw in files.items()}
            v=copy.deepcopy(payload);v['config']={k:x for k,x in v['config'].items() if k not in ('payloadRetirement','payloadRetirementSourceConfig')};v['configSha256']=M.H(v['config'])
            plan['request'].update(monthlyLogRotation=copy.deepcopy(R.MONTHLY_LOG_ROTATION),verificationPayload=v)
            if mutate:mutate(plan)
            return original(plan)
        with patch.object(M.W,'projection',projection):self.monthly=self.append(349,files,{},None,seal)
        return self.monthly
    def verify_current(self,sealed=True):
        f=self.f
        return f.context.verify_lifecycle_state(f.state,f.config_sha,config=f.config,verify_current_seal=sealed)
    def verify_edge(self,plan=None):
        p=self.monthly;old=self.parent
        return R.verify_347_child(plan or p['intent']['plan'],p['config'],old['config'],old['state'],R.read_bound,R.os.path.lexists)
    def test_monthly_exact_edge_preserves_full_historical_chain(self):
        self.add_monthly()
        before={k:v for k,v in self.files.items() if str(self.monthly['journal']) not in k and str(self.monthly['config']['package']['path']) not in k}
        self.assertEqual(self.verify_current()['configSha256'],self.f.origin_sha)
        self.assertEqual(before,{k:self.files[k] for k in before})
        self.assertEqual(self.f.state['completedContext'],self.parent['state']['completedContext'])
        self.assertEqual(self.f.state['lastCompleted'],self.parent['state']['lastCompleted'])
    def test_monthly_unsealed_candidate_requires_actual_seal_for_normal_reader(self):
        self.add_monthly(seal=False)
        self.assertEqual(self.verify_current(False)['configSha256'],self.f.origin_sha)
        with self.assertRaises(FileNotFoundError):self.verify_current()
    def test_monthly_unrelated_file_change_refuses(self):
        self.add_monthly(files_mutate=lambda files:files.__setitem__('deploy/proofofwork-ui-capacity.py',b'changed unrelated capacity'))
        with self.assertRaisesRegex(ValueError,'file scope'):self.verify_current()
    def test_monthly_added_file_refuses(self):
        self.add_monthly(files_mutate=lambda files:files.__setitem__('foreign.py',b'new'))
        with self.assertRaisesRegex(ValueError,'file scope'):self.verify_current()
    def test_monthly_partial_five_file_change_refuses(self):
        def mutate(files):files['deploy/audit30/ui-storage.py']=b'unchanged prior storage source'
        self.add_monthly(files_mutate=mutate)
        with self.assertRaisesRegex(ValueError,'file scope'):self.verify_current()
    def test_monthly_descriptor_and_request_refuse_unpinned_claims(self):
        self.add_monthly();real=self.monthly['intent']['plan']
        for key,value in [('model','future'),('observationSha256','0'*64)]:
            wrong=copy.deepcopy(real);wrong['request']['monthlyLogRotation'][key]=value
            with self.subTest(key=key),self.assertRaisesRegex(ValueError,'exact sealed 347'):self.verify_edge(wrong)
        wrong=copy.deepcopy(real);wrong['request']['extra']=True
        with self.assertRaisesRegex(ValueError,'exact sealed 347'):self.verify_edge(wrong)
    def test_monthly_parent_authority_and_failed_status_refuse(self):
        self.add_monthly();p=self.parent
        for n in ('intent.json','completed.json','verified.json'):
            path=str(p['journal']/n);raw=self.files.pop(path)
            with self.subTest(name=n),self.assertRaises(FileNotFoundError):self.verify_edge()
            self.files[path]=raw
        path=p['journal']/'verification-failed.json';self.put(path,{'failed':True})
        with self.assertRaisesRegex(ValueError,'failed native status'):self.verify_edge()
        del self.files[str(path)];self.put(self.monthly['journal']/'verification-failed.json',{'failed':True})
        with self.assertRaisesRegex(ValueError,'failed native status'):self.verify_edge()
    def test_monthly_readonly_verifier_config_and_manifest_must_match(self):
        self.add_monthly();real=self.monthly['intent']['plan']
        for kind in ('config','manifest','files'):
            wrong=copy.deepcopy(real);v=wrong['request']['verificationPayload']
            if kind=='config':v['config']['retentionPolicy']='foreign';v['configSha256']=M.H(v['config'])
            elif kind=='manifest':v['manifest']['sourceCommit']='0'*40
            else:del v['files'][next(iter(v['files']))]
            with self.subTest(kind=kind),self.assertRaisesRegex(ValueError,'verification source'):self.verify_edge(wrong)
    def test_monthly_even_matching_false_transport_envelopes_refuse(self):
        self.add_monthly();wrong=copy.deepcopy(self.monthly['intent']['plan'])
        k=next(iter(wrong['payload']['files']))
        wrong['payload']['files'][k]['base64']=base64.b64encode(b'false').decode()
        wrong['request']['verificationPayload']['files']=copy.deepcopy(wrong['payload']['files'])
        with self.assertRaisesRegex(ValueError,'package bytes'):self.verify_edge(wrong)
    def test_monthly_arbitrary_extra_successor_is_not_admitted(self):
        self.add_monthly();self.f.upgrade(22)
        with self.assertRaisesRegex(ValueError,'direct package successor'):self.verify_current()
        with self.assertRaisesRegex(ValueError,'direct completed-cycle successor'):self.completion()
    def test_monthly_runtime_walk_passes_checkpoint_config_to_real_345_verifier(self):
        self.add_monthly();calls=[];actual=R.verify_345_child
        def check(plan,config,*args):
            calls.append(copy.deepcopy(config))
            self.assertEqual(config,plan['payload']['config'])
            self.assertNotEqual(config,self.f.config)
            return actual(plan,config,*args)
        with patch.object(R,'verify_345_child',check):self.assertEqual(len(self.completion()),7)
        self.assertEqual(len(calls),1)
    def test_monthly_runtime_walk_refuses_altered_intermediate_config(self):
        self.add_monthly();actual=R.verify_345_child
        def altered(plan,config,*args):
            config=copy.deepcopy(config);config['sourceCommit']='f'*40
            return actual(plan,config,*args)
        with patch.object(R,'verify_345_child',altered),self.assertRaisesRegex(ValueError,'package or policy'):
            self.completion()
    def test_monthly_later_state_revision_does_not_rebase_parent_authority(self):
        self.add_monthly();self.f.state=copy.deepcopy(self.f.state);self.f.state['revision']+=4
        self.assertEqual(self.verify_current()['configSha256'],self.f.origin_sha)

class CandidateComposition(unittest.TestCase):
    """Actual candidate modules against the portable initial-347 evidence chain."""
    setUp=Monthly.setUp
    put=Monthly.put
    remember=Monthly.remember
    exchange_records=Monthly.exchange_records
    add_ordinary_child=Monthly.add_ordinary_child
    add_reviewed_successor=Monthly.add_reviewed_successor
    def append(self,revision,files,extra,request,seal):
        if revision==341:
            files['deploy/ui-retention/failed_prepare_repair.py']=(HERE/'failed_prepare_repair.py').read_bytes()
        if revision>=343:
            for name in M.NEW_FILES:
                files['deploy/ui-retention/'+name]=(HERE/name).read_bytes()
        return Monthly.append(self,revision,files,extra,request,seal)

    def test_initial_347_composes_candidate_modules_and_reauthenticates_context(self):
        import types
        I=M.load('install_lifecycle')
        p=self.add_reviewed_successor();f=self.f;actual=I.verifier_module
        old_manifest=p['intent']['plan']['payload']['manifest']
        changed={'deploy/audit30/ui-storage.py','deploy/audit30/ui-release-policy.py',
                 'deploy/ui-retention/lifecycle_remote.py','deploy/ui-retention/install_lifecycle.py',
                 'deploy/ui-retention/retirement_receipt.py'}
        blobs={name:self.files[str(Path(p['config']['package']['path'])/name)] for name in old_manifest['files']}
        for name in changed:blobs[name]=(HERE.parents[1]/name).read_bytes()
        payload={'files':{name:{'base64':base64.b64encode(raw).decode(),'bytes':len(raw),'sha256':M.sha(raw)} for name,raw in blobs.items()},
                 'manifest':{'files':{name:{'bytes':len(raw),'sha256':M.sha(raw)} for name,raw in blobs.items()}}}
        old_policy=actual(payload,'monthly_fixture_old_policy','deploy/audit30/ui-release-policy.py',{'_BOUND_STORAGE':types.SimpleNamespace(),'_BOUND_RETIREMENT':R})
        old=types.SimpleNamespace(config=p['config'],config_sha=M.H(p['config']),state=lambda:(f.state,M.H(f.state)),
             P=old_policy,C=object(),layout=f.fixture.layout,retirement=f.context,lock_fd=73)
        modules={};loads=[];before=dict(self.files)
        pin={'config':old.config_sha,'state':M.H(f.state),'package':old.config['package']['sha256'],
             'observation':'a'*64}
        def read(path,expected=None,maximum=16*1024**2):
            raw=f.fixture.read(path,maximum)
            if expected is not None and M.sha(raw)!=expected:raise ValueError('Fixture byte binding differs')
            return raw
        def recovery_facts(loader):
            def load():
                recovery=loader()
                self.assertEqual(recovery.__file__,'/bound/deploy/ui-retention/amo_341_recovery.py')
                self.assertIsNotNone(recovery._BOUND_AMO_341_EXCHANGE_SOURCE)
                recovery.AUTHORITY=copy.deepcopy(M.A.AUTHORITY)
                recovery.FAILED_JOURNAL=M.A.FAILED_JOURNAL
                return recovery
            return load
        def module(frame,name,relative,bindings=None):
            value=actual(frame,name,relative,bindings);modules[relative]=value
            if relative.endswith('/lifecycle_remote.py'):
                value.MONTHLY_ROTATION_COMPLETION=pin
                value.read=lambda path,expected=None,maximum=value.MAX_FRAME:(read(path,expected,maximum),M.sha(read(path,expected,maximum)))
                value.amo_341_recovery_module=recovery_facts(value.amo_341_recovery_module)
            elif relative.endswith('/ui-storage.py'):
                value.protected_pair=lambda layout,cache:f.fixture.pair
            elif relative.endswith('/retirement_receipt.py'):
                for key in ('PROPOSAL_SHA','INVENTORY_SHA','RESTORE_SHA','PRIOR_CONFIG_SHA','SOURCE_INDEX','RECOVERED_343','SEALED_345'):
                    setattr(value,key,copy.deepcopy(getattr(R,key)))
                value.read_raw_bound=f.fixture.read
                # Only synthetic authority/transport changes; both real byte-bound
                # unchanged helper loaders execute before applying fixture pins.
                value.amo_341_recovery_module=recovery_facts(value.amo_341_recovery_module)
                loader=value.load_verified_retirement
                def load(binding,layout,pair):
                    loads.append((copy.deepcopy(binding),layout,pair(layout)))
                    return loader(binding,layout,pair)
                value.load_verified_retirement=load
            return value
        # The portable ancestry fixture intentionally lacks unrelated package
        # roles; package-shape validation has its own real installer tests.
        with patch.object(I,'validate_payload'),patch.object(I,'read_bound',read),patch.object(I,'verifier_module',module):
            sealed=R.SEALED_347;del R.SEALED_347
            try:
                self.assertFalse(hasattr(old.P.retirement_module(),'SEALED_347'))
                runtime=I.monthly_rotation_verifier(payload,old,{'model':'pow-ui-held-census-rotating-logs-v3','observationSha256':pin['observation']})
            finally:R.SEALED_347=sealed
        candidate=runtime.P.retirement_module()
        self.assertIs(runtime.P.S,runtime.S);self.assertIs(runtime.P,modules['deploy/audit30/ui-release-policy.py'])
        self.assertIs(candidate,modules['deploy/ui-retention/retirement_receipt.py'])
        self.assertIsNot(runtime.retirement,f.context);self.assertIs(type(runtime.retirement),candidate.VerifiedRetirement)
        with self.assertRaises(ValueError):candidate.require_verified_retirement(f.context)
        self.assertIs(candidate.require_verified_retirement(runtime.retirement),runtime.retirement)
        self.assertEqual(loads,[(old.config['payloadRetirement'],old.layout,f.fixture.pair)])
        self.assertEqual(runtime.retirement.proof,f.context.proof);self.assertEqual(runtime.lock_fd,73)
        self.assertEqual(candidate._BOUND_FAILED_PREPARE_REPAIR.__file__,str(Path(old.config['package']['path'])/'deploy/ui-retention/failed_prepare_repair.py'))
        self.assertIn('deploy/ui-retention/failed_prepare_repair.py',runtime.monthly_companion_bindings)
        self.assertEqual(len(runtime.completion_transitions(f.state)),6)
        self.assertEqual(runtime.retirement.verify_lifecycle_state(f.state,f.config_sha,config=f.config)['configSha256'],f.origin_sha)
        self.assertEqual(self.files,before)
        with patch.object(I,'validate_payload'),patch.object(I,'read_bound',read),patch.object(I,'verifier_module',module):
            wrong=copy.deepcopy(payload)
            wrong['manifest']['files']['deploy/ui-retention/failed_prepare_repair.py']['sha256']='0'*64
            with self.assertRaisesRegex(ValueError,'unrelated package bytes'):
                I.monthly_rotation_verifier(wrong,old,{'model':'pow-ui-held-census-rotating-logs-v3','observationSha256':pin['observation']})
            terminal=self.files.pop(R.TERMINAL_PATH)
            try:
                with self.assertRaises(FileNotFoundError):
                    I.monthly_rotation_verifier(payload,old,{'model':'pow-ui-held-census-rotating-logs-v3','observationSha256':pin['observation']})
            finally:self.files[R.TERMINAL_PATH]=terminal
        self.assertEqual(self.files,before)


if __name__ == '__main__':
    unittest.main()
