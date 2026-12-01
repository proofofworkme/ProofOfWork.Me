"""Completed production cold readback fenced by the actual still-live owner.

The original cold capsule remains immutable and may be expired. The official
production inspector reopens current owner/hold/locks and past qualifier PID1.
"""
import time
from pathlib import Path
import production_child,production_context,production_plan,production_custody,production_selection,production_source,disk_source
from production_source_binding import PRODUCTION_SOURCE
from candidate_profile import SOURCE,COLD_PRODUCTION_CONFIG
need=production_plan.need

def owner_guard(plan,key,path,pin,owner_invocation,deadline):
    expected_path,expected_pin,doc=production_context.capsule(plan,key)
    need((path,pin)==(expected_path,expected_pin) and doc['owner']['supervisorInvocationId']==owner_invocation,
         'Completed cold readback owner and original capsule differ')
    def guard():
        need(time.monotonic()<deadline,'Production completed-readback deadline expired')
        current_path,current_pin,current=production_context.capsule(plan,key)
        need((current_path,current_pin,current)==(path,pin,doc),'Original cold completion capsule changed')
        cfg=PRODUCTION_SOURCE
        production_source.protected(cfg['node'],cfg['nodeSha256'],256*1024**2,False)
        production_source.protected(cfg['inspectEntry'],cfg['inspectEntrySha256'],256*1024,False)
        result=disk_source.read_command([cfg['node'],cfg['inspectEntry'],owner_invocation,plan['held']['qualificationSha256']],min(deadline,time.monotonic()+120))
        need(type(result) is dict and set(result)=={'phase','format','filePin','count','header','publicationAuthority'} and
             result['format']=='pow-amo-production-inspection-v1' and result['phase']=='production-inspection-complete' and
             result['filePin']==plan['held']['qualificationSha256'] and result['publicationAuthority'] is False,
             'Official current-owner production inspection refused')
        q=result['header']
        need(q['format']=='work-amo-production-qualification-v1' and q['qualified'] is True and q['publicationAuthority'] is False and
             q['sourceBinding']==SOURCE and q['tip']==plan['tip'] and q['holdSha256']==doc['holdSha256'] and
             q['ownerAuthoritySha256']==doc['authorizationSha256'] and result['count']==plan['tip']['height']-977229,
             'Current owner/hold/genuine production qualifier differs from cold completion')
        return True
    guard.document=doc;guard();return guard

def inspect_tail(inventory,key,path,cap_pin,owner_invocation):
    need(all(production_plan.pin(v) for v in (inventory,key,cap_pin)) and production_plan.pin(owner_invocation,32),
         'Exact completed production tail pins required')
    p=production_plan.validate(production_custody.read_plan(key),inventory)
    need(production_custody.sha(production_custody.encode(p))==key,'Protected production cold request changed')
    deadline=time.monotonic()+840
    guard=owner_guard(p,key,path,cap_pin,owner_invocation,deadline);scope=production_source.scope_from_guard(guard)
    selected=production_selection.read_selection([key,path,cap_pin],inventory,guard,scope,deadline)
    descriptor=selected['tailCensus']
    need(descriptor is not None and descriptor['planSha256']==key and descriptor['capsuleSha256']==cap_pin and
         selected['physicalEvidenceVerified'] is True and selected['measuredWhileHeld'] is True and guard() is True,
         'Actual successful stopped cold child and retained tail are required')
    return descriptor
