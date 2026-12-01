"""Exact attached cold child or independently reopened completed child capsule."""
from pathlib import Path
import time
import held_child
from candidate_profile import COLD_HELD_CONFIG as CONFIG
_active=None
_selected=None

def need(ok,message):
    if not ok:raise ValueError(message)
def check_plan(plan,key,doc):
    held_child.validate(doc,CONFIG,'cold',key)
    need(doc['tip']==plan['tip'] and doc['owner']['supervisorInvocationId']==plan['held']['supervisorInvocationId'] and
         all(doc[k]==plan['held'][k] for k in ('qualifierInvocationId','qualificationSha256','holdSha256','authorizationSha256')) and
         doc['preparation']['replay']==plan['replay'] and doc['preparation']['coldLineage']==plan['coldLineage'] and
         doc['child']['workSeconds']==780 and doc['child']['stopSeconds']==120,
         'Cold child must bind the actual fresh qualifier, original preparation and complete900s budget')
    return doc

def capsule(plan,key):
    path=Path(CONFIG['nativeRoot'])/('held-rehearsal-'+plan['held']['supervisorInvocationId'])/('held-calibration-cold-'+key+'.json')
    raw,_=held_child.protected(path);doc=held_child.json.loads(raw,object_pairs_hook=held_child.pairs)
    need(raw==held_child.canonical(doc),'Cold capsule is not canonical')
    return str(path),held_child.sha(raw),check_plan(plan,key,doc)

def guard():
    need(_active is not None and _active() is True,'Original held cold witness withdrew')
    return True

def begin_worker(plan,key,path,pin):
    global _active,_selected
    need(_active is None,'Repeated cold child attachment')
    expected_path,expected_pin,_=capsule(plan,key)
    need(path==expected_path and pin==expected_pin,'Cold command capsule differs')
    _active=held_child.attach(path,pin,config=CONFIG,kind='cold',plan_sha256=key);_selected=plan,key
    guard();return _active

def begin_readback(plan,key,path,pin,caller_guard):
    global _active,_selected
    need(_selected is None or _selected==(plan,key),'Different cold completed capsule selection')
    expected_path,expected_pin,doc=capsule(plan,key)
    need(path==expected_path and pin==expected_pin,'Completed cold capsule differs')
    need(callable(caller_guard) and caller_guard() is True,'Actual current held caller fence required')
    def observed():
        current_path,current_pin,current=capsule(plan,key)
        need((current_path,current_pin,current)==(path,pin,doc),'Completed cold capsule changed')
        return caller_guard()
    observed.document=doc;_active,_selected=observed,(plan,key)
    guard();return observed

def arguments(plan,key):
    path,pin,_=capsule(plan,key);return [path,pin]

def argv(plan,key):
    path,pin,doc=capsule(plan,key)
    return ['/usr/bin/python3','-I','-B',doc['child']['entry'],plan['launcherSha256'],key,path,pin]

def receipt_binding(plan=None,key=None):
    if plan is None:
        need(_selected is not None,'No independently selected cold capsule');plan,key=_selected
    _,pin,doc=capsule(plan,key)
    return {'heldCalibrationCapsuleSha256':pin,'holdSha256':doc['holdSha256'],'qualificationSha256':doc['qualificationSha256'],
            'qualifierInvocationId':doc['qualifierInvocationId'],'supervisorInvocationId':doc['owner']['supervisorInvocationId'],
            'authorizationSha256':doc['authorizationSha256'],'measuredWhileHeld':True}

def work_deadline():
    guard();doc=_active.document
    return int(doc['issuedAtMonotonicNs'])/1e9+doc['child']['workSeconds']

def verify_service(plan,key,launcher):
    guard();doc=_active.document
    need(plan['launcherSha256']==launcher and doc['child']['planSha256']==key,'Cold service plan differs')
    names=['RuntimeMaxUSec','TimeoutStopUSec','MemoryMax','MemorySwapMax','TasksMax','KillMode','CPUQuotaPerSecUSec']
    raw=held_child.subprocess.check_output(['/usr/bin/systemctl','show',doc['child']['unit'],'--property='+','.join(names)],timeout=4)
    row=dict(line.split('=',1) for line in raw.decode().strip().splitlines())
    need(row=={'RuntimeMaxUSec':'14min','TimeoutStopUSec':'1min','MemoryMax':'3221225472','MemorySwapMax':'0',
               'TasksMax':'64','KillMode':'mixed','CPUQuotaPerSecUSec':'2s'},'Cold child must retain780work+60cleanstop+60PID1 final stop and physical resource bounds')
    need(time.monotonic()<work_deadline(),'Cold dispatch exhausted work interval')
    return argv(plan,key)


def begin_owner(plan,key,scope,preparation,verify_owner):
    global _active,_selected
    need(_active is None and verify_owner() is True,'Actual cold owner attachment required')
    import held_launcher
    entry=Path(CONFIG['nativeRoot'])/'private-current-cold-v1/held_entry.py'
    raw,_=held_child.protected(entry,private=False,limit=256*1024)
    child={'kind':'cold','unit':held_launcher.scope(plan)[2],'entry':str(entry),'entrySha256':held_child.sha(raw),
           'planSha256':key,'workSeconds':780,'stopSeconds':120}
    issued=held_child.issue(scope,config=CONFIG,child=child,preparation=preparation,verify_owner=verify_owner)
    check_plan(plan,key,issued['document']);witness=held_child.Witness(issued['document'])
    def observed():
        _,pin,doc=capsule(plan,key)
        need(pin==issued['sha256'] and doc==issued['document'] and verify_owner() is True,'Actual cold owner capsule changed')
        return witness()
    observed.document=issued['document'];_active,_selected=observed,(plan,key);guard();return issued
