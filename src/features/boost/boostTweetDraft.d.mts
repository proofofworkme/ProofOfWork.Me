import type { BoostTweet } from "../../shared/protocol/boostTweet.mjs";

export type BoostTweetDraft = {
  enabled: boolean;
  id: string;
  support: "unknown" | "checking" | "ready" | "unsupported";
  lookup: "idle" | "loading" | "loaded" | "unavailable" | "limited";
  saveText: boolean;
  handle: string;
  name: string;
  text: string;
  lang: string;
  hasMedia: boolean;
  cut: boolean;
  shotSha256: string;
  shotWidth: number;
  shotHeight: number;
  shotWithinBudget: boolean;
};
export const EMPTY_BOOST_TWEET_DRAFT: Readonly<BoostTweetDraft>;
export function boostTweetDraftForLink(draft: BoostTweetDraft, link: { id: string; handle: string } | null): BoostTweetDraft;
export function boostTweetDraftHasShot(draft: BoostTweetDraft, attachment?: { sha256?: string; mime?: string } | null): boolean;
export function boostTweetFromDraft(
  draft: BoostTweetDraft,
  link: { id: string; handle: string } | null,
  attachment?: { sha256?: string; mime?: string } | null,
): { tweet?: BoostTweet; problem?: string };
export function boostTweetEncodedBytes(tweet: BoostTweet | null | undefined): number;
