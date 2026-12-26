// Bounded serve-while-refreshing for the non-fresh WORK and Marketplace
// summary responses. Display reads only: nothing here is admission evidence,
// and `fresh=1` reads never reach this module.
//
// A settled summary response may be answered again after its ordinary cache
// time while one refresh runs, only when all of the following hold:
//   - the response was built as an exact-tip, coherent, ready summary;
//   - it is younger than the age bound, counted from when it was built;
//   - the request's own canonical read gate is at the Core tip with a covering
//     summary snapshot, on the same block hash and height as the response;
//   - the gate still names the summary snapshot that was current at the build.
// Anything else falls through to the caller's existing wait-for-build path.

export const SUMMARY_SERVE_WHILE_REFRESHING_DEFAULT_MAX_AGE_MS = 60_000;
// A larger value would outlive the display's own refresh period.
export const SUMMARY_SERVE_WHILE_REFRESHING_CEILING_MS = 60_000;

const HASH = /^[0-9a-f]{64}$/u;

function height(value) {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : null;
}

function hash(value) {
  const text = typeof value === "string" ? value.toLowerCase() : "";
  return HASH.test(text) ? text : null;
}

function snapshotId(value) {
  return typeof value === "string" && value.length > 0 && value.length <= 128 ? value : null;
}

// Zero disables the behaviour. Unreadable or negative values disable it too,
// so a mistyped setting can only restore the wait-for-build path.
export function summaryServeWhileRefreshingMaxAgeMs(raw) {
  if (raw === undefined || raw === null || raw === "") {
    return SUMMARY_SERVE_WHILE_REFRESHING_DEFAULT_MAX_AGE_MS;
  }
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value <= 0) return 0;
  return Math.min(value, SUMMARY_SERVE_WHILE_REFRESHING_CEILING_MS);
}

// The gate's exact position, or null when the gate does not prove the index
// and its summary snapshot both sit on the current Core tip.
export function gateServeCheckpoint(gate) {
  if (!gate || gate.ok !== true || gate.atTip !== true || gate.summarySnapshotOk !== true) {
    return null;
  }
  const blockHash = hash(gate.storedHash);
  const blockHeight = height(gate.indexedThroughBlock);
  const snapshot = gate.summarySnapshot;
  if (
    !blockHash || !blockHeight ||
    hash(gate.canonicalHash) !== blockHash ||
    gate.tipHeight !== blockHeight ||
    !snapshot || typeof snapshot !== "object" ||
    hash(snapshot.blockHash) !== blockHash ||
    snapshot.indexedThroughBlock !== blockHeight
  ) {
    return null;
  }
  const gateSnapshotId = snapshotId(snapshot.snapshotId);
  return gateSnapshotId ? { blockHash, blockHeight, gateSnapshotId } : null;
}

// What a built response may later be matched on, or null when the response is
// not an exact-tip summary built under a gate on the same block.
export function builtSummaryServeCheckpoint(payload, gateAtBuild) {
  const provenance = payload?.provenance;
  if (
    !provenance || typeof provenance !== "object" ||
    provenance.served !== "exact-tip" ||
    provenance.ready !== true ||
    provenance.coherent !== true ||
    provenance.requested !== "stable"
  ) {
    return null;
  }
  const blockHash = hash(provenance.indexedThroughBlockHash);
  const blockHeight = height(provenance.indexedThroughBlock);
  const gate = gateServeCheckpoint(gateAtBuild);
  if (!blockHash || !blockHeight || !gate) return null;
  if (gate.blockHash !== blockHash || gate.blockHeight !== blockHeight) return null;
  if (hash(provenance.tipHash) !== blockHash || provenance.tipHeight !== blockHeight) return null;
  return { blockHash, blockHeight, gateSnapshotId: gate.gateSnapshotId };
}

export function canServeWhileRefreshing({ builtAtMs, checkpoint, gate, nowMs, maxAgeMs }) {
  if (!Number.isSafeInteger(maxAgeMs) || maxAgeMs <= 0) return false;
  if (!Number.isFinite(builtAtMs) || !Number.isFinite(nowMs)) return false;
  const ageMs = nowMs - builtAtMs;
  // A clock that moved backwards proves nothing about age.
  if (ageMs < 0 || ageMs >= maxAgeMs) return false;
  if (!checkpoint) return false;
  const current = gateServeCheckpoint(gate);
  return Boolean(current) &&
    current.blockHash === checkpoint.blockHash &&
    current.blockHeight === checkpoint.blockHeight &&
    current.gateSnapshotId === checkpoint.gateSnapshotId;
}
