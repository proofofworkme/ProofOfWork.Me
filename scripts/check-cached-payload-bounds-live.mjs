// Post-deployment read-only smoke check for the mail lookups that go through
// cachedPayload: a Log search for a known mail transaction answers twice with
// the same record. It cannot observe the entry limit or the retry wait; those
// are covered by server/cached-payload.test.mjs.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

async function readJson(path, origin = process.env.POW_API_BASE || "https://log.proofofwork.me") {
  const url = new URL(path, origin);
  const response = await fetch(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(60_000) });
  assert.equal(response.status, 200, `${url.host}${url.pathname} returned ${response.status}`);
  return response.json();
}

export async function verifyMailSearchLookups(read = readJson) {
  const recent = await read("/api/v1/log-history?network=livenet&kind=mail&limit=5");
  const txid = (recent.items ?? []).map((item) => String(item?.txid ?? "")).find((value) => /^[0-9a-f]{64}$/u.test(value));
  assert.ok(txid, "No recent mail record to search for.");
  const search = `/api/v1/log-history?network=livenet&kind=mail&q=${txid}`;
  const answers = [];
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const page = await read(search);
    const txids = (page.items ?? []).map((item) => item.txid);
    assert.ok(txids.includes(txid), `Search ${attempt + 1} did not return ${txid}`);
    answers.push([...new Set(txids)].sort());
  }
  assert.deepEqual(answers[0], answers[1], "Two searches for one transaction disagreed.");
  return { txid, records: answers[0].length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify({ ok: true, ...(await verifyMailSearchLookups()) }));
}
