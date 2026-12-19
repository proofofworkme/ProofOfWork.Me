import { ArrowUpRight, EyeOff } from "lucide-react";
import {
  boostTweetTimeMs,
  boostTweetUrl,
  normalizeBoostTweet,
  type BoostTweet,
} from "../protocol/boostTweet.mjs";
import "./tweetSnapshot.css";

const tweetTime = new Intl.DateTimeFormat(undefined, {
  year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
});

/**
 * A tweet as the poster committed it with their Boost. Nothing is requested
 * from X: no script, no iframe, no avatar. The copy is the poster's claim and
 * the card says so; the link is the only way to compare it with the original.
 */
export function TweetSnapshotCard({
  hidden = false,
  note,
  tweet,
}: {
  /** The node withholds this snapshot under its reader policy. */
  hidden?: boolean;
  /** Replaces the default provenance line, for a composer review. */
  note?: string;
  tweet?: BoostTweet | null;
}) {
  if (hidden) {
    return <div className="tweet-snapshot-card tweet-snapshot-hidden" data-testid="tweet-snapshot-hidden">
      <EyeOff aria-hidden="true" size={15} />
      <p>Tweet snapshot hidden. ProofOfWork.Me does not show this Boost’s copy of a tweet.</p>
    </div>;
  }
  const snapshot = normalizeBoostTweet(tweet);
  if (!snapshot) return null;
  const url = boostTweetUrl(snapshot);
  const postedMs = boostTweetTimeMs(snapshot.id);
  return <figure className="tweet-snapshot-card" data-testid="tweet-snapshot-card">
    <figcaption className="tweet-snapshot-head">
      <span className="tweet-snapshot-label">Tweet snapshot</span>
      <span className="tweet-snapshot-author">
        {snapshot.name ? <strong dir="auto">{snapshot.name}</strong> : null}
        <span>@{snapshot.handle}</span>
        {postedMs === null ? null : <time dateTime={new Date(postedMs).toISOString()}>{tweetTime.format(postedMs)}</time>}
      </span>
    </figcaption>
    {snapshot.text ? <blockquote className="tweet-snapshot-text" cite={url} dir="auto" lang={snapshot.lang}>{snapshot.text}</blockquote> : null}
    {snapshot.cut || snapshot.hasMedia || snapshot.shot ? <ul className="tweet-snapshot-facts">
      {snapshot.cut ? <li>The text was cut to fit. The original is longer.</li> : null}
      {snapshot.hasMedia ? <li>The original has media that this text copy does not include.</li> : null}
      {snapshot.shot ? <li>The attached image is the poster’s screenshot of this tweet.</li> : null}
    </ul> : null}
    <div className="tweet-snapshot-footer">
      <span>{note ?? "The poster’s copy, saved with this Boost. Not checked against X."}</span>
      <a href={url} target="_blank" rel="noopener noreferrer">Open on X <ArrowUpRight size={14} aria-hidden="true" /></a>
    </div>
  </figure>;
}
