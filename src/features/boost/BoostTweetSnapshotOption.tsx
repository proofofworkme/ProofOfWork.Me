import { useEffect, useId, useRef, useState } from "react";
import { ImagePlus, RefreshCw, X } from "lucide-react";
import { fetchProofApiJson, ProofApiRequestError } from "../../shared/api/proofApiClient";
import type { BitcoinNetwork } from "../../shared/bitcoin/networks";
import { compressImageToBudget, TWEET_SHOT_BUDGET_BYTES } from "../../shared/media/imageCompress";
import { TweetSnapshotCard } from "../../shared/media/TweetSnapshotCard";
import type { TweetLink } from "../../shared/media/tweetLinks.mjs";
import {
  BOOST_TWEET_NAME_MAX_CHARS,
  BOOST_TWEET_TEXT_MAX_BYTES,
  normalizeBoostTweet,
  type BoostTweet,
} from "../../shared/protocol/boostTweet.mjs";
import {
  buildAttachmentPayloads,
  MAX_ATTACHMENT_BYTES,
  type MailAttachment,
} from "../../shared/protocol/mailAttachment";
import {
  base64FromBase64Url,
  base64UrlEncodeBytes,
  byteLength,
  sha256Hex,
} from "../../shared/utils/encoding";
import { formatBytes } from "../../functions";
import {
  boostTweetDraftHasShot,
  boostTweetEncodedBytes,
  type BoostTweetDraft,
} from "./boostTweetDraft.mjs";

type PreviewAnswer = { status?: string; tweet?: unknown };
// Value, script length and OP_RETURN push overhead of one data output.
const DATA_OUTPUT_OVERHEAD_BYTES = 15;
const LOOKUP_DELAY_MS = 500;

function feeProofs(bytes: number, feeRate: number) {
  return Number.isFinite(feeRate) && feeRate > 0 ? Math.ceil(bytes * feeRate) : 0;
}

function attachmentOutputBytes(attachment: MailAttachment) {
  return buildAttachmentPayloads(attachment)
    .reduce((total, payload) => total + byteLength(payload) + DATA_OUTPUT_OVERHEAD_BYTES, 0);
}

/**
 * The composer's snapshot option for the tweet a draft links to. It reads the
 * tweet's public text through this node, never from X in the browser, and
 * shrinks a screenshot on the device. It signs and sends nothing.
 */
export function BoostTweetSnapshotOption({
  attachment,
  disabled,
  draft,
  feeRate,
  link,
  network,
  onAttachment,
  onDraft,
  problem,
  tweet,
}: {
  attachment?: MailAttachment;
  disabled: boolean;
  draft: BoostTweetDraft;
  feeRate: number;
  link: TweetLink;
  network: BitcoinNetwork;
  onAttachment: (attachment: MailAttachment | undefined) => void;
  onDraft: (update: (current: BoostTweetDraft) => BoostTweetDraft) => void;
  problem?: string;
  tweet?: BoostTweet;
}) {
  const ids = useId();
  const sectionRef = useRef<HTMLFieldSetElement>(null);
  const [attempt, setAttempt] = useState(0);
  const handledAttempt = useRef(0);
  const [shotBusy, setShotBusy] = useState(false);
  const [shotError, setShotError] = useState("");
  const active = draft.enabled && draft.id === link.id && draft.support !== "unsupported";
  const hasShot = boostTweetDraftHasShot(draft, attachment);
  const otherFile = Boolean(attachment) && !hasShot;

  // One lookup per tweet and per explicit retry. It also tells the composer
  // whether this node keeps snapshots at all: a node without the route would
  // index the post and silently drop the snapshot, so nothing is offered there.
  useEffect(() => {
    if (!draft.enabled || draft.id !== link.id || draft.support === "unsupported") return;
    // Reopening the composer or re-ticking the option keeps what the poster
    // already reviewed or typed; only a new tweet or an explicit retry reloads.
    const retry = attempt !== handledAttempt.current;
    handledAttempt.current = attempt;
    if (!retry && draft.support === "ready" && draft.lookup !== "idle") return;
    const id = link.id, controller = new AbortController();
    const update = (change: (current: BoostTweetDraft) => BoostTweetDraft) =>
      onDraft(current => current.id === id && !controller.signal.aborted ? change(current) : current);
    update(current => ({ ...current, lookup: "loading", support: current.support === "ready" ? "ready" : "checking" }));
    const timer = window.setTimeout(() => {
      void fetchProofApiJson<PreviewAnswer>(`/api/v1/boost/tweet-preview?id=${encodeURIComponent(id)}`, network,
        { signal: controller.signal, timeoutMs: 15_000 })
        .then(answer => {
          const loaded = answer?.status === "ok" ? normalizeBoostTweet(answer.tweet) : null;
          if (loaded && loaded.id === id) {
            update(current => ({
              ...current, support: "ready", lookup: "loaded", handle: loaded.handle, name: loaded.name ?? "",
              text: loaded.text ?? "", lang: loaded.lang ?? "", hasMedia: loaded.hasMedia === true, cut: loaded.cut === true,
            }));
          } else if (answer?.status === "ok" || answer?.status === "unavailable") {
            update(current => ({ ...current, support: "ready", lookup: "unavailable" }));
          } else if (answer?.status === "limited") {
            update(current => ({ ...current, support: "ready", lookup: "limited" }));
          } else {
            update(current => ({ ...current, enabled: false, support: "unsupported", lookup: "idle" }));
          }
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          const status = error instanceof ProofApiRequestError ? error.status : 0;
          if (status === 429) update(current => ({ ...current, support: "ready", lookup: "limited" }));
          else if (status === 404 || status === 405 || status === 501) {
            update(current => ({ ...current, enabled: false, support: "unsupported", lookup: "idle" }));
          } else update(current => ({ ...current, support: current.support === "ready" ? "ready" : "unknown", lookup: "unavailable" }));
        });
    }, LOOKUP_DELAY_MS);
    return () => {
      window.clearTimeout(timer);
      // A lookup cut short must not leave the draft stuck on "loading".
      onDraft(current => current.id === id && current.lookup === "loading" && !controller.signal.aborted ? { ...current, lookup: "idle" } : current);
      controller.abort();
    };
    // The draft's own fields are written here; only these inputs start a lookup.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.enabled, draft.id, link.id, network, attempt]);

  async function addShot(file: Blob) {
    if (shotBusy || disabled || otherFile) return;
    const id = link.id;
    setShotBusy(true);
    setShotError("");
    try {
      const image = await compressImageToBudget(file);
      if (image.bytes.byteLength > MAX_ATTACHMENT_BYTES) {
        throw new Error("The screenshot is still too large after shrinking. Crop it to the tweet and try again.");
      }
      const shot: MailAttachment = {
        data: base64UrlEncodeBytes(image.bytes), mime: image.mime, name: `tweet-${id}.webp`,
        sha256: sha256Hex(image.bytes), size: image.bytes.byteLength,
      };
      onAttachment(shot);
      onDraft(current => current.id === id ? {
        ...current, shotSha256: shot.sha256, shotWidth: image.width, shotHeight: image.height,
        shotWithinBudget: image.withinBudget,
      } : current);
    } catch (error) {
      setShotError(error instanceof Error ? error.message : "The screenshot could not be prepared.");
    } finally {
      setShotBusy(false);
    }
  }

  // An image pasted anywhere in the composer form becomes the screenshot while
  // the option is on. Text pastes are left alone.
  const addShotRef = useRef(addShot);
  addShotRef.current = addShot;
  useEffect(() => {
    const form = sectionRef.current?.closest("form");
    if (!form || !active) return;
    const onPaste = (event: ClipboardEvent) => {
      const file = Array.from(event.clipboardData?.files ?? []).find(item => item.type.startsWith("image/"));
      if (!file) return;
      event.preventDefault();
      void addShotRef.current(file);
    };
    form.addEventListener("paste", onPaste);
    return () => form.removeEventListener("paste", onPaste);
  }, [active]);

  const textBytes = byteLength(draft.text.trim());
  const lookupNote = draft.lookup === "loading" ? "Loading the tweet text from X…"
    : draft.lookup === "loaded" ? "Loaded from X. Check it against the tweet before you post."
    : draft.lookup === "limited" ? "Too many lookups right now. Enter the details yourself, or load them again in a minute."
    : draft.lookup === "unavailable" ? draft.support === "ready"
      ? "X did not return this tweet. It may be deleted, private or not supported. Enter the details yourself."
      : "Could not check this node for snapshot support. Load it again, or turn the snapshot off."
    : "";

  return <fieldset className="boost-tweet-snapshot" data-testid="boost-tweet-snapshot" ref={sectionRef}>
    <legend className="boost-tweet-snapshot-legend">Tweet snapshot</legend>
    <label className="boost-tweet-snapshot-toggle">
      <input checked={active} disabled={disabled || draft.support === "unsupported"} type="checkbox"
        onChange={event => {
          const enabled = event.currentTarget.checked;
          onDraft(current => ({ ...current, enabled, id: link.id, handle: current.id === link.id ? current.handle : link.handle }));
        }} />
      <span>Snapshot this tweet</span>
    </label>
    {draft.support === "unsupported" ? <p className="field-note" role="status">Tweet snapshots are not available on this node yet. Your Boost posts as usual, without a snapshot.</p>
      : !active ? <p className="field-note">Keep a permanent copy with your Boost, in case the tweet is deleted.</p> : <>
      <p className="field-note">A snapshot is permanent and public. It stays on the ProofOfWork record even if the tweet is deleted, and it is your copy, not a record from X.</p>
      <div className="boost-tweet-snapshot-author">
        <label htmlFor={`${ids}handle`}>Handle
          <input autoCapitalize="none" autoComplete="off" disabled={disabled} id={`${ids}handle`} maxLength={16}
            onChange={event => { const handle = event.currentTarget.value; onDraft(current => ({ ...current, handle })); }}
            placeholder="jack" spellCheck={false} type="text" value={draft.handle} />
        </label>
        <label htmlFor={`${ids}name`}>Display name (optional)
          <input autoComplete="off" disabled={disabled} id={`${ids}name`} maxLength={BOOST_TWEET_NAME_MAX_CHARS}
            onChange={event => { const name = event.currentTarget.value; onDraft(current => ({ ...current, name })); }}
            type="text" value={draft.name} />
        </label>
      </div>
      <div className="boost-tweet-snapshot-status">
        <p className="field-note" role="status">{lookupNote}</p>
        <button className="secondary small" disabled={disabled || draft.lookup === "loading"} type="button"
          onClick={() => setAttempt(value => value + 1)}>
          <span className="button-content">
            <RefreshCw className={draft.lookup === "loading" ? "refresh-spin" : undefined} size={15} aria-hidden="true" />
            <span>Load from X again</span>
          </span>
        </button>
      </div>
      <label className="boost-tweet-snapshot-toggle">
        <input checked={draft.saveText} disabled={disabled} type="checkbox"
          onChange={event => { const saveText = event.currentTarget.checked; onDraft(current => ({ ...current, saveText })); }} />
        <span>Keep the tweet text</span>
      </label>
      {draft.saveText ? <div className="boost-tweet-snapshot-fields">
        <label htmlFor={`${ids}text`}>Tweet text
          <textarea disabled={disabled} id={`${ids}text`} rows={4} value={draft.text}
            onChange={event => { const text = event.currentTarget.value; onDraft(current => ({ ...current, text })); }} />
        </label>
        <p className={textBytes > BOOST_TWEET_TEXT_MAX_BYTES ? "field-note bad" : "field-note"}>
          <span className="counter">{textBytes.toLocaleString()} / {BOOST_TWEET_TEXT_MAX_BYTES.toLocaleString()} bytes</span>
          {textBytes > BOOST_TWEET_TEXT_MAX_BYTES ? " The end will be cut and the snapshot marked as cut." : ""}
        </p>
      </div> : null}
      <div className="boost-tweet-snapshot-shot">
        <label className={`attachment-picker${otherFile || disabled || shotBusy ? " disabled" : ""}`}>
          <input accept="image/*" className="file-input" disabled={disabled || otherFile || shotBusy} type="file"
            onChange={event => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (file) void addShot(file);
            }} />
          <span className="button-content">
            {shotBusy ? <RefreshCw className="refresh-spin" size={16} aria-hidden="true" /> : <ImagePlus size={16} aria-hidden="true" />}
            <span>{shotBusy ? "Shrinking…" : hasShot ? "Replace screenshot" : "Add a screenshot"}</span>
          </span>
        </label>
        <span className="field-note">{otherFile
          ? "This Boost already has a file attached. A Boost carries one file, so remove it to add a screenshot."
          : `Choose or paste your own screenshot of the tweet. It is shrunk on this device, aiming for ${formatBytes(TWEET_SHOT_BUDGET_BYTES)} or less.`}</span>
      </div>
      {shotError ? <p className="field-note bad" role="alert">{shotError}</p> : null}
      {hasShot && attachment ? <div className="boost-tweet-snapshot-shot-result" data-testid="boost-tweet-shot">
        <img alt="Your screenshot of the tweet, as it will be saved" src={`data:${attachment.mime};base64,${base64FromBase64Url(attachment.data)}`} />
        <div>
          <p>{draft.shotWidth.toLocaleString()} × {draft.shotHeight.toLocaleString()} px · {attachment.size.toLocaleString()} bytes</p>
          <p className="field-note">About {feeProofs(attachmentOutputBytes(attachment), feeRate).toLocaleString()} proofs of miner fee at {feeRate} proofs/vB.</p>
          {draft.shotWithinBudget ? null : <p className="field-note bad">Larger than the {formatBytes(TWEET_SHOT_BUDGET_BYTES)} target even at the smallest setting. Crop it closer to the tweet to pay less.</p>}
          <button className="secondary small" disabled={disabled} type="button"
            onClick={() => { onAttachment(undefined); onDraft(current => ({ ...current, shotSha256: "", shotWidth: 0, shotHeight: 0, shotWithinBudget: true })); }}>
            <span className="button-content"><X size={15} aria-hidden="true" /><span>Remove screenshot</span></span>
          </button>
        </div>
      </div> : null}
      {problem ? <p className="field-note bad" role="status">{problem}</p> : null}
      {tweet ? <>
        <TweetSnapshotCard note="Review this copy. It is saved with your Boost exactly as shown." tweet={tweet} />
        <p className="field-note">The snapshot adds about {boostTweetEncodedBytes(tweet).toLocaleString()} bytes to this Boost, about {feeProofs(boostTweetEncodedBytes(tweet), feeRate).toLocaleString()} proofs of miner fee at {feeRate} proofs/vB{tweet.shot ? ", plus the screenshot" : ""}.</p>
      </> : null}
    </>}
  </fieldset>;
}
