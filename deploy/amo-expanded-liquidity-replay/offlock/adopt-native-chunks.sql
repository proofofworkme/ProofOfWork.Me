-- Phase B: adopt a fully verified prepared prefix only inside the controller's original writer fence.
-- Keep the stock native trigger, immutable archive, and independent stock verification.
-- This body is not an entry point; do not dispatch it without separate custody, rollback,
-- same-tip and on-host acceptance checks.
DO $publish$
DECLARE
  request record;
  q jsonb;
  b jsonb;
  old_row proof_indexer.work_amo_block_transitions%ROWTYPE;
  revised_row proof_indexer.work_amo_block_transitions%ROWTYPE;
  supplied record;
  corrected jsonb;
  replacement jsonb;
  frame jsonb;
  changed int;
BEGIN
  SELECT * INTO STRICT request FROM pg_temp.expanded_replay_input;
  q:=request.qualification;
  IF (SELECT count(*) FROM pg_temp.prepared_native_rows)<>jsonb_array_length(q->'blocks')
  THEN RAISE EXCEPTION 'detached frame cardinality'; END IF;
  FOR b IN SELECT value FROM jsonb_array_elements(q->'blocks') LOOP
    SELECT * INTO STRICT supplied FROM pg_temp.prepared_native_rows WHERE h=(b->>'height')::int AND block=b->>'hash';
    SELECT * INTO STRICT old_row FROM proof_indexer.work_amo_block_transitions
      WHERE network='livenet' AND block_height=supplied.h AND block_hash=supplied.block;
    -- Read only the compact file-admission record. No full detached payload
    -- or duplicated predecessor row is trusted by this fenced statement.
    IF encode(sha256(jsonb_send(to_jsonb(old_row))),'hex') IS DISTINCT FROM b->>'currentMainRowSha256'
      OR old_row.payload#>>'{__powNativeStorage,sha256}' IS DISTINCT FROM b->>'oldNativeSha256'
      OR supplied.frame->>'sha256' IS DISTINCT FROM b->>'newNativeSha256'
      OR (supplied.frame->>'bytes')::int IS DISTINCT FROM (b->>'newNativeBytes')::int
    THEN RAISE EXCEPTION 'detached expected old pointer or witness differs'; END IF;
    frame:=supplied.frame;
    corrected:=proof_indexer.reconstruct_work_transition_payload_v1(frame);
    replacement:=b->'replacementFields';
    IF b ? 'projectionPatch' THEN
      IF jsonb_typeof(corrected->'closingWorkProjection') IS DISTINCT FROM 'object'
         OR replacement ? 'closingWorkProjection'
      THEN RAISE EXCEPTION 'detached projection differs'; END IF;
      replacement:=replacement||jsonb_build_object('closingWorkProjection',corrected->'closingWorkProjection');
    END IF;
    IF corrected->'eventSetCommitment' IS DISTINCT FROM b->'newEventSetCommitment'
    THEN RAISE EXCEPTION 'detached native event commitment differs'; END IF;
    INSERT INTO proof_indexer.work_amo_expanded_liquidity_supersessions_v1
      (network,block_height,block_hash,incident_txid,qualification_sha256,manifest_sha256,source_commit,source_tree,
       through_height,through_hash,old_main,old_archive_sha256,new_manifest,replacement_fields,relational_bindings)
    VALUES('livenet',old_row.block_height,old_row.block_hash,q#>>'{declaration,txid}',request.qualification_sha,request.manifest_sha,
      q#>>'{sourceBinding,sourceCommit}',q#>>'{sourceBinding,sourceTree}',(q#>>'{tip,height}')::integer,q#>>'{tip,hash}',
      to_jsonb(old_row),b->>'oldNativeSha256',frame,replacement,b->'relationalBindings');
    DELETE FROM proof_indexer.work_amo_block_transitions AS t WHERE network=old_row.network AND block_height=old_row.block_height
      AND block_hash=old_row.block_hash AND to_jsonb(t)=to_jsonb(old_row);
    GET DIAGNOSTICS changed=ROW_COUNT;
    IF changed<>1 THEN RAISE EXCEPTION 'Canonical pointer changed during publication'; END IF;
    -- Form the typed row once. Expanding an expression with .* can
    -- evaluate the full JSONB row expression separately for each column.
    revised_row:=old_row;
    revised_row.payload:=corrected;
    revised_row.event_set_sha256:=b#>>'{newEventSetCommitment,sha256}';
    INSERT INTO proof_indexer.work_amo_block_transitions SELECT (revised_row).*;
    IF old_row.block_height >= (SELECT max(block_height)-127 FROM proof_indexer.work_transition_archive_v1 WHERE network=old_row.network) THEN
      INSERT INTO proof_indexer.work_transition_hot_slots_v1(network,slot,block_height,block_hash,payload_sha256,payload)
      VALUES(old_row.network,mod(old_row.block_height,128),old_row.block_height,old_row.block_hash,b->>'newNativeSha256',corrected)
      ON CONFLICT(network,slot) DO UPDATE SET block_height=excluded.block_height,block_hash=excluded.block_hash,
        payload_sha256=excluded.payload_sha256,payload=excluded.payload;
    END IF;
  END LOOP;
END $publish$;
