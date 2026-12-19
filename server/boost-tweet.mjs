// A tweet snapshot is the poster's own committed copy of a tweet, carried as
// the optional `tweet` object of a pwb1 post or reply. It is a claim by the
// poster, never evidence from X. One normalizer serves the indexer, the API and
// the client so every reader accepts and renders exactly the same records.
export const BOOST_TWEET_TEXT_MAX_BYTES = 2000;
export const BOOST_TWEET_NAME_MAX_CHARS = 50;

const TWEET_ID = /^[1-9]\d{0,19}$/u;
const TWEET_HANDLE = /^[A-Za-z0-9_]{1,15}$/u;
const TWEET_LANG = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})?$/u;
const TWEET_HOSTS = new Set(["x.com", "www.x.com", "mobile.x.com", "twitter.com", "www.twitter.com", "mobile.twitter.com"]);
// Snowflake IDs carry their creation time. Earlier sequential IDs stayed below
// this bound, so they have no derivable time.
const SNOWFLAKE_MIN_ID = 100_000_000_000n;
const SNOWFLAKE_EPOCH_MS = 1_288_834_974_657n;
// C0 controls except newline, DEL and C1 controls, plus lone surrogates.
const FORBIDDEN_TEXT = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/u;
const encoder = new TextEncoder();

function plainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function optionalFlag(value) {
  return value === undefined || typeof value === "boolean";
}

/**
 * Returns the canonical snapshot or null. Any present field that breaks its
 * rule rejects the whole snapshot; unknown fields are ignored. A snapshot must
 * carry text or the screenshot flag. This never throws.
 */
export function normalizeBoostTweet(value) {
  if (!plainObject(value)) return null;
  const { id, handle, name, text, lang, cut, shot, hasMedia } = value;
  if (typeof id !== "string" || !TWEET_ID.test(id)) return null;
  if (typeof handle !== "string" || !TWEET_HANDLE.test(handle)) return null;
  if (![cut, shot, hasMedia].every(optionalFlag)) return null;
  let cleanName = "";
  if (name !== undefined) {
    if (typeof name !== "string" || FORBIDDEN_TEXT.test(name) || name.includes("\n")) return null;
    cleanName = name.trim();
    if (!cleanName || Array.from(cleanName).length > BOOST_TWEET_NAME_MAX_CHARS) return null;
  }
  let cleanText = "";
  if (text !== undefined) {
    if (typeof text !== "string" || FORBIDDEN_TEXT.test(text)) return null;
    cleanText = text.trim();
    if (!cleanText || encoder.encode(cleanText).length > BOOST_TWEET_TEXT_MAX_BYTES) return null;
  }
  if (lang !== undefined && (typeof lang !== "string" || !TWEET_LANG.test(lang))) return null;
  if (!cleanText && shot !== true) return null;
  return {
    id,
    handle,
    ...(cleanName ? { name: cleanName } : {}),
    ...(cleanText ? { text: cleanText } : {}),
    ...(lang ? { lang: lang.toLowerCase() } : {}),
    ...(cleanText && cut === true ? { cut: true } : {}),
    ...(cleanText && hasMedia === true ? { hasMedia: true } : {}),
    ...(shot === true ? { shot: true } : {}),
  };
}

/** The same snapshot without its screenshot claim, or null when nothing is left. */
export function boostTweetWithoutShot(tweet) {
  const normalized = normalizeBoostTweet(tweet);
  if (!normalized?.shot) return normalized;
  const { shot: _shot, ...rest } = normalized;
  return normalizeBoostTweet(rest);
}

/** Cuts text to the committed byte limit on a code-point boundary. */
export function fitBoostTweetText(value) {
  const text = String(value ?? "").trim();
  if (encoder.encode(text).length <= BOOST_TWEET_TEXT_MAX_BYTES) return { text, cut: false };
  let bytes = 0, kept = "";
  for (const char of text) {
    const size = encoder.encode(char).length;
    if (bytes + size > BOOST_TWEET_TEXT_MAX_BYTES) break;
    bytes += size;
    kept += char;
  }
  return { text: kept.trim(), cut: true };
}

export function boostTweetUrl(tweet) {
  return TWEET_ID.test(String(tweet?.id ?? "")) && TWEET_HANDLE.test(String(tweet?.handle ?? ""))
    ? `https://x.com/${tweet.handle}/status/${tweet.id}`
    : "";
}

/** Milliseconds since the Unix epoch for a snowflake ID, otherwise null. */
export function boostTweetTimeMs(id) {
  if (typeof id !== "string" || !TWEET_ID.test(id)) return null;
  const value = BigInt(id);
  if (value < SNOWFLAKE_MIN_ID) return null;
  const ms = (value >> 22n) + SNOWFLAKE_EPOCH_MS;
  return ms <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(ms) : null;
}

/**
 * Recognizes a link to one tweet. `handle` is empty for the handle-less
 * `/i/status/<id>` form. Spoofed hosts, credentials and ports are rejected.
 */
export function parseTweetUrl(value) {
  if (typeof value !== "string" || value.length > 2048) return null;
  let url;
  try { url = new URL(/^(?:www\.|mobile\.)?(?:x|twitter)\.com\//iu.test(value) ? `https://${value}` : value); } catch { return null; }
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.port) return null;
  if (!TWEET_HOSTS.has(url.hostname.toLowerCase())) return null;
  const match = /^\/(?:(i)(?:\/web)?|([A-Za-z0-9_]{1,15}))\/status(?:es)?\/([1-9]\d{0,19})(?:\/(?:photo|video)\/\d{1,2})?\/?$/u.exec(url.pathname);
  if (!match) return null;
  const handle = match[1] ? "" : match[2];
  if (handle.toLowerCase() === "i") return null;
  return { id: match[3], handle };
}

const SHOT_MIMES = new Set(["image/webp", "image/png", "image/jpeg", "image/gif", "image/avif"]);

/**
 * The snapshot an indexer carries for one post or reply, or null. A screenshot
 * claim needs one same-transaction image attachment. Original posts have that
 * pointer verified against the Mail attachment before indexing; replies have
 * no such verification, so their claim is never carried. Publish articles
 * carry no snapshot.
 */
export function boostTweetForIndex(value, { action, media, articleDeclared } = {}) {
  if (articleDeclared) return null;
  const tweet = normalizeBoostTweet(value);
  if (!tweet?.shot) return tweet;
  const verifiable = action === "post" && media?.source === "same-tx-pwm1-attachment" &&
    SHOT_MIMES.has(String(media?.mime ?? "").toLowerCase());
  return verifiable ? tweet : boostTweetWithoutShot(tweet);
}
