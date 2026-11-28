-- Per-block source and evidence are inputs from the hash-bound read-only qualification.
-- The old main pointer is immutable. Exchange only that pointer in the transaction;
-- keep its original row and the immutable archive/chunks. The ordinary native insert
-- trigger handles the corrected row and future idempotent retries.
DO $publish$
DECLARE
  request record;
  q jsonb;
  b jsonb;
  old_row proof_indexer.work_amo_block_transitions%ROWTYPE;
  revised_row proof_indexer.work_amo_block_transitions%ROWTYPE;
  archived jsonb;
  original jsonb;
  original_wire bytea;
  incumbent_lookup_required boolean;
  corrected jsonb;
  replacement jsonb;
  patch jsonb;
  projection jsonb;
  field text;
  witness_key text;
  patched_items jsonb;
  matched bigint;
  correct_before boolean;
  raw bytea;
  chunk bytea;
  digest bytea;
  parts jsonb;
  frame jsonb;
  n integer;
  changed integer;
BEGIN
  SELECT * INTO STRICT request FROM pg_temp.expanded_replay_input;
  q:=request.qualification;
  FOR b IN SELECT value FROM jsonb_array_elements(q->'blocks') LOOP
    SELECT * INTO STRICT old_row FROM proof_indexer.work_amo_block_transitions
      WHERE network='livenet' AND block_height=(b->>'height')::integer AND block_hash=b->>'hash';
    SELECT payload INTO STRICT archived FROM proof_indexer.work_transition_archive_v1
      WHERE network=old_row.network AND block_height=old_row.block_height AND block_hash=old_row.block_hash;
    original:=proof_indexer.reconstruct_work_transition_payload_v1(archived);
    original_wire:=jsonb_send(original);
    -- The exact pinned storage functions read this immutable archive for cold
    -- rows unless a matching alternate manifest or hot-slot witness exists.
    -- Check both lookup families and always use the full reader if either can
    -- select a different value. Otherwise re-use the exact reconstructed bytes.
    incumbent_lookup_required:=EXISTS(
      SELECT 1 FROM proof_indexer.work_amo_expanded_liquidity_supersessions_v1 d
      WHERE d.network=old_row.network AND d.block_height=old_row.block_height AND d.block_hash=old_row.block_hash
        AND d.new_manifest->>'sha256'=archived->>'sha256'
    ) OR EXISTS(
      SELECT 1 FROM proof_indexer.work_batch_transition_supersessions_v1 d
      WHERE d.network=old_row.network AND d.block_height=old_row.block_height AND d.block_hash=old_row.block_hash
        AND d.new_manifest->>'sha256'=archived->>'sha256'
    ) OR EXISTS(
      SELECT 1 FROM proof_indexer.work_transition_hot_slots_v1 h
      WHERE h.network=old_row.network AND h.slot=mod(old_row.block_height,128)
        AND h.block_height=old_row.block_height AND h.block_hash=old_row.block_hash
        AND h.payload_sha256=archived->>'sha256'
    );
    IF encode(sha256(jsonb_send(to_jsonb(old_row))),'hex') IS DISTINCT FROM b->>'currentMainRowSha256'
      OR old_row.previous_block_hash IS DISTINCT FROM b->>'previousBlockHash'
      OR jsonb_build_object('protocolRecordCount',old_row.protocol_record_count,
                            'rawProtocolCandidateCount',old_row.raw_protocol_candidate_count,
                            'transactionCount',old_row.transaction_count,
                            'eventCount',old_row.event_count) IS DISTINCT FROM b->'protocolCounts'
      OR old_row.event_set_sha256 IS DISTINCT FROM b#>>'{oldEventSetCommitment,sha256}'
      OR original->'eventSetCommitment' IS DISTINCT FROM b->'oldEventSetCommitment'
      OR (old_row.complete AND old_row.block_atomic AND old_row.fee_once AND old_row.invalid_zero) IS NOT TRUE
      OR original ? 'expandedLiquidity' OR original->'transitionChainCommitment' IS DISTINCT FROM b->'oldTransitionChainCommitment'
      OR archived->>'sha256' IS DISTINCT FROM b->>'oldNativeSha256'
      OR encode(sha256(original_wire),'hex') IS DISTINCT FROM b->>'oldNativeSha256'
      OR octet_length(original_wire) IS DISTINCT FROM (b->>'oldNativeBytes')::integer
      OR old_row.payload#>>'{__powNativeStorage,model}' IS DISTINCT FROM 'proof-indexer-native-transition-chunks-v1'
      OR old_row.payload#>>'{__powNativeStorage,sha256}' IS DISTINCT FROM archived->>'sha256'
      OR proof_indexer.work_transition_metadata_v1(original) IS DISTINCT FROM old_row.payload-'__powNativeStorage'
      OR (CASE WHEN incumbent_lookup_required THEN
        proof_indexer.read_work_transition_payload_v1('livenet',old_row.block_height,old_row.block_hash,old_row.payload) IS DISTINCT FROM original
          ELSE false END)
    THEN RAISE EXCEPTION 'Qualified original native transition differs at %',old_row.block_height; END IF;
    replacement:=b->'replacementFields';
    IF b ? 'projectionPatch' THEN
      patch:=b->'projectionPatch';
      projection:=original->'closingWorkProjection';
      IF (q->>'format'='work-amo-expanded-liquidity-replay-qualification-v3'
          AND jsonb_typeof(patch)='object' AND patch <> '{}'::jsonb
          AND patch-ARRAY['transferBatches','transfers']='{}'::jsonb
          AND jsonb_typeof(projection)='object' AND NOT (replacement ? 'closingWorkProjection')) IS NOT TRUE
      THEN RAISE EXCEPTION 'Invalid compact projection witness'; END IF;
      FOREACH field IN ARRAY ARRAY['transferBatches','transfers'] LOOP
        IF NOT patch ? field THEN CONTINUE; END IF;
        IF jsonb_typeof(projection->field) IS DISTINCT FROM 'array'
           OR jsonb_typeof(patch->field) IS DISTINCT FROM 'array'
        THEN RAISE EXCEPTION 'Invalid compact projection collection'; END IF;
        witness_key:=CASE field WHEN 'transferBatches' THEN 'transitionChainCommitmentAfter' ELSE 'parentTransitionChainCommitmentAfter' END;
        SELECT jsonb_agg(CASE WHEN edits.edit IS NULL THEN original_items.item ELSE
            jsonb_set(original_items.item,ARRAY[witness_key],edits.edit->2,false) END ORDER BY original_items.slot),
          count(edits.edit), bool_and(CASE WHEN edits.edit IS NULL THEN true ELSE
            (jsonb_typeof(edits.edit)='array' AND jsonb_array_length(edits.edit)=3
             AND original_items.item->witness_key=edits.edit->1 AND edits.edit->1<>edits.edit->2) IS TRUE END)
          INTO patched_items,matched,correct_before
        FROM jsonb_array_elements(projection->field) WITH ORDINALITY AS original_items(item,slot)
        LEFT JOIN jsonb_array_elements(patch->field) AS edits(edit)
          ON (edits.edit->>0)::integer=original_items.slot-1;
        IF (matched>0 AND matched=jsonb_array_length(patch->field) AND correct_before AND
            jsonb_array_length(patched_items)=jsonb_array_length(projection->field)) IS NOT TRUE
        THEN RAISE EXCEPTION 'Compact projection offset or prior witness differs at %',old_row.block_height; END IF;
        projection:=jsonb_set(projection,ARRAY[field],patched_items,false);
      END LOOP;
      replacement:=replacement||jsonb_build_object('closingWorkProjection',projection);
    END IF;
    corrected:=original||replacement;
    raw:=jsonb_send(corrected);
    IF corrected->'eventSetCommitment' IS DISTINCT FROM b->'newEventSetCommitment'
      OR encode(sha256(raw),'hex') IS DISTINCT FROM b->>'newNativeSha256'
      OR octet_length(raw) IS DISTINCT FROM (b->>'newNativeBytes')::integer
    THEN RAISE EXCEPTION 'Qualified corrected native transition differs at %',old_row.block_height; END IF;
    parts:='[]'::jsonb;
    FOR n IN 0..((octet_length(raw)-1)/65536) LOOP
      chunk:=substring(raw FROM n*65536+1 FOR 65536);
      digest:=sha256(chunk);
      INSERT INTO proof_indexer.work_transition_chunks_v1(hash,data) VALUES(digest,chunk) ON CONFLICT DO NOTHING;
      IF NOT EXISTS(SELECT 1 FROM proof_indexer.work_transition_chunks_v1 WHERE hash=digest AND data=chunk)
      THEN RAISE EXCEPTION 'Native chunk collision'; END IF;
      parts:=parts||jsonb_build_array(encode(digest,'hex'));
    END LOOP;
    frame:=jsonb_build_object('model','audit31-native-jsonb-chunks-v1','sha256',b->>'newNativeSha256','bytes',octet_length(raw),'parts',parts);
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
