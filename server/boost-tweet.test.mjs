import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BOOST_TWEET_TEXT_MAX_BYTES, boostTweetTimeMs, boostTweetUrl, boostTweetWithoutShot,
  fitBoostTweetText, normalizeBoostTweet, parseTweetUrl,
} from "./boost-tweet.mjs";

const base = { id: "20", handle: "jack", text: "just setting up my twttr" };

test("a valid snapshot normalizes to canonical field order and drops unknown fields", () => {
  assert.deepEqual(normalizeBoostTweet({ shot: true, extra: 1, lang: "EN", text: "  hi\nthere  ", name: " Jack ", handle: "jack", id: "20", cut: true, hasMedia: true }),
    { id: "20", handle: "jack", name: "Jack", text: "hi\nthere", lang: "en", cut: true, hasMedia: true, shot: true });
  assert.deepEqual(normalizeBoostTweet(base), base);
  assert.deepEqual(normalizeBoostTweet({ id: "20", handle: "jack", shot: true }), { id: "20", handle: "jack", shot: true });
  assert.deepEqual(normalizeBoostTweet({ ...base, cut: false, shot: false, hasMedia: false }), base);
});

test("any present field that breaks its rule rejects the whole snapshot", () => {
  for (const bad of [
    null, undefined, "x", 7, [], [base],
    { handle: "jack", text: "x" }, { ...base, id: 20 }, { ...base, id: "020" }, { ...base, id: "0" },
    { ...base, id: "123456789012345678901" }, { ...base, id: "12a" }, { ...base, id: "" },
    { id: "20", text: "x" }, { ...base, handle: "" }, { ...base, handle: "has space" },
    { ...base, handle: "sixteen_chars_xx" }, { ...base, handle: "@jack" }, { ...base, handle: 5 },
    { ...base, name: "" }, { ...base, name: "   " }, { ...base, name: "a\nb" }, { ...base, name: "x".repeat(51) }, { ...base, name: 5 },
    { ...base, text: "" }, { ...base, text: "  " }, { ...base, text: "a\u0000b" }, { ...base, text: "a\tb" },
    { ...base, text: "a\u0085b" }, { ...base, text: "bad \ud800 surrogate" }, { ...base, text: "bad \udc00 surrogate" },
    { ...base, text: "x".repeat(BOOST_TWEET_TEXT_MAX_BYTES + 1) }, { ...base, text: "é".repeat(BOOST_TWEET_TEXT_MAX_BYTES / 2 + 1) },
    { ...base, text: ["x"] }, { ...base, lang: "english!" }, { ...base, lang: 5 }, { ...base, lang: "" },
    { ...base, cut: "true" }, { ...base, shot: 1 }, { ...base, hasMedia: null },
    { id: "20", handle: "jack" }, { id: "20", handle: "jack", shot: false },
  ]) assert.equal(normalizeBoostTweet(bad), null, JSON.stringify(bad));
});

test("text limits are measured in UTF-8 bytes and astral characters are whole", () => {
  assert.equal(normalizeBoostTweet({ ...base, text: "x".repeat(BOOST_TWEET_TEXT_MAX_BYTES) })?.text.length, BOOST_TWEET_TEXT_MAX_BYTES);
  assert.equal(normalizeBoostTweet({ ...base, text: "ok 😀" })?.text, "ok 😀");
  assert.equal(normalizeBoostTweet({ ...base, name: "😀".repeat(50) })?.name, "😀".repeat(50));
  const fitted = fitBoostTweetText("😀".repeat(600));
  assert.equal(fitted.cut, true);
  assert.equal(fitted.text, "😀".repeat(500));
  assert.deepEqual(normalizeBoostTweet({ ...base, text: fitted.text, cut: true })?.cut, true);
  assert.deepEqual(fitBoostTweetText("  short  "), { text: "short", cut: false });
});

test("normalization is idempotent and never throws on hostile input", () => {
  const once = normalizeBoostTweet({ ...base, name: " N ", lang: "PT-BR", shot: true });
  assert.deepEqual(normalizeBoostTweet(once), once);
  const hostile = Object.create(null);
  hostile.id = "20"; hostile.handle = "jack"; hostile.text = "x";
  assert.deepEqual(normalizeBoostTweet(hostile), { id: "20", handle: "jack", text: "x" });
  assert.equal(normalizeBoostTweet(new Proxy({}, { get() { return undefined; } })), null);
});

test("removing the screenshot claim keeps a text snapshot and drops an empty one", () => {
  assert.deepEqual(boostTweetWithoutShot({ ...base, shot: true }), base);
  assert.equal(boostTweetWithoutShot({ id: "20", handle: "jack", shot: true }), null);
  assert.deepEqual(boostTweetWithoutShot(base), base);
  assert.equal(boostTweetWithoutShot({ bad: true }), null);
});

test("links and times derive from the committed ID and handle only", () => {
  assert.equal(boostTweetUrl(base), "https://x.com/jack/status/20");
  assert.equal(boostTweetUrl({ id: "x", handle: "jack" }), "");
  assert.equal(boostTweetUrl(null), "");
  assert.equal(boostTweetTimeMs("20"), null);
  assert.equal(boostTweetTimeMs("29700859247"), null);
  assert.equal(new Date(boostTweetTimeMs("1585841080431321088")).toISOString(), "2022-10-28T03:49:11.734Z");
  assert.equal(new Date(boostTweetTimeMs("896523232098078720")).toISOString(), "2017-08-13T00:06:09.785Z");
  assert.equal(boostTweetTimeMs(1585841080431321088), null);
  assert.equal(boostTweetTimeMs("not-an-id"), null);
});

test("recognizes tweet links on X and Twitter hosts", () => {
  for (const [url, handle] of [
    ["https://x.com/jack/status/20", "jack"], ["https://twitter.com/jack/status/20?s=20&t=abc", "jack"],
    ["http://www.twitter.com/jack/statuses/20/", "jack"], ["https://mobile.twitter.com/jack/status/20", "jack"],
    ["x.com/jack/status/20", "jack"], ["WWW.X.COM/jack/status/20", "jack"], ["https://x.com/jack/status/20/photo/1", "jack"],
    ["https://x.com/i/status/20", ""], ["https://x.com/i/web/status/20", ""],
  ]) assert.deepEqual(parseTweetUrl(url), { id: "20", handle }, url);
});

test("rejects spoofed hosts, credentials, ports, other schemes and non-tweet paths", () => {
  for (const url of [
    "https://x.com.evil.example/jack/status/20", "https://evil.example/x.com/jack/status/20",
    "https://x.com@evil.example/jack/status/20", "https://user@x.com/jack/status/20", "https://x.com:8443/jack/status/20",
    "ftp://x.com/jack/status/20", "javascript:https://x.com/jack/status/20", "https://notx.com/jack/status/20",
    "https://x.com/jack", "https://x.com/jack/status/", "https://x.com/jack/status/abc", "https://x.com/jack/status/020",
    "https://x.com/jack/status/20/extra", "https://x.com/has-dash/status/20", "https://x.com/jack/status/20%2F",
    "https://x.com/i/lists/20", "https://x.com/I/status/20", "", null, 5, `https://x.com/jack/status/20?${"a".repeat(2100)}`,
  ]) assert.equal(parseTweetUrl(url), null, String(url).slice(0, 60));
});

test("the client entry point re-exports exactly these rules", async () => {
  const [node, client] = await Promise.all([import("./boost-tweet.mjs"), import("../src/shared/protocol/boostTweet.mjs")]);
  assert.deepEqual(Object.keys(client).sort(), Object.keys(node).sort());
  for (const name of Object.keys(node)) assert.equal(client[name], node[name], name);
});
