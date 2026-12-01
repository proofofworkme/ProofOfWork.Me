"""Actual current replay and cold custody adapter for the private hot comparator."""
import hashlib
import json
import os
from pathlib import Path
import selectors
import signal
import subprocess
import time
import disk_plan
import disk_source_peer as peer
import hot_suffix
import stock
from current_binding import BINDING
from provider_binding import PROVIDER
from original_canonical import chain_guard, native_rpc, native_snapshot, identity_ok, file_pin, NODE, NODE_PIN

MAX = 202 * 1024**2
need = disk_plan.need

def pairs(items):
    out = dict(items)
    need(len(out) == len(items), 'Duplicate current provider field')
    return out

def command(argv, deadline, maximum):
    stop = min(deadline, time.monotonic()+840)
    need(0 < stop-time.monotonic() <= 840 and 0 < maximum <= MAX, 'Current provider read deadline differs')
    with subprocess.Popen(argv, cwd='/', env={'PATH':'/usr/bin:/bin','LC_ALL':'C','TZ':'UTC'}, stdin=subprocess.DEVNULL,
                          stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, close_fds=True, start_new_session=True) as child:
        out = bytearray()
        try:
            with selectors.DefaultSelector() as sel:
                sel.register(child.stdout, selectors.EVENT_READ)
                while True:
                    left = stop-time.monotonic()
                    need(left > 0 and sel.select(left), 'Current provider read timed out')
                    chunk = os.read(child.stdout.fileno(), 65536)
                    if not chunk: break
                    out.extend(chunk)
                    need(len(out) <= maximum, 'Current provider output exceeds bound')
            need(child.wait(timeout=max(.001,stop-time.monotonic())) == 0 and time.monotonic() < stop and
                 out.endswith(b'\n') and out.count(b'\n') == 1, 'Current provider failed or returned ambiguous output')
            return json.loads(out, object_pairs_hook=pairs)
        finally:
            if child.poll() is None:
                os.killpg(child.pid, signal.SIGKILL)
            child.wait()

def pin_file(file, pin, maximum):
    path = Path(file)
    for parent in path.parents:
        st = parent.lstat()
        need(parent.resolve(strict=True)==parent and parent.is_dir() and st.st_uid==0 and not st.st_mode&0o022,
             'Current source ancestor custody changed')
    need(path.lstat().st_uid==0 and path.lstat().st_nlink==1, 'Current source owner or hardlink differs')
    file_pin(path, pin, maximum)

def provider(action, plan, deadline):
    pin_file(NODE, NODE_PIN, 256*1024**2)
    pin_file(PROVIDER['entry'], PROVIDER['entrySha256'], 256*1024)
    pin_file(PROVIDER['bindingPath'], PROVIDER['bindingSha256'], 65536)
    args = [str(NODE), PROVIDER['entry'], action, PROVIDER['bindingPath'], PROVIDER['bindingSha256']]
    if action != 'source':
        r = plan['replay']
        args += [r['invocationId'], r['planSha256'], r['resultSha256']]
    return command(args, deadline, MAX if action=='full' else 65536)

def cold_selection(plan, deadline):
    pin_file(PROVIDER['coldEntry'], PROVIDER['coldEntrySha256'], 256*1024)
    cold = plan['coldLineage']
    result = command(['/usr/bin/python3','-I','-B',PROVIDER['coldEntry'],'selection',PROVIDER['coldInventorySha256'],
                      cold['requestSha256'],cold['selectionSha256']],deadline,2*1024**2)
    need(type(result) is dict and set(result)=={'format','sourceBinding','tip','replay','requestSha256','selectionSha256','segments',
             'historicalPrefix','physicalEvidenceVerified','publicationAuthority'} and
         result['format']=='pow-amo-current-cold-selection-v1' and result['sourceBinding']==BINDING['sourceBinding'] and
         result['tip']==plan['tip'] and result['replay']==plan['replay'] and result['requestSha256']==cold['requestSha256'] and
         result['selectionSha256']==cold['selectionSha256'] and result['physicalEvidenceVerified'] is True and
         result['publicationAuthority'] is False and type(result['segments']) is list and result['segments'],
         'Independent complete cold physical lineage differs')
    return result

def full(plan, deadline):
    disk_plan.validate(plan,plan['launcherSha256'])
    need(PROVIDER['sourceBinding']==BINDING['sourceBinding'] and PROVIDER['releaseId']==BINDING['releaseId'] and
         PROVIDER['bootId']==BINDING['bootId'], 'Current source adapter belongs to another candidate')
    out = provider('full',plan,deadline)
    need(type(out) is dict and set(out)=={'format','preparation','result','resultSha256','replayTerminal','publicationAuthority'} and
         out['format']=='pow-amo-current-native-replay-full-v1' and out['resultSha256']==plan['replay']['resultSha256'] and
         out['publicationAuthority'] is False, 'Current full native replay readback differs')
    q, result, terminal = out['preparation'], out['result'], out['replayTerminal']
    need(q['qualified'] is False and q['format']=='work-amo-private-native-preparation-v2' and q['publicationAuthority'] is False and q['calibrationOnly'] is True and 'blocks' not in q and 'tip' not in q and
         q['sourceBinding']==BINDING['sourceBinding'] and q['selected']==plan['tip'] and
         result['format']=='pow-amo-current-native-preparation-result-v1' and result['qualified'] is False and result['calibrationOnly'] is True and result['sourceBinding']==q['sourceBinding'] and result['tip']==q['selected'] and result['databaseIdentity']==q['databaseIdentity'] and
         result['frames']==len(q['nativeRows']) and result['invocationId']==plan['replay']['invocationId'] and
         result['planSha256']==plan['replay']['planSha256'] and result['qualificationSha256']==plan['replay']['qualificationSha256'] and
         result['publicationAuthority'] is False and identity_ok(q['databaseIdentity']), 'Current full receipt/source scope differs')
    need(type(terminal) is dict and set(terminal)=={'bootId','invocationId','firstMonotonicUs','terminalMonotonicUs','applicationSha256','managerSha256'} and
         terminal['bootId']==BINDING['bootId'] and terminal['invocationId']==plan['replay']['invocationId'] and
         type(terminal['firstMonotonicUs']) is type(terminal['terminalMonotonicUs']) is int and
         0<terminal['firstMonotonicUs']<terminal['terminalMonotonicUs'] and
         all(disk_plan.pin(terminal[k]) for k in ('applicationSha256','managerSha256')), 'Current real replay/PID1 terminal differs')
    cold = cold_selection(plan,deadline)
    return out,cold

class Source:
    def __init__(self,plan,deadline):
        self.plan,self.deadline=plan,deadline
        self.selected=dict(plan['tip'])
        self.actual,self.cold=full(plan,deadline)
        q=self.actual['preparation']
        self.database_identity=q['databaseIdentity']
        self.rows={r['height']:r for r in q['nativeRows']}
        slots=hot_suffix.slot_inputs(q['nativeRows'],q['selected'])
        self.prepared={'privateSizingOnly':True,'publicationAuthority':False,'nativePreparationQualified':q['qualified'],'calibrationOnly':True,
                      'nativePreparationFormat':q['format'],'sourceBinding':q['sourceBinding'],
                      'sourceManifestSha256':q['sourceBinding']['sourceManifestSha256'],'tip':q['selected'],'blocks':q['nativeRows'],
                      'qualificationSha256':plan['replay']['qualificationSha256'],'replaySha256':plan['replay']['resultSha256'],
                      'coldSelectionSha256':plan['coldLineage']['selectionSha256'],'slotInputSha256':hot_suffix.sha(hot_suffix.canon(slots))}
        self.previous=None
        self.canonical()
    def canonical(self):
        observed=provider('source',self.plan,self.deadline)
        need(observed=={'format':'pow-amo-current-source-readback-v1','sourceBinding':BINDING['sourceBinding'],'publicationAuthority':False},
             'Current committed source changed during private measurement')
        deadline=min(self.deadline,time.monotonic()+840)
        self.previous=chain_guard(self.selected,self.database_identity,
            lambda t:native_snapshot(deadline,t),lambda *args:native_rpc(deadline,*args),self.previous)
        need(all(p['height']<=BINDING['maxClosingHeight'] for p in self.previous), 'Observed source exceeded finite current policy')
        return True
    def finish(self):
        actual,cold=full(self.plan,self.deadline)
        need(actual==self.actual and cold==self.cold,'Current qualification or independent cold physical lineage changed')
        return self.canonical()
    def open_source(self):
        need(self.previous is not None,'Missing actual Core/index source observation')
        return peer._Peer(self.rows,self.database_identity,min(self.deadline,time.monotonic()+840))

def prepare(plan,deadline):
    return Source(plan,deadline)

def replay_metadata(plan,deadline):
    actual,_=full(plan,deadline)
    return {'sourceManifestSha256':actual['preparation']['sourceBinding']['sourceManifestSha256'],'tip':actual['preparation']['selected'],
            'replaySha256':actual['resultSha256'],'publicationAuthority':False}

class HeldSource:
    """Actual held rollback rows; the private preparation remains a separately typed prefix."""
    def __init__(self,plan,deadline,guard):
        from held_source import read,scope_from_guard
        from held_cold_client import read_selection
        disk_plan.validate(plan,plan['launcherSha256'])
        need(callable(guard) and guard() is True,'Attached held comparator owner required')
        self.plan,self.deadline,self.guard=plan,deadline,guard
        self.scope=scope_from_guard(guard)
        need(plan['tip']==self.scope['tip'] and all(plan['held'][k]==self.scope[k] for k in plan['held']) and
             guard.document['preparation']['replay']==plan['replay'] and
             guard.document['preparation']['coldLineage']==plan['coldLineage'],
             'Held hot source belongs to another qualifier or private preparation')
        self.selected=dict(plan['tip'])
        self.actual=read(self.scope,guard=guard,deadline=deadline)
        self.cold=read_selection(plan,self.scope,guard,deadline)
        q=self.actual
        self.origin=provider('full',plan,deadline)
        p=self.origin['preparation'];r=self.origin['result']
        need(self.origin['format']=='pow-amo-current-native-replay-full-v1' and self.origin['publicationAuthority'] is False and
             self.origin['resultSha256']==plan['replay']['resultSha256'] and p['format']=='work-amo-private-native-preparation-v2' and
             p['qualified'] is False and p['publicationAuthority'] is False and p['calibrationOnly'] is True and
             p['sourceBinding']==q['sourceBinding']==BINDING['sourceBinding'] and
             all(r[k]==plan['replay'][k] for k in ('invocationId','planSha256','qualificationSha256')) and
             0<=q['tip']['height']-p['selected']['height']<=16 and
             len(p['nativeRows'])<=len(q['blocks']) and all(row==q['blocks'][i] for i,row in enumerate(p['nativeRows'])),
             'Fresh held qualification differs from genuine private preparation rows')
        need(self.cold['format']=='pow-amo-current-held-cold-selection-v1' and self.cold['tip']==q['tip'] and
             self.cold['sourceBinding']==q['sourceBinding'] and self.cold['qualificationSha256']==self.scope['qualificationSha256'] and
             self.cold['qualifierInvocationId']==self.scope['qualifierInvocationId'] and self.cold['replay']==plan['replay'] and
             self.cold['coldLineage']==plan['coldLineage'] and self.cold['physicalEvidenceVerified'] is True and
             self.cold['publicationAuthority'] is False,'Actual held cold selection differs')
        self.database_identity=q['databaseIdentity'];need(identity_ok(self.database_identity),'Held source database differs')
        self.rows={row['height']:row for row in q['blocks']}
        slots=hot_suffix.slot_inputs(q['blocks'],q['tip'])
        self.prepared={'format':q['format'],'heldRollbackOnly':True,'qualified':False,'publicationAuthority':False,
            'sourceBinding':q['sourceBinding'],'sourceManifestSha256':q['sourceBinding']['sourceManifestSha256'],
            'tip':q['tip'],'blocks':q['blocks'],'replaySha256':plan['replay']['resultSha256'],
            'coldSelectionSha256':plan['coldLineage']['selectionSha256'],'slotInputSha256':hot_suffix.sha(hot_suffix.canon(slots)),
            **{k:self.scope[k] for k in ('qualificationSha256','qualifierInvocationId','holdSha256','authorizationSha256')}}
        self.previous=None
        self.canonical()
    def canonical(self):
        need(self.guard() is True,'Held source parent fence withdrew')
        source=provider('source',self.plan,self.deadline)
        need(source=={'format':'pow-amo-current-source-readback-v1','sourceBinding':BINDING['sourceBinding'],'publicationAuthority':False},
             'Held current committed source changed')
        deadline=min(self.deadline,time.monotonic()+840)
        self.previous=chain_guard(self.selected,self.database_identity,
            lambda t:native_snapshot(deadline,t),lambda *args:native_rpc(deadline,*args),self.previous)
        need(self.previous[0]==self.selected and self.previous[1]['height']<=BINDING['maxClosingHeight'] and self.guard() is True,
             'Held index moved, Core exceeded finite policy, or original owner withdrew')
        return True
    def open_source(self):
        self.canonical()
        return peer._Peer(self.rows,self.database_identity,min(self.deadline,time.monotonic()+840))
    def finish(self):
        from held_source import read,same_qualification
        from held_cold_client import read_selection
        need(same_qualification(read(self.scope,guard=self.guard,deadline=self.deadline),self.actual) and
             read_selection(self.plan,self.scope,self.guard,self.deadline)==self.cold and
             provider('full',self.plan,self.deadline)==self.origin,'Held qualification, cold custody or original preparation changed')
        return self.canonical()

def prepare_held(plan,deadline,guard):
    return HeldSource(plan,deadline,guard)

def prepare_production(plan,deadline,guard):
    from production_disk_source import ProductionSource
    return ProductionSource(plan,deadline,guard)
