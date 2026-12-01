-- Exact unchanged chunk relation/check/immutability generation. No native payload reads.
-- Both digests hash PostgreSQL's jsonb::text UTF8 bytes; consumers must not re-encode.
-- storage_contract_sha256 is chunk-scoped. The complete native catalog is checked separately.
WITH selected AS MATERIALIZED (
 SELECT c.*,n.nspname,am.amname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
 LEFT JOIN pg_am am ON am.oid=c.relam WHERE n.nspname='proof_indexer' AND c.relname='work_transition_chunks_v1'
), members AS MATERIALIZED (
 SELECT oid FROM selected UNION SELECT reltoastrelid FROM selected WHERE reltoastrelid<>0
), body AS (
 SELECT s.oid::text AS tableoid,pg_relation_filenode(s.oid)::text AS relfilenode,
 floor(pg_snapshot_xmax(pg_current_snapshot())::text::numeric/4294967296)::text AS xid_epoch,
 s.relkind='r' AND s.relpersistence='p' AND s.amname='heap' AND NOT s.relrowsecurity AND NOT s.relforcerowsecurity
 AND pg_get_userbyid(s.relowner)='proof_indexer_transition_storage_owner'
 AND (SELECT count(*) FROM pg_attribute WHERE attrelid=s.oid AND attnum>0 AND NOT attisdropped)=2
 AND (SELECT count(*) FROM pg_attribute WHERE attrelid=s.oid AND attnum>0 AND NOT attisdropped
      AND attname IN ('hash','data') AND atttypid='bytea'::regtype AND attnotnull)=2
 AND (SELECT count(*) FROM pg_constraint WHERE conrelid=s.oid)=3
 AND (SELECT count(*) FROM pg_constraint WHERE conrelid=s.oid AND convalidated AND
   ((conname='work_transition_chunks_v1_check' AND contype='c' AND pg_get_constraintdef(oid)='CHECK ((hash = sha256(data)))') OR
    (conname='work_transition_chunks_v1_data_check' AND contype='c' AND pg_get_constraintdef(oid)='CHECK (((octet_length(data) >= 1) AND (octet_length(data) <= 65536)))') OR
    (conname='work_transition_chunks_v1_pkey' AND contype='p' AND pg_get_constraintdef(oid)='PRIMARY KEY (hash)')))=3
 AND (SELECT count(*) FROM pg_trigger WHERE tgrelid=s.oid AND NOT tgisinternal)=1
 AND (SELECT count(*) FROM pg_trigger WHERE tgrelid=s.oid AND NOT tgisinternal AND tgname='immutable_chunks' AND tgenabled='O'
      AND pg_get_triggerdef(oid)='CREATE TRIGGER immutable_chunks BEFORE DELETE OR UPDATE ON proof_indexer.work_transition_chunks_v1 FOR EACH ROW EXECUTE FUNCTION proof_indexer.reject_work_transition_archive_mutation_v1()')=1
 AND NOT EXISTS(SELECT 1 FROM pg_rewrite WHERE ev_class=s.oid)
 AND NOT EXISTS(SELECT 1 FROM pg_inherits WHERE inhrelid=s.oid OR inhparent=s.oid)
 AND NOT EXISTS(SELECT 1 FROM pg_index WHERE indrelid=s.oid AND (NOT indisvalid OR NOT indisready OR NOT indislive)) AS contract_valid,
 jsonb_build_object(
  'relation',jsonb_build_array(s.relname,s.relkind,s.relpersistence,s.amname,s.relowner::text,s.relacl,s.reloptions,s.relrowsecurity,s.relforcerowsecurity),
  'columns',(SELECT jsonb_agg(jsonb_build_array(a.attname,format_type(a.atttypid,a.atttypmod),a.attnotnull,a.attstorage,a.attcompression,pg_get_expr(d.adbin,d.adrelid)) ORDER BY a.attnum)
             FROM pg_attribute a LEFT JOIN pg_attrdef d ON d.adrelid=a.attrelid AND d.adnum=a.attnum WHERE a.attrelid=s.oid AND a.attnum>0 AND NOT a.attisdropped),
  'constraints',(SELECT jsonb_agg(jsonb_build_array(conname,contype,convalidated,pg_get_constraintdef(oid)) ORDER BY conname) FROM pg_constraint WHERE conrelid=s.oid),
  'indexes',(SELECT jsonb_agg(pg_get_indexdef(indexrelid) ORDER BY indexrelid) FROM pg_index WHERE indrelid=s.oid),
  'triggers',(SELECT jsonb_agg(jsonb_build_array(tgname,tgenabled,pg_get_triggerdef(oid)) ORDER BY tgname) FROM pg_trigger WHERE tgrelid=s.oid AND NOT tgisinternal),
  'immutability',(SELECT jsonb_build_array(p.oid::text,p.proowner::text,p.prosecdef,p.proconfig,p.proacl,pg_get_functiondef(p.oid)) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
                  WHERE n.nspname='proof_indexer' AND p.proname='reject_work_transition_archive_mutation_v1' AND p.pronargs=0)
 ) AS contract,
 jsonb_build_object(
  'relations',(SELECT jsonb_agg(jsonb_build_array(c.oid::text,pg_relation_filenode(c.oid)::text,c.relowner::text,c.relnamespace::text,c.reltablespace::text,c.reltoastrelid::text,c.relacl) ORDER BY c.oid) FROM pg_class c WHERE c.oid IN (SELECT oid FROM members)),
  'attributes',(SELECT jsonb_agg(jsonb_build_array(a.attrelid::text,a.attnum::text,a.xmin::text,a.ctid::text) ORDER BY a.attrelid,a.attnum) FROM pg_attribute a WHERE a.attrelid IN (SELECT oid FROM members) AND a.attnum>0 AND NOT a.attisdropped),
  'constraints',(SELECT jsonb_agg(jsonb_build_array(c.oid::text,c.xmin::text,c.ctid::text) ORDER BY c.oid) FROM pg_constraint c WHERE c.conrelid IN (SELECT oid FROM members)),
  'triggers',(SELECT jsonb_agg(jsonb_build_array(t.oid::text,t.xmin::text,t.ctid::text) ORDER BY t.oid) FROM pg_trigger t WHERE t.tgrelid IN (SELECT oid FROM members)),
  'indexes',(SELECT jsonb_agg(jsonb_build_array(i.indexrelid::text,i.xmin::text,i.ctid::text) ORDER BY i.indexrelid) FROM pg_index i WHERE i.indrelid IN (SELECT oid FROM members)),
  'immutability',(SELECT jsonb_build_array(p.oid::text,p.xmin::text,p.ctid::text) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='proof_indexer' AND p.proname='reject_work_transition_archive_mutation_v1' AND p.pronargs=0),
  'owner',(SELECT jsonb_build_array(r.oid::text,r.xmin::text,r.ctid::text,r.rolsuper,r.rolcreaterole,r.rolcreatedb,r.rolreplication,r.rolbypassrls) FROM pg_authid r WHERE r.oid=s.relowner),
  'namespace',(SELECT jsonb_build_array(n.oid::text,n.xmin::text,n.ctid::text,n.nspowner::text,n.nspacl) FROM pg_namespace n WHERE n.oid=s.relnamespace)
 ) AS versions FROM selected s
)
SELECT tableoid,relfilenode,xid_epoch,contract_valid,
 encode(sha256(convert_to(contract::text,'UTF8')),'hex') AS storage_contract_sha256,
 encode(sha256(convert_to(versions::text,'UTF8')),'hex') AS catalog_sha256 FROM body
