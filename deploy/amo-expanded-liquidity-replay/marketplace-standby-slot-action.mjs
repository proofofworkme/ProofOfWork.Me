// Compile exact PostgreSQL slot SQL. No process, socket, or authority is opened here.
// A production caller must additionally bind protected operator intent, the OS lock,
// exact socket identity and authenticated outcome reconciliation.
const need=(v,m)=>{if(!v)throw new Error(m);};

export function standbySlotSql(plan,operation) {
  const {run,slot,systemId,timeline,dataDirectory,incumbent} = plan ?? {};
  need(typeof run==='string' && /^[a-f0-9]{12}_[a-f0-9]{16}$/.test(run) &&
    slot==='amo_'+run && /^[a-z][a-z0-9_]{0,62}$/.test(incumbent??'') &&
    incumbent!==slot && /^[1-9][0-9]{0,19}$/.test(systemId??'') &&
    Number.isSafeInteger(timeline) && timeline>0 && timeline<=0xffffffff &&
    typeof dataDirectory==='string' && /^\/[a-zA-Z0-9_/-]+$/.test(dataDirectory) &&
    dataDirectory.split('/').slice(1).every(Boolean), 'Invalid reviewed slot target');
  need(operation==='create' || operation==='drop','Unsupported slot action');
  const drop=operation==='drop';
  return `SET statement_timeout = '4s';
SET search_path = pg_catalog, pg_temp;
DO $amo$
BEGIN
  IF current_setting('server_version_num')::integer NOT BETWEEN 160000 AND 169999
     OR (SELECT system_identifier::text FROM pg_control_system()) <> '${systemId}'
     OR (SELECT timeline_id FROM pg_control_checkpoint()) <> ${timeline}
     OR current_setting('data_directory') <> '${dataDirectory}'
     OR inet_server_addr() IS NOT NULL OR pg_is_in_recovery()
     OR session_user <> current_user
  THEN RAISE EXCEPTION 'Wrong PostgreSQL slot target'; END IF;
  IF (SELECT count(*) FROM pg_replication_slots) <> ${drop?2:1}
     OR NOT EXISTS (SELECT FROM pg_replication_slots WHERE slot_name='${incumbent}'
                    AND slot_type='physical' AND NOT temporary AND NOT active)
  THEN RAISE EXCEPTION 'Incumbent replication slot inventory changed'; END IF;
  ${drop?`IF NOT EXISTS (SELECT FROM pg_replication_slots WHERE slot_name='${slot}'
                    AND slot_type='physical' AND NOT temporary AND NOT active)
  THEN RAISE EXCEPTION 'Exact persistent test slot is not inactive'; END IF;
  PERFORM pg_drop_replication_slot('${slot}');`:`IF EXISTS (SELECT FROM pg_replication_slots WHERE slot_name='${slot}')
  THEN RAISE EXCEPTION 'Test slot already exists'; END IF;
  PERFORM pg_create_physical_replication_slot('${slot}', true, false);`}
END $amo$;`;
}
