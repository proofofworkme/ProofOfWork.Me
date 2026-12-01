"""Bind the separately authenticated production owner to its finite native cycle.

Installed entry/source/PID 1 verification precedes this library. The original
exclusive operations lock, shared backup fence and phase clock remain held until
publication reconciliation and candidate resume (or original restoration) end.
"""
import hashlib
import json
import os
from pathlib import Path
import re
import time


def need(ok, reason):
    if not ok:raise ValueError(reason)


def pin(value):return type(value) is str and re.fullmatch('[a-f0-9]{64}',value) is not None


def canonical(value):return (json.dumps(value,sort_keys=True,separators=(',',':'),allow_nan=False)+'\n').encode()


def validate_window(doc,pin_value,*,profile,attempt,supervisor_sha,plan_sha,now_ms,phases):
    exact={'format','mode','releaseId','sourceManifestSha256','supervisorSha256','phasePlanSha256',
           'runtimePlanSha256','rehearsalEvidenceSha256','attempt','ownerApprovalMessageId','notBeforeMs','notAfterMs',
           'maxPlannedUnavailableMs','databaseBudgetMs','rehearsalOnly','publicationAuthority'}
    need(type(doc) is dict and set(doc)==exact and doc['format']=='pow-amo-production-owner-window-v1'
         and doc['mode']=='publish' and doc['rehearsalOnly'] is False and doc['publicationAuthority'] is True
         and doc['releaseId']==profile['releaseId'] and doc['sourceManifestSha256']==profile['sourceBinding']['sourceManifestSha256']
         and doc['supervisorSha256']==supervisor_sha and doc['phasePlanSha256']==plan_sha and doc['attempt']==attempt
         and all(pin(v) for v in (pin_value,supervisor_sha,plan_sha,doc['runtimePlanSha256'],doc['rehearsalEvidenceSha256']))
         and type(attempt) is str and re.fullmatch('amo-250k-[a-z0-9-]{1,16}',attempt)
         and type(doc['ownerApprovalMessageId']) is str and re.fullmatch('Sentinel_[a-f0-9]{32}',doc['ownerApprovalMessageId']),
         'Exact distinct production window approval required')
    start,end,total=(doc[k] for k in ('notBeforeMs','notAfterMs','maxPlannedUnavailableMs'))
    need(type(now_ms) is int and all(type(v) is int for v in (start,end,total)) and start<=now_ms
         and 0<end-start<=21600000 and 0<total<=10800000 and now_ms+total<=end,
         'Full production window cannot fit before the approved end')
    need(tuple(phases)==('drain','qualify','calibrate','stage','size','transaction','restore')
         and all(type(v) is int and v>0 for v in phases.values()) and sum(phases.values())<=total
         and doc['databaseBudgetMs']==4500000 and phases['transaction']==4530000 and phases['restore']>=900000,
         'Production phases cannot borrow transaction or restoration reserves')
    return {**doc,'authoritySha256':pin_value,'restorationByMs':now_ms+total}


def write_once(folder,name,value):
    need(re.fullmatch(r'(?:production|held)-[a-z][a-z0-9-]{0,90}\.json',name),'Unknown production owner receipt name')
    raw=canonical(value)
    need(0<len(raw)<=65536,'Unbounded production owner control file')
    fd=os.open(folder,os.O_RDONLY|os.O_DIRECTORY|os.O_NOFOLLOW|os.O_CLOEXEC)
    try:
        need(os.fstat(fd)==folder.lstat(),'Production owner directory changed')
        out=os.open(name,os.O_CREAT|os.O_EXCL|os.O_WRONLY|os.O_NOFOLLOW|os.O_CLOEXEC,0o600,dir_fd=fd)
        with os.fdopen(out,'wb') as stream:
            stream.write(raw);stream.flush();os.fsync(stream.fileno())
        os.fsync(fd)
    finally:os.close(fd)
    return hashlib.sha256(raw).hexdigest()


def run_owner(*,profile,request,modules,bundle,invocation,supervisor_sha,plan_data):
    required={'format','attempt','ownerWindowSha256','phasePlanSha256','runtimePlanSha256',
              'rehearsalEvidenceSha256','admissionRequestSha256','publicationAuthority'}
    need(type(request) is dict and set(request)==required and request['format']=='pow-amo-production-owner-request-v1'
         and request['publicationAuthority'] is False and type(request['attempt']) is str
         and re.fullmatch('amo-250k-[a-z0-9-]{1,16}',request['attempt']) and all(pin(request[k]) for k in required if k.endswith('Sha256')),
         'Exact protected production request required')
    driver,clock,locks,backup,cycle=(modules[k] for k in ('driver','clock','locks','backup','cycle'))
    native=Path(profile['nativeRoot'])
    need(driver.root_scope(invocation)==native/('production-owner-'+invocation)
         and not os.path.lexists('/run/proofofwork-search-release.hold'),'Production owner or clear starting hold differs')
    plan=locks.read_authority(native/('phase-plan-'+request['attempt']+'.json'),request['phasePlanSha256'])
    phases=plan_data(plan)
    reviewed=bundle.precheck(request)
    need(type(reviewed) is dict and reviewed.get('maintenanceReady') is True
         and reviewed.get('exactCurrentScope') is False and reviewed.get('publicationAuthority') is False
         and reviewed.get('liveHeadroomVerified') is True and reviewed.get('phaseMeasurements')==plan['measurements']
         and reviewed.get('runtimePlanSha256')==request['runtimePlanSha256']
         and reviewed.get('rehearsalEvidenceSha256')==request['rehearsalEvidenceSha256'],
         'Measured preparation and successful same-source rehearsal are required before consuming the window')
    with locks.locked_scope(inv=invocation,attempt=request['attempt'],approval_sha=request['ownerWindowSha256'],
            plan_sha=request['phasePlanSha256'],supervisor_sha=supervisor_sha,phases=phases,driver=driver,backup=backup) as (folder,window,origin,check_backup,verify_owner):
        need(window['runtimePlanSha256']==request['runtimePlanSha256'] and window['rehearsalEvidenceSha256']==request['rehearsalEvidenceSha256'],
             'Production window and requested evidence differ')
        pid=str(os.getpid())
        ticks=Path('/proc/self/stat').read_text().rpartition(')')[2].split()[19]
        identity={'attempt':request['attempt'],'supervisorInvocationId':invocation,'supervisorPid':pid,
                  'supervisorStartTicks':ticks,'supervisorSha256':supervisor_sha,
                  'bootId':Path('/proc/sys/kernel/random/boot_id').read_text().strip().replace('-',''),
                  'absoluteEnd':(origin[1]+window['maxPlannedUnavailableMs'])/1000}
        write=lambda name,value:write_once(folder,name,value)
        phase=driver.PhaseDriver(clock,window,phases,check_backup,origin,write)
        ops=bundle.bind_production(identity=identity,window=window,phase=phase,prechecked=reviewed,
                                  request=request,check_backup=check_backup,verify_owner=verify_owner,write=write)
        need(type(ops) is dict and 'verify_window' not in ops and 'budget' not in ops and 'record_terminal' not in ops,
             'Production bundle may not replace the owning authority, phase clock or terminal writer')
        original=ops['capture_incumbent']
        def capture(owner_window):
            need(owner_window is window and verify_owner() is True,'Production owner withdrew before incumbent capture')
            value=original(owner_window)
            need(bundle.bind_incumbent(value) is True and verify_owner() is True,
                 'Actual current checkpoint exceeds prepared continuation or measured budgets')
            return value
        ops['capture_incumbent']=capture
        ops.update(verify_window=lambda:window,budget=phase.budget,
                   record_terminal=lambda value:write('production-owner-terminal.json',value))
        result=cycle.complete_cutover(ops)
        need(result.get('committed') is True and result.get('newListAdmissionClosed') is True
             and result.get('releaseSynchronizationRequired') is True and result.get('publicationAuthority') is False,
             'Independent native production terminal is incomplete')
        return result
