export type BoostTweet = {
  id: string;
  handle: string;
  name?: string;
  text?: string;
  lang?: string;
  cut?: true;
  hasMedia?: true;
  shot?: true;
};
export const BOOST_TWEET_TEXT_MAX_BYTES: number;
export const BOOST_TWEET_NAME_MAX_CHARS: number;
export function normalizeBoostTweet(value: unknown): BoostTweet | null;
export function boostTweetWithoutShot(tweet: unknown): BoostTweet | null;
export function fitBoostTweetText(value: unknown): { text: string; cut: boolean };
export function boostTweetUrl(tweet: { id?: unknown; handle?: unknown } | null | undefined): string;
export function boostTweetTimeMs(id: unknown): number | null;
export function parseTweetUrl(value: unknown): { id: string; handle: string } | null;
export function boostTweetForIndex(
  value: unknown,
  context?: { action?: string; media?: { source?: string; mime?: string } | null; articleDeclared?: boolean },
): BoostTweet | null;
