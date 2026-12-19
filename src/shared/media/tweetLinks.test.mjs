import { test } from "node:test";
import assert from "node:assert/strict";
import { tweetLinkFromText } from "./tweetLinks.mjs";

test("finds the first tweet link in post text, with or without a scheme", () => {
  assert.deepEqual(tweetLinkFromText("worth keeping https://x.com/jack/status/20"), { id: "20", handle: "jack" });
  assert.deepEqual(tweetLinkFromText("x.com/jack/status/20."), { id: "20", handle: "jack" });
  assert.deepEqual(tweetLinkFromText("(https://twitter.com/jack/status/20)"), { id: "20", handle: "jack" });
  assert.deepEqual(tweetLinkFromText("https://mobile.twitter.com/jack/status/20/photo/1"), { id: "20", handle: "jack" });
  assert.deepEqual(tweetLinkFromText("https://x.com/i/status/1585841080431321088"), { id: "1585841080431321088", handle: "" });
  assert.deepEqual(tweetLinkFromText("a https://x.com/a/status/1 b https://x.com/b/status/2"), { id: "1", handle: "a" });
});

test("reads a share link through its tracking parameters", () => {
  assert.deepEqual(tweetLinkFromText("https://x.com/jack/status/20?s=20&t=abc"), { id: "20", handle: "jack" });
  assert.deepEqual(tweetLinkFromText("https://x.com/jack/status/20#m"), { id: "20", handle: "jack" });
});

test("ignores profiles, spoofed hosts, nested links and other schemes", () => {
  for (const text of [
    "", "no link here", "https://x.com/jack", "https://x.com/jack/status/", "https://x.com/jack/status/abc",
    "https://x.com.evil.example/jack/status/20", "https://evil.example/x.com/jack/status/20",
    "https://evil.example/?u=https://x.com/jack/status/20", "https://user@x.com/jack/status/20",
    "https://x.com:8443/jack/status/20", "ftp://x.com/jack/status/20", "notx.com/jack/status/20",
    "fox.com/jack/status/20", "evil.x.com/jack/status/20", "https://x.com/jack/status/20/likes",
  ]) assert.equal(tweetLinkFromText(text), null, text);
  assert.equal(tweetLinkFromText(null), null);
  assert.equal(tweetLinkFromText(20), null);
});
