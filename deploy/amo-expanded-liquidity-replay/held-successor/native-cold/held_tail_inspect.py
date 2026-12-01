"""Fixed current-size child readback of a genuinely completed rollback tail."""
import time
from pathlib import Path
import held_size_witness,held_source,held_context,held_plan,held_custody,held_tail_readback
from candidate_profile import SOURCE,N,COLD_HELD_CONFIG
from disk_split import canonical,digest
need=held_plan.need

def attach_size(owner_invocation):
    need(held_plan.pin(owner_invocation,32),'Exact current size owner invocation required')
    folder=Path(N)/('held-rehearsal-'+owner_invocation)
    raw=held_source.protected(folder/'held-capacity-request.json',65536);request=held_source.document(raw)
    need(raw==canonical(request) and request['format']=='pow-amo-held-capacity-request-v1' and
         request['publicationAuthority'] is False and request['supervisorInvocationId']==owner_invocation and
         request['sourceBinding']==SOURCE,
         'Actual current size request differs from completed tail selectors')
    input_sha=digest(canonical({k:v for k,v in request.items() if k not in ('sizeCapsulePath','sizeCapsuleSha256')}))
    # This distinct size observer proves that our immediate parent is the real
    # fixed Node capacity child, in its exact cgroup, under current owner locks.
    guard=held_size_witness.attach(request['sizeCapsulePath'],request['sizeCapsuleSha256'],
         config=COLD_HELD_CONFIG,kind='capacity',plan_sha256=input_sha)
    scope=held_source.scope_from_guard(guard)
    need(all(request[k]==scope[k] for k in ('supervisorInvocationId','supervisorPid','supervisorStartTicks','supervisorSha256','bootId',
         'attempt','tip','holdSha256','authorizationSha256','qualificationSha256','qualifierInvocationId')),
         'Current size capsule differs from actual owner, hold or qualifier')
    doc=guard.document;deadline=min(time.monotonic()+840,int(doc['issuedAtMonotonicNs'])/1e9+doc['child']['workSeconds'])
    return request,guard,scope,deadline,digest(raw),input_sha

def inspect_size(inventory,owner_invocation):
    need(held_plan.pin(inventory),'Exact current source inventory required')
    request,guard,scope,deadline,request_sha,input_sha=attach_size(owner_invocation)
    need(guard() is True and time.monotonic()<deadline,'Current size observer withdrew')
    return {'format':'pow-amo-held-size-observer-readback-v1','ownerInvocationId':owner_invocation,
         'requestSha256':request_sha,'inputSha256':input_sha,'capsuleSha256':request['sizeCapsuleSha256'],
         'qualificationSha256':scope['qualificationSha256'],'holdSha256':scope['holdSha256'],'tip':scope['tip'],'publicationAuthority':False}

def inspect_tail(inventory,key,path,cap_pin,owner_invocation):
    need(all(held_plan.pin(v) for v in (inventory,key,cap_pin)),'Exact completed rollback tail selectors required')
    request,guard,scope,deadline,_,_=attach_size(owner_invocation)
    need(request['tail']=={'planSha256':key,'capsulePath':path,'capsuleSha256':cap_pin},'Current size request tail selectors differ')
    q=held_source.read(scope,guard=guard,deadline=deadline)
    p=held_plan.validate(held_custody.read_plan(key),inventory)
    actual_path,actual_sha,_=held_context.capsule(p,key)
    need((actual_path,actual_sha)==(path,cap_pin),'Original completed cold capsule differs')
    descriptor,_=held_tail_readback.read_completed(key,inventory,scope,q,guard,deadline)
    need(guard() is True and time.monotonic()<deadline,'Current size observer withdrew after completed tail readback')
    return descriptor
