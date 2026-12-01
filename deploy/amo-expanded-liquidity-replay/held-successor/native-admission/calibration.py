"""Actual production cold/hot dispatch and immutable completed physical reopening."""
import hashlib,json,re,time
from pathlib import Path
from package_loader import need,protected,sha

def canonical(v):return (json.dumps(v,sort_keys=True,separators=(',',':'),ensure_ascii=True,allow_nan=False)+'\n').encode()

def census_origin(prefix,selector,*,source,prepared_root,replay,cold_lineage,scope):
    """Bind the caller's independently reopened current census, without promoting it."""
    need(type(selector) is dict and set(selector)=={'runtimeSha256','invocationId','planSha256','resultSha256'} and
         all(type(v) is str and re.fullmatch('[a-f0-9]{'+('32' if k=='invocationId' else '64')+'}',v) and int(v,16)>0 for k,v in selector.items()),
         'Exact current completed census selectors required')
    seed=prepared_root.rsplit('-',1)[-1]
    need(re.fullmatch('[a-f0-9]{32}',seed) and int(seed,16)>0 and
         prepared_root=='/data/amo-implementation-tests-20261201-xm9w4mzq/prepared-stage-'+source['sourceCommit'][:12]+'-'+seed and
         prefix['completed'] is True and prefix['publicationAuthority'] is False and prefix['sourceBinding']==source and
         prefix['preparedRoot']==prepared_root and prefix['seedReplayInvocationId']==seed and prefix['resultSha256']==selector['resultSha256'] and
         prefix['header']['replay']==replay and prefix['header']['selected']==prefix['selected'] and
         0<=scope['tip']['height']-prefix['selected']['height']<=16 and scope['sourceManifestSha256']==source['sourceManifestSha256'] and
         prefix['terminalEvidenceSha256']==sha(canonical(prefix['terminal'])), 'Current completed census origin differs from held preparation')
    return {'format':'pow-amo-prepared-census-selection-v1','sourceBinding':source,'preparedRoot':prepared_root,
        'seedReplayInvocationId':seed,'census':selector,'replay':replay,'coldLineage':cold_lineage,'before':prefix['selected'],
        'owner':{k:scope[k] for k in ('attempt','supervisorInvocationId','supervisorPid','supervisorStartTicks','supervisorSha256','bootId')},
        'held':{k:scope[k] for k in ('supervisorInvocationId','qualifierInvocationId','qualificationSha256','holdSha256','authorizationSha256')},
        'tip':scope['tip'],'terminalEvidenceSha256':prefix['terminalEvidenceSha256'],'publicationAuthority':False}

class ProductionCalibration:
    def __init__(self,*,cold,hot,source,release,preparation,scope,qualification,deadline,guard):
        self.cold,self.hot,self.source,self.release,self.preparation=cold,hot,source,release,preparation
        self.scope,self.q,self.deadline,self.guard=scope,qualification,deadline,guard
        need(qualification['format']=='work-amo-production-qualification-v1' and qualification['qualified'] is True and
             qualification['publicationAuthority'] is False and qualification['sourceBinding']==source and
             qualification['tip']==scope['tip'] and qualification['holdSha256']==scope['holdSha256'] and
             qualification['ownerAuthoritySha256']==scope['authorizationSha256'],'Actual production calibration qualification differs')
        self.tail=None;self.hot_plan=None;self.hot_launch=None
    def check(self):
        need(time.monotonic()<self.deadline and self.guard() is True,'Actual production calibration owner or deadline withdrew');return True
    def held(self):return {k:self.scope[k] for k in ('supervisorInvocationId','qualifierInvocationId','qualificationSha256','holdSha256','authorizationSha256')}
    def plan(self,kind,before=None):
        codec=self.cold.module('production_plan') if kind=='wal' else self.hot.module('disk_plan')
        inventory=self.cold.inventory_sha256 if kind=='wal' else self.hot.inventory_sha256
        value={'format':'pow-amo-current-production-'+('cold' if kind=='wal' else 'hot')+'-plan-v1','kind':kind,
            'attempt':self.scope['attempt'],'publicationAuthority':False,'tip':self.q['tip'],
            'sourceManifestSha256':self.source['sourceManifestSha256'],'runtimeSha256':codec.RUNTIME,'launcherSha256':inventory,
            'replay':self.preparation['replay'],'coldLineage':self.preparation['coldLineage'],'held':self.held(),
            'replaySha256':self.scope['qualificationSha256'] if kind=='wal' else self.preparation['replay']['resultSha256']}
        if kind=='wal':value['before']=before
        else:value['heldCold']=None if self.tail is None else {k:self.tail[k] for k in ('requestSha256','capsulePath','capsuleSha256')}
        return codec.validate(value,inventory)
    def launch(self,before):
        self.check();delta=self.q['tip']['height']-before['height'];need(0<=delta<=16,'Production physical tail exceeds finite continuation')
        self.cold.reopen();self.hot.reopen()
        if delta:
            need(self.deadline-time.monotonic()>=2700,'Complete cold/hot/control calibration allocation required')
            self.tail=self.cold.module('production_launch').launch(self.plan('wal',before),self.cold.inventory_sha256,self.scope,self.preparation,self.guard)
        else:need(before==self.q['tip'],'Zero tail must retain actual exact checkpoint')
        self.check();need(self.deadline-time.monotonic()>=1800,'Complete original hot work and termination budget required')
        self.hot_plan=self.plan('hot');self.hot_launch=self.hot.module('held_launch').launch(self.hot_plan,self.hot.inventory_sha256,self.scope,self.preparation,self.guard)
        unit=self.hot_launch['unit'];manager=self.cold.module('production_launch').manager;observed=None
        try:
            while time.monotonic()<self.deadline:
                self.check();row=manager(unit)
                if row.get('LoadState')=='not-found':need(observed is not None,'Hot child disappeared before identity observation');break
                inv=row.get('InvocationID');need(re.fullmatch('[a-f0-9]{32}',inv or '') and int(inv,16)>0,'Hot child actual invocation absent')
                need(observed is None or observed==inv,'Hot child invocation changed');observed=inv
                if row.get('ActiveState') in ('inactive','failed'):break
                time.sleep(.5)
            else:raise TimeoutError('Production hot complete interval exhausted')
            authority=self.hot.module('disk_custody').reopen_authority(self.hot_launch['planSha256'],self.hot.inventory_sha256)
            need(authority.proof['invocationId']==observed,'Completed hot job differs from actual dispatched invocation')
            result=self.reopen()
            return {'format':'pow-amo-production-calibration-complete-v1','qualificationSha256':self.scope['qualificationSha256'],
                'holdSha256':self.scope['holdSha256'],'tip':self.q['tip'],'calibrationSha256':sha(canonical(result)),
                'measuredWhileHeld':True,'publicationAuthority':False}
        except BaseException:
            row=manager(unit)
            if row.get('InvocationID')==observed and observed is not None and row.get('ActiveState') not in ('inactive','failed'):
                self.cold.module('production_launch').command(['/usr/bin/systemctl','stop',unit],65)
            raise
    def completed_guard(self):
        # Completed child capsules retain their original interval; current owner
        # locks and hold provide the readback fence, not an expired child Witness.
        need(self.hot_plan is not None and self.hot_launch is not None,'Actual hot completion required')
        context=self.hot.module('held_context');path,pin,doc=context.capsule(self.hot_plan,self.hot_launch['planSha256'])
        def current():
            need(self.guard() is True,'Current production owner withdrew')
            need(context.capsule(self.hot_plan,self.hot_launch['planSha256'])==(path,pin,doc),'Completed hot capsule changed');return True
        current.document=doc;current();return current
    def reopen(self,deadline=None):
        need(self.guard() is True,'Current production owner withdrew before completed physical reopening')
        self.cold.reopen();self.hot.reopen();guard=self.completed_guard()
        end=min(deadline or self.deadline,time.monotonic()+840)
        selector=[] if self.tail is None else [self.tail[k] for k in ('requestSha256','capsulePath','capsuleSha256')]
        selected=self.cold.module('production_selection').read_selection(selector,self.cold.inventory_sha256,guard,self.scope,end)
        authority=self.hot.module('disk_custody').reopen_authority(self.hot_launch['planSha256'],self.hot.inventory_sha256)
        doc=json.loads(authority.read('receipt'))
        need(doc['format']=='pow-amo-production-suffix-hot-pair-v1' and doc['tip']==self.q['tip'] and
             doc['sourceManifestSha256']==self.source['sourceManifestSha256'] and doc['qualified'] is False and
             doc['measuredWhileHeld'] is True and doc['publicationAuthority'] is False and
             all(doc[k]==v for k,v in authority.held.items()) and guard() is True,'Actual completed production hot receipt differs')
        return {'cold':selected,'hotProof':authority.proof,'hotReceiptSha256':sha(authority.read('receipt')),
            'hotCapsuleSha256':authority.held['heldCalibrationCapsuleSha256'],'publicationAuthority':False}
    def verify_hot(self,predecessor_rows,deadline):
        current=self.reopen(deadline);authority=self.hot.module('disk_custody').reopen_authority(self.hot_launch['planSha256'],self.hot.inventory_sha256)
        measured=self.hot.module('hot_suffix').verify_pair(self.q['blocks'],self.q['tip'],self.preparation['replay']['resultSha256'],predecessor_rows,authority=authority)
        need(measured['evidenceSha256']==current['hotReceiptSha256'] and self.guard() is True,'Current physical hot scope changed')
        return {**measured,'measuredWhileHeld':True,'publicationAuthority':False}
