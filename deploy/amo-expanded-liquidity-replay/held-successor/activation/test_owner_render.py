"""Actual archived-kernel composition checks; no runtime files are installed."""
import ast
import hashlib
import json
from pathlib import Path
import runpy
import sys
import types
import unittest
HERE=Path(__file__).resolve().parent
M=runpy.run_path(str(HERE/'owner_render.py'))
I=runpy.run_path(str(HERE/'incumbent_render.py'))
E=Path(sys.argv.pop(1)).resolve(strict=True) if len(sys.argv)>1 and not sys.argv[1].startswith('-') else None
H='a'*64
SOURCE={'sourceCommit':'b'*40,'sourceTree':'c'*40,'baselineCommit':'2084747c3f8c2a9928b0698254641b312edf1d1d',
        'sourceManifestSha256':'d'*64,'baselineSourceSha256':'e'*64,'candidateSourceSha256':'f'*64,'dependencySha256':H}
N='/var/lib/proofofwork/amo-standby/native-replay-bbbbbbbb-20261201'
PROFILE={'sourceBinding':SOURCE,'releaseId':'b'*12+'-20261201T080000Z','nativeRoot':N,
         'ownerUnit':'proofofwork-amo-production-owner-bbbbbbbb.service','ownerEntry':N+'/private-production-v1/owner_entry.py','bootId':'a'*32}

def loaded(raw,name):
    mod=types.ModuleType(name);mod.__file__='/source-review/'+name+'.py'
    exec(compile(raw,mod.__file__,'exec'),vars(mod));return mod

class Composition(unittest.TestCase):
    def test_concrete_source_bundle_has_separate_owner_and_authenticated_external_modules(self):
        if E is None:self.fail('Pass the retained original source fixture directory')
        node={name:b'export {};\n' for name in ('qualify-entry.mjs','publish-entry.mjs','reconcile-entry.mjs','original-entry.mjs','inspect-entry.mjs','capacity-entry.mjs')}
        dep=N+'/private-current-production-admission-v1/production_bundle.py'
        root=HERE.parents[1];names=('preflight.mjs','publish-cli.mjs','storage.mjs','../../server/db/native-transition-storage.mjs')
        manifest={'verifier':{('deploy/amo-expanded-liquidity-replay/'+name if not name.startswith('../../') else name[6:]):
                  hashlib.sha256((root/name).read_bytes()).hexdigest() for name in names}}
        raw=json.dumps(manifest).encode();source={**SOURCE,'sourceManifestSha256':hashlib.sha256(raw).hexdigest()}
        profile={**PROFILE,'sourceBinding':source}
        result=M['render_owner'](E,profile=profile,source_manifest=raw,baseline_sha256=H,node_files=node,
            node_inventory_sha256=M['sha'](M['inventory'](node)),dependencies={dep:H},external_modules={'production_bundle':dep})
        files=result['files'];entry=loaded(files['owner_entry.py'],'reviewed_production_entry')
        self.assertEqual(result['ownerRuntimeSha256'],M['sha'](files['RUNTIME.sha256']))
        self.assertEqual(entry.PROFILE,profile);self.assertEqual(entry.EXTERNAL_MODULES,{'production_bundle':dep})
        self.assertEqual(entry.SIBLINGS,{k:M['sha'](v) for k,v in files.items() if k not in ('owner_entry.py','RUNTIME.sha256')})
        gate=loaded(files['production_recovery.py'],'reviewed_production_recovery')
        effects=loaded(files['production_effects.py'],'reviewed_production_effects')
        observer=loaded(files['production_observer.py'],'reviewed_production_observer')
        plan=loaded(files['production_restore_plan.py'],'reviewed_production_restore_plan')
        self.assertEqual(gate.SOURCE,source)
        self.assertEqual(gate.REQUEST,'production-original-request.json')
        self.assertEqual(gate.QUAL,'production-qualification.bin')
        self.assertEqual(tuple(effects.KEEP),tuple(observer.RETAINED));self.assertEqual(tuple(plan.RETAINED),tuple(effects.KEEP))
        self.assertIn('electrs.service',effects.KEEP)
        self.assertTrue(hasattr(effects,'bind_production_node'));self.assertFalse(hasattr(effects,'bind_original_node'))
        self.assertIn(b"post = proof.get('independentNoCommitObserved') is True and proof.get('writerPermitAbsent') is not True",files['production_effects.py'])
        self.assertEqual(loaded(files['owner_host.py'],'reviewed_production_host').UNIT,PROFILE['ownerUnit'])
        for name,raw in files.items():
            if name.endswith('.py'):ast.parse(raw)

    def test_original_bounded_incumbent_and_child_kernel_compose_without_old_entry(self):
        if E is None:self.fail('Pass the retained original source fixture directory')
        root=HERE.parents[1];names=('preflight.mjs','publish-cli.mjs','storage.mjs','../../server/db/native-transition-storage.mjs')
        manifest={'verifier':{('deploy/amo-expanded-liquidity-replay/'+name if not name.startswith('../../') else name[6:]):
                  hashlib.sha256((root/name).read_bytes()).hexdigest() for name in names}}
        raw=json.dumps(manifest).encode();profile={**PROFILE,'sourceBinding':{**SOURCE,'sourceManifestSha256':hashlib.sha256(raw).hexdigest()}}
        files=I['render_incumbent'](E,profile=profile,source_manifest=raw)
        parent=loaded(files['production_incumbent_parent.py'],'reviewed_incumbent_parent')
        direct=loaded(files['production_direct_child.py'],'reviewed_direct_child')
        self.assertEqual(str(parent.ENTRY),N+'/private-production-v1/production-incumbent-entry.mjs')
        self.assertEqual(parent.PIN,M['sha'](files['production-incumbent-entry.mjs']))
        self.assertEqual(parent.UNIT,PROFILE['ownerUnit']);self.assertFalse(hasattr(direct,'run_child'))
        original=loaded((E/'amo-held-writer-child-v2.py').read_bytes(),'original_bounded_child')
        for name in ('pinned','bounded_collect','terminate_owned'):
            a,b=getattr(original,name).__code__,getattr(direct,name).__code__
            self.assertEqual(a.co_code,b.co_code);self.assertEqual(a.co_consts,b.co_consts)

    def test_owner_rejects_nonlocal_and_wrong_database_configuration(self):
        entry=loaded((HERE/'entry.py').read_bytes(),'production_entry_environment')
        good={'POW_INDEX_DATABASE_URL':'postgresql://test@127.0.0.1:5432/proof_indexer',
              'BITCOIN_RPC_URL':'http://127.0.0.1:8332','BITCOIN_RPC_USER':'fixture','BITCOIN_RPC_PASSWORD':'fixture'}
        self.assertEqual(entry.runtime_environment(good),good)
        for change in ({'POW_INDEX_DATABASE_URL':'postgresql://test@other:5432/proof_indexer'},
                       {'POW_INDEX_DATABASE_URL':'postgresql://test@127.0.0.1:55448/fixture'},
                       {'BITCOIN_RPC_URL':'https://remote.invalid/'},{'BITCOIN_RPC_PASSWORD':''}):
            with self.assertRaises(ValueError):entry.runtime_environment({**good,**change})

if __name__=='__main__':unittest.main()
