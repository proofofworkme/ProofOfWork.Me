/** Fixed bounded read-only capacity catalog; no operational imports. */
import {readFileSync} from 'node:fs';
export const CHUNK_CATALOG_SQL=readFileSync(new URL('../native-admission/chunk-catalog.sql',import.meta.url),'utf8');
export const CAPACITY_CHUNKS_SQL=`WITH wanted AS MATERIALIZED (SELECT v->>0 AS hash,(v->>1)::integer AS bytes FROM jsonb_array_elements($1::jsonb) v)
 SELECT w.hash,w.bytes,c.tableoid::oid::text AS tableoid,c.xmin::text AS xmin,c.ctid::text AS ctid,
 octet_length(c.data)::integer AS actual_bytes FROM wanted w LEFT JOIN proof_indexer.work_transition_chunks_v1 c
 ON c.hash=decode(w.hash,'hex') ORDER BY w.hash`;
export const CAPACITY_METADATA_SQL=`WITH wanted AS MATERIALIZED (SELECT (v->>0)::integer AS height,v->>1 AS hash FROM jsonb_array_elements($1::jsonb) v),
 actual AS (SELECT t.block_height AS height,pg_column_size(to_jsonb(t)) AS bytes FROM wanted w
 JOIN proof_indexer.work_amo_block_transitions t ON t.network='livenet' AND t.block_height=w.height AND t.block_hash=w.hash
 JOIN proof_indexer.blocks b ON b.network=t.network AND b.height=t.block_height AND b.block_hash=t.block_hash AND b.canonical)
 SELECT jsonb_build_object('witnesses',(SELECT count(*) FROM actual),'distinctWitnesses',(SELECT count(DISTINCT height) FROM actual),
 'realOldMainJsonBytes',(SELECT sum(bytes) FROM actual WHERE height>977229),
 'settings',(SELECT jsonb_object_agg(name,setting) FROM pg_settings WHERE name IN ('archive_mode','checkpoint_completion_target','checkpoint_timeout',
 'data_checksums','full_page_writes','max_wal_size','min_wal_size','wal_compression','wal_keep_size','wal_log_hints','wal_segment_size')),
 'retainingSlots',(SELECT count(*) FROM pg_replication_slots WHERE restart_lsn IS NOT NULL),
 'walSenders',(SELECT count(*) FROM pg_stat_replication),
 'realPredecessorStoredBytes',(SELECT sum(pg_column_size(payload)) FROM proof_indexer.work_transition_hot_slots_v1 WHERE network='livenet'),
 'realPredecessorRows',(SELECT count(*) FROM proof_indexer.work_transition_hot_slots_v1 WHERE network='livenet'),
 'predecessorRows',(SELECT jsonb_agg(jsonb_build_array(s.slot,s.block_height,s.block_hash,s.payload_sha256,a.payload->>'sha256',
 (a.payload->>'bytes')::bigint,pg_column_size(s.payload)) ORDER BY s.slot)
 FROM proof_indexer.work_transition_hot_slots_v1 s JOIN proof_indexer.work_transition_archive_v1 a
 ON a.network=s.network AND a.block_height=s.block_height AND a.block_hash=s.block_hash WHERE s.network='livenet')) AS metadata`;
