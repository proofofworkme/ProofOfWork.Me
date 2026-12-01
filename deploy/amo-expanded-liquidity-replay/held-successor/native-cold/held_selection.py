"""Reopen original private cold evidence and the actual successful held tail."""
import time
from pathlib import Path
import held_child,held_context,held_source,held_source_adapter,held_custody,held_plan,held_wal_suffix
from candidate_profile import SOURCE,COLD_HELD_CONFIG
from disk_split import canonical,digest
need=held_plan.need

def caller(path,pin):
    doc,identity=held_child.document(Path(path),pin)
    held_child.validate(doc,COLD_HELD_CONFIG,'hot',doc['child']['planSha256'])
    expected=Path(COLD_HELD_CONFIG['nativeRoot'])/('held-rehearsal-'+doc['owner']['supervisorInvocationId'])/('held-calibration-hot-'+doc['child']['planSha256']+'.json')
    need(Path(path)==expected,'Held cold readback caller is outside the actual owner scope')
    witness=held_child.Witness(doc)
    def guard():
        current,stamp=held_child.document(expected,pin)
        need(current==doc and stamp==identity,'Actual caller capsule changed')
        return witness()
    guard.document=doc;guard();return guard

def same_owner(cold,hot):
    keys=('config','owner','authorizationSha256','holdSha256','holdIdentity','tip','qualificationSha256','qualifierInvocationId',
          'phaseSha256','phaseEndMonotonicNs','restorationByMs','preparation')
    need(all(cold[k]==hot[k] for k in keys),'Cold completion belongs to another original owner, phase, held qualifier or preparation')

def run(argv,inventory):
    need(type(argv) is list and len(argv) in (2,5),'Expected current caller capsule and optional actual held cold completion')
    guard=caller(argv[0],argv[1]);scope=held_source.scope_from_guard(guard)
    deadline=min(time.monotonic()+840,int(guard.document['endMonotonicNs'])/1e9)
    return read_selection(argv[2:],inventory,guard,scope,deadline)

def read_selection(selector,inventory,guard,scope,deadline):
    need(type(selector) is list and len(selector) in (0,3),'Exact completed cold selector required')
    plan={'replay':guard.document['preparation']['replay'],'coldLineage':guard.document['preparation']['coldLineage']}
    q,prefix,private=held_source_adapter.preparation(plan,scope,guard,deadline)
    delta=q['tip']['height']-prefix['selected']['height']
    need(0<=delta<=16,'Fresh cold tail exceeds bounded maintenance readiness')
    measured=tail=key=cap_pin=None
    if delta:
        need(len(selector)==3,'New held rows require an actual independently stopped cold child')
        key,cap_path,cap_pin=selector
        p=held_plan.validate(held_custody.read_plan(key),inventory)
        need(digest(held_custody.encode(p))==key and p['before']==prefix['selected'] and p['tip']==q['tip'] and
             p['replay']==plan['replay'] and p['coldLineage']==plan['coldLineage'] and all(p['held'][k]==scope[k] for k in p['held']),
             'Completed cold plan differs from genuine held interval')
        _,expected_pin,cold=held_context.capsule(p,key)
        need(expected_pin==cap_pin,'Completed cold capsule pin differs');same_owner(cold,guard.document)
        held_context.begin_readback(p,key,cap_path,cap_pin,guard)
        rows=q['blocks'][p['before']['height']-977229:p['tip']['height']-977229]
        authority=held_custody.reopen_authority(key,inventory)
        measured=held_wal_suffix.verify_segment(rows,before_tip=p['before'],replay_sha256=p['replaySha256'],authority=authority)
        binding=held_context.receipt_binding(p,key)
        need(all(measured.get(k)==v for k,v in binding.items()) and measured['bootId']==scope['bootId'] and
             measured['invocationId'] not in (scope['supervisorInvocationId'],scope['qualifierInvocationId']) and
             int(cold['issuedAtMonotonicNs'])//1000<=measured['firstMonotonicUs']<measured['terminalMonotonicUs']<=int(cold['endMonotonicNs'])//1000 and
             authority.proof['planSha256']==key and authority.proof['invocationId']==measured['invocationId'] and
             authority.proof['receiptSha256']==measured['evidenceSha256'],
             'Held cold physical measurement escaped its original capsule or actual native terminal')
        tail={'before':p['before'],'tip':p['tip'],'planSha256':key,'measurement':measured}
    else:
        need(len(selector)==0 and q['tip']==prefix['selected']==private['tip'],'Zero advancement must not invent a fresh cold job')
    need(guard() is True and time.monotonic()<deadline,'Held readback owner or work interval withdrew')
    return {'format':'pow-amo-current-held-cold-selection-v1','sourceBinding':SOURCE,'tip':q['tip'],
            'qualificationSha256':scope['qualificationSha256'],'qualifierInvocationId':scope['qualifierInvocationId'],
            'replay':plan['replay'],'coldLineage':plan['coldLineage'],'requestSha256':key,'capsuleSha256':cap_pin,
            'historicalPrefix':private['historicalPrefix'],'segments':private['segments'],'heldTail':tail,
            'freshTailRequired':bool(delta),'physicalEvidenceVerified':True,'measuredWhileHeld':bool(delta),'publicationAuthority':False}
