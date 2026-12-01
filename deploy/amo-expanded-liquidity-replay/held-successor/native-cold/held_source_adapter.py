"""Fresh genuine held rollback rows, independently matched to the private prefix."""
import hashlib,time
from pathlib import Path
import disk_custody,disk_plan,disk_source,disk_split,wal_suffix
import held_plan,held_context,held_source,held_wal_suffix
import disk_source_peer as peer
from candidate_profile import SOURCE,PROVIDER_ENTRY,PROVIDER_BINDING,PROVIDER_BINDING_SHA256,REPLAY_ENTRY
from original_canonical import chain_guard,native_rpc,native_snapshot,identity_ok,file_pin,NODE,NODE_PIN
need=held_plan.need

def provider(action,plan,deadline):
    need(action in ('prefix','source'),'Only fixed held prefix/source readback is allowed')
    script,binding=Path(PROVIDER_ENTRY),Path(PROVIDER_BINDING)
    disk_source.stage_dirs(script.parent);disk_source.secure_dirs(binding.parent)
    file_pin(NODE,NODE_PIN,256*1024**2);file_pin(script,REPLAY_ENTRY,256*1024)
    st=script.lstat()
    need(st.st_uid==0 and st.st_nlink==1 and not st.st_mode&0o022 and
         hashlib.sha256(disk_source.protected(binding,65536)).hexdigest()==PROVIDER_BINDING_SHA256,'Held source provider identity changed')
    refs=plan['replay']
    argv=[str(NODE),str(script),action,str(binding),PROVIDER_BINDING_SHA256]
    if action=='prefix':argv.extend([refs['invocationId'],refs['planSha256'],refs['resultSha256']])
    value=disk_source.read_command(argv,min(deadline,time.monotonic()+840))
    need(len(disk_split.canonical(value))<=256*1024,'Held source digest readback exceeds bound')
    return value

def prefix_equal(q,prefix,plan):
    expected={'format','nativePreparationFormat','qualified','calibrationOnly','sourceBinding','databaseIdentity','selected',
              'frames','rowSha256','result','resultSha256','replayTerminal','prefix','publicationAuthority'}
    need(type(prefix) is dict and set(prefix)==expected and prefix['format']=='pow-amo-current-native-preparation-prefix-v1' and
         prefix['nativePreparationFormat']=='work-amo-private-native-preparation-v2' and prefix['qualified'] is False and
         prefix['calibrationOnly'] is True and prefix['publicationAuthority'] is False and prefix['sourceBinding']==q['sourceBinding']==SOURCE and
         prefix['databaseIdentity']==q['databaseIdentity'] and identity_ok(q['databaseIdentity']) and prefix['resultSha256']==plan['replay']['resultSha256'],
         'Held prefix must keep the actual independently typed private preparation')
    result=prefix['result'];refs=plan['replay'];n=prefix['frames']
    need(result['format']=='pow-amo-current-native-preparation-result-v1' and result['qualified'] is False and result['calibrationOnly'] is True and
         result['publicationAuthority'] is False and result['sourceBinding']==SOURCE and result['tip']==prefix['selected'] and
         all(result[k]==refs[k] for k in ('invocationId','planSha256','qualificationSha256')) and
         disk_split.digest(disk_split.canonical(result))==refs['resultSha256'] and
         type(n) is int and n==prefix['selected']['height']-977229==len(prefix['rowSha256']) and
         0<=q['tip']['height']-prefix['selected']['height']<=16 and
         all(held_plan.pin(v) for v in prefix['rowSha256']) and
         [disk_split.digest(disk_split.canonical(q['blocks'][i])) for i in range(n)]==prefix['rowSha256'],
         'Fresh held qualifier differs from the entire authenticated private native prefix')
    need(q['blocks'][n-1]['hash']==prefix['selected']['hash'],'Private prefix closing hash differs')
    return prefix['selected']

def preparation(plan,scope,guard,deadline):
    need(guard() is True and guard.document['preparation']['replay']==plan['replay'] and
         guard.document['preparation']['coldLineage']==plan['coldLineage'],'Held source original preparation differs')
    q=held_source.read(scope,guard=guard,deadline=deadline)
    prefix=provider('prefix',plan,deadline);selected=prefix_equal(q,prefix,plan)
    key=plan['coldLineage']['requestSha256'];p=disk_custody.read_plan(key)
    private=disk_split.completed_selection(p,key,plan['coldLineage']['selectionSha256'],disk_source,disk_custody,wal_suffix,min(deadline,time.monotonic()+840))
    need(private['sourceBinding']==SOURCE and private['tip']==selected and private['replay']==plan['replay'] and
         private['physicalEvidenceVerified'] is True and private['publicationAuthority'] is False and guard() is True,
         'Original independently measured cold prefix differs')
    return q,prefix,private

class Source:
    def __init__(self,plan,deadline,guard):
        held_plan.validate(plan,plan['launcherSha256'])
        self.plan,self.deadline,self.guard=plan,deadline,guard
        self.scope=held_source.scope_from_guard(guard)
        need(plan['tip']==self.scope['tip'] and all(plan['held'][k]==self.scope[k] for k in plan['held']),
             'Cold tail belongs to another actual held qualifier')
        self.actual,self.prefix,self.private=preparation(plan,self.scope,guard,deadline)
        need(plan['before']==self.prefix['selected'],'Cold held tail does not begin exactly after calibrated private prefix')
        rows=self.actual['blocks'][plan['before']['height']-977229:plan['tip']['height']-977229]
        need(len(rows)==plan['tip']['height']-plan['before']['height']<=16,'Cold held rows differ')
        held_wal_suffix.segment_scope(rows,plan['before'],plan['replaySha256'])
        self.prepared={'blocks':rows};self.rows={r['height']:r for r in rows}
        self.database_identity=self.actual['databaseIdentity'];self.previous=None
        self.canonical()
    def canonical(self):
        need(self.guard() is True,'Held cold source owner withdrew')
        need(provider('source',self.plan,self.deadline)=={'format':'pow-amo-current-source-readback-v1','sourceBinding':SOURCE,'publicationAuthority':False},
             'Held cold current committed source changed')
        end=min(self.deadline,time.monotonic()+840)
        self.previous=chain_guard(self.plan['tip'],self.database_identity,lambda t:native_snapshot(end,t),lambda *a:native_rpc(end,*a),self.previous)
        need(self.previous[0]==self.plan['tip'] and self.guard() is True,'Held cold indexed checkpoint changed')
        return True
    def open_source(self):
        self.canonical();return peer._Peer(self.rows,self.database_identity,min(self.deadline,time.monotonic()+840))
    def finish(self):
        need(held_source.same_qualification(held_source.read(self.scope,guard=self.guard,deadline=self.deadline),self.actual) and
             provider('prefix',self.plan,self.deadline)==self.prefix,'Held native qualifier or private prefix changed')
        return self.canonical()
