import { test } from "node:test";
import assert from "node:assert/strict";
import { boostTweetPreviewFromOEmbed, boostTweetPreviewUrl, createBoostTweetPreview } from "./boost-tweet-preview.mjs";
import { normalizeBoostTweet } from "./boost-tweet.mjs";

// Shapes recorded from publish.x.com/oembed on 2026-12-19.
const oembed = (handle, id, paragraph, name = handle, lang = "en") => ({
  url: `https://x.com/${handle}/status/${id}`, author_name: name, author_url: `https://x.com/${handle}`,
  html: `<blockquote class="twitter-tweet" data-dnt="true"><p lang="${lang}" dir="ltr">${paragraph}</p>&mdash; ${name} (@${handle}) <a href="https://x.com/${handle}/status/${id}?ref_src=twsrc%5Etfw">March 21, 2006</a></blockquote>\n\n`,
  width: 550, type: "rich", provider_name: "X", version: "1.0",
});
const response = (status, body) => ({ status, headers: { get: () => null }, text: async () => typeof body === "string" ? body : JSON.stringify(body) });

test("the upstream URL is built from a numeric ID only", () => {
  assert.equal(boostTweetPreviewUrl("20"), "https://publish.x.com/oembed?url=https%3A%2F%2Fx.com%2Fi%2Fstatus%2F20&omit_script=1&dnt=true");
  for (const bad of ["", "abc", "020", "20&url=https://evil.example", "https://evil.example", 20, null, "1".repeat(21)]) assert.equal(boostTweetPreviewUrl(bad), "", String(bad));
});

test("recorded answers become plain preview fields", () => {
  assert.deepEqual(boostTweetPreviewFromOEmbed(oembed("jack", "20", "just setting up my twttr"), "20"),
    { id: "20", handle: "jack", name: "jack", text: "just setting up my twttr", lang: "en" });
  assert.deepEqual(boostTweetPreviewFromOEmbed(oembed("BarackObama", "896523232098078720",
    '&quot;No one is born hating another person because of the color of his skin or his background or his religion...&quot; <a href="https://t.co/InZ58zkoAm">pic.twitter.com/InZ58zkoAm</a>', "Barack Obama"), "896523232098078720"),
  { id: "896523232098078720", handle: "BarackObama", name: "Barack Obama",
    text: '"No one is born hating another person because of the color of his skin or his background or his religion..."', lang: "en", hasMedia: true });
});

test("markup, entities and controls never reach the preview text", () => {
  const preview = boostTweetPreviewFromOEmbed(oembed("a_b", "30",
    'one<br>two<br/>three &amp; &lt;b&gt; &#39;q&#39; &#x1F600; &unknown; <a href="https://t.co/x">example.com/page</a> <a href="https://x.com/hashtag/tag">#tag</a><script>alert(1)</script>&#0;&#xD800;'), "30");
  assert.equal(preview.text, "one\ntwo\nthree & <b> 'q' 😀 &unknown; example.com/page #tagalert(1)");
  assert.deepEqual(normalizeBoostTweet(preview), preview, "an offered preview is always a valid snapshot");
  const long = boostTweetPreviewFromOEmbed(oembed("a_b", "30", "😀".repeat(900)), "30");
  assert.equal(long.cut, true);
  assert.deepEqual(normalizeBoostTweet(long), long);
  const mediaOnly = boostTweetPreviewFromOEmbed(oembed("a_b", "30", '<a href="https://t.co/x">pic.twitter.com/abc</a>'), "30");
  assert.deepEqual(mediaOnly, { id: "30", handle: "a_b", name: "a_b", lang: "en", hasMedia: true, text: "" });
  assert.equal(boostTweetPreviewFromOEmbed(oembed("a_b", "30", "x", "N".repeat(80), "und"), "30").name.length, 50);
  assert.equal("lang" in boostTweetPreviewFromOEmbed(oembed("a_b", "30", "x", "n", "und"), "30"), false);
});

test("an answer about another tweet, author or host is refused", () => {
  const good = oembed("jack", "20", "hello");
  for (const bad of [
    null, [], "text", { ...good, url: "https://x.com/jack/status/21" }, { ...good, url: "https://evil.example/jack/status/20" },
    { ...good, author_url: "https://x.com/other" }, { ...good, author_url: "https://evil.example/jack" },
    { ...good, author_url: "https://x.com/jack/extra" }, { ...good, html: undefined }, { ...good, html: "<p>no blockquote</p>" },
    { ...good, html: `<blockquote><p>${"x".repeat(70_000)}</p></blockquote>` },
  ]) assert.equal(boostTweetPreviewFromOEmbed(bad, "20"), null);
  assert.equal(boostTweetPreviewFromOEmbed(good, "21"), null);
  assert.equal(boostTweetPreviewFromOEmbed(good, "abc"), null);
});

test("the reader caches, deduplicates and reports upstream failures without throwing", async () => {
  let clock = 0, calls = [], next = () => response(200, oembed("jack", "20", "hello"));
  const reader = createBoostTweetPreview({ now: () => clock, userAgent: "test-agent",
    fetchImpl: async (url, init) => { calls.push({ url, init }); return next(); } });
  const [first, second] = await Promise.all([reader.preview("20", "c1"), reader.preview("20", "c2")]);
  assert.deepEqual(first, { status: "ok", tweet: { id: "20", handle: "jack", name: "jack", text: "hello", lang: "en" } });
  assert.deepEqual(second, first);
  assert.equal(calls.length, 1, "concurrent reads share one upstream request");
  assert.equal(calls[0].url, boostTweetPreviewUrl("20"));
  assert.equal(calls[0].init.redirect, "error");
  assert.equal(calls[0].init.headers["User-Agent"], "test-agent");
  assert.deepEqual(await reader.preview("20", "c3"), first);
  assert.equal(calls.length, 1, "a fresh answer is served from cache");
  clock += 600_001;
  await reader.preview("20", "c3");
  assert.equal(calls.length, 2);

  assert.deepEqual(await reader.preview("not-an-id", "c3"), { status: "unavailable", reason: "invalid-id" });
  assert.equal(calls.length, 2, "an invalid ID never reaches upstream");
  next = () => response(404, "<!DOCTYPE html><html>missing</html>");
  assert.deepEqual(await reader.preview("21", "c3"), { status: "unavailable", reason: "not-found" });
  next = () => response(200, "<!DOCTYPE html><html>not json</html>");
  assert.deepEqual(await reader.preview("22", "c3"), { status: "unavailable", reason: "unreadable" });
  next = () => response(200, oembed("jack", "999", "wrong tweet"));
  assert.deepEqual(await reader.preview("23", "c3"), { status: "unavailable", reason: "unreadable" });
  next = () => response(500, "error");
  assert.deepEqual(await reader.preview("24", "c3"), { status: "unavailable", reason: "upstream" });
  next = () => { throw new Error("network down"); };
  assert.deepEqual(await reader.preview("25", "c3"), { status: "unavailable", reason: "upstream" });
  next = () => ({ status: 200, headers: { get: () => "9999999" }, text: async () => "{}" });
  assert.deepEqual(await reader.preview("26", "c3"), { status: "unavailable", reason: "unreadable" });
});

test("per-client and upstream limits answer limited instead of fetching", async () => {
  let clock = 0, calls = 0;
  const make = (options) => createBoostTweetPreview({ now: () => clock, ...options,
    fetchImpl: async (url) => { calls += 1; const id = /status%2F(\d+)/u.exec(url)[1]; return response(200, oembed("jack", id, "hello")); } });
  const perClient = make({ perClient: 2 });
  assert.equal((await perClient.preview("20", "c1")).status, "ok");
  assert.equal((await perClient.preview("20", "c1")).status, "ok");
  assert.deepEqual(await perClient.preview("20", "c1"), { status: "limited", retryAfterSeconds: 60 });
  assert.equal((await perClient.preview("20", "c2")).status, "ok", "another client is unaffected");
  clock += 60_001;
  assert.equal((await perClient.preview("20", "c1")).status, "ok");

  calls = 0;
  const upstream = make({ upstreamPerWindow: 2, perClient: 100 });
  assert.equal((await upstream.preview("31", "c")).status, "ok");
  assert.equal((await upstream.preview("32", "c")).status, "ok");
  assert.equal((await upstream.preview("33", "c")).status, "limited");
  assert.equal((await upstream.preview("31", "c")).status, "ok", "cached answers are still served while upstream is limited");
  assert.equal(calls, 2);

  const small = make({ maxEntries: 2, perClient: 100, upstreamPerWindow: 100 });
  calls = 0;
  for (const id of ["41", "42", "43"]) await small.preview(id, "c");
  await small.preview("41", "c");
  assert.equal(calls, 4, "the oldest cache entry is evicted at the size cap");
});
