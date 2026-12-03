/** Fixed historical measurement only. No CLI, writer admission, receipt or persistence. */
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {isDeepStrictEqual as equal} from "node:util";
import {exactTip} from "../work-batch-activation/probe.mjs";
import {nativeTransitionStorageContractReady, nativeTransitionStorageContractSql} from "../../server/db/native-transition-storage.mjs";
import {DECLARATION_PINS, MAX_CATCH_UP_MILLISECONDS, measureExpandedLiquidityReplay, prepareExpandedLiquidityNative, continueExpandedLiquidityNative} from "./qualify.mjs";
import {AMO_REPLAY_POLICY, amoLogicalBytesFit, MAX_AMO_QUALIFICATION_BYTES, MAX_AMO_NATIVE_READ_BYTES} from "./limits.mjs";
import {readQualification} from "./publish.mjs";
import {readNativePreparation} from "./native-preparation.mjs";
import {captureGeneration,verifyGeneration,verifyGenerationHot} from "./physical-generation.mjs";
import {HEADER, physicalFrame, SUFFIX_CENSUS_SQL, nativeSuffixCensusReady, plannedTip,
  readDatabaseIdentity, readIndexTip, replayEvidence, verifyOriginalRange} from "./preflight.mjs";

const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const hash = value => typeof value === "string" && /^[a-f0-9]{64}$/u.test(value);
const anchor = DECLARATION_PINS.blockHeight;
const MAX_OBSERVED_ADVANCE = 256;
const one = async (client, sql, args = []) => {
  const result = await client.query(sql, args);
  assert.equal(result.rows.length, 1, "one sizing evidence row required");
  return result.rows[0];
};
function header(value) {
  assert(value && Number.isSafeInteger(value.height) && value.height >= anchor && hash(value.hash), "invalid historical boundary header");
  return {height: value.height, hash: value.hash};
}
export const HISTORICAL_RANGE_SQL = `SELECT b.height,b.block_hash,b.previous_block_hash,
  (t.complete IS TRUE AND a.block_hash=b.block_hash) IS TRUE AS available
  FROM proof_indexer.blocks b
  LEFT JOIN proof_indexer.work_amo_block_transitions t ON (t.network,t.block_height,t.block_hash)=(b.network,b.height,b.block_hash)
  LEFT JOIN proof_indexer.work_transition_archive_v1 a ON (a.network,a.block_height,a.block_hash)=(b.network,b.height,b.block_hash)
  WHERE b.network='livenet' AND b.canonical AND b.height BETWEEN $1 AND $2 ORDER BY b.height LIMIT ${AMO_REPLAY_POLICY.maxReplayBlocks + MAX_OBSERVED_ADVANCE + 1}`;

export function sizingTotals(rows) {
  const total = [0, 0, 0, 0];
  for (const row of rows) {
    total[0]++;
    for (const [i, name] of ["oldNativeBytes", "newNativeBytes", "rawBlockBytes"].entries()) {
      assert(Number.isSafeInteger(row[name]) && row[name] > 0, "invalid sizing byte count");
      total[i + 1] += row[name];
      assert(Number.isSafeInteger(total[i + 1]), "sizing count overflow");
    }
  }
  return total;
}

// The origin digest and administrative readback are independently inspected inputs.
// This accepts the retained 975-frame e60 evidence without making its height/hash
// the only possible prefix. The report never turns a sizing result into authority.
export function authenticateSizingPrefix({prefixBytes, prefixSha256, originBytes, originSha256, readback, authoritySha256}) {
  assert(Buffer.isBuffer(originBytes) && originBytes.length <= 65536 && hash(originSha256) && sha(originBytes) === originSha256,
    "sizing prefix origin digest differs");
  const origin = JSON.parse(originBytes);
  assert(origin.format === "e60-historical-978192-prefix-comparison-v1" && origin.publicationAuthority === false &&
    origin.physicalAdmission === false && hash(authoritySha256), "uninspected sizing prefix origin");
  const r = readback?.result;
  assert(readback?.format === "pow-amo-private-split-terminal-readback-v2" && readback.publicationAuthority === false &&
    readback.receiptSha256 === origin.resultSha256 && equal(readback.replayTerminal, origin.replayTerminal) &&
    r && sha(Buffer.from(JSON.stringify(r) + "\n")) === origin.resultSha256 && r.publicationAuthority === false &&
    r.authoritySha256 === authoritySha256 && r.invocationId === origin.replayInvocationId &&
    r.planSha256 === origin.planSha256 && r.qualificationSha256 === origin.qualificationSha256 &&
    equal(r.tip, origin.closingReplayTip), "sizing prefix successful terminal/readback differs");
  assert(Buffer.isBuffer(prefixBytes) && prefixBytes.length <= MAX_AMO_QUALIFICATION_BYTES && hash(prefixSha256) &&
    prefixSha256 === r.qualificationSha256 && sha(prefixBytes) === prefixSha256, "sizing prefix qualification digest differs");
  const q = readQualification(prefixBytes, prefixSha256);
  assert(equal(q.tip, r.tip) && equal(q.sourceBinding, r.sourceBinding) && equal(q.databaseIdentity, r.databaseIdentity) &&
    q.blocks.length === r.frames, "sizing prefix result scope differs");
  const counters = sizingTotals(q.blocks);
  assert(counters[0] === q.tip.height - anchor && amoLogicalBytesFit(...counters.slice(1)), "sizing prefix budget differs");
  return {qualification: q, counters, resultSha256: origin.resultSha256, qualificationSha256: prefixSha256};
}

// Observation is separate from the replay stop: advancing heads are reported,
// never returned to the replay engine as a pretend current tip.
export function historicalSizingBoundary(selected, sample) {
  const stop = Object.freeze(plannedTip(selected?.height, selected?.hash));
  let core = stop, index = stop;
  return async (rows = []) => {
    assert(Array.isArray(rows) && rows.length <= AMO_REPLAY_POLICY.maxContinuationBlocks + 1, "historical window exceeds bound");
    const points = [stop, index, ...rows.map(header)];
    const current = await sample(structuredClone(points), {...core});
    const nextCore = header(current.core), nextIndex = header(current.index);
    assert(nextCore.height >= core.height && nextIndex.height >= index.height && nextCore.height >= nextIndex.height &&
      nextIndex.height - stop.height <= MAX_OBSERVED_ADVANCE && nextCore.height - nextIndex.height <= MAX_OBSERVED_ADVANCE,
    "historical observation regressed or exceeded advance bound");
    for (const p of [...points, nextIndex]) {
      assert(p.height <= nextIndex.height && current.pg.get(p.height) === p.hash && current.chain.get(p.height) === p.hash,
        "historical selected stop or observed index changed canonical branch");
    }
    for (const p of [core, nextCore]) assert.equal(current.chain.get(p.height), p.hash, "observed Core head changed canonical branch");
    core = nextCore; index = nextIndex;
    return {selected: {...stop}, observedCore: {...core}, observedIndex: {...index}, publicationAuthority: false};
  };
}

export function historicalSizingSample({peer, rpc, readPeer, databaseIdentity, selected, checkSource, checkDeadline}) {
  return async (points, previousCore) => {
    checkDeadline(); await checkSource();
    await peer.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    try {
      assert.equal((await one(peer, "SHOW transaction_isolation")).transaction_isolation, "repeatable read");
      assert.equal((await one(peer, "SHOW transaction_read_only")).transaction_read_only, "on");
      assert(equal(await readDatabaseIdentity(peer, readPeer), databaseIdentity), "historical peer database identity changed");
      const index = await readIndexTip(peer), live = exactTip(await rpc("getblockchaininfo", []));
      const core = {height: live.height, hash: live.blockHash};
      assert(index.height >= selected.height && index.height - selected.height <= MAX_OBSERVED_ADVANCE &&
        core.height >= index.height && core.height - index.height <= MAX_OBSERVED_ADVANCE, "historical peer head outside bound");
      const {rows} = await peer.query(HISTORICAL_RANGE_SQL, [anchor, index.height]);
      assert.equal(rows.length, index.height - anchor + 1, "historical canonical range incomplete");
      const pg = new Map();
      for (const [i, row] of rows.entries()) {
        assert(row.height === anchor + i && hash(row.block_hash) && (!i || row.previous_block_hash === rows[i - 1].block_hash),
          "historical canonical range disconnected");
        if (row.height <= selected.height) assert.equal(row.available, true, "historical archive or transition missing");
        pg.set(row.height, row.block_hash);
      }
      assert(pg.get(anchor) === DECLARATION_PINS.blockHash && pg.get(selected.height) === selected.hash && pg.get(index.height) === index.hash,
        "historical canonical range endpoints differ");
      const chain = new Map();
      for (const height of new Set([...points.map(p => p.height), index.height, previousCore.height, core.height])) {
        checkDeadline(); chain.set(height, await rpc("getblockhash", [height]));
      }
      await checkSource(); checkDeadline();
      return {index, core, pg, chain};
    } finally { await peer.query("ROLLBACK"); }
  };
}

// The caller owns two already authenticated, zero-spill, read-only sessions and
// the retained engine manifest. sizingSource verifies the independently pinned
// current sizing/core/broker dependency closure; it is not a source relabelling.
export async function measureHistoricalSizing(options) {
  return historicalReplay(options, false);
}
// The private preparation entry is separate from counters-only public sizing.
// Its boolean is lexical, never a caller-selected authority or output option.
export async function prepareHistoricalNativeReplay({preparationSource, ...options}) {
  return historicalReplay({...options, sizingSource: preparationSource}, true);
}
export async function continueHistoricalNativeReplay({preparationSource, ...options}) {
  return historicalReplay({...options, sizingSource: preparationSource}, true, true);
}
async function historicalReplay({client, freshClient, readPeer, rpc, sources, selected, prefix,
  readPrefixReadback, sizingSource, onProgress, nativePrefixReader, nativePreparationReader}, privatePreparation, continuation = false) {
  assert(continuation || nativePreparationReader === undefined,"private continuation requires its separate fixed entry");
  const stop = Object.freeze(plannedTip(selected?.height, selected?.hash));
  assert(client !== freshClient && client?.sizingOnly === true && freshClient?.sizingOnly === true,
    "independent sizing-only database sessions required");
  assert(hash(sizingSource?.sha256) && typeof sizingSource.verify === "function", "independently pinned sizing source closure required");
  const sizingSourceSha256 = sizingSource.sha256;
  const expectedSource = structuredClone(sources.binding);
  assert(onProgress === undefined || typeof onProgress === "function", "invalid sizing progress observer");
  const started = performance.now(), deadline = started + MAX_CATCH_UP_MILLISECONDS;
  const checkDeadline = () => assert(performance.now() <= deadline, "historical sizing time budget exceeded");
  const checkSource = async () => {
    checkDeadline();
    assert(equal(await sources.readBinding(), expectedSource) && await sizingSource.verify() === sizingSourceSha256,
      "historical engine or sizing source changed");
  };
  await checkSource();
  let inspected, privatePrefixBridge;
  async function inspectNativePrefix() {
    assert(typeof nativePrefixReader === "function", "protected native prefix reader required");
    const opened = await nativePrefixReader();
    const q = readQualification(opened.prefixBytes, opened.prefixSha256);
    assert(q.tip.height < stop.height, "private prefix must precede selected boundary");
    if (!equal(q.sourceBinding, expectedSource)) {
      assert(typeof opened.verifyPrefixSource === "function" && await opened.verifyPrefixSource(q, expectedSource) === true,
        "private prefix source successor unverified");
    }
    return {qualification: q, counters: sizingTotals(q.blocks), qualificationSha256: opened.prefixSha256,
      bridge: opened.verifyPrefixSource};
  }
  async function inspectPreparation() {
    assert(continuation && typeof nativePreparationReader === "function","actual previous private producer reader required");
    const opened=await nativePreparationReader(),p=readNativePreparation(opened.preparationBytes,opened.preparationSha256);
    assert(p.format==="work-amo-private-native-preparation-v2" && equal(p.sourceBinding,expectedSource) &&
      p.selected.height<stop.height && stop.height-p.selected.height<=AMO_REPLAY_POLICY.maxContinuationBlocks && hash(opened.resultSha256) &&
      typeof opened.verify==="function" && await opened.verify(p,expectedSource)===true,"actual same-source private generation or finite continuation differs");
    return {preparation:p,counters:p.counters,preparationSha256:opened.preparationSha256,resultSha256:opened.resultSha256};
  }
  if (continuation) {
    assert(privatePreparation && prefix===undefined && readPrefixReadback===undefined && nativePrefixReader===undefined,"mixed private continuation origin");
    inspected=await inspectPreparation();
  } else if (privatePreparation && nativePrefixReader !== undefined) {
    assert(prefix === undefined && readPrefixReadback === undefined, "private native prefix cannot mix sizing origin inputs");
    inspected = await inspectNativePrefix(); privatePrefixBridge = inspected.bridge;
  } else if (prefix !== undefined) {
    assert(typeof readPrefixReadback === "function", "protected sizing prefix readback required");
    inspected = authenticateSizingPrefix({...prefix, readback: await readPrefixReadback()});
    assert(inspected.qualification.tip.height < stop.height && equal(inspected.qualification.sourceBinding, expectedSource),
      "sizing prefix engine source or selected stop differs");
  }
  const databaseIdentity = await readDatabaseIdentity(client, readPeer);
  assert(equal(await readDatabaseIdentity(freshClient, readPeer), databaseIdentity), "sizing database peers differ");
  if (inspected) assert(equal((inspected.preparation??inspected.qualification).databaseIdentity, databaseIdentity), "sizing prefix database differs");
  let physicalBytes = 0, physicalFrames = 0, decodedReadBytes = 0, lastHeader, physicalPhase = "replay", physicalThrough = anchor;
  const progress = async (phase, height, replayHeight = null) => {
    checkDeadline();
    if (onProgress) await onProgress({phase, selectedHeight: stop.height, verifiedThrough: height, replayHeight,
      physicalVerifiedFrames: physicalFrames, physicalVerificationBytes: physicalBytes, decodedReadBytes,
      elapsedMilliseconds: Math.floor(performance.now() - started), publicationAuthority: false});
    checkDeadline();
  };
  const physicalBound = AMO_REPLAY_POLICY.maxNativeBytes +
    (Math.ceil(AMO_REPLAY_POLICY.maxReplayBlocks / AMO_REPLAY_POLICY.maxContinuationBlocks) + 2 + (continuation ? 256 : privatePreparation ? 128 : 0)) * AMO_REPLAY_POLICY.maxNativeFrameBytes;
  const counted = {query: async (sql, args = []) => {
    checkDeadline(); const result = await client.query(sql, args);
    if (sql === HEADER) lastHeader = {args: [...args], row: result.rows[0]};
    if (sql === physicalFrame) {
      assert(lastHeader && equal(lastHeader.args, args.slice(0, 2)) && result.rows[0]?.verified === true,
        "physical sizing verification failed");
      const bytes = Number(lastHeader.row.native_bytes);
      assert(Number.isSafeInteger(bytes) && bytes > 0 && bytes <= AMO_REPLAY_POLICY.maxNativeFrameBytes);
      physicalBytes += bytes; physicalFrames++; physicalThrough = Math.max(physicalThrough,args[0]);
      assert(physicalBytes <= physicalBound, "physical sizing read-work exceeded bound");
      if (physicalFrames % 16 === 0) await progress(physicalPhase, args[0]);
    }
    checkDeadline(); return result;
  }};
  await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  try {
    assert.equal((await one(client, "SHOW transaction_isolation")).transaction_isolation, "repeatable read");
    assert.equal((await one(client, "SHOW transaction_read_only")).transaction_read_only, "on");
    const contract = await one(client, "SELECT " + nativeTransitionStorageContractSql() + " AS contract");
    assert(nativeTransitionStorageContractReady(contract.contract), "historical native storage contract unavailable");
    const snapshotHead = await readIndexTip(client);
    assert(snapshotHead.height >= stop.height, "historical selected stop absent from replay snapshot");
    const boundary = historicalSizingBoundary(stop, historicalSizingSample({peer: freshClient, rpc, readPeer,
      databaseIdentity, selected: stop, checkSource, checkDeadline}));
    await boundary([snapshotHead]);
    const census = await one(client, SUFFIX_CENSUS_SQL, [anchor, stop.height]);
    assert(nativeSuffixCensusReady(census, stop.height - anchor), "historical incumbent census exceeds bound");
    const ports = replayEvidence({client: counted, freshClient, rpc});
    const {readTip: _liveTip, readTransition, ...historicalPorts} = ports;
    async function verify(range, replayDeadline, phase) {
      physicalPhase = phase;
      await progress(phase + "-start", range.anchor.height);
      checkDeadline(); replayDeadline(); await checkSource();
      assert(equal(await readDatabaseIdentity(client, readPeer), databaseIdentity) && equal(await readIndexTip(client), snapshotHead),
        "historical replay snapshot changed");
      await verifyOriginalRange(counted, range, () => {checkDeadline(); replayDeadline();});
      assert(equal(await readDatabaseIdentity(freshClient, readPeer), databaseIdentity), "historical verification peer changed");
      await progress(phase + "-complete", range.blocks.at(-1)?.height ?? range.anchor.height);
      return true;
    }
    async function verifyPrepared(p,b,d,phase) {
      d();await checkSource();const opened=await inspectPreparation();
      assert(opened.preparationSha256===inspected.preparationSha256 && opened.resultSha256===inspected.resultSha256 &&
        equal(p.sourceBinding,b) && equal(p.databaseIdentity,databaseIdentity),"actual previous native preparation changed");
      if(phase==="opening") {
        await verifyGeneration(client,p.physicalGeneration,{rows:p.nativeRows,anchor:p.anchorEvidence,sourceBinding:b,databaseIdentity,checkDeadline});
        const hot=await verifyGenerationHot(client,checkDeadline);physicalBytes+=hot.nativeBytes;physicalFrames+=hot.frames;
        assert(physicalBytes<=physicalBound,"private continuation generation read-work exceeded bound");
      }
      d();return true;
    }
    const replay = continuation ? continueExpandedLiquidityNative : privatePreparation ? prepareExpandedLiquidityNative : measureExpandedLiquidityReplay;
    const result = await replay({...historicalPorts, tip: stop, sources,
      onReplayProgress: ({phase,height}) => progress(phase,physicalThrough,height),
      readTransition: async (...args) => {
        const row = await readTransition(...args); decodedReadBytes += Number(row.native_bytes);
        assert(decodedReadBytes <= MAX_AMO_NATIVE_READ_BYTES, "historical decoded read-work exceeded bound"); return row;
      },
      prefixReceipt: inspected?.qualification,
      nativePreparationPrefix: inspected?.preparation,
      verifyNativePreparation: continuation ? verifyPrepared : undefined,
      verifyPrefixSource: privatePreparation ? privatePrefixBridge : undefined,
      verifyPrefix: (range, deadline) => verify(range, deadline, "prefix"),
      verifyWindow: (range, deadline) => verify(range, deadline, "window"),
      readHistoricalBoundary: async rows => {
        // snapshotHead is checked independently without increasing a 16-row
        // replay group's observation bound (the sample always checks its index).
        const observation = await boundary(rows);
        assert(await ports.readCanonicalHash(snapshotHead.height) === snapshotHead.hash, "historical replay snapshot forked");
        return observation;
      }});
    assert(result.qualified === false && result.publicationAuthority === false && equal(privatePreparation ? result.selected : result.tip, stop) &&
      result.counters[0] === stop.height - anchor && result.counters[1] === Number(census.native_bytes) &&
      amoLogicalBytesFit(...result.counters.slice(1)), "historical measured totals differ");
    if (inspected) {
      const closing = continuation ? await inspectPreparation() : privatePreparation && nativePrefixReader !== undefined ? await inspectNativePrefix() :
        authenticateSizingPrefix({...prefix, readback: await readPrefixReadback()});
      assert(equal(closing.counters, inspected.counters) && closing.resultSha256 === inspected.resultSha256 &&
        closing.qualificationSha256 === inspected.qualificationSha256 && closing.preparationSha256 === inspected.preparationSha256,
        "historical prefix readback changed during sizing");
      assert(result.counters.every((n, i) => n >= inspected.counters[i]), "historical cumulative counter regressed");
    }
    let physicalGeneration;
    if (privatePreparation) {
      const proofArgs = {rows:result.nativeRows,anchor:result.anchorEvidence,sourceBinding:expectedSource,databaseIdentity,checkDeadline};
      await progress("generation-capture",stop.height);
      physicalGeneration = await captureGeneration(client,proofArgs);
      await freshClient.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
      try {
        assert(equal(await readDatabaseIdentity(freshClient,readPeer),databaseIdentity),"generation peer database changed");
        await verifyGeneration(freshClient,physicalGeneration,proofArgs);
        const hot = await verifyGenerationHot(freshClient,checkDeadline);
        assert(hot.frames === 128 && Number.isSafeInteger(hot.nativeBytes) && hot.nativeBytes > 0 &&
          hot.nativeBytes <= 128 * AMO_REPLAY_POLICY.maxNativeFrameBytes,"generation hot physical work differs");
        physicalBytes += hot.nativeBytes; physicalFrames += hot.frames;
        assert(physicalBytes <= physicalBound,"private physical generation read-work exceeded bound");
      } finally { await freshClient.query("ROLLBACK"); }
      await checkSource();
    }
    const observation = await boundary([snapshotHead]);
    await progress("complete", stop.height);
    await checkSource();
    const metadata = {selected: stop,
      observedCore: observation.observedCore, observedIndex: observation.observedIndex,
      frames: result.counters[0], oldBytes: result.counters[1], proposedBytes: result.counters[2], rawBytes: result.counters[3],
      prefix: continuation ? {kind:"private-native-generation",tip:inspected.preparation.selected,preparationSha256:inspected.preparationSha256,
        resultSha256:inspected.resultSha256,counters:inspected.counters} : inspected ? {tip: inspected.qualification.tip, qualificationSha256: inspected.qualificationSha256,
        resultSha256: inspected.resultSha256, counters: inspected.counters} : null,
      suffix: result.counters.map((n, i) => n - (inspected?.counters[i] ?? 0)),
      readWork: {decodedReadBytes, physicalVerificationBytes: physicalBytes, physicalVerifiedFrames: physicalFrames},
      sourceBinding: expectedSource, sizingSourceSha256, databaseIdentity,
      qualified: false, publicationAuthority: false, physicalCapacityVerified: false};
    if (privatePreparation) {
      const {sizingSourceSha256: _measurementSource, ...common} = metadata;
      return {...result, ...common, format:"work-amo-private-native-preparation-v2", physicalGeneration, preparationSourceSha256: sizingSourceSha256};
    }
    return {format: "work-amo-fixed-historical-sizing-v1", ...metadata};
  } finally { await client.query("ROLLBACK"); }
}
