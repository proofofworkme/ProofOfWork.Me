"""Concrete source-pinned read-only incumbent child for the production owner."""
import ast
import hashlib
import json
from pathlib import Path
import runpy

HERE=Path(__file__).resolve().parent
R=runpy.run_path(str(HERE.parent/'restoration/render.py'))
B=runpy.run_path(str(HERE/'control_render.py'))['base']


def need(ok,why):
    if not ok:raise ValueError(why)


def sha(raw):return hashlib.sha256(raw.encode() if isinstance(raw,str) else raw).hexdigest()


def render_incumbent(evidence,*,profile,source_manifest):
    need(type(source_manifest) is bytes and sha(source_manifest)==profile['sourceBinding']['sourceManifestSha256'],
         'Independently pinned full incumbent source manifest required')
    manifest=json.loads(source_manifest)
    stage=Path('/opt/proofofwork-api-stage-'+profile['releaseId'])
    files=('preflight.mjs','publish-cli.mjs','storage.mjs','../../server/db/native-transition-storage.mjs')
    pins={}
    for name in files:
        relative=str((Path('deploy/amo-expanded-liquidity-replay')/name))
        if name.startswith('../../'):relative=name[6:]
        pin=manifest['verifier'][relative]
        raw=(HERE.parents[1]/name).read_bytes()
        need(sha(raw)==pin,'Incumbent dependency differs from candidate')
        pins[name]=pin
    reader=R['render_incumbent'](evidence,16)
    entry=R['original'](evidence,'inc_entry')
    entry=entry.replace(B['OLD_N'],profile['nativeRoot']).replace(B['OLD_RELEASE'],profile['releaseId'])
    entry=entry.replace('proofofwork-amo-held-rehearsal-eb1c7b45.service',profile['ownerUnit'])
    entry=entry.replace('proofofwork-amo-held-incumbent-inspect-v3-eb1c7b45.service',
                        'proofofwork-amo-production-incumbent-inspect-'+profile['sourceBinding']['sourceCommit'][:8]+'.service')
    entry=B['replace'](entry,'private-held-runtime-effects-v1','private-production-v1')
    entry=entry.replace('amo-held-incumbent-reader-v3.mjs','production-incumbent.mjs')
    entry=B['replace'](entry,R['PINS']['incumbent'][1],sha(reader))
    start=entry.index('const SS={');end=entry.index('const SMOKE=',start)
    entry=entry[:start]+'const SS='+json.dumps(pins,sort_keys=True,separators=(',',':'))+';\n'+entry[end:]
    parent=R['render_inc_parent'](evidence,sha(entry),16)
    parent=parent.replace(B['OLD_N'],profile['nativeRoot']).replace(
        'proofofwork-amo-held-rehearsal-eb1c7b45.service',profile['ownerUnit']).replace(
        'private-held-runtime-effects-v1/amo-held-incumbent-entry-'+str(R['MAX_BLOCKS'])+'.mjs',
        'private-production-v1/production-incumbent-entry.mjs')
    raw=(Path(evidence)/'amo-held-writer-child-v2.py').read_bytes()
    need(sha(raw)=='1d4ab7893f384913dc93b8105498d3282c48df54ada60c8af7124fa5cb48a64e','Original bounded direct-child kernel changed')
    lines=raw.decode().splitlines(keepends=True)
    keep=[]
    for node in ast.parse(raw).body:
        allowed=isinstance(node,(ast.Import,ast.ImportFrom)) or isinstance(node,ast.FunctionDef) and node.name in (
            'need','pinned','bounded_collect','terminate_owned') or isinstance(node,ast.Assign) and any(
            isinstance(t,ast.Name) and t.id in ('NODE','NODE_PIN','MAX_STDOUT') for t in node.targets)
        if allowed:keep.extend(lines[node.lineno-1:node.end_lineno])
    direct=''.join(keep)
    ast.parse(parent);ast.parse(direct)
    return {'production-incumbent.mjs':reader.encode(),'production-incumbent-entry.mjs':entry.encode(),
            'production_incumbent_parent.py':parent.encode(),'production_direct_child.py':direct.encode()}
