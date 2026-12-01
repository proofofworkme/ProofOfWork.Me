"""Actual same-pass production cold tail spools; no stage seal or writer authority."""
import gzip,hashlib,json,os,stat,time,zlib
from pathlib import Path
import production_context as context,production_custody as custody,chunk_observer
import tail_codec as codec
from tail_files import need_dir,save,spool_stat,protected,fsync_dir
from candidate_profile import SOURCE,N,RELEASE,PRODUCTION_PREPARED_ROOT,PRODUCTION_PRIVATE_INVOCATION
need=codec.need;sha=codec.sha;canonical=codec.canonical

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
        need(len(dirs)<=80,'Prepared segment count exceeds policy')
        for name in dirs:need_dir(p/name)
        for name in files:
            total+=spool_stat(p/name)['allocatedBytes'];count+=1
            need(count<=6*1152+10 and total<=48*1024**3,'Actual prepared tree exceeds complete physical policy')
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

class Tail:
    def __init__(self,source):
        self.source=source;self.plan=source.plan;self.key=sha(custody.encode(self.plan));self.rows=[];self.closed=False
        need(1<=self.plan['tip']['height']-self.plan['before']['height']<=16 and self.plan['replay']['invocationId']==PRODUCTION_PRIVATE_INVOCATION,'Tail prepared root belongs to another original native preparation')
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
