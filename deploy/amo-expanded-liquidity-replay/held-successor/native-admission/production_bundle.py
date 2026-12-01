"""Concrete source-bound production owner ports. No CLI or approval inference."""
import hashlib,json,os,re,time
from pathlib import Path
from production_binding import BINDING
from package_loader import Package,protected,need,sha
from calibration import ProductionCalibration,census_origin
import current_chain,resource_guard

OWNER=('attempt','supervisorInvocationId','supervisorPid','supervisorStartTicks','supervisorSha256','bootId')
def canonical(v):return (json.dumps(v,sort_keys=True,separators=(',',':'),ensure_ascii=True,allow_nan=False)+'\n').encode()
def document(path,pin=None,limit=65536):
    raw=protected(path,pin,limit);v=json.loads(raw);need(raw==canonical(v),'Noncanonical production admission control');return v

def open_production(runtime_env,modules,invocation,supervisor_sha,owner_runtime_sha,profile,request):
    return ProductionBundle(runtime_env,modules,invocation,supervisor_sha,owner_runtime_sha,profile,request)

class ProductionBundle:
    def __init__(self,runtime_env,modules,invocation,supervisor_sha,owner_runtime_sha,profile,request):
        need(profile==BINDING['profile'] and re.fullmatch('[a-f0-9]{32}',invocation) and
             os.environ.get('INVOCATION_ID')==invocation and os.getuid()==os.getgid()==0 and
             profile['bootId']==Path('/proc/sys/kernel/random/boot_id').read_text().strip().replace('-',''),
             'Exact installed production owner binding required')
        self.env,self.m,self.inv,self.supervisor,self.profile,self.request=runtime_env,modules,invocation,supervisor_sha,profile,request
        self.root=Path(profile['nativeRoot']);self.folder=self.root/('production-owner-'+invocation)
        self.owner_runtime_sha=owner_runtime_sha;self.owner_guard=None;self.source_stamps={};self.capacity=None;self.writer_birth=None
        self.effects=self.runtime_ports=self.calibration=self.q=self.permit=self.reconciliation=None
        self.current_qsha=None;self.tail=None;self.rehearsal=None;self.incumbent=None;self.recovery_absence=None;self.recovery_proof=None
        self.packages={role:Package(self.root/desc['directory'],desc['inventorySha256'],output_directories=('requests','runs') if role=='census' else ())
                       for role,desc in BINDING['packages'].items()}
        need(set(self.packages)=={'cold','hot','census','completedWire'},'Exact physical/decoder package closure required')
        self.fence()
    def fence(self):
        need(os.environ.get('INVOCATION_ID')==self.inv and (not hasattr(self,'identity') or os.getpid()==int(self.identity['supervisorPid'])),
             'Actual production owner process changed')
        for path,pin in {self.profile['ownerEntry']:self.supervisor,**BINDING['dependencies']}.items():
            file=Path(path);s=file.lstat();stamp=(s.st_dev,s.st_ino,s.st_mode,s.st_uid,s.st_gid,s.st_nlink,s.st_size,s.st_mtime_ns,s.st_ctime_ns)
            if path not in self.source_stamps:
                protected(path,pin,4*1024**2,private=False,group=986 if path.startswith('/opt/proofofwork-api-stage-') else 0)
                self.source_stamps[path]=stamp
            need(file.resolve(strict=True)==file and stamp==self.source_stamps[path],'Authenticated immutable owner source incarnation changed')
        if self.owner_guard is not None:need(self.owner_guard() is True,'Original production owner locks withdrew')
        return True
    def phase_guard(self):
        self.fence();need(self.effects is not None and self.effects.audit_drain()[0]==self.m['effects'].STOP,'Actual production drain withdrew')
        self.phase.remaining_forward(self.phase.current['phase'])
        if self.capacity is not None:resource_guard.validate(self.capacity['reservation'],resource_guard.observe(),writer_observed=self.writer_birth is not None or (self.phase.current['phase']=='restore' and self.recovery_absence is not None))
        return True
    def deadline(self):return self.phase.current['phaseDeadlineMonoMs']/1000
    def scope(self,qualification=False):
        v={**self.identity,**self.phase.phase_scope(self.phase.current['phase']),'releaseId':self.profile['releaseId'],
            'sourceManifestSha256':self.profile['sourceBinding']['sourceManifestSha256'],'tip':self.hold['tip'],
            'holdSha256':self.hold['holdSha256'],'authorizationSha256':self.window['authoritySha256'],'publicationAuthority':False}
        v.pop('absoluteEnd',None)
        if qualification:v.update(qualificationSha256=self.current_qsha,qualifierInvocationId=self.qualifier_inv)
        return v
    def provider(self,action):
        adapter=self.packages['hot'].module('disk_source')
        return adapter.provider(action,{'replay':self.admission['replay']},time.monotonic()+840)
    def prefix(self,selector=None,*,inspect_only=False):
        c=self.admission['census'] if selector is None else selector
        extra=() if self.tail is None else tuple(r['spool']['segment']+'/'+r['spool']['file'] for r in self.tail['rows'])
        return self.packages['census'].module('chunk_entry').open_completed(c['runtimeSha256'],c['invocationId'],c['planSha256'],c['resultSha256'],
            additional_payloads=extra,current_qualification_sha256=self.current_qsha,
            verified_prior_qualifications=() if self.rehearsal is None else (self.rehearsal['qualificationSha256'],),inspect_proof_only=inspect_only)
    def precheck(self,request):
        need(request is self.request,'Different protected production request')
        path=self.root/('production-admission-request-'+request['admissionRequestSha256']+'.json')
        a=document(path,request['admissionRequestSha256']);self.admission=a
        need(set(a)=={'format','releaseId','sourceBinding','preparedRoot','replay','coldLineage','census','rehearsal','runtimePlanSha256','phasePlanSha256','publicationAuthority'} and
             a['format']=='pow-amo-current-production-admission-request-v1' and a['publicationAuthority'] is False and
             a['sourceBinding']==self.profile['sourceBinding'] and a['releaseId']==self.profile['releaseId'] and a['preparedRoot']==BINDING['preparedRoot'] and
             a['census']==BINDING['census'] and a['runtimePlanSha256']==request['runtimePlanSha256'] and a['phasePlanSha256']==request['phasePlanSha256'],
             'Exact source-bound production admission request differs')
        self.prepared=self.provider('full');p=self.prepared['preparation'];need(p['format']=='work-amo-private-native-preparation-v2' and
            p['qualified'] is False and p['publicationAuthority'] is False and p['calibrationOnly'] is True and
            p['sourceBinding']==self.profile['sourceBinding'] and self.prepared['resultSha256']==a['replay']['resultSha256'],
            'Actual current private preparation/PID1 readback required')
        self.selected=p['selected'];prefix=self.prefix(inspect_only=True)
        need(prefix['sourceBinding']==p['sourceBinding'] and prefix['selected']==p['selected'] and prefix['header']['replay']==a['replay'] and
             prefix['physicalGenerationSha256']==sha(canonical(p['physicalGeneration'])) and len(prefix['rows'])==len(p['nativeRows']) and
             all(r['rowSha256']==sha(canonical(q)) for r,q in zip(prefix['rows'],p['nativeRows'],strict=True)),
             'Complete corrected-wire spool does not match actual preparation')
        self.private_cold=self.packages['hot'].module('disk_source').cold_selection({'tip':self.selected,'replay':a['replay'],'coldLineage':a['coldLineage']},time.monotonic()+840)
        original=self.prefix(a['rehearsal']['census'],inspect_only=True)
        wire=self.packages['completedWire'].module('completed_held_wire').read
        self.rehearsal=self.m['rehearsal'].RehearsalReader(profile=self.profile,wire=wire,guard=self.fence,tail_readback=self.packages['cold'].module('held_tail_readback').read_completed).read_rehearsal(
            a['rehearsal']['requestSha256'],time.monotonic()+120,self.profile['sourceBinding'],original)
        need(self.rehearsal['rehearsalEvidenceSha256']==request['rehearsalEvidenceSha256'] and len(original['rows'])<=len(prefix['rows']) and
             all(r['rowSha256']==prefix['rows'][i]['rowSha256'] for i,r in enumerate(original['rows'])),
             'Current preparation is not an exact same-source continuation of the genuinely restored rehearsal')
        plan=document(self.root/('phase-plan-'+request['attempt']+'.json'),request['phasePlanSha256'])
        for name,observed in self.rehearsal['phaseObservations'].items():
            measured=plan['measurements'][name];need(all(measured[k]==v for k,v in observed.items()) and measured['marginMs']>0 and
                measured['upperBoundMs']==measured['observedMs']+measured['marginMs'] and plan['allocationsMs'][name]>=measured['upperBoundMs'],
                'Production phase budget lacks actual completed rehearsal evidence and explicit margin')
        generation=self.provider('generation');need(generation['selected']==self.selected and generation['replay']==a['replay'] and generation['generationVerified'] is True,
             'Current physical generation no longer matches completed preparation')
        head=generation['observedIndex'];need(0<=head['height']-self.selected['height']<=16,'Prepared checkpoint lost its finite continuation window')
        resources=resource_guard.observe();need(resources['dataAboveFloor']>=4*1024**3 and resources['walFree']>=22*1024**3 and
             resources['dataInodes']>=4096 and resources['walInodes']>=256,'Prehold physical recovery headroom unavailable')
        self.fence();self.prechecked={'maintenanceReady':True,'exactCurrentScope':False,'liveHeadroomVerified':True,
            'selectedTip':self.selected,'observedIndex':head,'phaseMeasurements':plan['measurements'],
            'runtimePlanSha256':request['runtimePlanSha256'],'rehearsalEvidenceSha256':request['rehearsalEvidenceSha256'],'publicationAuthority':False}
        return self.prechecked
    def bind_incumbent(self,value):
        need(value is self.incumbent and self.fence() is True and 0<=value['tip']['height']-self.selected['height']<=16 and
             value['prefix']['height']==self.selected['height'] and value['prefix']['hash']==self.selected['hash'],
             'Actual incumbent is not a bounded canonical continuation of selected preparation')
        return True
    def read_incumbent(self,deadline):
        return self.m['incumbent'].read_incumbent(deadline,inv=self.inv,child=vars(self.m['direct_child']),runtime_env=self.env,
            verifier=self.fence,prefix_height=self.selected['height'])
    def child(self,action,request_sha,permit=None,observe=None):
        return self.m['children'].run(profile=self.profile,action=action,attempt=self.identity['attempt'],owner_invocation=self.inv,
            request_sha256=request_sha,permit_sha256=permit,deadline=self.deadline(),runtime_env=self.env,
            entry_sha256=BINDING['entries'][action],protected=lambda p,h,n=2*1024**2:protected(p,h,n,private=False),guard=self.phase_guard,
            write=self.write,observe_child=observe)
    def bind_production(self,*,identity,window,phase,prechecked,request,check_backup,verify_owner,write):
        need(prechecked is self.prechecked and request is self.request and self.owner_guard is None,'Different or repeated production binding')
        self.identity,self.window,self.phase,self.owner_guard,self.write,self.check_backup=identity,window,phase,verify_owner,write,check_backup
        plan=document(self.root/('production-runtime-plan-'+request['attempt']+'.json'),request['runtimePlanSha256'],self.m['runtime'].MAX_PLAN_BYTES)
        source_manifest=protected(self.root/'review-pending-source-manifest.json',self.profile['sourceBinding']['sourceManifestSha256'],2*1024**2,private=False)
        self.runtime_ports=self.m['runtime_ports'].RuntimePorts(profile=self.profile,identity=identity,window=window,scope=self.folder,
            modules=self.m,runtime_plan=plan,source_manifest=source_manifest,scoped_source=Path(self.m['scoped_source'].__file__).read_bytes(),guard=self.fence,write=write,
            runtime_env=self.env,phase=phase,reopen_reconciliation=self.reopen_reconciliation)
        return {name:getattr(self,name) for name in ('verify_rehearsal','capture_incumbent','persist_intent','make_hold','qualify_publication',
            'calibrate_held','stage_frames','close_stage','read_current_capacity','install_candidate_runtime','run_publication','reconcile_publication',
            'verify_no_commit','restore_original_runtime','restore_exact_incumbent','resume_committed_candidate','contain_committed_candidate','record_reconciliation_needed')}
    def verify_rehearsal(self,window):
        need(window is self.window and self.fence() is True,'Original production window changed')
        original=self.prefix(self.admission['rehearsal']['census'],inspect_only=True)
        result=self.m['rehearsal'].RehearsalReader(profile=self.profile,wire=self.packages['completedWire'].module('completed_held_wire').read,
            guard=self.fence,tail_readback=self.packages['cold'].module('held_tail_readback').read_completed).read_rehearsal(self.admission['rehearsal']['requestSha256'],time.monotonic()+120,self.profile['sourceBinding'],original)
        need(result==self.rehearsal,'Actual successful rehearsal changed after approval');return result
    def capture_incumbent(self,window):
        need(window is self.window,'Different production window');self.incumbent=self.read_incumbent(min(self.identity['absoluteEnd'],time.monotonic()+33));return self.incumbent
    def persist_intent(self,window,incumbent,rehearsal):
        need(window is self.window and incumbent is self.incumbent and rehearsal==self.rehearsal and self.fence() is True,'Actual production intent inputs differ')
        doc={'format':'pow-amo-production-intent-v1','publicationAuthority':False,'incumbent':incumbent,
            'authoritySha256':window['authoritySha256'],'restorationByMs':window['restorationByMs'],
            **{k:self.identity[k] for k in ('attempt','supervisorInvocationId','supervisorSha256')},'rehearsalEvidenceSha256':rehearsal['rehearsalEvidenceSha256']}
        self.intent={**doc,'intentSha256':self.write('production-intent.json',doc)};return self.intent
    def make_hold(self,window,intent,incumbent):
        need(window is self.window and intent is self.intent and incumbent is self.incumbent and self.effects is None,'Repeated or foreign production drain')
        self.effects=self.m['effects'].bind_production_node(modules=self.m,attempt=self.identity['attempt'],supervisor_sha=self.supervisor,
            read_incumbent_bounded=self.read_incumbent,run_original_bounded=lambda end:self.run_original(end),
            verify_writer_absence=lambda:self.m['writer_absence'].observe(profile=self.profile,attempt=self.identity['attempt'],owner_invocation=self.inv,guard=self.fence),
            check_backup=self.check_backup,drain_budget=self.phase.current,restoration_by_ms=window['restorationByMs'])
        self.runtime_ports.bind_effects(self.effects)
        self.hold=self.effects.make_hold(window,intent,incumbent);self.phase_guard();return self.hold
    def qualify_publication(self,hold,window):
        need(hold is self.hold and window is self.window and self.phase_guard() is True,'Actual fresh qualification hold differs')
        scope=self.scope();owner={k:self.identity[k] for k in OWNER}
        descriptor={'format':'pow-amo-production-native-preparation-prefix-v1','sourceBinding':self.profile['sourceBinding'],
            'releaseId':self.profile['releaseId'],'owner':owner,'holdSha256':hold['holdSha256'],'tip':hold['tip'],
            'bindingSha256':BINDING['providerBindingSha256'],'replay':self.admission['replay'],'publicationAuthority':False}
        self.write('production-native-preparation-prefix.json',descriptor)
        request={'format':'pow-amo-production-qualification-request-v1','releaseId':self.profile['releaseId'],'sourceBinding':self.profile['sourceBinding'],
            'owner':owner,'tip':hold['tip'],'holdSha256':hold['holdSha256'],'ownerAuthoritySha256':window['authoritySha256'],
            'nodeRuntimeSha256':BINDING['nodeRuntimeSha256'],**{k:scope[k] for k in ('endMonotonicNs','restorationByMs')},'publicationAuthority':False}
        key=self.write('production-qualifier-request.json',request);terminal=self.child('qualify',key);app=terminal['application']
        need(app['format']=='work-amo-production-qualification-v1' and app['qualified'] is True and app['holdSha256']==hold['holdSha256'] and
             app['ownerAuthoritySha256']==window['authoritySha256'] and app['tip']==hold['tip'],'Actual fresh qualifier terminal differs')
        self.current_qsha=app['receiptSha256'];self.qualifier_inv=terminal['invocationId'];self.q=self.read_q()
        return {'format':'pow-amo-production-qualification-terminal-v1','qualified':True,'terminalProved':True,
            'qualificationSha256':self.current_qsha,'qualifierInvocationId':self.qualifier_inv,'holdSha256':hold['holdSha256'],
            'tip':hold['tip'],'ownerAuthoritySha256':window['authoritySha256'],'terminalEvidenceSha256':terminal['terminalEvidenceSha256'],'publicationAuthority':False}
    def read_q(self):
        raw=protected(self.folder/'production-qualification.bin',self.current_qsha,128*1024**2)
        return self.m['wire'].read_production(raw,self.current_qsha,node='/opt/node-v24.18.0-linux-x64/bin/node',
            inspect_entry=self.root/'private-production-v1/inspect-entry.mjs',inspect_sha256=BINDING['entries']['inspect'],owner_invocation=self.inv,
            deadline=self.deadline(),guard=self.phase_guard)
    def calibrate_held(self,hold,qualification,window):
        need(qualification['qualificationSha256']==self.current_qsha and self.calibration is None and self.phase_guard() is True,'Actual calibration scope differs')
        prep={'replay':self.admission['replay'],'coldLineage':self.admission['coldLineage'],
            'sourceInventories':{k:BINDING['packages'][k]['inventorySha256'] for k in ('cold','hot','census')}}
        need(self.phase_guard() is True,'Held owner withdrew before census origin reopening')
        origin=census_origin(self.prefix(inspect_only=True),self.admission['census'],source=self.profile['sourceBinding'],
            prepared_root=BINDING['preparedRoot'],replay=self.admission['replay'],cold_lineage=self.admission['coldLineage'],scope=self.scope(True))
        prep['sourceInventories']['census-selection']=self.write('production-prepared-census.json',origin)
        need(self.phase_guard() is True,'Held owner withdrew after census origin binding')
        self.calibration=ProductionCalibration(cold=self.packages['cold'],hot=self.packages['hot'],source=self.profile['sourceBinding'],release=self.profile['releaseId'],
            preparation=prep,scope=self.scope(True),qualification=self.q,deadline=self.deadline(),guard=self.phase_guard)
        result=self.calibration.launch(self.selected);self.write('production-calibration.json',result);self.open_tail();return result
    def open_tail(self):
        if self.calibration is None or self.calibration.tail is None:self.tail=None;return None
        selected=self.calibration.reopen(self.deadline())['cold'];part=selected['heldTail'];pkg=self.packages['cold']
        plan=pkg.module('production_custody').read_plan(part['planSha256'])
        descriptor,rows=pkg.module('production_tail').read(plan,part['planSha256'],part['measurement']['tailCensusSha256'],
            part['measurement'],self.calibration.completed_guard(),self.deadline())
        self.tail={**descriptor,'rows':rows};return self.tail
    def stage_frames(self,hold,qualification,window):
        self.phase_guard();self.open_tail();self.stage_fence=self.runtime_ports.held_fence()
        result=self.m['prepared_stage'].PreparedStage(profile=self.profile,root=self.admission['preparedRoot'],qualification=self.q,
            qualification_sha256=self.current_qsha,scope=self.scope(True),open_prefix=self.prefix,open_tail=self.open_tail,guard=self.stage_fence.check).prepare()
        request={'format':'pow-amo-production-stage-request-v1','qualificationSha256':self.current_qsha,'holdSha256':hold['holdSha256'],
            'preparedRoot':self.admission['preparedRoot'],'sourceBinding':self.profile['sourceBinding'],'publicationAuthority':False}
        key=self.write('production-stage-request.json',request);self.write('production-stage-complete.json',result);self.stage=result
        return {'requestSha256':key,'result':result,'publicationAuthority':False}
    def close_stage(self,hold,qualification,stage,window):
        need(stage['result']==self.stage,'Different stage result');self.phase_guard()
        result=self.m['prepared_stage'].close_stage(profile=self.profile,root=self.admission['preparedRoot'],qualification=self.q,
            qualification_sha256=self.current_qsha,scope=self.scope(True),result=self.stage,open_prefix=self.prefix,open_tail=self.open_tail,guard=self.stage_fence.check)
        self.stage_fence.close();self.write('production-stage-closed.json',result);return result
    def read_current_capacity(self,hold,qualification,custody,window):
        self.phase_guard();scope=self.scope(True);tail=self.calibration.tail
        request={'format':'pow-amo-production-capacity-request-v1','releaseId':self.profile['releaseId'],'sourceBinding':self.profile['sourceBinding'],
            'owner':{k:self.identity[k] for k in OWNER},'tip':hold['tip'],'holdSha256':hold['holdSha256'],'ownerAuthoritySha256':window['authoritySha256'],
            'nodeRuntimeSha256':BINDING['nodeRuntimeSha256'],'qualificationSha256':self.current_qsha,
            'tail':None if tail is None else {'planSha256':tail['requestSha256'],'capsulePath':tail['capsulePath'],'capsuleSha256':tail['capsuleSha256']},
            **{k:scope[k] for k in ('endMonotonicNs','restorationByMs')},'publicationAuthority':False}
        key=self.write('production-capacity-request.json',request);terminal=self.child('capacity',key)
        physical=document(self.folder/'production-physical-census.json',terminal['application']['proofSha256'])
        need(physical['qualificationSha256']==self.current_qsha and physical['tip']==hold['tip'] and physical['holdSha256']==hold['holdSha256'] and
             physical['ownerAuthoritySha256']==window['authoritySha256'],'Independent current physical census differs')
        hot=self.calibration.verify_hot(physical['predecessorRows'],self.deadline());current=self.calibration.reopen(self.deadline())
        path=Path(BINDING['packageRoot'])/'historical_reader.py';protected(path,BINDING['historicalReaderSha256'])
        historical=self.packages['hot'].module('disk_source').command(['/usr/bin/python3','-I','-B',str(path),str(int(self.deadline()*1e9))],self.deadline(),2*1024**2)
        chain=current_chain.join_production(self.q,historical,self.private_cold,source_binding=self.profile['sourceBinding'],
            private_terminal=self.prepared['replayTerminal'],held_selection=current['cold'])
        wal=current_chain.measured_wal_bytes(physical,historical['historicalMeasurements'],chain,hot)
        measurement={'format':'pow-amo-production-physical-chain-v1','sourceBinding':self.profile['sourceBinding'],'tip':hold['tip'],
            'qualificationSha256':self.current_qsha,'holdSha256':hold['holdSha256'],'chain':chain,'historicalMeasurements':historical['historicalMeasurements'],
            'hot':hot,'additionalWalBytes':wal,'publicationAuthority':False}
        measurement_pin=self.write('production-measurement-chain.json',measurement)
        prefix=self.prefix();tail=self.open_tail()
        # Reopen the complete metadata stage after every physical producer; it
        # may contain only exact independently verified prior/current seals.
        stage_fence=self.runtime_ports.held_fence()
        try:
            self.m['prepared_stage'].close_stage(profile=self.profile,root=self.admission['preparedRoot'],qualification=self.q,
                qualification_sha256=self.current_qsha,scope=scope,result=self.stage,open_prefix=self.prefix,open_tail=self.open_tail,guard=stage_fence.check)
        finally:stage_fence.close()
        reservation={k:physical[k] for k in ('additionalDataBytes','requiredDataInodes','requiredWalInodes')};reservation['additionalWalBytes']=wal
        resource_guard.validate(reservation,resource_guard.observe())
        value={'format':'pow-amo-production-capacity-v1','releaseId':self.profile['releaseId'],'sourceBinding':self.profile['sourceBinding'],
            'owner':{k:self.identity[k] for k in OWNER},'ownerAuthoritySha256':window['authoritySha256'],'holdSha256':hold['holdSha256'],'tip':hold['tip'],
            'qualifierInvocationId':self.qualifier_inv,'qualificationSha256':self.current_qsha,
            'custodySha256':custody['custodySha256'],'custodyEvidenceSha256':custody['custodyEvidenceSha256'],
            'preparedRoot':self.admission['preparedRoot'],'prefixTerminalEvidenceSha256':prefix['terminalEvidenceSha256'],
            'tailTerminalEvidenceSha256':None if tail is None else tail['terminalEvidenceSha256'],
            'chunkCensusSha256':prefix['censusSha256'],'physicalGenerationSha256':prefix['physicalGenerationSha256'],
            'measurementChainSha256':measurement_pin,'physicalCensusSha256':terminal['application']['proofSha256'],
            'calibration':{'coldSelectionSha256':sha(canonical(current['cold'])),'heldColdCapsuleSha256':current['cold']['capsuleSha256'],
                'hotReceiptSha256':current['hotReceiptSha256'],'hotCapsuleSha256':current['hotCapsuleSha256']},'reservation':reservation,
            'observedAtMonotonicNs':str(time.monotonic_ns()),'fullExactScope':True,'available':True,'allFramesMeasured':True,
            'stagePhysicalEvidence':True,'walClosureVerified':True,'publicationAuthority':False}
        self.capacity=value;pin=self.write('production-capacity.json',value);self.phase_guard()
        return {**value,'capacitySha256':pin}
    def install_candidate_runtime(self,*args):return self.runtime_ports.install(*args)
    def observe_writer(self,*,unit,invocation,pid,start_ticks,argv):
        need(self.writer_birth is None and self.capacity is not None and self.phase.current['phase']=='transaction' and self.phase_guard() is True,
             'Actual one-use writer birth cannot bind before full measured reservation')
        expected='proofofwork-amo-production-publish-'+self.profile['sourceBinding']['sourceCommit'][:8]+'-'+self.identity['attempt']+'.service'
        need(unit==expected and invocation!=self.inv and argv[1]==str(self.root/'private-production-v1/publish-entry.mjs') and
             Path('/proc/'+pid+'/cgroup').read_text().strip()=='0::/system.slice/'+unit and
             Path('/proc/'+pid+'/stat').read_text().rsplit(')',1)[1].split()[19]==start_ticks,'Actual writer process birth changed')
        self.writer_birth=(unit,invocation,pid,start_ticks,argv)
        self.write('production-observed-writer.json',{'format':'pow-amo-production-writer-observation-v1','unit':unit,'invocationId':invocation,
            'pid':pid,'startTicks':start_ticks,'argv':list(argv),'publicationAuthority':False});return True
    def request_action(self,action):
        name={'publish':'writer','reconcile':'reconcile','original':'original'}[action]
        value={'format':'pow-amo-production-'+name+'-request-v1','ownerInvocationId':self.inv,'permitSha256':self.permit_pin,
            'sourceManifestSha256':self.profile['sourceBinding']['sourceManifestSha256'],'publicationAuthority':False}
        return self.write('production-'+name+'-request.json',value)
    def run_publication(self,hold,qualification,custody,capacity,installed,window,intent):
        need(self.permit is None and self.phase_guard() is True,'Repeated or unmeasured production writer')
        interval=self.phase.writer_interval();now=time.time_ns()//1000000
        permit={'format':'pow-amo-production-writer-permit-v1','mode':'publish','releaseId':self.profile['releaseId'],
            'sourceBinding':self.profile['sourceBinding'],'owner':{k:self.identity[k] for k in OWNER},
            'qualifierInvocationId':self.qualifier_inv,'tip':hold['tip'],'holdSha256':hold['holdSha256'],'ownerAuthoritySha256':window['authoritySha256'],
            'rehearsalEvidenceSha256':self.rehearsal['rehearsalEvidenceSha256'],'qualificationSha256':self.current_qsha,
            'custodySha256':custody['custodySha256'],'custodyEvidenceSha256':custody['custodyEvidenceSha256'],'capacitySha256':capacity['capacitySha256'],
            'runtimeReceiptSha256':installed['runtimeReceiptSha256'],'txBudgetMs':4500000,'notBeforeMs':now,
            'notAfterMs':interval['writerNotAfterMs'],'restorationByMs':interval['restorationByMs'],'publicationAuthority':True}
        need(4500000<=permit['notAfterMs']-now<=4530000 and permit['restorationByMs']-permit['notAfterMs']>=900000,'Full native transaction/restoration interval unavailable')
        self.permit=permit;self.permit_pin=self.write('production-writer-permit.json',permit)
        self.child('publish',self.request_action('publish'),self.permit_pin,self.observe_writer)
    def run_original(self,deadline=None):
        need(self.permit is not None,'A possible writer requires its actual one-use permit')
        if hasattr(self,'original_result'):return self.original_result
        key=self.request_action('original');terminal=self.child('original',key,self.permit_pin);app=terminal['application']
        proof=document(self.folder/'production-original-generation.json',app['proofSha256'])
        need(proof['outcome']=='not-committed' and proof['independentNoCommitObserved'] is True and proof['originalRuntimeSafeToRestore'] is True,
             'Actual independent original-generation proof missing')
        self.original_result={**proof,'terminalProved':True,'proofSha256':app['proofSha256'],'terminalEvidenceSha256':terminal['terminalEvidenceSha256']};return self.original_result
    def enter_recovery(self):
        need(self.phase.current['phase']=='restore' and self.fence() is True,'Original restoration reserve required')
        if self.recovery_absence is None:
            observed=self.m['writer_absence'].observe(profile=self.profile,attempt=self.identity['attempt'],owner_invocation=self.inv,guard=self.fence)
            need(observed['writerProcessesAbsent'] is True and observed['publicationAuthority'] is False,'Actual source-bound writer absence required before recovery floors')
            self.recovery_absence=observed
        self.runtime_ports.recovery_deadline();return True
    def recover_without_permit(self,intent,hold,qualification):
        self.enter_recovery()
        need(self.permit is None and not any(os.path.lexists(self.folder/name) for name in
             ('production-writer-permit.json','production-writer-request.json','production-writer-claim.json')),
             'Missing caller permit does not prove actual writer material absent')
        need(self.recovery_proof is None,'Original no-permit recovery was already observed')
        proof=self.effects.independent_restore_proof(intent,hold,qualification,False)
        need(proof['independentNoCommitObserved'] is True and proof['originalRuntimeSafeToRestore'] is True and
             proof.get('exactIncumbentObserved') is True and proof.get('writerPermitAbsent') is True,
             'Actual fresh original-pointer observer did not prove prewriter restoration safe')
        self.recovery_proof=proof
        value={**proof,'outcome':'not-committed','freshSession':True,'originalPointersVerified':True,'writerProcessesAbsent':True,
            'qualificationSha256':self.current_qsha,'tip':hold['tip'],'publicationAuthority':False}
        pin=self.write('production-reconciliation.json',value);self.reconciliation={**value,'reconciliationSha256':pin};return self.reconciliation
    def reconcile_publication(self,intent,hold,qualification,installed):
        self.enter_recovery()
        if self.permit is None:return self.recover_without_permit(intent,hold,qualification)
        need(hasattr(self,'permit_pin'),'Actual writer permit write outcome remains unresolved')
        try:
            key=self.request_action('reconcile');terminal=self.child('reconcile',key,self.permit_pin);app=terminal['application']
            need(app['outcome']=='committed' and app['freshSession'] is True and app['fullNativePublicationVerified'] is True and
                 app['holdSha256']==hold['holdSha256'] and self.runtime_ports.delta.source_fence('installed') is True,
                 'Fresh committed generation or actual composed runtime differs')
            value={**app,'qualificationSha256':self.current_qsha,'tip':hold['tip'],'composedRuntimeVerified':True,
                'terminalEvidenceSha256':terminal['terminalEvidenceSha256'],'publicationAuthority':False}
            self.reconcile_action='reconcile'
        except BaseException:
            original=self.run_original();value={**original,'qualificationSha256':self.current_qsha,'tip':hold['tip'],'publicationAuthority':False};self.reconcile_action='original'
        pin=self.write('production-reconciliation.json',value);self.reconciliation={**value,'reconciliationSha256':pin};return self.reconciliation
    def reopen_reconciliation(self):
        need(self.reconciliation is not None and self.fence() is True,'No actual independently completed reconciliation')
        raw=document(self.folder/'production-reconciliation.json',self.reconciliation['reconciliationSha256'])
        need({**raw,'reconciliationSha256':self.reconciliation['reconciliationSha256']}==self.reconciliation,'Protected reconciliation changed')
        terminal=document(self.folder/('production-'+self.reconcile_action+'-terminal.json'),raw['terminalEvidenceSha256'])
        app,evidence=self.m['children'].journal(unit=terminal['unit'],invocation=terminal['invocationId'],boot=self.profile['bootId'],
            phase=self.m['children'].PHASES[self.reconcile_action])
        need(evidence==terminal['journal'] and app['publicationAuthority'] is False and self.fence() is True,'Actual reconciliation PID1/application history changed')
        return self.reconciliation
    def verify_no_commit(self,intent,hold,qualification,writer_may_exist,reconciliation):
        self.enter_recovery()
        if self.recovery_proof is not None:
            need(self.effects.gate.recheck(self.recovery_proof) is True,'Actual one-use original recovery proof changed')
            return self.recovery_proof
        self.recovery_proof=self.effects.independent_restore_proof(intent,hold,qualification,writer_may_exist)
        return self.recovery_proof
    def restore_original_runtime(self,*args):return self.runtime_ports.restore_original(*args)
    def restore_exact_incumbent(self,*args):return self.runtime_ports.restore_incumbent(*args)
    def resume_committed_candidate(self,*args):return self.runtime_ports.resume(*args)
    def contain_committed_candidate(self,*args):return self.runtime_ports.contain(*args)
    def record_reconciliation_needed(self,intent,hold,qualification,installed,error):
        self.fence();return self.write('production-reconciliation-needed.json',{'format':'pow-amo-production-reconciliation-needed-v1',
            'ownerInvocationId':self.inv,'reasonSha256':sha(str(error).encode()),'holdSha256':None if hold is None else hold['holdSha256'],
            'qualificationSha256':None if qualification is None else qualification['qualificationSha256'],'publicationAuthority':False})
