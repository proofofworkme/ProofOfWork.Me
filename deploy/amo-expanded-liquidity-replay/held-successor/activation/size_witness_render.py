"""Compile a distinct current size observer from the original held-child fence.

The old calibration capsule never becomes current authority. A new capsule binds
its own size-phase input descriptor; the final request then pins that capsule.
"""
import ast
from pathlib import Path
import runpy
HERE=Path(__file__).resolve().parent
HELPERS=runpy.run_path(str(HERE/'rehearsal_child_render.py'))
assign,replace=HELPERS['assign'],HELPERS['replace']


def render_size_witness():
    code=(HERE.parent/'owner/held_child.py').read_text()
    code=assign(code,'FORMAT','pow-amo-held-size-observer-v1')
    code=replace(code,"kind in ('cold', 'hot')", "kind == 'capacity'")
    code=replace(code,"child['unit'] != config['ownerUnit']", "child['unit'] == 'proofofwork-amo-held-capacity-'+config['releaseId'][:8]+'-'+owner['attempt']+'.service'")
    code=replace(code,"Path(child['entry']).name in ('disk_entry.py', 'held_entry.py')",
        "child['entry'] == config['nativeRoot']+'/private-held-capacity-v1/capacity-entry.mjs'")
    code=replace(code,"child['stopSeconds'] >= 60", "child['stopSeconds'] == 90")
    code=replace(code,"(900 if kind == 'cold' else 1800)", "900")
    code=code.replace('held-phase-calibrate.json','held-phase-size.json')
    code=replace(code,"phase['phase'] == 'calibrate'", "phase['phase'] == 'size'")
    code=replace(code,"phase['phaseMaxMs'] <= 2760000", "phase['phaseMaxMs'] <= 900000")
    code=code.replace("'held-calibration-'", "'held-size-'")
    code=replace(code,"process(c['MainPID'], d['child']['unit'], d['child']['entry'], d['child']['entrySha256'], d['child']['planSha256'])",
        "capacity_process(c['MainPID'],d)")
    code=replace(code,"c['MainPID'] in (str(os.getpid()), str(os.getppid()))", "c['MainPID'] == str(os.getppid())")
    code+=CAPACITY_PROCESS
    ast.parse(code)
    return {'held_size_witness.py':code.encode()}


CAPACITY_PROCESS = r'''
NODE=Path('/opt/node-v24.18.0-linux-x64/bin/node')
NODE_SHA='41a74efb34cbde5c7632cdac0cf8bd1a14d0b8d73dc1e82755014d9a9ce70f5c'
_node_stamp=None


def capacity_process(pid,doc):
    global _node_stamp
    child,owner,config=doc['child'],doc['owner'],doc['config'];proc=Path('/proc')/pid
    before=(proc/'stat').read_text().rpartition(')')[2].split();status=(proc/'status').read_text()
    need(before[0] not in ('Z','X') and re.search(r'^Uid:\s+0\s+0\s+0\s+0$',status,re.M)
         and re.search(r'^Gid:\s+0\s+0\s+0\s+0$',status,re.M)
         and (proc/'cgroup').read_text().strip()=='0::/system.slice/'+child['unit']
         and os.path.samefile(proc/'exe',NODE), 'Current capacity process principal or cgroup differs')
    argv=(proc/'cmdline').read_bytes().split(b'\0')
    need(len(argv)==5 and argv[:3]==[os.fsencode(NODE),child['entry'].encode(),owner['supervisorInvocationId'].encode()]
         and argv[-1]==b'' and re.fullmatch(rb'[a-f0-9]{64}',argv[3]), 'Actual fixed capacity child command differs')
    request_path=Path(config['nativeRoot'])/('held-rehearsal-'+owner['supervisorInvocationId'])/'held-capacity-request.json'
    request,_=document(request_path,argv[3].decode())
    capsule=Path(config['nativeRoot'])/('held-rehearsal-'+owner['supervisorInvocationId'])/('held-size-capacity-'+child['planSha256']+'.json')
    need(request['sizeCapsulePath']==str(capsule) and request['sizeCapsuleSha256']==sha(canonical(doc))
         and sha(canonical({k:v for k,v in request.items() if k not in ('sizeCapsulePath','sizeCapsuleSha256')}))==child['planSha256'],
         'Capacity request does not bind this current size capsule and original input descriptor')
    protected(child['entry'],child['entrySha256'],private=False,limit=2*1024**2)
    parents(NODE);st=NODE.lstat();node_identity=tuple(stamp(st))+(st.st_mtime_ns,st.st_nlink)
    need(stat.S_ISREG(st.st_mode) and st.st_uid==st.st_gid==0 and st.st_nlink==1 and not st.st_mode&0o022
         and 0<st.st_size<=256*1024**2,'Protected current Node executable required')
    if _node_stamp is None:
        with os.fdopen(os.open(NODE,os.O_RDONLY|os.O_NOFOLLOW|os.O_NOATIME|os.O_NONBLOCK),'rb') as stream:
            raw=stream.read(256*1024**2+1)
            need(len(raw)==st.st_size and sha(raw)==NODE_SHA and st==os.fstat(stream.fileno())==NODE.lstat(),
                 'Exact current Node executable changed')
        _node_stamp=node_identity
    need(node_identity==_node_stamp,'Current Node executable incarnation changed')
    after=(proc/'stat').read_text().rpartition(')')[2].split()
    need(before[19]==after[19] and after[0] not in ('Z','X'),'Capacity child process birth changed')
    return before[19]
'''
