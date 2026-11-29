import { readFileSync } from "node:fs";
import { decodeSegmentedQualification, isSegmentedQualification } from "./qualification-segments.mjs";
import { applyPublicationRows, publicationSqlForRows, stagePublicationInput } from "./publication-input.mjs";
import { importDetachedChunks } from "./offlock/session-adoption.mjs";
import { MAX_AMO_NATIVE_BYTES, MAX_AMO_RAW_BYTES, validAmoQualificationSize, validAmoReplaySpan } from "./limits.mjs";
import { isDeepStrictEqual as equal } from "node:util";
import {
  NATIVE_TRANSITION_STORAGE_BASELINE_SHA256, NATIVE_TRANSITION_STORAGE_EXPANDED_SHA256,
  nativeTransitionStorageContractSql,
} from "../../server/db/native-transition-storage.mjs";
import { normalizeExpandedLiquidityPins } from "../../server/work-amo-expanded-liquidity.mjs";
import { DECLARATION_PINS } from "./qualify.mjs";
import { MAX_GOVERNED_ROWS_PER_BLOCK, GOVERNED_RELATIONAL_BINDINGS_SQL, verifyGovernedRelationalBindings } from "./relations.mjs";
import { assertReplayMaterializationOnly, replayEventSetCommitment } from "./records.mjs";
import { RESOURCE_LIMITS } from "../work-batch-replay/preflight.mjs";
import {
  WORK_AMO_V5_EVENT_SET_COMMITMENT_MODEL, workAmoV5CanonicalPayloadCommitment,
} from "../../server/work-amo-v5.mjs";
import { nativeFunctionDefinitions, sha256, stableJson, supersessions } from "./storage.mjs";

const sql = name => readFileSync(new URL(name, import.meta.url), "utf8");
const extension = sql("./extension.sql");
const publication = sql("./publish.sql");
const detachedPublication = sql("./offlock/adopt-native-chunks.sql");
const declaration = normalizeExpandedLiquidityPins(DECLARATION_PINS);
const first = DECLARATION_PINS.blockHeight + 1;
const hash = value => typeof value === "string" && /^[0-9a-f]{64}$/u.test(value);
const gitHash = value => typeof value === "string" && /^[0-9a-f]{40}$/u.test(value);
const bounded = (n, limit) => Number.isSafeInteger(n) && n > 0 && n <= limit;
const nonnegative = value => Number.isSafeInteger(value) && value >= 0;

function requireEvidence(valid, message) {
  if (!valid) throw new Error("AMO replay publication: " + message);
}

function checkProjectionPatch(patch) {
  const allowed = ["transferBatches", "transfers"];
  const witness = v => v?.model === "canonical-work-amo-raw-transition-chain-sha256-v1" &&
    hash(v.sha256) && bounded(v.payloadBytes, 999_999_999) &&
    equal(Object.keys(v).sort(), ["model", "payloadBytes", "sha256"]);
  requireEvidence(patch && typeof patch === "object" && !Array.isArray(patch) &&
    Object.keys(patch).length > 0 && Object.keys(patch).every(k => allowed.includes(k)), "invalid projection patch collections");
  for (const edits of Object.values(patch)) {
    requireEvidence(Array.isArray(edits) && bounded(edits.length,MAX_GOVERNED_ROWS_PER_BLOCK), "invalid projection patch count");
    let prior = -1;
    for (const edit of edits) {
      requireEvidence(Array.isArray(edit) && edit.length === 3 && nonnegative(edit[0]) && edit[0] > prior &&
        edit[0] < 2147483647 && witness(edit[1]) && witness(edit[2]) && edit[1].sha256 !== edit[2].sha256,
        "invalid projection patch witness or offset");
      prior = edit[0];
    }
  }
}

function checkOccupiedEvidence(b, sparse) {
  const counts = b.protocolCounts;
  requireEvidence(counts && equal(Object.keys(counts).sort(),
    ["eventCount","protocolRecordCount","rawProtocolCandidateCount","transactionCount"]) &&
    Object.values(counts).every(nonnegative) &&
    counts.protocolRecordCount <= RESOURCE_LIMITS.maxOrdinaryRecords &&
    counts.transactionCount <= counts.protocolRecordCount &&
    counts.protocolRecordCount <= counts.rawProtocolCandidateCount &&
    counts.rawProtocolCandidateCount <= MAX_GOVERNED_ROWS_PER_BLOCK && counts.eventCount >= counts.protocolRecordCount && counts.eventCount <= MAX_GOVERNED_ROWS_PER_BLOCK,
    "invalid protocol counts");
  const relations = verifyGovernedRelationalBindings(b.relationalBindings);
  const old = b.oldEventSetCommitment, next = b.newEventSetCommitment;
  requireEvidence(old?.model === WORK_AMO_V5_EVENT_SET_COMMITMENT_MODEL && hash(old.sha256) &&
    old.eventCount === counts.eventCount && bounded(old.payloadBytes, 128 * 1024 ** 2) &&
    hash(next?.sha256) && equal(old,{model:old.model,sha256:old.sha256,payloadBytes:old.payloadBytes,eventCount:counts.eventCount}) &&
    equal({...old,sha256:next.sha256},next), "event-set seal changed outside its digest");
  const replacement = b.replacementFields;
  const expected = {expandedLiquidity:declaration, transitionChainCommitment:b.newTransitionChainCommitment};
  if (Object.hasOwn(b,"projectionPatch")) {
    requireEvidence(sparse, "projection patch needs governed v3");
    checkProjectionPatch(b.projectionPatch);
  }
  if (replacement && Object.hasOwn(replacement,"closingWorkProjection")) {
    requireEvidence(!sparse, "full closing projection is not allowed in governed v3");
    requireEvidence(replacement.closingWorkProjection && typeof replacement.closingWorkProjection === "object" &&
      !Array.isArray(replacement.closingWorkProjection), "invalid closing projection");
    expected.closingWorkProjection = replacement.closingWorkProjection;
  }
  if (counts.protocolRecordCount === 0) {
    requireEvidence(Object.values(counts).every(n => n === 0) && relations.recordCount === 0 &&
      relations.eventCount === 0 && equal(old,next), "empty block contains unexpected evidence");
  } else {
    requireEvidence(Array.isArray(replacement?.replayRecords) && replacement.replayRecords.length === counts.eventCount &&
      Array.isArray(replacement.traces) && replacement.traces.length === counts.protocolRecordCount + counts.transactionCount,
      "occupied replay evidence missing");
    requireEvidence(equal(replayEventSetCommitment(replacement.replayRecords),next), "new replay event-set digest differs");
    Object.assign(expected, {replayRecords:replacement.replayRecords, traces:replacement.traces,
      replayDescriptorCommitment:workAmoV5CanonicalPayloadCommitment(replacement.replayRecords), eventSetCommitment:next});
  }
  requireEvidence(equal(replacement,expected), "unexpected economic or protocol field change");
}

export function readQualification(bytes, expected) {
  requireEvidence(Buffer.isBuffer(bytes) || typeof bytes === "string" || bytes instanceof Uint8Array, "qualification bytes required");
  const size = typeof bytes === "string" ? Buffer.byteLength(bytes) : bytes.byteLength;
  requireEvidence(validAmoQualificationSize(size) && hash(expected), "qualification digest or size differs");
  const raw = Buffer.isBuffer(bytes) && !(bytes.buffer instanceof SharedArrayBuffer) ? bytes : Buffer.from(bytes);
  requireEvidence(sha256(raw) === expected, "qualification digest or size differs");
  const segmented = isSegmentedQualification(raw);
  const q = segmented ? decodeSegmentedQualification(raw) : JSON.parse(raw.toString("utf8"));
  if (segmented) {
    const stockFields = ["format","qualified","declaration","anchor","tip","sourceBinding","blocks","databaseIdentity","revalidatedPrefix"];
    requireEvidence(Object.keys(q).every(key => stockFields.includes(key)), "unexpected segmented stock qualification header");
  }
  const sparse = q.format === "work-amo-expanded-liquidity-replay-qualification-v3";
  requireEvidence((sparse || q.format === "work-amo-expanded-liquidity-replay-qualification-v2") && q.qualified === true,
    "governed v2 qualification required (or compact v3)");
  requireEvidence(equal(q.declaration, declaration) && q.anchor?.height === first - 1 && q.anchor.hash === declaration.blockHash &&
    hash(q.anchor.oldNativeSha256) && hash(q.anchor.currentMainRowSha256), "declaration or anchor differs");
  requireEvidence(Array.isArray(q.blocks) && validAmoReplaySpan(q.blocks.length) && q.tip?.height === first + q.blocks.length - 1 &&
    q.blocks.at(-1).hash === q.tip.hash, "incomplete suffix");
  requireEvidence(typeof q.databaseIdentity?.databaseName === "string" && q.databaseIdentity.databaseName.length > 0 &&
    typeof q.databaseIdentity.systemIdentifier === "string" && /^[1-9][0-9]{0,19}$/u.test(q.databaseIdentity.systemIdentifier) &&
    bounded(q.databaseIdentity.port,65535) && q.databaseIdentity.unixSocketDirectories === "/var/run/postgresql" &&
    typeof q.databaseIdentity.postmasterStartedUs === "string" && /^\d+(?:\.0+)?$/u.test(q.databaseIdentity.postmasterStartedUs), "database identity missing");
  const s = q.sourceBinding;
  requireEvidence(gitHash(s?.sourceCommit) && gitHash(s.sourceTree) && hash(s.baselineSourceSha256) &&
    hash(s.candidateSourceSha256) && s.baselineSourceSha256 !== s.candidateSourceSha256 && hash(s.dependencySha256), "source identity missing");
  let parent = q.anchor.hash, oldTotal = 0, newTotal = 0, rawTotal = 0, recordTotal = 0;
  for (const [i, b] of q.blocks.entries()) {
    requireEvidence(b.height === first + i && hash(b.hash) && b.previousBlockHash === parent &&
      hash(b.currentMainRowSha256) && hash(b.rawBlockSha256) && hash(b.oldPayloadCommitment) && hash(b.newPayloadCommitment) &&
      hash(b.oldNativeSha256) && hash(b.newNativeSha256) && b.oldNativeSha256 !== b.newNativeSha256 &&
      bounded(b.oldNativeBytes, 128 * 1024 ** 2) && bounded(b.newNativeBytes, 128 * 1024 ** 2) &&
      bounded(b.rawBlockBytes, 4_000_000), "invalid qualified block");
    checkOccupiedEvidence(b,sparse);
    recordTotal += b.protocolCounts.protocolRecordCount;
    for (const chain of [b.oldTransitionChainCommitment,b.newTransitionChainCommitment]) {
      requireEvidence(chain?.model === "canonical-work-amo-raw-transition-chain-sha256-v1" && hash(chain.sha256) &&
        Number.isSafeInteger(chain.payloadBytes) && chain.payloadBytes > 0, "invalid transition commitment");
    }
    requireEvidence(b.oldTransitionChainCommitment.sha256 !== b.newTransitionChainCommitment.sha256, "unchanged transition chain");
    oldTotal += b.oldNativeBytes; newTotal += b.newNativeBytes; rawTotal += b.rawBlockBytes;
    parent = b.hash;
  }
  requireEvidence(Math.max(oldTotal,newTotal) <= MAX_AMO_NATIVE_BYTES && rawTotal <= MAX_AMO_RAW_BYTES &&
    recordTotal <= RESOURCE_LIMITS.maxOrdinaryRecords, "suffix resource budget exceeded");
  return q;
}

async function one(client, query, params) {
  const result = await client.query(query, params);
  requireEvidence(result.rows.length === 1, "missing or ambiguous database evidence");
  return result.rows[0];
}
async function catalogDigest(client) {
  const row = await one(client, "SELECT " + nativeTransitionStorageContractSql() + " AS catalog");
  return sha256(stableJson(row.catalog));
}

export class RehearsalRolledBackError extends Error {
  constructor(cause) {
    super(cause.message, {cause});
    this.name = "RehearsalRolledBackError";
  }
}

async function requireTip(q, readTip, allowLater) {
  const tip = await readTip();
  requireEvidence(equal(tip,q.tip) || (allowLater && Number.isSafeInteger(tip?.height) && tip.height > q.tip.height && hash(tip.hash)),
    "Core/index tip differs");
}

// PostgreSQL 16 has a per-statement timeout. Rehearsal also needs one budget across all
// statements and external evidence reads while it holds production writer-exclusion locks.
export const DEFAULT_NATIVE_PUBLICATION_BUDGET_MS = 1_200_000;
export const APPROVED_MAINTENANCE_PUBLICATION_BUDGET_MS = 4_500_000;
export function rehearsalWindow(client, now = () => performance.now(), budgetMs = DEFAULT_NATIVE_PUBLICATION_BUDGET_MS) {
  requireEvidence([DEFAULT_NATIVE_PUBLICATION_BUDGET_MS, APPROVED_MAINTENANCE_PUBLICATION_BUDGET_MS].includes(budgetMs),
    "unreviewed native publication budget");
  const deadline = now() + budgetMs;
  function remaining() {
    const ms = Math.floor(deadline - now());
    requireEvidence(ms > 0, "rollback-only rehearsal deadline exceeded");
    return ms;
  }
  async function arm() {
    // PostgreSQL releases the locks even if the supervisor stalls during external Core/source checks.
    await client.query("SELECT pg_catalog.set_config('statement_timeout',$1,true), pg_catalog.set_config('idle_in_transaction_session_timeout',$1,true)",
      [String(remaining()) + "ms"]);
    remaining();
  }
  return {
    remaining,
    arm,
    client: {
      async query(sql, params) {
        await arm();
        const result = await client.query(sql, params);
        remaining();
        return result;
      },
    },
  };
}

async function chainFence(q, readTip, readCanonicalHash, verifySource, allowLater, checkTime = () => {}) {
  // Refuse a stale qualification before reading the entire range. Recheck after the expensive reads.
  await requireTip(q, readTip, allowLater);
  checkTime();
  requireEvidence(await verifySource(q.sourceBinding, checkTime) === true, "loaded source/dependency binding changed");
  function* canonicalRange() { yield q.anchor; yield* q.blocks; }
  for (const b of canonicalRange()) {
    checkTime();
    requireEvidence(await readCanonicalHash(b.height) === b.hash, "Core canonical range changed");
  }
  await requireTip(q, readTip, allowLater);
}

async function indexFence(client, q, allowLater) {
  const db = await one(client, `SELECT current_database() AS "databaseName", system_identifier::text AS "systemIdentifier",
    current_setting('port')::integer AS port, current_setting('unix_socket_directories') AS "unixSocketDirectories",
    (extract(epoch FROM pg_postmaster_start_time())*1000000)::numeric::text AS "postmasterStartedUs" FROM pg_control_system()`);
  requireEvidence(equal(db,q.databaseIdentity), "wrong database identity");
  const tip = await one(client, `SELECT
    (SELECT max(height) FROM proof_indexer.blocks WHERE canonical AND network='livenet') AS blocks,
    (SELECT max(block_height) FROM proof_indexer.work_amo_block_transitions WHERE network='livenet') AS seals,
    NOT EXISTS(SELECT 1 FROM proof_indexer.meta WHERE key='canonical:fault' AND value IS DISTINCT FROM 'null'::jsonb) AS healthy`);
  requireEvidence(tip.healthy && tip.blocks === tip.seals && (allowLater ? tip.seals >= q.tip.height : tip.seals === q.tip.height), "canonical checkpoint drift");
  const a = await one(client, `SELECT encode(sha256(jsonb_send(to_jsonb(t))),'hex') AS main,
    t.payload#>>'{__powNativeStorage,sha256}' AS native FROM proof_indexer.work_amo_block_transitions t
    JOIN proof_indexer.blocks b ON b.network=t.network AND b.height=t.block_height AND b.block_hash=t.block_hash AND b.canonical
    WHERE t.network='livenet' AND t.block_height=$1 AND t.block_hash=$2`, [q.anchor.height,q.anchor.hash]);
  requireEvidence(a.main === q.anchor.currentMainRowSha256 && a.native === q.anchor.oldNativeSha256, "native anchor changed");
  for (const b of q.blocks) {
    const scalar = await one(client, `SELECT t.protocol_record_count AS "protocolRecordCount",
      t.raw_protocol_candidate_count AS "rawProtocolCandidateCount", t.transaction_count AS "transactionCount",
      t.event_count AS "eventCount" FROM proof_indexer.work_amo_block_transitions t
      JOIN proof_indexer.blocks b ON b.network=t.network AND b.height=t.block_height AND b.block_hash=t.block_hash AND b.canonical
      WHERE t.network='livenet' AND t.block_height=$1 AND t.block_hash=$2`, [b.height,b.hash]);
    requireEvidence(equal(scalar,b.protocolCounts), "qualified native counts differ at " + b.height);
    await checkRelationalRows(client,b);
    if (b.protocolCounts.protocolRecordCount > 0) {
      // The immutable archive stays the baseline even after the current pointer is exchanged.
      // Check the whole frame in PostgreSQL and return just the fields required to reconstruct both chains.
      const { original } = await one(client,`WITH archived AS MATERIALIZED (
        SELECT proof_indexer.reconstruct_work_transition_payload_v1(payload) AS body
        FROM proof_indexer.work_transition_archive_v1 WHERE network='livenet' AND block_height=$1 AND block_hash=$2
          AND payload->>'sha256'=$3 AND (payload->>'bytes')::integer=$4)
        SELECT (SELECT jsonb_object_agg(k,body->k) FROM unnest(ARRAY[
          'blockDescriptorCommitment','blockDescriptorModel','blockHash','blockHeight','blockTransactionCount',
          'previousBlockHash','protocolRecordCount','transactionCount','openingStateCommitment','inceptionHMinusOneWitness',
          'expandedLiquidity','workBatchV1','workMailBatchV1','workAmoV6','workAmoV8','closingStateCommitment',
          'transitionChainCommitment','replayDescriptorCommitment','replayRecords','traces']) AS fields(k) WHERE body ? k)
          || jsonb_build_object('closingSufficientState',(SELECT jsonb_object_agg(k,body->'closingSufficientState'->k)
            FROM unnest(ARRAY['genericTokenStateCommitment','idStateCommitment','tokenStateCommitment']) AS closing(k)))
          AS original FROM archived
        WHERE encode(sha256(jsonb_send(body)),'hex')=$3 AND octet_length(jsonb_send(body))=$4`,
        [b.height,b.hash,b.oldNativeSha256,b.oldNativeBytes]);
      requireEvidence(equal(replayEventSetCommitment(original.replayRecords),b.oldEventSetCommitment) &&
        equal(workAmoV5CanonicalPayloadCommitment(original.replayRecords),original.replayDescriptorCommitment),
        "original descriptor or event set differs at " + b.height);
      assertReplayMaterializationOnly(original,b.replacementFields);
    }
  }
}

async function checkRelationalRows(client,b) {
  const actual = await one(client,GOVERNED_RELATIONAL_BINDINGS_SQL,[b.height,b.hash]);
  requireEvidence(equal(verifyGovernedRelationalBindings(actual),b.relationalBindings), "qualified relational rows differ at " + b.height);
}

export async function verifyPublication(client, q, qualificationSha, manifestSha) {
  const high = (await one(client, "SELECT max(block_height) AS h FROM proof_indexer.work_transition_archive_v1 WHERE network='livenet'")).h;
  for (const b of q.blocks) {
    const r = await one(client, `SELECT d.qualification_sha256=$3 AND d.manifest_sha256=$4
        AND d.source_commit=$5 AND d.source_tree=$6 AND d.through_height=$7 AND d.through_hash=$8
        AND CASE WHEN $21::boolean THEN
              d.replacement_fields-'closingWorkProjection'=$9::jsonb AND d.replacement_fields ? 'closingWorkProjection'
            ELSE d.replacement_fields=$9::jsonb END
        AND d.relational_bindings=$10::jsonb
        AND encode(sha256(jsonb_send(d.old_main)),'hex')=$11 AS provenance,
      to_jsonb(t)-ARRAY['payload','event_set_sha256']=d.old_main-ARRAY['payload','event_set_sha256']
        AND d.old_main->>'event_set_sha256'=$17 AND t.event_set_sha256=$18
        AND original->'eventSetCommitment'=$19::jsonb AND corrected->'eventSetCommitment'=$20::jsonb
        AND t.payload#>>'{__powNativeStorage,sha256}'=$12
        AND d.new_manifest->>'sha256'=$12 AND d.old_archive_sha256=$13
        AND a.payload->>'sha256'=$13 AS pointers,
      original=proof_indexer.read_work_transition_payload_v1(t.network,t.block_height,t.block_hash,d.old_main->'payload')
        AND corrected=proof_indexer.read_work_transition_payload_v1(t.network,t.block_height,t.block_hash,t.payload)
        AND corrected=original||d.replacement_fields
        AND encode(sha256(old_wire),'hex')=$13 AND encode(sha256(new_wire),'hex')=$12
        AND octet_length(old_wire)=$14 AND octet_length(new_wire)=$15 AS frames,
      t.block_height<$16 OR EXISTS(SELECT 1 FROM proof_indexer.work_transition_hot_slots_v1 s
        WHERE s.network=t.network AND s.slot=mod(t.block_height,128) AND s.block_height=t.block_height AND s.block_hash=t.block_hash
         AND s.payload_sha256=$12 AND s.payload=corrected) AS hot
      FROM proof_indexer.work_amo_block_transitions t JOIN ${supersessions} d USING(network,block_height,block_hash)
      JOIN proof_indexer.work_transition_archive_v1 a USING(network,block_height,block_hash)
      -- Keep these single-row projections separate so PostgreSQL computes each frame and wire encoding once per block.
      CROSS JOIN LATERAL (SELECT proof_indexer.reconstruct_work_transition_payload_v1(a.payload) AS original,
        proof_indexer.reconstruct_work_transition_payload_v1(d.new_manifest) AS corrected OFFSET 0) native
      CROSS JOIN LATERAL (SELECT jsonb_send(original) AS old_wire, jsonb_send(corrected) AS new_wire OFFSET 0) wire
      WHERE t.network='livenet' AND t.block_height=$1 AND t.block_hash=$2`,
      [b.height,b.hash,qualificationSha,manifestSha,q.sourceBinding.sourceCommit,q.sourceBinding.sourceTree,
        q.tip.height,q.tip.hash,JSON.stringify(b.replacementFields),JSON.stringify(b.relationalBindings),b.currentMainRowSha256,
        b.newNativeSha256,b.oldNativeSha256,b.oldNativeBytes,b.newNativeBytes,high-127,
        b.oldEventSetCommitment.sha256,b.newEventSetCommitment.sha256,JSON.stringify(b.oldEventSetCommitment),
        JSON.stringify(b.newEventSetCommitment),Object.hasOwn(b,"projectionPatch")]);
    requireEvidence(r.provenance && r.pointers && r.frames && r.hot, "persistent publication evidence differs at " + b.height);
    await checkRelationalRows(client,b);
  }
}

// Receives a dedicated session, a byte-pinned qualified receipt, independent
// Core/source probes, and an explicit mode. Never enables writers or programs services.
export async function publishExpandedLiquidityReplay({client, qualificationBytes, qualificationSha256,
  readTip, readCanonicalHash, verifySource, mode, databaseIdentity, readLockedCoreTip, readLockedIndexTip, maintenanceBudgetMs, maintenanceDeadlineMs, detachedPlan }) {
  requireEvidence(["rehearse","publish","verify"].includes(mode), "explicit publication mode required");
  const q = readQualification(qualificationBytes,qualificationSha256);
  if (databaseIdentity) requireEvidence(equal(databaseIdentity,q.databaseIdentity), "requested database differs from qualification");
  // No production CLI route is attached unless its separately reviewed
  // on-host caller authenticates custody, the qualified checkpoint, and the writer gate.
  const detached = detachedPlan !== undefined;
  if (detached) {
    requireEvidence(detachedPlan && detachedPlan.kind === "detached-native-chunks-v1" &&
      detachedPlan.source?.detachedReadOnly === true && detachedPlan.source.qualificationSha256 === qualificationSha256 &&
      hash(detachedPlan.source.sourceManifestSha256) && detachedPlan.source.sourceManifestSha256 === q.sourceBinding.sourceManifestSha256 &&
      detachedPlan.source.databaseIdentitySha256 === sha256(stableJson(q.databaseIdentity) + "\n") &&
      typeof detachedPlan.preflight === "function" &&
      (mode === "verify" ? detachedPlan.readFrame === undefined && detachedPlan.guard === undefined :
        typeof detachedPlan.readFrame === "function" && typeof detachedPlan.guard === "function" &&
        typeof readLockedCoreTip === "function" && typeof readLockedIndexTip === "function" &&
        maintenanceBudgetMs === APPROVED_MAINTENANCE_PUBLICATION_BUDGET_MS),
      "exact detached plan required");
    requireEvidence(await detachedPlan.preflight(q,mode) === true,"detached independent custody preflight failed");
  }
  const publicationSql = publicationSqlForRows(detached ? detachedPublication : publication, q.blocks);
  const manifestSha = sha256(stableJson({
    format: "work-amo-expanded-liquidity-native-publication-v2", qualificationSha256,
    extensionSha256: sha256(extension), functionSqlSha256: sha256(nativeFunctionDefinitions.join("\n")),
    ...(detached ? {operation:"detached-native-chunks-v1"} : {}),
    publicationSqlSha256: sha256(publicationSql), catalog: NATIVE_TRANSITION_STORAGE_EXPANDED_SHA256,
  }));
  await chainFence(q,readTip,readCanonicalHash,verifySource,mode === "verify");
  const fixedPrefix = mode !== "verify" && (readLockedCoreTip !== undefined || readLockedIndexTip !== undefined);
  requireEvidence(!fixedPrefix || (typeof readLockedCoreTip === "function" && typeof readLockedIndexTip === "function"),
    "both independently observed locked checkpoint readers are required");
  requireEvidence(maintenanceBudgetMs === undefined || (fixedPrefix && ["publish","rehearse"].includes(mode) &&
    maintenanceBudgetMs === APPROVED_MAINTENANCE_PUBLICATION_BUDGET_MS && Number.isSafeInteger(maintenanceDeadlineMs) &&
    Date.now()+maintenanceBudgetMs <= maintenanceDeadlineMs), "maintenance requires locked native execution with a full remaining budget");
  const window = mode === "rehearse" || maintenanceBudgetMs !== undefined
    ? rehearsalWindow(client, undefined, maintenanceBudgetMs) : null;
  const transaction = window?.client ?? client;
  await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE" + (mode === "verify" ? " READ ONLY" : ""));
  let commitDispatched = false, transactionClosed = false;
  try {
    await transaction.query("SET LOCAL search_path=pg_catalog,pg_temp");
    await transaction.query("SET LOCAL TIME ZONE 'UTC'");
    await transaction.query("SET LOCAL lock_timeout='5s'");
    if (!window) await transaction.query("SET LOCAL statement_timeout='1200s'");
    if (mode !== "verify") {
      await transaction.query("SELECT pg_advisory_xact_lock(190725,977230)");
      await transaction.query(`LOCK TABLE proof_indexer.work_amo_block_transitions, proof_indexer.blocks, proof_indexer.meta,
        proof_indexer.events, proof_indexer.transactions, proof_indexer.op_returns, proof_indexer.work_transition_archive_v1,
        proof_indexer.work_transition_hot_slots_v1, proof_indexer.work_transition_chunks_v1 IN SHARE ROW EXCLUSIVE MODE`);
      if (fixedPrefix) requireEvidence(equal(await readLockedIndexTip(transaction),q.tip), "index advanced before writer exclusion");
    }
    await indexFence(transaction,q,mode === "verify");
    const catalog = await catalogDigest(transaction);
    const exists = await one(transaction,"SELECT to_regclass($1)::text AS name",[supersessions]);
    const already = catalog === NATIVE_TRANSITION_STORAGE_EXPANDED_SHA256;
    if (already) {
      requireEvidence(mode !== "rehearse", "cannot rehearse an already published replacement");
      requireEvidence(exists.name === supersessions, "missing immutable publication table");
    } else {
      requireEvidence(mode !== "verify" && catalog === NATIVE_TRANSITION_STORAGE_BASELINE_SHA256 && !exists.name, "unexpected native storage predecessor");
      await transaction.query(extension);
      for (const definition of nativeFunctionDefinitions) await transaction.query(definition);
      requireEvidence(await catalogDigest(transaction) === NATIVE_TRANSITION_STORAGE_EXPANDED_SHA256, "installed native catalog differs");
      await stagePublicationInput(transaction,q,qualificationSha256,manifestSha);
      if (detached) {
        const admitted = await importDetachedChunks({client:transaction,qualified:q,source:detachedPlan.source,
          readFrame:detachedPlan.readFrame,guard:async tip=>equal(tip,q.tip) &&
            equal(await readLockedIndexTip(transaction),q.tip) && await detachedPlan.guard(tip)===true});
        requireEvidence(admitted.complete && admitted.frames===q.blocks.length && !admitted.publicationAuthority,
          "detached chunk admission incomplete");
      }
      await applyPublicationRows(transaction,q,publicationSql);
    }
    await verifyPublication(transaction,q,qualificationSha256,manifestSha);
    if (window) await window.arm();
    // Allow ordinary Core advancement only after exact writer exclusion; never
    // allow the indexed checkpoint or the fully verified Core prefix to change.
    if (fixedPrefix) requireEvidence(equal(await readLockedIndexTip(transaction),q.tip), "locked index prefix changed");
    await chainFence(q,fixedPrefix ? readLockedCoreTip : readTip,readCanonicalHash,verifySource,
      mode === "verify" || fixedPrefix,window?.remaining);
    requireEvidence(await catalogDigest(transaction) === NATIVE_TRANSITION_STORAGE_EXPANDED_SHA256, "final native catalog differs");
    if (fixedPrefix) {
      requireEvidence(equal(await readLockedIndexTip(transaction),q.tip), "locked index prefix changed");
      await requireTip(q,readLockedCoreTip,true);
      requireEvidence(await readCanonicalHash(q.tip.height) === q.tip.hash, "qualified Core prefix changed");
    }
    window?.remaining();
    commitDispatched = mode === "publish" && !already;
    await client.query(mode === "rehearse" ? "ROLLBACK" : "COMMIT");
    transactionClosed = true;
    if (mode === "rehearse") {
      await requireTip(q, fixedPrefix ? readLockedCoreTip : readTip, fixedPrefix);
      if (fixedPrefix) requireEvidence(await readCanonicalHash(q.tip.height) === q.tip.hash, "qualified Core prefix changed after rollback");
      window.remaining();
    }
    return { format: "work-amo-expanded-liquidity-native-publication-result-v1", mode, qualificationSha256,
      manifestSha256:manifestSha, tip:q.tip, blocks:q.blocks.length, committed:mode !== "rehearse", alreadyPublished:already };
  } catch (error) {
    if (commitDispatched) throw new Error("AMO replay COMMIT outcome uncertain; verify the exact qualification on a fresh session", {cause:error});
    if (!transactionClosed) {
      try {
        await client.query("ROLLBACK");
        transactionClosed = true;
      } catch {
        // A lost connection cannot acknowledge rollback. Keep its outcome unverified.
      }
    }
    if (mode === "rehearse" && transactionClosed) throw new RehearsalRolledBackError(error);
    throw error;
  }
}
