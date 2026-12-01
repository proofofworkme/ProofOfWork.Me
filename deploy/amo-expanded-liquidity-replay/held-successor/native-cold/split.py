"""Actual disjoint cold measurements from one explicitly private full preparation.

The retained prefix has its original identity. Every current segment keeps its
own physical/WAL/process/PID1 evidence; no combined synthetic receipt is made.
"""
import hashlib
import json
from pathlib import Path
import disk_plan
from candidate_profile import SOURCE,RELEASE,PROVIDER_BINDING_SHA256,LAST
BASE={'height':978118,'hash':'00000000000000000001b9c611a208751944985aaf94a0cd2e370e440766679e'}
HISTORY='39172d96bcec85bf04f158839bf44cee36d1761287751585d11002dc15117652'
HISTORY_RUNTIME='13c3024d2ca60cfe6c2619f19ece83885e253fb6e6b89e49968ac583fe6aab7e'
HISTORY_ENTRY='bb3d82b10017e41158fa1222aa2c20df995783a1b8c40e0a63d2ca9d5c353175'
DS_PLAN='39cc4ccc6ba64836078d59fdb5634b8a99c9caa7395cefdb4b31d2b036bde1b2'
DS_RECEIPT='6b33a1dbdd45648cf71128a5dd190555f57a605c25ff5c680d918ef49dccce92'
DS_INV='d1e1e805f34c4dfeb485838cc253ea32'
HISTORICAL_ROOT='/var/lib/proofofwork/amo-standby/native-replay-e60f04e4-20261129'
HISTORICAL_RELEASE='e60f04e4980d-20261129T232248Z'
HISTORICAL_SOURCE={'baselineCommit':'2084747c3f8c2a9928b0698254641b312edf1d1d','baselineSourceSha256':'3379947c16f4ac2c15dd5862405707c08776e3e30dfa28ee030fcbe1fe0762f7','candidateSourceSha256':'d29c882d6a0f5b28398914af14859005a9c8aad3aa5c5e107ee0225e0f82366a','dependencySha256':'07926f0b01c52dd12915962999f69cfcf156961a31440b624c35bd35f39c910e','sourceCommit':'e60f04e4980de402e0b234e15716c01554ae3ec4','sourceManifestSha256':'cb2b5a85c0ae7cb331d102c583d9602275e4ebf82285b35e38ba586f136509e3','sourceTree':'ea004d1e05d95b7aa242847b898cf022724d0202'}
need=disk_plan.need

def canonical(value):
    return (json.dumps(value,sort_keys=True,separators=(',',':'),ensure_ascii=True,allow_nan=False)+'\n').encode('ascii')

def digest(raw):
    return hashlib.sha256(raw).hexdigest()

def selection(terminal):
    r=terminal['result'];end=r['tip']['height']
    need(type(end) is int and BASE['height']<end<=LAST,'Private preparation outside current cold range')
    ranges=[dict(segmentIndex=i,beforeHeight=h,endHeight=min(h+16,end)) for i,h in enumerate(range(BASE['height'],end,16))]
    value={'format':'pow-amo-current-cold-layout-v1','terminal':terminal,'ranges':ranges}
    return value,digest(canonical(value))

def validate_plan(p):
    end,i,previous=p['completedTip'],p['segmentIndex'],p['priorPlans']
    need(disk_plan.point(end) and BASE['height']<end['height']<=LAST and type(i) is int and 0<=i<(end['height']-BASE['height']+15)//16 and
         type(previous) is list and len(previous)==i and all(disk_plan.pin(v) for v in previous) and len(set(previous))==i and
         disk_plan.pin(p['selectionSha256']) and p['before']['height']==BASE['height']+16*i and
         p['tip']['height']==min(BASE['height']+16*(i+1),end['height']) and
         (i!=0 or p['before']==BASE) and (p['tip']['height']!=end['height'] or p['tip']==end),
         'Current cold ordinal, prior plans or closed endpoint differs')
    return p

def terminal_matches(p,terminal,view):
    need(type(terminal) is dict and set(terminal)=={'format','result','resultSha256','replayTerminal','publicationAuthority'} and
         terminal['format']=='pow-amo-current-native-replay-readback-v1' and terminal['publicationAuthority'] is False and
         terminal['resultSha256']==p['replaySha256'] and terminal['replayTerminal']==view['replayTerminal'],
         'Current private preparation terminal differs')
    r=terminal['result']
    expected={'format':'pow-amo-current-native-preparation-result-v1','bindingSha256':PROVIDER_BINDING_SHA256,
              'planSha256':p['replayPlanSha256'],'invocationId':p['replayInvocationId'],'qualificationSha256':p['qualificationSha256'],
              'releaseId':RELEASE,'tip':p['completedTip'],'frames':p['completedTip']['height']-977229,
              'sourceBinding':SOURCE,'databaseIdentity':view['databaseIdentity'],'qualified':False,'calibrationOnly':True,'publicationAuthority':False}
    need(type(r) is dict and set(r)==set(expected) and all(canonical(r[k])==canonical(v) for k,v in expected.items()) and
         digest(canonical(r))==p['replaySha256'],'Current private rows, source, database or calibration-only flags differ')
    _,pin=selection(terminal);need(pin==p['selectionSha256'],'Current complete cold layout differs')
    return True

def history(source,deadline,*,full):
    if full:
        path=Path(HISTORICAL_ROOT)/'private-lineage-e60-v1/native.py'
        source.secure_dirs(path.parent)
        need(digest(source.protected(path,65536))==HISTORY_ENTRY,'Wrong historical lineage observer')
        result=source.read_command(['/usr/bin/python3','-I','-B',str(path),'review-wal',HISTORY_RUNTIME,HISTORY],deadline)
        members=result['segments']
        need(result['releaseId']==HISTORICAL_RELEASE and result['requestSha256']==HISTORY and result['lineageRuntimeSha256']==HISTORY_RUNTIME and
             result['format']=='pow-amo-private-disjoint-wal-review-v1' and result['sourceBinding']==HISTORICAL_SOURCE and result['tip']==BASE and
             result['publicationAuthority'] is False and type(members) is list and len(members)==8 and
             members[-1]['diskPlanSha256']==DS_PLAN and members[-1]['walReceiptSha256']==DS_RECEIPT and
             members[-1]['diskInvocationId']==DS_INV,'Wrong historical measurement or ds118c closing authority')
    # The v3 terminal verifier is safe inside our own job's deployment locks. The
    # historical full-prefix idle review above runs before submission, never under a false idle state.
    old=Path('/var/lib/proofofwork/amo-standby/native-replay-eb1c7b45-20261129/private-disk-lab-launcher-v3/disk_entry.py')
    source.secure_dirs(old.parent)
    need(digest(source.protected(old,65536))=='248fbe866fc3519de449b6b9575d81ac128e535ac27513a350d5bf946412db6b',
         'Different original ds118c verifier')
    oldpin='a7bd5f748098d5f46367fa7b1cb4205811576d3a4cd8abdd28ce1a4671a9abbb'
    r=source.read_command(['/usr/bin/python3','-I','-B',str(old),'verify',DS_PLAN,oldpin],deadline)
    need(r['format']=='pow-amo-private-disk-authority-v1' and r['planSha256']==DS_PLAN and
         r['receiptSha256']==DS_RECEIPT and r['invocationId']==DS_INV and r['launcherSha256']==oldpin and
         r['tip']==BASE and r['bootId']==disk_plan.BOOT and r['privateSizingOnly'] is True and
         r['publicationAuthority'] is False and r['kind']=='wal','Original physical anchor changed')


def earlier(p,source,custody,wal,deadline,*,collect=None):
    """Verify each original measured predecessor independently. No synthetic combined receipt."""
    before=BASE
    cutoff=None
    used=set()
    for i,key in enumerate(p['priorPlans']):
        old=custody.read_plan(key)
        disk_plan.validate(old,p['launcherSha256'])
        need(digest(custody.encode(old))==key and old['segmentIndex']==i and old['priorPlans']==p['priorPlans'][:i] and
             all(old[k]==p[k] for k in ('selectionSha256','completedTip','replaySha256','replayPlanSha256','replayInvocationId','qualificationSha256')) and
             old['before']==before,'Previous split plan order, custody source or original replay changed')
        a=custody.reopen_authority(key,p['launcherSha256'])
        view=source.slice(old,deadline)
        m=wal.verify_segment(view['blocks'],before_tip=old['before'],replay_sha256=old['replaySha256'],authority=a)
        term=view['replayTerminal']
        need(m['invocationId']!=term['invocationId'] and m['bootId']==term['bootId']==disk_plan.BOOT and
             a.proof['planSha256']==key and a.proof['invocationId']==m['invocationId'] and a.proof['receiptSha256']==m['evidenceSha256'] and
             m['firstMonotonicUs']>=term['terminalMonotonicUs'] and (cutoff is None or m['firstMonotonicUs']>cutoff) and
             m['invocationId'] not in used and m['evidenceSha256'] not in used,'Overlapping, repeated or foreign physical predecessor')
        used.update((m['invocationId'],m['evidenceSha256']))
        if collect is not None:collect.append({'before':old['before'],'tip':old['tip'],'planSha256':key,'measurement':m})
        cutoff=m['terminalMonotonicUs']
        before=old['tip']
    need(before==p['before'],'Previous completed WAL did not reach the selected predecessor')
    return cutoff


def physical(a):
    raw=a.read('application')
    lines=raw.splitlines(keepends=True)
    need(len(lines)==3 and digest(raw)==a.proof['applicationSha256'] and digest(lines[-1])==a.proof['physicalPeakSha256'],
         'Changed original physical observation')
    message=json.loads(json.loads(lines[-1])['MESSAGE'])
    need(message['stopReceiptSha256']==a.proof['stopReceiptSha256'],'Wrong stopped physical evidence')
    return {'physicalPeakSha256':a.proof['physicalPeakSha256'],'message':message}


def completed_selection(p,key,selection_pin,source,custody,wal,deadline):
    disk_plan.validate(p,p['launcherSha256'])
    need(digest(custody.encode(p))==key and p['tip']==p['completedTip'] and p['selectionSha256']==selection_pin,
         'Cold selection must be the exact final completed plan')
    history(source,deadline,full=False)
    segments=[]
    cutoff=earlier(p,source,custody,wal,deadline,collect=segments)
    view=source.slice(p,deadline)
    authority=custody.reopen_authority(key,p['launcherSha256'])
    measured=wal.verify_segment(view['blocks'],before_tip=p['before'],replay_sha256=p['replaySha256'],authority=authority)
    terminal=view['replayTerminal']
    need(measured['bootId']==terminal['bootId']==disk_plan.BOOT and measured['invocationId']!=terminal['invocationId'] and
         measured['firstMonotonicUs']>=terminal['terminalMonotonicUs'] and (cutoff is None or measured['firstMonotonicUs']>cutoff) and
         measured['invocationId'] not in {s['measurement']['invocationId'] for s in segments} and measured['evidenceSha256'] not in {s['measurement']['evidenceSha256'] for s in segments} and
         authority.proof['planSha256']==key and authority.proof['invocationId']==measured['invocationId'] and authority.proof['receiptSha256']==measured['evidenceSha256'],
         'Final cold measurement overlaps or differs from genuine native origin')
    segments.append({'before':p['before'],'tip':p['tip'],'planSha256':key,'measurement':measured})
    need(len(segments)==(p['completedTip']['height']-BASE['height']+15)//16,'Incomplete disjoint current cold layout')
    return {'format':'pow-amo-current-cold-selection-v1','sourceBinding':SOURCE,'tip':p['completedTip'],
            'replay':{'invocationId':p['replayInvocationId'],'planSha256':p['replayPlanSha256'],'resultSha256':p['replaySha256'],'qualificationSha256':p['qualificationSha256']},
            'requestSha256':key,'selectionSha256':selection_pin,'segments':segments,
            'historicalPrefix':{'tip':BASE,'requestSha256':HISTORY,'sourceBinding':HISTORICAL_SOURCE,
                                'lastPlanSha256':DS_PLAN,'lastReceiptSha256':DS_RECEIPT,'lastInvocationId':DS_INV},
            'physicalEvidenceVerified':True,'publicationAuthority':False}
