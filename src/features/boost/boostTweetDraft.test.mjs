import { test } from "node:test";
import assert from "node:assert/strict";
import {
  EMPTY_BOOST_TWEET_DRAFT, boostTweetDraftForLink, boostTweetDraftHasShot, boostTweetEncodedBytes, boostTweetFromDraft,
} from "./boostTweetDraft.mjs";

const link = { id: "20", handle: "jack" };
const ready = { ...EMPTY_BOOST_TWEET_DRAFT, enabled: true, support: "ready", id: "20", handle: "jack" };
const image = { sha256: "a".repeat(64), mime: "image/webp" };

test("a post carries no snapshot when the option is off, no tweet is linked or the node has no snapshot route", () => {
  assert.deepEqual(boostTweetFromDraft(EMPTY_BOOST_TWEET_DRAFT, link), {});
  assert.deepEqual(boostTweetFromDraft({ ...ready, text: "hello" }, null), {});
  assert.deepEqual(boostTweetFromDraft({ ...ready, support: "unsupported", text: "hello" }, link), {});
});

test("an unconfirmed node holds the post instead of dropping the snapshot unseen", () => {
  assert.match(boostTweetFromDraft({ ...ready, support: "checking", lookup: "loading", text: "hello" }, link).problem, /Checking this node/u);
  assert.match(boostTweetFromDraft({ ...ready, support: "unknown", lookup: "unavailable", text: "hello" }, link).problem, /not confirmed/u);
  assert.equal(boostTweetFromDraft({ ...ready, support: "unknown", text: "hello" }, link).tweet, undefined);
});

test("text, screenshot or both become the canonical committed snapshot", () => {
  assert.deepEqual(boostTweetFromDraft({ ...ready, handle: " @jack ", name: " Jack ", text: " hi\nthere ", lang: "EN", hasMedia: true }, link),
    { tweet: { id: "20", handle: "jack", name: "Jack", text: "hi\nthere", lang: "en", hasMedia: true } });
  assert.deepEqual(boostTweetFromDraft({ ...ready, saveText: false, text: "ignored", hasMedia: true, shotSha256: image.sha256 }, link, image),
    { tweet: { id: "20", handle: "jack", shot: true } });
  assert.deepEqual(boostTweetFromDraft({ ...ready, text: "both", shotSha256: image.sha256 }, link, image),
    { tweet: { id: "20", handle: "jack", text: "both", shot: true } });
});

test("the screenshot claim follows the attachment, not a stale flag", () => {
  const draft = { ...ready, saveText: false, shotSha256: image.sha256 };
  assert.equal(boostTweetDraftHasShot(draft, image), true);
  assert.equal(boostTweetDraftHasShot(draft, { ...image, sha256: "b".repeat(64) }), false);
  assert.equal(boostTweetDraftHasShot(draft, { ...image, mime: "text/plain" }), false);
  assert.equal(boostTweetDraftHasShot(draft, undefined), false);
  assert.equal(boostTweetDraftHasShot(ready, image), false);
  assert.match(boostTweetFromDraft(draft, link, undefined).problem, /text or a screenshot/u);
  assert.deepEqual(boostTweetFromDraft({ ...draft, saveText: true, text: "kept" }, link, { ...image, sha256: "b".repeat(64) }),
    { tweet: { id: "20", handle: "jack", text: "kept" } });
});

test("an unsignable snapshot is a named problem, never a silent drop", () => {
  assert.match(boostTweetFromDraft({ ...ready, handle: "", text: "x" }, link).problem, /handle/u);
  assert.match(boostTweetFromDraft({ ...ready, handle: "has space", text: "x" }, link).problem, /handle/u);
  assert.match(boostTweetFromDraft({ ...ready, text: "   " }, link).problem, /text or a screenshot/u);
  assert.match(boostTweetFromDraft({ ...ready, text: "bad\u0000byte" }, link).problem, /cannot be saved/u);
  assert.match(boostTweetFromDraft({ ...ready, text: "x", name: "n".repeat(51) }, link).problem, /cannot be saved/u);
  assert.match(boostTweetFromDraft({ ...ready, id: "21", text: "x" }, link).problem, /link changed/u);
});

test("long text is cut to the committed limit and marked", () => {
  const { tweet } = boostTweetFromDraft({ ...ready, text: "é".repeat(1500) }, link);
  assert.equal(new TextEncoder().encode(tweet.text).length, 2000);
  assert.equal(tweet.cut, true);
  assert.equal(boostTweetFromDraft({ ...ready, text: "short", cut: true }, link).tweet.cut, true);
});

test("a different tweet link starts the draft over and keeps the option on", () => {
  const filled = { ...ready, text: "old", name: "Old", shotSha256: image.sha256, lookup: "loaded" };
  assert.equal(boostTweetDraftForLink(filled, link), filled);
  assert.equal(boostTweetDraftForLink(filled, null), filled);
  assert.deepEqual(boostTweetDraftForLink(filled, { id: "21", handle: "" }),
    { ...EMPTY_BOOST_TWEET_DRAFT, enabled: true, support: "ready", id: "21", handle: "" });
});

test("the byte estimate covers the base64url-encoded field", () => {
  assert.equal(boostTweetEncodedBytes(null), 0);
  const tweet = { id: "20", handle: "jack", text: "just setting up my twttr" };
  assert.equal(boostTweetEncodedBytes(tweet), Math.ceil(`,"tweet":${JSON.stringify(tweet)}`.length * 4 / 3));
});
