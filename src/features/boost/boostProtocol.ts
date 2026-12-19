import { encodeTextBase64Url } from "../../shared/utils/encoding";
import type { BitcoinNetwork } from "../../shared/bitcoin/networks";
import type { MailAttachment } from "../../shared/protocol/mailAttachment";
import { boostListingPriceSats } from "./boostNumeric";
import type { PublishArticleMetadata } from "../../shared/protocol/publishArticle.mjs";
import { normalizeBoostTweet, type BoostTweet } from "../../shared/protocol/boostTweet.mjs";

export const BOOST_ACTION_PAYMENT_SATS = 546;
export const BOOST_LISTING_ANCHOR_VALUE_SATS = 546;
export const BOOST_LISTING_ANCHOR_VOUT = 2;
export const BOOST_POST_MAX_CHARS = 140;
export const BOOST_PROTOCOL_PREFIX = "pwb1:";
export const BOOST_PROFILE_INTENT_STORAGE_KEY =
  "proofofwork.boost.profileIntent.v1";
export const BOOST_SALE_AUTH_VERSION = "pwb-sale-v1";
/** Image types the indexer accepts behind a tweet snapshot's `shot` claim. */
export const BOOST_TWEET_SHOT_MIMES: ReadonlySet<string> = new Set([
  "image/webp", "image/png", "image/jpeg", "image/gif", "image/avif",
]);

export type BoostPaidAction = "like" | "reboost" | "tip";
export type BoostFollowAction = "follow" | "unfollow";
export type BoostFeedMode = "timeline" | "profile" | "listings";
export type BoostProfileTab =
  | "boosts"
  | "replies"
  | "purchased"
  | "likes"
  | "replies-to";
export type BoostTimelineMode = "all" | "following";

export type BoostProfileImage = {
  mime?: string;
  name?: string;
  sha256?: string;
  txid?: string;
  size?: number;
  source?: string;
  positionX?: number;
  positionY?: number;
  url?: string;
};

export type BoostProfile = {
  address: string;
  id?: string;
  image?: BoostProfileImage | null;
  banner?: BoostProfileImage | null;
  name?: string;
  profileId?: string;
};

export type BoostFeedItem = {
  article?: PublishArticleMetadata;
  articleBody?: string;
  articleVerification?: "canonical-same-tx-pwm1-message-v1" | "canonical-linked-powcat1-article-v2";
  eventId?: string | number;
  actionCount?: number;
  actionSignalSats?: number;
  actionSignalQ8?: string;
  actionSignalSatsExact?: string;
  authorAddress: string;
  authorDisplay?: string;
  authorId?: string;
  boostTxid?: string;
  confirmed: boolean;
  createdAt: string;
  currentOwnerAddress?: string;
  currentOwnerId?: string;
  followerCount?: number;
  followingCount?: number;
  kind: string;
  listing?: {
    listingTxid?: string;
    priceSats?: number;
    sellerAddress?: string;
  } | null;
  listingPriceSats?: number;
  media?: {
    data?: string;
    mime?: string;
    name?: string;
    sha256?: string;
    size?: number;
    source?: string;
    url?: string;
  };
  proofSignalSats: number;
  proofSignalQ8?: string;
  proofSignalSatsExact?: string;
  proofSignalUsd?: number;
  signalIncrementSats?: number;
  signalIncrementQ8?: string;
  signalIncrementSatsExact?: string;
  quotedPost?: BoostFeedItem;
  quoteTxid?: string;
  reboostedPost?: BoostFeedItem;
  replyCount?: number;
  reboostCount?: number;
  likeCount?: number;
  tipCount?: number;
  tipSatsExact?: string;
  tipWorkSubatomsExact?: string;
  network?: BitcoinNetwork;
  signalSats?: number;
  signalUsd?: number;
  targetTxid?: string;
  text: string;
  totalSignalQ8?: string;
  totalSignalSats?: number;
  totalSignalSatsExact?: string;
  totalSignalUsd?: number;
  /** The poster's own committed copy of a tweet. It is not evidence from X. */
  tweet?: BoostTweet;
  /** The node withholds this Boost's tweet snapshot under its reader policy. */
  tweetHidden?: boolean;
  txid: string;
  viewerFollowsAuthor?: boolean;
  viewerLiked?: boolean;
  viewerReboosted?: boolean;
  workSignal?: string;
  workSignalSubatoms?: string;
  workSignalUsd?: number;
  workSignalValueQ8?: string;
  workSignalValueSats?: number;
  workSignalValueSatsExact?: string;
  profile?: BoostProfile;
};

export type BoostFeedPayload = {
  complete?: boolean;
  snapshotId?: string;
  indexedThroughBlock?: number;
  indexedThroughBlockHash?: string;
  provenance?: {
    model?: string;
    eventCount?: number;
    pages?: number;
    identityRegistry?: {
      model?: string;
      status?: string;
      reason?: string;
    } | null;
  };
  hasMore?: boolean;
  nextCursor?: string;
  start?: number;
  end?: number;
  signalStats?: {
    totalSignalQ8: string;
    totalSignalSatsExact: string;
    proofSignalQ8: string;
    proofSignalSatsExact: string;
    totalSignalUsd: number;
    workSignalSubatoms: string;
  };
  btcUsd?: number;
  graph?: {
    followingCount?: number;
    viewerAddress?: string;
  };
  indexedAt?: string;
  items?: BoostFeedItem[];
  mode?: BoostFeedMode;
  network?: BitcoinNetwork;
  profile?: string;
  profileSubject?: {
    address?: string;
    resolved?: boolean;
    displayName?: string;
    followerCount?: number;
    followingCount?: number;
    id?: string;
    profile?: BoostProfile;
    proofSignalSats?: number;
    proofSignalQ8?: string;
    proofSignalSatsExact?: string;
    purchasedCount?: number;
    query: string;
    replyCount?: number;
    repliesToCount?: number;
    boostCount?: number;
    likeCount?: number;
    totalSignalSats?: number;
    totalSignalQ8?: string;
    totalSignalSatsExact?: string;
    totalSignalUsd?: number;
    viewerFollowsProfile?: boolean;
    workSignalSubatoms?: string;
  };
  profileTab?: BoostProfileTab;
  profileTabs?: Record<BoostProfileTab, number>;
  source?: string;
  stats?: {
    confirmed?: number;
    pending?: number;
    total?: number;
  };
  totalCount?: number;
  view?: BoostTimelineMode;
};

export type BoostFollowTarget = {
  targetAddress: string;
  targetId?: string;
};

export type BoostIdentityIntent = {
  address: string;
  createdAt: string;
  id: string;
  message: string;
  network: BitcoinNetwork;
  signature: string;
};

export type BoostSaleAuthorization = {
  anchorScriptPubKey?: string;
  anchorSigHashType?: number;
  anchorType?: string;
  anchorValueSats: number;
  anchorVout: number;
  boostTxid: string;
  buyerAddress?: string;
  expiresAt?: string;
  nonce: string;
  priceSats: number;
  saleTicketValueSats: number;
  saleTicketVout: number;
  sellerAddress: string;
  sellerPublicKey?: string;
  version: typeof BOOST_SALE_AUTH_VERSION;
};

export type BoostMarketplaceListing = {
  boostTxid: string;
  confirmed: boolean;
  createdAt: string;
  listingId: string;
  network: BitcoinNetwork;
  priceSats: number;
  sellerAddress: string;
  text: string;
  txid: string;
};

export type PowIdRecordLike = {
  confirmed?: boolean;
  id: string;
  network?: BitcoinNetwork;
  ownerAddress: string;
  receiveAddress?: string;
};

export function normalizeBoostTxid(value: unknown) {
  const txid = String(value ?? "").trim().toLowerCase();
  return /^[0-9a-f]{64}$/u.test(txid) ? txid : "";
}

export function normalizeBoostId(value: unknown) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/^@/u, "")
    .replace(/@proofofwork\.me$/u, "");
}

export function boostPostText(value: string) {
  return value.trim().slice(0, BOOST_POST_MAX_CHARS);
}

export function buildBoostActionPayload(action: BoostPaidAction, targetTxid: string) {
  const txid = normalizeBoostTxid(targetTxid);
  if (!txid) {
    throw new Error("Boost action target txid is invalid.");
  }
  return `${BOOST_PROTOCOL_PREFIX}${action}:${txid}`;
}

export function buildBoostPostPayload({
  attachment,
  message,
  proofSignalSats = 0,
  quoteTxid,
  tweet,
  workSignalSubatoms = "0",
}: {
  attachment?: MailAttachment;
  message: string;
  proofSignalSats?: number;
  quoteTxid?: string;
  tweet?: BoostTweet;
  workSignalSubatoms?: string;
}) {
  const text = boostPostText(message);
  if (!text && !attachment) {
    throw new Error("Enter a Boost post or attach a file.");
  }
  // The same rules the indexer applies. A snapshot it would drop is refused
  // here, before the poster pays for it.
  const snapshot = tweet === undefined ? null : normalizeBoostTweet(tweet);
  if (tweet !== undefined && !snapshot) {
    throw new Error("The tweet snapshot is not valid. Review it and try again.");
  }
  if (snapshot?.shot && !BOOST_TWEET_SHOT_MIMES.has((attachment?.mime ?? "").toLowerCase())) {
    throw new Error("A tweet screenshot needs its image attached to the same Boost.");
  }
  const signalSats = proofSignalSats;
  if (!Number.isSafeInteger(signalSats) || signalSats < 0) {
    throw new Error("Boost proof signal must be a non-negative whole number.");
  }
  const normalizedQuoteTxid = quoteTxid ? normalizeBoostTxid(quoteTxid) : "";
  if (quoteTxid && !normalizedQuoteTxid) {
    throw new Error("Boost quote target txid is invalid.");
  }
  if (!/^(?:0|[1-9]\d*)$/u.test(workSignalSubatoms)) {
    throw new Error("Boost WORK signal must use exact non-negative subatoms.");
  }
  const post = {
    v: 1,
    text,
    ...(attachment
      ? {
          media: {
            mime: attachment.mime,
            name: attachment.name,
            sha256: attachment.sha256,
            size: attachment.size,
            source: "same-tx-pwm1-attachment",
          },
        }
      : {}),
    ...(signalSats > 0 ? { proofSignalSats: signalSats } : {}),
    ...(BigInt(workSignalSubatoms) > 0n ? { workSignalSubatoms } : {}),
    ...(normalizedQuoteTxid ? { quoteTxid: normalizedQuoteTxid } : {}),
    ...(snapshot ? { tweet: snapshot } : {}),
  };
  return `${BOOST_PROTOCOL_PREFIX}post:${encodeTextBase64Url(JSON.stringify(post))}`;
}

export function buildBoostFollowPayload(
  action: BoostFollowAction,
  { targetAddress, targetId }: BoostFollowTarget,
) {
  const address = targetAddress.trim();
  if (!address) {
    throw new Error("Choose a Boost profile to follow.");
  }
  const target = {
    v: 1,
    targetAddress: address,
    ...(normalizeBoostId(targetId) ? { targetId: normalizeBoostId(targetId) } : {}),
  };
  return `${BOOST_PROTOCOL_PREFIX}${action}:${encodeTextBase64Url(JSON.stringify(target))}`;
}

export function buildBoostReplyPayload({
  profileId,
  targetTxid,
  text,
}: {
  profileId?: string;
  targetTxid: string;
  text: string;
}) {
  const txid = normalizeBoostTxid(targetTxid);
  if (!txid) {
    throw new Error("Boost reply target txid is invalid.");
  }
  const post = {
    v: 1,
    text: boostPostText(text),
    ...(normalizeBoostId(profileId) ? { profileId: normalizeBoostId(profileId) } : {}),
  };
  if (!post.text) {
    throw new Error("Enter a Boost reply.");
  }
  return `${BOOST_PROTOCOL_PREFIX}reply:${txid}:${encodeTextBase64Url(JSON.stringify(post))}`;
}

export function buildBoostTransferPayload(
  boostTxid: string,
  newOwnerAddress: string,
) {
  const txid = normalizeBoostTxid(boostTxid);
  const address = newOwnerAddress.trim();
  if (!txid) {
    throw new Error("Boost transfer target txid is invalid.");
  }
  if (!address) {
    throw new Error("Enter a new Boost owner address or ID.");
  }
  return `${BOOST_PROTOCOL_PREFIX}t:${txid}:${address}`;
}

export function boostSaleAuthorizationDraft({
  anchorScriptPubKey,
  buyerAddress,
  boostTxid,
  priceSats,
  sellerAddress,
  sellerPublicKey,
}: {
  anchorScriptPubKey?: string;
  buyerAddress?: string;
  boostTxid: string;
  priceSats: number;
  sellerAddress: string;
  sellerPublicKey?: string;
}): BoostSaleAuthorization {
  const normalizedBoostTxid = normalizeBoostTxid(boostTxid);
  if (!normalizedBoostTxid) {
    throw new Error("Boost listing needs a valid Boost txid.");
  }
  const normalizedPrice = boostListingPriceSats(priceSats);
  if (normalizedPrice === null) {
    throw new Error("Boost listing price must be at least 1 proof.");
  }
  return {
    anchorScriptPubKey,
    anchorSigHashType: 0x83,
    anchorType: "sale-ticket-v1",
    anchorValueSats: BOOST_LISTING_ANCHOR_VALUE_SATS,
    anchorVout: BOOST_LISTING_ANCHOR_VOUT,
    boostTxid: normalizedBoostTxid,
    buyerAddress: buyerAddress?.trim() || undefined,
    nonce: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`,
    priceSats: normalizedPrice,
    saleTicketValueSats: BOOST_LISTING_ANCHOR_VALUE_SATS,
    saleTicketVout: BOOST_LISTING_ANCHOR_VOUT,
    sellerAddress: sellerAddress.trim(),
    sellerPublicKey: sellerPublicKey?.trim().toLowerCase() || undefined,
    version: BOOST_SALE_AUTH_VERSION,
  };
}

export function buildBoostListingPayload(authorization: BoostSaleAuthorization) {
  return `${BOOST_PROTOCOL_PREFIX}list5:${encodeTextBase64Url(JSON.stringify(authorization))}`;
}

export function buildBoostProfilePayload({
  id,
  intent,
  name,
  image,
  banner,
}: {
  id?: string;
  intent?: BoostIdentityIntent;
  name?: string;
  image?: BoostProfileImage | null;
  banner?: BoostProfileImage | null;
}) {
  const profileId = normalizeBoostId(id ?? "");
  if (!profileId && image === undefined && banner === undefined) {
    throw new Error("Choose a confirmed ProofOfWork ID.");
  }
  const profile = {
    ...(profileId ? { id: profileId, profileId, name: name?.trim() || `${profileId}@proofofwork.me` } : {}),
    ...(image !== undefined ? { image } : {}),
    ...(banner !== undefined ? { banner } : {}),
    ...(intent
      ? {
          intent: {
            address: intent.address,
            createdAt: intent.createdAt,
            message: intent.message,
            network: intent.network,
            signature: intent.signature,
          },
        }
      : {}),
  };
  return `${BOOST_PROTOCOL_PREFIX}profile:${encodeTextBase64Url(JSON.stringify(profile))}`;
}

export function boostIdentityIntentMessage({
  address,
  createdAt = new Date().toISOString(),
  id,
  network,
}: {
  address: string;
  createdAt?: string;
  id: string;
  network: BitcoinNetwork;
}) {
  return [
    "ProofOfWork.Me Boost profile intent",
    `network:${network}`,
    `address:${address.trim()}`,
    `id:${normalizeBoostId(id)}@proofofwork.me`,
    `createdAt:${createdAt}`,
  ].join("\n");
}

function profileIntentMap() {
  if (typeof window === "undefined") {
    return {};
  }
  try {
    const parsed = JSON.parse(
      window.localStorage.getItem(BOOST_PROFILE_INTENT_STORAGE_KEY) ?? "{}",
    );
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, BoostIdentityIntent>)
      : {};
  } catch {
    return {};
  }
}

function profileIntentKey(address: string, network: BitcoinNetwork) {
  return `${network}:${address.trim()}`;
}

export function loadBoostIdentityIntent(
  address: string,
  network: BitcoinNetwork,
) {
  const intents = profileIntentMap();
  const key = profileIntentKey(address, network);
  // Preserve old saved intents only when their embedded identity is exact.
  // A lowercased legacy key alone cannot establish ownership of a Base58 address.
  for (const candidate of [intents[key], intents[`${network}:${address.trim().toLowerCase()}`]]) {
    if (candidate?.address === address.trim() && candidate.network === network) return candidate;
  }
  return undefined;
}

export function saveBoostIdentityIntent(intent: BoostIdentityIntent) {
  if (typeof window === "undefined") {
    return;
  }
  const next = {
    ...profileIntentMap(),
    [profileIntentKey(intent.address, intent.network)]: intent,
  };
  window.localStorage.setItem(
    BOOST_PROFILE_INTENT_STORAGE_KEY,
    JSON.stringify(next),
  );
}

export function idsOwnedByAddress(
  records: PowIdRecordLike[],
  address: string,
  network: BitcoinNetwork,
) {
  const normalizedAddress = address.trim();
  if (!normalizedAddress) {
    return [];
  }
  return records
    .filter(
      (record) =>
        record.confirmed !== false &&
        normalizeBoostId(record.id) &&
        record.ownerAddress.trim() === normalizedAddress &&
        (!record.network || record.network === network),
    )
    .sort((left, right) =>
      normalizeBoostId(left.id).localeCompare(normalizeBoostId(right.id)),
    );
}

export function boostRouteHref(
  baseHref: string,
  params: Record<string, string | undefined>,
) {
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value?.trim()) {
      searchParams.set(key, value.trim());
    }
  }
  const query = searchParams.toString();
  if (!query) {
    return baseHref;
  }
  return `${baseHref}${baseHref.includes("?") ? "&" : "?"}${query}`;
}

export function boostProfileRouteValue(item: BoostFeedItem) {
  return (
    item.authorId ||
    item.profile?.id ||
    item.authorAddress ||
    item.currentOwnerId ||
    item.currentOwnerAddress ||
    ""
  ).trim();
}

export function boostItemTxid(item: BoostFeedItem) {
  return normalizeBoostTxid(item.boostTxid || item.txid);
}

export function boostListingForItem(item: BoostFeedItem) {
  const priceSats = Math.max(
    0,
    Math.floor(Number(item.listingPriceSats ?? item.listing?.priceSats ?? 0)),
  );
  const listingId = normalizeBoostTxid(item.listing?.listingTxid ?? "");
  return priceSats > 0 && listingId
    ? {
        listingId,
        priceSats,
        sellerAddress: item.listing?.sellerAddress ?? item.currentOwnerAddress ?? "",
      }
    : null;
}

export function boostMarketplaceListingsFromItems(
  items: BoostFeedItem[],
): BoostMarketplaceListing[] {
  return items.flatMap((item) => {
    const listing = boostListingForItem(item);
    const boostTxid = boostItemTxid(item);
    if (!listing || !boostTxid) {
      return [];
    }
    return [
      {
        boostTxid,
        confirmed: item.confirmed !== false,
        createdAt: item.createdAt,
        listingId: listing.listingId,
        network: item.network ?? "livenet",
        priceSats: listing.priceSats,
        sellerAddress: listing.sellerAddress,
        text: item.text,
        txid: item.txid,
      },
    ];
  });
}

export function boostListingAnchorOutpoints(items: BoostFeedItem[]) {
  return boostMarketplaceListingsFromItems(items).map((listing) => ({
    txid: listing.listingId,
    vout: BOOST_LISTING_ANCHOR_VOUT,
  }));
}
