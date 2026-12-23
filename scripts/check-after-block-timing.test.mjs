import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createAfterBlockTiming } from "../server/wallet-read-observation.mjs";

const source = readFileSync(new URL("./backfill-proof-indexer.mjs", import.meta.url), "utf8");
const clock = (...times) => () => times.shift();

test("spans add up to the whole run and repeated spans accumulate", () => {
  const lines = [];
  const timing = createAfterBlockTiming({ now: clock(100, 300, 1300, 1400, 2400, 2500), observer: line => lines.push(line) });
  timing.mark("startup");
  timing.mark("block-read");
  timing.blockCommitted(10);
  timing.mark("block-read");
  timing.blockCommitted(11);
  timing.emit({ published: true });
  timing.emit();
  assert.deepEqual(lines, [{ event: "after-block-timing", height: 11, blocks: 2, published: true,
    spans: { startup: 100, "block-read": 300, "block-commit": 2000, finish: 100 }, totalMs: 2500 }]);
  assert.equal(Object.values(lines[0].spans).reduce((sum, value) => sum + value, 0), lines[0].totalMs);
});

test("an idle run logs nothing; a refused build logs one unpublished line", () => {
  const lines = [];
  const observer = line => lines.push(line);
  const idle = createAfterBlockTiming({ observer });
  idle.mark("repairs");
  idle.emit();
  assert.equal(lines.length, 0);
  const refused = createAfterBlockTiming({ observer });
  refused.mark("build");
  refused.emit();
  assert.deepEqual([lines.length, lines[0].height, lines[0].blocks, lines[0].published], [1, null, 0, false]);
});

test("unknown names are ignored, and a broken clock or logger never reaches the indexer", async () => {
  const lines = [];
  const timing = createAfterBlockTiming({ observer: line => lines.push(line) });
  timing.mark("private-address");
  timing.blockCommitted("not a height");
  timing.emit();
  assert.equal(JSON.stringify(lines).includes("private-address"), false);
  assert.equal(lines[0].height, null);
  const broken = createAfterBlockTiming({ now: () => { throw new Error("clock"); } });
  broken.mark("build");
  broken.blockCommitted(1);
  broken.emit();
  for (const observer of [() => { throw new Error("log"); }, () => Promise.reject(new Error("log"))]) {
    const failing = createAfterBlockTiming({ observer });
    failing.mark("build");
    failing.emit();
  }
  await new Promise(resolve => setImmediate(resolve));
});

test("the indexer marks every span in order, and optional timing changes no existing caller", () => {
  const body = name => {
    const start = source.indexOf(`async function ${name}(`);
    return source.slice(start, source.indexOf("\n}\n", start));
  };
  const ordered = (text, parts) => {
    let at = -1;
    for (const part of parts) {
      at = text.indexOf(part, at + 1);
      assert.ok(at >= 0, part);
    }
  };
  ordered(body("backfillBlockScanSource"), ['timing?.mark("block-read")', 'client.query("BEGIN")', 'timing?.mark("block-rows")',
    "rebuildConfirmedCreditBalancesFromCanonicalEvents(client, {", 'timing?.mark("credit-balances")', 'client.query("COMMIT")', "timing?.blockCommitted(height)"]);
  ordered(body("storeCanonicalSummarySnapshot"), ['options.timing?.mark("checks-before-build")', "await readJson(", 'options.timing?.mark("build")',
    'options.timing?.mark("checks-after-build")', 'client.query("COMMIT")', 'options.timing?.mark("store")', "await pruneLedgerSnapshots(client)"]);
  ordered(source, ["PENDING_ONLY_BACKFILL ? null : createAfterBlockTiming()", 'afterBlockTiming?.mark("startup")', 'afterBlockTiming?.mark("scan-finish")',
    'afterBlockTiming?.mark("repairs")', 'afterBlockTiming?.mark("prune")', "afterBlockTiming?.emit({ published: summaryPublished })", "client.release()"]);
  assert.match(source, /async function backfillBlockScanSource\(client, source, timing = null, evidencePool = null\)/u);
  assert.match(source, /async function backfillSource\(client, source, timing = null, evidencePool = null\)/u);
});
