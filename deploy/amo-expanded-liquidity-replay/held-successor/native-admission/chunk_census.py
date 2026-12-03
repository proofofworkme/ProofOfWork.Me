"""Bounded corrected-wire census codec; a completed native producer authenticates it.

This module does not create authority from supplied rows. The operational entry
owns PreparedChunkSource and independently verified existing chunk observations.
Only hashes, lengths and tuple identities are retained; native payloads are not.
"""
import gzip,hashlib,json,re,zlib
ANCHOR=977229
LAST=979277
FRAME=128*1024**2
NATIVE=128*1024**3
PIECE=16*1024**2
ENCODED=128*1024**2
DECODED=192*1024**2
FORMAT='pow-amo-corrected-chunk-census-v1'
FIELDS={'height','hash','rowSha256','oldNativeSha256','newNativeSha256','newNativeBytes','packedPreviewBytes','chunks','existingVersions','spool'}

def need(ok,why):
    if not ok:raise ValueError(why)
def pin(x):return type(x) is str and re.fullmatch('[a-f0-9]{64}',x) is not None
def canonical(value):return (json.dumps(value,sort_keys=True,separators=(',',':'),ensure_ascii=True,allow_nan=False)+'\n').encode()
def sha(value):return hashlib.sha256(value).hexdigest()
def integer(x,low,high):return type(x) is int and low<=x<=high

def version(value,size):
    need(value is None or (type(value) is dict and set(value)=={'tableoid','xmin','ctid','bytes'} and
         all(type(value[k]) is str and re.fullmatch('[1-9][0-9]{0,19}',value[k]) for k in ('tableoid','xmin')) and
         type(value['ctid']) is str and re.fullmatch(r'\([0-9]{1,10},[1-9][0-9]{0,5}\)',value['ctid']) and value['bytes']==size),
         'Verified existing chunk tuple identity differs')
    return value

def spool_record(value,row):
    need(type(value) is dict and set(value)=={'file','segment','sha256','bytes','device','inode','allocatedBytes','mtimeNs','ctimeNs'} and
         value['file']==str(row['height'])+'-'+row['hash']+'.jsonb.gz' and pin(value['sha256']) and
         type(value['segment']) is str and re.fullmatch('detached-spool-release-[a-f0-9]{12}-segment-[0-9]{3,4}-[0-9]{8}',value['segment']) and
         value['bytes']==row['packedPreviewBytes'] and integer(value['allocatedBytes'],1,FRAME+1024**2) and
         all(type(value[k]) is str and re.fullmatch('[1-9][0-9]{0,20}',value[k]) for k in ('device','inode','mtimeNs','ctimeNs')),
         'Actual protected prehold spool file identity differs')
    return value

def validate_row(row):
    need(type(row) is dict and set(row)==FIELDS and integer(row['height'],ANCHOR+1,LAST) and
         all(pin(row[k]) for k in ('hash','rowSha256','oldNativeSha256','newNativeSha256')) and
         row['oldNativeSha256']!=row['newNativeSha256'] and integer(row['newNativeBytes'],2,FRAME) and
         integer(row['packedPreviewBytes'],1,FRAME+1024**2) and type(row['chunks']) is list and
         len(row['chunks'])==(row['newNativeBytes']+65535)//65536 and type(row['existingVersions']) is list and
         len(row['existingVersions'])==len(row['chunks']),'Corrected chunk row shape differs')
    for i,(part,observed) in enumerate(zip(row['chunks'],row['existingVersions'])):
        size=min(65536,row['newNativeBytes']-i*65536)
        need(type(part) is list and len(part)==2 and pin(part[0]) and part[1]==size,'Ordered chunk hash/length census differs')
        version(observed,size)
    spool_record(row['spool'],row)
    return row

class Builder:
    """One actual wire pass; fixed callback must hash existing DB data before returning versions."""
    def __init__(self,write_piece,observe_existing,write_frame):
        need(callable(write_piece) and callable(observe_existing) and callable(write_frame),'Owned bounded piece sink and real existing-chunk observer required')
        self.write_piece,self.observe_existing,self.write_frame=write_piece,observe_existing,write_frame
        self.pending=[];self.pending_bytes=2;self.pieces=[];self.rows_digest=hashlib.sha256()
        self.frames=self.native_bytes=self.packed_bytes=self.chunks=self.encoded=self.decoded=0
        self.last=None;self.closed=False;self.existing_bytes=0;self.seen={};self.allocated=0
    def consume(self,row,wire):
        need(not self.closed and type(row) is dict and row['height']==ANCHOR+self.frames+1 and
             integer(row['height'],ANCHOR+1,LAST) and type(wire) is bytes and wire[:1]==b'\x01' and
             integer(len(wire),2,FRAME) and len(wire)==row['newNativeBytes'] and sha(wire)==row['newNativeSha256'] and
             pin(row['oldNativeSha256']) and row['oldNativeSha256']!=row['newNativeSha256'] and
             (self.last is None or row['previousBlockHash']==self.last),'Actual source wire or complete ordered native range differs')
        chunks=[[sha(wire[i:i+65536]),min(65536,len(wire)-i)] for i in range(0,len(wire),65536)]
        # This callback is compiled into the native source package. A caller's
        # declaration that a chunk exists cannot be substituted at the CLI.
        versions=self.observe_existing(chunks)
        need(type(versions) is list and len(versions)==len(chunks),'Complete existing chunk observations required')
        packed=gzip.compress(wire,compresslevel=3,mtime=0)
        spool=self.write_frame(row,packed)
        observed=validate_row({'height':row['height'],'hash':row['hash'],'rowSha256':sha(canonical(row)),
             'oldNativeSha256':row['oldNativeSha256'],'newNativeSha256':row['newNativeSha256'],
             'newNativeBytes':len(wire),'packedPreviewBytes':len(packed),
             'chunks':chunks,'existingVersions':versions,'spool':spool})
        need(spool['sha256']==sha(packed),'Actual persisted spool differs from verified wire compression')
        encoded=canonical(observed)
        need(len(encoded)<PIECE,'A census frame exceeds the bounded piece envelope')
        if self.pending and self.pending_bytes+len(encoded)>PIECE:self.flush()
        self.pending.append(observed);self.pending_bytes+=len(encoded)
        self.rows_digest.update(encoded);self.frames+=1;self.native_bytes+=len(wire);self.packed_bytes+=observed['packedPreviewBytes']
        self.chunks+=len(chunks);self.last=row['hash']
        self.allocated+=spool['allocatedBytes'];need(self.allocated<=48*1024**3,'Actual prepared payload allocation exceeds physical48GiB')
        for part,v in zip(chunks,versions):
            if part[0] in self.seen:need(self.seen[part[0]]==[part[1],v],'Existing chunk changed during the completed source pass')
            else:
                self.seen[part[0]]=[part[1],v]
                if v is not None:self.existing_bytes+=part[1]
        need(self.native_bytes<=NATIVE and self.chunks<=(NATIVE+65535)//65536+LAST-ANCHOR,'Complete corrected census exceeds finite native budget')
    def flush(self):
        if not self.pending:return
        raw=canonical(self.pending);packed=gzip.compress(raw,compresslevel=6,mtime=0)
        need(len(raw)<=PIECE and len(packed)<=PIECE,'Census piece exceeds bounded decoded/encoded envelope')
        self.encoded+=len(packed);self.decoded+=len(raw)
        need(self.encoded<=ENCODED and self.decoded<=DECODED,'Complete segmented census exceeds its independent receipt budget')
        key=sha(packed);self.write_piece(key,packed)
        self.pieces.append({'sha256':key,'encodedBytes':len(packed),'decodedBytes':len(raw),'first':self.pending[0]['height'],
                            'last':self.pending[-1]['height'],'frames':len(self.pending)})
        self.pending=[];self.pending_bytes=2
    def finish(self,source_result,chunk_catalog,prepared_root):
        need(not self.closed and self.frames>0,'Census is empty or already completed');self.flush();self.closed=True
        r=source_result
        need(type(r) is dict and r.get('format')=='pow-amo-corrected-native-chunk-source-readwork-v1' and
             r.get('nativePreparationFormat')=='work-amo-private-native-preparation-v2' and r.get('publicationAuthority') is False and
             r['frames']==self.frames and r['selected']=={'height':ANCHOR+self.frames,'hash':self.last} and
             r['newNativeBytes']==self.native_bytes and integer(r['oldNativeBytes'],1,NATIVE-1) and
             r['generationHotFrames']==256 and integer(r['generationHotNativeBytes'],1,256*FRAME) and
             r['openingGeneration']['physicalGenerationSha256']==r['closingGeneration']['physicalGenerationSha256'],
             'Completed real source pass does not match the whole corrected census')
        need(type(chunk_catalog) is dict and set(chunk_catalog)=={'tableoid','relfilenode','xidEpoch','catalogSha256','storageContractSha256'} and
             all(type(chunk_catalog[k]) is str and re.fullmatch('[1-9][0-9]{0,19}',chunk_catalog[k]) for k in ('tableoid','relfilenode')) and
             type(chunk_catalog['xidEpoch']) is str and re.fullmatch('[0-9]{1,10}',chunk_catalog['xidEpoch']) and
             pin(chunk_catalog['catalogSha256']) and pin(chunk_catalog['storageContractSha256']),
             'Actual unchanged chunk table/catalog incarnation required')
        need(type(prepared_root) is str and prepared_root.startswith('/data/') and '..' not in prepared_root.split('/'),'Exact approved prepared root required')
        return {'format':FORMAT,'preparedRoot':prepared_root,'allocatedPayloadBytes':self.allocated,'sourceBinding':r['sourceBinding'],'replay':r['replay'],'selected':r['selected'],
             'physicalGenerationSha256':r['openingGeneration']['physicalGenerationSha256'],'chunkCatalog':chunk_catalog,
             'frames':self.frames,'newNativeBytes':self.native_bytes,'packedPreviewBytes':self.packed_bytes,'chunks':self.chunks,
             'existingChunkVerificationBytes':self.existing_bytes,'rowsSha256':self.rows_digest.hexdigest(),
             'encodedBytes':self.encoded,'decodedBytes':self.decoded,'pieces':self.pieces,'sourceReadWork':r,'publicationAuthority':False}

HEADER={'format','preparedRoot','allocatedPayloadBytes','sourceBinding','replay','selected','physicalGenerationSha256','chunkCatalog','frames','newNativeBytes',
        'packedPreviewBytes','chunks','existingChunkVerificationBytes','rowsSha256','encodedBytes','decodedBytes','pieces','sourceReadWork','publicationAuthority'}
def _read_rows_payload(header,read_piece):
    """Common bounded data decoder; no receipt type or source authority conversion."""
    h=header
    need(type(h) is dict and h['publicationAuthority'] is False and
         integer(h['frames'],1,LAST-ANCHOR) and h['selected']['height']==ANCHOR+h['frames'] and pin(h['selected']['hash']) and
         pin(h['physicalGenerationSha256']) and pin(h['rowsSha256']) and integer(h['newNativeBytes'],2,NATIVE) and
         integer(h['encodedBytes'],1,ENCODED) and integer(h['decodedBytes'],1,DECODED) and
         type(h['pieces']) is list and 1<=len(h['pieces'])<=LAST-ANCHOR,'Wrong bounded completed chunk census header')
    count=total=packed=chunks=existing=enc=dec=allocated=0;digest=hashlib.sha256();last=None;seen={}
    for p in h['pieces']:
        need(type(p) is dict and set(p)=={'sha256','encodedBytes','decodedBytes','first','last','frames'} and pin(p['sha256']) and
             integer(p['encodedBytes'],1,PIECE) and integer(p['decodedBytes'],1,PIECE) and
             p['first']==ANCHOR+count+1 and integer(p['frames'],1,LAST-ANCHOR) and p['last']==p['first']+p['frames']-1,
             'Segmented census ordering or piece envelope differs')
        raw=read_piece(p['sha256']);need(type(raw) is bytes and len(raw)==p['encodedBytes'] and sha(raw)==p['sha256'],'Census piece bytes differ')
        d=zlib.decompressobj(31);logical=d.decompress(raw,p['decodedBytes']+1)
        need(d.eof and not d.unconsumed_tail and not d.unused_data and len(logical)==p['decodedBytes'],'Census compressed boundary differs')
        rows=json.loads(logical);need(canonical(rows)==logical and type(rows) is list and len(rows)==p['frames'],'Noncanonical/repeated census fields')
        enc+=len(raw);dec+=len(logical);need(enc<=ENCODED and dec<=DECODED,'Census total exceeds bounds')
        for row in rows:
            validate_row(row);count+=1;need(row['height']==ANCHOR+count,'Missing/reordered census row')
            total+=row['newNativeBytes'];packed+=row['packedPreviewBytes'];chunks+=len(row['chunks']);last=row['hash']
            allocated+=row['spool']['allocatedBytes'];need(allocated<=48*1024**3,'Prepared allocation exceeds48GiB')
            for part,v in zip(row['chunks'],row['existingVersions']):
                if part[0] in seen:need(seen[part[0]]==[part[1],v],'Inconsistent repeated existing chunk proof')
                else:
                    seen[part[0]]=[part[1],v]
                    if v is not None:existing+=part[1]
            digest.update(canonical(row));need(count<=h['frames'] and total<=NATIVE,'Census totals exceed finite scope')
            yield row
    need((count,total,packed,chunks,existing,enc,dec,last,digest.hexdigest())==
         (h['frames'],h['newNativeBytes'],h['packedPreviewBytes'],h['chunks'],h['existingChunkVerificationBytes'],
          h['encodedBytes'],h['decodedBytes'],h['selected']['hash'],h['rowsSha256']),'Complete census footer or source range differs')
    need(allocated==h['allocatedPayloadBytes'],'Prepared allocated-byte total differs')

def _verify_original_source(h):
    r=h['sourceReadWork'];need(r['sourceBinding']==h['sourceBinding'] and r['replay']==h['replay'] and r['selected']==h['selected'] and
         r['frames']==h['frames'] and r['newNativeBytes']==h['newNativeBytes'] and r['openingGeneration']['physicalGenerationSha256']==h['physicalGenerationSha256'] and
         r['closingGeneration']['physicalGenerationSha256']==h['physicalGenerationSha256'] and r['publicationAuthority'] is False,
         'Census source completion linkage differs')

def _read_rows_v1(header,read_piece):
    need(type(header) is dict and set(header)==HEADER and header['format']==FORMAT,'Exact original completed census required')
    yield from _read_rows_payload(header,read_piece)
    _verify_original_source(header)


CONTINUATION_FORMAT='pow-amo-corrected-chunk-census-v2'
CONTINUATION_HEADER=HEADER|{'continuation','payloadNamespaces','pieceRuns'}

def payload_namespaces(h):
    if h['format']==FORMAT:return [{'first':ANCHOR+1,'last':h['selected']['height'],'qualificationSha256':h['replay']['qualificationSha256']}]
    out=h['payloadNamespaces'];need(type(out) is list and 1<=len(out)<=LAST-ANCHOR,'Bounded authenticated payload namespace history required')
    previous=ANCHOR
    for row in out:
        need(type(row) is dict and set(row)=={'first','last','qualificationSha256'} and row['first']==previous+1 and
             integer(row['last'],row['first'],h['selected']['height']) and pin(row['qualificationSha256']),'Payload namespace interval differs')
        previous=row['last']
    need(previous==h['selected']['height'],'Payload namespace history does not cover all frames');return out

def seed_completed(builder,header,rows):
    """Only the native completed-reader supplies these authenticated original rows.

    Existing pieces and payload inodes remain in their original run. This copies
    bounded metadata into the digest state, never payloads or source authority.
    """
    need(not builder.closed and builder.frames==0 and not builder.pieces,'Continuation builder is not empty')
    for row in rows:
        validate_row(row);need(row['height']==ANCHOR+builder.frames+1,'Authenticated previous census omitted a frame')
        builder.rows_digest.update(canonical(row));builder.frames+=1;builder.last=row['hash']
        builder.native_bytes+=row['newNativeBytes'];builder.packed_bytes+=row['packedPreviewBytes'];builder.chunks+=len(row['chunks'])
        builder.allocated+=row['spool']['allocatedBytes']
        for part,v in zip(row['chunks'],row['existingVersions']):
            if part[0] in builder.seen:need(builder.seen[part[0]]==[part[1],v],'Original completed chunk versions differ')
            else:
                builder.seen[part[0]]=[part[1],v]
                if v is not None:builder.existing_bytes+=part[1]
    need((builder.frames,builder.native_bytes,builder.packed_bytes,builder.chunks,builder.allocated,builder.rows_digest.hexdigest())==
         (header['frames'],header['newNativeBytes'],header['packedPreviewBytes'],header['chunks'],header['allocatedPayloadBytes'],header['rowsSha256']),
         'Previous producer metadata does not match its exact authenticated header')
    builder.pieces=list(header['pieces']);builder.encoded=header['encodedBytes'];builder.decoded=header['decodedBytes']

def finish_continuation(builder,previous,previous_selector,source_result,chunk_catalog,invocation,rechecked,new_namespaces=None):
    need(not builder.closed and type(invocation) is str and re.fullmatch('[a-f0-9]{32}',invocation),'Actual new continuation invocation required')
    r=source_result;delta=builder.frames-previous['frames'];need(1<=delta<=16,'Census continuation must append an actual bounded nonempty tail')
    need(r['format']=='pow-amo-corrected-native-chunk-source-readwork-v2' and r['nativePreparationFormat']=='work-amo-private-native-preparation-v2' and
         r['publicationAuthority'] is False and r['sourceBinding']==previous['sourceBinding'] and r['previousReplay']==previous['replay'] and
         r['before']==previous['selected'] and r['selected']=={'height':ANCHOR+builder.frames,'hash':builder.last} and
         r['suffixFrames']==delta and r['fullFrames']==builder.frames and r['newNativeBytes']==builder.native_bytes-previous['newNativeBytes'] and
         integer(r['oldNativeBytes'],1,16*FRAME) and integer(r['newNativeBytes'],1,16*FRAME) and r['generationHotFrames']==256 and
         r['openingGeneration']['physicalGenerationSha256']==r['closingGeneration']['physicalGenerationSha256'] and
         chunk_catalog==previous['chunkCatalog'],'Actual new suffix-only source work or unchanged chunk catalog differs')
    need(type(previous_selector) is dict and set(previous_selector)=={'runtimeSha256','invocationId','planSha256','resultSha256'} and
         re.fullmatch('[a-f0-9]{32}',previous_selector['invocationId']) and all(pin(v) for k,v in previous_selector.items() if k!='invocationId') and
         type(rechecked) is dict and set(rechecked)=={'uniqueChunks','rows'} and integer(rechecked['uniqueChunks'],1,2_000_000) and
         rechecked['rows']==previous['frames'],'Actual prior completed proof and full version census required')
    builder.flush();builder.closed=True
    old_runs=previous['pieceRuns'] if previous['format']==CONTINUATION_FORMAT else [previous_selector['invocationId']]*len(previous['pieces'])
    depth=1+(previous['continuation']['depth'] if previous['format']==CONTINUATION_FORMAT else 0)
    need(depth<=LAST-ANCHOR and builder.native_bytes<=NATIVE and builder.allocated<=48*1024**3,'Finite continuation proof budget exceeded')
    new_namespaces=new_namespaces or [{'first':previous['selected']['height']+1,'last':r['selected']['height'],'qualificationSha256':r['replay']['qualificationSha256']}]
    need(type(new_namespaces) is list and 1<=len(new_namespaces)<=delta and new_namespaces[0]['first']==previous['selected']['height']+1,'Exact genuine appended namespace intervals required')
    h={'format':CONTINUATION_FORMAT,'preparedRoot':previous['preparedRoot'],'allocatedPayloadBytes':builder.allocated,
        'sourceBinding':r['sourceBinding'],'replay':r['replay'],'selected':r['selected'],
        'physicalGenerationSha256':r['openingGeneration']['physicalGenerationSha256'],'chunkCatalog':chunk_catalog,
        'frames':builder.frames,'newNativeBytes':builder.native_bytes,'packedPreviewBytes':builder.packed_bytes,'chunks':builder.chunks,
        'existingChunkVerificationBytes':builder.existing_bytes,'rowsSha256':builder.rows_digest.hexdigest(),
        'encodedBytes':builder.encoded,'decodedBytes':builder.decoded,'pieces':builder.pieces,'sourceReadWork':r,'publicationAuthority':False,
        'continuation':{'previous':previous_selector,'before':previous['selected'],'previousReplay':previous['replay'],
            'previousRowsSha256':previous['rowsSha256'],'previousFrames':previous['frames'],'previousNewNativeBytes':previous['newNativeBytes'],
            'priorChunkVersionsRechecked':rechecked,'depth':depth},
        'payloadNamespaces':[*payload_namespaces(previous),*new_namespaces],
        'pieceRuns':[*old_runs,*([invocation]*(len(builder.pieces)-len(previous['pieces'])))]}
    payload_namespaces(h);return h


def read_rows(header,read_piece):
    if header.get('format')!=CONTINUATION_FORMAT:
        yield from _read_rows_v1(header,read_piece);return
    h=header;c=h.get('continuation');r=h.get('sourceReadWork')
    need(type(h) is dict and set(h)==CONTINUATION_HEADER and h['publicationAuthority'] is False and type(c) is dict and
         set(c)=={'previous','before','previousReplay','previousRowsSha256','previousFrames','previousNewNativeBytes','priorChunkVersionsRechecked','depth'} and
         integer(c['previousFrames'],1,LAST-ANCHOR) and 1<=h['frames']-c['previousFrames']<=16 and c['before']['height']==ANCHOR+c['previousFrames'] and
         pin(c['previousRowsSha256']) and integer(c['previousNewNativeBytes'],2,NATIVE) and integer(c['depth'],1,LAST-ANCHOR) and
         type(h['pieceRuns']) is list and len(h['pieceRuns'])==len(h['pieces']) and all(type(v) is str and re.fullmatch('[a-f0-9]{32}',v) for v in h['pieceRuns']),
         'Exact separate continued census lineage required')
    p=c['previous'];v=c['priorChunkVersionsRechecked']
    need(type(p) is dict and set(p)=={'runtimeSha256','invocationId','planSha256','resultSha256'} and
         type(p['invocationId']) is str and re.fullmatch('[a-f0-9]{32}',p['invocationId']) and
         all(pin(value) for key,value in p.items() if key!='invocationId') and
         type(v) is dict and set(v)=={'uniqueChunks','rows'} and integer(v['uniqueChunks'],1,2_000_000) and v['rows']==c['previousFrames'] and
         pin(c['before']['hash']), 'Exact actual prior producer and complete version census required')
    payload_namespaces(h)
    yield from _read_rows_payload(h,read_piece)
    need(type(r) is dict and r['format']=='pow-amo-corrected-native-chunk-source-readwork-v2' and
         r['nativePreparationFormat']=='work-amo-private-native-preparation-v2' and r['publicationAuthority'] is False and
         r['sourceBinding']==h['sourceBinding'] and r['replay']==h['replay'] and r['previousReplay']==c['previousReplay'] and r['before']==c['before'] and
         r['selected']==h['selected'] and r['fullFrames']==h['frames'] and r['suffixFrames']==h['frames']-c['previousFrames'] and
         r['newNativeBytes']==h['newNativeBytes']-c['previousNewNativeBytes'] and integer(r['newNativeBytes'],1,16*FRAME) and
         integer(r['oldNativeBytes'],1,16*FRAME) and r['generationHotFrames']==256 and integer(r['generationHotNativeBytes'],1,256*FRAME) and
         r['openingGeneration']['physicalGenerationSha256']==h['physicalGenerationSha256']==r['closingGeneration']['physicalGenerationSha256'],
         'New suffix source work cannot claim a repeated full physical pass')
