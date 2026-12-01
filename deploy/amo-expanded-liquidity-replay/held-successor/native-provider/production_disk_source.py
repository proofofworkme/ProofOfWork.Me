"""Real current production hot source, separate from private and rollback profiles."""
import time
import disk_source as base
from production_source import read,scope_from_guard,same_qualification
from production_cold_client import read_selection

class ProductionSource:
    def __init__(self,plan,deadline,guard):
        base.disk_plan.validate(plan,plan['launcherSha256']);self.plan,self.deadline,self.guard=plan,deadline,guard
        self.scope=scope_from_guard(guard)
        base.need(plan['tip']==self.scope['tip'] and all(plan['held'][k]==self.scope[k] for k in plan['held']) and
             guard.document['preparation']['replay']==plan['replay'] and guard.document['preparation']['coldLineage']==plan['coldLineage'],
             'Production comparator plan differs from actual attached owner')
        self.selected=dict(plan['tip']);self.actual=read(self.scope,guard=guard,deadline=deadline)
        self.cold=read_selection(plan,self.scope,guard,deadline);q=self.actual
        self.origin=base.provider('full',plan,deadline);p=self.origin['preparation'];r=self.origin['result']
        base.need(self.origin['format']=='pow-amo-current-native-replay-full-v1' and self.origin['publicationAuthority'] is False and
             self.origin['resultSha256']==plan['replay']['resultSha256'] and p['format']=='work-amo-private-native-preparation-v2' and
             p['qualified'] is False and p['publicationAuthority'] is False and p['calibrationOnly'] is True and
             p['sourceBinding']==q['sourceBinding']==base.BINDING['sourceBinding'] and
             all(r[k]==plan['replay'][k] for k in ('invocationId','planSha256','qualificationSha256')) and
             0<=q['tip']['height']-p['selected']['height']<=16 and len(p['nativeRows'])<=len(q['blocks']) and
             all(row==q['blocks'][i] for i,row in enumerate(p['nativeRows'])),
             'Production qualifier no longer agrees with genuine independently prepared prefix')
        base.need(self.cold['format']=='pow-amo-current-production-cold-selection-v1' and self.cold['tip']==q['tip'] and
             self.cold['sourceBinding']==q['sourceBinding'] and self.cold['qualificationSha256']==self.scope['qualificationSha256'] and
             self.cold['qualifierInvocationId']==self.scope['qualifierInvocationId'] and self.cold['replay']==plan['replay'] and
             self.cold['coldLineage']==plan['coldLineage'] and self.cold['physicalEvidenceVerified'] is True and
             self.cold['publicationAuthority'] is False,'Actual completed production cold lineage differs')
        self.database_identity=q['databaseIdentity'];base.need(base.identity_ok(self.database_identity),'Production source database differs')
        self.rows={row['height']:row for row in q['blocks']};slots=base.hot_suffix.slot_inputs(q['blocks'],q['tip'])
        self.prepared={'format':q['format'],'qualified':True,'publicationAuthority':False,'sourceBinding':q['sourceBinding'],
             'sourceManifestSha256':q['sourceBinding']['sourceManifestSha256'],'tip':q['tip'],'blocks':q['blocks'],
             'replaySha256':plan['replay']['resultSha256'],'coldSelectionSha256':plan['coldLineage']['selectionSha256'],
             'slotInputSha256':base.hot_suffix.sha(base.hot_suffix.canon(slots)),'ownerAuthoritySha256':q['ownerAuthoritySha256'],
             **{k:self.scope[k] for k in ('qualificationSha256','qualifierInvocationId','holdSha256','authorizationSha256')}}
        self.previous=None;self.canonical()
    def canonical(self):
        base.need(self.guard() is True,'Actual production owner fence withdrew')
        base.need(base.provider('source',self.plan,self.deadline)=={'format':'pow-amo-current-source-readback-v1',
             'sourceBinding':base.BINDING['sourceBinding'],'publicationAuthority':False},'Production committed source changed')
        end=min(self.deadline,time.monotonic()+840)
        self.previous=base.chain_guard(self.selected,self.database_identity,lambda t:base.native_snapshot(end,t),lambda *a:base.native_rpc(end,*a),self.previous)
        base.need(self.previous[0]==self.selected and self.previous[1]['height']<=base.BINDING['maxClosingHeight'] and self.guard() is True,
             'Actual production held index, Core branch or owner changed');return True
    def open_source(self):
        self.canonical();return base.peer._Peer(self.rows,self.database_identity,min(self.deadline,time.monotonic()+840))
    def finish(self):
        base.need(same_qualification(read(self.scope,guard=self.guard,deadline=self.deadline),self.actual) and
             read_selection(self.plan,self.scope,self.guard,self.deadline)==self.cold and
             base.provider('full',self.plan,self.deadline)==self.origin,'Production source or actual completed cold custody changed')
        return self.canonical()

def prepare_production(plan,deadline,guard):return ProductionSource(plan,deadline,guard)
