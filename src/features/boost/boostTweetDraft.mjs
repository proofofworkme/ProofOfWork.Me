// The composer's working copy of a tweet snapshot, and the one place it turns
// into the committed `tweet` object. The draft is local display state; only
// what boostTweetFromDraft returns is signed and paid for.
import { fitBoostTweetText, normalizeBoostTweet } from "../../shared/protocol/boostTweet.mjs";

const SHOT_MIMES = new Set(["image/webp", "image/png", "image/jpeg", "image/gif", "image/avif"]);

export const EMPTY_BOOST_TWEET_DRAFT = Object.freeze({
  enabled: false,
  // The tweet this draft's fields were entered or loaded for.
  id: "",
  // "checking" until the node answers; "unsupported" when it has no snapshot route.
  support: "unknown",
  // idle | loading | loaded | unavailable | limited
  lookup: "idle",
  saveText: true,
  handle: "",
  name: "",
  text: "",
  lang: "",
  hasMedia: false,
  cut: false,
  // sha256 of the attachment this composer made as the tweet's screenshot.
  shotSha256: "",
  shotWidth: 0,
  shotHeight: 0,
  shotWithinBudget: true,
});

/** A draft for a different tweet starts over; the same tweet keeps its fields. */
export function boostTweetDraftForLink(draft, link) {
  if (!link) return draft;
  if (draft.id === link.id) return draft;
  return { ...EMPTY_BOOST_TWEET_DRAFT, enabled: draft.enabled, support: draft.support, id: link.id, handle: link.handle };
}

/** True when the post's attachment is the screenshot this draft made. */
export function boostTweetDraftHasShot(draft, attachment) {
  return Boolean(draft.shotSha256) && attachment?.sha256 === draft.shotSha256 &&
    SHOT_MIMES.has(String(attachment?.mime ?? "").toLowerCase());
}

/**
 * `{}` when the post carries no snapshot, `{ tweet }` when it carries a valid
 * one, `{ problem }` when the option is on but the snapshot cannot be signed
 * as entered or the node has not confirmed it keeps snapshots. The tweet is always the shared normalizer's canonical output.
 */
export function boostTweetFromDraft(draft, link, attachment) {
  if (!draft?.enabled || !link || draft.support === "unsupported") return {};
  // The option is on but the node has not confirmed it keeps snapshots. A
  // node that does not would index the post and drop the snapshot unseen.
  if (draft.support !== "ready") {
    return { problem: draft.lookup === "loading"
      ? "Checking this node for tweet snapshot support…"
      : "Snapshot support is not confirmed for this node. Load the tweet again, or turn the snapshot off." };
  }
  if (draft.id !== link.id) return { problem: "The tweet link changed. Review the snapshot again." };
  const handle = String(draft.handle ?? "").trim().replace(/^@/u, "");
  if (!/^[A-Za-z0-9_]{1,15}$/u.test(handle)) return { problem: "Enter the tweet’s handle, up to 15 letters, numbers or underscores." };
  const shot = boostTweetDraftHasShot(draft, attachment);
  const fitted = draft.saveText ? fitBoostTweetText(draft.text) : { text: "", cut: false };
  if (!fitted.text && !shot) return { problem: "Add the tweet text or a screenshot, or turn the snapshot off." };
  const name = String(draft.name ?? "").trim();
  const tweet = normalizeBoostTweet({
    id: link.id,
    handle,
    ...(name ? { name } : {}),
    ...(fitted.text ? { text: fitted.text } : {}),
    ...(fitted.text && draft.lang ? { lang: draft.lang } : {}),
    ...(fitted.text && (fitted.cut || draft.cut) ? { cut: true } : {}),
    ...(fitted.text && draft.hasMedia ? { hasMedia: true } : {}),
    ...(shot ? { shot: true } : {}),
  });
  return tweet ? { tweet } : { problem: "The snapshot has a character or a name that cannot be saved. Edit it and try again." };
}

/** Bytes the snapshot adds to the Boost's protocol output, base64url-encoded. */
export function boostTweetEncodedBytes(tweet) {
  if (!tweet) return 0;
  const jsonBytes = new TextEncoder().encode(`,"tweet":${JSON.stringify(tweet)}`).length;
  return Math.ceil(jsonBytes * 4 / 3);
}
