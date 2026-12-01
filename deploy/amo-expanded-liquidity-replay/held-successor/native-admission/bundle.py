"""Concrete rollback-only owner integration; every physical input is reopened."""
import hashlib,json,os,re,time
from pathlib import Path
from types import ModuleType
from bundle_binding import BINDING
from package_loader import Package,protected,need,sha
from rehearsal_calibration import RehearsalCalibration
from calibration import census_origin
import current_chain,resource_guard,owner_locks,rehearsal_prepared_stage,held_fence,held_capacity_child
RELEASE=BINDING['profile']['releaseId']
SOURCE=BINDING['profile']['sourceBinding']['sourceManifestSha256']
OWNER=('attempt','supervisorInvocationId','supervisorPid','supervisorStartTicks','supervisorSha256','bootId')
def canonical(value):return (json.dumps(value,sort_keys=True,separators=(',',':'),ensure_ascii=True,allow_nan=False)+'\n').encode()
def document(path,pin=None,limit=65536):
    raw=protected(path,pin,limit);value=json.loads(raw);need(raw==canonical(value),'Noncanonical current rehearsal control');return value

def read_request(request_sha):
    need(re.fullmatch('[a-f0-9]{64}',request_sha or ''),'Exact protected current admission selector required')
    p=document(Path(BINDING['profile']['nativeRoot'])/('current-admission-request-'+request_sha+'.json'),request_sha)
    need(set(p)=={'format','releaseId','sourceBinding','preparedRoot','tip','replay','coldLineage','census','timing','phasePlanSha256','publicationAuthority'} and
        p['format']=='pow-amo-current-rehearsal-admission-request-v1' and p['publicationAuthority'] is False and
        p['releaseId']==RELEASE and p['sourceBinding']==BINDING['profile']['sourceBinding'] and
        p['preparedRoot']==BINDING['preparedRoot'] and p['census']==BINDING['census'], 'Exact reviewed current rehearsal request differs')
    return p

def open_bundle(*,runtime_sha256,request_sha256,invocation,supervisor_sha256,ports):
    return Bundle(runtime_sha256,request_sha256,invocation,supervisor_sha256,ports)

class Bundle:
    def __init__(self,runtime_sha,request_sha,invocation,supervisor_sha,ports):
        self.profile=BINDING['profile'];self.root=Path(self.profile['nativeRoot']);self.inv=invocation;self.supervisor=supervisor_sha
        self.folder=self.root/('held-rehearsal-'+invocation);self.ports=ports;self.env=ports['runtime_env'];self.host=ports['owner_host']
        self.runtime=self.calibration=self.current_qsha=self.q=self.tail=self.capacity=None
        self.source_stamps={};self.identity=self.phase=self.window=None;self.request=read_request(request_sha)
        need(re.fullmatch('[a-f0-9]{64}',runtime_sha or '') and sha(protected(Path(BINDING['packageRoot'])/'RUNTIME.sha256',runtime_sha,65536))==runtime_sha,
             'Actual current admission runtime differs')
        self.packages={role:Package(self.root/d['directory'],d['inventorySha256'],output_directories=('requests','runs') if role=='census' else ()) for role,d in BINDING['packages'].items()}
        need(set(self.packages)=={'cold','hot','census','completedWire'},'Exact current physical/decoder closure required')
        self.initial=self.host.process(invocation);self.fence()
    def fence(self):
        need(self.host.process(self.inv)==self.initial and self.host.actual_script()==Path(self.profile['ownerEntry']), 'Original owner birth or executable changed')
        for file,pin in {self.profile['ownerEntry']:self.supervisor,**BINDING['dependencies']}.items():
            p=Path(file);s=p.lstat();stamp=(s.st_dev,s.st_ino,s.st_mode,s.st_uid,s.st_gid,s.st_nlink,s.st_size,s.st_mtime_ns,s.st_ctime_ns)
            if file not in self.source_stamps:
                protected(p,pin,4*1024**2,private=False,group=986 if file.startswith('/opt/proofofwork-api-stage-') else 0);self.source_stamps[file]=stamp
            need(p.resolve(strict=True)==p and self.source_stamps[file]==stamp,'Exact reviewed source incarnation changed')
        if self.identity is not None:
            rows=Path('/proc/locks').read_text()
            for name,mode in ((owner_locks.OPS,'WRITE'),(self.folder/'supervisor.lock','WRITE'),(owner_locks.BACKUP,'READ')):
                key=owner_locks.lock_identity(name,backup=name==owner_locks.BACKUP);owner_locks.flock_owner(rows,key,self.identity['supervisorPid'],mode)
        return True
    def deadline(self):return self.phase.current['phaseDeadlineMonoMs']/1000
    def write(self,name,value):return self.ports['driver'].persist(self.folder,name,value)
    def provider(self,action,refs=None):
        refs=self.request['replay'] if refs is None else refs
        return self.packages['hot'].module('disk_source').provider(action,{'replay':refs},time.monotonic()+840)
    def prefix(self,*,inspect_only=False):
        c=self.request['census'];extra=() if self.tail is None else tuple(r['spool']['segment']+'/'+r['spool']['file'] for r in self.tail['rows'])
        return self.packages['census'].module('chunk_entry').open_completed(c['runtimeSha256'],c['invocationId'],c['planSha256'],c['resultSha256'],
            additional_payloads=extra,current_qualification_sha256=self.current_qsha,inspect_proof_only=inspect_only)
    def timing_readback(self):
        t=self.request['timing'];need(type(t) is dict and set(t)=={'invocationId','planSha256','resultSha256'} and re.fullmatch('[a-f0-9]{32}',t['invocationId']) and all(re.fullmatch('[a-f0-9]{64}',t[k]) for k in ('planSha256','resultSha256')),'Exact independently completed read-only timing selector required')
        args=[BINDING['node'],BINDING['providerEntry'],'timing-readback',str(self.root/'private-current-provider-v1/binding.json'),BINDING['providerBindingSha256'],t['invocationId'],t['planSha256'],t['resultSha256']]
        v=self.packages['hot'].module('disk_source').command(args,time.monotonic()+120,2*1024**2)
        need(v['format']=='pow-amo-completed-preparation-timing-v1' and v['publicationAuthority'] is False and v['resultSha256']==t['resultSha256'], 'Actual read-only timing producer/PID1 proof differs')
        r=v['result'];need(r['sourceBinding']==self.profile['sourceBinding'] and r['selected']==self.selected and r['heldServices'] is False and
            r['current']=={'preparationSha256':self.request['replay']['qualificationSha256'],'resultSha256':self.request['replay']['resultSha256']} and r['census']['resultSha256']==self.request['census']['resultSha256'] and
            r['qualified'] is False and r['maintenanceReady'] is False and r['physicalCapacityVerified'] is False and r['publicationAuthority'] is False,
            'Timing cannot grant maintenance or publication authority')
        return v
    def precheck(self):
        self.prepared=self.provider('full');p=self.prepared['preparation'];self.selected=p['selected']
        need(p['format']=='work-amo-private-native-preparation-v2' and p['qualified'] is False and p['calibrationOnly'] is True and
            p['publicationAuthority'] is False and p['sourceBinding']==self.profile['sourceBinding'] and p['selected']==self.request['tip'], 'Current genuine finite private preparation required')
        prefix=self.prefix();need(prefix['header']['replay']==self.request['replay'] and prefix['selected']==self.selected and
            prefix['physicalGenerationSha256']==sha(canonical(p['physicalGeneration'])) and len(prefix['rows'])==len(p['nativeRows']) and
            all(a['rowSha256']==sha(canonical(b)) for a,b in zip(prefix['rows'],p['nativeRows'],strict=True)), 'Complete current corrected-wire preparation differs')
        self.private_cold=self.packages['hot'].module('disk_source').cold_selection({'tip':self.selected,'replay':self.request['replay'],'coldLineage':self.request['coldLineage']},time.monotonic()+840)
        self.timing=self.timing_readback();plan=document(self.root/('phase-plan-'+BINDING['attempt']+'.json'),self.request['phasePlanSha256'])
        for name in ('qualify','stage','size'):
            actual=self.timing['result']['observations'][name];row=plan['measurements'][name]
            need(row['observedMs']==actual['observedMs'] and row['evidenceSha256']==sha(canonical({'resultSha256':self.timing['resultSha256'],'phase':name,'observation':actual})) and
                row['marginMs']>0 and row['upperBoundMs']==row['observedMs']+row['marginMs'] and plan['allocationsMs'][name]>=row['upperBoundMs'], 'Actual bounded preparation phase timing differs: '+name)
        import drain_control
        drain=plan['measurements']['drain'];need(drain['kind']=='deadline-controlled-first-drain-v1' and drain['completionMeasured'] is False and
            drain['publicationAuthority'] is False and drain['sourceManifestSha256']==SOURCE and drain['deadlineMs']==240000,'First rehearsal drain is not a measured completion guarantee')
        evidence=document(self.root/('first-drain-control-'+drain['evidenceSha256']+'.json'),drain['evidenceSha256'])
        controllers={role:protected(row['path'],row['sha256'],256*1024,private=False) for role,row in BINDING['controllers'].items()}
        need(drain_control.verify(evidence,source_binding=self.profile['sourceBinding'],controller_files=controllers,guard=self.fence,deadline=time.monotonic()+45) is True,'Current first-drain controls changed')
        generation=self.provider('generation');head=generation['observedIndex'];need(generation['generationVerified'] is True and generation['selected']==self.selected and
            0<=head['height']-self.selected['height']<=self.timing['result']['tailFrames']<=16,'Preparation exceeded actually measured continuation work')
        physical=resource_guard.observe();need(physical['dataAboveFloor']>=4*1024**3 and physical['walFree']>=22*1024**3 and physical['dataInodes']>=4096 and physical['walInodes']>=256,'Original physical recovery floors unavailable')
        self.prechecked={'maintenanceReady':True,'exactCurrentScope':False,'liveHeadroomVerified':True,'selectedTip':self.selected,
            'observedIndex':head,'phaseMeasurements':plan['measurements'],'publicationAuthority':False};self.fence();return self.prechecked
    def build(self,*,identity,window,phase,prechecked):
        need(prechecked is self.prechecked and self.identity is None and identity['supervisorInvocationId']==self.inv and identity['supervisorSha256']==self.supervisor,'Different or repeated exact owner binding')
        self.identity,self.window,self.phase=identity,window,phase;self.dispatched=self.ports['watcher'].dispatch_reader();self.fence()
        return self.calibrate,self.measure,self.watch
    def bind_incumbent(self,value):
        prefix=value['prefix']
        need(self.fence() is True and type(prefix) is dict and set(prefix)=={'height','hash','rows','pointerDigestSha256'} and
            {k:prefix[k] for k in ('height','hash')}==self.selected and type(prefix['rows']) is int and
            prefix['rows']==self.selected['height']-977229+1 and re.fullmatch('[a-f0-9]{64}',prefix['pointerDigestSha256'] or '') and
            0<=value['tip']['height']-self.selected['height']<=self.timing['result']['tailFrames'], 'Actual canonical incumbent pointer/count witness exceeds measured tail work')
        self.incumbent=value;return True
    def bind_runtime(self,runtime):
        need(self.runtime is None and runtime.phase=='new' and callable(runtime.audit_drain),'Original runtime effects required');self.runtime=runtime;return True
    def scope(self,p):return {**p,'releaseId':RELEASE,'sourceManifestSha256':SOURCE}
    def prepare_qualification(self,p,pre_writer):
        need(pre_writer() is True and self.fence() is True,'Actual owner qualifier phase unavailable')
        d={'format':'pow-amo-held-native-preparation-prefix-v1','sourceBinding':self.profile['sourceBinding'],'releaseId':RELEASE,
            'owner':{k:p[k] for k in OWNER},'holdSha256':p['holdSha256'],'tip':p['tip'],'bindingSha256':BINDING['providerBindingSha256'],'replay':self.request['replay'],'publicationAuthority':False}
        self.write('held-native-preparation-prefix.json',d);return pre_writer() is True
    def read_q(self,p,guard):
        need(guard() is True and self.fence() is True,'Original held qualification guard missing')
        parent=BINDING['qualifierParent'];raw=protected(parent['path'],parent['sha256']);module=ModuleType('exact_held_terminal');exec(compile(raw,parent['path'],'exec'),vars(module))
        app=module.journal(p['bootId'],'_SYSTEMD_UNIT='+module.UNIT,'_SYSTEMD_INVOCATION_ID='+p['qualifierInvocationId'],'--grep=held-readonly-rollback-evidence-complete')
        manager=module.journal(p['bootId'],'_PID=1','UNIT='+module.UNIT,'INVOCATION_ID='+p['qualifierInvocationId'],'MESSAGE_ID=7ad2d189f7e94e70a38c781354912448')
        rows=[json.loads(line) for data in (app,manager) for line in data.splitlines()];module.verify_terminal(p['qualifierInvocationId'],rows,p,p['qualificationSha256'])
        request=protected(self.folder/'held-qualifier-request.json',None,65536);need(rows[0]['_EXE']==BINDING['node'] and rows[0]['_CMDLINE']==' '.join((BINDING['node'],BINDING['qualifierEntry'],self.inv,sha(request))), 'Actual held qualifier executable differs')
        q=self.packages['completedWire'].module('completed_held_wire').read(protected(self.folder/'held-rollback-evidence.json',p['qualificationSha256'],128*1024**2),p['qualificationSha256'],self.deadline())
        need(q['tip']==p['tip'] and q['holdSha256']==p['holdSha256'] and q['attempt']==p['attempt'] and q['sourceBinding']==self.profile['sourceBinding'] and guard() is True,'Actual fresh held qualifier scope differs')
        return q
    def calibrate(self,p,pre_writer):
        need(self.calibration is None and pre_writer() is True,'Repeated or unheld physical calibration');self.current_qsha=p['qualificationSha256'];self.qualifier_inv=p['qualifierInvocationId'];self.q=self.read_q(p,pre_writer)
        prep={'replay':self.request['replay'],'coldLineage':self.request['coldLineage'],'sourceInventories':{k:BINDING['packages'][k]['inventorySha256'] for k in ('cold','hot','census')}}
        need(pre_writer() is True,'Held owner withdrew before census origin reopening')
        origin=census_origin(self.prefix(inspect_only=True),self.request['census'],source=self.profile['sourceBinding'],
            prepared_root=BINDING['preparedRoot'],replay=self.request['replay'],cold_lineage=self.request['coldLineage'],scope=self.scope(p))
        prep['sourceInventories']['census-selection']=self.write('held-prepared-census.json',origin)
        need(pre_writer() is True,'Held owner withdrew after census origin binding')
        self.calibration=RehearsalCalibration(cold=self.packages['cold'],hot=self.packages['hot'],source=self.profile['sourceBinding'],release=RELEASE,
            preparation=prep,scope=self.scope(p),qualification=self.q,deadline=self.deadline(),guard=lambda:self.current_hold())
        result=self.calibration.launch(self.selected);self.write('held-calibration.json',result);self.open_tail();return result
    def current_hold(self):
        self.fence();need(self.runtime is not None and self.runtime.audit_drain()[0]==held_fence.HeldFence.STOP and time.monotonic()<self.deadline(),'Actual held owner/source/phase withdrew');return True
    def open_tail(self):
        if self.calibration is None or self.calibration.tail is None:self.tail=None;return None
        t=self.calibration.tail;reader=self.packages['cold'].module('held_tail_readback');descriptor,rows=reader.read_completed(t['requestSha256'],self.packages['cold'].inventory_sha256,
            {**{k:self.calibration.scope[k] for k in OWNER},'releaseId':RELEASE,'sourceManifestSha256':SOURCE,**{k:self.calibration.scope[k] for k in ('tip','holdSha256','authorizationSha256','qualificationSha256','qualifierInvocationId')},'publicationAuthority':False},self.q,self.current_hold,min(self.deadline(),time.monotonic()+840));self.tail={**descriptor,'rows':rows};return self.tail
    def stage(self,p,pre_writer):
        need(pre_writer() is True and self.current_qsha==p['qualificationSha256'],'Exact current stage scope differs');self.q=self.read_q(p,pre_writer);self.open_tail()
        self.stage_fence=held_fence.HeldFence(runtime=self.runtime,owner_guard=self.fence,deadline=self.deadline,marker='/run/proofofwork-search-release.hold')
        self.staged=rehearsal_prepared_stage.PreparedStage(profile=self.profile,root=BINDING['preparedRoot'],qualification=self.q,qualification_sha256=self.current_qsha,
            scope=self.scope(p),open_prefix=self.prefix,open_tail=self.open_tail,guard=self.stage_fence.check).prepare()
        key=self.write('held-prepared-stage.json',self.staged)
        return {'journalPins':{'qualificationSha256':self.current_qsha,'qualifierInvocationId':self.qualifier_inv,'stageResultSha256':key},'publicationAuthority':False}
    def close(self,p,guard,armed):
        need(guard() is True and armed() is False and document(self.folder/'held-prepared-stage.json',p['stageResultSha256'])==self.staged,'Exact independent stage closure differs')
        result=rehearsal_prepared_stage.close_stage(profile=self.profile,root=BINDING['preparedRoot'],qualification=self.q,qualification_sha256=self.current_qsha,
            scope=self.scope(p),result=self.staged,open_prefix=self.prefix,open_tail=self.open_tail,guard=self.stage_fence.check)
        self.stage_fence.close();self.closed=result;self.write('held-prepared-stage-closed.json',result);return result
    def verify_custody(self,custody,qual):
        need(custody==self.closed and qual['qualificationSha256']==self.current_qsha and self.current_hold() is True,'Different final current custody')
        fence=held_fence.HeldFence(runtime=self.runtime,owner_guard=self.fence,deadline=self.deadline,marker='/run/proofofwork-search-release.hold')
        try:
            p={**self.identity,**self.phase.phase_scope(self.phase.current['phase']),'tip':self.q['tip'],'holdSha256':self.q['holdSha256'],'authorizationSha256':self.window['authoritySha256']}
            result=rehearsal_prepared_stage.close_stage(profile=self.profile,root=BINDING['preparedRoot'],qualification=self.q,qualification_sha256=self.current_qsha,
                scope=self.scope(p),result=self.staged,open_prefix=self.prefix,open_tail=self.open_tail,guard=fence.check)
            need(result==self.closed,'Actual current stage changed');return True
        finally:fence.close()
    def measure(self,p,pre_writer):
        need(pre_writer() is True and self.current_hold() is True,'Actual size phase missing')
        scope=self.scope(p);tail=self.calibration.tail
        request={'format':'pow-amo-held-capacity-request-v1',**{k:scope[k] for k in (*OWNER,'tip','holdSha256','authorizationSha256','endMonotonicNs','restorationByMs')},
            'releaseId':RELEASE,'sourceBinding':self.profile['sourceBinding'],'qualifierInvocationId':self.qualifier_inv,'qualificationSha256':self.current_qsha,
            'tail':None if tail is None else {'planSha256':tail['requestSha256'],'capsulePath':tail['capsulePath'],'capsuleSha256':tail['capsuleSha256']},'publicationAuthority':False}
        # Independently reviewed size witness binds this immutable input digest;
        # the final request then binds its actual capsule without a digest cycle.
        import held_size_witness
        work=int(self.deadline()-time.monotonic())-93;need(1<=work<=810,'Full current size work and stop reservation unavailable')
        child={'kind':'capacity','unit':'proofofwork-amo-held-capacity-'+self.profile['sourceBinding']['sourceCommit'][:8]+'-'+scope['attempt']+'.service',
            'entry':str(self.root/'private-held-capacity-v1/capacity-entry.mjs'),'entrySha256':BINDING['capacityEntrySha256'],
            'planSha256':sha(canonical(request)),'workSeconds':work,'stopSeconds':90}
        preparation=self.calibration.preparation
        issued=held_size_witness.issue(scope,config=BINDING['sizeConfig'],child=child,preparation=preparation,verify_owner=pre_writer)
        request.update(sizeCapsulePath=issued['path'],sizeCapsuleSha256=issued['sha256'])
        key=self.write('held-capacity-request.json',request)
        terminal=held_capacity_child.run_capacity(profile=self.profile,attempt=self.identity['attempt'],owner_invocation=self.inv,request_sha256=key,
            deadline=self.deadline(),runtime_env=self.env,entry_sha256=BINDING['capacityEntrySha256'],protected=lambda path,pin,limit=2*1024**2:protected(path,pin,limit,private=False),guard=pre_writer,write=self.write)
        physical=document(self.folder/'held-physical-census.json',terminal['application']['proofSha256'])
        need(physical['format']=='pow-amo-held-capacity-physical-census-v1' and physical['qualified'] is False and physical['rollbackOnly'] is True and
            physical['publicationAuthority'] is False and physical['qualificationSha256']==self.current_qsha and physical['tip']==self.q['tip'],'Actual separate held capacity terminal differs')
        hot=self.calibration.verify_hot(physical['predecessorRows'],self.deadline());current=self.calibration.reopen(self.deadline())
        path=Path(BINDING['packageRoot'])/'historical_reader.py';protected(path,BINDING['historicalReaderSha256']);historical=self.packages['hot'].module('disk_source').command(['/usr/bin/python3','-I','-B',str(path),str(int(self.deadline()*1e9))],self.deadline(),2*1024**2)
        need(historical['historicalRowsSha256']==[current_chain.digest(row) for row in self.q['blocks'][:875]],'Original physical prefix differs from current rollback rows')
        chain=current_chain.join(self.q,historical,self.private_cold,source_binding=self.profile['sourceBinding'],private_terminal=self.prepared['replayTerminal'],held_selection=current['cold'])
        wal=current_chain.measured_wal_bytes(physical,historical['historicalMeasurements'],chain,hot)
        chainpin=self.write('held-current-measurement-chain.json',{'chain':chain,'hot':hot,'historicalMeasurements':historical['historicalMeasurements'],'additionalWalBytes':wal,'publicationAuthority':False})
        reservation={k:physical[k] for k in ('additionalDataBytes','requiredDataInodes','requiredWalInodes')};reservation['additionalWalBytes']=wal
        resource_guard.validate(reservation,resource_guard.observe());self.verify_custody(self.closed,{'qualificationSha256':self.current_qsha})
        value={'format':'pow-amo-current-held-capacity-v1','sourceBinding':self.profile['sourceBinding'],'qualificationSha256':self.current_qsha,
            'holdSha256':self.q['holdSha256'],'tip':self.q['tip'],'custodySha256':self.closed['custodySha256'],'custodyEvidenceSha256':self.closed['custodyEvidenceSha256'],
            'physicalCensusSha256':terminal['application']['proofSha256'],'measureEvidenceSha256':chainpin,'reservation':reservation,
            'fullExactScope':True,'available':True,'rollbackOnly':True,'mode':'rehearse-only','publicationAuthority':False}
        pin=self.write('held-current-capacity.json',value);self.capacity={**value,'capacitySha256':pin};need(pre_writer() is True,'Owner changed after actual capacity proof');return self.capacity
    def watch(self,p,proof):
        need(proof is self.capacity and self.current_hold() is True and document(self.folder/'held-current-capacity.json',proof['capacitySha256'])=={k:v for k,v in proof.items() if k!='capacitySha256'},'Exact original current capacity proof changed')
        resource_guard.validate(proof['reservation'],resource_guard.observe(),writer_observed=self.dispatched(self.folder,p));return self.fence()
