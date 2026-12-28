// Post-deployment read-only check: the unfiltered stable Log page serves exactly
// the confirmed count its summary proves, whatever pending items did since.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { readSummary } from "./check-summary-preview-live.mjs";

export async function verifyLogPendingDrift(read = path => readSummary("log", path)) {
  // A new summary can be published between the two reads. Retry only that.
  for (let attempt = 0; attempt < 3; attempt++) {
    const summary = await read("/api/v1/log-summary?network=livenet&compact=1");
    const page = await read("/api/v1/log-history?network=livenet&limit=25");
    if (page.snapshotId !== summary.snapshotId) continue;
    const proof = summary.consistency.checks
      .find(check => check.name === "canonical-activity-count-matches-public-log");
    assert.equal(proof.ok, true);
    assert.equal(page.indexedThroughBlock, summary.indexedThroughBlock);
    assert.equal(page.indexedThroughBlockHash, summary.indexedThroughBlockHash);
    assert.equal(page.confirmedCount, proof.details.publicLogConfirmedActivityCount);
    assert.equal(page.snapshotTotalCount, proof.details.publicLogActivityCount);
    assert.equal(page.snapshotPendingCount, page.snapshotTotalCount - page.confirmedCount);
    assert.ok(Number.isSafeInteger(page.pendingCount) && page.pendingCount >= 0);
    assert.equal(page.totalCount, page.confirmedCount + page.pendingCount);
    return { snapshotId: page.snapshotId, height: page.indexedThroughBlock, confirmed: page.confirmedCount,
      pending: page.pendingCount, snapshotPending: page.snapshotPendingCount };
  }
  throw new Error("No stable Log summary for the pending check. Repeat at a stable checkpoint.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify({ ok: true, ...await verifyLogPendingDrift() }));
}
