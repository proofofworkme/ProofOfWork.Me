import { test } from "node:test";
import assert from "node:assert/strict";
import { BOOST_TWEET_HIDE_LIST } from "./boost-tweet-hide-list.mjs";
import { boostTweetFeedFields, boostTweetHideTxids, boostTweetHides, boostTweetSearchValues, createBoostTweetHides } from "./boost-tweet-hides.mjs";

const a = "a".repeat(64), b = "b".repeat(64);
const entry = (txid, extra = {}) => ({ txid, hiddenAt: "2026-12-19", reason: "copyright", ...extra });

test("the tracked list is valid and is the list the API applies", () => {
  assert.equal(boostTweetHides.count, boostTweetHideTxids(BOOST_TWEET_HIDE_LIST).size);
  for (const hide of BOOST_TWEET_HIDE_LIST) assert.equal(boostTweetHides.isHidden(hide.txid), true);
  assert.equal(boostTweetHides.isHidden("f".repeat(64)), BOOST_TWEET_HIDE_LIST.some(hide => hide.txid === "f".repeat(64)));
});

test("a list accepts exact txids and rejects anything malformed", () => {
  assert.deepEqual([...boostTweetHideTxids([entry(a), entry(b, { reason: "privacy" })])], [a, b]);
  assert.equal(boostTweetHideTxids([]).size, 0);
  for (const bad of [
    null, undefined, "[]", {}, [entry("A".repeat(64))], [entry("abc")], [entry(a), entry(a)], [entry(a, { reason: "spite" })],
    [entry(a, { hiddenAt: "yesterday" })], [entry(a, { hiddenAt: "2026-02-31" })], [entry(a, { hiddenAt: 20261219 })], [a], [null], [[entry(a)]],
  ]) assert.throws(() => boostTweetHideTxids(bad), /hide list/u, JSON.stringify(bad));
  assert.throws(() => createBoostTweetHides([entry("nope")]), /hide list/u, "a malformed list cannot produce a reader");
});

test("a reader hides exactly the listed txids, case-insensitively", () => {
  const hides = createBoostTweetHides([entry(a)]);
  assert.equal(hides.count, 1);
  assert.equal(hides.isHidden(a), true);
  assert.equal(hides.isHidden(a.toUpperCase()), true);
  assert.equal(hides.isHidden(b), false);
  assert.equal(hides.isHidden(undefined), false);
});

test("feed fields carry a snapshot, withhold a hidden one and ignore everything else", () => {
  const tweet = { id: "20", handle: "jack", name: "Jack", text: "just setting up my twttr" };
  const item = (extra = {}) => ({ kind: "boost-post", txid: a, valid: true, tweet, ...extra });
  const none = createBoostTweetHides([]), only = createBoostTweetHides([entry(a)]);
  assert.deepEqual(boostTweetFeedFields(item(), none), { tweet });
  assert.deepEqual(boostTweetFeedFields(item({ kind: "boost-reply" }), none), { tweet });
  assert.deepEqual(boostTweetFeedFields(item(), only), { tweetHidden: true });
  assert.deepEqual(boostTweetFeedFields(item({ txid: b }), only), { tweet });
  assert.deepEqual(boostTweetFeedFields(item({ tweet: { ...tweet, shot: true } }), only), { tweetHidden: true, withholdMedia: true });
  for (const other of [item({ tweet: undefined }), item({ tweet: { id: 20 } }), item({ kind: "boost-like" }), item({ kind: "boost-reboost" }),
    item({ valid: false }), item({ article: { v: 1 } }), null, {}]) {
    assert.deepEqual(boostTweetFeedFields(other, none), {});
    assert.deepEqual(boostTweetFeedFields(other, only), {}, "no snapshot means nothing is reported as hidden");
  }
  assert.deepEqual(boostTweetSearchValues(item(), none), ["just setting up my twttr", "jack", "Jack"]);
  assert.deepEqual(boostTweetSearchValues(item(), only), []);
  assert.deepEqual(boostTweetSearchValues(item({ tweet: undefined }), none), []);
});
