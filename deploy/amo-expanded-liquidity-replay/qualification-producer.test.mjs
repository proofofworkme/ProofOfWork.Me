import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { scenario } from "./fixtures/replay.mjs";
import { MAX_AMO_QUALIFICATION_BYTES } from "./limits.mjs";
import { persistQualification, verifyOriginalRange } from "./preflight.mjs";
import { readQualification } from "./publish.mjs";
import { DECLARATION_PINS, qualifyExpandedLiquidityReplay } from "./qualify.mjs";
import {
  appendQualificationRow, createQualificationRows, decodeSegmentedQualification, encodeSegmentedQualification,
  isSegmentedQualification, isSegmentedRows,
} from "./qualification-segments.mjs";

const first = DECLARATION_PINS.blockHeight + 1;
const sha = value => createHash("sha256").update(value).digest("hex");
const databaseIdentity = { databaseName: "fixture", systemIdentifier: "123", port: 5432,
  unixSocketDirectories: "/var/run/postgresql", postmasterStartedUs: "123456" };
function destination(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "amo-qualification-output-"));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  return path.join(dir, "qualification");
}

test("normal stock output retains the historical occupied fixture bytes and yields a verified file digest", async t => {
  const f = scenario({ occupied: "boost-file", blockCount: 3, occupiedHeights: new Set([first, first + 2]) });
  const result = await qualifyExpandedLiquidityReplay(f.options);
  assert.ok(isSegmentedRows(result.blocks) && Object.isFrozen(result.blocks));
  const output = destination(t), digest = persistQualification(output, result);
  const bytes = fs.readFileSync(output);
  // Recorded from the unmodified eb1c7b45 generator and these same in-memory dual-engine inputs.
  assert.equal(digest, "63a9a5e7dd95db7cb75f40795a0055feedc386c190223c0958e938eeced35170");
  assert.equal(bytes.length, 35989);
  assert.equal(sha(bytes), digest);
  assert.equal(fs.statSync(output).mode & 0o777, 0o600);
  assert.equal(isSegmentedQualification(bytes), false);
  assert.throws(() => persistQualification(output, result), {code: "EEXIST"});
  assert.deepEqual(JSON.parse(bytes), result);

  const withPeer = {...result, databaseIdentity};
  const pinned = encodeSegmentedQualification(withPeer);
  assert.deepEqual(readQualification(pinned, sha(pinned)), withPeer);
  const held = encodeSegmentedQualification({...withPeer, format: "work-amo-held-rollback-evidence-v1",
    qualified: false, rollbackOnly: true, publicationAuthority: false});
  assert.throws(() => readQualification(held, sha(held)), /qualification header|governed v2/);
});

test("normal preflight output switches representation above 128 MiB and preserves both ends", t => {
  // Synthetic logical volume only. The separately tested governed fixture supplies the native evidence.
  const payload = "z".repeat(1024 ** 2), blocks = createQualificationRows();
  let previous = DECLARATION_PINS.blockHash;
  for (let i = 0; i < 128; i++) {
    const hash = sha("volume fixture " + i);
    appendQualificationRow(blocks, {height: first + i, previousBlockHash: previous, hash, payload});
    previous = hash;
  }
  const envelope = {format: "work-amo-expanded-liquidity-replay-qualification-v3", qualified: true,
    anchor: {height: first - 1, hash: DECLARATION_PINS.blockHash}, tip: {height: first + 127, hash: previous}, blocks};
  const file = destination(t), digest = persistQualification(file, envelope), wire = fs.readFileSync(file);
  assert.ok(isSegmentedQualification(wire) && wire.length <= MAX_AMO_QUALIFICATION_BYTES);
  assert.equal(sha(wire), digest);
  const decoded = decodeSegmentedQualification(wire);
  assert.ok(isSegmentedRows(decoded.blocks));
  assert.equal(decoded.blocks.length, 128);
  for (const i of [0, 127]) assert.deepEqual(decoded.blocks[i], blocks[i]);
  assert.throws(() => readQualification(wire, digest), /declaration or anchor/);
});

test("fresh original-range verification opens each row after the previous physical and relational checks", async () => {
  const f = scenario({occupied: "boost-file", blockCount: 3});
  const result = await qualifyExpandedLiquidityReplay(f.options);
  const rows = [];
  let verifiedHeight = first - 2;
  for (let i = 0; i < result.blocks.length; i++) {
    Object.defineProperty(rows, i, {get() {
      assert.equal(verifiedHeight, first + i - 1);
      return result.blocks[i];
    }});
  }
  const client = {async query(sql, [height]) {
    const bound = height < first ? result.anchor : result.blocks[height - first];
    if (sql.includes(" AS verified")) {
      if (!bound.relationalBindings) verifiedHeight = height;
      return {rows: [{verified: true}]};
    }
    if (sql.startsWith("WITH")) {
      verifiedHeight = height;
      return {rows: [bound.relationalBindings]};
    }
    return {rows: [f.rows.get(height)]};
  }};
  await verifyOriginalRange(client, {anchor: result.anchor, blocks: rows});
  assert.equal(verifiedHeight, first + 2);
});
