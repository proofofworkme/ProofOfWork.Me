"""Actual source exchange, local closed-gate/readiness and original runtime ports."""
import base64
from concurrent.futures import ThreadPoolExecutor
import hashlib
import http.client
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import time
from urllib.parse import urlsplit

API=('proofofwork-api.service','proofofwork-api-wg.service')
GATE='WORK_AMO_EXPANDED_LIQUIDITY_WRITES_ENABLED'
PROPS=('Id','ActiveState','MainPID','Environment','EnvironmentFiles','PassEnvironment','UnsetEnvironment')
STATIC=('Environment','EnvironmentFiles','PassEnvironment','UnsetEnvironment')


def need(ok,why):
    if not ok:raise ValueError(why)

def sha(raw):return hashlib.sha256(raw).hexdigest()

def canonical(v):return (json.dumps(v,sort_keys=True,separators=(',',':'),allow_nan=False)+'\n').encode()

def identity(s):return (s.st_dev,s.st_ino,s.st_mode,s.st_uid,s.st_gid,s.st_nlink,s.st_size,s.st_mtime_ns,s.st_ctime_ns)


def config_files(value):
    if not value:return []
    pairs=re.findall(r'(/[^ \n\t]+) \(ignore_errors=(yes|no)\)',value)
    need(pairs and ' '.join(p+' (ignore_errors='+flag+')' for p,flag in pairs)==value,
         'Unrecognized actual EnvironmentFiles syntax')
    need(len({p for p,_ in pairs})==len(pairs),'Duplicate environment file')
    return pairs


def unit_properties(raw,name):
    row={};files=[]
    for line in raw.splitlines():
        pair=line.split('=',1);need(len(pair)==2 and pair[0] in PROPS,'Unknown actual unit property')
        key,value=pair
        if key=='EnvironmentFiles':files.append(value)
        else:
            need(key not in row,'Duplicate scalar unit property');row[key]=value
    need(set(row)==set(PROPS)-{'EnvironmentFiles'} and row['Id']==name,'Actual API unit environment inventory differs')
    row['EnvironmentFiles']=' '.join(files)
    return row


def gate_value(raw):
    fields=raw.split(b'\0');values=[v[len(GATE)+1:] for v in fields if v.startswith(GATE.encode()+b'=')]
    need(len(values)<=1 and (not values or values[0] in (b'',b'0')),'Expanded List environment admission is open or ambiguous')
    return True


class AdmissionClosed:
    """Bind real process environment to unchanged root configuration providers."""
    def __init__(self,*,guard,deadline,write):
        self.guard,self.deadline=guard,deadline;self.files={};self.units={};self.captured=False
        need(callable(guard) and callable(deadline) and callable(write),'Actual admission observation ports required')
        self.manager=self.run(('/usr/bin/systemctl','show-environment'))
        for unit in API:
            row=self.unit(unit);need(row['ActiveState']=='active' and int(row['MainPID'])>0,'Original API is not running')
            self.process(row['MainPID'])
            self.units[unit]={k:row[k] for k in STATIC}
            for name,optional in config_files(row['EnvironmentFiles']):
                path=Path(name);need(path.is_absolute() and Path('/etc') in path.parents and '..' not in path.parts,
                                    'Environment provider is outside protected configuration')
                for parent in path.parents:
                    st=parent.lstat();need(parent.resolve(strict=True)==parent and stat.S_ISDIR(st.st_mode)
                                          and st.st_uid==0 and not st.st_mode&0o022,'Unprotected environment ancestor')
                if not path.exists():
                    need(optional=='yes' and not path.is_symlink(),'Required environment file missing')
                    self.files[name]=(None,None);continue
                with os.fdopen(os.open(path,os.O_RDONLY|os.O_NOFOLLOW|os.O_NOATIME|os.O_NONBLOCK),'rb') as stream:
                    st=os.fstat(stream.fileno());need(stat.S_ISREG(st.st_mode) and st.st_uid==0 and not st.st_mode&0o022
                        and st.st_nlink==1 and 0<=st.st_size<=2*1024**2,'Unprotected or oversized environment provider')
                    raw=stream.read(st.st_size+1)
                    need(len(raw)==st.st_size and identity(st)==identity(os.fstat(stream.fileno()))==identity(path.lstat()),
                         'Environment file changed during capture')
                found=(identity(st),sha(raw));need(name not in self.files or self.files[name]==found,'Shared environment provider changed')
                self.files[name]=found
        self.captured=True;self.check()
        self.receipt=write('production-admission-closed.json',{'format':'pow-amo-production-closed-environment-v1',
            'configurationSha256':sha(canonical(self.units)),'managerEnvironmentSha256':sha(self.manager),
            'files':{name:{'identity':value[0],'sha256':value[1]} for name,value in self.files.items()},
            'newListAdmissionClosed':True,'publicationAuthority':False})
    def run(self,args):
        need(self.guard() is True,'Production owner withdrew from admission observation')
        remaining=self.deadline()-time.monotonic();need(remaining>0,'Admission observation deadline expired')
        result=subprocess.run(args,stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,
            timeout=min(5,remaining),check=True,cwd='/',env={'PATH':'/usr/bin:/bin','LC_ALL':'C','HOME':'/root'})
        need(len(result.stdout)<=512*1024 and self.guard() is True,'Unbounded or unowned environment response')
        return result.stdout
    def unit(self,name):
        raw=self.run(('/usr/bin/systemctl','show',name,'--property='+','.join(PROPS))).decode()
        return unit_properties(raw,name)
    def process(self,pid):
        need(re.fullmatch('[1-9][0-9]*',pid),'Invalid actual API process')
        path=Path('/proc')/pid;before=(path/'stat').read_text().rsplit(')',1)[1].split()[19]
        with (path/'environ').open('rb') as stream:raw=stream.read(512*1024+1)
        need(len(raw)<=512*1024 and before==(path/'stat').read_text().rsplit(')',1)[1].split()[19],
             'Actual API process changed during environment read')
        gate_value(raw)
    def check(self):
        need(self.captured and self.run(('/usr/bin/systemctl','show-environment'))==self.manager,
             'Manager environment changed after closed admission capture')
        for name,(old,_) in self.files.items():
            path=Path(name)
            need(not os.path.lexists(path) if old is None else identity(path.lstat())==old,
                 'An admission configuration provider changed')
        for name,configuration in self.units.items():
            row=self.unit(name);need({k:row[k] for k in STATIC}==configuration,'API environment configuration changed')
            if row['MainPID']!='0':self.process(row['MainPID'])
            else:need(row['ActiveState']=='inactive','API unit has an ambiguous stopped state')
        need(self.guard() is True,'Owner withdrew after closed admission observation')
        return True


def local_json(url,*,end,maximum=16*1024**2,data=None,headers=None):
    parsed=urlsplit(url)
    need(parsed.scheme=='http' and parsed.hostname in ('127.0.0.1','localhost','::1')
         and parsed.username is parsed.password is None and not parsed.fragment,'Nonlocal runtime observation endpoint')
    remaining=end-time.monotonic();need(remaining>0,'Local observation deadline elapsed')
    connection=http.client.HTTPConnection(parsed.hostname,parsed.port or 80,timeout=min(10,remaining))
    response=None
    try:
        target=(parsed.path or '/')+('?' + parsed.query if parsed.query else '')
        connection.request('POST' if data is not None else 'GET',target,body=data,headers=headers or {})
        sock=connection.sock;need(sock is not None,'Local observation connection disappeared')
        remaining=end-time.monotonic();need(remaining>0,'Local response deadline elapsed')
        sock.settimeout(min(60,remaining));response=connection.getresponse()
        need(response.status==200,'Local runtime reader unavailable')
        body=bytearray()
        while True:
            remaining=end-time.monotonic();need(remaining>0,'Local response exceeded absolute deadline')
            sock.settimeout(min(10,remaining))
            part=response.read1(min(65536,maximum+1-len(body)))
            if not part:break
            body.extend(part);need(len(body)<=maximum,'Local compact response exceeded byte bound')
        need(time.monotonic()<end,'Local read exceeded original deadline')
        return json.loads(body)
    finally:
        if response is not None:response.close()
        connection.close()


def checkpoint(value):
    need(value.get('ready') is True and value.get('available') is True,'Local canonical health is not ready')
    tip=value['tipHeight'];snapshot=value['checks']['index']['summarySnapshot'];block=value['checks']['node']['bestBlockHash']
    need(type(tip) is int and re.fullmatch('[a-f0-9]{64}',block) and snapshot['ok'] is True
         and snapshot['blockHash']==block and len(snapshot['coverageByKey'])==8
         and all(v==tip for v in snapshot['coverageByKey'].values()) and type(snapshot['snapshotId']) is str,
         'Local health does not prove complete same-tip summary coverage')
    return {'height':tip,'hash':block,'snapshotId':snapshot['snapshotId']}


def readers_agree(health,summaries,closing,qualified_tip):
    tip=checkpoint(health);need(checkpoint(closing)==tip and tip['height']>=qualified_tip['height'],
                               'Canonical checkpoint changed during resumed reader verification')
    need(set(summaries)=={'marketplace','work','growth','log','token'},'Incomplete local reader inventory')
    for row in summaries.values():
        need(row['indexedThroughBlock']==tip['height'] and row['indexedThroughBlockHash']==tip['hash']
             and (row.get('derivedFromSnapshotId') or row.get('snapshotId'))==tip['snapshotId'],
             'A resumed canonical reader is stale')
    a,b=(summaries[k]['workAmoV8'] for k in ('marketplace','work'))
    need(a['expandedLiquidity']==b['expandedLiquidity'],'WORK and AMO expanded admission evidence disagree')
    for v8 in (a,b):
        tier=v8['expandedLiquidity']
        need(all(v8.get(k) is True for k in ('protocolReady','writeAdmission','listingWritesEnabled','settlementWritesEnabled'))
             and v8['tipHeight']==tip['height'] and v8['tipHash']==tip['hash']
             and tier['tipHeight']==tip['height'] and tier['tipHash']==tip['hash']
             and tier['listingWritesEnabled'] is False and tier['replayReady'] is True and tier['schemaReady'] is True
             and v8.get('pendingWitnessReady') is True and v8.get('workerReadiness',{}).get('ready') is True,
             'Original book, candidate replay/schema, pending witness or closed expanded admission differs')
    return tip


class LocalReadiness:
    def __init__(self,*,source,guard,deadline,closed,runtime_env):
        self.source,self.guard,self.deadline,self.closed=source,guard,deadline,closed
        endpoint=urlsplit(runtime_env['BITCOIN_RPC_URL'])
        need(endpoint.scheme=='http' and endpoint.hostname in ('127.0.0.1','localhost','::1')
             and endpoint.username is endpoint.password is None and not endpoint.query and not endpoint.fragment,
             'Exact local Core readiness endpoint required')
        self.rpc=runtime_env['BITCOIN_RPC_URL']
        self.auth='Basic '+base64.b64encode((runtime_env['BITCOIN_RPC_USER']+':'+runtime_env['BITCOIN_RPC_PASSWORD']).encode()).decode()
    def fetch(self,path,end):
        need(path.startswith(('/health','/api/v1/')) and not path.startswith('//'),'Unknown local readiness route')
        return local_json('http://127.0.0.1:8081'+path,end=end,headers={'Cache-Control':'no-cache'})
    def canonical_held_tip(self,tip,end):
        raw=canonical({'jsonrpc':'2.0','id':'amo-resume-canonical','method':'getblockhash','params':[tip['height']]})
        result=local_json(self.rpc,end=min(end,time.monotonic()+10),maximum=65536,data=raw,
                         headers={'Authorization':self.auth,'Content-Type':'application/json'})
        need(result.get('error') is None and result.get('id')=='amo-resume-canonical' and result.get('result')==tip['hash'],
             'Qualified native checkpoint no longer belongs to Core canonical history')
    def read(self,qualification,installed):
        need(self.guard() is True and self.closed.check() is True,'Owner or closed admission changed')
        end=min(self.deadline(),time.monotonic()+120)
        result={'sourceManifestSha256':self.source['sourceManifestSha256'],'newListAdmissionClosed':True,
                'candidateRuntimeReady':False,'canonicalReadersAgree':False,'publicationAuthority':False}
        try:
            health=self.fetch('/health',end);checkpoint(health)
            self.canonical_held_tip(qualification['tip'],end)
            names=('marketplace','work','growth','log','token')
            with ThreadPoolExecutor(max_workers=5) as pool:
                futures={name:pool.submit(self.fetch,'/api/v1/'+name+'-summary?network=livenet&fresh=1&compact=1',end) for name in names}
                summaries={name:future.result() for name,future in futures.items()}
            closing=self.fetch('/health',end)
            tip=readers_agree(health,summaries,closing,qualification['tip'])
            self.canonical_held_tip(qualification['tip'],end)
            result.update(candidateRuntimeReady=True,canonicalReadersAgree=True,checkpoint=tip)
        except (OSError,ValueError,KeyError,TypeError,http.client.HTTPException) as error:
            result['notReadyClass']=type(error).__name__
        need(time.monotonic()<self.deadline() and self.guard() is True and self.closed.check() is True,
             'Readiness observation outlived the original recovery deadline')
        return result


class HeldFence:
    """Fast metadata-only phase fence with complete original journal closure.

    Authority, retained processes, stopped cgroups and protected hold identities
    are observed on every call. Full service/config/journal audits are bounded
    to one-second intervals and mandatory at entry and independent closure.
    """
    STOP=('proofofwork-api-wg.socket','proofofwork-api-wg.service','proofofwork-indexer-worker.service','proofofwork-api.service')
    KEEP=('bitcoind.service','electrs.service','postgresql@16-main.service')
    def __init__(self,*,runtime,owner_guard,deadline,marker):
        self.runtime,self.owner_guard,self.deadline,self.marker=runtime,owner_guard,deadline,Path(marker)
        self.closed=False;self.audits=0;self.checks=0;self.last_full=0;self.procs={};self.files={}
        need(runtime.phase=='held' and callable(owner_guard) and callable(deadline),'Exact completed drain required')
        self.full()
        for name in self.KEEP:
            pid=runtime.original[name]['MainPID'];need(re.fullmatch('[1-9][0-9]*',pid),'Retained service process missing')
            self.procs[name]=(pid,self.start_ticks(pid))
        for path in (self.marker,runtime.stock.root,runtime.stock.root/'intent.json',runtime.stock.root/'held.json'):
            self.files[path]=identity(path.lstat())
        self.check()
    @staticmethod
    def start_ticks(pid):return (Path('/proc')/pid/'stat').read_text().rsplit(')',1)[1].split()[19]
    def full(self):
        need(not self.closed and self.owner_guard() is True and time.monotonic()<self.deadline(),
             'Metadata hold owner or phase deadline changed')
        self.runtime.stock.baseline()
        need(self.runtime.audit_drain()[0]==self.STOP,'Original full stopped-state evidence differs')
        self.last_full=time.monotonic();self.audits+=1
    def check(self):
        need(not self.closed and self.runtime.phase=='held' and self.owner_guard() is True
             and time.monotonic()<self.deadline(),'Metadata phase ended or owner changed')
        self.runtime.stock.guard()
        for path,key in self.files.items():need(identity(path.lstat())==key,'Original hold or protected receipt identity changed')
        for pid,ticks in self.procs.values():need(self.start_ticks(pid)==ticks,'Retained infrastructure process changed')
        for unit in (*self.STOP,'proofofwork-search-index.service'):
            group=Path('/sys/fs/cgroup/system.slice')/unit
            try:raw=(group/'cgroup.events').read_text()
            except FileNotFoundError:
                need(not group.exists(),'Stopped service cgroup lost its kernel observation');continue
            rows=dict(line.split() for line in raw.splitlines())
            need(rows.get('populated')=='0','Stopped service cgroup became populated')
        if time.monotonic()-self.last_full>=1:self.full()
        need(time.monotonic()<self.deadline(),'Metadata guard exceeded its original phase')
        self.checks+=1;return True
    def close(self):
        self.check();self.full();self.check();self.closed=True
        return {'checks':self.checks,'fullAudits':self.audits,'originalHeldEvidenceClosed':True,'publicationAuthority':False}


class RuntimePorts:
    def __init__(self,*,profile,identity,window,scope,modules,runtime_plan,source_manifest,scoped_source,
                 guard,write,runtime_env,reopen_reconciliation,phase):
        self.profile,self.identity,self.window,self.scope=profile,identity,window,Path(scope)
        self.modules,self.guard,self.write=modules,guard,write
        self.runtime_plan,self.manifest,self.scoped_source=runtime_plan,source_manifest,scoped_source
        self.env,self.reopen,self.phase=runtime_env,reopen_reconciliation,phase
        self.effects=self.delta=self.closed=self.ready=self.resumer=None
        self.mode='unbound';self.install_attempted=False
        need(callable(guard) and callable(write) and callable(reopen_reconciliation),'Actual runtime owner ports required')
    def deadline(self):
        end=min(self.identity['absoluteEnd'],time.monotonic()+(self.window['restorationByMs']/1000-time.time()))
        if self.effects is not None:end=min(end,self.effects.end)
        if self.phase.current is not None:end=min(end,self.phase.current['phaseDeadlineMonoMs']/1000)
        return end
    def bind_effects(self,effects):
        need(self.effects is None and effects.phase=='new' and effects.invocation==self.identity['supervisorInvocationId'],
             'Original exact runtime effects must bind once before drain')
        self.effects=effects
        self.closed=AdmissionClosed(guard=self.guard,deadline=self.deadline,write=self.write)
        self.delta=self.modules['runtime'].RuntimeDelta(plan=self.runtime_plan,source_manifest=self.manifest,
            source=self.profile['sourceBinding'],release=self.profile['releaseId'],scope=self.scope,
            scoped_source=self.scoped_source,guard=self.delta_guard,verify_admission_closed=self.closed.check,
            plan_sha256=self.window['runtimePlanSha256'])
        self.ready=LocalReadiness(source=self.profile['sourceBinding'],guard=self.guard,deadline=self.deadline,
                                  closed=self.closed,runtime_env=self.env)
        self.resumer=self.modules['resume'].CommittedResume(effects,verify_committed=self.verify_committed,
            verify_runtime=lambda:self.delta.source_fence('installed'),read_ready=self.ready.read,
            verify_admission_closed=self.closed.check)
        self.mode='held';return True
    def held_fence(self):
        need(self.effects is not None and self.mode=='held','Original held runtime is unavailable')
        return HeldFence(runtime=self.effects,owner_guard=self.guard,deadline=self.deadline,marker=self.modules['stock'].MARKER)

    def delta_guard(self):
        need(self.guard() is True and time.monotonic()<self.deadline(),'Actual runtime owner or recovery deadline changed')
        if self.mode in ('install','rollback'):
            need(self.effects.audit_drain()[0]==self.modules['effects'].STOP,'Runtime source mutation requires complete actual drain')
        return True
    def verify_committed(self,proof):
        actual=self.reopen()
        need(self.guard() is True and actual==proof and actual.get('outcome')=='committed'
             and actual.get('freshSession') is True and actual.get('fullNativePublicationVerified') is True
             and actual.get('composedRuntimeVerified') is True and actual.get('publicationAuthority') is False,
             'Protected independent reconciliation changed before candidate activation')
        return True
    def install(self,hold,qualification,capacity,window):
        need(not self.install_attempted and self.mode=='held' and window is self.window and hold==self.effects.hold
             and qualification['tip']==hold['tip'] and capacity['fullExactScope'] is True and capacity['available'] is True,
             'Runtime installation does not match actual held qualified capacity')
        self.install_attempted=True;self.mode='install'
        result=self.delta.install();self.mode='held';return result
    def recovery_deadline(self):
        need(self.phase.current is not None and self.phase.current['phase']=='restore','Original restoration phase is not active')
        self.effects.end=min(self.effects.end,self.deadline())

    def restore_original(self,proof,intent,installed):
        need(self.effects is not None and intent==self.effects.intent,'Original runtime intent differs')
        self.recovery_deadline()
        if not self.install_attempted:
            need(not os.path.lexists(self.delta.folder),'Unexpected runtime source journal before installation')
            self.mode='held'
            return self.delta.source_fence('baseline')
        self.mode='rollback';result=self.delta.restore_after_no_commit(proof);self.mode='held';return result
    def resume(self,proof,intent,hold,qualification,installed):
        need(self.resumer is not None and self.delta.installed,'Actual candidate runtime source was not installed')
        self.recovery_deadline()
        self.mode='committed-read';return self.resumer.resume(proof,intent,hold,qualification,installed)
    def contain(self,proof,hold,installed):
        need(self.resumer is not None,'Original runtime observer is unavailable')
        if self.resumer.proof is None:
            self.verify_committed(proof);self.resumer.proof=proof
        self.mode='committed-read';return self.resumer.contain(proof,hold,installed)
    def restore_incumbent(self,proof,intent,hold):
        need(self.mode=='held' and self.delta.source_fence('rollback') is True,'Original source has not been independently restored')
        return self.effects.restore_exact_incumbent(proof,intent,hold)
