// Composer convenience only. The node asks X's public oEmbed endpoint what a
// tweet says so a poster can review it before signing. The answer is never
// evidence: the committed snapshot stays the poster's own claim. The upstream
// URL is built from a numeric ID alone, so this cannot fetch arbitrary hosts.
import { fitBoostTweetText, normalizeBoostTweet } from "./boost-tweet.mjs";

const TWEET_ID = /^[1-9]\d{0,19}$/u;
const MAX_RESPONSE_BYTES = 65_536;
const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", mdash: "—", ndash: "–", hellip: "…" };

export function boostTweetPreviewUrl(id) {
  if (typeof id !== "string" || !TWEET_ID.test(id)) return "";
  const tweetUrl = encodeURIComponent(`https://x.com/i/status/${id}`);
  return `https://publish.x.com/oembed?url=${tweetUrl}&omit_script=1&dnt=true`;
}

function decodeEntities(text) {
  return text.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,8});/giu, (whole, body) => {
    if (body[0] !== "#") return ENTITIES[body.toLowerCase()] ?? whole;
    const code = body[1].toLowerCase() === "x" ? Number.parseInt(body.slice(2), 16) : Number.parseInt(body.slice(1), 10);
    if (!Number.isInteger(code) || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) return "";
    return String.fromCodePoint(code);
  });
}

function plainTextFromTweetHtml(html) {
  let hasMedia = false;
  const withoutMedia = html.replace(/\s*<a\b[^>]*>\s*pic\.(?:twitter|x)\.com\/[A-Za-z0-9]+\s*<\/a>\s*$/iu, () => { hasMedia = true; return ""; });
  const text = decodeEntities(withoutMedia.replace(/<br\s*\/?>/giu, "\n").replace(/<[^>]*>/gu, ""))
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/gu, " ").replace(/[ \t]+\n/gu, "\n").trim();
  return { text, hasMedia };
}

/**
 * Turns one oEmbed answer into preview fields, or null when it is not an
 * answer about exactly this tweet. `text` may be empty for a media-only tweet.
 */
export function boostTweetPreviewFromOEmbed(payload, id) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload) || !TWEET_ID.test(String(id ?? ""))) return null;
  const author = /^https:\/\/(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\/?$/u.exec(String(payload.author_url ?? ""));
  const status = /^https:\/\/(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\/status\/(\d{1,20})\/?$/u.exec(String(payload.url ?? ""));
  if (!author || !status || status[2] !== id || status[1].toLowerCase() !== author[1].toLowerCase()) return null;
  if (typeof payload.html !== "string" || payload.html.length > MAX_RESPONSE_BYTES) return null;
  const paragraph = /<blockquote\b[^>]*>\s*<p\b([^>]*)>([\s\S]*?)<\/p>/iu.exec(payload.html);
  if (!paragraph) return null;
  const lang = /\blang="([A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})?)"/u.exec(paragraph[1])?.[1] ?? "";
  const plain = plainTextFromTweetHtml(paragraph[2]);
  const fitted = fitBoostTweetText(plain.text);
  const name = Array.from(decodeEntities(String(payload.author_name ?? "")).replace(/[\u0000-\u001f\u007f-\u009f]/gu, " ").trim()).slice(0, 50).join("").trim();
  const fields = {
    id, handle: author[1],
    ...(name ? { name } : {}),
    ...(fitted.text ? { text: fitted.text } : {}),
    ...(lang && lang !== "und" && lang !== "zxx" ? { lang: lang.toLowerCase() } : {}),
    ...(fitted.cut ? { cut: true } : {}),
    ...(plain.hasMedia ? { hasMedia: true } : {}),
  };
  if (!fitted.text) return { ...fields, text: "" };
  // Only fields the shared normalizer accepts can be offered for signing.
  const normalized = normalizeBoostTweet(fields);
  return normalized ? { ...normalized } : null;
}

async function boundedText(response) {
  const declared = Number(response.headers?.get?.("content-length") ?? 0);
  if (declared > MAX_RESPONSE_BYTES) throw new Error("oversize");
  const text = await response.text();
  if (text.length > MAX_RESPONSE_BYTES) throw new Error("oversize");
  return text;
}

/**
 * A cached, rate-limited preview reader. `preview(id, clientKey)` resolves to
 * `{ status: "ok", tweet }`, `{ status: "unavailable", reason }` or
 * `{ status: "limited", retryAfterSeconds }`. It never rejects.
 */
export function createBoostTweetPreview({
  fetchImpl = globalThis.fetch, now = Date.now, userAgent = "", timeoutMs = 6_000,
  okCacheMs = 600_000, missCacheMs = 120_000, errorCacheMs = 30_000, maxEntries = 500,
  windowMs = 60_000, perClient = 12, upstreamPerWindow = 40,
} = {}) {
  const cache = new Map(), inflight = new Map(), clients = new Map();
  let upstream = [];
  const remember = (id, value, ttl) => {
    cache.delete(id);
    cache.set(id, { value, until: now() + ttl });
    while (cache.size > maxEntries) cache.delete(cache.keys().next().value);
    return value;
  };
  const limited = () => ({ status: "limited", retryAfterSeconds: Math.ceil(windowMs / 1000) });
  async function read(id) {
    let response;
    try {
      response = await fetchImpl(boostTweetPreviewUrl(id), {
        headers: { Accept: "application/json", ...(userAgent ? { "User-Agent": userAgent } : {}) },
        redirect: "error", signal: AbortSignal.timeout(timeoutMs),
      });
    } catch { return remember(id, { status: "unavailable", reason: "upstream" }, errorCacheMs); }
    if (response.status === 404 || response.status === 403) return remember(id, { status: "unavailable", reason: "not-found" }, missCacheMs);
    if (response.status !== 200) return remember(id, { status: "unavailable", reason: "upstream" }, errorCacheMs);
    let tweet = null;
    try { tweet = boostTweetPreviewFromOEmbed(JSON.parse(await boundedText(response)), id); } catch { tweet = null; }
    return tweet
      ? remember(id, { status: "ok", tweet }, okCacheMs)
      : remember(id, { status: "unavailable", reason: "unreadable" }, errorCacheMs);
  }
  return {
    async preview(id, clientKey = "") {
      if (typeof id !== "string" || !TWEET_ID.test(id)) return { status: "unavailable", reason: "invalid-id" };
      const at = now(), floor = at - windowMs;
      const attempts = (clients.get(clientKey) ?? []).filter(time => time > floor);
      if (attempts.length >= perClient) { clients.set(clientKey, attempts); return limited(); }
      attempts.push(at);
      clients.set(clientKey, attempts);
      if (clients.size > 10_000) for (const [key, times] of clients) if (!times.some(time => time > floor)) clients.delete(key);
      const cached = cache.get(id);
      if (cached && cached.until > at) return cached.value;
      if (inflight.has(id)) return inflight.get(id);
      upstream = upstream.filter(time => time > floor);
      if (upstream.length >= upstreamPerWindow) return limited();
      upstream.push(at);
      const pending = read(id).finally(() => inflight.delete(id));
      inflight.set(id, pending);
      return pending;
    },
  };
}
