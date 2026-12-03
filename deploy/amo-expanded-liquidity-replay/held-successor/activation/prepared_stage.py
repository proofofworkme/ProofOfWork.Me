"""Seal actual prepared payload inodes to one fresh production qualification.

The native bundle supplies independently completed prefix/tail readbacks. This
adapter writes bounded metadata only; payload bytes remain in their proved
inodes. The publication reader still hashes each compressed frame before use.
"""
import hashlib
import json
import os
from pathlib import Path
import re
import stat

ANCHOR=977229
MAX_FRAMES=2048
MAX_NATIVE=128*1024**3
MAX_ALLOCATED=48*1024**3


def need(ok,why):
    if not ok:raise ValueError(why)


def pin(v):return type(v) is str and re.fullmatch('[a-f0-9]{64}',v) is not None


def canonical(value):return (json.dumps(value,sort_keys=True,separators=(',',':'),ensure_ascii=True,allow_nan=False)+'\n').encode('ascii')


def sha(raw):return hashlib.sha256(raw).hexdigest()


def segment(height,private_qualification_sha256,release):
    index=height-ANCHOR-1
    need(type(height) is int and 0<=index<MAX_FRAMES and pin(private_qualification_sha256)
         and re.fullmatch('[a-f0-9]{12}-[0-9]{8}T[0-9]{6}Z',release),'Invalid prepared frame namespace')
    offset=index//16*16 if index<736 else 736 if index<742 else 742+(index-742)//16*16
    return 'detached-spool-release-'+private_qualification_sha256[:12]+'-segment-'+str(offset).zfill(3)+'-'+release[13:21]


def namespace_for(origin,height):
    # Only the authenticated census reader can expose the continuation lookup.
    # Existing completed producers keep their original single namespace.
    if 'namespace_for' in origin:
        need(callable(origin['namespace_for']),'Authenticated prefix namespace resolver is not callable')
        result=origin['namespace_for'](height)
    else:result=origin['payloadNamespaceSha256']
    need(pin(result),'Actual prepared span namespace digest is missing')
    return result


def validate_frame(record,row):
    need(type(record) is dict and record['height']==row['height'] and record['hash']==row['hash']
         and record['rowSha256']==sha(canonical(row)) and record['oldNativeSha256']==row['oldNativeSha256']
         and record['newNativeSha256']==row['newNativeSha256'] and record['newNativeBytes']==row['newNativeBytes']
         and pin(row['currentMainRowSha256']) and pin(row['previousBlockHash'])
         and 1<row['newNativeBytes']<=128*1024**2,'Prepared native row differs from actual fresh qualification')
    spool=record['spool']
    need(type(spool) is dict and set(spool)=={'file','segment','sha256','bytes','device','inode','allocatedBytes','mtimeNs','ctimeNs'}
         and spool['file']==str(row['height'])+'-'+row['hash']+'.jsonb.gz' and pin(spool['sha256'])
         and type(spool['bytes']) is int and 0<spool['bytes']<=129*1024**2
         and type(spool['allocatedBytes']) is int and 0<spool['allocatedBytes']<=130*1024**2
         and all(type(spool[k]) is str and re.fullmatch('[1-9][0-9]*',spool[k]) for k in ('device','inode','mtimeNs','ctimeNs')),
         'Prepared payload identity is incomplete')
    return spool


def protected_dir(path,device=None):
    st=path.lstat()
    need(path.is_absolute() and path.resolve(strict=True)==path and stat.S_ISDIR(st.st_mode)
         and st.st_uid==st.st_gid==0 and stat.S_IMODE(st.st_mode)==0o700 and
         (device is None or st.st_dev==device),'Prepared stage directory changed')
    return st


def file_identity(path,spool,device):
    st=path.lstat()
    need(path.resolve(strict=True)==path and stat.S_ISREG(st.st_mode) and st.st_uid==st.st_gid==0
         and stat.S_IMODE(st.st_mode)==0o600 and st.st_nlink==1 and st.st_dev==device
         and (str(st.st_dev),str(st.st_ino),str(st.st_mtime_ns),str(st.st_ctime_ns),st.st_size,st.st_blocks*512)==
             tuple(spool[k] for k in ('device','inode','mtimeNs','ctimeNs','bytes','allocatedBytes')),
         'Prepared payload inode, allocation or bytes changed since independent completion')
    return st


def write_exact(path,value,*,limit,guard):
    raw=canonical(value)
    need(0<len(raw)<=limit and guard() is True,'Unbounded stage metadata or owner withdrew')
    before=protected_dir(path.parent)
    fd=os.open(path.parent,os.O_DIRECTORY|os.O_NOFOLLOW|os.O_RDONLY|os.O_CLOEXEC)
    try:
        need(os.path.samestat(before,os.fstat(fd)),'Prepared metadata parent changed')
        out=os.open(path.name,os.O_WRONLY|os.O_CREAT|os.O_EXCL|os.O_NOFOLLOW|os.O_CLOEXEC,0o600,dir_fd=fd)
        with os.fdopen(out,'wb') as stream:stream.write(raw);stream.flush();os.fsync(stream.fileno())
        os.fsync(fd)
        got=os.open(path.name,os.O_RDONLY|os.O_NOFOLLOW|os.O_NONBLOCK|os.O_CLOEXEC|os.O_NOATIME,dir_fd=fd)
        with os.fdopen(got,'rb') as stream:
            st=os.fstat(stream.fileno())
            need(st.st_uid==st.st_gid==0 and st.st_nlink==1 and stat.S_IMODE(st.st_mode)==0o600
                 and st.st_size==len(raw) and stream.read(len(raw)+1)==raw and os.path.samestat(st,path.lstat()),
                 'Actual stage metadata readback changed')
        need(os.path.samestat(before,path.parent.lstat()) and guard() is True,'Owner or metadata directory changed')
    finally:os.close(fd)
    return sha(raw)


class PreparedStage:
    def __init__(self,*,profile,root,qualification,qualification_sha256,scope,open_prefix,open_tail,guard):
        self.profile,self.root,self.q,self.qsha,self.scope=profile,Path(root),qualification,qualification_sha256,scope
        self.open_prefix,self.open_tail,self.guard=open_prefix,open_tail,guard
        need(all(callable(f) for f in (open_prefix,open_tail,guard)) and guard() is True and pin(qualification_sha256)
             and qualification['format']=='work-amo-production-qualification-v1' and qualification['qualified'] is True
             and qualification['publicationAuthority'] is False and qualification['sourceBinding']==profile['sourceBinding']
             and qualification['holdSha256']==scope['holdSha256'] and qualification['attempt']==scope['attempt']
             and qualification['ownerAuthoritySha256']==scope['authorizationSha256'] and qualification['tip']==scope['tip']
             and 797<=len(qualification['blocks'])<=MAX_FRAMES,'Fresh actual production qualification and native readbacks required')
        self.root_stat=protected_dir(self.root);self.used=False;self.seals=[]
        need(self.root_stat.st_dev==64514,'Production preparation must remain on actual data filesystem')
        for parent in self.root.parents:
            st=parent.lstat();need(parent.resolve(strict=True)==parent and stat.S_ISDIR(st.st_mode)
                and st.st_uid==0 and not st.st_mode&0o022,'Unprotected stage ancestor')
        self.source={'detachedReadOnly':True,'qualificationSha256':qualification_sha256,
                     'sourceManifestSha256':profile['sourceBinding']['sourceManifestSha256'],
                     'databaseIdentitySha256':sha(canonical(qualification['databaseIdentity']))}
    def check(self):
        need(self.guard() is True and os.path.samestat(self.root_stat,protected_dir(self.root)),'Prepared root or production owner changed')
        return True
    def prepare(self):
        need(not self.used,'Production metadata stage is single-use');self.used=True;self.check()
        prefix=self.open_prefix();tail=self.open_tail()
        need(prefix['completed'] is True and prefix['publicationAuthority'] is False and prefix['preparedRoot']==str(self.root)
             and prefix['sourceBinding']==self.profile['sourceBinding'] and pin(prefix['censusSha256'])
             and pin(prefix['physicalGenerationSha256']) and pin(prefix['terminalEvidenceSha256'])
             and prefix['selected']['height']-ANCHOR==len(prefix['rows'])
             and type(prefix['allocatedTreeBytes']) is int and 0<prefix['allocatedTreeBytes']
             and prefix['allocatedTreeBytes']+MAX_FRAMES*8192+4*1024**2<=MAX_ALLOCATED, 'Actual complete prehold payload census required')
        gap=self.q['tip']['height']-prefix['selected']['height']
        need(0<=gap<=16,'Current held tail exceeds prepared finite continuation')
        if gap:
            need(tail['completed'] is True and tail['measuredWhileHeld'] is True and tail['publicationAuthority'] is False
                 and tail['preparedRoot']==str(self.root) and tail['sourceBinding']==self.profile['sourceBinding']
                 and tail['before']==prefix['selected'] and tail['tip']==self.q['tip'] and len(tail['rows'])==gap
                 and tail['qualificationSha256']==self.qsha and tail['holdSha256']==self.scope['holdSha256']
                 and pin(tail['terminalEvidenceSha256']),'Fresh held tail payloads lack actual physical producer evidence')
        else:need(tail is None,'Zero current tail cannot fabricate a held producer')
        rows=[];wire=allocated=0
        for i,row in enumerate(self.q['blocks']):
            self.check()
            record=prefix['rows'][i] if i<len(prefix['rows']) else tail['rows'][i-len(prefix['rows'])]
            spool=validate_frame(record,row)
            origin=prefix if i<len(prefix['rows']) else tail
            need(spool['segment']==segment(row['height'],namespace_for(origin,row['height']),self.profile['releaseId']),
                 'Prepared payload segment differs from independently bound namespace')
            directory=self.root/spool['segment'];protected_dir(directory,self.root_stat.st_dev)
            file=directory/spool['file'];file_identity(file,spool,self.root_stat.st_dev)
            meta={'format':'pow-amo-detached-compressed-frame-v1','releaseId':self.profile['releaseId'],
                  **{k:v for k,v in self.source.items() if k!='detachedReadOnly'},'height':row['height'],'blockHash':row['hash'],
                  'nativeSha256':row['newNativeSha256'],'nativeBytes':row['newNativeBytes'],
                  'compressedSha256':spool['sha256'],'compressedBytes':spool['bytes'],
                  'allocatedBytes':spool['allocatedBytes'],'publicationAuthority':False}
            seal=directory/(str(row['height'])+'-'+row['hash']+'.'+self.qsha+'.seal.json')
            seal_sha=write_exact(seal,meta,limit=8192,guard=self.check)
            file_identity(file,spool,self.root_stat.st_dev)
            self.seals.append((file,spool,seal,seal_sha))
            rows.append({'height':row['height'],'blockHash':row['hash'],'previousBlockHash':row['previousBlockHash'],
                'oldRowSha256':row['currentMainRowSha256'],'nativeSha256':row['newNativeSha256'],'nativeBytes':row['newNativeBytes'],
                'segment':spool['segment'],'sealSha256':seal_sha,'compressedSha256':spool['sha256'],'frameSource':self.source})
            wire+=row['newNativeBytes'];allocated+=spool['allocatedBytes']+seal.lstat().st_blocks*512
            need(wire<=MAX_NATIVE and allocated<=MAX_ALLOCATED,'Exact staged payload scope exceeds finite native/physical bound')
        # Independently reopen completed evidence after all metadata writes. Its
        # implementation permits only the exact current seals as new names.
        again=self.open_prefix();closing_tail=self.open_tail()
        need(again['censusSha256']==prefix['censusSha256'] and again['terminalEvidenceSha256']==prefix['terminalEvidenceSha256']
             and (tail is None and closing_tail is None or tail is not None and
                  closing_tail['terminalEvidenceSha256']==tail['terminalEvidenceSha256']), 'Prepared producer evidence changed while sealing')
        for file,spool,_,_ in self.seals:file_identity(file,spool,self.root_stat.st_dev)
        self.check()
        evidence={'format':'pow-amo-production-detached-custody-evidence-v1','releaseId':self.profile['releaseId'],
            'sourceBinding':self.profile['sourceBinding'],'qualificationSha256':self.qsha,'holdSha256':self.scope['holdSha256'],
            'tip':self.q['tip'],'ownerAuthoritySha256':self.scope['authorizationSha256'],
            'supervisorInvocationId':self.scope['supervisorInvocationId'],'qualifierInvocationId':self.scope['qualifierInvocationId'],
            'chunkCensusSha256':prefix['censusSha256'],'physicalGenerationSha256':prefix['physicalGenerationSha256'],
            'prefixTerminalEvidenceSha256':prefix['terminalEvidenceSha256'],
            'tailTerminalEvidenceSha256':None if tail is None else tail['terminalEvidenceSha256'],
            'frames':len(rows),'nativeWireBytes':wire,'allocatedPayloadAndSealBytes':allocated,'publicationAuthority':False}
        evidence_sha=write_exact(self.root/('verified-detached-custody-evidence-'+self.qsha+'.json'),evidence,limit=65536,guard=self.check)
        manifest={'format':'pow-amo-verified-detached-custody-v1','sealNamespace':'qualification-sha256-v1','source':self.source,'authorizationEvidenceSha256':evidence_sha,
                  'complete':True,'publicationAuthority':False,'tip':self.q['tip'],'frames':rows}
        manifest_sha=write_exact(self.root/('verified-detached-custody-'+self.qsha+'.json'),manifest,limit=2*1024**2,guard=self.check)
        self.check()
        return {'format':'pow-amo-production-stage-complete-v1','qualificationSha256':self.qsha,
                'custodySha256':manifest_sha,'custodyEvidenceSha256':evidence_sha,'preparedRoot':str(self.root),
                'tip':self.q['tip'],'frames':len(rows),'nativeWireBytes':wire,
                'allocatedPayloadAndSealBytes':allocated,'publicationAuthority':False}


def read_exact(path,pin,limit,device):
    need(type(pin) is str and re.fullmatch('[a-f0-9]{64}',pin),'Independent current custody digest required')
    with os.fdopen(os.open(path,os.O_RDONLY|os.O_NOFOLLOW|os.O_NONBLOCK|os.O_CLOEXEC|os.O_NOATIME),'rb') as stream:
        st=os.fstat(stream.fileno())
        need(stat.S_ISREG(st.st_mode) and st.st_uid==st.st_gid==0 and st.st_nlink==1 and st.st_dev==device
             and stat.S_IMODE(st.st_mode)==0o600 and 0<st.st_size<=limit,'Unprotected current custody input')
        raw=stream.read(st.st_size+1)
        need(len(raw)==st.st_size and sha(raw)==pin and st==os.fstat(stream.fileno())==path.lstat(),
             'Current custody bytes or inode changed')
    value=json.loads(raw);need(raw==canonical(value),'Current custody metadata is not canonical')
    return value


def close_stage(*,profile,root,qualification,qualification_sha256,scope,result,open_prefix,open_tail,guard):
    """Reopen every current seal and protected payload inode independently.

    This is a fresh consumer with no access to the producer's in-memory map.
    Actual compressed bytes are authenticated by the completed prep/tail proof;
    writer readFrame independently hashes them again before native insertion.
    """
    q=qualification;qsha=qualification_sha256;root=Path(root)
    need(result['format']=='pow-amo-production-stage-complete-v1' and result['qualificationSha256']==qsha
         and result['preparedRoot']==str(root) and result['publicationAuthority'] is False and guard() is True,
         'Exact current stage terminal required')
    device=protected_dir(root).st_dev
    need(device==64514 and q['format']=='work-amo-production-qualification-v1' and q['qualified'] is True
         and q['publicationAuthority'] is False and q['sourceBinding']==profile['sourceBinding']
         and q['holdSha256']==scope['holdSha256'] and q['ownerAuthoritySha256']==scope['authorizationSha256'],
         'Production close source/hold differs')
    manifest=read_exact(root/('verified-detached-custody-'+qsha+'.json'),result['custodySha256'],2*1024**2,device)
    evidence=read_exact(root/('verified-detached-custody-evidence-'+qsha+'.json'),result['custodyEvidenceSha256'],65536,device)
    source={'detachedReadOnly':True,'qualificationSha256':qsha,'sourceManifestSha256':profile['sourceBinding']['sourceManifestSha256'],
            'databaseIdentitySha256':sha(canonical(q['databaseIdentity']))}
    need(manifest['format']=='pow-amo-verified-detached-custody-v1' and manifest['sealNamespace']=='qualification-sha256-v1' and manifest['source']==source
         and manifest['authorizationEvidenceSha256']==result['custodyEvidenceSha256'] and manifest['complete'] is True
         and manifest['publicationAuthority'] is False and manifest['tip']==q['tip'] and len(manifest['frames'])==len(q['blocks']),
         'Closed production custody manifest differs')
    need(evidence['format']=='pow-amo-production-detached-custody-evidence-v1' and evidence['releaseId']==profile['releaseId']
         and evidence['sourceBinding']==profile['sourceBinding'] and evidence['qualificationSha256']==qsha
         and evidence['holdSha256']==scope['holdSha256'] and evidence['tip']==q['tip']
         and evidence['ownerAuthoritySha256']==scope['authorizationSha256']
         and all(evidence[k]==scope[k] for k in ('supervisorInvocationId','qualifierInvocationId'))
         and evidence['publicationAuthority'] is False,'Closed custody authority context differs')
    prefix,tail=open_prefix(),open_tail()
    need(prefix['completed'] is True and prefix['preparedRoot']==str(root) and prefix['sourceBinding']==profile['sourceBinding']
         and prefix['censusSha256']==evidence['chunkCensusSha256']
         and prefix['physicalGenerationSha256']==evidence['physicalGenerationSha256']
         and prefix['terminalEvidenceSha256']==evidence['prefixTerminalEvidenceSha256']
         and prefix['allocatedTreeBytes']<=MAX_ALLOCATED and prefix['publicationAuthority'] is False,
         'Original producer evidence did not reopen against the actual current tree')
    gap=len(q['blocks'])-len(prefix['rows'])
    need(0<=gap<=16 and (gap==0 and tail is None and evidence['tailTerminalEvidenceSha256'] is None or
         gap>0 and tail['completed'] is True and tail['measuredWhileHeld'] is True and tail['publicationAuthority'] is False
         and tail['terminalEvidenceSha256']==evidence['tailTerminalEvidenceSha256'] and tail['qualificationSha256']==qsha
         and tail['holdSha256']==scope['holdSha256'] and tail['before']==prefix['selected'] and tail['tip']==q['tip']
         and tail['preparedRoot']==str(root) and tail['sourceBinding']==profile['sourceBinding'] and len(tail['rows'])==gap),
         'Original measured held tail did not reopen')
    wire=allocated=0
    for i,(qrow,frame) in enumerate(zip(q['blocks'],manifest['frames'],strict=True)):
        need(guard() is True,'Production owner withdrew during independent custody close')
        origin=prefix if i<len(prefix['rows']) else tail
        record=origin['rows'][i if origin is prefix else i-len(prefix['rows'])]
        spool=validate_frame(record,qrow)
        expected={'height':qrow['height'],'blockHash':qrow['hash'],'previousBlockHash':qrow['previousBlockHash'],
                  'oldRowSha256':qrow['currentMainRowSha256'],'nativeSha256':qrow['newNativeSha256'],
                  'nativeBytes':qrow['newNativeBytes'],'segment':spool['segment'],'sealSha256':frame['sealSha256'],
                  'compressedSha256':spool['sha256'],'frameSource':source}
        need(frame==expected and spool['segment']==segment(qrow['height'],namespace_for(origin,qrow['height']),profile['releaseId']),
             'Current manifest frame differs from genuine source-bound payload')
        folder=root/spool['segment'];protected_dir(folder,device)
        payload=folder/spool['file'];file_identity(payload,spool,device)
        seal_path=folder/(str(qrow['height'])+'-'+qrow['hash']+'.'+qsha+'.seal.json')
        seal=read_exact(seal_path,frame['sealSha256'],8192,device)
        need(seal=={'format':'pow-amo-detached-compressed-frame-v1','releaseId':profile['releaseId'],
             **{k:v for k,v in source.items() if k!='detachedReadOnly'},'height':qrow['height'],'blockHash':qrow['hash'],
             'nativeSha256':qrow['newNativeSha256'],'nativeBytes':qrow['newNativeBytes'],
             'compressedSha256':spool['sha256'],'compressedBytes':spool['bytes'],
             'allocatedBytes':spool['allocatedBytes'],'publicationAuthority':False},'Current seal is not exact native custody')
        file_identity(payload,spool,device)
        wire+=qrow['newNativeBytes'];allocated+=spool['allocatedBytes']+seal_path.lstat().st_blocks*512
    need(wire==evidence['nativeWireBytes']==result['nativeWireBytes']<=MAX_NATIVE
         and allocated==evidence['allocatedPayloadAndSealBytes']==result['allocatedPayloadAndSealBytes']<=MAX_ALLOCATED
         and len(q['blocks'])==evidence['frames']==result['frames'] and guard() is True,
         'Independent full stage totals or closing owner differ')
    return {**result,'independentCustodyVerified':True,'holdSha256':scope['holdSha256'],
            'sourceBinding':profile['sourceBinding'],'publicationAuthority':False}
