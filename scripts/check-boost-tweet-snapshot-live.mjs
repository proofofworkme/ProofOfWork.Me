// Read-only production check for the Boost tweet snapshot node release.
// It proves the preview route is installed and that every snapshot the feed
// serves is a canonical one. It never depends on X being reachable.
import assert from "node:assert/strict";
import { normalizeBoostTweet } from "../server/boost-tweet.mjs";

const base = String(process.env.POW_BOOST_API_BASE ?? "https://boost.proofofwork.me").replace(/\/+$/u, "");
async function read(path) {
  const response = await fetch(`${base}${path}`, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(60_000) });
  return { status: response.status, body: await response.json() };
}

const invalid = await read("/api/v1/boost/tweet-preview?id=not-a-tweet");
assert.equal(invalid.status, 200);
assert.deepEqual(invalid.body, { status: "unavailable", reason: "invalid-id" });

const preview = await read("/api/v1/boost/tweet-preview?id=20");
assert.ok([200, 429].includes(preview.status));
assert.ok(["ok", "unavailable", "limited"].includes(preview.body.status), "preview answers with a typed status");
if (preview.body.status === "ok") {
  assert.equal(preview.body.tweet.id, "20");
  if (preview.body.tweet.text) assert.deepEqual(normalizeBoostTweet(preview.body.tweet), preview.body.tweet);
}

const feed = await read("/api/v1/boost?sort=latest");
assert.equal(feed.status, 200);
assert.ok(Array.isArray(feed.body.items), "Boost feed is readable");
let snapshots = 0, hidden = 0;
const visit = (item) => {
  if (!item || typeof item !== "object") return;
  if (item.tweet !== undefined) {
    snapshots += 1;
    assert.deepEqual(normalizeBoostTweet(item.tweet), item.tweet, `non-canonical snapshot on ${item.txid}`);
    assert.notEqual(item.tweetHidden, true, `a hidden snapshot was served on ${item.txid}`);
  }
  if (item.tweetHidden === true) hidden += 1;
  visit(item.quotedPost);
  visit(item.reboostedPost);
};
feed.body.items.forEach(visit);
console.log(`Boost tweet snapshot live check passed: ${feed.body.items.length} feed items, ${snapshots} snapshots, ${hidden} hidden, preview ${preview.body.status}.`);
