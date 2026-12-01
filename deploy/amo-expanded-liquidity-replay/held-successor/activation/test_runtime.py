"""Pure scope/source checks; actual file-exchange fixture runs on the VPS only."""
import base64
import copy
import hashlib
from pathlib import Path
import runpy
import types
import unittest
HERE=Path(__file__).resolve().parent
m=runpy.run_path(str(HERE/'runtime.py'))
ROOT=HERE.parents[3]
RAW=(ROOT/'deploy/amo-browse/scoped-node.py').read_bytes()
H='a'*64
SOURCE={k:('b'*40 if k in ('sourceCommit','sourceTree','baselineCommit') else H) for k in m['SOURCE_FIELDS']}
RELEASE='b'*12+'-20261201T080000Z'

def fixture():
    raw=b'export {};\n';digest=hashlib.sha256(raw).hexdigest()
    return {'format':'pow-amo-held-publication-runtime-plan-v1','releaseId':RELEASE,'sourceBinding':copy.deepcopy(SOURCE),
            'baselineHead':'c'*40,'nodeSha256':m['NODE_SHA256'],'controllerSha256':m['SCOPED_SOURCE_SHA256'],
            'dependencies':{'package.json':H,'package-lock.json':H},
            'sourceMetadata':{p:{'uid':0,'gid':986,'mode':0o644} for p in m['PATHS']},
            'sources':[{'path':p,'before':None if p=='server/db/expanded-batch-parent.mjs' else H,
                        'after':digest,'candidateSha256':digest,'base64':base64.b64encode(raw).decode()} for p in sorted(m['PATHS'])],
            'publicationAuthority':False}

class RuntimeTests(unittest.TestCase):
    def test_plan_is_exact_source_delta_without_publication_permission(self):
        value=fixture();out=m['validate_plan'](value,SOURCE,RELEASE)
        self.assertEqual(set(out),m['PATHS']);self.assertEqual(len(out),18)
        self.assertEqual(len({r['path'] for r in value['sources']}),len(value['sources']))

    def test_unapproved_paths_metadata_bytes_and_authority_refuse(self):
        for mutate in (lambda d:d.update(publicationAuthority=True),
                       lambda d:d['sources'][0].update(path='../../etc/passwd'),
                       lambda d:d['sources'][0].update(base64='eA=='),
                       lambda d:d['sources'].append(d['sources'][0]),
                       lambda d:d['sourceMetadata']['server/proof-api.mjs'].update(mode=0o666),
                       lambda d:d['sourceMetadata']['server/proof-api.mjs'].update(uid=1000),
                       lambda d:d.update(nodeSha256='d'*64),
                       lambda d:d.update(controllerSha256='d'*64),
                       lambda d:d['dependencies'].pop('package-lock.json')):
            value=fixture();mutate(value)
            with self.assertRaises(ValueError):m['validate_plan'](value,SOURCE,RELEASE)

    def test_actual_scoped_exchange_and_dependency_kernel_are_unchanged(self):
        original=types.ModuleType('original_scoped_fixture')
        exec(compile(RAW,'<original-scoped-fixture>','exec'),vars(original))
        adapted=m['controller'](RAW,fixture()['sources'])
        for name in ('install','fence','metadata_fence','safe_read','dependency_closure','durable','sync'):
            before,after=getattr(original,name).__code__,getattr(adapted,name).__code__
            self.assertEqual(before.co_code,after.co_code);self.assertEqual(before.co_consts,after.co_consts)
        self.assertEqual(adapted.ALLOWED,m['PATHS'])
        self.assertEqual(adapted.NEW,{'server/db/expanded-batch-parent.mjs'})
        with self.assertRaises(ValueError):m['controller'](RAW+b'\n',fixture()['sources'])

    def test_measured_eighteen_file_plan_and_original_ownership_fit_finite_v2(self):
        value=fixture();value['format']='pow-amo-held-publication-runtime-plan-v2'
        value['sourceDirectories']={'declarations':{'before':None,'after':{'uid':0,'gid':0,'mode':0o755}}}
        for row in value['sources']:
            raw=(ROOT/row['path']).read_bytes();row.update(after=m['sha'](raw),candidateSha256=m['sha'](raw),base64=base64.b64encode(raw).decode())
            if row['path']==m['DECLARATION']:row['before']=None
            value['sourceMetadata'][row['path']]={'uid':1000,'gid':1000,'mode':0o640}
        decoded=m['validate_plan'](value,SOURCE,RELEASE)
        self.assertEqual(sum(map(len,decoded.values())),6366297)
        self.assertGreater(sum(map(len,decoded.values())),m['MAX_SOURCE_BYTES'])
        self.assertGreater(len(m['canonical'](value)),8*1024**2)
        self.assertLess(len(m['canonical'](value)),m['MAX_PLAN_BYTES'])
        # v1 has no implicit missing-parent claim and retains its original shape.
        self.assertEqual(len(m['validate_plan'](fixture(),SOURCE,RELEASE)),18)

    def test_individual_total_and_encoded_plan_limits_are_independent(self):
        value=fixture();raw=b'x'*(m['MAX_SOURCE_BYTES']+1);row=value['sources'][0]
        row.update(after=m['sha'](raw),base64=base64.b64encode(raw).decode())
        with self.assertRaisesRegex(ValueError,'content'):m['validate_plan'](value,SOURCE,RELEASE)
        value=fixture();raw=b'x'*(m['MAX_TOTAL_SOURCE_BYTES']//18+1)
        for row in value['sources']:row.update(after=m['sha'](raw),base64=base64.b64encode(raw).decode())
        with self.assertRaisesRegex(ValueError,'measured source allowance'):m['validate_plan'](value,SOURCE,RELEASE)
        value=fixture();value['dependencies']['package.json']='x'*m['MAX_PLAN_BYTES']
        with self.assertRaisesRegex(ValueError,'Exact reviewed runtime plan'):m['validate_plan'](value,SOURCE,RELEASE)

    def test_directory_contract_refuses_unreviewed_paths_metadata_and_before_state(self):
        value=fixture();value['format']='pow-amo-held-publication-runtime-plan-v2'
        value['sourceDirectories']={'declarations':{'before':None,'after':{'uid':0,'gid':0,'mode':0o755}}}
        declaration=next(r for r in value['sources'] if r['path']==m['DECLARATION']);declaration['before']=None
        m['validate_plan'](value,SOURCE,RELEASE)
        for mutate in (lambda d:d['sourceDirectories'].update(other=d['sourceDirectories']['declarations']),
                       lambda d:d['sourceDirectories']['declarations']['after'].update(uid=1000,gid=1000),
                       lambda d:d['sourceDirectories']['declarations']['after'].update(mode=0o777),
                       lambda d:next(r for r in d['sources'] if r['path']==m['DECLARATION']).update(before=H)):
            bad=copy.deepcopy(value);mutate(bad)
            with self.assertRaises(ValueError):m['validate_plan'](bad,SOURCE,RELEASE)
        old={'device':1,'inode':2,'uid':1000,'gid':1000,'mode':0o750}
        value['sourceDirectories']['declarations']={'before':old,'after':{k:old[k] for k in ('uid','gid','mode')}}
        m['validate_plan'](value,SOURCE,RELEASE)
        value['sourceDirectories']['declarations']['after']['mode']=0o755
        with self.assertRaises(ValueError):m['validate_plan'](value,SOURCE,RELEASE)

    def test_runtime_is_bound_to_native_composition_and_independent_plan_pin(self):
        plan=fixture();manifest={'sourceCommit':SOURCE['sourceCommit'],'sourceTree':SOURCE['sourceTree'],
                                'activeRoot':'/opt/proofofwork-api','files':{}}
        raw=m['canonical'](manifest);source={**SOURCE,'sourceManifestSha256':m['sha'](raw)}
        plan['sourceBinding']=source
        args=dict(plan=plan,source_manifest=raw,source=source,release=RELEASE,
                  scope='/var/lib/proofofwork/amo-standby/native-replay-bbbbbbbb-20261201/production-owner-'+'d'*32,
                  scoped_source=RAW,guard=lambda:True,verify_admission_closed=lambda:True,plan_sha256=m['sha'](m['canonical'](plan)))
        self.assertEqual(m['RuntimeDelta'](**args).plan_sha256,args['plan_sha256'])
        with self.assertRaises(ValueError):m['RuntimeDelta'](**{**args,'plan_sha256':H})
        with self.assertRaises(ValueError):m['RuntimeDelta'](**{**args,'scope':'/tmp/arbitrary'})
        with self.assertRaises(ValueError):m['RuntimeDelta'](**{**args,'verify_admission_closed':None})

if __name__=='__main__':unittest.main()
