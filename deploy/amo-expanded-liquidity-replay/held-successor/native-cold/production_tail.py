"""Actual same-pass production cold tail spools; no stage seal or writer authority."""
import gzip,hashlib,json,os,re,stat,time,zlib
from pathlib import Path
import production_context as context,production_custody as custody,chunk_observer
import tail_codec as codec
import disk_source
from tail_files import need_dir,save,spool_stat,protected,fsync_dir
from candidate_profile import SOURCE,N,RELEASE,PRODUCTION_PREPARED_ROOT,PRODUCTION_PRIVATE_INVOCATION
need=codec.need;sha=codec.sha;canonical=codec.canonical
# The authenticated tail codec caps all distinct payload heights at LAST.
MAX_FRAMES=2048

def paths(plan,key):
    folder=Path(N)/('production-owner-'+plan['held']['supervisorInvocationId']);need_dir(folder)
    return folder/('production-cold-tail-'+key+'.json'),folder/('production-cold-tail-'+key+'.rows.json.gz')
def segment(row,qsha):
    index=row['height']-977230;offset=(index//16)*16 if index<736 else 736 if index<742 else 742+((index-742)//16)*16
    return 'detached-spool-release-'+qsha[:12]+'-segment-'+str(offset).zfill(3)+'-'+RELEASE[13:21]
def allocation():
    total=count=0;root=need_dir(PRODUCTION_PREPARED_ROOT)
    for current,dirs,files in os.walk(root,followlinks=False):
        p=need_dir(current);total+=p.lstat().st_blocks*512
        need(len(dirs)<=MAX_FRAMES and (p==root or not dirs),'Prepared segment count or nesting exceeds policy')
        need(total<=48*1024**3,'Actual prepared tree exceeds complete physical policy')
        for name in dirs:need_dir(p/name)
        for name in files:
            total+=spool_stat(p/name)['allocatedBytes'];count+=1
            need(count<=6*MAX_FRAMES+10 and total<=48*1024**3,'Actual prepared tree exceeds complete physical policy')
    return total

def write_frame(row,wire,qualification_sha,guard):
    need(guard() is True,'Production tail owner withdrew');packed=gzip.compress(wire,compresslevel=3,mtime=0)
    root=need_dir(PRODUCTION_PREPARED_ROOT);directory=root/segment(row,qualification_sha)
    if not directory.exists():directory.mkdir(mode=0o700);fsync_dir(root)
    need_dir(directory);v=os.statvfs(directory)
    need(v.f_bavail*v.f_frsize>=len(packed)+(v.f_blocks*v.f_frsize+9)//10+25*1024**3 and v.f_favail>=16384,
         'Actual production tail data/inode reserve exhausted')
    need(allocation()+len(packed)+1024*1024<=48*1024**3,'New held tail would exceed actual48GiB prepared stage')
    path=directory/(str(row['height'])+'-'+row['hash']+'.jsonb.gz');save(path,packed)
    record={'file':path.name,'segment':directory.name,'sha256':sha(packed),**spool_stat(path)}
    need(record['bytes']==len(packed) and guard() is True,'Persisted actual corrected wire differs');allocation();return record

def origin_matches(value,report,plan,doc):
    """Compare an official complete-chain readback; neither input grants authority."""
    fields={'format','sourceBinding','preparedRoot','seedReplayInvocationId','census','replay','coldLineage','before','owner','held','tip','terminalEvidenceSha256','publicationAuthority'}
    need(type(value) is dict and set(value)==fields and value['format']=='pow-amo-prepared-census-selection-v1' and
         value['publicationAuthority'] is False and value['sourceBinding']==SOURCE and value['preparedRoot']==PRODUCTION_PREPARED_ROOT and
         value['seedReplayInvocationId']==PRODUCTION_PRIVATE_INVOCATION and value['replay']==plan['replay'] and
         value['coldLineage']==plan['coldLineage'] and value['before']==plan['before'] and value['tip']==plan['tip'] and
         value['owner']==doc['owner'] and value['held']==plan['held'] and
         doc['preparation']['replay']==plan['replay'] and doc['preparation']['coldLineage']==plan['coldLineage'],
         'Actual held census descriptor changed source, seed, current preparation or owner')
    c=value['census']
    need(type(c) is dict and set(c)=={'runtimeSha256','invocationId','planSha256','resultSha256'} and
         all(type(v) is str and re.fullmatch('[a-f0-9]{'+('32' if k=='invocationId' else '64')+'}',v) and int(v,16)>0 for k,v in c.items()) and
         c['runtimeSha256']==doc['preparation']['sourceInventories'].get('census') and
         doc['preparation']['sourceInventories'].get('cold')==plan['launcherSha256'], 'Actual issued census and cold inventory differ')
    if report is None:return c
    need(type(report) is dict and set(report)=={'format','header','terminal','resultSha256','seedReplayInvocationId','frames','wholePreparedTreeVerified','publicationAuthority'} and
         report['format']=='pow-amo-completed-chunk-census-readback-v1' and report['publicationAuthority'] is False and
         report['wholePreparedTreeVerified'] is False and report['resultSha256']==c['resultSha256'] and
         report['seedReplayInvocationId']==PRODUCTION_PRIVATE_INVOCATION and
         sha(canonical(report['terminal']))==value['terminalEvidenceSha256'], 'Official census origin or completed terminal differs')
    h=report['header'];need(h['sourceBinding']==SOURCE and h['preparedRoot']==PRODUCTION_PREPARED_ROOT and
         h['replay']==plan['replay'] and h['selected']==plan['before'] and h['publicationAuthority'] is False and
         report['frames']==h['frames']==plan['before']['height']-977229, 'Official current census is not this exact private prefix')
    return c

def verify_origin(plan,key,guard,deadline):
    need(guard() is True and time.monotonic()<deadline,'Current owner withdrew before census origin inspection')
    _,capsule_sha,doc=context.capsule(plan,key)
    pin=doc['preparation']['sourceInventories'].get('census-selection')
    need(type(pin) is str and re.fullmatch('[a-f0-9]{64}',pin),'Issued capsule lacks actual census descriptor pin')
    path=paths(plan,key)[0].parent/'production-prepared-census.json'
    raw=protected(path,pin,65536);value=json.loads(raw);need(raw==canonical(value),'Noncanonical held census descriptor')
    c=origin_matches(value,None,plan,doc);root=Path(N)/'private-current-chunk-census-v1'
    inventory=protected(root/'RUNTIME.sha256',c['runtimeSha256'],65536);members={}
    for line in inventory.decode('ascii').splitlines():
        need(re.fullmatch(r'[a-f0-9]{64}  [a-zA-Z0-9_.-]+\.py',line) is not None,'Invalid exact census source inventory')
        digest,name=line.split('  ');need(name not in members and len(members)<128,'Repeated or excessive census source inventory');members[name]=digest
    need(inventory==''.join(v+'  '+k+'\n' for k,v in sorted(members.items())).encode() and 'chunk_entry.py' in members,'Noncanonical census executable inventory')
    entry=root/'chunk_entry.py';protected(entry,members['chunk_entry.py'],2*1024**2)
    report=disk_source.read_command(['/usr/bin/python3','-I','-B',str(entry),'inspect-proof',c['runtimeSha256'],c['invocationId'],c['planSha256'],c['resultSha256']],min(deadline,time.monotonic()+840))
    need(len(canonical(report))<=2*1024**2,'Census origin readback exceeds finite header envelope');origin_matches(value,report,plan,doc)
    need(protected(path,pin,65536)==raw and protected(root/'RUNTIME.sha256',c['runtimeSha256'],65536)==inventory and
         context.capsule(plan,key)[1:]==(capsule_sha,doc) and guard() is True and time.monotonic()<deadline,
         'Held census origin changed across independent inspection')
    return pin

class Tail:
    def __init__(self,source):
        self.source=source;self.plan=source.plan;self.key=sha(custody.encode(self.plan));self.rows=[];self.closed=False
        need(1<=self.plan['tip']['height']-self.plan['before']['height']<=16,'Actual retained tail exceeds finite continuation')
        self.origin_sha=verify_origin(self.plan,self.key,source.guard,source.deadline)
        paths(self.plan,self.key);need_dir(PRODUCTION_PREPARED_ROOT)
        self.observer=chunk_observer.Observer(source,source.deadline,source.guard)
    def consume(self,row,wire):
        s=self.source;p=self.plan
        need(not self.closed and s.check() is True and row['height']==p['before']['height']+len(self.rows)+1 and
             row==s.prepared['blocks'][len(self.rows)] and type(wire) is bytes and wire[:1]==b'\x01' and
             len(wire)==row['newNativeBytes']<=128*1024**2 and sha(wire)==row['newNativeSha256'],
             'Tail must retain exactly the existing actual verified wire once')
        chunks=[[sha(wire[i:i+65536]),min(65536,len(wire)-i)] for i in range(0,len(wire),65536)]
        versions=self.observer.observe(chunks);spool=write_frame(row,wire,p['held']['qualificationSha256'],s.guard)
        value=codec.validate_row({'height':row['height'],'hash':row['hash'],'rowSha256':sha(canonical(row)),
             'oldNativeSha256':row['oldNativeSha256'],'newNativeSha256':row['newNativeSha256'],'newNativeBytes':len(wire),
             'packedPreviewBytes':spool['bytes'],'chunks':chunks,'existingVersions':versions,'spool':spool})
        self.rows.append(value);need(len(self.rows)<=16,'Production tail exceeds short catchup interval')
    def finish(self):
        need(not self.closed and len(self.rows)==self.plan['tip']['height']-self.plan['before']['height'] and self.source.check() is True,
             'Actual retained production tail is incomplete')
        need(verify_origin(self.plan,self.key,self.source.guard,self.source.deadline)==self.origin_sha,'Tail census origin changed while measuring')
        catalog=self.observer.finish();self.closed=True;p=self.plan;head,piece=paths(p,self.key)
        raw=canonical(self.rows);packed=gzip.compress(raw,compresslevel=6,mtime=0)
        need(len(raw)<=16*1024**2 and len(packed)<=16*1024**2,'Tail row proof exceeds finite envelope');save(piece,packed)
        _,cap_sha,_=context.capsule(p,self.key)
        value={'format':'pow-amo-production-tail-census-v1','sourceBinding':SOURCE,'preparedRoot':PRODUCTION_PREPARED_ROOT,
             'before':p['before'],'tip':p['tip'],'qualificationSha256':p['held']['qualificationSha256'],
             'holdSha256':p['held']['holdSha256'],'ownerAuthoritySha256':p['held']['authorizationSha256'],
             'capsuleSha256':cap_sha,'planSha256':self.key,'rowsSha256':sha(b''.join(canonical(r) for r in self.rows)),
             'chunkCatalog':catalog,'frames':len(self.rows),'piece':{'path':str(piece),'sha256':sha(packed),'encodedBytes':len(packed),'decodedBytes':len(raw)},
             'existingChunkVerificationBytes':self.observer.existingChunkVerificationBytes,
             'payloadNamespaceSha256':p['held']['qualificationSha256'],'publicationAuthority':False}
        encoded=canonical(value);need(len(encoded)<=65536,'Tail header exceeds bounded descriptor');save(head,encoded)
        self.source.check();return sha(encoded)
    def close(self):self.observer.close()

def read(plan,key,header_sha,measurement,guard,deadline):
    need(guard() is True and time.monotonic()<deadline and measurement['measuredWhileHeld'] is True and
         measurement['publicationAuthority'] is False and measurement['tailCensusSha256']==header_sha,
         'Actual completed production physical receipt must bind tail census')
    verify_origin(plan,key,guard,deadline)
    header,piece=paths(plan,key);h=json.loads(protected(header,header_sha,65536));need(canonical(h)==protected(header,header_sha,65536),'Tail header differs')
    _,cap_sha,_=context.capsule(plan,key)
    exact={'format':'pow-amo-production-tail-census-v1','sourceBinding':SOURCE,'preparedRoot':PRODUCTION_PREPARED_ROOT,
           'before':plan['before'],'tip':plan['tip'],'qualificationSha256':plan['held']['qualificationSha256'],
           'holdSha256':plan['held']['holdSha256'],'ownerAuthoritySha256':plan['held']['authorizationSha256'],
           'capsuleSha256':cap_sha,'planSha256':key,'payloadNamespaceSha256':plan['held']['qualificationSha256'],'publicationAuthority':False}
    need(all(h.get(k)==v for k,v in exact.items()) and h['piece']['path']==str(piece) and
         h['frames']==plan['tip']['height']-plan['before']['height'] and 1<=h['frames']<=16 and
         0<h['piece']['encodedBytes']<=16*1024**2 and 0<h['piece']['decodedBytes']<=16*1024**2,'Completed tail descriptor scope differs')
    packed=protected(piece,h['piece']['sha256'],16*1024**2);d=zlib.decompressobj(16+zlib.MAX_WBITS)
    raw=d.decompress(packed,16*1024**2+1)
    need(d.eof and not d.unused_data and not d.unconsumed_tail and len(packed)==h['piece']['encodedBytes'] and len(raw)==h['piece']['decodedBytes'],
         'Tail row proof gzip is incomplete or exceeds bound')
    rows=json.loads(raw);need(type(rows) is list and len(rows)==h['frames'] and raw==canonical(rows) and
         sha(b''.join(canonical(r) for r in rows))==h['rowsSha256'],'Completed actual tail row digest differs')
    for i,row in enumerate(rows):
        codec.validate_row(row);spool=row['spool']
        need(row['height']==plan['before']['height']+i+1 and spool['segment']==segment(row,plan['held']['qualificationSha256']) and
             all(spool[k]==v for k,v in spool_stat(Path(PRODUCTION_PREPARED_ROOT)/spool['segment']/spool['file']).items()),
             'Actual retained tail file identity changed')
    need(rows[-1]['hash']==plan['tip']['hash'] and guard() is True and time.monotonic()<deadline,'Production tail endpoint or owner changed')
    return {**h,'completed':True,'measuredWhileHeld':True,'terminalEvidenceSha256':measurement['evidenceSha256']},rows
