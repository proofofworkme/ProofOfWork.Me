import {isSegmentedRows} from "./qualification-segments.mjs";

const apply = "pg_temp.apply_expanded_replay_row";
const legacyLoop = "  FOR b IN SELECT value FROM jsonb_array_elements(q->'blocks') LOOP";
const existing = "proof_indexer.work_amo_expanded_liquidity_supersessions_v1";
const qualifyRow = `  IF b IS NULL THEN
    IF p_ordinal IS DISTINCT FROM request.block_count OR
        (SELECT count(*) = request.block_count AND count(DISTINCT block_height) = request.block_count
          AND min(block_height) = 977230 AND max(block_height) = (q#>>'{tip,height}')::integer
          AND bool_or(block_height=(q#>>'{tip,height}')::integer AND block_hash=q#>>'{tip,hash}')
         FROM ${existing}
         WHERE network='livenet' AND qualification_sha256=request.qualification_sha AND manifest_sha256=request.manifest_sha) IS NOT TRUE
    THEN RAISE EXCEPTION 'segmented qualification incomplete'; END IF;
    RETURN request.block_count;
  END IF;
  IF (p_ordinal >= 0 AND p_ordinal < request.block_count
        AND request.block_count=(q#>>'{tip,height}')::integer-977229
        AND (b->>'height')::integer=977230+p_ordinal
        AND (p_ordinal<>0 OR b->>'previousBlockHash'=q#>>'{anchor,hash}')
        AND (p_ordinal<>request.block_count-1 OR b->>'hash'=q#>>'{tip,hash}')) IS NOT TRUE
    OR EXISTS (SELECT 1 FROM ${existing}
      WHERE network='livenet' AND block_height=977230+p_ordinal AND qualification_sha256=request.qualification_sha AND manifest_sha256=request.manifest_sha)
    OR (p_ordinal>0 AND NOT EXISTS (SELECT 1 FROM ${existing}
      WHERE network='livenet' AND block_height=977229+p_ordinal AND block_hash=b->>'previousBlockHash'
        AND qualification_sha256=request.qualification_sha AND manifest_sha256=request.manifest_sha))
  THEN RAISE EXCEPTION 'segmented qualification row or predecessor differs'; END IF;`;

function replaceOnce(sql, old, replacement) {
  const halves=sql.split(old);
  if (halves.length!==2) throw Error("Unrecognized native publication program");
  return halves[0]+replacement+halves[1];
}

// The effective per-row program is itself bound by the stock manifest's SQL digest.
// Keep the original block body intact in both normal and detached programs.
export function publicationSqlForRows(sql, blocks) {
  if (!isSegmentedRows(blocks)) return sql;
  let program=replaceOnce(sql,"DO $publish$\nDECLARE",
    `CREATE FUNCTION ${apply}(p_ordinal integer, b jsonb) RETURNS integer LANGUAGE plpgsql AS $publish$\nDECLARE`);
  program=replaceOnce(program,"  b jsonb;\n","");
  if (program.includes("FROM pg_temp.prepared_native_rows")) {
    program=replaceOnce(program,"IF (SELECT count(*) FROM pg_temp.prepared_native_rows)<>jsonb_array_length(q->'blocks')",
      "IF p_ordinal=0 AND (SELECT count(*) FROM pg_temp.prepared_native_rows)<>request.block_count");
  }
  program=replaceOnce(program,legacyLoop,qualifyRow);
  program=replaceOnce(program,"  END LOOP;\nEND $publish$;","  RETURN p_ordinal+1;\nEND;\n$publish$;");
  if (program.includes("q->'blocks'")) throw Error("Unbound publication row source");
  return program;
}

export async function stagePublicationInput(transaction, q, qualificationSha, manifestSha) {
  if (!isSegmentedRows(q.blocks)) {
    await transaction.query("CREATE TEMP TABLE expanded_replay_input(qualification jsonb, qualification_sha text, manifest_sha text) ON COMMIT DROP");
    await transaction.query("INSERT INTO pg_temp.expanded_replay_input VALUES ($1::jsonb,$2,$3)",[JSON.stringify(q),qualificationSha,manifestSha]);
    return;
  }
  const {blocks,...header}=q;
  await transaction.query("CREATE TEMP TABLE expanded_replay_input(qualification jsonb, qualification_sha text, manifest_sha text, block_count integer NOT NULL) ON COMMIT DROP");
  await transaction.query("INSERT INTO pg_temp.expanded_replay_input VALUES ($1::jsonb,$2,$3,$4)",[JSON.stringify(header),qualificationSha,manifestSha,blocks.length]);
}

export async function applyPublicationRows(transaction,q,publicationSql) {
  if (!isSegmentedRows(q.blocks)) {
    await transaction.query(publicationSql);
    return;
  }
  // No named prepared statement or staging relation retains the full qualification.
  // An error rolls the creation and all effects back in the enclosing stock transaction.
  await transaction.query(publicationSql);
  async function call(ordinal,body,expected) {
    const result=await transaction.query(`SELECT ${apply}($1::integer,$2::jsonb) AS applied`,[ordinal,body]);
    if (result.rows.length!==1 || result.rows[0].applied!==expected) throw Error("Native segmented publication acknowledgement differs");
  }
  for (const [ordinal,block] of q.blocks.entries()) {
    await call(ordinal,JSON.stringify(block),ordinal+1);
  }
  await call(q.blocks.length,null,q.blocks.length);
  await transaction.query(`DROP FUNCTION ${apply}(integer,jsonb)`);
}
