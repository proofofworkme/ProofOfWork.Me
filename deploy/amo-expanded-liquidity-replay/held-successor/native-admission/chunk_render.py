"""Render the concrete current prehold producer; never launch it or write payloads."""
import ast,hashlib,json,re,runpy
from pathlib import Path
HERE=Path(__file__).resolve().parent
OWNER=runpy.run_path(str(HERE.parent/'owner/compose.py'))
RELATIVE='deploy/amo-expanded-liquidity-replay/held-successor/native-admission/'
BASE='/data/amo-implementation-tests-20261201-xm9w4mzq'
def need(ok,why):
    if not ok:raise ValueError(why)
def sha(raw):return hashlib.sha256(raw).hexdigest()
def pin(x):return type(x) is str and re.fullmatch('[a-f0-9]{64}',x) is not None
def inventory(files):return ''.join(sha(raw)+'  '+name+'\n' for name,raw in sorted(files.items())).encode()
def literal(raw,name):
    nodes=ast.parse(raw).body
    for node in nodes:
        if isinstance(node,ast.Assign) and len(node.targets)==1 and isinstance(node.targets[0],ast.Name) and node.targets[0].id==name:return ast.literal_eval(node.value)
    raise ValueError('Missing source-bound literal '+name)
def render(*,source,release_id,manifest_bytes,boot_id,cold_files,prepared_root,private_invocation,python_sha256):
    manifest=OWNER['checked_source'](manifest_bytes,source,release_id)
    need(type(boot_id) is str and re.fullmatch('[a-f0-9]{32}',boot_id) and int(boot_id,16)>0 and
         type(private_invocation) is str and re.fullmatch('[a-f0-9]{32}',private_invocation) and int(private_invocation,16)>0 and pin(python_sha256),
         'Actual boot, genuine private invocation and Python executable digest required')
    need(prepared_root==BASE+'/prepared-stage-'+source['sourceCommit'][:12]+'-'+private_invocation,
         'This implementation verification is bound to the explicitly approved isolated prepared root')
    need(type(cold_files) is dict and {'RUNTIME.sha256','candidate_profile.py','chunk_source.py','chunk_observer.py','current_source_wire.py'}<=set(cold_files) and
         cold_files['RUNTIME.sha256']==inventory({k:v for k,v in cold_files.items() if k!='RUNTIME.sha256'}),
         'Concrete independently reviewed complete cold source closure required')
    need(literal(cold_files['candidate_profile.py'],'SOURCE')==source,'Current cold source identity differs')
    required=('chunk_census.py','chunk_entry.py','chunk_render.py','package_loader.py')
    for name in required:
        need(manifest['verifier'].get(RELATIVE+name)==sha((HERE/name).read_bytes()),'Current census helper absent from committed source: '+name)
    native=OWNER['scope'](release_id,source['sourceCommit'])['nativeRoot']
    binding={'format':'pow-amo-chunk-census-profile-v1','sourceBinding':source,'releaseId':release_id,'nativeRoot':native,
         'preparedRoot':prepared_root,'bootId':boot_id,'coldDirectory':native+'/private-current-cold-v1',
         'coldInventorySha256':sha(cold_files['RUNTIME.sha256']),'pythonSha256':python_sha256}
    files={'chunk_entry.py':(HERE/'chunk_entry.py').read_bytes(),'chunk_census.py':(HERE/'chunk_census.py').read_bytes(),
           'census_binding.py':('BINDING = '+repr(binding)+'\n').encode()}
    completed=runpy.run_path(str(HERE.parent/'native-provider/render.py'))['completed_held_wire_files'](source=source,release_id=release_id,manifest_bytes=manifest_bytes)
    reader=HERE.parent/'activation/rehearsal.py'
    need(manifest['verifier'].get('deploy/amo-expanded-liquidity-replay/held-successor/activation/rehearsal.py')==sha(reader.read_bytes()),'Genuine completed rehearsal reader absent from reviewed source')
    files.update(completed);files['completed_rehearsal.py']=reader.read_bytes();files['package_loader.py']=(HERE/'package_loader.py').read_bytes()
    for name,raw in files.items():compile(raw,name,'exec')
    files['RUNTIME.sha256']=inventory(files)
    return files
