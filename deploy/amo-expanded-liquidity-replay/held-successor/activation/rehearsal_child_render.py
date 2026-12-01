"""Compile one rollback-only capacity observer from the reviewed PID 1 launcher."""
import ast
from pathlib import Path

HERE=Path(__file__).resolve().parent


def assign(code,name,value):
    tree=ast.parse(code);nodes=[n for n in tree.body if isinstance(n,ast.Assign)
        and len(n.targets)==1 and isinstance(n.targets[0],ast.Name) and n.targets[0].id==name]
    if len(nodes)!=1:raise ValueError('Capacity launcher constant anchor changed: '+name)
    n=nodes[0];lines=code.splitlines(keepends=True)
    return ''.join(lines[:n.lineno-1])+name+' = '+repr(value)+'\n'+''.join(lines[n.end_lineno:])


def replace(code,a,b):
    if code.count(a)!=1:raise ValueError('Capacity launcher source anchor changed: '+a[:80])
    return code.replace(a,b)


def render_held_capacity_child():
    code=(HERE/'children.py').read_text()
    code=assign(code,'PHASES',{'capacity':'held-capacity-census-complete'})
    code=assign(code,'CEILINGS',{'capacity':900})
    code=replace(code,"unit='proofofwork-amo-production-'+action+'-'", "unit='proofofwork-amo-held-'+action+'-'")
    code=replace(code,"entry=profile['nativeRoot']+'/private-production-v1/'+action+'-entry.mjs'",
                     "entry=profile['nativeRoot']+'/private-held-capacity-v1/capacity-entry.mjs'")
    code=code.replace('pow-amo-production-child-','pow-amo-held-capacity-child-')
    code=code.replace("write('production-'+action", "write('held-'+action")
    code=code.replace('production child','held capacity child').replace('Production child','Held capacity child')
    code+="\n\ndef run_capacity(*,profile,attempt,owner_invocation,request_sha256,deadline,runtime_env,entry_sha256,protected,guard,write):\n    source=profile['sourceBinding'];root=profile['nativeRoot']\n    need(profile['ownerUnit']=='proofofwork-amo-held-rehearsal-'+source['sourceCommit'][:8]+'.service'\n         and profile['ownerEntry']==root+'/private-current-owner-v1/owner_entry.py'\n         and re.fullmatch('[a-f0-9]{32}',profile['bootId']), 'Exact original rollback owner required')\n    return run(profile=profile,action='capacity',attempt=attempt,owner_invocation=owner_invocation,\n        request_sha256=request_sha256,permit_sha256=None,deadline=deadline,runtime_env=runtime_env,\n        entry_sha256=entry_sha256,protected=protected,guard=guard,write=write)\n"
    ast.parse(code)
    return {'held_capacity_child.py':code.encode()}
