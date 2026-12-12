#!/usr/bin/env python3
"""Fixture-only successor policy and publication-boundary checks."""
import copy
import importlib.util
from pathlib import Path
import types
import unittest
from unittest.mock import patch

HERE = Path(__file__).resolve().parent
def load(name, path):
    spec=importlib.util.spec_from_file_location(name,path)
    module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
    return module
P=load('retirement_policy_test', HERE.parent/'audit30/ui-release-policy.py')
L=load('retirement_lifecycle_test', HERE/'lifecycle_remote.py')
R=load('retirement_source_config_test', HERE/'retirement_receipt.py')
PAIR={'current':'064b6991ae2a-20261114T020148Z','previous':'e2669bc1fd32-20261112T163804Z'}
BASE='/var/backups/proofofwork-ui'
ROOT=BASE+'/rollback-roots'
ARCH=BASE+'/releases'
OLDROOTS=[ROOT+'/proofofwork-www-pre-e2669bc1fd32-20261112T163804Z',
          ROOT+'/proofofwork-www-pre-54088ca155bc-20261103T032112Z']
OLDARCH=[ARCH+'/proofofwork-ui-release-1042efea2aa1-20261112T074918Z.tgz',
         ARCH+'/proofofwork-ui-release-c3969c39c2b2-20261101T051206Z.tgz']
PATHS=[OLDARCH[0],OLDROOTS[0],OLDARCH[1],OLDROOTS[1]]
SIDECARS=[p+s for p in OLDARCH for s in ('.sha256','.provenance')]
class Context:
    source_admissions=[{'path':'old-admission','sha256':'1'*64}]
    source_retirements=[{'path':'old-retirement','sha256':'2'*64}]
    source_pair=PAIR
    proof={'model':'intentionally-retired-payloads-retained-evidence-v1','retiredPayloadPaths':PATHS}
    def __init__(self):self.scopes=0;self.payloads=0;self.lineages=0
    def is_retired(self,path):return path in PATHS
    def verify_scope(self,layout,pair=None):self.scopes+=1
    def verify_payloads(self,layout):self.payloads+=1
    def verify_lineage(self,index,admissions):self.lineages+=1

def typed(value):
    if not isinstance(value,Context):raise ValueError('Unverified retirement object')
def data(context=None):
    ctx=context or Context()
    return {'index':{'admissions':copy.deepcopy(ctx.source_admissions),
                     'completedRetirements':copy.deepcopy(ctx.source_retirements),
                     'payloadRetirement':copy.deepcopy(ctx.proof)},
            'admissions':[{'retainedPair':PAIR.copy()}],
            'roots':{p:{} for p in OLDROOTS},'assets':{p:{} for p in OLDARCH+SIDECARS},
            'retired':set(PATHS),'indexPath':'index','indexSha256':'a'*64,'migration':None}
class PolicyTests(unittest.TestCase):
    def test_untrusted_index_extension_rejected(self):
        with self.assertRaisesRegex(ValueError,'authenticated successor'):
            P.retirement_lineage(data(),None)
    def test_original_lineage(self):P.retirement_lineage(data(),Context())
    def test_changed_historical_admission_rejected(self):
        d=data();d['index']['admissions'][0]['sha256']='f'*64
        with self.assertRaisesRegex(ValueError,'immutable ancestor'):P.retirement_lineage(d,Context())
    def test_changed_historical_retirement_rejected(self):
        d=data();d['index']['completedRetirements'][0]['sha256']='f'*64
        with self.assertRaisesRegex(ValueError,'immutable ancestor'):P.retirement_lineage(d,Context())
    def test_scope_expansion_rejected(self):
        d=data();d['index']['payloadRetirement']['retiredPayloadPaths'].append('/var/www')
        with self.assertRaisesRegex(ValueError,'authority differs'):P.retirement_lineage(d,Context())
    def test_missing_admitted_payload_rejected(self):
        d=data();del d['roots'][OLDROOTS[0]]
        with self.assertRaisesRegex(ValueError,'admitted exact'):P.retirement_lineage(d,Context())
    def test_future_descendant(self):
        d=data();d['index']['admissions'].append({'path':'next','sha256':'b'*64})
        d['admissions'].append({'retainedPair':{'current':'next','previous':PAIR['current']}})
        P.retirement_lineage(d,Context())
    def test_future_skipped_predecessor_rejected(self):
        d=data();d['index']['admissions'].append({'path':'next','sha256':'b'*64})
        d['admissions'].append({'retainedPair':{'current':'next','previous':PAIR['previous']}})
        with self.assertRaisesRegex(ValueError,'immediate predecessor'):P.retirement_lineage(d,Context())
    def setup_scope(self):
        ctx=Context();d=data(ctx)
        layout=types.SimpleNamespace(live=Path('/var/www'),roots=Path(ROOT),archives=Path(ARCH))
        pair={k:{'path':'/var/www' if k=='current' else ROOT+'/proofofwork-www-pre-'+PAIR['current'],
                 'fields':{'release_id':rid,'archive_name':'proofofwork-ui-release-'+rid+'.tgz'}}
              for k,rid in PAIR.items()}
        holds=[{'snapshotSha256':{r:'f'*64,a:'f'*64,a+'.sha256':'f'*64,a+'.provenance':'f'*64}}
               for r,a in zip(OLDROOTS,OLDARCH)]
        return ctx,d,layout,pair,holds
    def run_scope(self,resurrect=False,bad_context=False):
        ctx,d,layout,pair,holds=self.setup_scope()
        with patch.object(P,'load_index',return_value=d), \
             patch.object(P,'retirement_module',return_value=types.SimpleNamespace(require_verified_retirement=typed)), \
             patch.object(P.S,'protected_pair',return_value=pair), \
             patch.object(P,'fallback_hold',return_value=holds[1]), \
             patch.object(P,'preserved_1042_hold',return_value=holds[0]), \
             patch.object(P,'verify_fallback_hold',side_effect=AssertionError('old payload reread')), \
             patch.object(P,'verify_1042_hold',side_effect=AssertionError('old payload reread')), \
             patch.object(P.os.path,'lexists',side_effect=lambda p:resurrect or p not in PATHS):
            out=P.policy_scope({'path':'index','sha256':'a'*64},layout,'a'*64,retirement={} if bad_context else ctx)
        return out,ctx
    def test_terminal_keeps_all_sidecars(self):
        out,ctx=self.run_scope();self.assertEqual(out['eligible'],[])
        self.assertEqual(out['verifiedRetiredPayloads'],ctx.proof)
        self.assertIn('historicalPayloadHolds',out)
        self.assertNotIn('preservedFallback',out)
        self.assertNotIn('preservedRelease1042',out)
        self.assertEqual(ctx.scopes,1)
    def test_reappeared_payload_rejected(self):
        with self.assertRaisesRegex(ValueError,'reappeared'):self.run_scope(resurrect=True)
    def test_arbitrary_context_rejected(self):
        with self.assertRaisesRegex(ValueError,'Unverified'):self.run_scope(bad_context=True)
    def test_runtime_package_identity_mismatch_rejected(self):
        storage=types.SimpleNamespace(Layout=lambda:object())
        policy=types.SimpleNamespace(retirement_module=lambda:types.SimpleNamespace(
            require_verified_retirement=typed,source_config=R.source_config))
        config={'statePath':'/unused','package':{'sha256':'a'*64},
                'payloadRetirement':{'mode':'complete','policyCodeSha256':'b'*64}}
        runtime=L.Runtime(config,'c'*64,storage,policy,retirement=Context())
        with self.assertRaisesRegex(ValueError,'Retirement policy identity differs from original package'):
            runtime.require_no_pending_payload_retirement()
    def test_runtime_authenticated_context_mismatch_rejected(self):
        storage=types.SimpleNamespace(Layout=lambda:object())
        policy=types.SimpleNamespace(retirement_module=lambda:types.SimpleNamespace(
            require_verified_retirement=typed,source_config=R.source_config))
        config={'statePath':'/unused','package':{'sha256':'a'*64},
                'payloadRetirement':{'mode':'complete','policyCodeSha256':'a'*64}}
        context=Context()
        context.proof=dict(context.proof,policyCodeSha256='b'*64)
        runtime=L.Runtime(config,'c'*64,storage,policy,retirement=context)
        with self.assertRaisesRegex(ValueError,'authenticated config'):
            runtime.require_no_pending_payload_retirement()
    def test_pending_dispatch_blocks_before_lock(self):
        storage=types.SimpleNamespace(Layout=lambda:object(),lock=lambda unused:self.fail('lock/read reached'))
        runtime=L.Runtime({'statePath':'/unused','payloadRetirement':{'mode':'pending'}},'a'*64,storage,object())
        with self.assertRaisesRegex(ValueError,'publication blocked'):runtime.dispatch('status',{})
    def test_complete_binding_without_context_rejected(self):
        storage=types.SimpleNamespace(Layout=lambda:object(),lock=lambda unused:self.fail('lock/read reached'))
        runtime=L.Runtime({'statePath':'/unused','payloadRetirement':{'mode':'complete'}},'a'*64,storage,object())
        with self.assertRaisesRegex(ValueError,'publication blocked'):runtime.dispatch('prepare-cycle',{})
class WalletPublicationPreservationTests(unittest.TestCase):
    def setUp(self):
        self.layout = types.SimpleNamespace(live=Path('/var/www'), roots=Path(ROOT),
                                            archives=Path(ARCH), evidence=Path(BASE) / 'evidence')
        self.first, self.second, self.introduced_by = P.WALLET_PRESERVATION_LINEAGE
        self.lineage = (self.first, self.second, self.introduced_by)
        self.rows = []
        self.admissions = []
        previous = PAIR['current']
        for position, release in enumerate(self.lineage):
            archive = f'{ARCH}/proofofwork-ui-release-{release}.tgz'
            root = f'{ROOT}/proofofwork-www-pre-{release}'
            digest = str(position + 1) * 64
            self.rows.append({
                'path': str(self.layout.evidence / f'audit30-policy-admission-release-{release}.json'),
                'sha256': P.WALLET_PREDECESSOR_ADMISSION_SHA256.get(release, digest),
            })
            self.admissions.append({
                'retainedPair': {'current': release, 'previous': previous},
                'roots': [{'path': root, 'fields': {'release_id': previous},
                           'snapshot': {'path': root, 'sha256': digest}}],
                'archives': [{'snapshot': {'path': archive, 'sha256': digest},
                              'sidecars': [{'path': archive + suffix, 'sha256': digest}
                                           for suffix in ('.sha256', '.provenance')]}],
            })
            previous = release
        self.expected_paths = {
            f'{ROOT}/proofofwork-www-pre-{self.second}',
            f'{ROOT}/proofofwork-www-pre-{self.introduced_by}',
        } | {f'{ARCH}/proofofwork-ui-release-{release}.tgz{suffix}'
             for release in self.lineage[:2] for suffix in ('', '.sha256', '.provenance')}

    def hold(self):
        return P.wallet_publication_hold(self.layout, self.rows, self.admissions)

    def test_activates_only_with_exact_introducing_admission(self):
        self.assertIsNone(P.wallet_publication_hold(self.layout, self.rows[:2], self.admissions[:2]))
        hold = self.hold()
        self.assertEqual(hold['model'], 'wallet-publication-preservation-v1')
        self.assertEqual(hold['introducedBy'], self.introduced_by)
        self.assertEqual(hold['admissions'], dict(zip(self.lineage, (row['sha256'] for row in self.rows))))
        self.assertEqual(set(hold['snapshotSha256']), self.expected_paths)

        self.rows.append({'path': 'later-admission', 'sha256': '4' * 64})
        self.admissions.append({'retainedPair': {'current': 'later', 'previous': self.introduced_by}})
        self.assertEqual(self.hold(), hold)

    def test_requires_pinned_predecessor_admissions(self):
        self.rows[0]['sha256'] = 'f' * 64
        with self.assertRaisesRegex(ValueError, 'admission differs'):
            self.hold()

    def test_requires_immediate_predecessors(self):
        self.admissions[2]['retainedPair']['previous'] = self.first
        with self.assertRaisesRegex(ValueError, 'immediate predecessor'):
            self.hold()

    def test_requires_all_sidecars(self):
        self.admissions[0]['archives'][0]['sidecars'].pop()
        with self.assertRaisesRegex(ValueError, 'paths differ'):
            self.hold()

    def setup_scope(self):
        context = Context()
        current, previous = self.introduced_by, self.second
        pair = {
            'current': {'path': str(self.layout.live),
                        'fields': {'release_id': current, 'archive_name': f'proofofwork-ui-release-{current}.tgz'}},
            'previous': copy.deepcopy(self.admissions[2]['roots'][0]),
        }
        pair['previous']['fields']['archive_name'] = f'proofofwork-ui-release-{previous}.tgz'
        earlier_root = copy.deepcopy(self.admissions[1]['roots'][0])
        previous_archive = copy.deepcopy(self.admissions[1]['archives'][0])
        earlier_archive = copy.deepcopy(self.admissions[0]['archives'][0])
        return context, pair, earlier_root, previous_archive, earlier_archive

    def test_physical_verification_reuses_current_prior_and_rechecks_older_group(self):
        _, pair, earlier_root, previous_archive, earlier_archive = self.setup_scope()
        previous_archive_path = previous_archive['snapshot']['path']
        earlier_archive_path = earlier_archive['snapshot']['path']

        def read_earlier(root_path, layout, cache):
            self.assertEqual(root_path, Path(earlier_root['path']))
            cache[earlier_archive_path] = earlier_archive
            return earlier_root

        with patch.object(P.S, 'release_proof', side_effect=read_earlier) as proof:
            P.verify_wallet_publication_hold(self.hold(), self.layout, pair,
                                             {previous_archive_path: previous_archive})
            proof.assert_called_once()
            earlier_archive['sidecars'][0]['sha256'] = 'f' * 64
            with self.assertRaisesRegex(ValueError, 'snapshots differ'):
                P.verify_wallet_publication_hold(self.hold(), self.layout, pair,
                                                 {previous_archive_path: previous_archive})

    def test_policy_scope_excludes_exact_preserved_paths(self):
        context, pair, _, _, _ = self.setup_scope()
        d = data(context)
        d['index']['admissions'] = self.rows
        d['admissions'] = self.admissions
        d['retired'] = set()
        d['roots'] = {p: {} for p in self.expected_paths if p.startswith(ROOT)}
        d['assets'] = {p: {} for p in self.expected_paths if p.startswith(ARCH)}
        hold = self.hold()
        with patch.object(P, 'load_index', return_value=d), \
             patch.object(P, 'verified_retirement'), \
             patch.object(P.S, 'protected_pair', return_value=pair), \
             patch.object(P.os.path, 'lexists', return_value=True), \
             patch.object(P, 'verify_wallet_publication_hold') as verify:
            scope = P.policy_scope({'path': 'index', 'sha256': 'a' * 64}, self.layout, 'a' * 64,
                                   retirement=context)
            verify.assert_called_once_with(hold, self.layout, pair, {})
            self.assertEqual(scope['eligible'], [])
            self.assertEqual(scope['historicalPayloadHolds']['walletPublicationPreservation'], hold)
            d['retired'].add(f'{ROOT}/proofofwork-www-pre-{self.second}')
            with self.assertRaisesRegex(ValueError, 'Retired object cannot enter'):
                P.policy_scope({'path': 'index', 'sha256': 'a' * 64}, self.layout, 'a' * 64,
                               retirement=context)


if __name__=='__main__':unittest.main()
