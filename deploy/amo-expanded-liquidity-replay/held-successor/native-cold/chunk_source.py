"""Actual corrected native wires for a separate prehold chunk census.

This source never opens the disposable writer peer or creates a physical receipt.
The caller owns its source-bound native unit, deadline and counter-only census.
Every yielded corrected wire is verified alongside the actual original wire by
exact existing read-only SQL, and every row is from one authenticated private-v2
preparation. A callback cannot choose arbitrary SQL, heights or source rows.
"""
import hashlib,time
from pathlib import Path
import disk_source,disk_source_peer as peer,current_source_wire as wal_suffix_wire
from candidate_profile import SOURCE,PROVIDER_ENTRY,PROVIDER_BINDING,PROVIDER_BINDING_SHA256,REPLAY_ENTRY,LAST
from original_canonical import chain_guard,native_rpc,native_snapshot,identity_ok,file_pin,NODE,NODE_PIN
from disk_split import canonical,digest
from disk_plan import need,pin
ANCHOR=977229
MAX_NATIVE=137438953472
FORMAT='work-amo-private-native-preparation-v2'

class PreparedChunkSource:
    def __init__(self,replay,deadline,guard):
        need(type(replay) is dict and set(replay)=={'invocationId','planSha256','resultSha256','qualificationSha256'} and
             type(replay['invocationId']) is str and len(replay['invocationId'])==32 and all(c in '0123456789abcdef' for c in replay['invocationId']) and
             all(pin(v) for k,v in replay.items() if k!='invocationId') and callable(guard) and guard() is True and
             0<deadline-time.monotonic()<=6*3600,'Exact bounded current preparation census owner required')
        self.replay,self.deadline,self.guard=replay.copy(),deadline,guard
        self.prefix=self.provider('prefix')
        p=self.prefix;r=p['result']
        need(p['format']=='pow-amo-current-native-preparation-prefix-v1' and p['nativePreparationFormat']==FORMAT and
             p['qualified'] is False and p['calibrationOnly'] is True and p['publicationAuthority'] is False and p['sourceBinding']==SOURCE and
             identity_ok(p['databaseIdentity']) and p['resultSha256']==replay['resultSha256'] and
             digest(canonical(r))==replay['resultSha256'] and r['sourceBinding']==SOURCE and r['tip']==p['selected'] and
             r['qualified'] is False and r['calibrationOnly'] is True and r['publicationAuthority'] is False and
             all(r[k]==replay[k] for k in ('invocationId','planSha256','qualificationSha256')) and
             type(p['frames']) is int and p['frames']==p['selected']['height']-ANCHOR==len(p['rowSha256']) and
             0<p['frames']<=LAST-ANCHOR and all(pin(v) for v in p['rowSha256']),
             'Census must use the exact genuine private-v2 preparation and source')
        self.selected=p['selected'];self.database_identity=p['databaseIdentity'];self.previous=None
        self.rows={};self.used=False;self._current_wire=None;self._chunks_observed=False;self.canonical()
        self.opening_generation=self.verify_generation()
    def check(self):
        need(time.monotonic()<self.deadline and self.guard() is True,'Actual chunk census owner or complete deadline withdrew')
        return True
    def provider(self,action,before=None,end=None):
        self.check();need(action in ('prefix','slice','generation','source'),'Census readback outside fixed provider catalog')
        script,binding=Path(PROVIDER_ENTRY),Path(PROVIDER_BINDING)
        disk_source.stage_dirs(script.parent);disk_source.secure_dirs(binding.parent)
        file_pin(NODE,NODE_PIN,256*1024**2);file_pin(script,REPLAY_ENTRY,256*1024)
        st=script.lstat();need(st.st_uid==0 and st.st_nlink==1 and not st.st_mode&0o022 and
             digest(disk_source.protected(binding,65536))==PROVIDER_BINDING_SHA256,'Census actual committed provider changed')
        argv=[str(NODE),str(script),action,str(binding),PROVIDER_BINDING_SHA256]
        if action!='source':argv.extend(self.replay[k] for k in ('invocationId','planSha256','resultSha256'))
        if action=='slice':
            need(type(before) is type(end) is int and ANCHOR<=before<end<=self.selected['height'] and end-before<=16,'Unbounded census slice')
            argv.extend([str(before),str(end)])
        value=disk_source.read_command(argv,min(self.deadline,time.monotonic()+840))
        need(len(canonical(value))<=(16*1024**2 if action=='slice' else 256*1024),'Census provider output exceeds finite bound')
        self.check();return value
    def canonical(self):
        self.check()
        need(self.provider('source')=={'format':'pow-amo-current-source-readback-v1','sourceBinding':SOURCE,'publicationAuthority':False},
             'Census reviewed committed source changed')
        end=min(self.deadline,time.monotonic()+840)
        self.previous=chain_guard(self.selected,self.database_identity,lambda t:native_snapshot(end,t),lambda *a:native_rpc(end,*a),self.previous)
        self.check();return True
    def verify_generation(self,previous=None):
        value=self.provider('generation')
        need(type(value) is dict and set(value)=={'format','sourceBinding','selected','replay','physicalGenerationSha256','hotReadWork',
             'observedIndex','observedCore','generationVerified','publicationAuthority'} and
             value['format']=='pow-amo-current-native-generation-readback-v1' and value['sourceBinding']==SOURCE and
             value['selected']==self.selected and value['replay']==self.replay and pin(value['physicalGenerationSha256']) and
             value['generationVerified'] is True and value['publicationAuthority'] is False and
             type(value['hotReadWork']) is dict and set(value['hotReadWork'])=={'frames','nativeBytes'} and
             value['hotReadWork']['frames']==128 and type(value['hotReadWork']['nativeBytes']) is int and
             0<value['hotReadWork']['nativeBytes']<=128*128*1024**2,
             'Fresh actual physical generation and full128-hot readwork required')
        for name in ('observedIndex','observedCore'):
            point=value[name]
            need(type(point) is dict and set(point)=={'height','hash'} and type(point['height']) is int and
                 self.selected['height']<=point['height']<=LAST and pin(point['hash']),
                 'Generation observation is outside actual finite canonical scope')
        need(value['observedIndex']['height']-self.selected['height']<=16 and value['observedCore']['height']>=value['observedIndex']['height'],
             'Generation observation exceeds current readiness interval')
        if previous is not None:
            need(value['physicalGenerationSha256']==previous['physicalGenerationSha256'] and
                 all(value[k]['height']>=previous[k]['height'] and
                     (value[k]['height']!=previous[k]['height'] or value[k]['hash']==previous[k]['hash'])
                     for k in ('observedIndex','observedCore')),
                 'Actual physical generation or canonical observation changed during corrected-wire census')
        return value
    def open_source(self):
        self.canonical();return peer._Peer(self.rows,self.database_identity,min(self.deadline,time.monotonic()+840))
    def verify_derived_chunks(self,chunks):
        self.check();wire=self._current_wire
        need(wire is not None and not self._chunks_observed and type(chunks) is list and 0<len(chunks)<=2048,
             'Chunk observation must belong to the current actual corrected-wire callback')
        expected=[[hashlib.sha256(wire[i:i+65536]).hexdigest(),min(65536,len(wire)-i)] for i in range(0,len(wire),65536)]
        need(chunks==expected,'Caller chunk list differs from complete authenticated corrected wire')
        self._chunks_observed=True;return True
    def consume(self,consumer):
        need(callable(consumer) and not self.used,'Census may consume actual corrected wires only once');self.used=True
        frames=old_bytes=new_bytes=0;previous_hash=None
        for before in range(ANCHOR,self.selected['height'],16):
            end=min(before+16,self.selected['height']);view=self.provider('slice',before,end)
            need(view['format']=='pow-amo-current-native-replay-slice-v1' and view['nativePreparationFormat']==FORMAT and
                 view['qualified'] is False and view['calibrationOnly'] is True and view['publicationAuthority'] is False and
                 view['sourceBinding']==SOURCE and view['databaseIdentity']==self.database_identity and view['completedTip']==self.selected and
                 view['before']['height']==before and view['tip']['height']==end and view['replaySha256']==self.replay['resultSha256'] and
                 view['qualificationSha256']==self.replay['qualificationSha256'] and view['replayTerminal']==self.prefix['replayTerminal'] and
                 type(view['blocks']) is list and len(view['blocks'])==end-before,'Actual census slice identity changed')
            need(previous_hash is None or view['before']['hash']==previous_hash,'Census slices are not disjoint contiguous ancestry')
            self.rows={r['height']:r for r in view['blocks']}
            for i,row in enumerate(view['blocks'],before+1):
                need(row['height']==i and digest(canonical(row))==self.prefix['rowSha256'][i-ANCHOR-1] and
                     row['previousBlockHash']==(previous_hash or view['before']['hash']),'Census row differs from authenticated private-v2 preparation')
                self.canonical()
                old,new=wal_suffix_wire.read_wires(row,open_source=self.open_source,database_identity=self.database_identity,
                    guard=self.check,deadline=min(self.deadline,time.monotonic()+840))
                old_bytes+=len(old);new_bytes+=len(new);del old
                need(old_bytes<MAX_NATIVE and new_bytes<=MAX_NATIVE,'Complete native census readwork exceeds finite policy')
                self.canonical();self._current_wire=new;self._chunks_observed=False
                try:consumer(row,new)
                finally:self._current_wire=None
                del new
                self.check();frames+=1;previous_hash=row['hash']
        need(frames==self.prefix['frames'] and previous_hash==self.selected['hash'] and self.provider('prefix')==self.prefix,
             'Complete original preparation or census endpoint changed')
        self.canonical();closing_generation=self.verify_generation(self.opening_generation);self.rows={}
        return {'format':'pow-amo-corrected-native-chunk-source-readwork-v1','nativePreparationFormat':FORMAT,
                'sourceBinding':SOURCE,'replay':self.replay,'selected':self.selected,'frames':frames,
                'oldNativeBytes':old_bytes,'newNativeBytes':new_bytes,'openingGeneration':self.opening_generation,
                'closingGeneration':closing_generation,'generationHotFrames':256,
                'generationHotNativeBytes':self.opening_generation['hotReadWork']['nativeBytes']+closing_generation['hotReadWork']['nativeBytes'],
                'publicationAuthority':False}


class PreparedChunkContinuationSource(PreparedChunkSource):
    """A distinct source for one authenticated 1..16-frame private continuation.

    Previous chunks are reaffirmed by metadata only; only the newly prepared
    suffix is extracted. The returned counters never claim a second full pass.
    """
    def __init__(self,replay,previous_replay,before,deadline,guard):
        need(type(previous_replay) is dict and set(previous_replay)=={'invocationId','planSha256','resultSha256','qualificationSha256'} and
             type(previous_replay['invocationId']) is str and len(previous_replay['invocationId'])==32 and
             all(c in '0123456789abcdef' for c in previous_replay['invocationId']) and
             all(pin(v) for k,v in previous_replay.items() if k!='invocationId') and
             type(before) is dict and set(before)=={'height','hash'} and type(before['height']) is int and
             ANCHOR<before['height']<LAST and pin(before['hash']) and type(replay) is dict and
             replay.get('invocationId')!=previous_replay['invocationId'],'Distinct exact completed continuation origin required')
        self.previous_replay,self.before=previous_replay.copy(),before.copy()
        super().__init__(replay,deadline,guard)
        self.previous_prefix=self.previous_readback();self.validate_previous()
    def previous_readback(self):
        # The original fixed provider authenticates the previous completed plan,
        # source, protected preparation and app/PID1 terminal independently.
        view=PreparedChunkSource.__new__(PreparedChunkSource)
        view.replay=self.previous_replay;view.deadline=self.deadline;view.guard=self.guard
        return PreparedChunkSource.provider(view,'prefix')
    def validate_previous(self):
        self.check();p=self.previous_prefix;r=p['result'];ref=self.previous_replay;origin=self.prefix.get('prefix')
        need(p['format']=='pow-amo-current-native-preparation-prefix-v1' and p['nativePreparationFormat']==FORMAT and
             p['qualified'] is False and p['calibrationOnly'] is True and p['publicationAuthority'] is False and
             p['sourceBinding']==SOURCE and p['databaseIdentity']==self.database_identity and p['selected']==self.before and
             p['resultSha256']==ref['resultSha256'] and digest(canonical(r))==ref['resultSha256'] and
             r['sourceBinding']==SOURCE and r['tip']==self.before and r['qualified'] is False and r['calibrationOnly'] is True and
             r['publicationAuthority'] is False and all(r[k]==ref[k] for k in ('invocationId','planSha256','qualificationSha256')) and
             type(p['frames']) is int and p['frames']==self.before['height']-ANCHOR==len(p['rowSha256']) and
             all(pin(v) for v in p['rowSha256']) and 1<=self.selected['height']-self.before['height']<=16 and
             self.prefix['rowSha256'][:p['frames']]==p['rowSha256'] and
             type(origin) is dict and set(origin)=={'kind','tip','preparationSha256','resultSha256','counters'} and
             origin['kind']=='private-native-generation' and origin['tip']==self.before and
             origin['preparationSha256']==ref['qualificationSha256'] and origin['resultSha256']==ref['resultSha256'] and
             type(origin['counters']) is list and len(origin['counters'])==4 and origin['counters'][0]==p['frames'] and
             all(type(v) is int and v>=0 for v in origin['counters']),
             'Continuation is not the exact authenticated prior preparation prefix')
    def verify_completed_row(self,row,index):
        self.check()
        need(type(index) is int and 0<=index<self.previous_prefix['frames'] and type(row) is dict and
             row.get('height')==ANCHOR+index+1 and pin(row.get('hash')) and
             row.get('rowSha256')==self.previous_prefix['rowSha256'][index],
             'Completed census row does not belong to the authentic prior preparation')
        return True
    def consume(self,consumer):
        need(callable(consumer) and not self.used,'Census may consume actual corrected wires only once');self.used=True
        frames=old_bytes=new_bytes=0;previous_hash=self.before['hash']
        for before in range(self.before['height'],self.selected['height'],16):
            end=min(before+16,self.selected['height']);view=self.provider('slice',before,end)
            need(view['format']=='pow-amo-current-native-replay-slice-v1' and view['nativePreparationFormat']==FORMAT and
                 view['qualified'] is False and view['calibrationOnly'] is True and view['publicationAuthority'] is False and
                 view['sourceBinding']==SOURCE and view['databaseIdentity']==self.database_identity and view['completedTip']==self.selected and
                 view['before']['height']==before and view['tip']['height']==end and view['replaySha256']==self.replay['resultSha256'] and
                 view['qualificationSha256']==self.replay['qualificationSha256'] and view['replayTerminal']==self.prefix['replayTerminal'] and
                 type(view['blocks']) is list and len(view['blocks'])==end-before,'Actual census slice identity changed')
            need(previous_hash is None or view['before']['hash']==previous_hash,'Census slices are not disjoint contiguous ancestry')
            self.rows={r['height']:r for r in view['blocks']}
            for i,row in enumerate(view['blocks'],before+1):
                need(row['height']==i and digest(canonical(row))==self.prefix['rowSha256'][i-ANCHOR-1] and
                     row['previousBlockHash']==(previous_hash or view['before']['hash']),'Census row differs from authenticated private-v2 preparation')
                self.canonical()
                old,new=wal_suffix_wire.read_wires(row,open_source=self.open_source,database_identity=self.database_identity,
                    guard=self.check,deadline=min(self.deadline,time.monotonic()+840))
                old_bytes+=len(old);new_bytes+=len(new);del old
                need(old_bytes<MAX_NATIVE and new_bytes<=MAX_NATIVE,'Complete native census readwork exceeds finite policy')
                self.canonical();self._current_wire=new;self._chunks_observed=False
                try:consumer(row,new)
                finally:self._current_wire=None
                del new
                self.check();frames+=1;previous_hash=row['hash']
        need(frames==self.selected['height']-self.before['height'] and previous_hash==self.selected['hash'] and self.provider('prefix')==self.prefix and self.previous_readback()==self.previous_prefix,
             'Complete original preparation or census endpoint changed')
        self.canonical();closing_generation=self.verify_generation(self.opening_generation);self.rows={}
        return {'format':'pow-amo-corrected-native-chunk-source-readwork-v2','nativePreparationFormat':FORMAT,
                'sourceBinding':SOURCE,'replay':self.replay,'previousReplay':self.previous_replay,'before':self.before,
                'selected':self.selected,'suffixFrames':frames,'fullFrames':self.prefix['frames'],
                'oldNativeBytes':old_bytes,'newNativeBytes':new_bytes,'openingGeneration':self.opening_generation,
                'closingGeneration':closing_generation,'generationHotFrames':256,
                'generationHotNativeBytes':self.opening_generation['hotReadWork']['nativeBytes']+closing_generation['hotReadWork']['nativeBytes'],
                'publicationAuthority':False}
