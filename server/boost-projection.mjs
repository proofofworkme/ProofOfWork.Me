import { createHash } from "node:crypto";

const Q8 = 100_000_000n;

// Bech32 has two case representations for one output script. Keep Base58
// spelling exact: changing its case changes or invalidates the address.
export function boostAddressIdentityKey(value) {
  const address = String(value ?? "").trim();
  const lower = address.toLowerCase();
  if (
    (address === lower || address === address.toUpperCase()) &&
    /^(?:bc1|tb1|bcrt1)[qpzry9x8gf2tvdw0s3jn54khce6mua7l]{6,}$/u.test(lower)
  ) {
    return lower;
  }
  return address;
}

export function boostProjectionError(message, statusCode = 503) {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.details = { code: statusCode === 409 ? "BOOST_CURSOR_CHANGED" : "BOOST_HISTORY_UNAVAILABLE" };
  return error;
}

export function assertBoostValuationCheckpoint(history, floor) {
  const hash = floor?.indexedThroughBlockHash ?? floor?.provenance?.indexedThroughBlockHash ?? floor?.sourceHashes?.blockScan;
  if (!floor?.snapshotId || floor.snapshotId !== history.snapshotId ||
      floor.indexedThroughBlock !== history.indexedThroughBlock ||
      hash !== history.indexedThroughBlockHash) {
    throw boostProjectionError("Boost history and WORK valuation do not share one canonical checkpoint. Refresh from page one.");
  }
}

function historyFence(page) {
  return {
    network: page.network,
    snapshotId: page.snapshotId,
    indexedThroughBlock: page.indexedThroughBlock,
    indexedThroughBlockHash: page.indexedThroughBlockHash,
    indexedAt: page.indexedAt,
    maxEventId: page.maxEventId,
    maxUpdatedAt: page.maxUpdatedAt,
    totalCount: page.totalCount,
  };
}

// The event reader validates its cursor against a repeatable-read snapshot and
// event update fence on every page. Never publish a prefix as complete state.
export async function readCompleteBoostHistory(network, readPage, { includePending = false, snapshotId = "" } = {}) {
  const params = new URLSearchParams({ limit: "200", protocol: "pwb1", status: includePending ? "all" : "confirmed" });
  if (snapshotId) params.set("snapshot", snapshotId);
  const items = [];
  const seenEvents = new Set();
  const seenCursors = new Set();
  let first;
  let fence;
  let pages = 0;
  for (;;) {
    let page;
    try { page = await readPage(network, params); }
    catch (cause) {
      if (cause?.statusCode === 409) throw cause;
      throw boostProjectionError("Canonical Boost history is temporarily unavailable.");
    }
    if (!page || page.source !== "proof-indexer-events" || page.network !== network ||
        !Array.isArray(page.items) || !page.snapshotId ||
        !Number.isSafeInteger(page.indexedThroughBlock) || page.indexedThroughBlock < 1 ||
        !/^[0-9a-f]{64}$/u.test(page.indexedThroughBlockHash ?? "") ||
        !Number.isSafeInteger(page.totalCount) || page.totalCount < 0 ||
        !Number.isSafeInteger(page.maxEventId) || page.maxEventId < 0 ||
        typeof page.maxUpdatedAt !== "string" || !Number.isFinite(Date.parse(page.indexedAt))) {
      throw boostProjectionError("Complete canonical Boost history is unavailable.");
    }
    const currentFence = JSON.stringify(historyFence(page));
    if (snapshotId && snapshotId !== page.snapshotId) {
      throw boostProjectionError("The requested Boost checkpoint is no longer available.", 409);
    }
    if (!first) { first = page; fence = currentFence; }
    if (currentFence !== fence || page.start !== items.length ||
        page.end !== items.length + page.items.length || page.emitted !== page.end ||
        page.cursor !== (params.get("cursor") ?? "")) {
      throw boostProjectionError("Boost history changed during projection; refresh from page one.", 409);
    }
    for (const item of page.items) {
      const eventId = String(item.eventId ?? "");
      if (!/^[1-9]\d*$/u.test(eventId) || seenEvents.has(eventId)) {
        throw boostProjectionError("Boost history contains a missing or duplicate event identity.");
      }
      seenEvents.add(eventId);
      items.push(item);
    }
    pages += 1;
    if (page.hasMore === false) {
      if (page.nextCursor || items.length !== page.totalCount) {
        throw boostProjectionError("Boost history ended before its declared inventory was exhausted.");
      }
      return { ...first, items, complete: true, hasMore: false, nextCursor: "", end: items.length, emitted: items.length,
        provenance: { model: "boost-complete-events-v1", ...historyFence(first), eventCount: items.length, pages } };
    }
    if (page.hasMore !== true || !page.items.length || items.length >= page.totalCount ||
        !page.nextCursor || seenCursors.has(page.nextCursor)) {
      throw boostProjectionError("Boost history continuation did not advance.");
    }
    seenCursors.add(page.nextCursor);
    params.set("cursor", page.nextCursor);
  }
}

export function boostExactQ8(value, decimal = undefined) {
  if (value !== undefined && value !== null) {
    if (!((typeof value === "string" || typeof value === "bigint") && /^(?:0|[1-9]\d*)$/u.test(String(value)))) {
      throw boostProjectionError("Boost signal has an invalid exact Q8 value.");
    }
    const canonical = BigInt(value);
    if (decimal !== undefined && decimal !== null && boostExactQ8(undefined, decimal) !== canonical) {
      throw boostProjectionError("Boost exact signal fields disagree.");
    }
    return canonical;
  }
  const text = typeof decimal === "number" && Number.isSafeInteger(decimal) && decimal >= 0 ? String(decimal) : decimal;
  if (typeof text !== "string" || !/^(?:0|[1-9]\d*)(?:\.\d{1,8})?$/u.test(text)) {
    throw boostProjectionError("Boost signal is missing its exact Q8 value.");
  }
  const [whole, fraction = ""] = text.split(".");
  return BigInt(whole) * Q8 + BigInt(fraction.padEnd(8, "0"));
}

export function boostQ8Decimal(value) {
  const whole = value / Q8;
  const fraction = (value % Q8).toString().padStart(8, "0").replace(/0+$/u, "");
  return `${whole}${fraction ? `.${fraction}` : ""}`;
}

export function compareBoostCanonicalEvents(left, right) {
  // Confirmed ownership follows physical chain order, never wall-clock time.
  for (const field of ["blockHeight", "blockIndex", "protocolVout", "recordOrdinal"]) {
    const l = Number(left?.[field]); const r = Number(right?.[field]);
    if (Number.isSafeInteger(l) && Number.isSafeInteger(r) && l !== r) return l < r ? -1 : 1;
  }
  const l = String(left?.eventId ?? left?.txid ?? "");
  const r = String(right?.eventId ?? right?.txid ?? "");
  if (/^\d+$/u.test(l) && /^\d+$/u.test(r)) return BigInt(l) < BigInt(r) ? -1 : BigInt(l) > BigInt(r) ? 1 : 0;
  return l < r ? -1 : l > r ? 1 : 0;
}

export function boostProjectionFingerprint(value) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

export function decodeBoostFeedCursor(raw) {
  if (!raw) return null;
  try {
    const text = String(raw);
    if (!text.startsWith("boost-feed-v1.")) throw new Error();
    const json = text.slice("boost-feed-v1.".length);
    const value = JSON.parse(Buffer.from(json, "base64url").toString("utf8"));
    if (Buffer.from(JSON.stringify(value)).toString("base64url") !== json ||
        !Number.isSafeInteger(value.offset) || value.offset < 1 ||
        !/^[0-9a-f]{64}$/u.test(value.fingerprint ?? "") || !value.snapshotId) throw new Error();
    return value;
  } catch { throw boostProjectionError("Invalid Boost feed cursor; refresh from page one.", 409); }
}

export function paginateBoostEntries(entries, { limit, cursor, fingerprint, snapshotId }) {
  const offset = cursor?.offset ?? 0;
  if (cursor && (cursor.fingerprint !== fingerprint || cursor.snapshotId !== snapshotId || offset >= entries.length)) {
    throw boostProjectionError("Boost feed changed after the previous page; refresh from page one.", 409);
  }
  const items = entries.slice(offset, offset + limit);
  const end = offset + items.length;
  const hasMore = end < entries.length;
  return { items, hasMore, nextCursor: hasMore ? `boost-feed-v1.${Buffer.from(JSON.stringify({ fingerprint, offset: end, snapshotId })).toString("base64url")}` : "", start: offset, end };
}

const BOOST_PAID_KINDS = new Set([
  "boost-tip", "boost-like", "boost-reply", "boost-reboost", "boost-follow", "boost-unfollow",
  "boost-transfer", "boost-list", "boost-seal", "boost-delist", "boost-buy",
]);

const BOOST_REGISTRY_FEE_KINDS = new Set([
  "boost-transfer", "boost-list", "boost-seal", "boost-delist", "boost-buy",
]);

const BOOST_OWNER_PAYMENT_KINDS = new Set([
  "boost-tip", "boost-like", "boost-reply", "boost-reboost", "boost-follow", "boost-unfollow",
]);

export function boostNeedsRegistryHistory(items) {
  // Keep the receiver scan available for replaying legacy social actions that
  // paid the registry before the current-owner payment lane was introduced.
  return items.some(item => item?.valid !== false && BOOST_PAID_KINDS.has(item?.kind));
}

export async function readBoostRegistryHistory(network, readPage, checkpoint) {
  const history = await readCompleteBoostHistory(network, (network, params) => {
    const registryParams = new URLSearchParams(params);
    registryParams.set("protocol", "pwid1");
    registryParams.set("refType", "powid");
    registryParams.set("ref", "boost");
    return readPage(network, registryParams);
  }, { snapshotId: checkpoint.snapshotId });
  if (history.indexedThroughBlock !== checkpoint.indexedThroughBlock ||
      history.indexedThroughBlockHash !== checkpoint.indexedThroughBlockHash) {
    throw boostProjectionError("Boost registry history and social events disagree on their checkpoint.", 409);
  }
  return history;
}

function boostPhysicalPosition(item) {
  const position = [item.blockHeight, item.blockIndex, item.protocolVout, item.recordOrdinal];
  if (position.some((value, i) => !Number.isSafeInteger(value) || value < (i === 0 ? 1 : 0))) {
    throw boostProjectionError("Boost authority history is missing an exact chain position.");
  }
  return position;
}

function boostPositionBefore(left, right) {
  const l = boostPhysicalPosition(left), r = boostPhysicalPosition(right);
  for (let i = 0; i < l.length; i++) if (l[i] !== r[i]) return l[i] < r[i];
  return false;
}

function boostExactPayments(item) {
  const payments = new Map(), outputs = new Set();
  if (!Array.isArray(item.recipients)) return null;
  for (const output of item.recipients) {
    const amount = String(output?.amountSats ?? "");
    if (!Number.isSafeInteger(output?.vout) || output.vout < 0 || outputs.has(output.vout) ||
        typeof output.address !== "string" || !output.address || !/^(?:0|[1-9]\d*)$/u.test(amount) ||
        BigInt(amount) > 2_100_000_000_000_000n) return null;
    outputs.add(output.vout);
    const key = boostAddressIdentityKey(output.address);
    payments.set(key, (payments.get(key) ?? 0n) + BigInt(amount));
  }
  return payments;
}

// Some transactions partition payment outputs between their Boost records.
// Use the complete history, including refused siblings, before qualifying an
// action. Record each address total only when it changes. Feed pagination and
// notification replay can visit those prefixes in any order.
function boostPaymentPrefixes(history) {
  const groups = new Map();
  const prefixes = new Map();
  for (const item of history) {
    if (item.boostPaymentStartVout === undefined) continue;
    const key = JSON.stringify([item.network, item.txid, item.confirmed, item.blockHash, item.blockHeight, item.blockIndex]);
    const rows = groups.get(key) ?? [];
    rows.push(item);
    groups.set(key, rows);
  }
  for (const rows of groups.values()) {
    const totals = new Map();
    let start = 0, sum = 0n;
    for (const item of rows.sort((a, b) => a.protocolVout - b.protocolVout)) {
      const end = item.protocolVout;
      const payments = boostExactPayments(item);
      if (!payments || item.boostPaymentStartVout !== start ||
          !Number.isSafeInteger(end) || end < start ||
          item.recipients.some(output => output.vout < start || output.vout >= end)) break;
      for (const [address, paid] of payments) {
        const changes = totals.get(address) ?? [];
        changes.push({ end, amount: (changes.at(-1)?.amount ?? 0n) + paid });
        totals.set(address, changes);
        sum += paid;
      }
      if (sum.toString() !== String(item.amountSats)) break;
      start = end + 1;
      prefixes.set(item, {
        get(address) {
          const changes = totals.get(address);
          if (!changes) return undefined;
          let low = 0, high = changes.length;
          while (low < high) {
            const mid = Math.floor((low + high) / 2);
            if (changes[mid].end <= end) low = mid + 1;
            else high = mid;
          }
          return changes[low - 1]?.amount;
        },
      });
    }
  }
  return prefixes;
}

function boostVerifiedWorkTip(item, ownerReceiver) {
  const transfer = item.tipWorkTransfer;
  const amount = String(item.tipWorkSubatoms ?? "");
  const tokenId = "d4e5ebf11d104d6a63fb74e42094364b25a5f7199a09e5c0e71408972466a8b8";
  const registryAddress = "1638Vn6KtmK8p5r4oGvAXq9nmZb1emU1DV";
  const replay = transfer?.canonicalReplay, commitment = replay?.transitionChainCommitmentAfter;
  return /^[0-9a-f]{64}$/u.test(String(item.txid ?? "")) &&
    /^[0-9a-f]{64}$/u.test(String(item.blockHash ?? "")) &&
    /^[0-9a-f]{64}$/u.test(String(item.targetTxid ?? "")) &&
    Number.isSafeInteger(item.blockHeight) && item.blockHeight > 0 &&
    Number.isSafeInteger(item.blockIndex) && item.blockIndex >= 0 &&
    Number.isSafeInteger(item.protocolVout) && item.protocolVout >= 0 && item.recordOrdinal === 0 &&
    typeof item.authorAddress === "string" && item.authorAddress.length > 0 &&
    item.payload === `pwb1:tip2:${item.targetTxid}:${tokenId}:${amount}` &&
    item.confirmed === true && item.tipCurrency === "WORK" && item.tokenId === tokenId &&
    item.workSignalVerification === "canonical-same-tx-work-tip-transfer-v1" &&
    /^[1-9]\d{0,23}$/u.test(amount) && BigInt(amount) <= 210000000000000000000000n &&
    transfer?.confirmed === true && transfer.valid === true && transfer.txid === item.txid &&
    transfer.tokenId === tokenId && transfer.amountSubatoms === amount && transfer.transferVersion === "send3" &&
    transfer.amountStorageModel === "work-subatoms-v2" &&
    transfer.canonicalVerifier === "/api/v1/internal/work-amo-v5-block-verifier" &&
    replay?.outcome?.valid === true && replay.outcome.kind === "pwt1-valid" && replay.outcome.reasonCode === "" &&
    replay.boostCarrierCount === 1 && replay.pwtCarrierCount === 1 &&
    commitment?.model === "canonical-work-amo-raw-transition-chain-sha256-v1" &&
    Number.isSafeInteger(commitment.payloadBytes) && commitment.payloadBytes > 0 && /^[0-9a-f]{64}$/u.test(String(commitment.sha256 ?? "")) &&
    Array.isArray(replay.rawRecordParts) && replay.rawRecordParts.length === 1 &&
    replay.rawRecordParts[0].protocolVout === transfer.protocolVout && replay.rawRecordParts[0].decodeValid === true &&
    replay.rawRecordParts[0].text === transfer.rawPayload &&
    boostAddressIdentityKey(transfer.senderAddress) === boostAddressIdentityKey(item.authorAddress) &&
    boostAddressIdentityKey(transfer.recipientAddress) === boostAddressIdentityKey(ownerReceiver) &&
    boostAddressIdentityKey(item.recipientAddress) === boostAddressIdentityKey(ownerReceiver) &&
    transfer.rawPayload === `pwt1:send3:${tokenId}:${amount}:${transfer.recipientAddress}` &&
    transfer.blockHeight === item.blockHeight && transfer.blockHash === item.blockHash &&
    transfer.blockIndex === item.blockIndex && transfer.recordOrdinal === 0 &&
    Number.isSafeInteger(transfer.protocolVout) && transfer.protocolVout > item.protocolVout &&
    transfer.registryAddress === registryAddress && transfer.paidSats === "546" &&
    Number.isSafeInteger(transfer.registryVout) && transfer.registryVout > item.protocolVout &&
    transfer.registryVout < transfer.protocolVout && Array.isArray(item.recipients) && item.recipients.length === 0;
}

// This qualifies application projections only. Raw events and consensus replay
// outcomes are retained unchanged; a generic accepted carrier is not proof that
// its payment reached the historical Boost receiver.
export function qualifyBoostPaidActions(items, registryItems, ownerByEvent = new Map(), history = items) {
  const prefixes = boostPaymentPrefixes(history);
  const receivers = [];
  for (const item of [...registryItems].sort(compareBoostCanonicalEvents)) {
    if (item.confirmed !== true || item.valid !== true) continue;
    if (item.id !== "boost") throw boostProjectionError("Boost registry history contains an unrelated accepted ID.");
    if (!["id-register", "id-update", "id-transfer", "id-buy"].includes(item.kind)) continue;
    boostPhysicalPosition(item);
    const receiver = item.receiveAddress ?? item.currentReceiveAddress;
    if (typeof receiver !== "string" || !receiver.trim()) {
      throw boostProjectionError("Historical Boost receiver is unavailable.");
    }
    receivers.push({ item, receiver: receiver.trim() });
  }
  const accepted = [], rejected = [];
  for (const item of items) {
    if (!BOOST_PAID_KINDS.has(item.kind)) { accepted.push(item); continue; }
    let registryReceiver = "";
    // Resolve the historical receiver for every paid action so legacy
    // registry-paid social records remain replayable. New social writers are
    // accepted through ownerReceiver instead; registry mutations still
    // require this receiver directly below.
    for (const entry of receivers) {
      if (item.confirmed === false || boostPositionBefore(entry.item, item)) registryReceiver = entry.receiver;
      else break;
    }
    const payments = item.boostPaymentStartVout === undefined ? boostExactPayments(item) : prefixes.get(item);
    const target = String(item.targetAddress ?? item.followedAddress ?? "").trim();
    const ownerReceiver = BOOST_OWNER_PAYMENT_KINDS.has(item.kind)
      ? (item.kind === "boost-follow" || item.kind === "boost-unfollow"
        ? target
        : String(ownerByEvent.get(String(item.eventId ?? item.txid)) ?? "").trim())
      : "";
    const directOwnerPayment = ownerReceiver && payments
      ? (item.kind === "boost-tip"
        ? item.tipCurrency === "WORK" ? boostVerifiedWorkTip(item, ownerReceiver)
        : /^[1-9]\d*$/u.test(String(item.tipAmountSats ?? "")) &&
          (payments.get(boostAddressIdentityKey(ownerReceiver)) ?? 0n) === BigInt(item.tipAmountSats)
        : (payments.get(boostAddressIdentityKey(ownerReceiver)) ?? 0n) >= 546n)
      : false;
    // Existing confirmed events used the original registry-fee lane. Preserve
    // them as replayable history while all new writers use the owner lane.
    const registryPayment = registryReceiver && payments
      ? (payments.get(boostAddressIdentityKey(registryReceiver)) ?? 0n) >= 546n
      : false;
    const legacySocialPayment = item.kind !== "boost-tip" && BOOST_OWNER_PAYMENT_KINDS.has(item.kind)
      ? item.kind === "boost-follow"
        ? Boolean(registryReceiver && payments && target) &&
          (boostAddressIdentityKey(target) === boostAddressIdentityKey(registryReceiver)
            ? (payments.get(boostAddressIdentityKey(registryReceiver)) ?? 0n) >= 1092n
            : registryPayment && (payments.get(boostAddressIdentityKey(target)) ?? 0n) >= 546n)
        : registryPayment
      : false;
    const acceptedRegistryPayment = BOOST_REGISTRY_FEE_KINDS.has(item.kind)
      ? registryPayment
      : legacySocialPayment;
    const actor = String(item.authorAddress ?? item.actor ?? "").trim();
    const selfFollow = (item.kind === "boost-follow" || item.kind === "boost-unfollow") &&
      Boolean(actor && target &&
        boostAddressIdentityKey(actor) === boostAddressIdentityKey(target));
    const reason = selfFollow ? "boost-self-follow" :
      !payments ? "unverifiable-payment-outputs" :
      BOOST_OWNER_PAYMENT_KINDS.has(item.kind)
        ? (!directOwnerPayment && !legacySocialPayment
          ? (ownerReceiver ? "boost-owner-payment-missing" : "missing-confirmed-boost-owner")
          : "")
        : (!registryReceiver ? "missing-confirmed-boost-receiver" : !registryPayment
          ? "boost-registry-payment-missing"
          : "");
    if (reason) rejected.push({ eventId: item.eventId, txid: item.txid, reason });
    else accepted.push({
      ...item,
      ...(acceptedRegistryPayment ? { applicationBoostRegistryReceiver: registryReceiver } : {}),
      ...(ownerReceiver && directOwnerPayment
        ? {
            ...(item.kind === "boost-tip" && item.tipCurrency === "WORK"
              ? { applicationBoostOwnerWorkSubatoms: item.tipWorkSubatoms }
              : { applicationBoostOwnerPaymentSats: (payments.get(boostAddressIdentityKey(ownerReceiver)) ?? 0n).toString() }),
            applicationBoostOwnerReceiver: ownerReceiver,
          }
        : {}),
    });
  }
  return { accepted, rejected };
}

export function boostHasIdentityClaims(items) {
  return items.some(item => [item.profileId, item.authorId, item.currentOwnerId,
    item.targetId, item.followedId, item.profile?.id, item.profile?.profileId, item.profile?.handle]
    .some(value => typeof value === "string" && value.trim()));
}

// ID handles are current display identities, never authority over an address or
// an asset. Preserve raw claims in event history; qualify only application copies.
export function qualifyBoostIdentityClaims(items, registry, checkpoint, normalizeId) {
  // Current registry scans and event-ledger snapshots have separate identifiers.
  // Their shared canonical block, plus the identity-content digest, is the fence.
  if (!registry || registry.network !== checkpoint.network || !registry.snapshotId || !checkpoint.snapshotId ||
      registry.indexedThroughBlock !== checkpoint.indexedThroughBlock ||
      registry.indexedThroughBlockHash !== checkpoint.indexedThroughBlockHash ||
      !Array.isArray(registry.records) || registry.collectionHasMore?.records === true ||
      registry.stats?.total !== registry.records.length) {
    throw boostProjectionError("Boost display identities require a complete registry at the same checkpoint.", 409);
  }
  const owners = new Map();
  for (const record of registry.records) {
    if (typeof record.confirmed !== "boolean") throw boostProjectionError("Unqualified Boost identity confirmation state.");
    if (!record.confirmed) continue;
    const id = normalizeId(String(record.id ?? "")), owner = String(record.ownerAddress ?? "").trim();
    if (!id || !owner || owners.has(id)) throw boostProjectionError("Ambiguous confirmed Boost identity.");
    owners.set(id, owner);
  }
  const rejected = [];
  const qualified = items.map(item => {
    const copy = { ...item };
    const author = String(item.authorAddress ?? item.actor ?? "").trim();
    const target = String(item.targetAddress ?? item.followedAddress ?? "").trim();
    function qualify(object, field, address, label = field) {
      if (object[field] == null || object[field] === "") return;
      const id = normalizeId(String(object[field]));
      if (!address || owners.get(id) !== address) {
        delete object[field];
        rejected.push({ eventId: item.eventId, field: label, id, reason: "not-current-confirmed-id-owner" });
      }
    }
    for (const field of ["profileId", "authorId"]) qualify(copy, field, author);
    qualify(copy, "currentOwnerId", String(item.currentOwnerAddress ?? "").trim());
    for (const field of ["targetId", "followedId"]) qualify(copy, field, target);
    if (item.profile && typeof item.profile === "object" && !Array.isArray(item.profile)) {
      copy.profile = { ...item.profile };
      for (const field of ["id", "profileId", "handle"]) qualify(copy.profile, field, author, `profile.${field}`);
    }
    return copy;
  });
  return { items: qualified, owners, rejected, registrySnapshotId: registry.snapshotId };
}

// A retained feed can keep its confirmed address-based records without claiming
// that an ID owner at an older checkpoint is still the current owner. Only
// application copies change: authored text, names, and protocol evidence survive.
export function withholdBoostIdentityClaims(items, normalizeId) {
  const rejected = [];
  const qualified = items.map(item => {
    const copy = { ...item };
    const claimedIds = new Set([
      item.profileId, item.authorId, item.currentOwnerId, item.targetId,
      item.followedId, item.profile?.id, item.profile?.profileId, item.profile?.handle,
    ].map(value => normalizeId(String(value ?? ""))).filter(Boolean));
    const generatedName = value => typeof value === "string" &&
      [...claimedIds].some(id => value.trim().toLowerCase() === `${id}@proofofwork.me`);
    for (const field of ["profileId", "authorId", "currentOwnerId", "targetId", "followedId"]) {
      if (copy[field] != null && copy[field] !== "") {
        rejected.push({ eventId: item.eventId, field, id: normalizeId(String(copy[field])),
          reason: "current-identity-checkpoint-unavailable" });
      }
      delete copy[field];
    }
    if (generatedName(copy.displayName)) delete copy.displayName;
    if (item.profile && typeof item.profile === "object" && !Array.isArray(item.profile)) {
      copy.profile = { ...item.profile };
      for (const field of ["id", "profileId", "handle"]) {
        if (copy.profile[field] != null && copy.profile[field] !== "") {
          rejected.push({ eventId: item.eventId, field: `profile.${field}`,
            id: normalizeId(String(copy.profile[field])), reason: "current-identity-checkpoint-unavailable" });
        }
        delete copy.profile[field];
      }
      if (generatedName(copy.profile.name)) delete copy.profile.name;
    }
    return copy;
  });
  return { items: qualified, owners: new Map(), rejected };
}
