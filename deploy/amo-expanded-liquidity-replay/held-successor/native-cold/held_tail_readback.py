"""Actual completed rollback tail, fenced by an independently verified current caller.

The caller authenticates the old owner/q/restoration. This module independently
reopens that immutable capsule, cold source, physical receipt and real PID1 end.
No expired child Witness, current hold claim or publication authority is created.
"""
import json,time
import held_source
from pathlib import Path
import held_context as context,held_custody as custody,held_plan as plan_codec,held_wal_suffix as wal,held_tail
from candidate_profile import SOURCE,N
from tail_files import save,protected,need_dir
from disk_split import canonical,digest
need=plan_codec.need

def path(owner):
    need(plan_codec.pin(owner,32),'Exact old owner invocation required')
    folder=Path(N)/('held-rehearsal-'+owner);need_dir(folder)
    return folder/'held-cold-completion.json'
def persist(plan,key,inventory,scope,issued,invocation,unit,authority):
    capsule=issued['document']
    normalized={**capsule['owner'],'releaseId':capsule['config']['releaseId'],'sourceManifestSha256':capsule['config']['sourceManifestSha256'],
                **{k:capsule[k] for k in ('tip','holdSha256','authorizationSha256','qualificationSha256','qualifierInvocationId')},'publicationAuthority':False}
    need(all(scope[k]==normalized[k] for k in ('supervisorInvocationId','qualificationSha256','qualifierInvocationId','holdSha256','authorizationSha256','tip')) and
         context.capsule(plan,key)==(issued['path'],issued['sha256'],capsule),'Completion scope differs from actual immutable issued capsule')
    scope=normalized
    doc=json.loads(authority.read('receipt'))
    need(authority.proof['planSha256']==key and authority.proof['invocationId']==invocation and
         doc['measuredWhileHeld'] is True and doc['qualified'] is False and doc['publicationAuthority'] is False and
         plan_codec.pin(doc.get('tailCensusSha256')) and context.guard() is True,
         'Only actual successful stopped rollback cold child may persist completion')
    value={'format':'pow-amo-held-cold-completion-v1','sourceBinding':SOURCE,'scope':scope,
           'requestSha256':key,'inventorySha256':inventory,'capsulePath':issued['path'],'capsuleSha256':issued['sha256'],
           'invocationId':invocation,'unit':unit,'receiptSha256':authority.proof['receiptSha256'],
           'tailCensusSha256':doc['tailCensusSha256'],'measuredWhileHeld':True,'publicationAuthority':False}
    raw=canonical(value);need(len(raw)<=65536,'Rollback completion descriptor exceeds bound')
    save(path(scope['supervisorInvocationId']),raw)
    return {'completionPath':str(path(scope['supervisorInvocationId'])),'completionSha256':digest(raw)}

def read_completed(plan_sha,inventory_sha,scope,qualification,guard,deadline):
    need(plan_codec.pin(plan_sha) and plan_codec.pin(inventory_sha) and type(scope) is dict and callable(guard) and
         guard() is True and 0<deadline-time.monotonic()<=840,'Bounded authentic completed rollback readback required')
    q=qualification
    need(q['format']=='work-amo-held-rollback-evidence-v1' and q['rollbackOnly'] is True and
         all(q[k] is False for k in ('qualified','publishAdmission','publicationAuthority')) and
         q['sourceBinding']==SOURCE and q['tip']==scope['tip'] and q['holdSha256']==scope['holdSha256'] and q['attempt']==scope['attempt'] and
         len(q['blocks'])==q['tip']['height']-977229,'Actual independently authenticated old rollback qualification required')
    p=plan_codec.validate(custody.read_plan(plan_sha),inventory_sha)
    need(digest(custody.encode(p))==plan_sha and p['tip']==q['tip'] and all(p['held'][k]==scope[k] for k in p['held']),
         'Completed cold plan differs from old authenticated owner/q')
    cap_path,cap_sha,cap=context.capsule(p,plan_sha)
    original_scope={**cap['owner'],'releaseId':cap['config']['releaseId'],'sourceManifestSha256':cap['config']['sourceManifestSha256'],
                    **{k:cap[k] for k in ('tip','holdSha256','authorizationSha256','qualificationSha256','qualifierInvocationId')},'publicationAuthority':False}
    need(scope==original_scope and cap['preparation']['replay']==p['replay'] and cap['preparation']['coldLineage']==p['coldLineage'],
         'Completed capsule does not bind original full owner scope and preparation')
    context.begin_readback(p,plan_sha,cap_path,cap_sha,guard)
    rows=q['blocks'][p['before']['height']-977229:p['tip']['height']-977229]
    need(1<=len(rows)<=16 and len(rows)==p['tip']['height']-p['before']['height'],'Actual rollback tail interval required')
    authority=custody.reopen_authority(plan_sha,inventory_sha)
    measured=wal.verify_segment(rows,before_tip=p['before'],replay_sha256=p['replaySha256'],authority=authority)
    need(all(measured.get(k)==v for k,v in context.receipt_binding(p,plan_sha).items()) and
         authority.proof['planSha256']==plan_sha and authority.proof['invocationId']==measured['invocationId'] and
         authority.proof['receiptSha256']==measured['evidenceSha256'] and measured['bootId']==scope['bootId'] and
         measured['invocationId'] not in (scope['supervisorInvocationId'],scope['qualifierInvocationId']) and
         int(cap['issuedAtMonotonicNs'])//1000<=measured['firstMonotonicUs']<measured['terminalMonotonicUs']<=int(cap['endMonotonicNs'])//1000,
         'Completed rollback physical job escaped original capsule or real terminal')
    completed_path=path(scope['supervisorInvocationId'])
    # The caller pins this file separately in its completed-owner selection. The
    # independent physical receipt and original capsule constrain every selector.
    raw=held_source.protected(completed_path,65536);completed=json.loads(raw)
    need(completed=={'format':'pow-amo-held-cold-completion-v1','sourceBinding':SOURCE,'scope':scope,
         'requestSha256':plan_sha,'inventorySha256':inventory_sha,'capsulePath':cap_path,'capsuleSha256':cap_sha,
         'invocationId':measured['invocationId'],'unit':cap['child']['unit'],'receiptSha256':measured['evidenceSha256'],
         'tailCensusSha256':measured['tailCensusSha256'],'measuredWhileHeld':True,'publicationAuthority':False} and raw==canonical(completed),
         'Original owner completion descriptor differs from independently reopened physical proof')
    descriptor,retained=held_tail.read(p,plan_sha,measured['tailCensusSha256'],measured,guard,deadline)
    need(all(r['rowSha256']==digest(canonical(original)) and r['newNativeSha256']==original['newNativeSha256'] and
         r['newNativeBytes']==original['newNativeBytes'] for r,original in zip(retained,rows,strict=True)) and guard() is True,
         'Retained rollback wires differ from actual original held rows')
    return {**descriptor,'completionPath':str(completed_path),'completionSha256':digest(raw)},retained
