import assert from "node:assert/strict";
import { test } from "node:test";
import { verifyMailSearchLookups } from "./check-cached-payload-bounds-live.mjs";

const TXID = "a".repeat(64), OTHER = "b".repeat(64);
const reader = (pages) => { const paths = []; return { paths, read: async (path) => { paths.push(path); return pages.shift(); } }; };

test("two searches for a recent mail transaction that agree pass", async () => {
  const fixture = reader([{ items: [{ txid: "not-a-txid" }, { txid: TXID }] }, { items: [{ txid: TXID }] }, { items: [{ txid: TXID }, { txid: TXID }] }]);
  assert.deepEqual(await verifyMailSearchLookups(fixture.read), { txid: TXID, records: 1 });
  assert.equal(fixture.paths.length, 3);
  assert.ok(fixture.paths[1].endsWith("&q=" + TXID) && fixture.paths[1] === fixture.paths[2]);
});

test("no recent mail, a missing record or two different answers each fail", async () => {
  await assert.rejects(verifyMailSearchLookups(reader([{ items: [] }]).read), /No recent mail record/u);
  await assert.rejects(verifyMailSearchLookups(reader([{ items: [{ txid: TXID }] }, { items: [] }]).read), /Search 1 did not return/u);
  await assert.rejects(verifyMailSearchLookups(reader([{ items: [{ txid: TXID }] }, { items: [{ txid: TXID }] }, { items: [{ txid: OTHER }] }]).read), /Search 2 did not return/u);
  await assert.rejects(verifyMailSearchLookups(reader([{ items: [{ txid: TXID }] }, { items: [{ txid: TXID }] }, { items: [{ txid: TXID }, { txid: OTHER }] }]).read), /disagreed/u);
});
