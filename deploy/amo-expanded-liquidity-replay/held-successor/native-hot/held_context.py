"""One exact held calibration capsule; no alternative private/owner authority."""
from pathlib import Path
import hashlib
import json
import os
import held_child
from current_binding import BINDING

CONFIG = BINDING['heldOwner']
_active = None
_selected = None


def need(ok, reason):
    if not ok: raise ValueError(reason)


def check_plan(plan, key, document):
    held_child.validate(document, CONFIG, 'hot', key)
    held = plan['held']
    need(document['tip']==plan['tip'] and document['owner']['supervisorInvocationId']==held['supervisorInvocationId']
         and all(document[k]==held[k] for k in ('qualifierInvocationId','qualificationSha256','holdSha256','authorizationSha256'))
         and document['preparation']['replay']==plan['replay'] and document['preparation']['coldLineage']==plan['coldLineage'],
         'Held hot plan differs from original owner and exact native preparation')
    return document


def capsule(plan, key):
    path=Path(CONFIG['nativeRoot'])/('held-rehearsal-'+plan['held']['supervisorInvocationId'])/('held-calibration-hot-'+key+'.json')
    raw,_=held_child.protected(path)
    document=json.loads(raw,object_pairs_hook=held_child.pairs)
    need(raw==held_child.canonical(document),'Held hot capsule is not canonical')
    return str(path),held_child.sha(raw),check_plan(plan,key,document)


def receipt_binding(plan=None, key=None):
    if plan is None:
        need(_active is not None and _selected is not None,'No active held hot capsule')
        guard()
        plan,key=_selected
    _,pin,document=capsule(plan,key)
    return {'heldCalibrationCapsuleSha256':pin,'holdSha256':document['holdSha256'],
            'qualificationSha256':document['qualificationSha256']}


def arguments(plan, key):
    path,pin,_=capsule(plan,key)
    return [path,pin]


def guard():
    need(_active is not None and _active() is True,'Actual held hot owner or child withdrew')
    return True


def begin_worker(plan,key,path,pin):
    global _active,_selected
    need(_active is None,'Repeated held hot child attachment')
    expected_path,expected_pin,document=capsule(plan,key)
    need(path==expected_path and pin==expected_pin,'Held hot CLI capsule differs')
    _active=held_child.attach(path,pin,config=CONFIG,kind='hot',plan_sha256=key)
    _selected=plan,key
    guard()
    return _active


def begin_owner(plan,key,scope,preparation,verify_owner):
    global _active,_selected
    need(_active is None,'Repeated held hot owner attachment')
    entry=Path(BINDING['nativeRoot'])/'private-current-held-hot-v1'/'disk_entry.py'
    raw,_=held_child.protected(entry,private=False,limit=2*1024**2)
    child={'kind':'hot','unit':'proofofwork-amo-held-hot-suffix-'+BINDING['sourceBinding']['sourceCommit'][:8]+'-'+plan['attempt']+'.service',
           'entry':str(entry),'entrySha256':held_child.sha(raw),'planSha256':key,'workSeconds':1680,'stopSeconds':120}
    issued=held_child.issue(scope,config=CONFIG,child=child,preparation=preparation,verify_owner=verify_owner)
    check_plan(plan,key,issued['document'])
    witness=held_child.Witness(issued['document'])
    def observed():
        _,pin,document=capsule(plan,key)
        need(pin==issued['sha256'] and document==issued['document'] and verify_owner() is True,'Held hot owner capsule changed')
        return witness()
    observed.document=issued['document']
    _active,_selected=observed,(plan,key)
    guard()
    return issued


def verify_completed(plan,key,apps,manager):
    """Completed custody is historical; never attach its expired child witness."""
    _,_,document=capsule(plan,key)
    start,end=int(document['issuedAtMonotonicNs']),int(document['endMonotonicNs'])
    need(type(apps) is list and len(apps)>0 and type(manager) is bytes,'Original held hot terminal set required')
    for raw in [*apps,manager]:
        need(type(raw) is bytes and 0<len(raw)<=65536,'Bounded actual held hot journal row required')
        row=json.loads(raw,object_pairs_hook=held_child.pairs)
        stamp=row.get('__MONOTONIC_TIMESTAMP')
        need(type(stamp) is str and stamp.isdigit() and start<=int(stamp)*1000<=end,
             'Held hot application or PID 1 terminal exceeds original child interval')
    return True
