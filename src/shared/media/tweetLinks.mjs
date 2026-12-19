// Finds the tweet a post links to. Recognition is the shared snapshot rule's
// own parser, so the composer offers a snapshot only for a link the indexer's
// rules would also read as one tweet.
import { parseTweetUrl } from "../protocol/boostTweet.mjs";

const MAX_TEXT_LENGTH = 10_000;

/** The first tweet link in the text, or null. `handle` is empty for `/i/status/<id>`. */
export function tweetLinkFromText(value) {
  if (typeof value !== "string" || !value) return null;
  const text = value.slice(0, MAX_TEXT_LENGTH);
  // Consume every scheme, including unsupported ones, so a trusted-looking
  // link nested in another link's path or query is never picked up.
  for (const match of text.matchAll(/(?:\b[a-z][a-z0-9+.-]*:\/\/|\b(?:www\.|mobile\.)?(?:x|twitter)\.com\/)[^\s<>"“”‘’`]+/giu)) {
    if (match.index && /[\p{L}\p{N}_@/\\:=.-]/u.test(text[match.index - 1])) continue;
    const candidate = match[0].replace(/[.,!?;:)\]}]+$/u, "");
    let link = parseTweetUrl(candidate);
    if (!link) {
      // Share links carry tracking parameters; the tweet is the path alone.
      const bare = candidate.replace(/[?#].*$/u, "");
      if (bare !== candidate) link = parseTweetUrl(bare);
    }
    if (link) return link;
  }
  return null;
}
