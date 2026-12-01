"""Memory-only current provider source binding and generated native integration checks."""
import copy
import hashlib
import importlib.util
import json
from pathlib import Path
import sys
import unittest
HERE=Path(__file__).resolve().parent
E=Path(sys.argv[1]) if len(sys.argv)==2 else HERE.parents[4]/'amo-release-resume-evidence'
if len(sys.argv)==2:sys.argv[:]=sys.argv[:1]
spec=importlib.util.spec_from_file_location('provider_renderer',HERE/'render.py')
r=importlib.util.module_from_spec(spec);spec.loader.exec_module(r)
def sha(raw):return hashlib.sha256(raw).hexdigest()
def json_bytes(x):return json.dumps(x,separators=(',',':')).encode()
rows={'fixture-engine.mjs':{'active':'d'*64,'composed':'e'*64}}
manifest={'format':'work-amo-expanded-liquidity-replay-sources-v1','sourceCommit':'a'*40,'sourceTree':'b'*40,
 'baselineCommit':'2084747c3f8c2a9928b0698254641b312edf1d1d','dependencySha256':'c'*64,
 'activeRoot':'/opt/proofofwork-api','baselineRoot':'/opt/fixture-old','candidateRoot':'/opt/fixture-current','files':rows,
 'verifier':{r.RELATIVE+n:sha((HERE/n).read_bytes()) for n in ('replay.mjs','sessions.mjs','disk_source.py','render.py')}}
m=json_bytes(manifest)
source={k:manifest[k] for k in ('sourceCommit','sourceTree','baselineCommit','dependencySha256')}
source.update(sourceManifestSha256=sha(m),baselineSourceSha256=sha(json_bytes([[n,v['active']] for n,v in rows.items()])),
 candidateSourceSha256=sha(json_bytes([[n,v['composed']] for n,v in rows.items()])))
prefix={'entrySha256':'e98d341b20aad2e1a3ec7012b3548fe866201edbb1c9913d4ebc5fce972f96f4',
 'authoritySha256':'72aa1d2e274504f315a5aa60695b90ec0c642e3f9d101597581c81a3d3760193',
 'invocationId':'1'*32,'planSha256':'2'*64,'resultSha256':'3'*64,'qualificationSha256':'4'*64}
args=dict(source=source,release_id='a'*12+'-20261201T120000Z',manifest_bytes=m,boot_id='5'*32,prefix=prefix)
class ProviderRender(unittest.TestCase):
 def test_actual_adapter_is_source_pinned_and_retained_peer_is_authentic(self):
  binding=r.binding(**args)
  generated=r.source_files(E,binding_bytes=binding,binding_sha256=sha(binding),**{k:v for k,v in args.items() if k!='prefix'},
    cold_entry_sha256='6'*64,cold_inventory_sha256='7'*64)
  self.assertEqual(set(generated),{'disk_source.py','disk_source_peer.py','original_canonical.py','provider_binding.py'})
  self.assertEqual(generated['disk_source.py'],(HERE/'disk_source.py').read_bytes())
  self.assertIn(b'-c temp_file_limit=0',generated['disk_source_peer.py'])
  self.assertIn(b"return index,head",generated['original_canonical.py'])
  self.assertIn(b'private-current-cold-v1/disk_entry.py',generated['provider_binding.py'])
  for n,b in generated.items():compile(b,n,'exec')
 def test_arbitrary_manifest_or_original_entry_cannot_be_relabelled(self):
  for mutate in (lambda a:a['source'].update(sourceTree='0'*40),lambda a:a.update(boot_id='0'*32),
                 lambda a:a['prefix'].update(entrySha256='9'*64),lambda a:a['prefix'].update(authoritySha256='9'*64)):
   bad=copy.deepcopy(args);mutate(bad)
   with self.assertRaises(ValueError):r.binding(**bad)
  changed=copy.deepcopy(manifest);del changed['verifier'][r.RELATIVE+'disk_source.py']
  raw=json_bytes(changed);bad={**args,'manifest_bytes':raw,'source':{**source,'sourceManifestSha256':sha(raw)}}
  with self.assertRaisesRegex(ValueError,'absent from committed manifest'):r.binding(**bad)
 def test_source_adapter_requires_independent_binding_and_cold_inventory(self):
  binding=r.binding(**args)
  good=dict(binding_bytes=binding,binding_sha256=sha(binding),**{k:v for k,v in args.items() if k!='prefix'},cold_entry_sha256='6'*64,cold_inventory_sha256='7'*64)
  for change in ({'binding_sha256':'0'*64},{'cold_inventory_sha256':'short'},{'cold_entry_sha256':None}):
   with self.assertRaises(ValueError):r.source_files(E,**{**good,**change})
if __name__=='__main__':unittest.main()
