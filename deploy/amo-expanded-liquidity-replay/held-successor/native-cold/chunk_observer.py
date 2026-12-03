"""Fixed read-only existing-chunk census for actual authenticated corrected wires.

No caller SQL or arbitrary hash list is admitted. PostgreSQL hashes each unique
present payload once; closing metadata checks preserve absence and tuple identity.
"""
import json,re,time
import disk_source_peer as peer,current_source_wire as wire
from chunk_catalog import SQL as CATALOG_SQL
from disk_plan import need,pin
from chunk_source import PreparedChunkSource

BATCH=128
MAX_CHUNKS=137438953472//65536+2048
GUARD="json_build_object('role',current_user,'session',session_user,'backendRole',(SELECT usename FROM pg_stat_activity WHERE pid=pg_backend_pid()),'pid',pg_backend_pid(),'startedUs',(SELECT (extract(epoch FROM backend_start)*1000000)::numeric::text FROM pg_stat_activity WHERE pid=pg_backend_pid()),'database',current_database(),'readOnly',current_setting('transaction_read_only'),'defaultReadOnly',current_setting('default_transaction_read_only'),'spill',current_setting('temp_file_limit'),'workMem',current_setting('work_mem'),'parallel',current_setting('max_parallel_workers_per_gather'),'statement',current_setting('statement_timeout'),'lock',current_setting('lock_timeout'),'search',current_setting('search_path'))"

def request_sql(chunks,physical):
    need(type(physical) is bool and type(chunks) is list and 0<len(chunks)<=BATCH and
         all(type(p) is list and len(p)==2 and pin(p[0]) and type(p[1]) is int and 1<=p[1]<=65536 for p in chunks),
         'Exact finite chunk hash/length batch required')
    encoded=json.dumps(chunks,separators=(',',':')).encode().hex()
    verified="c.hash=sha256(c.data) AND octet_length(c.data)=a.bytes" if physical else 'octet_length(c.data)=a.bytes'
    return "WITH asked AS MATERIALIZED (SELECT ordinal, value->>0 AS hash,(value->>1)::integer AS bytes FROM jsonb_array_elements(convert_from(decode('"+encoded+"','hex'),'UTF8')::jsonb) WITH ORDINALITY AS x(value,ordinal)) SELECT a.hash,a.bytes,CASE WHEN c.hash IS NULL THEN NULL ELSE json_build_object('tableoid',c.tableoid::text,'xmin',c.xmin::text,'ctid',c.ctid::text,'bytes',octet_length(c.data)) END AS version,CASE WHEN c.hash IS NULL THEN true ELSE "+verified+" END AS verified FROM asked a LEFT JOIN proof_indexer.work_transition_chunks_v1 c ON c.hash=decode(a.hash,'hex') ORDER BY a.ordinal"

def checked_version(value,size,tableoid):
    need(value is None or type(value) is dict and set(value)=={'tableoid','xmin','ctid','bytes'} and
         value['tableoid']==tableoid and re.fullmatch('[0-9]+',value['xmin']) is not None and
         re.fullmatch(r'[(][0-9]+,[0-9]+[)]',value['ctid']) is not None and value['bytes']==size,
         'Existing chunk tuple identity or actual length differs')
    return value

class Observer:
    def __init__(self,source,deadline,guard):
        need(isinstance(source,PreparedChunkSource) and callable(guard) and source.deadline==deadline and
             0<deadline-time.monotonic()<=6*3600,'Actual bounded corrected-wire source owner required')
        self.source,self.deadline,self.guard=source,deadline,guard
        self.io=None;self.backend=None;self.closed=False;self.finished=False;self.seen={};self.existingChunkVerificationBytes=0
        try:
            self.check();self.io=peer.PsqlIO(peer.source_command(),deadline)
            identity=json.loads(self.io.exchange(wire.literal(1),8192))
            need(identity==source.database_identity,'Actual source database identity changed')
            self.catalog=self.read_catalog()
        except BaseException:
            self.close();raise
    def check(self):
        need(not self.closed and time.monotonic()<self.deadline and self.guard() is True and self.source.check() is True,
             'Existing-chunk census owner or bounded interval withdrew')
    def query(self,sql,maximum=65536):
        self.check()
        wrapper="SELECT json_build_object('guard',"+GUARD+",'rows',COALESCE((SELECT json_agg(row_to_json(x)) FROM ("+sql+") x),'[]'::json))"
        value=json.loads(self.io.exchange(wrapper,maximum));g=value['guard']
        need(set(value)=={'guard','rows'} and type(value['rows']) is list and
             g['role']==g['session']==g['backendRole']=='postgres' and g['database']=='proof_indexer' and
             g['readOnly']==g['defaultReadOnly']=='on' and g['spill']=='0' and g['workMem']=='64MB' and g['parallel']=='0' and
             g['statement']=='22s' and g['lock']=='1s' and g['search']=='pg_catalog' and
             type(g['pid']) is int and g['pid']>0 and re.fullmatch(r'[0-9]+(?:[.]0+)?',g['startedUs']) is not None,
             'Actual postgres read-only zero-spill session changed')
        actual=(g['pid'],g['startedUs']);need(self.backend is None or self.backend==actual,'Owned chunk backend changed');self.backend=actual
        self.check();return value['rows']
    def read_catalog(self):
        rows=self.query(CATALOG_SQL)
        need(len(rows)==1,'Actual chunk relation is unavailable');r=rows[0]
        need(set(r)=={'tableoid','relfilenode','xid_epoch','contract_valid','storage_contract_sha256','catalog_sha256'} and
             r['contract_valid'] is True and all(type(r[k]) is str and re.fullmatch('[0-9]+',r[k]) for k in ('tableoid','relfilenode','xid_epoch')) and
             pin(r['storage_contract_sha256']) and pin(r['catalog_sha256']),'Actual immutable chunk storage contract differs')
        return {'tableoid':r['tableoid'],'relfilenode':r['relfilenode'],'xidEpoch':r['xid_epoch'],
                'catalogSha256':r['catalog_sha256'],'storageContractSha256':r['storage_contract_sha256']}
    def batch(self,chunks,physical):
        rows=self.query(request_sql(chunks,physical));need(len(rows)==len(chunks),'Chunk census omitted requested metadata')
        out=[]
        for row,part in zip(rows,chunks,strict=True):
            need(set(row)=={'hash','bytes','version','verified'} and row['hash']==part[0] and row['bytes']==part[1] and
                 row['verified'] is True,'Existing chunk payload hash or length differs')
            out.append(checked_version(row['version'],part[1],self.catalog['tableoid']))
        return out
    def observe(self,chunks):
        self.check();need(not self.finished and self.source.verify_derived_chunks(chunks) is True,
                          'Only current authenticated corrected-wire chunks may be observed')
        missing=[];pending=set()
        for key,size in chunks:
            if key in self.seen:need(self.seen[key][0]==size,'Same derived hash has inconsistent actual length')
            elif key not in pending:missing.append([key,size]);pending.add(key)
        need(len(self.seen)+len(missing)<=MAX_CHUNKS,'Complete unique chunk census exceeds finite native policy')
        for offset in range(0,len(missing),BATCH):
            batch=missing[offset:offset+BATCH]
            for (key,size),version in zip(batch,self.batch(batch,True),strict=True):
                self.seen[key]=(size,version)
                if version is not None:self.existingChunkVerificationBytes+=size
        return [self.seen[key][1] for key,_ in chunks]
    def reaffirm_completed(self,rows,chunk_catalog):
        self.check();need(not self.finished and chunk_catalog==self.catalog and
             callable(getattr(self.source,'verify_completed_row',None)),
             'Authenticated continuation and unchanged completed chunk catalog required')
        need(self.read_catalog()==self.catalog,'Completed chunk catalog changed before reaffirmation')
        count=0;prior={}
        for index,row in enumerate(rows):
            need(self.source.verify_completed_row(row,index) is True and type(row.get('chunks')) is list and
                 type(row.get('existingVersions')) is list and 0<len(row['chunks'])<=2048 and
                 len(row['chunks'])==len(row['existingVersions']),'Malformed authenticated completed chunk row')
            for part,version in zip(row['chunks'],row['existingVersions'],strict=True):
                need(type(part) is list and len(part)==2 and pin(part[0]) and type(part[1]) is int and 1<=part[1]<=65536,
                     'Completed chunk key or finite length differs')
                key,size=part;checked_version(version,size,self.catalog['tableoid']);value=(size,version)
                need(key not in prior or prior[key]==value,'Repeated completed chunk version differs');prior[key]=value
                need(key not in self.seen or self.seen[key]==value,'Completed chunk collides with a different observed version')
            count+=1;need(len(prior)<=MAX_CHUNKS,'Completed chunk reaffirmation exceeds finite policy')
        need(count==self.source.previous_prefix['frames'] and count>0,'Completed census omitted original rows')
        pending=[]
        for key,value in prior.items():
            self.seen[key]=value;pending.append([key,value[0]])
            if len(pending)==BATCH:self.verify_versions(pending);pending=[]
        if pending:self.verify_versions(pending)
        need(self.read_catalog()==self.catalog,'Completed chunk catalog changed during reaffirmation')
        return {'uniqueChunks':len(prior),'rows':count}
    def finish(self):
        self.check();need(not self.finished and self.seen,'Actual chunk census is empty or already complete')
        try:
            need(self.read_catalog()==self.catalog,'Chunk relation/check/immutability generation changed')
            pending=[]
            for key,(size,_) in self.seen.items():
                pending.append([key,size])
                if len(pending)==BATCH:self.verify_versions(pending);pending=[]
            if pending:self.verify_versions(pending)
            need(self.read_catalog()==self.catalog,'Chunk storage generation changed during closing census')
            self.finished=True;return dict(self.catalog)
        finally:self.close()
    def verify_versions(self,chunks):
        for (key,_),actual in zip(chunks,self.batch(chunks,False),strict=True):
            need(actual==self.seen[key][1],'Existing chunk tuple changed or formerly absent chunk appeared')
    def close(self):
        if self.closed:return
        self.closed=True
        if self.io is None:return
        self.io.close()
        if self.backend is None:return
        pid,started=self.backend
        # psql process exit alone is insufficient while PostgreSQL finishes an
        # in-flight request. Observe only the exact owned pid/start pair, never kill it.
        end=time.monotonic()+28
        monitor=peer.PsqlIO(peer.source_command(),end)
        try:
            sql="SELECT count(*) FROM pg_stat_activity WHERE pid="+str(pid)+" AND datname='proof_indexer' AND usename='postgres' AND (extract(epoch FROM backend_start)*1000000)::numeric::text='"+started+"'"
            while time.monotonic()<end:
                value=monitor.exchange(sql,16).decode().strip();need(value in ('0','1'),'Owned backend closure observation differs')
                if value=='0':return
                time.sleep(.1)
            raise TimeoutError('Owned chunk backend closure unverified')
        finally:monitor.close()
