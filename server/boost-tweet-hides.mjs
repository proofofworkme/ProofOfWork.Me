// Applies the first-party hide list to Boost API responses. See
// boost-tweet-hide-list.mjs for what a hide is and is not.
import { normalizeBoostTweet } from "./boost-tweet.mjs";
import { BOOST_TWEET_HIDE_LIST } from "./boost-tweet-hide-list.mjs";

export const BOOST_TWEET_HIDE_REASONS = Object.freeze(["copyright", "privacy", "legal", "other"]);

/** Returns the set of hidden Boost txids, or throws on any malformed list. */
export function boostTweetHideTxids(list) {
  if (!Array.isArray(list)) throw new Error("Boost tweet hide list must be an array.");
  const txids = new Set();
  for (const entry of list) {
    const hiddenAt = entry?.hiddenAt;
    if (!entry || typeof entry !== "object" || Array.isArray(entry) ||
        typeof entry.txid !== "string" || !/^[0-9a-f]{64}$/u.test(entry.txid) ||
        typeof hiddenAt !== "string" || !/^\d{4}-\d{2}-\d{2}$/u.test(hiddenAt) ||
        new Date(`${hiddenAt}T00:00:00Z`).toISOString().slice(0, 10) !== hiddenAt ||
        !BOOST_TWEET_HIDE_REASONS.includes(entry.reason) || txids.has(entry.txid)) {
      throw new Error("Boost tweet hide list has a malformed or duplicate entry.");
    }
    txids.add(entry.txid);
  }
  return txids;
}

export function createBoostTweetHides(list) {
  const txids = boostTweetHideTxids(list);
  return {
    count: txids.size,
    isHidden: txid => txids.has(String(txid ?? "").toLowerCase()),
  };
}

// Validated at import: a malformed tracked list fails API startup.
export const boostTweetHides = createBoostTweetHides(BOOST_TWEET_HIDE_LIST);

function indexedSnapshot(item) {
  const kind = String(item?.kind ?? "").trim().toLowerCase();
  if ((kind !== "boost-post" && kind !== "boost-reply") || item?.valid === false || item?.article) return null;
  return normalizeBoostTweet(item?.tweet);
}

/**
 * What a Boost API item says about its snapshot: nothing, the snapshot, or
 * that one exists and is withheld. A withheld screenshot also withholds the
 * media pointer, because that attachment is the snapshot.
 */
export function boostTweetFeedFields(item, hides = boostTweetHides) {
  const tweet = indexedSnapshot(item);
  if (!tweet) return {};
  if (!hides.isHidden(item?.txid)) return { tweet };
  return { tweetHidden: true, ...(tweet.shot ? { withholdMedia: true } : {}) };
}

/** Keyword-search values for a snapshot. Withheld snapshots are not searchable. */
export function boostTweetSearchValues(item, hides = boostTweetHides) {
  const { tweet } = boostTweetFeedFields(item, hides);
  return tweet ? [tweet.text, tweet.handle, tweet.name] : [];
}
