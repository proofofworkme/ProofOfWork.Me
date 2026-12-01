"""Join independently reopened historical, private and held physical evidence.

This pure projection creates no authority. The native dispatcher must first run
all original producers' physical and PID 1 verifiers; each identity is retained.
One current preparation may precede several cold jobs and is counted once.
"""
import hashlib
import json
import re

ANCHOR=977229
HISTORICAL_END=978118
BASE=875
G=1024**3
M=1024**2

def need(ok,reason):
    if not ok:raise ValueError(reason)
def pin(s,n=64):return type(s) is str and re.fullmatch('[a-f0-9]{'+str(n)+'}',s) is not None
def canon(value):return json.dumps(value,sort_keys=True,separators=(',',':'),ensure_ascii=True,allow_nan=False).encode()
def digest(value):return hashlib.sha256(canon(value)).hexdigest()
def point(value):return type(value) is dict and set(value)=={'height','hash'} and type(value['height']) is int and pin(value['hash'])
def row_pin(rows):return digest([digest(row) for row in rows])

def join(held, historical, private, *, source_binding, private_terminal, held_selection):
    return _join(held,historical,private,source_binding,private_terminal,held_selection,False)

def join_production(qualification,historical,private,*,source_binding,private_terminal,held_selection):
    return _join(qualification,historical,private,source_binding,private_terminal,held_selection,True)

def _join(held,historical,private,source_binding,private_terminal,held_selection,production):
    # Distinct hardwired entry points retain the original receipt bytes and labels.
    if production:
        need(held['format']=='work-amo-production-qualification-v1' and held['qualified'] is True and
             held['publicationAuthority'] is False and not any(k in held for k in ('rollbackOnly','heldRollbackOnly','publishAdmission')),
             'Actual current production qualification required')
    else:
        need(held['format']=='work-amo-held-rollback-evidence-v1' and held['rollbackOnly'] is True and
             all(held[k] is False for k in ('qualified','publishAdmission','publicationAuthority')),
             'Actual current held rollback qualification required')
    need(held['sourceBinding']==source_binding and point(held['tip']),'Actual current source and checkpoint differ')
    rows=held['blocks'];need(len(rows)==held['tip']['height']-ANCHOR and 889<=len(rows)<=1152,'Finite held range differs')
    need(type(historical) is dict and set(historical) in ({'review','physicalTerminals'},{'review','physicalTerminals','historicalMeasurements','historicalRowsSha256'}),'Separately reopened original review and physical terminals required')
    if production:
        need('historicalRowsSha256' in historical and historical['historicalRowsSha256']==[digest(row) for row in rows[:BASE]],
             'Actual historical875 native rows differ from genuine production qualification')
    historical,old_terminals=historical['review'],historical['physicalTerminals']
    need(historical['format']=='pow-amo-private-disjoint-wal-review-v1' and historical['publicationAuthority'] is False and
         historical['historicalSourceManifestSha256']=='4425fc647e6dd46804262d23d16f8fbd188a7eed4fd9d49768279cd38f7f5cd0' and
         historical['tip']['height']==HISTORICAL_END and len(historical['segments'])==8,'Original retained eight-segment history required')
    need(private['format']=='pow-amo-current-cold-selection-v1' and private['sourceBinding']==source_binding and
         private['physicalEvidenceVerified'] is True and private['publicationAuthority'] is False and
         point(private['tip']) and 0<=held['tip']['height']-private['tip']['height']<=16,
         'Independently reopened complete current cold selection required')
    need(held_selection['format']==('pow-amo-current-production-cold-selection-v1' if production else 'pow-amo-current-held-cold-selection-v1') and held_selection['sourceBinding']==source_binding and
         held_selection['tip']==held['tip'] and held_selection['replay']==private['replay'] and
         held_selection['segments']==private['segments'] and held_selection['physicalEvidenceVerified'] is True and
         held_selection['publicationAuthority'] is False,'Held calibration selection differs from actual private lineage')
    term=private_terminal
    need(term['invocationId']==private['replay']['invocationId'] and pin(term['bootId'],32) and
         type(term['firstMonotonicUs']) is type(term['terminalMonotonicUs']) is int and
         0<term['firstMonotonicUs']<term['terminalMonotonicUs'] and
         all(pin(term[k]) for k in ('applicationSha256','managerSha256')),'Actual preparation terminal required')
    previous={'height':ANCHOR+BASE,'hash':rows[BASE-1]['hash']};records=[];jobs=set();receipts=set();plans=set()
    def consume(before,tip,wal,record):
        nonlocal previous
        need(point(before) and point(tip) and before==previous and 0<tip['height']-before['height']<=16 and tip['height']<=held['tip']['height'],
             'Physical segment gap, overlap or excessive range')
        group=rows[before['height']-ANCHOR:tip['height']-ANCHOR]
        need(len(group)==tip['height']-before['height'] and group[0]['previousBlockHash']==before['hash'] and group[-1]['hash']==tip['hash'] and
             wal['rowsSha256']==row_pin(group) and type(wal['generatedWalBytes']) is int and 0<wal['generatedWalBytes']<=4*G,
             'Physical measurement differs from exact held native rows')
        key=wal['bootId'],wal['invocationId']
        need(pin(key[0],32) and pin(key[1],32) and key not in jobs and key!=(term['bootId'],term['invocationId']) and
             pin(wal['evidenceSha256']) and wal['evidenceSha256'] not in receipts and pin(record['planSha256']) and record['planSha256'] not in plans,
             'Repeated physical job, receipt or plan')
        jobs.add(key);receipts.add(wal['evidenceSha256']);plans.add(record['planSha256']);previous=tip;records.append(record)
    for old in historical['segments']:
        # The original reader authenticated replay/PID1 clocks; do not invent a
        # current replay terminal for these historical identities.
        wal={'invocationId':old['diskInvocationId'],
             'evidenceSha256':old['walReceiptSha256'],'rowsSha256':old['rowsSha256'],'generatedWalBytes':old['generatedWalBytes']}
        # Old durable review intentionally does not expose each boot. Retain its
        # real source-bound job ID, with current boot supplied only by reopening.
        need(old['diskInvocationId'] in old_terminals,'Actual old physical terminal map required')
        wal['bootId']=old_terminals[old['diskInvocationId']]['bootId']
        consume(old['before'],old['tip'],wal,{'type':'retained-original','planSha256':old['diskPlanSha256'],'original':old,
            'generatedWalBytes':old['generatedWalBytes']})
    need(previous==historical['tip'],'Retained history does not close its actual checkpoint')
    for part in private['segments']:
        need(set(part)=={'before','tip','planSha256','measurement'},'Exact current cold plan wrapper required')
        wal=part['measurement']
        need(wal['publicationAuthority'] is False and wal['bootId']==term['bootId'] and
             term['terminalMonotonicUs']<=wal['firstMonotonicUs']<wal['terminalMonotonicUs'],
             'Cold physical job lacks an earlier actual preparation terminal')
        consume(part['before'],part['tip'],wal,{'type':'current-private','planSha256':part['planSha256'],'proof':part,
            'preparation':private['replay'],'generatedWalBytes':wal['generatedWalBytes']})
    need(previous==private['tip'],'Private physical selection has an unmeasured tail')
    tail=held_selection['heldTail'];advanced=held['tip']['height']>private['tip']['height']
    need(held_selection['freshTailRequired'] is advanced and held_selection['measuredWhileHeld'] is advanced,
         'Historical cold measurement was relabelled as held')
    if advanced:
        need(type(tail) is dict and set(tail)=={'before','tip','planSha256','measurement'},'Actual held physical tail required')
        wal=tail['measurement']
        need(wal['measuredWhileHeld'] is True and wal['publicationAuthority'] is False and wal['holdSha256']==held['holdSha256'] and
             wal['qualificationSha256']==held_selection['qualificationSha256'] and wal['capsuleSha256']==held_selection['capsuleSha256'],
             'Held tail belongs to another hold, qualifier or capsule')
        consume(tail['before'],tail['tip'],wal,{'type':'current-held','planSha256':tail['planSha256'],'proof':tail,
            'generatedWalBytes':wal['generatedWalBytes']})
    else:need(tail is None,'Zero advance cannot fabricate a held cold measurement')
    need(previous==held['tip'],'Complete fresh held native scope was not physically measured')
    return {'format':'pow-amo-current-disjoint-cold-chain-v1','sourceBinding':source_binding,'tip':held['tip'],
        'privatePreparation':private['replay'],'records':records,'chainSha256':digest(records),'publicationAuthority':False}

def measured_wal_bytes(census,historical,chain,hot):
    """Preserve the original measured 64 GiB WAL inequality and physical coverage."""
    wal=historical['segmentWalBytes'];moving=[r['generatedWalBytes'] for r in chain['records']]
    need(len(wal)==6 and wal[0]==4464820784 and 1<=len(moving)<=1152-BASE and
         all(type(v) is int and 0<v<=4*G for v in [*wal[1:],*moving]),'Missing genuine disjoint WAL measurements')
    need(hot['measuredWhileHeld'] is True and hot['publicationAuthority'] is False and
         0<census['realPredecessorStoredBytes']<=hot['predecessorCoverBytes'] and 0<census['realOldMainJsonBytes']<=96*M,
         'Actual held predecessor or old-main coverage differs')
    differences=[2752413824-1380939552,historical['hotWalBytes']-historical['insertWalBytes'],hot['hotWalBytes']-hot['insertWalBytes']]
    additional=wal[0]+max(differences)+2*(sum(wal[1:])+sum(moving))+(128+384+512)*M+2*census['realOldMainJsonBytes']
    need(0<additional<=64*G,'Full measured WAL exceeds preserved physical bound')
    return additional
