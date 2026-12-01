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
