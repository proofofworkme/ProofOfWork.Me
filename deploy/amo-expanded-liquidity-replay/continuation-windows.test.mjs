import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { encodeAmoQualification } from "./limits.mjs";
import { scenario } from "./fixtures/replay.mjs";
import { DECLARATION_PINS, MAX_CATCH_UP_MILLISECONDS, qualifyExpandedLiquidityReplay } from "./qualify.mjs";
const start = DECLARATION_PINS.blockHeight + 1;

test("authenticated continuation closes sixteen-frame windows without repeating its full prefix", async () => {
  const f = scenario({blockCount: 36, occupied: true, occupiedHeights: new Set([start + 18, start + 35])});
  const tip = {height: start + 1, hash: f.hashes.get(start + 1)};
  const prefix = await qualifyExpandedLiquidityReplay({...f.options, tip, readTip: async () => tip});
  let prefixReads = 0;
  const windows = [];
  const proof = await qualifyExpandedLiquidityReplay({...f.options, prefixReceipt: prefix,
    verifyPrefix: async q => { prefixReads++; assert.deepEqual(q.blocks, prefix.blocks); return true; },
    verifyWindow: async window => {
      assert.ok(window.blocks.length > 0 && window.blocks.length <= 16);
      assert.equal(window.anchor.height + 1, window.blocks[0].height);
      for (const b of window.blocks) {
        assert.equal(b.hash, f.hashes.get(b.height));
        assert.equal(b.oldNativeSha256, f.rows.get(b.height).native_sha256);
        assert.deepEqual(b.relationalBindings, f.relations.get(b.height).bindings);
      }
      windows.push(window.blocks.map(b => b.height));
      window.blocks[0].hash = "0".repeat(64); // callback cannot mutate retained evidence
      return true;
    }});
  assert.equal(prefixReads, 1);
  assert.deepEqual(windows.map(w => w.length), [16, 16, 2]);
  assert.deepEqual(windows.flat(), Array.from({length: 34}, (_, i) => start + 2 + i));
  assert.deepEqual(proof, await qualifyExpandedLiquidityReplay(f.options));
});

test("a refused or changed window never starts its next group", async () => {
  const f = scenario({blockCount: 18});
  const heights = [];
  await assert.rejects(qualifyExpandedLiquidityReplay({...f.options,
    readTransition: async (...args) => { heights.push(args[0]); return f.options.readTransition(...args); },
    verifyWindow: async () => false}), /window native or relational binding unverified/);
  assert.equal(Math.max(...heights), start + 15);
  await assert.rejects(qualifyExpandedLiquidityReplay({...f.options, verifyWindow: async window => {
    f.hashes.set(window.tip.height, "f".repeat(64)); return true;
  }}), /window changed canonical branch/);
});

test("fixed-snapshot qualification retains its wall limit during window verification", async t => {
  const f = scenario({blockCount: 2});
  let now = 0;
  t.mock.method(performance, "now", () => now);
  await assert.rejects(qualifyExpandedLiquidityReplay({...f.options,
    verifyWindow: async () => { now = MAX_CATCH_UP_MILLISECONDS + 1; return true; }}), /qualification time budget exceeded/);
});


test("the original occupied v3 fixture keeps its exact historical bytes", async () => {
  const f = scenario({occupied: "boost-file", blockCount: 3, occupiedHeights: new Set([start, start + 2])});
  const result = await qualifyExpandedLiquidityReplay(f.options);
  const bytes = encodeAmoQualification(result);
  assert.equal(bytes.length, 35989);
  assert.equal(createHash("sha256").update(bytes).digest("hex"), "63a9a5e7dd95db7cb75f40795a0055feedc386c190223c0958e938eeced35170");
});
