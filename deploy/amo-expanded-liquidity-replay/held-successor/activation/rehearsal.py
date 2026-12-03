"""Reopen a completed same-source rollback rehearsal; never grants publication authority."""
import hashlib
from itertools import chain
import json
import math
import os
from pathlib import Path
import re
import stat
import subprocess
import time

ORDER=('drain','qualify','calibrate','stage','size','transaction')
FILES={'intent':'held-rehearsal-intent.json','terminal':'held-supervisor-terminal.json',
       'original':'held-runtime-original.json','drained':'held-runtime-drained.json',
       'restoreBegin':'held-runtime-restore-begin.json','restored':'held-runtime-restored.json',
       'writerRequest':'held-writer-request.json','writerAck':'held-writer-ack.json',
       'permit':'rollback-writer-permit.json','postwriterRequest':'held-postwriter-request.json',
       'noCommit':'held-no-native-commit.json','qualification':'held-rollback-evidence.json',
       **{p:'held-phase-'+p+'.json' for p in ORDER}}
TAIL_FILE={'coldCompletion':'held-cold-completion.json'}
SUCCESS='7ad2d189f7e94e70a38c781354912448'
START=('proofofwork-api-wg.socket','proofofwork-api-wg.service','proofofwork-api.service','proofofwork-indexer-worker.service')
SEARCH='proofofwork-search-index.service'
TIMER='proofofwork-search-index.timer'
KEEP=('bitcoind.service','postgresql@16-main.service','electrs.service')
CATALOG='ac0520bdee6d21ac5f4cc62aed0bd724319cccc776048496c32309e13968b23f'


def need(ok,why):
    if not ok:raise ValueError(why)


def pin(v,n=64):return type(v) is str and re.fullmatch('[a-f0-9]{'+str(n)+'}',v) is not None

def canonical(v):return (json.dumps(v,sort_keys=True,separators=(',',':'),allow_nan=False)+'\n').encode()

def sha(raw):return hashlib.sha256(raw).hexdigest()

def identity(s):return (s.st_dev,s.st_ino,s.st_mode,s.st_uid,s.st_gid,s.st_nlink,s.st_size,s.st_mtime_ns,s.st_ctime_ns)


def protected(path,pin,limit):
    need(path.is_absolute() and path.resolve(strict=True)==path and globals()['pin'](pin),'Exact rehearsal input required')
    for parent in path.parents:
        st=parent.lstat()
        need(stat.S_ISDIR(st.st_mode) and st.st_uid==0 and not st.st_mode&0o022,'Unprotected rehearsal ancestor')
    with os.fdopen(os.open(path,os.O_RDONLY|os.O_NOFOLLOW|os.O_NOATIME|os.O_NONBLOCK|os.O_CLOEXEC),'rb') as stream:
        st=os.fstat(stream.fileno())
        need(stat.S_ISREG(st.st_mode) and st.st_uid==st.st_gid==0 and stat.S_IMODE(st.st_mode)==0o600
             and st.st_nlink==1 and 0<st.st_size<=limit,'Unprotected rehearsal input')
        raw=stream.read(st.st_size+1)
        need(len(raw)==st.st_size and sha(raw)==pin and identity(st)==identity(os.fstat(stream.fileno()))==identity(path.lstat()),
             'Rehearsal bytes or custody changed')
    return raw


def document(raw):
    value=json.loads(raw);need(raw==canonical(value),'Rehearsal metadata is not canonical')
    return value


def phase_observations(documents,pins):
    starts={}
    for phase in ORDER:
        row=documents[phase]
        need(row['phase']==phase and row['publicationAuthority'] is False
             and type(row['phaseDeadlineMonoMs']) is int and type(row['phaseMaxMs']) is int
             and row['phaseMaxMs']>0,'Actual rehearsal phase boundary is missing')
        starts[phase]=row['phaseDeadlineMonoMs']-row['phaseMaxMs']
    need(all(starts[a]<starts[b] for a,b in zip(ORDER,ORDER[1:])),'Rehearsal phase order differs')
    result={}
    for phase in ('drain','qualify','stage','size'):
        following=ORDER[ORDER.index(phase)+1];elapsed=starts[following]-starts[phase]
        need(0<elapsed<=documents[phase]['phaseMaxMs'],'Rehearsal phase exceeded its own bound')
        evidence={'phase':phase,'beforeSha256':pins[phase],'afterSha256':pins[following],
                  'startMonotonicMs':starts[phase],'endMonotonicMs':starts[following],'publicationAuthority':False}
        result[phase]={'evidenceSha256':sha(canonical(evidence)),'observedMs':elapsed}
    return result


def verify_chain(selection,documents,qualification,current_source,current_prefix):
    s=selection;d=documents;q=qualification;o=s['owner'];pins=s['files']
    need(s['sourceBinding']==current_source==current_prefix['sourceBinding']==q['sourceBinding']
         and current_prefix['completed'] is True and current_prefix['publicationAuthority'] is False
         and s['prefix']=={k:current_prefix[k] for k in ('selected','censusSha256','physicalGenerationSha256')},
         'Rehearsal source or independently reopened prepared prefix differs')
    inv=o['invocationId'];attempt=o['attempt'];tip=q['tip'];hold=q['holdSha256'];qsha=pins['qualification']
    need(q['format']=='work-amo-held-rollback-evidence-v1' and q['qualified'] is False and q['rollbackOnly'] is True
         and q['publishAdmission'] is False and q['publicationAuthority'] is False and q['attempt']==attempt
         and 797<=len(q['blocks'])<=2048 and q['databaseIdentity']['databaseName']=='proof_indexer'
         and q['databaseIdentity']['systemIdentifier']=='7652445986754609384' and q['databaseIdentity']['port']==5432,
         'Completed rehearsal lacks exact held rollback qualification')
    prefix=current_prefix['rows'];gap=len(q['blocks'])-len(prefix)
    need(0<=gap<=16 and current_prefix['selected']['height']==977229+len(prefix)
         and tip['height']==977229+len(q['blocks']),'Rehearsal prepared prefix exceeds fixed tail')
    for index,row in enumerate(prefix):
        got=q['blocks'][index]
        need(row['height']==got['height'] and row['hash']==got['hash'] and row['rowSha256']==sha(canonical(got)),
             'Rehearsal row differs from actual completed current census')
    intent=d['intent'];terminal=d['terminal'];ack=d['writerAck'];request=d['writerRequest'];proof=d['noCommit']
    need(intent['format']=='pow-amo-held-rehearsal-intent-v1' and intent['rehearsalOnly'] is True
         and intent['supervisorInvocationId']==inv and intent['supervisorSha256']==o['entrySha256']
         and intent['attempt']==attempt and intent['authoritySha256']==o['authorizationSha256']
         and intent['incumbent']['tip']==tip and intent['publicationAuthority'] is False,'Rehearsal intent differs')
    need(terminal=={'format':'pow-amo-held-supervisor-terminal-v1',
         'result':{'rollbackAcknowledged':True,'runtimeRestored':True,'restorationSha256':pins['restored'],'publicationAuthority':False},
         'authorizationSha256':o['authorizationSha256'],'supervisorInvocationId':inv,'publicationAuthority':False},
         'Successful complete rehearsal owner terminal required')
    need(ack['format']=='pow-amo-held-writer-ack-v1' and ack['rollbackAcknowledged'] is True and ack['committed'] is False
         and ack['independentRollbackProofRequired'] is True and ack['publicationAuthority'] is False
         and ack['requestSha256']==pins['writerRequest'] and ack['permitSha256']==pins['permit']
         and ack['qualificationSha256']==qsha and ack['supervisorInvocationId']==inv and ack['tip']==tip
         and ack['holdSha256']==hold and ack['frames']==len(q['blocks']) and pin(ack['childStdoutSha256']),
         'Actual rollback writer acknowledgement is missing or foreign')
    need(all(request.get(k)==ack[k] for k in ('permitSha256','qualificationSha256','custodySha256','holdSha256','supervisorInvocationId','tip'))
         and request['publicationAuthority'] is False,'Writer request and acknowledgement disagree')
    permit=d['permit']
    need(permit['publicationAuthority'] is False and permit['mode']=='rehearse-only'
         and permit['supervisorInvocationId']==inv and permit['tip']==tip
         and permit['qualificationSha256']==qsha and permit['holdSha256']==hold
         and permit['sourceManifestSha256']==current_source['sourceManifestSha256']
         and permit['sourceCommit']==current_source['sourceCommit'] and permit['sourceTree']==current_source['sourceTree']
         and permit['authorizationSha256']==o['authorizationSha256'] and permit['supervisorSha256']==o['entrySha256'],
         'Rollback permit is not from current reviewed source')
    post=d['postwriterRequest']
    need(post['format']=='pow-amo-held-postwriter-request-v1' and post['mode']=='rehearse-only'
         and post['publicationAuthority'] is False and post['attempt']==attempt and post['tip']==tip
         and post['supervisorInvocationId']==inv and post['bootId']==o['bootId']
         and post['qualificationSha256']==qsha and post['holdSha256']==hold,'Independent no-commit request differs')
    need(proof['format']=='pow-amo-held-no-native-commit-v1' and proof['requestSha256']==pins['postwriterRequest']
         and proof['supervisorInvocationId']==inv and proof['qualificationSha256']==qsha and proof['holdSha256']==hold
         and proof['completeHeldTip']==tip and proof['checkedUnchangedPointers']==len(q['blocks'])+1
         and proof['baselineCatalogSha256']==CATALOG and proof['nativeSupersessionsAbsent'] is True
         and proof['exclusivePublisherAbsent'] is True and proof['noNativeCommitObserved'] is True
         and proof['publicationAuthority'] is False,'Independent original database reconciliation is incomplete')
    lines=[]
    for height,row in enumerate(chain((q['anchor'],),q['blocks']),977229):
        need(row['height']==height and all(pin(row[k]) for k in ('hash','currentMainRowSha256','oldNativeSha256')),
             'Rehearsal original pointer witness is incomplete')
        lines.append('|'.join((str(height),row['hash'],row['currentMainRowSha256'],row['oldNativeSha256'])))
    need(sha('\n'.join(lines).encode())==intent['incumbent']['pointerDigestSha256'],'Rehearsal original pointers differ')
    for kind in ('original','drained','restoreBegin','restored'):
        row=d[kind];label={'restoreBegin':'restore-begin'}.get(kind,kind)
        need(row['format']=='pow-amo-held-runtime-'+label+'-v1' and row['releaseId']==s['releaseId']
             and row['supervisorInvocationId']==inv and row['attempt']==attempt
             and row['intentSha256']==pins['intent'] and row['authoritySha256']==o['authorizationSha256']
             and row['publicationAuthority'] is False,'Actual runtime effect belongs to another rehearsal')
        if kind!='original':need(row['originalSha256']==pins['original'] and row['holdSha256']==hold,'Original hold binding changed')
        if kind in ('restoreBegin','restored'):need(row['proofSha256']==pins['noCommit'],'Restoration did not use independent no-commit proof')
    restored=d['restored'];original=d['original']
    need(restored['incumbentRestored'] is True and restored['productionReady'] is True and pin(restored['stockRestoredSha256'])
         and restored['health'][-1]['productionReady'] is True and restored['health'][-1]['indexedThroughBlock']>=tip['height'],
         'Actual restored runtime never reached canonical readiness')
    states=restored['states'];prior=original['states'];all_units=(*START,SEARCH,TIMER,*KEEP)
    need(set(states)==set(prior)==set(all_units),'Incomplete restored runtime inventory')
    for unit in all_units:
        a,b=prior[unit],states[unit]
        need(a['BootID']==b['BootID']==o['bootId'] and a['ActiveState']==b['ActiveState']==('inactive' if unit==SEARCH else 'active'),
             'Rehearsal runtime or boot changed')
        if unit in KEEP:need(a['InvocationID']==b['InvocationID'] and a.get('MainPID')==b.get('MainPID'),'Retained infrastructure changed')
        elif unit!=SEARCH:need(a['InvocationID']!=b['InvocationID'],'Restored service was not a fresh invocation')
    return {'rollbackAcknowledged':True,'runtimeRestored':True,'sourceAndPrefixVerified':True,'sourceBinding':current_source,
            'tip':tip,'qualificationSha256':qsha,'phaseObservations':phase_observations(d,pins),'publicationAuthority':False}


def completed_cold_scope(cold,selection,documents,qualification):
    o=selection['owner'];q=qualification;scope=cold['scope'];post=documents['postwriterRequest']
    need(set(cold)=={'format','sourceBinding','scope','requestSha256','inventorySha256','capsulePath','capsuleSha256',
                    'invocationId','unit','receiptSha256','tailCensusSha256','measuredWhileHeld','publicationAuthority'}
         and cold['format']=='pow-amo-held-cold-completion-v1' and cold['sourceBinding']==q['sourceBinding']==selection['sourceBinding']
         and cold['measuredWhileHeld'] is True and cold['publicationAuthority'] is False
         and all(pin(cold[k]) for k in ('requestSha256','inventorySha256','capsuleSha256','receiptSha256','tailCensusSha256')),
         'Exact original completed rehearsal cold selection required')
    expected={'attempt':o['attempt'],'supervisorInvocationId':o['invocationId'],'bootId':o['bootId'],
              'supervisorPid':post['supervisorPid'],'supervisorStartTicks':post['supervisorStartTicks'],
              'supervisorSha256':o['entrySha256'],'releaseId':selection['releaseId'],
              'sourceManifestSha256':selection['sourceBinding']['sourceManifestSha256'],
              'tip':q['tip'],'holdSha256':q['holdSha256'],'authorizationSha256':o['authorizationSha256'],
              'qualificationSha256':selection['files']['qualification'],'publicationAuthority':False}
    need(set(scope)==set(expected)|{'qualifierInvocationId'} and all(scope[k]==v for k,v in expected.items())
         and pin(scope['qualifierInvocationId'],32) and pin(cold['invocationId'],32)
         and len({o['invocationId'],scope['qualifierInvocationId'],cold['invocationId']})==3,
         'Completed cold scope differs from independently verified owner and rollback qualification')
    return scope


class RehearsalReader:
    def __init__(self,*,profile,wire,guard,tail_readback=None):
        need(callable(wire) and callable(guard),'Bound official completed held decoder and current guard required')
        self.profile,self.wire,self.guard=profile,wire,guard
        self.tail_readback=tail_readback;self.completed_tail=None
    def check(self,deadline):
        need(type(deadline) in (int,float) and math.isfinite(deadline) and time.monotonic()<deadline
             and self.guard() is True,'Current read deadline or owner changed')
    def command(self,args,deadline,limit=1024**2):
        self.check(deadline)
        raw=subprocess.run(args,stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,
            timeout=min(8,deadline-time.monotonic()),check=True,cwd='/',env={'PATH':'/usr/bin:/bin','LC_ALL':'C','HOME':'/root'}).stdout
        need(len(raw)<=limit,'Unbounded completed rehearsal readback');self.check(deadline)
        return raw
    def journal(self,deadline,*args):
        raw=self.command(('/usr/bin/journalctl','--quiet','--no-pager','--output=json',*args),deadline)
        return [json.loads(line) for line in raw.splitlines() if line]
    def read_rehearsal(self,request_sha,deadline,current_source,current_prefix):
        self.check(deadline);p=self.profile;native=Path(p['nativeRoot'])
        selection=protected(native/('rehearsal-completion-request-'+request_sha+'.json'),request_sha,65536)
        s=document(selection)
        need(set(s)=={'format','releaseId','sourceBinding','owner','prefix','files','publicationAuthority'}
             and s['format']=='pow-amo-rehearsal-completion-selection-v1' and s['releaseId']==p['releaseId']
             and s['sourceBinding']==p['sourceBinding']==current_source and s['publicationAuthority'] is False
             and set(s['files']) in (set(FILES),set(FILES)|set(TAIL_FILE)) and all(pin(v) for v in s['files'].values()),'Unknown rehearsal completion selection')
        o=s['owner']
        need(set(o)=={'invocationId','bootId','attempt','entrySha256','runtimeSha256','authorizationSha256','phasePlanSha256'}
             and pin(o['invocationId'],32) and pin(o['bootId'],32)
             and re.fullmatch('amo-250k-[a-z0-9-]{1,16}',o['attempt'])
             and all(pin(o[k]) for k in ('entrySha256','runtimeSha256','authorizationSha256','phasePlanSha256')),
             'Exact prior owner identity required')
        owner=native/'private-current-owner-v1';entry=owner/'owner_entry.py'
        protected(entry,o['entrySha256'],2*1024**2)
        index=protected(owner/'RUNTIME.sha256',o['runtimeSha256'],65536)
        names=set()
        for line in index.splitlines():
            match=re.fullmatch(rb'([a-f0-9]{64})  ([a-z][a-z0-9_]*\.py)',line)
            need(match and match[2] not in names,'Ambiguous completed owner source inventory')
            names.add(match[2]);protected(owner/match[2].decode(),match[1].decode(),2*1024**2)
        need(b'owner_entry.py' in names,'Completed owner source was not in its pinned inventory')
        approval=document(protected(native/('owner-window-'+o['attempt']+'.json'),o['authorizationSha256'],65536))
        plan=document(protected(native/('phase-plan-'+o['attempt']+'.json'),o['phasePlanSha256'],65536))
        need(approval['rehearsalOnly'] is True and approval['publicationAuthority'] is False
             and approval['sourceManifestSha256']==current_source['sourceManifestSha256']
             and approval['supervisorSha256']==o['entrySha256'] and approval['phasePlanSha256']==o['phasePlanSha256']
             and approval['attempt']==o['attempt'] and plan['sourceManifestSha256']==current_source['sourceManifestSha256'],
             'Completed rehearsal owner window/source differs')
        scope=native/('held-rehearsal-'+o['invocationId']);documents={};raws={}
        selected_files={**FILES,**(TAIL_FILE if 'coldCompletion' in s['files'] else {})}
        for key,name in selected_files.items():
            self.check(deadline)
            raw=protected(scope/name,s['files'][key],128*1024**2 if key=='qualification' else 448 * 1024 if key=='noCommit' else 256*1024)
            raws[key]=raw
            if key!='qualification':documents[key]=document(raw)
        q=self.wire(raws['qualification'],s['files']['qualification'],deadline)
        result=verify_chain(s,documents,q,current_source,current_prefix)
        gap=len(q['blocks'])-len(current_prefix['rows'])
        need((gap>0)==('coldCompletion' in s['files']), 'Original rehearsal tail completion is missing or unexpected')
        unit='proofofwork-amo-held-rehearsal-'+current_source['sourceCommit'][:8]+'.service'
        app=self.journal(deadline,'--lines=3','_UID=0','_BOOT_ID='+o['bootId'],'_SYSTEMD_UNIT='+unit,
                         '_SYSTEMD_INVOCATION_ID='+o['invocationId'],'--grep=supervisorTerminalSha256')
        manager=self.journal(deadline,'--lines=3','_UID=0','_PID=1','_BOOT_ID='+o['bootId'],'UNIT='+unit,
                             'INVOCATION_ID='+o['invocationId'],'MESSAGE_ID='+SUCCESS)
        need(len(app)==len(manager)==1,'Exact successful owner application and PID 1 records are required')
        a,b=app[0],manager[0];expected={**documents['terminal']['result'],'supervisorTerminalSha256':s['files']['terminal']}
        need(json.loads(a['MESSAGE'])==expected and b['MESSAGE']==unit+': Deactivated successfully.'
             and int(b['__MONOTONIC_TIMESTAMP'])>=int(a['__MONOTONIC_TIMESTAMP']), 'Owner did not finish the exact successful rehearsal')
        # Reopen the actual original drain/start records by journal cursor; a copied
        # plausible transition list alone never satisfies this completion reader.
        for kind in ('drained','restored'):
            rows=documents[kind]['journal']['rows']
            need(0<len(rows)<=32,'Missing bounded real runtime transitions')
            for event in rows:
                cursor=event['__CURSOR'];need(type(cursor) is str and 0<len(cursor)<=512,'Wrong journal cursor')
                actual=self.journal(deadline,'--cursor='+cursor,'--lines=+1','_BOOT_ID='+o['bootId'])
                need(len(actual)==1 and all(actual[0].get(k)==v for k,v in event.items())
                     and actual[0]['__CURSOR']==cursor and actual[0]['_PID']=='1' and actual[0]['_UID']=='0',
                     'Original successful runtime transition no longer exists')
        self.check(deadline)
        if gap:
            need(callable(self.tail_readback),'Official completed rehearsal tail reader required')
            cold=documents['coldCompletion'];cold_scope=completed_cold_scope(cold,s,documents,q)
            descriptor,rows=self.tail_readback(cold['requestSha256'],cold['inventorySha256'],cold_scope,q,self.guard,deadline)
            need(descriptor['completionSha256']==s['files']['coldCompletion'] and len(rows)==gap and all(row['height']==q['blocks'][len(current_prefix['rows'])+i]['height']
                 and row['hash']==q['blocks'][len(current_prefix['rows'])+i]['hash']
                 and row['rowSha256']==sha(canonical(q['blocks'][len(current_prefix['rows'])+i]))
                 for i,row in enumerate(rows)), 'Actual completed cold tail differs from successful rehearsal rows')
            self.completed_tail={**descriptor,'rows':rows}
            result['heldTail']={k:cold[k] for k in ('requestSha256','inventorySha256','invocationId','receiptSha256','tailCensusSha256')}
            result['heldTail']['completionSha256']=s['files']['coldCompletion']
        else:self.completed_tail=None
        for key,name in selected_files.items():
            protected(scope/name,s['files'][key],128*1024**2 if key=='qualification' else 448 * 1024 if key=='noCommit' else 256*1024)
        self.check(deadline)
        return {**result,'rehearsalEvidenceSha256':request_sha,'terminalRefs':dict(s['files']),
                'ownerInvocationId':o['invocationId'],'ownerRuntimeSha256':o['runtimeSha256'],
                'publicationAuthority':False}
