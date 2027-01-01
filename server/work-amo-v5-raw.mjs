import {
  WORK_AMO_EXPANDED_FACE_PROOFS, WORK_AMO_LIQUIDITY_FEE_SATS, WORK_AMO_LIQUIDITY_FEE_ADDRESS,
  WORK_AMO_TIER_2500000_FACE_PROOFS, workAmoExpandedListFeeOutput, workAmoTierListFeeOutputs,
} from "../src/shared/protocol/workAmoExpandedLiquidity.mjs";
import { expandedLiquidityPositionEligible, normalizeExpandedLiquidityPins } from "./work-amo-expanded-liquidity.mjs";
import { expandedLiquidityV2PositionEligible, normalizeExpandedLiquidityV2Pins } from "./work-amo-expanded-liquidity-v2.mjs";
import { createHash } from "node:crypto";
import * as bitcoin from "bitcoinjs-lib";
import { verifyCodeTransaction } from "../src/shared/protocol/codeRepository.mjs";
import { exactCodeOutputProofs } from "./code-repositories.mjs";
import { parseWorkBatchPayload, workBatchNonSelfAmountSubatoms } from "../src/shared/protocol/workBatch.mjs";
import { WORK_BATCH_MIN_DECLARATION_BLOCK_HEIGHT, workBatchDeclarationPaymentOrderValid } from "./work-batch-declaration.mjs";
import { validateWorkBatchV1RawTransaction } from "./work-batch-transaction.mjs";
import { parseWorkMailBatchPayload, workMailBatchNonSelfAmountSubatoms } from "../src/shared/protocol/workMailBatch.mjs";
import { normalizeWorkMailBatchDeclarationPins, WORK_MAIL_BATCH_DECLARATION_COMMITMENT_MODEL } from "./work-mail-batch-declaration.mjs";
import { validateWorkMailBatchV1RawTransaction, withRecipientEnvelopes } from "./work-mail-batch-transaction.mjs";
import {
  DNS_SUBDOMAIN_ACTIVATION_HEIGHT,
  DNS_SUBDOMAIN_PREFIX,
  dnsSubdomainSelfSendAuthor,
} from "../src/shared/protocol/dnsSubdomains.mjs";
import {
  CANONICAL_OP_RETURN_SCRIPT_MALFORMED,
  CANONICAL_OP_RETURN_TEXT_STORAGE_INVALID,
  CANONICAL_OP_RETURN_UTF8_INVALID,
  CANONICAL_PWM_ENVELOPE_NONCONTIGUOUS,
  canonicalRawProtocolRecordSetFromTransaction,
} from "./canonical-op-return.mjs";
import {
  assertCanonicalUnicodeCaseMappingVersion,
} from "./canonical-order.mjs";
import {
  WORK_AMO_V5_ACTIVATION_HEIGHT,
  WORK_AMO_V5_ATOMS_PER_WORK,
  WORK_AMO_V5_BASE_STATE_FIELDS,
  WORK_AMO_V5_DECLARATION_AUTHORITY_SCRIPT_PUBKEY,
  WORK_AMO_V5_DECLARATION_MIN_PAYMENT_SATS,
  WORK_AMO_V5_DECLARATION_REGISTRY_ADDRESS,
  WORK_AMO_V5_DNS_REGISTRY_ADDRESS,
  WORK_AMO_V5_ID_REGISTRY_ADDRESS,
  WORK_AMO_V5_INCB_TOKEN_ID,
  WORK_AMO_V5_LISTING_ANCHOR_VALUE_SATS,
  WORK_AMO_V5_LISTING_ANCHOR_VOUT,
  WORK_AMO_V5_MAX_SUPPLY,
  WORK_AMO_V5_NETWORK_ACCUMULATOR_MODEL,
  WORK_AMO_V5_NETWORK_VALUE_Q8_SCALE,
  WORK_AMO_V5_POWB_TOKEN_ID,
  WORK_AMO_V5_TOKEN_INDEX_ADDRESS,
  WORK_AMO_V4_AUTH_VERSION,
  assignWorkAmoV5EconomicOutputs,
  compareWorkAmoUtf8,
  deriveWorkAmoV5FrozenTerms,
  isWorkAmoV5LivenetAddress,
  parseWorkAmoUsdQuoteRecord,
  parseWorkAmoV5GenericSaleAuthorization,
  parseWorkAmoV5IdSaleAuthorization,
  parseWorkAmoV5PwmMessages,
  parseWorkAmoV5RawPwdnsRecord,
  parseWorkAmoV5RawPwidRecord,
  parseWorkAmoV5RawPwtRecord,
  selectWorkAmoV5DistinctRegistryPayment,
  validateWorkAmoUsdQuoteEvidence,
  validateWorkAmoV5ReferencedAuthorization,
  validateWorkAmoV5SaleTicketSignature,
  validateWorkAmoV5SealOrBuyTerms,
  validateWorkAmoV5StaticAuthorization,
  validateWorkAmoV5SufficientState,
  workAmoV5CanonicalExpiryMs,
  normalizeWorkAmoCanonicalPosition,
  workAmoCanonicalPositionPrecedes,
  workAmoV5CanonicalPayloadCommitment,
  workAmoV5CanonicalStateCommitment,
  workAmoV5ConsensusEventKind,
  workAmoV5DnsSaleAuthorizationsMatch,
  workAmoV5GenericSaleAuthorizationsMatch,
  workAmoV5IdSaleAuthorizationsMatch,
  workAmoV5JsonHasText,
  workAmoV5PayloadIsCanonical,
} from "./work-amo-v5.mjs";
import {
  WORK_ATOMIC_PROJECTION_MODEL,
  WORK_PRECISION_V2_MODEL,
  WORK_SUBATOM_CONVERSION_FACTOR,
  WORK_SUBATOM_DECIMALS,
  WORK_SUBATOM_PROJECTION_MODEL,
  WORK_SUBATOM_UNIT_SCALE,
  WORK_SUBATOM_UNIT_SCALE_TEXT,
  WORK_TOKEN_ID,
  formatWorkAtoms,
  formatWorkAtomsAmo,
  formatWorkSubatoms,
  parseWorkAmountToAtoms,
  parseWorkAmountToSubatoms,
  workAmountAtomsFromRecord,
} from "./work-units.mjs";
import {
  WORK_AMO_V6_AUTH_VERSION,
  deriveWorkAmoV6FrozenTerms,
  validateWorkAmoV6SealOrBuyTerms,
  validateWorkAmoV6StaticAuthorization,
  workAmoV6CanonicalTokenStateCommitment,
  workAmoV6CanonicalTokenStatePreimage,
} from "./work-amo-v6.mjs";
import {
  WORK_AMO_V7_AUTH_VERSION,
  workAmoV7CanonicalTokenStateCommitment,
  workAmoV7CanonicalTokenStatePreimage,
} from "./work-amo-v7.mjs";
import {
  WORK_AMO_V8_AUTH_VERSION,
  WORK_AMO_V8_BLOCK_SEQUENCER_MODEL,
  WORK_AMO_V8_MAX_SUPPLY_SUBATOMS,
  WORK_AMO_V8_MINT_AMOUNT_SUBATOMS,
  deriveWorkAmoV8FrozenTerms,
  validateWorkAmoV8SealOrBuyTerms,
  validateWorkAmoV8StaticAuthorization,
  workAmoV8CanonicalTokenStateCommitment,
  workAmoV8CanonicalTokenStatePreimage,
} from "./work-amo-v8.mjs";

const TXID_PATTERN = /^[0-9a-f]{64}$/u;
const INTEGER_PATTERN = /^(?:0|[1-9][0-9]*)$/u;
const WORK_AMO_V5_MIN_PAYMENT_SATS =
  WORK_AMO_V5_DECLARATION_MIN_PAYMENT_SATS;
const WORK_AMO_V5_WORK_MINT_PAYMENT_SATS = 1_000;
const WORK_AMO_V5_RESERVED_TOKEN_IDS = new Set([
  WORK_TOKEN_ID,
  WORK_AMO_V5_POWB_TOKEN_ID,
  WORK_AMO_V5_INCB_TOKEN_ID,
]);
const WORK_AMO_VALUE_Q8_SCALE = 100_000_000n;
const WORK_AMO_V5_MOVEMENT_DENOMINATOR =
  WORK_AMO_V5_MAX_SUPPLY * WORK_AMO_V5_ATOMS_PER_WORK;
const WORK_AMO_V8_MOVEMENT_DENOMINATOR =
  WORK_AMO_V5_MAX_SUPPLY * WORK_SUBATOM_UNIT_SCALE;
const WORK_AMO_V5_GROWTH_VALUE_MULTIPLE = 5n;
const WORK_AMO_V5_ID_DENSITY_NUMERATOR = 26_868_933_906_745_133n;
const WORK_AMO_V5_ID_DENSITY_DENOMINATOR = 100_000_000_000_000n;
export const WORK_AMO_V5_RAW_TRANSITION_CHAIN_MODEL =
  "canonical-work-amo-raw-transition-chain-sha256-v1";
export const WORK_AMO_V5_RAW_BLOCK_DESCRIPTOR_MODEL =
  "canonical-work-amo-raw-full-block-descriptor-v1";
export const WORK_AMO_V5_RAW_TRANSACTION_WITNESS_MODEL =
  "canonical-work-amo-raw-transaction-witness-v1";
export const WORK_AMO_V5_RAW_BIP141_WITNESS_MODEL =
  "canonical-work-amo-raw-bip141-witness-v1";
const OVERLAY_DELETED = Symbol("work-amo-v5-overlay-deleted");

class OverlayMap {
  constructor(base) {
    if (!(base instanceof Map)) {
      throw new TypeError("work-amo-v5-overlay-base-invalid");
    }
    this.base = base;
    this.changes = new Map();
  }

  get size() {
    let size = this.base.size;
    for (const [key, value] of this.changes) {
      if (value === OVERLAY_DELETED) {
        if (this.base.has(key)) {
          size -= 1;
        }
      } else if (!this.base.has(key)) {
        size += 1;
      }
    }
    return size;
  }

  clear() {
    for (const key of this.base.keys()) {
      this.changes.set(key, OVERLAY_DELETED);
    }
    for (const [key, value] of this.changes) {
      if (value !== OVERLAY_DELETED && !this.base.has(key)) {
        this.changes.set(key, OVERLAY_DELETED);
      }
    }
  }

  delete(key) {
    const existed = this.has(key);
    this.changes.set(key, OVERLAY_DELETED);
    return existed;
  }

  *entries() {
    for (const [key, value] of this.base) {
      if (!this.changes.has(key)) {
        yield [key, value];
      }
    }
    for (const [key, value] of this.changes) {
      if (value !== OVERLAY_DELETED) {
        yield [key, value];
      }
    }
  }

  forEach(callback, thisArg) {
    for (const [key, value] of this) {
      callback.call(thisArg, value, key, this);
    }
  }

  get(key) {
    if (this.changes.has(key)) {
      const value = this.changes.get(key);
      return value === OVERLAY_DELETED ? undefined : value;
    }
    return this.base.get(key);
  }

  has(key) {
    if (this.changes.has(key)) {
      return this.changes.get(key) !== OVERLAY_DELETED;
    }
    return this.base.has(key);
  }

  *keys() {
    for (const [key] of this) {
      yield key;
    }
  }

  set(key, value) {
    this.changes.set(key, value);
    return this;
  }

  *values() {
    for (const [, value] of this) {
      yield value;
    }
  }

  [Symbol.iterator]() {
    return this.entries();
  }
}

function exactUnsignedText(value, { positive = false } = {}) {
  if (
    typeof value !== "string" &&
    typeof value !== "number" &&
    typeof value !== "bigint"
  ) {
    return "";
  }
  if (typeof value === "number" && !Number.isSafeInteger(value)) {
    return "";
  }
  const text = String(value).trim();
  if (!INTEGER_PATTERN.test(text) || (positive && text === "0")) {
    return "";
  }
  return BigInt(text).toString();
}

function exactSafeInteger(value, { positive = false } = {}) {
  const text = exactUnsignedText(value, { positive });
  if (!text || BigInt(text) > BigInt(Number.MAX_SAFE_INTEGER)) {
    return null;
  }
  return Number(text);
}

function projectionValue(value, seen = new Set()) {
  if (typeof value === "bigint") {
    return value.toString();
  }
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }
  if (value === undefined) {
    return undefined;
  }
  if (Array.isArray(value)) {
    return value.map((item) => projectionValue(item, seen));
  }
  if (typeof value === "object") {
    if (seen.has(value)) {
      throw new TypeError(
        "work-amo-v5-raw-projection-cycle-invalid",
      );
    }
    seen.add(value);
    const projected = {};
    for (const [key, item] of Object.entries(value)) {
      const normalized = projectionValue(item, seen);
      if (normalized !== undefined) {
        Object.defineProperty(projected, key, {
          configurable: true,
          enumerable: true,
          value: normalized,
          writable: true,
        });
      }
    }
    seen.delete(value);
    return projected;
  }
  throw new TypeError("work-amo-v5-raw-projection-value-invalid");
}

function normalizedTxid(value) {
  const txid = String(value ?? "").trim().toLowerCase();
  return TXID_PATTERN.test(txid) ? txid : "";
}

function normalizedId(value) {
  assertCanonicalUnicodeCaseMappingVersion();
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/^@/u, "")
    .replace(/@proofofwork\.me$/u, "")
    .trim();
}

function normalizedPosition(value) {
  const source = value?.position ?? value;
  const blockHash = normalizedTxid(source?.blockHash);
  const blockHeight = exactSafeInteger(source?.blockHeight, {
    positive: true,
  });
  const blockTransactionIndex = exactSafeInteger(
    source?.blockTransactionIndex ?? source?.blockIndex,
  );
  const protocolVout = exactSafeInteger(
    source?.protocolVout ?? source?.opReturnVout,
  );
  const recordOrdinal = exactSafeInteger(source?.recordOrdinal);
  return blockHash &&
    blockHeight !== null &&
    blockTransactionIndex !== null &&
    protocolVout !== null &&
    recordOrdinal !== null
    ? {
        blockHash,
        blockHeight,
        blockTransactionIndex,
        protocolVout,
        recordOrdinal,
      }
    : null;
}

function comparePositions(left, right) {
  for (const field of [
    "blockHeight",
    "blockTransactionIndex",
    "protocolVout",
    "recordOrdinal",
  ]) {
    const difference = Number(left?.[field]) - Number(right?.[field]);
    if (difference !== 0) {
      return difference;
    }
  }
  return 0;
}

function recordKey(record) {
  return [
    normalizedTxid(record?.txid),
    Number(record?.position?.protocolVout),
    Number(record?.position?.recordOrdinal),
  ].join(":");
}

function canonicalPositionKey(position) {
  return [
    Number(position?.blockHeight),
    Number(position?.blockTransactionIndex),
    Number(position?.protocolVout),
    Number(position?.recordOrdinal),
  ].join(":");
}

function outputAddress(output) {
  const scriptPubKeyHex = exactTransactionOutputScript(output);
  return scriptPubKeyHex
    ? canonicalScriptAddress(scriptPubKeyHex)
    : "";
}

function outputScript(output) {
  return exactTransactionOutputScript(output) ?? "";
}

function outputSats(output) {
  return exactSafeInteger(
    output?.value ?? output?.amountSats ?? output?.outputSats,
    { positive: true },
  );
}

// What the records of one transaction read from it: its outputs, its senders
// and answers about the whole transaction. During a block replay each is read
// once for all records of the transaction and not once for every record.
const transactionReadsByRecord = new WeakMap();

function transactionRead(record, name, read) {
  const reads = transactionReadsByRecord.get(record);
  if (!reads) {
    return read();
  }
  if (!reads.has(name)) {
    reads.set(name, read());
  }
  return reads.get(name);
}

function rawOutputs(record) {
  return transactionRead(record, "outputs", () => readRawOutputs(record));
}

function readRawOutputs(record) {
  return (Array.isArray(record?.tx?.vout) ? record.tx.vout : []).flatMap(
    (output, vout) => {
      const address = outputAddress(output);
      const amountSats = outputSats(output);
      return address && amountSats !== null
        ? [{
            address,
            amountSats,
            outputSats: amountSats,
            scriptPubKeyHex: outputScript(output),
            vout,
          }]
        : [];
    },
  );
}

function inputAddresses(record) {
  return transactionRead(record, "inputAddresses", () => [
    ...new Set(
      (Array.isArray(record?.tx?.vin) ? record.tx.vin : [])
        .map((input) => outputAddress(input?.prevout))
        .filter(Boolean),
    ),
  ]);
}

function firstAddressBearingInput(record) {
  return inputAddresses(record)[0] ?? "";
}

function firstInputScript(record) {
  return outputScript(record?.tx?.vin?.[0]?.prevout);
}

function transactionSpends(record, txid, vout) {
  const targetTxid = normalizedTxid(txid);
  const targetVout = exactSafeInteger(vout);
  return Boolean(
    targetTxid &&
      targetVout !== null &&
      (Array.isArray(record?.tx?.vin) ? record.tx.vin : []).some(
        (input) =>
          normalizedTxid(input?.txid) === targetTxid &&
          Number(input?.vout) === targetVout,
      ),
  );
}

function rawOutputAt(record, vout) {
  const index = exactSafeInteger(vout);
  const output =
    index === null || !Array.isArray(record?.tx?.vout)
      ? null
      : record.tx.vout[index];
  const amountSats = outputSats(output);
  return output && amountSats !== null
    ? {
        address: outputAddress(output),
        amountSats,
        outputSats: amountSats,
        scriptPubKeyHex: outputScript(output),
        vout: index,
      }
    : null;
}

function emptyStateDelta() {
  return {
    baseContributions: [],
    creditFixedQ8: "0",
    creditFixedSats: "0",
    economicOutputs: [],
  };
}

function invalidOutcome(reasonCode, parsed = null, semanticKind = "") {
  return {
    derived: [],
    output: null,
    parsed,
    reasonCode,
    semanticKind: semanticKind || "protocol-event-invalid",
    stateDelta: emptyStateDelta(),
    valid: false,
  };
}

function balanceKey(tokenId, address) {
  return `${tokenId}\x00${address}`;
}

function normalizeDefinition(source) {
  const tokenId = normalizedTxid(source?.tokenId);
  const ticker = String(source?.ticker ?? "").trim().toUpperCase();
  const maxSupplySource = source?.maxSupply;
  const maxSupply =
    maxSupplySource === null || maxSupplySource === undefined
      ? null
      : exactUnsignedText(maxSupplySource, { positive: true });
  const mintAmount = exactUnsignedText(source?.mintAmount ?? 1, {
    positive: true,
  });
  const mintPriceSats = exactUnsignedText(source?.mintPriceSats ?? 1, {
    positive: true,
  });
  const registryAddress = String(source?.registryAddress ?? "").trim();
  if (
    !tokenId ||
    tokenId === WORK_TOKEN_ID ||
    !/^[A-Z0-9]{1,12}$/u.test(ticker) ||
    (maxSupplySource !== null &&
      maxSupplySource !== undefined &&
      !maxSupply) ||
    !mintAmount ||
    !mintPriceSats ||
    !isWorkAmoV5LivenetAddress(registryAddress)
  ) {
    return null;
  }
  return {
    maxSupply,
    mintAmount,
    mintPriceSats,
    registryAddress,
    ticker,
    tokenId,
  };
}

function genericStateFromProjection(value) {
  const source =
    value && typeof value === "object" && !Array.isArray(value)
      ? value
      : {};
  const definitions = new Map();
  for (const candidate of [
    ...(Array.isArray(source.tokens) ? source.tokens : []),
    ...(Array.isArray(source.definitions) ? source.definitions : []),
  ]) {
    const definition = normalizeDefinition(candidate);
    if (definition && !definitions.has(definition.tokenId)) {
      definitions.set(definition.tokenId, definition);
    }
  }
  const balances = new Map();
  for (const holder of Array.isArray(source.holders) ? source.holders : []) {
    const tokenId = normalizedTxid(holder?.tokenId);
    const address = String(holder?.address ?? "").trim();
    const balance = exactUnsignedText(
      holder?.balanceAtoms ?? holder?.balance ?? 0,
    );
    if (
      !tokenId ||
      tokenId === WORK_TOKEN_ID ||
      !definitions.has(tokenId) ||
      !isWorkAmoV5LivenetAddress(address) ||
      !balance
    ) {
      continue;
    }
    const key = balanceKey(tokenId, address);
    balances.set(key, (balances.get(key) ?? 0n) + BigInt(balance));
  }
  const supply = new Map();
  for (const [key, balance] of balances) {
    const tokenId = key.split("\x00", 1)[0];
    supply.set(tokenId, (supply.get(tokenId) ?? 0n) + balance);
  }
  for (const token of Array.isArray(source.tokens) ? source.tokens : []) {
    const tokenId = normalizedTxid(token?.tokenId);
    const statedSupply = exactUnsignedText(
      token?.confirmedSupplyAtoms ?? token?.confirmedSupply,
    );
    if (
      tokenId &&
      definitions.has(tokenId) &&
      statedSupply &&
      BigInt(statedSupply) === (supply.get(tokenId) ?? 0n)
    ) {
      supply.set(tokenId, BigInt(statedSupply));
    }
  }
  const listings = new Map();
  for (const listing of Array.isArray(source.listings)
    ? source.listings
    : []) {
    const listingId = normalizedTxid(
      listing?.listingId ?? listing?.txid,
    );
    const tokenId = normalizedTxid(
      listing?.tokenId ?? listing?.saleAuthorization?.tokenId,
    );
    const amount = exactUnsignedText(
      listing?.amountAtoms ?? listing?.amount,
      { positive: true },
    );
    const priceSats = exactUnsignedText(listing?.priceSats, {
      positive: true,
    });
    const sellerAddress = String(listing?.sellerAddress ?? "").trim();
    if (
      !listingId ||
      !tokenId ||
      tokenId === WORK_TOKEN_ID ||
      !definitions.has(tokenId) ||
      !amount ||
      !priceSats ||
      !isWorkAmoV5LivenetAddress(sellerAddress) ||
      !listing?.saleAuthorization
    ) {
      continue;
    }
    listings.set(listingId, {
      amount: BigInt(amount),
      listingId,
      priceSats: BigInt(priceSats),
      saleAuthorization: structuredClone(listing.saleAuthorization),
      sellerAddress,
      tokenId,
    });
  }
  const reserved = new Map();
  for (const listing of listings.values()) {
    const key = balanceKey(
      listing.tokenId,
      listing.sellerAddress,
    );
    reserved.set(key, (reserved.get(key) ?? 0n) + listing.amount);
  }
  return { balances, definitions, listings, reserved, supply };
}

function genericProjectionFromState(state) {
  const tokens = [...state.definitions.values()]
    .map((definition) => ({
      ...definition,
      confirmedSupplyAtoms:
        (state.supply.get(definition.tokenId) ?? 0n).toString(),
    }))
    .sort((left, right) =>
      compareWorkAmoUtf8(left.tokenId, right.tokenId),
    );
  const holders = [...state.balances]
    .flatMap(([key, balance]) => {
      if (balance === 0n) {
        return [];
      }
      const [tokenId, address] = key.split("\x00");
      return [{ address, balance: balance.toString(), tokenId }];
    })
    .sort(
      (left, right) =>
        compareWorkAmoUtf8(left.tokenId, right.tokenId) ||
        compareWorkAmoUtf8(left.address, right.address),
    );
  const listings = [...state.listings.values()]
    .map((listing) => ({
      amount: listing.amount.toString(),
      listingId: listing.listingId,
      priceSats: listing.priceSats.toString(),
      saleAuthorization: structuredClone(listing.saleAuthorization),
      sellerAddress: listing.sellerAddress,
      tokenId: listing.tokenId,
    }))
    .sort((left, right) =>
      compareWorkAmoUtf8(left.listingId, right.listingId),
    );
  return {
    holders,
    listings,
    model: "canonical-work-amo-v5-generic-token-state-v1",
    tokens,
  };
}

export function normalizeWorkAmoV5RawGenericState(value) {
  return genericProjectionFromState(genericStateFromProjection(value));
}

function workStateFromProjection(value) {
  const v7 =
    value?.model === "canonical-work-token-state-subatoms-v2";
  const q16 =
    value?.amountStorageModel === WORK_SUBATOM_PROJECTION_MODEL ||
    v7 ||
    value?.model === "canonical-work-token-state-subatoms-v3" ||
    value?.confirmedSupplySubatoms !== undefined;
  const preimage = q16
    ? v7
      ? workAmoV7CanonicalTokenStatePreimage(value)
      : workAmoV8CanonicalTokenStatePreimage(value)
    : workAmoV6CanonicalTokenStatePreimage(value);
  const listings = new Map(
    preimage.listings.map((listing) => [
      listing.listingId,
      {
        amountStorageModel: q16
          ? WORK_SUBATOM_PROJECTION_MODEL
          : WORK_ATOMIC_PROJECTION_MODEL,
        amountAtoms: BigInt(
          q16 ? listing.amountSubatoms : listing.amountAtoms,
        ),
        frozenTerms: structuredClone(listing.frozenTerms),
        listingId: listing.listingId,
        priceSats: BigInt(listing.priceSats),
        saleAuthorization: structuredClone(listing.saleAuthorization),
        sellerAddress: listing.sellerAddress,
      },
    ]),
  );
  const reserved = new Map();
  for (const listing of listings.values()) {
    reserved.set(
      listing.sellerAddress,
      (reserved.get(listing.sellerAddress) ?? 0n) +
        listing.amountAtoms,
    );
  }
  return {
    amountStorageModel: q16
      ? WORK_SUBATOM_PROJECTION_MODEL
      : WORK_ATOMIC_PROJECTION_MODEL,
    balances: new Map(
      preimage.holders.map((holder) => [
        holder.address,
        BigInt(
          q16 ? holder.balanceSubatoms : holder.balanceAtoms,
        ),
      ]),
    ),
    confirmedSupplyAtoms: BigInt(
      q16
        ? preimage.confirmedSupplySubatoms
        : preimage.confirmedSupplyAtoms,
    ),
    listings,
    reserved,
  };
}

function workProjectionFromState(state) {
  const q16 =
    state.amountStorageModel === WORK_SUBATOM_PROJECTION_MODEL;
  return {
    ...(q16
      ? {
          amountStorageModel: WORK_SUBATOM_PROJECTION_MODEL,
          confirmedSupplySubatoms:
            state.confirmedSupplyAtoms.toString(),
        }
      : {
          confirmedSupplyAtoms:
            state.confirmedSupplyAtoms.toString(),
        }),
    holders: [...state.balances]
      .flatMap(([address, balanceAtoms]) =>
        balanceAtoms === 0n
          ? []
          : [{
              address,
              ...(q16
                ? {
                    balanceSubatoms:
                      balanceAtoms.toString(),
                  }
                : {
                    balanceAtoms:
                      balanceAtoms.toString(),
                  }),
            }],
      )
      .sort((left, right) =>
        compareWorkAmoUtf8(left.address, right.address),
      ),
    listings: [...state.listings.values()]
      .map((listing) => ({
        ...(q16
          ? {
              amountSubatoms:
                listing.amountAtoms.toString(),
            }
          : {
              amountAtoms:
                listing.amountAtoms.toString(),
            }),
        frozenTerms: structuredClone(listing.frozenTerms),
        listingId: listing.listingId,
        priceSats: listing.priceSats.toString(),
        saleAuthorization: structuredClone(listing.saleAuthorization),
        sellerAddress: listing.sellerAddress,
      }))
      .sort((left, right) =>
        compareWorkAmoUtf8(left.listingId, right.listingId),
      ),
  };
}

export function normalizeWorkAmoV5RawWorkState(value) {
  return workProjectionFromState(workStateFromProjection(value));
}

function idStateFromProjection(value) {
  const source =
    value && typeof value === "object" && !Array.isArray(value)
      ? value
      : {};
  const records = new Map();
  for (const record of Array.isArray(source.records) ? source.records : []) {
    const id = normalizedId(record?.id);
    const ownerAddress = String(record?.ownerAddress ?? "").trim();
    const receiveAddress = String(
      record?.receiveAddress ?? ownerAddress,
    ).trim();
    if (
      record?.confirmed === false ||
      !id ||
      !isWorkAmoV5LivenetAddress(ownerAddress) ||
      !isWorkAmoV5LivenetAddress(receiveAddress) ||
      records.has(id)
    ) {
      continue;
    }
    records.set(id, {
      id,
      ownerAddress,
      pgpKey: String(record?.pgpKey ?? ""),
      receiveAddress,
    });
  }
  const listings = new Map();
  for (const listing of Array.isArray(source.listings)
    ? source.listings
    : []) {
    const listingId = normalizedTxid(listing?.listingId);
    const id = normalizedId(
      listing?.id ?? listing?.saleAuthorization?.id,
    );
    const sellerAddress = String(listing?.sellerAddress ?? "").trim();
    const priceSats = exactUnsignedText(listing?.priceSats, {
      positive: source.model !== "canonical-work-amo-v5-id-state-v1",
    });
    if (
      !listingId ||
      !id ||
      !records.has(id) ||
      !isWorkAmoV5LivenetAddress(sellerAddress) ||
      !priceSats ||
      !listing?.saleAuthorization
    ) {
      continue;
    }
    listings.set(listingId, {
      id,
      listingId,
      priceSats: BigInt(priceSats),
      saleAuthorization: structuredClone(listing.saleAuthorization),
      sellerAddress,
    });
  }
  const listingIdsById = new Map();
  for (const listing of listings.values()) {
    const listingIds = listingIdsById.get(listing.id) ?? new Set();
    listingIds.add(listing.listingId);
    listingIdsById.set(listing.id, listingIds);
  }
  return { listingIdsById, listings, records };
}

function idProjectionFromState(state) {
  return {
    listings: [...state.listings.values()]
      .map((listing) => ({
        ...listing,
        priceSats: listing.priceSats.toString(),
        saleAuthorization: structuredClone(listing.saleAuthorization),
      }))
      .sort((left, right) =>
        compareWorkAmoUtf8(left.listingId, right.listingId),
      ),
    model: "canonical-work-amo-v5-id-state-v1",
    records: [...state.records.values()]
      .map((record) => ({ ...record }))
      .sort((left, right) =>
        compareWorkAmoUtf8(left.id, right.id),
      ),
  };
}

export function normalizeWorkAmoV5RawIdState(value) {
  return idProjectionFromState(idStateFromProjection(value));
}

export function workAmoV5RawGenericStateCommitment(value) {
  return workAmoV5CanonicalPayloadCommitment(
    normalizeWorkAmoV5RawGenericState(value),
  );
}

export function workAmoV5RawIdStateCommitment(value) {
  return workAmoV5CanonicalPayloadCommitment(
    normalizeWorkAmoV5RawIdState(value),
  );
}

function commitmentsMatch(left, right) {
  return (
    String(left?.model ?? "") === String(right?.model ?? "") &&
    Number(left?.payloadBytes) === Number(right?.payloadBytes) &&
    normalizedTxid(left?.sha256) === normalizedTxid(right?.sha256)
  );
}

function strictGenericStateFromProjection(value, expectedCommitment) {
  const source =
    value && typeof value === "object" && !Array.isArray(value)
      ? value
      : null;
  if (
    !source ||
    source.model !== "canonical-work-amo-v5-generic-token-state-v1" ||
    !Array.isArray(source.tokens) ||
    !Array.isArray(source.holders) ||
    !Array.isArray(source.listings)
  ) {
    throw new TypeError(
      "work-amo-v5-raw-opening-generic-state-invalid",
    );
  }
  const state = genericStateFromProjection(source);
  const normalized = genericProjectionFromState(state);
  const sourceCommitment = workAmoV5CanonicalPayloadCommitment(source);
  const normalizedCommitment =
    workAmoV5CanonicalPayloadCommitment(normalized);
  if (
    sourceCommitment.sha256 !== normalizedCommitment.sha256 ||
    sourceCommitment.payloadBytes !==
      normalizedCommitment.payloadBytes ||
    !commitmentsMatch(normalizedCommitment, expectedCommitment)
  ) {
    throw new TypeError(
      "work-amo-v5-raw-opening-generic-state-commitment-mismatch",
    );
  }
  for (const definition of state.definitions.values()) {
    const supply = state.supply.get(definition.tokenId) ?? 0n;
    if (
      definition.maxSupply !== null &&
      supply > BigInt(definition.maxSupply)
    ) {
      throw new TypeError(
        "work-amo-v5-raw-opening-generic-state-balance-invalid",
      );
    }
  }
  for (const [key, reserved] of state.reserved) {
    if (reserved > (state.balances.get(key) ?? 0n)) {
      throw new TypeError(
        "work-amo-v5-raw-opening-generic-state-balance-invalid",
      );
    }
  }
  for (const listing of state.listings.values()) {
    const definition = state.definitions.get(listing.tokenId);
    const authorization =
      parseWorkAmoV5GenericSaleAuthorization(
        listing.saleAuthorization,
      );
    if (
      !definition ||
      !authorization ||
      authorization.tokenId !== listing.tokenId ||
      String(authorization.amount) !== listing.amount.toString() ||
      String(authorization.priceSats) !==
        listing.priceSats.toString() ||
      authorization.sellerAddress !== listing.sellerAddress ||
      authorization.registryAddress !==
        definition.registryAddress ||
      authorization.ticker !== definition.ticker
    ) {
      throw new TypeError(
        "work-amo-v5-raw-opening-generic-listing-authorization-invalid",
      );
    }
  }
  return state;
}

function strictIdStateFromProjection(value, expectedCommitment) {
  const source =
    value && typeof value === "object" && !Array.isArray(value)
      ? value
      : null;
  if (
    !source ||
    source.model !== "canonical-work-amo-v5-id-state-v1" ||
    !Array.isArray(source.records) ||
    !Array.isArray(source.listings)
  ) {
    throw new TypeError("work-amo-v5-raw-opening-id-state-invalid");
  }
  const state = idStateFromProjection(source);
  const normalized = idProjectionFromState(state);
  const sourceCommitment = workAmoV5CanonicalPayloadCommitment(source);
  const normalizedCommitment =
    workAmoV5CanonicalPayloadCommitment(normalized);
  if (
    sourceCommitment.sha256 !== normalizedCommitment.sha256 ||
    sourceCommitment.payloadBytes !==
      normalizedCommitment.payloadBytes ||
    !commitmentsMatch(normalizedCommitment, expectedCommitment)
  ) {
    throw new TypeError(
      "work-amo-v5-raw-opening-id-state-commitment-mismatch",
    );
  }
  for (const listing of state.listings.values()) {
    const authorization = parseWorkAmoV5IdSaleAuthorization(
      listing.saleAuthorization,
    );
    if (
      state.records.get(listing.id)?.ownerAddress !==
        listing.sellerAddress ||
      !authorization ||
      authorization.id !== listing.id ||
      String(authorization.priceSats) !==
        listing.priceSats.toString() ||
      authorization.sellerAddress !== listing.sellerAddress
    ) {
      throw new TypeError(
        "work-amo-v5-raw-opening-id-listing-owner-invalid",
      );
    }
  }
  return state;
}

function strictWorkStateFromProjection(value, expectedCommitment) {
  let state;
  let commitment;
  try {
    state = workStateFromProjection(value);
    commitment =
      state.amountStorageModel === WORK_SUBATOM_PROJECTION_MODEL
        ? value?.model === "canonical-work-token-state-subatoms-v2"
          ? workAmoV7CanonicalTokenStateCommitment(value)
          : workAmoV8CanonicalTokenStateCommitment(value)
        : workAmoV6CanonicalTokenStateCommitment(value);
  } catch {
    throw new TypeError(
      "work-amo-v5-raw-opening-work-state-invalid",
    );
  }
  if (!commitmentsMatch(commitment, expectedCommitment)) {
    throw new TypeError(
      "work-amo-v5-raw-opening-work-state-commitment-mismatch",
    );
  }
  return state;
}

function cloneGenericState(state) {
  return {
    balances: new OverlayMap(state.balances),
    definitions: new OverlayMap(state.definitions),
    listings: new OverlayMap(state.listings),
    reserved: new OverlayMap(state.reserved),
    supply: new OverlayMap(state.supply),
  };
}

function cloneWorkState(state) {
  return {
    amountStorageModel: state.amountStorageModel,
    balances: new OverlayMap(state.balances),
    confirmedSupplyAtoms: state.confirmedSupplyAtoms,
    listings: new OverlayMap(state.listings),
    reserved: new OverlayMap(state.reserved),
  };
}

function cloneIdState(state) {
  return {
    listingIdsById: new OverlayMap(state.listingIdsById),
    listings: new OverlayMap(state.listings),
    records: new OverlayMap(state.records),
  };
}

function commitOverlayMap(candidate) {
  if (!(candidate instanceof OverlayMap)) {
    return;
  }
  for (const [key, value] of candidate.changes) {
    if (value === OVERLAY_DELETED) {
      candidate.base.delete(key);
    } else {
      candidate.base.set(key, value);
    }
  }
}

function commitGenericState(current, candidate) {
  if (!candidate || candidate === current) {
    return;
  }
  for (const field of [
    "balances",
    "definitions",
    "listings",
    "reserved",
    "supply",
  ]) {
    commitOverlayMap(candidate[field]);
  }
}

function commitIdState(current, candidate) {
  if (!candidate || candidate === current) {
    return;
  }
  commitOverlayMap(candidate.listingIdsById);
  commitOverlayMap(candidate.listings);
  commitOverlayMap(candidate.records);
}

function commitWorkState(current, candidate) {
  if (!candidate || candidate === current) {
    return;
  }
  commitOverlayMap(candidate.balances);
  commitOverlayMap(candidate.listings);
  commitOverlayMap(candidate.reserved);
  current.confirmedSupplyAtoms = candidate.confirmedSupplyAtoms;
}

function overlayMutationProjection(map) {
  if (!(map instanceof OverlayMap) || map.changes.size === 0) {
    return [];
  }
  return [...map.changes]
    .map(([key, value]) => ({
      key: String(key),
      operation: value === OVERLAY_DELETED ? "delete" : "set",
      ...(value === OVERLAY_DELETED
        ? {}
        : { value: projectionValue(value) }),
    }))
    .sort((left, right) =>
      compareWorkAmoUtf8(left.key, right.key),
    );
}

function stateMutationProjection({
  genericCandidate,
  genericCurrent,
  idCandidate,
  idCurrent,
  workCandidate,
  workCurrent,
}) {
  const generic =
    genericCandidate && genericCandidate !== genericCurrent
      ? Object.fromEntries(
          [
            "balances",
            "definitions",
            "listings",
            "supply",
          ].flatMap((field) => {
            const changes = overlayMutationProjection(
              genericCandidate[field],
            );
            return changes.length > 0 ? [[field, changes]] : [];
          }),
        )
      : {};
  const id =
    idCandidate && idCandidate !== idCurrent
      ? Object.fromEntries(
          ["listings", "records"].flatMap((field) => {
            const changes = overlayMutationProjection(idCandidate[field]);
            return changes.length > 0 ? [[field, changes]] : [];
          }),
        )
      : {};
  const work =
    workCandidate && workCandidate !== workCurrent
      ? {
          ...Object.fromEntries(
            ["balances", "listings"].flatMap((field) => {
              const changes = overlayMutationProjection(
                workCandidate[field],
              );
              return changes.length > 0 ? [[field, changes]] : [];
            }),
          ),
          ...(workCandidate.confirmedSupplyAtoms !==
          workCurrent.confirmedSupplyAtoms
            ? {
                [workCandidate.amountStorageModel ===
                WORK_SUBATOM_PROJECTION_MODEL
                  ? "confirmedSupplySubatoms"
                  : "confirmedSupplyAtoms"]:
                    workCandidate.confirmedSupplyAtoms.toString(),
              }
            : {}),
        }
      : {};
  return { generic, id, work };
}

function genericBalance(state, tokenId, address) {
  return state.balances.get(balanceKey(tokenId, address)) ?? 0n;
}

function genericReserved(state, tokenId, address) {
  return state.reserved.get(balanceKey(tokenId, address)) ?? 0n;
}

function genericSpendable(state, tokenId, address) {
  return (
    genericBalance(state, tokenId, address) -
    genericReserved(state, tokenId, address)
  );
}

function adjustGenericBalance(state, tokenId, address, delta) {
  const owner = String(address ?? "").trim();
  const key = balanceKey(tokenId, owner);
  const next = genericBalance(state, tokenId, owner) + BigInt(delta);
  if (
    !normalizedTxid(tokenId) ||
    !isWorkAmoV5LivenetAddress(owner) ||
    next < 0n
  ) {
    return false;
  }
  state.balances.set(key, next);
  return true;
}

function adjustGenericReserved(state, tokenId, address, delta) {
  const key = balanceKey(tokenId, address);
  const next = genericReserved(state, tokenId, address) + BigInt(delta);
  if (next < 0n) {
    throw new TypeError("work-amo-v5-generic-reservation-negative");
  }
  if (next === 0n) {
    state.reserved.delete(key);
  } else {
    state.reserved.set(key, next);
  }
}

function setGenericListing(state, listingId, listing) {
  const prior = state.listings.get(listingId);
  if (prior) {
    adjustGenericReserved(
      state,
      prior.tokenId,
      prior.sellerAddress,
      -prior.amount,
    );
  }
  state.listings.set(listingId, listing);
  adjustGenericReserved(
    state,
    listing.tokenId,
    listing.sellerAddress,
    listing.amount,
  );
}

function deleteGenericListing(state, listingId) {
  const prior = state.listings.get(listingId);
  if (!prior) {
    return false;
  }
  state.listings.delete(listingId);
  adjustGenericReserved(
    state,
    prior.tokenId,
    prior.sellerAddress,
    -prior.amount,
  );
  return true;
}

function workReserved(state, address) {
  return state.reserved.get(address) ?? 0n;
}

function workBalance(state, address) {
  return state.balances.get(address) ?? 0n;
}

function workSpendable(state, address) {
  return workBalance(state, address) - workReserved(state, address);
}

function adjustWorkBalance(state, address, delta) {
  const owner = String(address ?? "").trim();
  const next = workBalance(state, owner) + BigInt(delta);
  if (!isWorkAmoV5LivenetAddress(owner) || next < 0n) {
    return false;
  }
  state.balances.set(owner, next);
  return true;
}

function adjustWorkReserved(state, address, delta) {
  const next = workReserved(state, address) + BigInt(delta);
  if (next < 0n) {
    throw new TypeError("work-amo-v5-work-reservation-negative");
  }
  if (next === 0n) {
    state.reserved.delete(address);
  } else {
    state.reserved.set(address, next);
  }
}

function setWorkListing(state, listingId, listing) {
  const prior = state.listings.get(listingId);
  if (prior) {
    adjustWorkReserved(
      state,
      prior.sellerAddress,
      -prior.amountAtoms,
    );
  }
  state.listings.set(listingId, listing);
  adjustWorkReserved(
    state,
    listing.sellerAddress,
    listing.amountAtoms,
  );
}

function deleteWorkListing(state, listingId) {
  const prior = state.listings.get(listingId);
  if (!prior) {
    return false;
  }
  state.listings.delete(listingId);
  adjustWorkReserved(
    state,
    prior.sellerAddress,
    -prior.amountAtoms,
  );
  return true;
}

function baseStateQ8(state) {
  const base = Object.fromEntries(
    WORK_AMO_V5_BASE_STATE_FIELDS.map((field) => [
      field,
      BigInt(state?.baseState?.[field] ?? "0"),
    ]),
  );
  const marketplaceFlow =
    base.idMarketplaceVolumeSats +
    base.tokenSaleVolumeSats +
    base.idMarketplaceFeeSats +
    base.tokenMarketplaceFeeSats;
  return (
    (base.powids *
      base.powids *
      WORK_AMO_V5_ID_DENSITY_NUMERATOR *
      WORK_AMO_V5_NETWORK_VALUE_Q8_SCALE) /
      WORK_AMO_V5_ID_DENSITY_DENOMINATOR +
    (
      base.mailFlowSats +
      base.inceptionBondFlowSats +
      base.infinityBondFlowSats +
      base.driveFlowSats +
      marketplaceFlow +
      base.browserFlowSats +
      base.tokenCreationFlowSats +
      base.tokenMintFlowSats +
      base.tokenTransferFlowSats +
      base.computerEventFlowSats
    ) *
      WORK_AMO_V5_GROWTH_VALUE_MULTIPLE *
      WORK_AMO_V5_NETWORK_VALUE_Q8_SCALE
  );
}

function movementAmountCounts(state) {
  const counts = new Map();
  for (const movement of state.movements) {
    const descriptor = movementValueDescriptor(movement);
    const prior = counts.get(descriptor.key);
    counts.set(descriptor.key, {
      ...descriptor,
      count: (prior?.count ?? 0n) + 1n,
    });
  }
  return counts;
}

function movementValueDescriptor(movement) {
  const q16 =
    movement?.amountStorageModel ===
      WORK_SUBATOM_PROJECTION_MODEL;
  const amount = BigInt(
    q16 ? movement.amountSubatoms : movement.amountAtoms,
  );
  return {
    amount,
    denominator: q16
      ? WORK_AMO_V8_MOVEMENT_DENOMINATOR
      : WORK_AMO_V5_MOVEMENT_DENOMINATOR,
    key: `${q16 ? "q16" : "q8"}:${amount}`,
  };
}

function exactMovementLiveValueQ8(counts, frozenNetworkValueQ8) {
  let total = 0n;
  for (const { amount, count, denominator } of counts.values()) {
    total +=
      ((amount * frozenNetworkValueQ8) / denominator) *
      count;
  }
  return total;
}

function economicValue(state, runtime = null) {
  const baseNetworkValueQ8 = baseStateQ8(state);
  const creditFixedQ8 = BigInt(state.creditFixedQ8);
  const frozenNetworkValueQ8 =
    baseNetworkValueQ8 +
    creditFixedQ8 +
    BigInt(state.creditMovementFrozenValueQ8);
  const creditMovementLiveValueQ8 = exactMovementLiveValueQ8(
    runtime?.movementAmountCounts ?? movementAmountCounts(state),
    frozenNetworkValueQ8,
  );
  return {
    baseNetworkValueQ8,
    creditMovementLiveValueQ8,
    frozenNetworkValueQ8,
    networkValueQ8:
      baseNetworkValueQ8 + creditFixedQ8 + creditMovementLiveValueQ8,
  };
}

function createEconomicRuntime(state) {
  const movementIdentities = new Set(
    state.movements.map((movement) => movement.identity),
  );
  if (movementIdentities.size !== state.movements.length) {
    throw new TypeError("work-amo-v5-raw-movement-duplicate");
  }
  const runtime = {
    movementAmountCounts: movementAmountCounts(state),
    movementIdentities,
  };
  const evaluated = economicValue(state, runtime);
  if (evaluated.networkValueQ8 !== BigInt(state.networkValueQ8)) {
    throw new TypeError(
      "work-amo-v5-raw-economic-runtime-value-mismatch",
    );
  }
  return runtime;
}

function normalizeStateDelta(value) {
  const source =
    value && typeof value === "object" && !Array.isArray(value)
      ? value
      : {};
  const totals = new Map();
  for (const contribution of Array.isArray(source.baseContributions)
    ? source.baseContributions
    : []) {
    const field = String(contribution?.field ?? "");
    const amount = exactUnsignedText(contribution?.value);
    if (!WORK_AMO_V5_BASE_STATE_FIELDS.includes(field) || !amount) {
      throw new TypeError("work-amo-v5-raw-base-contribution-invalid");
    }
    totals.set(field, (totals.get(field) ?? 0n) + BigInt(amount));
  }
  const creditFixedQ8 = exactUnsignedText(source.creditFixedQ8 ?? "0");
  const creditFixedSats = exactUnsignedText(
    source.creditFixedSats ?? "0",
  );
  if (!creditFixedQ8 || !creditFixedSats) {
    throw new TypeError("work-amo-v5-raw-fixed-contribution-invalid");
  }
  const economicOutputs = (Array.isArray(source.economicOutputs)
    ? source.economicOutputs
    : []).map((output) => ({
      address: String(output?.address ?? "").trim(),
      attributedSats: exactUnsignedText(output?.attributedSats, {
        positive: true,
      }),
      outputSats: exactUnsignedText(output?.outputSats, {
        positive: true,
      }),
      role: String(output?.role ?? "").trim().toLowerCase(),
      vout: exactSafeInteger(output?.vout),
    }));
  if (
    economicOutputs.some(
      (output) =>
        !output.address ||
        !output.attributedSats ||
        !output.outputSats ||
        !output.role ||
        output.vout === null ||
        BigInt(output.attributedSats) > BigInt(output.outputSats),
    ) ||
    new Set(economicOutputs.map((output) => output.vout)).size !==
      economicOutputs.length
  ) {
    throw new TypeError("work-amo-v5-raw-economic-output-invalid");
  }
  const movementSource = source.movement;
  const movementQ16 =
    movementSource?.amountStorageModel ===
      WORK_SUBATOM_PROJECTION_MODEL;
  const movement = movementSource
    ? {
        ...(movementQ16
          ? {
              amountStorageModel:
                WORK_SUBATOM_PROJECTION_MODEL,
              amountSubatoms: exactUnsignedText(
                movementSource.amountSubatoms,
                { positive: true },
              ),
            }
          : {
              amountAtoms: exactUnsignedText(
                movementSource.amountAtoms,
                { positive: true },
              ),
            }),
        identity: String(movementSource.identity ?? "").trim(),
      }
    : null;
  if (
    movement &&
    (
      !movement.identity ||
      (
        movementQ16
          ? !movement.amountSubatoms ||
            movementSource.amountAtoms !== undefined
          : !movement.amountAtoms ||
            movementSource.amountSubatoms !== undefined ||
            movementSource.amountStorageModel !== undefined
      )
    )
  ) {
    throw new TypeError("work-amo-v5-raw-movement-invalid");
  }
  return {
    baseContributions: WORK_AMO_V5_BASE_STATE_FIELDS.flatMap((field) =>
      totals.has(field)
        ? [{ field, value: totals.get(field).toString() }]
        : [],
    ),
    creditFixedQ8,
    creditFixedSats,
    economicOutputs,
    ...(movement ? { movement } : {}),
    ...(source.movementFrozenNetworkValueQ8 !== undefined
      ? {movementFrozenNetworkValueQ8: (() => {
          const value = exactUnsignedText(source.movementFrozenNetworkValueQ8, {positive: true});
          if (!movement || !value) throw new TypeError("work-amo-incb-frozen-value-invalid");
          return value;
        })()} : {}),
    ...(Object.hasOwn(source, "quoteHead")
      ? { quoteHead: source.quoteHead }
      : {}),
  };
}

function applyEconomicDelta(
  state,
  delta,
  { mutate = false, runtime = null } = {},
) {
  const normalized = normalizeStateDelta(delta);
  const before = runtime
    ? BigInt(state.networkValueQ8)
    : economicValue(state).networkValueQ8;
  const nextBaseState = { ...state.baseState };
  for (const contribution of normalized.baseContributions) {
    nextBaseState[contribution.field] = (
      BigInt(nextBaseState[contribution.field]) +
      BigInt(contribution.value)
    ).toString();
  }
  const nextCreditFixedQ8 = (
    BigInt(state.creditFixedQ8) +
    BigInt(normalized.creditFixedQ8) +
    BigInt(normalized.creditFixedSats) *
      WORK_AMO_V5_NETWORK_VALUE_Q8_SCALE
  );
  let nextCreditMovementFrozenValueQ8 = BigInt(
    state.creditMovementFrozenValueQ8,
  );
  let movementDescriptor = null;
  if (normalized.movement) {
    if (
      runtime
        ? runtime.movementIdentities.has(normalized.movement.identity)
        : state.movements.some(
            (movement) =>
              movement.identity === normalized.movement.identity,
          )
    ) {
      throw new TypeError("work-amo-v5-raw-movement-duplicate");
    }
    movementDescriptor =
      movementValueDescriptor(normalized.movement);
    nextCreditMovementFrozenValueQ8 +=
      (movementDescriptor.amount * (normalized.movementFrozenNetworkValueQ8
        ? BigInt(normalized.movementFrozenNetworkValueQ8) : before)) /
      movementDescriptor.denominator;
  }
  const nextForBase = {
    ...state,
    baseState: nextBaseState,
    creditFixedQ8: nextCreditFixedQ8.toString(),
    creditMovementFrozenValueQ8:
      nextCreditMovementFrozenValueQ8.toString(),
  };
  const baseNetworkValueQ8 = baseStateQ8(nextForBase);
  const frozenNetworkValueQ8 =
    baseNetworkValueQ8 +
    nextCreditFixedQ8 +
    nextCreditMovementFrozenValueQ8;
  const counts =
    runtime?.movementAmountCounts ?? movementAmountCounts(state);
  let creditMovementLiveValueQ8 = exactMovementLiveValueQ8(
    counts,
    frozenNetworkValueQ8,
  );
  if (movementDescriptor) {
    creditMovementLiveValueQ8 +=
      (
        movementDescriptor.amount *
        frozenNetworkValueQ8
      ) / movementDescriptor.denominator;
  }
  const networkValueAfterQ8 =
    baseNetworkValueQ8 +
    nextCreditFixedQ8 +
    creditMovementLiveValueQ8;
  if (networkValueAfterQ8 < before) {
    throw new TypeError("work-amo-v5-raw-network-value-regressed");
  }
  const next = mutate
    ? state
    : {
        ...state,
        movements: normalized.movement
          ? [...state.movements, normalized.movement]
          : state.movements,
      };
  next.baseState = nextBaseState;
  next.creditFixedQ8 = nextCreditFixedQ8.toString();
  next.creditMovementFrozenValueQ8 =
    nextCreditMovementFrozenValueQ8.toString();
  next.networkValueQ8 = networkValueAfterQ8.toString();
  if (normalized.movement && mutate) {
    next.movements.push(normalized.movement);
  }
  if (Object.hasOwn(normalized, "quoteHead")) {
    next.quoteHead = normalized.quoteHead;
  }
  if (normalized.movement && runtime && mutate) {
    runtime.movementIdentities.add(normalized.movement.identity);
    const prior = runtime.movementAmountCounts.get(
      movementDescriptor.key,
    );
    runtime.movementAmountCounts.set(
      movementDescriptor.key,
      {
        ...movementDescriptor,
        count: (prior?.count ?? 0n) + 1n,
      },
    );
  }
  return {
    bondContributionQ8: (networkValueAfterQ8 - before).toString(),
    networkValueAfterQ8: next.networkValueQ8,
    networkValueBeforeQ8: before.toString(),
    state: next,
  };
}

function claimedForTx(claimedByTxid, txid) {
  return new Set(claimedByTxid.get(txid) ?? []);
}

function singleRegistryClaim(
  record,
  claimed,
  {
    address,
    attributedSats,
    requireBeforeProtocol = true,
    requiredSats,
    role,
  },
) {
  const payment = selectWorkAmoV5DistinctRegistryPayment(
    rawOutputs(record),
    {
      claimedVouts: claimed,
      protocolVout: record.position.protocolVout,
      registryAddress: address,
      requireBeforeProtocol,
      requiredSats,
    },
  );
  if (!payment) {
    return null;
  }
  claimed.add(payment.registryPaymentVout);
  return {
    payment,
    outputs: [{
      address: payment.registryAddress,
      attributedSats: String(
        attributedSats ?? payment.registryPaymentSats,
      ),
      outputSats: String(payment.registryPaymentSats),
      role,
      vout: payment.registryPaymentVout,
    }],
  };
}

function workAtomicTransferRecord(record) {
  if (
    record?.protocol !== "pwt1" ||
    record?.rawDecodeValid === false
  ) {
    return null;
  }
  const parsed = parseWorkAmoV5RawPwtRecord(record.message);
  return (
      parsed?.kind === "send" &&
      parsed.tokenId === WORK_TOKEN_ID &&
      ["send2", "send3"].includes(parsed.amountVersion)
    )
    ? {
        amountVersion: parsed.amountVersion,
        key: recordKey(record),
        record,
      }
    : null;
}

function workAggregateRegistryGroups(records) {
  const recordsByTxid = new Map();
  for (const record of Array.isArray(records) ? records : []) {
    const transactionRecords =
      recordsByTxid.get(record.txid) ?? [];
    transactionRecords.push(record);
    recordsByTxid.set(record.txid, transactionRecords);
  }

  const groups = new Map();
  for (const [txid, transactionRecords] of recordsByTxid) {
    const pwtRecords = transactionRecords.filter(
      (record) => record.protocol === "pwt1",
    );
    const transfers = pwtRecords
      .map(workAtomicTransferRecord)
      .filter(Boolean);
    if (transfers.length < 2) {
      continue;
    }

    const recordKeys = new Set(
      transfers.map((transfer) => transfer.key),
    );
    const amountVersions = new Set(
      transfers.map((transfer) => transfer.amountVersion),
    );
    const earliestProtocolVout = Math.min(
      ...transfers.map(
        ({ record }) => record.position.protocolVout,
      ),
    );
    const requiredPaymentSats =
      WORK_AMO_V5_MIN_PAYMENT_SATS * transfers.length;
    const registryOutputs = rawOutputs(
      transactionRecords[0],
    ).filter(
      (output) =>
        output.address ===
          WORK_AMO_V5_DECLARATION_REGISTRY_ADDRESS &&
        output.vout < earliestProtocolVout,
    );
    if (registryOutputs.length !== 1) {
      // Multiple physical outputs retain the historical one-output-per-record
      // claim path. This allocator is only for the singular aggregate shape.
      continue;
    }
    const payment =
      registryOutputs[0].amountSats === requiredPaymentSats
        ? registryOutputs[0]
        : null;
    const envelopeRecords = transactionRecords.filter(
      (record) => !recordKeys.has(recordKey(record)),
    );
    const envelopeUnambiguous =
      envelopeRecords.every(
        (record) =>
          record.protocol === "pwm1" &&
          payment &&
          record.position.protocolVout < payment.vout,
      );
    groups.set(txid, {
      payment,
      recordKeys,
      requiredPaymentSats,
      valid:
        pwtRecords.length === transfers.length &&
        amountVersions.size === 1 &&
        transfers.every(
          ({ record }) =>
            record.position.recordOrdinal === 0,
        ) &&
        Boolean(payment) &&
        envelopeUnambiguous,
    });
  }
  return groups;
}

function aggregateWorkRegistryClaim(
  record,
  claimed,
  group,
  { attributedSats, role },
) {
  if (
    group?.valid !== true ||
    !group.recordKeys.has(recordKey(record)) ||
    !group.payment
  ) {
    return null;
  }
  const payment = group.payment;
  claimed.add(payment.vout);
  return {
    payment: {
      aggregateRecordCount: group.recordKeys.size,
      registryAddress: payment.address,
      registryPaymentSats: payment.amountSats,
      registryPaymentVout: payment.vout,
      requiredRegistryPaymentSats:
        group.requiredPaymentSats,
    },
    outputs: [{
      address: payment.address,
      attributedSats: String(attributedSats),
      outputSats: String(payment.amountSats),
      role,
      vout: payment.vout,
    }],
  };
}

function smallestSingleClaim(
  record,
  claimed,
  {
    address,
    attributedSats,
    candidateVouts = [],
    requireBeforeProtocol = true,
    requiredSats,
    role,
  },
) {
  const assignment = assignWorkAmoV5EconomicOutputs(
    rawOutputs(record),
    [{
      address,
      candidateVouts,
      claimAll: false,
      requireBeforeProtocol,
      requiredSats: String(requiredSats),
      role,
    }],
    {
      claimedVouts: claimed,
      protocolVout: record.position.protocolVout,
    },
  );
  const selected = assignment?.economicOutputs ?? [];
  if (selected.length !== 1) {
    return null;
  }
  const output = selected[0];
  claimed.add(output.vout);
  return {
    output: {
      address: output.address,
      attributedSats: String(attributedSats ?? requiredSats),
      outputSats: String(output.outputSats),
      role,
      vout: output.vout,
    },
  };
}

function aggregateClaim(
  record,
  claimed,
  {
    address,
    requireBeforeProtocol = true,
    requiredSats,
    role,
  },
) {
  const assignment = assignWorkAmoV5EconomicOutputs(
    rawOutputs(record),
    [{
      address,
      candidateVouts: [],
      claimAll: false,
      requireBeforeProtocol,
      requiredSats: String(requiredSats),
      role,
    }],
    {
      claimedVouts: claimed,
      protocolVout: record.position.protocolVout,
    },
  );
  if (!assignment || assignment.economicOutputs.length === 0) {
    return null;
  }
  for (const output of assignment.economicOutputs) {
    claimed.add(output.vout);
  }
  return {
    outputs: assignment.economicOutputs.map(
      ({ requirementIndex, ...output }) => ({
        ...output,
        attributedSats: String(output.attributedSats),
        outputSats: String(output.outputSats),
      }),
    ),
  };
}

function claimExactOutput(record, claimed, vout) {
  const output = rawOutputAt(record, vout);
  if (!output || claimed.has(output.vout)) {
    return null;
  }
  claimed.add(output.vout);
  return output;
}

function evaluatePwa(record, context) {
  const parsed = parseWorkAmoUsdQuoteRecord(record.message);
  if (!parsed) {
    return invalidOutcome(
      "work-amo-v5-quote-payload-invalid",
      null,
      "work-usd-quote",
    );
  }
  const claimed = claimedForTx(context.claimedByTxid, record.txid);
  const registry = singleRegistryClaim(record, claimed, {
    address: WORK_AMO_V5_DECLARATION_REGISTRY_ADDRESS,
    requireBeforeProtocol: false,
    requiredSats: WORK_AMO_V5_MIN_PAYMENT_SATS,
    role: "pwa-registry",
  });
  if (!registry) {
    return invalidOutcome(
      "work-amo-v5-quote-registry-payment-unavailable",
      parsed,
      "work-usd-quote",
    );
  }
  const recordCount =
    context.validPwaRecordCountsByTxid.get(record.txid) ?? 0;
  const evidence = {
    ...record.position,
    canonical: true,
    confirmed: true,
    firstInputPrevoutScriptPubKey: firstInputScript(record),
    payload: record.message,
    recordCount,
    registryAddress: WORK_AMO_V5_DECLARATION_REGISTRY_ADDRESS,
    registryPaymentSats:
      registry.payment.registryPaymentSats,
    registryPaymentVout:
      registry.payment.registryPaymentVout,
    requiredRegistryPaymentSats:
      registry.payment.requiredRegistryPaymentSats,
    txid: record.txid,
  };
  const validation = validateWorkAmoUsdQuoteEvidence(evidence);
  if (!validation.valid) {
    return invalidOutcome(
      validation.reasonCode,
      parsed,
      "work-usd-quote",
    );
  }
  const previous = context.economicState.quoteHead;
  const expectedSequence = previous
    ? (BigInt(previous.sequence) + 1n).toString()
    : "1";
  const expectedPreviousTxid =
    previous?.txid ?? parsed.v1DeclarationTxid;
  if (
    validation.quote.sequence !== expectedSequence ||
    validation.quote.previousQuoteTxid !== expectedPreviousTxid
  ) {
    return invalidOutcome(
      "work-amo-v5-quote-not-canonical-chain",
      parsed,
      "work-usd-quote",
    );
  }
  const stateDelta = normalizeStateDelta({
    baseContributions: [{
      field: "computerEventFlowSats",
      value: String(registry.payment.registryPaymentSats),
    }],
    economicOutputs: registry.outputs.map((output) => ({
      ...output,
      attributedSats: String(registry.payment.registryPaymentSats),
    })),
    quoteHead: validation.quote,
  });
  return {
    claimed,
    derived: [],
    output: {
      quote: validation.quote,
      registryPayment: registry.payment,
    },
    parsed,
    reasonCode: "",
    semanticKind: "work-usd-quote",
    stateDelta,
    valid: true,
  };
}

function pwmMessages(record) {
  const parts = Array.isArray(record?.rawRecordParts)
    ? record.rawRecordParts
    : Array.isArray(record?.payload?.rawRecordParts)
      ? record.payload.rawRecordParts
      : [];
  return parts.length > 0
    ? parts.map((part) => String(part?.text ?? "")).filter(Boolean)
    : String(record?.message ?? "")
        .split("\n")
        .filter(Boolean);
}

function evaluatePwm(record, context) {
  const parsed = parseWorkAmoV5PwmMessages(pwmMessages(record));
  if (!parsed) {
    return invalidOutcome(
      "work-amo-v5-raw-pwm-invalid",
      null,
      "protocol-event-invalid",
    );
  }
  const claimed = claimedForTx(context.claimedByTxid, record.txid);
  const candidates = rawOutputs(record)
    .filter((output) => output.vout < record.position.protocolVout)
    .map((output) => output.vout);
  const assignment = assignWorkAmoV5EconomicOutputs(
    rawOutputs(record),
    [{
      candidateVouts: candidates,
      claimAll: true,
      requireBeforeProtocol: true,
      role: "pwm-recipient",
    }],
    {
      claimedVouts: claimed,
      protocolVout: record.position.protocolVout,
    },
  );
  if (!assignment || assignment.economicOutputs.length === 0) {
    return invalidOutcome(
      "work-amo-v5-pwm-output-conflict",
      parsed,
      parsed.kind,
    );
  }
  const payments = assignment.economicOutputs.map((output) => ({
    address: output.address,
    amountSats: String(output.outputSats),
    outputSats: String(output.outputSats),
    vout: output.vout,
  }));
  for (const payment of payments) {
    claimed.add(payment.vout);
  }
  const total = payments.reduce(
    (sum, payment) => sum + BigInt(payment.amountSats),
    0n,
  );
  const genericState = cloneGenericState(context.genericState);
  const tokenId =
    parsed.tokenFamily === "POWB"
      ? WORK_AMO_V5_POWB_TOKEN_ID
      : parsed.tokenFamily === "INCB"
        ? WORK_AMO_V5_INCB_TOKEN_ID
        : "";
  const derived = [];
  if (tokenId) {
    if (!genericState.definitions.has(tokenId)) {
      return invalidOutcome(
        "work-amo-v5-synthetic-bond-definition-missing",
        parsed,
        parsed.kind,
      );
    }
    for (const [recipientIndex, payment] of payments.entries()) {
      const amount = BigInt(payment.amountSats);
      if (
        amount <= 0n ||
        !adjustGenericBalance(
          genericState,
          tokenId,
          payment.address,
          amount,
        )
      ) {
        return invalidOutcome(
          "work-amo-v5-synthetic-bond-state-invalid",
          parsed,
          parsed.kind,
        );
      }
      genericState.supply.set(
        tokenId,
        (genericState.supply.get(tokenId) ?? 0n) + amount,
      );
      derived.push({
        amount: amount.toString(),
        chargesTransactionFee: false,
        claimsEconomicOutputs: false,
        economicDelta: false,
        kind: "token-mint",
        parentPosition: record.position,
        rawCandidate: false,
        recipientAddress: payment.address,
        recipientIndex,
        recipientVout: payment.vout,
        tokenId,
      });
    }
    if (parsed.tokenFamily === "INCB") {
      const priorWorkSends =
        context.workSendsByTxid.get(record.txid) ?? [];
      const openingNetworkValueQ8 = BigInt(
        context.blockOpeningEconomicState.networkValueQ8,
      );
      const processedWorkSends = [];
      for (const send of priorWorkSends) {
        const matchedBondRecipientVouts = payments
          .filter(
            (payment) =>
              payment.address === send.recipientAddress,
          )
          .map((payment) => payment.vout)
          .sort((left, right) => left - right);
        if (matchedBondRecipientVouts.length === 0) {
          continue;
        }
        const q16Send =
          send.amountStorageModel ===
            WORK_SUBATOM_PROJECTION_MODEL;
        const amountAtoms = BigInt(
          q16Send ? send.amountSubatoms : send.amountAtoms,
        );
        const aggregateIncrement = context.inceptionHMinusOneWitness
          ? inceptionAttachmentIncrement(amountAtoms, q16Send,
            processedWorkSends.filter((prior) => prior.recipientAddress === send.recipientAddress),
            openingNetworkValueQ8) : null;
        const attachedWorkLiveValueAtSendQ8 = aggregateIncrement?.valueQ8 ??
          (amountAtoms * openingNetworkValueQ8) /
          (q16Send
            ? WORK_AMO_V8_MOVEMENT_DENOMINATOR
            : WORK_AMO_V5_MOVEMENT_DENOMINATOR);
        const attachedWorkIssuanceUnits = aggregateIncrement?.issuanceUnits ??
          attachedWorkLiveValueAtSendQ8 / WORK_AMO_VALUE_Q8_SCALE;
        processedWorkSends.push(send);
        if (
          attachedWorkIssuanceUnits > 0n &&
          !adjustGenericBalance(
            genericState,
            WORK_AMO_V5_INCB_TOKEN_ID,
            send.recipientAddress,
            attachedWorkIssuanceUnits,
          )
        ) {
          return invalidOutcome(
            "work-amo-v5-incb-attachment-state-invalid",
            parsed,
            parsed.kind,
          );
        }
        if (attachedWorkIssuanceUnits > 0n) {
          genericState.supply.set(
            WORK_AMO_V5_INCB_TOKEN_ID,
            (genericState.supply.get(
              WORK_AMO_V5_INCB_TOKEN_ID,
            ) ?? 0n) + attachedWorkIssuanceUnits,
          );
        }
        derived.push({
          amount: attachedWorkIssuanceUnits.toString(),
          ...(q16Send
            ? {
                attachedWorkAmountDecimals:
                  WORK_SUBATOM_DECIMALS,
                attachedWorkAmountPrecisionModel:
                  WORK_PRECISION_V2_MODEL,
                attachedWorkAmountStorageModel:
                  WORK_SUBATOM_PROJECTION_MODEL,
                attachedWorkAmountSubatoms:
                  amountAtoms.toString(),
                attachedWorkAmountUnitScale:
                  WORK_SUBATOM_UNIT_SCALE_TEXT,
                attachedWorkAmountVersion: "send3",
              }
            : {
                attachedWorkAmountAtoms:
                  amountAtoms.toString(),
              }),
          attachedWorkIssuanceUnits:
            attachedWorkIssuanceUnits.toString(),
          attachedWorkLiveValueAtSendQ8:
            attachedWorkLiveValueAtSendQ8.toString(),
          attachmentAppliedAtPosition: record.position,
          chargesTransactionFee: false,
          claimsEconomicOutputs: false,
          economicDelta: false,
          kind: "token-mint",
          matchedBondRecipientVouts,
          parentPosition: record.position,
          rawCandidate: false,
          recipientAddress: send.recipientAddress,
          tokenId: WORK_AMO_V5_INCB_TOKEN_ID,
          workSendPosition: send.position,
        });
      }
    }
  }
  const stateDelta = normalizeStateDelta({
    baseContributions: [{
      field: parsed.contributionField,
      value: total.toString(),
    }],
    economicOutputs: payments.map((payment) => ({
      address: payment.address,
      attributedSats: payment.amountSats,
      outputSats: payment.amountSats,
      role: "pwm-recipient",
      vout: payment.vout,
    })),
  });
  return {
    claimed,
    derived,
    genericState,
    output: {
      classification: parsed,
      recipients: payments,
    },
    parsed,
    reasonCode: "",
    semanticKind: parsed.kind,
    stateDelta,
    valid: true,
  };
}

function transactionTimeMs(record) {
  const candidate = record?.canonicalBlockTimeMs;
  return Number.isSafeInteger(candidate) && candidate >= 0
    ? candidate
    : Number.NaN;
}

function authorizationExpiredForRecord(authorization, record) {
  const expiresAt = String(authorization?.expiresAt ?? "");
  if (!expiresAt) {
    return false;
  }
  const expiresAtMs = workAmoV5CanonicalExpiryMs(expiresAt);
  const eventTimeMs = transactionTimeMs(record);
  return (
    !Number.isSafeInteger(expiresAtMs) ||
    !Number.isSafeInteger(eventTimeMs) ||
    eventTimeMs > expiresAtMs
  );
}

function setIdListing(state, listingId, listing) {
  const prior = state.listings.get(listingId);
  if (prior) {
    const priorIds = new Set(
      state.listingIdsById.get(prior.id) ?? [],
    );
    priorIds.delete(listingId);
    if (priorIds.size === 0) {
      state.listingIdsById.delete(prior.id);
    } else {
      state.listingIdsById.set(prior.id, priorIds);
    }
  }
  state.listings.set(listingId, listing);
  const listingIds = new Set(
    state.listingIdsById.get(listing.id) ?? [],
  );
  listingIds.add(listingId);
  state.listingIdsById.set(listing.id, listingIds);
}

function deleteIdListing(state, listingId) {
  const prior = state.listings.get(listingId);
  if (!prior) {
    return false;
  }
  state.listings.delete(listingId);
  const listingIds = new Set(
    state.listingIdsById.get(prior.id) ?? [],
  );
  listingIds.delete(listingId);
  if (listingIds.size === 0) {
    state.listingIdsById.delete(prior.id);
  } else {
    state.listingIdsById.set(prior.id, listingIds);
  }
  return true;
}

function invalidateIdListingsFor(state, id) {
  for (const listingId of state.listingIdsById.get(id) ?? []) {
    deleteIdListing(state, listingId);
  }
}

function evaluatePwid(record, context) {
  const parsed = parseWorkAmoV5RawPwidRecord(record.message);
  if (!parsed) {
    return invalidOutcome(
      "work-amo-v5-raw-pwid-invalid",
      null,
      "protocol-event-invalid",
    );
  }
  const idState = cloneIdState(context.idState);
  const inputs = inputAddresses(record);
  const marketplace = [
    "id-list",
    "id-seal",
    "id-delist",
    "id-buy",
  ].includes(parsed.kind);
  const requiredSats =
    parsed.kind === "id-register" ? 1_000 : 546;
  const claimed = claimedForTx(context.claimedByTxid, record.txid);
  const registry = aggregateClaim(record, claimed, {
    address: WORK_AMO_V5_ID_REGISTRY_ADDRESS,
    requireBeforeProtocol: true,
    requiredSats,
    role: "pwid-registry",
  });
  if (!registry) {
    return invalidOutcome(
      "work-amo-v5-raw-pwid-payment-invalid",
      parsed,
      parsed.kind,
    );
  }
  let listing = null;
  let sellerOutput = null;
  let output = null;
  const derived = [];
  if (parsed.kind === "id-register") {
    // The state is read back by name, so a name must be its own normal form.
    if (normalizedId(parsed.id) !== parsed.id) {
      return invalidOutcome(
        "work-amo-v5-raw-pwid-invalid",
        parsed,
        parsed.kind,
      );
    }
    if (idState.records.has(parsed.id)) {
      return invalidOutcome(
        "work-amo-v5-id-registration-conflict",
        parsed,
        parsed.kind,
      );
    }
    idState.records.set(parsed.id, {
      id: parsed.id,
      ownerAddress: parsed.ownerAddress,
      pgpKey: parsed.pgpKey ?? "",
      receiveAddress: parsed.receiveAddress,
    });
  } else if (parsed.kind === "id-update") {
    const current = idState.records.get(parsed.id);
    if (!current || !inputs.includes(current.ownerAddress)) {
      return invalidOutcome(
        "work-amo-v5-id-update-owner-invalid",
        parsed,
        parsed.kind,
      );
    }
    idState.records.set(parsed.id, {
      ...current,
      receiveAddress: parsed.receiveAddress,
    });
  } else if (parsed.kind === "id-transfer") {
    const current = idState.records.get(parsed.id);
    if (!current || !inputs.includes(current.ownerAddress)) {
      return invalidOutcome(
        "work-amo-v5-id-transfer-owner-invalid",
        parsed,
        parsed.kind,
      );
    }
    idState.records.set(parsed.id, {
      ...current,
      ownerAddress: parsed.ownerAddress,
      receiveAddress: parsed.receiveAddress,
    });
    invalidateIdListingsFor(idState, parsed.id);
  } else if (parsed.kind === "id-list") {
    const authorization = parsed.saleAuthorization;
    const current = idState.records.get(authorization.id);
    const anchor = claimExactOutput(
      record,
      claimed,
      authorization.anchorVout,
    );
    if (
      !current ||
      current.ownerAddress !== authorization.sellerAddress ||
      !inputs.includes(current.ownerAddress) ||
      authorization.anchorTxid ||
      authorization.anchorSignature ||
      authorizationExpiredForRecord(authorization, record) ||
      !anchor ||
      anchor.amountSats !== authorization.anchorValueSats ||
      anchor.scriptPubKeyHex !== authorization.anchorScriptPubKey ||
      idState.listings.has(record.txid)
    ) {
      return invalidOutcome(
        "work-amo-v5-id-listing-state-invalid",
        parsed,
        parsed.kind,
      );
    }
    listing = {
      id: authorization.id,
      listingId: record.txid,
      priceSats: BigInt(authorization.priceSats),
      saleAuthorization: authorization,
      sellerAddress: authorization.sellerAddress,
    };
    setIdListing(idState, record.txid, listing);
    output = { listing };
  } else {
    listing = idState.listings.get(parsed.listingId);
    const current = listing
      ? idState.records.get(listing.id)
      : null;
    if (
      !listing ||
      !current ||
      current.ownerAddress !== listing.sellerAddress
    ) {
      return invalidOutcome(
        "work-amo-v5-id-listing-unavailable",
        parsed,
        parsed.kind,
      );
    }
    const authorization = listing.saleAuthorization;
    if (parsed.kind === "id-seal") {
      const signed = parsed.saleAuthorization;
      const signature = validateWorkAmoV5SaleTicketSignature({
        authorization: signed,
        listingId: listing.listingId,
        network: "livenet",
        unitPriceSats: listing.priceSats.toString(),
      });
      if (
        !inputs.includes(current.ownerAddress) ||
        !workAmoV5IdSaleAuthorizationsMatch(
          signed,
          authorization,
        ) ||
        signed.anchorTxid !== listing.listingId ||
        signature.valid !== true
      ) {
        return invalidOutcome(
          "work-amo-v5-id-seal-invalid",
          parsed,
          parsed.kind,
        );
      }
      listing = {
        ...listing,
        saleAuthorization: signed,
      };
      setIdListing(idState, listing.listingId, listing);
      output = { listing };
    } else if (parsed.kind === "id-delist") {
      if (
        !inputs.includes(current.ownerAddress) ||
        !transactionSpends(
          record,
          listing.listingId,
          authorization.anchorVout,
        )
      ) {
        return invalidOutcome(
          "work-amo-v5-id-delist-invalid",
          parsed,
          parsed.kind,
        );
      }
      deleteIdListing(idState, listing.listingId);
      output = { closedListing: listing };
    } else if (parsed.kind === "id-buy") {
      const signature = validateWorkAmoV5SaleTicketSignature({
        authorization,
        listingId: listing.listingId,
        network: "livenet",
        unitPriceSats: listing.priceSats.toString(),
      });
      sellerOutput = smallestSingleClaim(record, claimed, {
        address: listing.sellerAddress,
        attributedSats: listing.priceSats.toString(),
        requireBeforeProtocol: true,
        requiredSats:
          listing.priceSats + BigInt(authorization.anchorValueSats),
        role: "pwid-seller",
      });
      if (
        signature.valid !== true ||
        !inputs.includes(parsed.ownerAddress) ||
        !transactionSpends(
          record,
          listing.listingId,
          authorization.anchorVout,
        ) ||
        !sellerOutput ||
        authorizationExpiredForRecord(authorization, record) ||
        (authorization.buyerAddress &&
          authorization.buyerAddress !== parsed.ownerAddress) ||
        (authorization.receiveAddress &&
          authorization.receiveAddress !== parsed.receiveAddress)
      ) {
        return invalidOutcome(
          "work-amo-v5-id-buy-invalid",
          parsed,
          parsed.kind,
        );
      }
      idState.records.set(listing.id, {
        ...current,
        ownerAddress: parsed.ownerAddress,
        receiveAddress: parsed.receiveAddress,
      });
      invalidateIdListingsFor(idState, listing.id);
      output = {
        listing,
        ownerAddress: parsed.ownerAddress,
        receiveAddress: parsed.receiveAddress,
      };
      derived.push({
        closedListing: listing,
        kind: "id-listing-closed",
        listingId: listing.listingId,
        protocol: "pwid1",
      });
    }
  }
  const baseContributions = [
    ...(parsed.kind === "id-register"
      ? [
          { field: "powids", value: "1" },
          {
            field: "computerEventFlowSats",
            value: String(requiredSats),
          },
        ]
      : marketplace
        ? [{
            field: "idMarketplaceFeeSats",
            value: String(requiredSats),
          }]
        : [{
            field: "computerEventFlowSats",
            value: String(requiredSats),
          }]),
    ...(parsed.kind === "id-buy" && listing.priceSats > 0n
      ? [{
          field: "idMarketplaceVolumeSats",
          value: listing.priceSats.toString(),
        }]
      : []),
  ];
  return {
    claimed,
    derived,
    idState,
    output,
    parsed,
    reasonCode: "",
    semanticKind: parsed.kind,
    stateDelta: normalizeStateDelta({
      baseContributions,
      economicOutputs: [
        ...registry.outputs,
        ...(sellerOutput && listing.priceSats > 0n
          ? [sellerOutput.output]
          : []),
      ],
    }),
    valid: true,
  };
}

function evaluatePwdns(record, context) {
  const parsed = parseWorkAmoV5RawPwdnsRecord(record.message);
  if (!parsed) {
    return invalidOutcome(
      "work-amo-v5-raw-pwdns-invalid",
      null,
      "protocol-event-invalid",
    );
  }
  if (parsed.kind.startsWith("dns-subdomain-")) {
    const authorAddress = dnsSubdomainSelfSendAuthor({
      txid: record.txid,
      protocolVout: record.position.protocolVout,
      recordOrdinal: record.position.recordOrdinal,
      ...transactionRead(record, "subdomainEvidence", () => ({
        subdomainCarrierCount: canonicalRawProtocolRecordSetFromTransaction(record.tx)
          .records.filter((candidate) =>
            candidate.protocol === "pwdns1" &&
            candidate.rawRecordParts?.some((part) =>
              String(part.payloadHex ?? "").startsWith(Buffer.from(DNS_SUBDOMAIN_PREFIX).toString("hex")))).length,
        inputAddresses: (record.tx?.vin ?? []).map((input) =>
          outputAddress(input?.prevout) || null),
        hasCoinbaseInput: (record.tx?.vin ?? []).some((input) =>
          typeof input?.coinbase === "string" || input?.is_coinbase === true),
        outputs: rawOutputs(record).map((output) => ({
          vout: output.vout,
          address: output.address,
          valueSats: String(output.amountSats),
        })),
      })),
    }, { validateAddress: isWorkAmoV5LivenetAddress });
    if (!DNS_SUBDOMAIN_ACTIVATION_HEIGHT ||
        record.position.blockHeight < DNS_SUBDOMAIN_ACTIVATION_HEIGHT ||
        !authorAddress) {
      return invalidOutcome(
        "dns-subdomain-carrier-not-admitted", parsed, parsed.kind,
      );
    }
    // Root ownership and epoch validity are resolved by the complete DNS
    // projection. A child carrier adds no WORK economics or registry fee.
    return {
      chargesTransactionFee: false,
      derived: [],
      output: { ...parsed, authorAddress },
      parsed,
      reasonCode: "",
      semanticKind: parsed.kind,
      stateDelta: emptyStateDelta(),
      valid: true,
    };
  }
  const inputs = inputAddresses(record);
  const requiredSats =
    parsed.kind === "dns-register" ? 1_000 : 546;
  const claimed = claimedForTx(context.claimedByTxid, record.txid);
  const registry = aggregateClaim(record, claimed, {
    address: WORK_AMO_V5_DNS_REGISTRY_ADDRESS,
    requireBeforeProtocol: true,
    requiredSats,
    role: "pwdns-registry",
  });
  if (!registry) {
    return invalidOutcome(
      "work-amo-v5-raw-pwdns-payment-invalid",
      parsed,
      parsed.kind,
    );
  }

  let listing = null;
  let output = null;
  if (parsed.kind === "dns-list") {
    const authorization = parsed.saleAuthorization;
    const anchor = claimExactOutput(
      record,
      claimed,
      authorization.anchorVout,
    );
    if (
      !inputs.includes(authorization.sellerAddress) ||
      authorization.anchorTxid ||
      authorization.anchorSignature ||
      authorizationExpiredForRecord(authorization, record) ||
      !anchor ||
      anchor.amountSats !== authorization.anchorValueSats ||
      anchor.scriptPubKeyHex !== authorization.anchorScriptPubKey
    ) {
      return invalidOutcome(
        "work-amo-v5-dns-listing-state-invalid",
        parsed,
        parsed.kind,
      );
    }
    listing = {
      id: authorization.id,
      listingId: record.txid,
      priceSats: BigInt(authorization.priceSats),
      saleAuthorization: authorization,
      sellerAddress: authorization.sellerAddress,
    };
    output = { listing };
  } else if (parsed.kind === "dns-seal") {
    const signed = parsed.saleAuthorization;
    const unsigned = {
      ...signed,
      anchorSignature: "",
      anchorTxid: "",
      signature: "",
    };
    const signature = validateWorkAmoV5SaleTicketSignature({
      authorization: signed,
      listingId: parsed.listingId,
      network: "livenet",
      unitPriceSats: signed.priceSats.toString(),
    });
    if (
      !inputs.includes(signed.sellerAddress) ||
      !workAmoV5DnsSaleAuthorizationsMatch(signed, unsigned) ||
      signed.anchorTxid !== parsed.listingId ||
      signature.valid !== true
    ) {
      return invalidOutcome(
        "work-amo-v5-dns-seal-invalid",
        parsed,
        parsed.kind,
      );
    }
    listing = {
      id: signed.id,
      listingId: parsed.listingId,
      priceSats: BigInt(signed.priceSats),
      saleAuthorization: signed,
      sellerAddress: signed.sellerAddress,
    };
    output = { listing };
  } else if (parsed.kind === "dns-buy") {
    if (!inputs.includes(parsed.ownerAddress)) {
      return invalidOutcome(
        "work-amo-v5-dns-buy-invalid",
        parsed,
        parsed.kind,
      );
    }
    output = {
      listingId: parsed.listingId,
      ownerAddress: parsed.ownerAddress,
      receiveAddress: parsed.receiveAddress,
    };
  } else if (parsed.kind === "dns-delist") {
    output = { listingId: parsed.listingId };
  } else {
    output = {
      id: parsed.id,
      ownerAddress: parsed.ownerAddress,
      receiveAddress: parsed.receiveAddress,
    };
  }

  return {
    chargesTransactionFee: false,
    claimed,
    derived: [],
    output,
    parsed,
    reasonCode: "",
    semanticKind: parsed.kind,
    stateDelta: normalizeStateDelta({
      economicOutputs: registry.outputs,
    }),
    valid: true,
  };
}

function genericSemanticKind(kind) {
  return {
    buy: "token-sale",
    create: "token-create",
    delist: "token-listing-closed",
    list: "token-listing",
    mint: "token-mint",
    seal: "token-listing-sealed",
    send: "token-transfer",
  }[kind] ?? "token-event-invalid";
}

function evaluateGenericPwt(record, context, parsed) {
  const genericState = cloneGenericState(context.genericState);
  const derived = [];
  const inputs = inputAddresses(record);
  const senderAddress = inputs[0] ?? "";
  if (!isWorkAmoV5LivenetAddress(senderAddress)) {
    return invalidOutcome(
      "work-amo-v5-generic-token-state-unavailable",
      parsed,
      genericSemanticKind(parsed.kind),
    );
  }
  const claimed = claimedForTx(context.claimedByTxid, record.txid);
  let definition = null;
  let listing = null;
  let tokenId = normalizedTxid(
    parsed.tokenId ?? parsed.saleAuthorization?.tokenId,
  );
  let registryAddress = "";
  let requiredSats = WORK_AMO_V5_MIN_PAYMENT_SATS;
  if (parsed.kind === "create") {
    tokenId = record.txid;
    registryAddress = WORK_AMO_V5_TOKEN_INDEX_ADDRESS;
  } else if (["buy", "delist"].includes(parsed.kind)) {
    listing = genericState.listings.get(parsed.listingId);
    tokenId = listing?.tokenId ?? tokenId;
    definition = genericState.definitions.get(tokenId);
    registryAddress = definition?.registryAddress ?? "";
  } else {
    definition = genericState.definitions.get(tokenId);
    registryAddress = definition?.registryAddress ?? "";
    if (parsed.kind === "mint") {
      requiredSats = definition
        ? BigInt(definition.mintPriceSats)
        : 0n;
    }
  }
  const registry = aggregateClaim(record, claimed, {
    address: registryAddress,
    requireBeforeProtocol: true,
    requiredSats,
    role:
      parsed.kind === "create"
        ? "pwt-index-registry"
        : "pwt-token-registry",
  });
  if (!registry) {
    return invalidOutcome(
      "work-amo-v5-generic-registry-payment-unavailable",
      parsed,
      genericSemanticKind(parsed.kind),
    );
  }
  const baseContributions = [];
  let sellerOutput = null;
  let output = null;
  if (parsed.kind === "create") {
    const created = normalizeDefinition({
      ...parsed,
      tokenId,
    });
    if (
      !created ||
      genericState.definitions.has(tokenId) ||
      WORK_AMO_V5_RESERVED_TOKEN_IDS.has(tokenId) ||
      ["WORK", "POWB", "INCB"].includes(created.ticker)
    ) {
      return invalidOutcome(
        "work-amo-v5-generic-create-invalid",
        parsed,
        genericSemanticKind(parsed.kind),
      );
    }
    genericState.definitions.set(tokenId, created);
    genericState.supply.set(tokenId, 0n);
    baseContributions.push({
      field: "tokenCreationFlowSats",
      value: String(WORK_AMO_V5_MIN_PAYMENT_SATS),
    });
    output = { definition: created };
  } else if (parsed.kind === "mint") {
    const amount = BigInt(exactUnsignedText(parsed.amount, {
      positive: true,
    }) || "0");
    const supply = genericState.supply.get(tokenId) ?? 0n;
    if (
      !definition ||
      WORK_AMO_V5_RESERVED_TOKEN_IDS.has(tokenId) ||
      amount !== BigInt(definition.mintAmount) ||
      (definition.maxSupply !== null &&
        supply + amount > BigInt(definition.maxSupply)) ||
      !adjustGenericBalance(
        genericState,
        tokenId,
        senderAddress,
        amount,
      )
    ) {
      return invalidOutcome(
        "work-amo-v5-generic-mint-invalid",
        parsed,
        genericSemanticKind(parsed.kind),
      );
    }
    genericState.supply.set(tokenId, supply + amount);
    baseContributions.push({
      field: "tokenMintFlowSats",
      value: definition.mintPriceSats,
    });
    output = {
      amount: amount.toString(),
      recipientAddress: senderAddress,
      tokenId,
    };
  } else if (parsed.kind === "send") {
    const amount = BigInt(exactUnsignedText(parsed.amount, {
      positive: true,
    }) || "0");
    if (
      !definition ||
      amount <= 0n ||
      !isWorkAmoV5LivenetAddress(parsed.recipientAddress) ||
      genericSpendable(
        genericState,
        tokenId,
        senderAddress,
      ) < amount ||
      !adjustGenericBalance(
        genericState,
        tokenId,
        senderAddress,
        -amount,
      ) ||
      !adjustGenericBalance(
        genericState,
        tokenId,
        parsed.recipientAddress,
        amount,
      )
    ) {
      return invalidOutcome(
        "work-amo-v5-generic-transfer-invalid",
        parsed,
        genericSemanticKind(parsed.kind),
      );
    }
    baseContributions.push({
      field: "tokenTransferFlowSats",
      value: String(WORK_AMO_V5_MIN_PAYMENT_SATS),
    });
    output = {
      amount: amount.toString(),
      recipientAddress: parsed.recipientAddress,
      senderAddress,
      tokenId,
    };
  } else if (parsed.kind === "list") {
    const authorization = parseWorkAmoV5GenericSaleAuthorization(
      parsed.saleAuthorization,
    );
    const amount = authorization
      ? BigInt(authorization.amount)
      : 0n;
    const anchor = authorization
      ? claimExactOutput(record, claimed, authorization.anchorVout)
      : null;
    if (
      !authorization ||
      !definition ||
      authorization.tokenId !== tokenId ||
      authorization.ticker !== definition.ticker ||
      authorization.registryAddress !== definition.registryAddress ||
      authorization.sellerAddress !== senderAddress ||
      genericState.listings.has(record.txid) ||
      genericSpendable(genericState, tokenId, senderAddress) < amount ||
      authorizationExpiredForRecord(authorization, record) ||
      !anchor ||
      anchor.amountSats !== authorization.anchorValueSats ||
      anchor.scriptPubKeyHex !== authorization.anchorScriptPubKey
    ) {
      return invalidOutcome(
        "work-amo-v5-generic-list-invalid",
        parsed,
        genericSemanticKind(parsed.kind),
      );
    }
    listing = {
      amount,
      listingId: record.txid,
      priceSats: BigInt(authorization.priceSats),
      saleAuthorization: authorization,
      sellerAddress: senderAddress,
      tokenId,
    };
    setGenericListing(genericState, record.txid, listing);
    baseContributions.push({
      field: "tokenMarketplaceFeeSats",
      value: String(WORK_AMO_V5_MIN_PAYMENT_SATS),
    });
    output = { listing };
  } else {
    listing ??= genericState.listings.get(parsed.listingId);
    definition ??= genericState.definitions.get(listing?.tokenId);
    tokenId = listing?.tokenId ?? "";
    if (!listing || !definition) {
      return invalidOutcome(
        "work-amo-v5-generic-listing-unavailable",
        parsed,
        genericSemanticKind(parsed.kind),
      );
    }
    if (parsed.kind === "seal") {
      const authorization = parseWorkAmoV5GenericSaleAuthorization(
        parsed.saleAuthorization,
      );
      const signature = authorization
        ? validateWorkAmoV5SaleTicketSignature({
            authorization,
            listingId: listing.listingId,
            network: "livenet",
            unitPriceSats: listing.priceSats.toString(),
          })
        : { valid: false };
      if (
        listing.sellerAddress !== senderAddress ||
        !authorization ||
        !workAmoV5GenericSaleAuthorizationsMatch(
          authorization,
          listing.saleAuthorization,
        ) ||
        authorization.anchorTxid !== listing.listingId ||
        signature.valid !== true
      ) {
        return invalidOutcome(
          "work-amo-v5-generic-seal-invalid",
          parsed,
          genericSemanticKind(parsed.kind),
        );
      }
      listing = {
        ...listing,
        saleAuthorization: authorization,
      };
      setGenericListing(genericState, listing.listingId, listing);
      output = { listing };
    } else if (parsed.kind === "delist") {
      if (
        listing.sellerAddress !== senderAddress ||
        !transactionSpends(
          record,
          listing.listingId,
          listing.saleAuthorization.anchorVout,
        )
      ) {
        return invalidOutcome(
          "work-amo-v5-generic-delist-invalid",
          parsed,
          genericSemanticKind(parsed.kind),
        );
      }
      deleteGenericListing(genericState, listing.listingId);
      output = { closedListing: listing };
    } else if (parsed.kind === "buy") {
      const authorization =
        parsed.saleAuthorization == null
          ? listing.saleAuthorization
          : parseWorkAmoV5GenericSaleAuthorization(
              parsed.saleAuthorization,
            );
      const signature = validateWorkAmoV5SaleTicketSignature({
        authorization,
        listingId: listing.listingId,
        network: "livenet",
        unitPriceSats: listing.priceSats.toString(),
      });
      sellerOutput = smallestSingleClaim(record, claimed, {
        address: listing.sellerAddress,
        attributedSats: listing.priceSats.toString(),
        requireBeforeProtocol: true,
        requiredSats:
          listing.priceSats +
          BigInt(
            authorization?.anchorValueSats ??
              WORK_AMO_V5_LISTING_ANCHOR_VALUE_SATS,
          ),
        role: "pwt-seller",
      });
      if (
        !inputs.includes(parsed.buyerAddress) ||
        !authorization ||
        signature.valid !== true ||
        (parsed.saleAuthorization &&
          !workAmoV5GenericSaleAuthorizationsMatch(
            authorization,
            listing.saleAuthorization,
          )) ||
        (listing.saleAuthorization.buyerAddress &&
          listing.saleAuthorization.buyerAddress !== parsed.buyerAddress) ||
        authorizationExpiredForRecord(
          listing.saleAuthorization,
          record,
        ) ||
        !transactionSpends(
          record,
          listing.listingId,
          listing.saleAuthorization.anchorVout,
        ) ||
        !sellerOutput ||
        genericBalance(
          genericState,
          tokenId,
          listing.sellerAddress,
        ) < listing.amount ||
        !adjustGenericBalance(
          genericState,
          tokenId,
          listing.sellerAddress,
          -listing.amount,
        ) ||
        !adjustGenericBalance(
          genericState,
          tokenId,
          parsed.buyerAddress,
          listing.amount,
        )
      ) {
        return invalidOutcome(
          "work-amo-v5-generic-buy-invalid",
          parsed,
          genericSemanticKind(parsed.kind),
        );
      }
      deleteGenericListing(genericState, listing.listingId);
      baseContributions.push({
        field: "tokenSaleVolumeSats",
        value: listing.priceSats.toString(),
      });
      output = {
        buyerAddress: parsed.buyerAddress,
        listing,
      };
      derived.push({
        closedListing: listing,
        kind: "token-listing-closed",
        listingId: listing.listingId,
        tokenId,
      });
    } else {
      return invalidOutcome(
        "work-amo-v5-generic-action-unsupported",
        parsed,
        genericSemanticKind(parsed.kind),
      );
    }
    baseContributions.push({
      field: "tokenMarketplaceFeeSats",
      value: String(WORK_AMO_V5_MIN_PAYMENT_SATS),
    });
  }
  return {
    claimed,
    derived,
    genericState,
    output,
    parsed,
    reasonCode: "",
    semanticKind: genericSemanticKind(parsed.kind),
    stateDelta: normalizeStateDelta({
      baseContributions,
      economicOutputs: [
        ...registry.outputs,
        ...(sellerOutput ? [sellerOutput.output] : []),
      ],
    }),
    valid: true,
  };
}

function workAuthorizationsMatch(left, right) {
  const v8 =
    left?.version === WORK_AMO_V8_AUTH_VERSION ||
    right?.version === WORK_AMO_V8_AUTH_VERSION;
  if (v8) {
    if (
      left?.version !== WORK_AMO_V8_AUTH_VERSION ||
      right?.version !== WORK_AMO_V8_AUTH_VERSION
    ) {
      return false;
    }
    const leftValidation =
      validateWorkAmoV8StaticAuthorization(left);
    const rightValidation =
      validateWorkAmoV8StaticAuthorization(right);
    if (!leftValidation.valid || !rightValidation.valid) {
      return false;
    }
    return [
      "amountModel",
      "anchorScriptPubKey",
      "anchorSigHashType",
      "anchorType",
      "anchorValueSats",
      "anchorVout",
      "bondTransitionModel",
      "buyerAddress",
      "expiresAt",
      "network",
      "nonce",
      "registryAddress",
      "sellerAddress",
      "sellerPublicKey",
      "stateOrderModel",
      "ticker",
      "tokenId",
      "unitFaceProofs",
      "unitModel",
      "unitWorkOracleModel",
      "version",
    ].every(
      (field) =>
        leftValidation.authorization[field] ===
        rightValidation.authorization[field],
    );
  }
  const v6 =
    left?.version === WORK_AMO_V6_AUTH_VERSION ||
    right?.version === WORK_AMO_V6_AUTH_VERSION;
  if (v6) {
    if (
      left?.version !== WORK_AMO_V6_AUTH_VERSION ||
      right?.version !== WORK_AMO_V6_AUTH_VERSION
    ) {
      return false;
    }
    const leftValidation = validateWorkAmoV6StaticAuthorization(
      left,
    );
    const rightValidation = validateWorkAmoV6StaticAuthorization(
      right,
    );
    if (!leftValidation.valid || !rightValidation.valid) {
      return false;
    }
    return [
      "amountModel",
      "anchorScriptPubKey",
      "anchorSigHashType",
      "anchorType",
      "anchorValueSats",
      "anchorVout",
      "bondTransitionModel",
      "buyerAddress",
      "expiresAt",
      "network",
      "nonce",
      "registryAddress",
      "sellerAddress",
      "sellerPublicKey",
      "stateOrderModel",
      "ticker",
      "tokenId",
      "unitFaceProofs",
      "unitModel",
      "unitWorkOracleModel",
      "version",
    ].every(
      (field) =>
        leftValidation.authorization[field] ===
        rightValidation.authorization[field],
    );
  }
  const leftValidation = validateWorkAmoV5StaticAuthorization(left);
  const rightValidation = validateWorkAmoV5StaticAuthorization(right);
  if (!leftValidation.valid || !rightValidation.valid) {
    return false;
  }
  return [
    "anchorScriptPubKey",
    "anchorSigHashType",
    "anchorType",
    "anchorValueSats",
    "anchorVout",
    "buyerAddress",
    "expiresAt",
    "network",
    "nonce",
    "registryAddress",
    "sellerAddress",
    "sellerPublicKey",
    "ticker",
    "tokenId",
    "unitFaceUsdCents",
    "version",
  ].every(
    (field) =>
      leftValidation.authorization[field] ===
      rightValidation.authorization[field],
  );
}

function listingPosition(listing) {
  const terms = listing?.frozenTerms ?? {};
  const authorizationVersion = String(
    listing?.saleAuthorization?.version ??
      terms.authorizationVersion ??
      terms.version ??
      "",
  ).trim();
  const rawRecordOrdinal = terms.listingRecordOrdinal;
  const recordOrdinal =
    rawRecordOrdinal !== undefined &&
    rawRecordOrdinal !== null &&
    rawRecordOrdinal !== ""
      ? Number(rawRecordOrdinal)
      : authorizationVersion === WORK_AMO_V4_AUTH_VERSION
        ? 0
        : Number.NaN;
  return (
    normalizeWorkAmoCanonicalPosition({
      blockHash: terms.listingBlockHash,
      blockHeight: Number(terms.listingBlockHeight),
      blockTransactionIndex: Number(terms.listingBlockIndex),
      protocolVout: Number(terms.listingProtocolVout),
      recordOrdinal,
    }) ??
    normalizeWorkAmoCanonicalPosition(listing?.listingPosition) ??
    normalizeWorkAmoCanonicalPosition(listing)
  );
}

function workAmoV8ListingSubatoms(listing) {
  const candidates = [
    listing?.amountSubatoms,
    listing?.frozenTerms?.unitAmountSubatoms,
    listing?.unitAmountSubatoms,
    listing?.amountAtoms,
  ];
  const normalized = new Set();
  for (const candidate of candidates) {
    const text = String(candidate ?? "").trim();
    if (
      INTEGER_PATTERN.test(text) &&
      BigInt(text) > 0n &&
      BigInt(text) <= WORK_AMO_V8_MAX_SUPPLY_SUBATOMS
    ) {
      normalized.add(BigInt(text).toString());
    }
  }
  if (normalized.size === 1) {
    return [...normalized][0];
  }
  if (normalized.size > 1) {
    return "";
  }
  try {
    return parseWorkAmountToSubatoms(listing?.amount, {
      maxSubatoms: WORK_AMO_V8_MAX_SUPPLY_SUBATOMS.toString(),
    });
  } catch {
    return "";
  }
}

function workMarketplaceDelta(kind, listing, record, registryOutputs) {
  const stateDelta = {
    baseContributions: [{
      field: "tokenMarketplaceFeeSats",
      value: String(WORK_AMO_V5_MIN_PAYMENT_SATS),
    }],
    creditFixedSats: String(WORK_AMO_V5_MIN_PAYMENT_SATS),
    economicOutputs: registryOutputs,
  };
  if (kind === "buy") {
    stateDelta.baseContributions.push({
      field: "tokenSaleVolumeSats",
      value: listing.priceSats.toString(),
    });
    stateDelta.creditFixedSats = (
      BigInt(stateDelta.creditFixedSats) + listing.priceSats
    ).toString();
    stateDelta.movement = {
      ...(listing.amountStorageModel ===
      WORK_SUBATOM_PROJECTION_MODEL
        ? {
            amountStorageModel:
              WORK_SUBATOM_PROJECTION_MODEL,
            amountSubatoms: listing.amountAtoms.toString(),
          }
        : {
            amountAtoms: listing.amountAtoms.toString(),
          }),
      identity: `sale:${record.txid}:${record.position.protocolVout}:${record.position.recordOrdinal}`,
    };
  }
  return stateDelta;
}

function evaluateWorkPwt(record, context, parsed) {
  const workState = cloneWorkState(context.workState);
  const q16 =
    workState.amountStorageModel ===
      WORK_SUBATOM_PROJECTION_MODEL;
  const v7ActivationHeight = exactSafeInteger(
    context.workAmoV8?.activationHeight,
    { positive: true },
  );
  const v7Active =
    v7ActivationHeight !== null &&
    record.position.blockHeight >= v7ActivationHeight;
  const inputs = inputAddresses(record);
  const senderAddress = inputs[0] ?? "";
  const claimed = claimedForTx(context.claimedByTxid, record.txid);
  const requiredSats =
    parsed.kind === "mint"
      ? WORK_AMO_V5_WORK_MINT_PAYMENT_SATS
      : WORK_AMO_V5_MIN_PAYMENT_SATS;
  const aggregateGroup =
    parsed.kind === "send" &&
    ["send2", "send3"].includes(parsed.amountVersion)
      ? context.workAggregateRegistryGroupsByTxid.get(
          record.txid,
        )
      : null;
  const registry = aggregateGroup
    ? aggregateWorkRegistryClaim(
        record,
        claimed,
        aggregateGroup,
        {
          attributedSats: requiredSats,
          role: "pwt-token-registry",
        },
      )
    : singleRegistryClaim(record, claimed, {
        address: WORK_AMO_V5_DECLARATION_REGISTRY_ADDRESS,
        attributedSats: requiredSats,
        requireBeforeProtocol: true,
        requiredSats,
        role: "pwt-token-registry",
      });
  if (!registry) {
    return invalidOutcome(
      "work-amo-v5-distinct-registry-payment-unavailable",
      parsed,
      genericSemanticKind(parsed.kind),
    );
  }
  const marketplace = ["list", "seal", "buy", "delist"].includes(
    parsed.kind,
  );
  if (
    marketplace &&
    context.protocolRecordCountsByTxid.get(
      `${record.txid}:pwt1`,
    ) !== 1
  ) {
    return invalidOutcome(
      "work-amo-v5-transaction-shape-invalid",
      parsed,
      genericSemanticKind(parsed.kind),
    );
  }
  const amountAtoms =
    parsed.kind === "mint" && q16
      ? BigInt(parsed.amount) * WORK_SUBATOM_UNIT_SCALE
      : BigInt(
          exactUnsignedText(
            q16 ? parsed.amountSubatoms : parsed.amountAtoms,
            { positive: true },
          ) || "0",
        );
  const derived = [];
  let genericState = context.genericState;
  let listing = null;
  let output = null;
  let sellerOutput = null;
  let stateDelta;
  if (parsed.kind === "mint") {
    if (
      !isWorkAmoV5LivenetAddress(senderAddress) ||
      (
        q16 &&
        parsed.payload !==
          `pwt1:mint:${WORK_TOKEN_ID}:1000`
      ) ||
      amountAtoms !==
        (q16
          ? WORK_AMO_V8_MINT_AMOUNT_SUBATOMS
          : 100_000_000_000n) ||
      workState.confirmedSupplyAtoms + amountAtoms >
        (q16
          ? WORK_AMO_V8_MAX_SUPPLY_SUBATOMS
          : WORK_AMO_V5_MAX_SUPPLY *
            WORK_AMO_V5_ATOMS_PER_WORK) ||
      !adjustWorkBalance(
        workState,
        senderAddress,
        amountAtoms,
      )
    ) {
      return invalidOutcome(
        "work-amo-v5-raw-mint-state-invalid",
        parsed,
        "token-mint",
      );
    }
    workState.confirmedSupplyAtoms += amountAtoms;
    stateDelta = {
      baseContributions: [{
        field: "tokenMintFlowSats",
        value: String(WORK_AMO_V5_WORK_MINT_PAYMENT_SATS),
      }],
      creditFixedSats: String(WORK_AMO_V5_WORK_MINT_PAYMENT_SATS),
      economicOutputs: registry.outputs,
      movement: {
        ...(q16
          ? {
              amountStorageModel:
                WORK_SUBATOM_PROJECTION_MODEL,
              amountSubatoms: amountAtoms.toString(),
            }
          : { amountAtoms: amountAtoms.toString() }),
        identity: `mint:${record.txid}:${record.position.protocolVout}:${record.position.recordOrdinal}`,
      },
    };
    output = {
      ...(q16
        ? { amountSubatoms: amountAtoms.toString() }
        : { amountAtoms: amountAtoms.toString() }),
      recipientAddress: senderAddress,
      tokenId: WORK_TOKEN_ID,
    };
  } else if (parsed.kind === "send") {
    if (
      (v7Active
        ? parsed.amountVersion !== "send3" || !q16
        : parsed.amountVersion === "send3") ||
      !isWorkAmoV5LivenetAddress(senderAddress) ||
      !isWorkAmoV5LivenetAddress(parsed.recipientAddress) ||
      amountAtoms <= 0n ||
      workSpendable(workState, senderAddress) < amountAtoms ||
      !adjustWorkBalance(workState, senderAddress, -amountAtoms) ||
      !adjustWorkBalance(
        workState,
        parsed.recipientAddress,
        amountAtoms,
      )
    ) {
      return invalidOutcome(
        "work-amo-v5-raw-transfer-state-invalid",
        parsed,
        "token-transfer",
      );
    }
    stateDelta = {
      baseContributions: [{
        field: "tokenTransferFlowSats",
        value: String(WORK_AMO_V5_MIN_PAYMENT_SATS),
      }],
      creditFixedSats: String(WORK_AMO_V5_MIN_PAYMENT_SATS),
      economicOutputs: registry.outputs,
      movement: {
        ...(q16
          ? {
              amountStorageModel:
                WORK_SUBATOM_PROJECTION_MODEL,
              amountSubatoms: amountAtoms.toString(),
            }
          : { amountAtoms: amountAtoms.toString() }),
        identity: `transfer:${record.txid}:${record.position.protocolVout}:${record.position.recordOrdinal}`,
      },
    };
    output = {
      ...(q16
        ? { amountSubatoms: amountAtoms.toString() }
        : { amountAtoms: amountAtoms.toString() }),
      recipientAddress: parsed.recipientAddress,
      senderAddress,
      tokenId: WORK_TOKEN_ID,
    };
    const parent = context.incbParentsByTxid.get(record.txid);
    if (
      parent?.recipients?.some(
        (recipient) =>
          recipient.address === parsed.recipientAddress,
      )
    ) {
      const openingNetworkValueQ8 = BigInt(
        context.blockOpeningEconomicState.networkValueQ8,
      );
      const aggregateIncrement = context.inceptionHMinusOneWitness
        ? inceptionAttachmentIncrement(amountAtoms, q16,
          (context.workSendsByTxid.get(record.txid) ?? []).filter(
            (prior) => prior.recipientAddress === parsed.recipientAddress),
          openingNetworkValueQ8) : null;
      const attachedWorkLiveValueAtSendQ8 = aggregateIncrement?.valueQ8 ??
        (amountAtoms * openingNetworkValueQ8) /
        (q16
          ? WORK_AMO_V8_MOVEMENT_DENOMINATOR
          : WORK_AMO_V5_MOVEMENT_DENOMINATOR);
      const attachedWorkIssuanceUnits = aggregateIncrement?.issuanceUnits ??
        attachedWorkLiveValueAtSendQ8 / WORK_AMO_VALUE_Q8_SCALE;
      genericState = cloneGenericState(context.genericState);
      if (
        !genericState.definitions.has(WORK_AMO_V5_INCB_TOKEN_ID) ||
        (attachedWorkIssuanceUnits > 0n &&
          !adjustGenericBalance(
            genericState,
            WORK_AMO_V5_INCB_TOKEN_ID,
            parsed.recipientAddress,
            attachedWorkIssuanceUnits,
          ))
      ) {
        return invalidOutcome(
          "work-amo-v5-incb-attachment-state-invalid",
          parsed,
          "token-transfer",
        );
      }
      if (attachedWorkIssuanceUnits > 0n) {
        genericState.supply.set(
          WORK_AMO_V5_INCB_TOKEN_ID,
          (genericState.supply.get(WORK_AMO_V5_INCB_TOKEN_ID) ?? 0n) +
            attachedWorkIssuanceUnits,
        );
      }
      const attachment = {
        amount: attachedWorkIssuanceUnits.toString(),
        ...(q16
          ? {
              attachedWorkAmountDecimals:
                WORK_SUBATOM_DECIMALS,
              attachedWorkAmountPrecisionModel:
                WORK_PRECISION_V2_MODEL,
              attachedWorkAmountSubatoms:
                amountAtoms.toString(),
              attachedWorkAmountStorageModel:
                WORK_SUBATOM_PROJECTION_MODEL,
              attachedWorkAmountUnitScale:
                WORK_SUBATOM_UNIT_SCALE_TEXT,
              attachedWorkAmountVersion: "send3",
            }
          : {
              attachedWorkAmountAtoms:
                amountAtoms.toString(),
            }),
        attachedWorkIssuanceUnits:
          attachedWorkIssuanceUnits.toString(),
        attachedWorkLiveValueAtSendQ8:
          attachedWorkLiveValueAtSendQ8.toString(),
        attachmentAppliedAtPosition: record.position,
        chargesTransactionFee: false,
        claimsEconomicOutputs: false,
        economicDelta: false,
        kind: "token-mint",
        matchedBondRecipientVouts: parent.recipients
          .filter(
            (recipient) =>
              recipient.address === parsed.recipientAddress,
          )
          .map((recipient) => recipient.vout)
          .sort((left, right) => left - right),
        parentPosition: parent.position,
        rawCandidate: false,
        recipientAddress: parsed.recipientAddress,
        tokenId: WORK_AMO_V5_INCB_TOKEN_ID,
        workSendPosition: record.position,
      };
      derived.push(attachment);
      output = { ...output, inceptionAttachment: attachment };
    }
  } else if (parsed.kind === "list") {
    const v6ActivationHeight = exactSafeInteger(
      context.workAmoV6?.activationHeight,
      { positive: true },
    );
    const v6Active =
      v6ActivationHeight !== null &&
      record.position.blockHeight >= v6ActivationHeight;
    const v6Authorization =
      parsed.saleAuthorization?.version ===
      WORK_AMO_V6_AUTH_VERSION;
    const v7Authorization =
      parsed.saleAuthorization?.version ===
      WORK_AMO_V8_AUTH_VERSION;
    const staticValidation = v7Authorization
      ? v7Active
        ? validateWorkAmoV8StaticAuthorization(
            parsed.saleAuthorization,
          )
        : {
            reasonCode: "work-amo-v8-before-activation",
            valid: false,
          }
      : v7Active
        ? {
            reasonCode: "work-amo-v8-version-required",
            valid: false,
          }
      : v6Authorization
      ? v6Active
        ? validateWorkAmoV6StaticAuthorization(
            parsed.saleAuthorization,
          )
        : {
            reasonCode: "work-amo-v6-before-activation",
            valid: false,
          }
      : v6Active
        ? {
            reasonCode: "work-amo-v6-version-required",
            valid: false,
          }
        : validateWorkAmoV5StaticAuthorization(
            parsed.saleAuthorization,
          );
    const authorization = staticValidation.authorization;
    const tier2500000 = v7Authorization &&
      authorization?.unitFaceProofs === WORK_AMO_TIER_2500000_FACE_PROOFS;
    const anchor = staticValidation.valid
      ? claimExactOutput(record, claimed, authorization.anchorVout)
      : null;
    if (
      !staticValidation.valid ||
      // Until its first eligible position this face was simply not listable.
      // Keep that exact outcome, so blocks sealed before it replay unchanged.
      (tier2500000 && !expandedLiquidityV2PositionEligible(context.expandedLiquidityV2, record.position)) ||
      authorization.sellerAddress !== senderAddress ||
      authorization.anchorTxid ||
      authorization.anchorSignature ||
      workState.listings.has(record.txid) ||
      authorizationExpiredForRecord(authorization, record) ||
      !anchor ||
      anchor.amountSats !== authorization.anchorValueSats ||
      anchor.scriptPubKeyHex !== authorization.anchorScriptPubKey
    ) {
      return invalidOutcome(
        "work-amo-v5-raw-list-authorization-invalid",
        parsed,
        "token-listing",
      );
    }
    stateDelta = workMarketplaceDelta(
      "list",
      null,
      record,
      registry.outputs,
    );
    let liquidityFeeVout = null;
    if (v7Authorization && authorization.unitFaceProofs === WORK_AMO_EXPANDED_FACE_PROOFS) {
      if (!expandedLiquidityPositionEligible(context.expandedLiquidity, record.position)) {
        return invalidOutcome("work-amo-expanded-liquidity-declaration-unavailable", parsed, "token-listing");
      }
      liquidityFeeVout = workAmoExpandedListFeeOutput(rawOutputs(record), {
        registryVout: registry.payment.registryPaymentVout, anchorVout: authorization.anchorVout,
      });
      if (liquidityFeeVout === null || !claimExactOutput(record, claimed, liquidityFeeVout)) {
        return invalidOutcome("work-amo-expanded-liquidity-fee-invalid", parsed, "token-listing");
      }
      const liquidity = String(WORK_AMO_LIQUIDITY_FEE_SATS);
      stateDelta.baseContributions.push({ field: "tokenMarketplaceFeeSats", value: liquidity });
      stateDelta.creditFixedSats = (BigInt(stateDelta.creditFixedSats) + BigInt(liquidity)).toString();
      stateDelta.economicOutputs.push({ address: WORK_AMO_LIQUIDITY_FEE_ADDRESS, vout: liquidityFeeVout,
        attributedSats: liquidity, outputSats: liquidity, role: "pwt-liquidity-fee" });
    }
    let liquidityFees = null;
    if (tier2500000) {
      liquidityFees = workAmoTierListFeeOutputs(rawOutputs(record), {
        unitFaceProofs: authorization.unitFaceProofs,
        registryVout: registry.payment.registryPaymentVout, anchorVout: authorization.anchorVout,
      });
      if (!liquidityFees?.every(fee => claimExactOutput(record, claimed, fee.vout))) {
        return invalidOutcome("work-amo-expanded-liquidity-v2-fee-invalid", parsed, "token-listing");
      }
      for (const { address, sats, vout } of liquidityFees) {
        const liquidity = String(sats);
        stateDelta.baseContributions.push({ field: "tokenMarketplaceFeeSats", value: liquidity });
        stateDelta.creditFixedSats = (BigInt(stateDelta.creditFixedSats) + BigInt(liquidity)).toString();
        stateDelta.economicOutputs.push({ address, vout, attributedSats: liquidity, outputSats: liquidity,
          role: "pwt-liquidity-fee" });
      }
    }
    const hypothetical = applyEconomicDelta(
      context.economicState,
      stateDelta,
      { runtime: context.economicRuntime },
    );
    const derivedTerms = v7Authorization
      ? deriveWorkAmoV8FrozenTerms(authorization, {
          expandedLiquidity: context.expandedLiquidity,
          expandedLiquidityV2: context.expandedLiquidityV2,
          activationHeight:
            context.workAmoV8.activationHeight,
          listingBondContributionQ8:
            hypothetical.bondContributionQ8,
          listingPosition: record.position,
          networkValueBeforeQ8:
            hypothetical.networkValueBeforeQ8,
          spendableAmountSubatoms: workSpendable(
            workState,
            authorization.sellerAddress,
          ).toString(),
        })
      : v6Authorization
      ? deriveWorkAmoV6FrozenTerms(authorization, {
          activationHeight:
            context.workAmoV6.activationHeight,
          listingBondContributionQ8:
            hypothetical.bondContributionQ8,
          listingPosition: record.position,
          networkValueBeforeQ8:
            hypothetical.networkValueBeforeQ8,
          spendableAmountAtoms: workSpendable(
            workState,
            authorization.sellerAddress,
          ).toString(),
        })
      : deriveWorkAmoV5FrozenTerms(authorization, {
          listingBondContributionQ8:
            hypothetical.bondContributionQ8,
          listingPosition: record.position,
          networkValueBeforeQ8:
            hypothetical.networkValueBeforeQ8,
          quote: context.economicState.quoteHead,
          spendableAmountAtoms: workSpendable(
            workState,
            authorization.sellerAddress,
          ).toString(),
        });
    if (!derivedTerms.valid) {
      return invalidOutcome(
        derivedTerms.reasonCode,
        parsed,
        "token-listing",
      );
    }
    listing = {
      amountStorageModel: v7Authorization
        ? WORK_SUBATOM_PROJECTION_MODEL
        : WORK_ATOMIC_PROJECTION_MODEL,
      amountAtoms: BigInt(
        v7Authorization
          ? derivedTerms.frozenTerms.unitAmountSubatoms
          : derivedTerms.frozenTerms.unitAmountAtoms,
      ),
      frozenTerms: derivedTerms.frozenTerms,
      listingId: record.txid,
      priceSats: BigInt(derivedTerms.frozenTerms.unitPriceSats),
      saleAuthorization: authorization,
      sellerAddress: authorization.sellerAddress,
    };
    setWorkListing(workState, record.txid, listing);
    output = {
      ...(liquidityFeeVout !== null ? { liquidityFeeVout, liquidityFeeSats: WORK_AMO_LIQUIDITY_FEE_SATS } : {}),
      ...(liquidityFees ? { liquidityFees } : {}),
      frozenTerms: derivedTerms.frozenTerms,
      listing,
      workAmoPricing: derivedTerms,
    };
  } else {
    listing = workState.listings.get(parsed.listingId);
    if (!listing) {
      return invalidOutcome(
        "work-amo-v5-listing-unavailable",
        parsed,
        genericSemanticKind(parsed.kind),
      );
    }
    if (
      parsed.kind === "seal" &&
      [
        WORK_AMO_V6_AUTH_VERSION,
        WORK_AMO_V8_AUTH_VERSION,
      ].includes(listing.saleAuthorization?.version) &&
      normalizedTxid(
        listing.saleAuthorization?.anchorTxid,
      ) === listing.listingId &&
      Boolean(
        String(
          listing.saleAuthorization?.anchorSignature ?? "",
        ).trim(),
      )
    ) {
      return invalidOutcome(
        "work-amo-v6-listing-already-sealed",
        parsed,
        "token-listing-sealed",
      );
    }
    const position = listingPosition(listing);
    const referencedV4 =
      parsed.kind !== "delist" &&
      listing.saleAuthorization?.version === "pwt-sale-v4";
    let authorizationReady = true;
    if (referencedV4) {
      authorizationReady = validateWorkAmoV5ReferencedAuthorization(
        parsed.saleAuthorization,
        {
          listingAuthorization: listing.saleAuthorization,
          listingFrozenTerms: listing.frozenTerms,
        },
      ).valid;
    } else if (
      parsed.kind === "seal" ||
      (parsed.kind === "buy" && parsed.saleAuthorization)
    ) {
      authorizationReady = workAuthorizationsMatch(
        parsed.saleAuthorization,
        listing.saleAuthorization,
        context,
      );
    }
    if (
      authorizationReady &&
      ["seal", "buy"].includes(parsed.kind)
    ) {
      const signature = validateWorkAmoV5SaleTicketSignature({
        authorization: parsed.saleAuthorization,
        listingId: listing.listingId,
        network: "livenet",
        unitPriceSats: listing.priceSats.toString(),
      });
      authorizationReady =
        signature.valid === true &&
        parsed.saleAuthorization?.anchorTxid === listing.listingId;
    }
    const listingVersion = String(
      listing.saleAuthorization?.version ??
        listing.frozenTerms?.version ??
        "",
    ).trim();
    const termsValidation =
      parsed.kind === "delist"
        ? { valid: true }
        : referencedV4
          ? {
              valid: workAmoCanonicalPositionPrecedes(
                position,
                record.position,
              ),
            }
          : listingVersion === WORK_AMO_V8_AUTH_VERSION
            ? validateWorkAmoV8SealOrBuyTerms({
                actionAuthorization:
                  parsed.saleAuthorization,
                actionPosition: record.position,
                activationHeight:
                  context.workAmoV8?.activationHeight,
                listingAuthorization:
                  listing.saleAuthorization,
                listingFrozenTerms: listing.frozenTerms,
                listingPosition: position,
                referencesListingFrozenTerms: true,
              })
          : listingVersion === WORK_AMO_V6_AUTH_VERSION
            ? validateWorkAmoV6SealOrBuyTerms({
                actionPosition: record.position,
                activationHeight:
                  context.workAmoV6?.activationHeight,
                listingAuthorization:
                  listing.saleAuthorization,
                listingFrozenTerms: listing.frozenTerms,
                listingPosition: position,
                referencesListingFrozenTerms: true,
              })
            : validateWorkAmoV5SealOrBuyTerms({
                actionPosition: record.position,
                listingFrozenTerms: listing.frozenTerms,
                listingPosition: position,
                referencesListingFrozenTerms: true,
              });
    if (
      !authorizationReady ||
      !termsValidation.valid ||
      (parsed.kind === "delist" &&
        (senderAddress !== listing.sellerAddress ||
          !transactionSpends(
            record,
            listing.listingId,
            WORK_AMO_V5_LISTING_ANCHOR_VOUT,
          ))) ||
      (parsed.kind === "seal" &&
        senderAddress !== listing.sellerAddress)
    ) {
      return invalidOutcome(
        "work-amo-v5-raw-market-reference-invalid",
        parsed,
        genericSemanticKind(parsed.kind),
      );
    }
    stateDelta = workMarketplaceDelta(
      parsed.kind,
      listing,
      record,
      registry.outputs,
    );
    if (parsed.kind === "buy") {
      const authorization = listing.saleAuthorization ?? {};
      sellerOutput = smallestSingleClaim(record, claimed, {
        address: listing.sellerAddress,
        attributedSats: listing.priceSats.toString(),
        requireBeforeProtocol: true,
        requiredSats:
          listing.priceSats +
          BigInt(
            listing.saleAuthorization?.anchorValueSats ??
              WORK_AMO_V5_LISTING_ANCHOR_VALUE_SATS,
          ),
        role: "pwt-seller",
      });
      if (
        !inputs.includes(parsed.buyerAddress) ||
        (authorization.buyerAddress &&
          authorization.buyerAddress !== parsed.buyerAddress) ||
        authorizationExpiredForRecord(authorization, record) ||
        !transactionSpends(
          record,
          listing.listingId,
          WORK_AMO_V5_LISTING_ANCHOR_VOUT,
        ) ||
        !sellerOutput ||
        workBalance(workState, listing.sellerAddress) <
          listing.amountAtoms ||
        !adjustWorkBalance(
          workState,
          listing.sellerAddress,
          -listing.amountAtoms,
        ) ||
        !adjustWorkBalance(
          workState,
          parsed.buyerAddress,
          listing.amountAtoms,
        )
      ) {
        return invalidOutcome(
          "work-amo-v5-raw-buy-state-invalid",
          parsed,
          "token-sale",
        );
      }
      deleteWorkListing(workState, listing.listingId);
      stateDelta.economicOutputs.push(sellerOutput.output);
      output = {
        buyerAddress: parsed.buyerAddress,
        frozenTerms: listing.frozenTerms,
        listing,
      };
      derived.push({
        closedListing: listing,
        kind: "token-listing-closed",
        listingId: listing.listingId,
        tokenId: WORK_TOKEN_ID,
      });
    } else if (parsed.kind === "delist") {
      deleteWorkListing(workState, listing.listingId);
      output = { closedListing: listing };
    } else if (parsed.kind === "seal") {
      if (listing.saleAuthorization?.version !== "pwt-sale-v4") {
        const signed =
          listing.saleAuthorization?.version ===
          WORK_AMO_V8_AUTH_VERSION
            ? validateWorkAmoV8StaticAuthorization(
                parsed.saleAuthorization,
              )
            : listing.saleAuthorization?.version ===
              WORK_AMO_V6_AUTH_VERSION
            ? validateWorkAmoV6StaticAuthorization(
                parsed.saleAuthorization,
              )
            : validateWorkAmoV5StaticAuthorization(
                parsed.saleAuthorization,
              );
        if (!signed.valid) {
          return invalidOutcome(
            signed.reasonCode,
            parsed,
            "token-listing-sealed",
          );
        }
        listing = {
          ...listing,
          saleAuthorization: signed.authorization,
        };
        setWorkListing(workState, listing.listingId, listing);
      }
      output = {
        frozenTerms: listing.frozenTerms,
        listing,
      };
    }
  }
  return {
    claimed,
    derived,
    genericState,
    output,
    parsed,
    reasonCode: "",
    semanticKind: genericSemanticKind(parsed.kind),
    stateDelta: normalizeStateDelta(stateDelta),
    valid: true,
    workState,
  };
}

function evaluateWorkBatch(record, context) {
  const parsed = parseWorkBatchPayload(record.message);
  const invalid = (reasonCode) => invalidOutcome(
    reasonCode,
    parsed,
    "token-transfer-batch",
  );
  if (!parsed) {
    return invalid("work-batch-v1-payload-invalid");
  }
  if (
    !context.workBatchV1 ||
    record.position.blockHeight < context.workBatchV1.activationHeight ||
    context.workState.amountStorageModel !== WORK_SUBATOM_PROJECTION_MODEL ||
    !context.workAmoV8
  ) {
    return invalid("work-batch-v1-not-active");
  }

  if (context.countsByTxid.get(record.txid) !== 1) {
    // What the check below says about any transaction with a second record.
    return invalid("work-batch-v1-transaction-shape-invalid");
  }
  const transaction = validateWorkBatchV1RawTransaction({
    transaction: record.tx,
    protocolVout: record.position.protocolVout,
    recordOrdinal: record.position.recordOrdinal,
  });
  if (!transaction.valid) return invalid(transaction.reasonCode);
  const { senderAddress, registryPayment } = transaction;
  const movementAmountSubatoms = workBatchNonSelfAmountSubatoms(parsed, senderAddress);
  const batchPayloadCommitment = workAmoV5CanonicalPayloadCommitment({ payload: record.message });

  const workState = cloneWorkState(context.workState);
  const totalAmount = BigInt(parsed.totalAmountSubatoms);
  // Validate and debit the entire batch before any credit, including self-send
  // credits. A partially fundable batch must never mutate even one recipient.
  if (
    workSpendable(workState, senderAddress) < totalAmount ||
    !adjustWorkBalance(workState, senderAddress, -totalAmount) ||
    parsed.recipients.some(({ recipientAddress, amountSubatoms }) =>
      !adjustWorkBalance(workState, recipientAddress, BigInt(amountSubatoms)))
  ) {
    return invalid("work-batch-v1-insufficient-spendable-balance");
  }
  const claimed = claimedForTx(context.claimedByTxid, record.txid);
  if (claimed.has(registryPayment.vout)) {
    return invalid("work-batch-v1-registry-payment-already-claimed");
  }
  claimed.add(registryPayment.vout);
  const output = {
    amountStorageModel: WORK_SUBATOM_PROJECTION_MODEL,
    amountSubatoms: parsed.totalAmountSubatoms,
    batchRegistryPaymentSats: WORK_AMO_V5_MIN_PAYMENT_SATS,
    batchPayloadCommitment,
    movementAmountSubatoms,
    recipientCount: parsed.recipientCount,
    recipients: parsed.recipients,
    senderAddress,
    tokenId: WORK_TOKEN_ID,
    totalAmountSubatoms: parsed.totalAmountSubatoms,
    transferVersion: "batch1",
  };
  return {
    claimed,
    derived: parsed.recipients.map((recipient, batchRecipientIndex) => ({
      ...recipient,
      amountStorageModel: WORK_SUBATOM_PROJECTION_MODEL,
      amountVersion: "batch1",
      batchRecipientCount: parsed.recipientCount,
      batchPayloadCommitment,
      batchRecipientIndex,
      batchTotalAmountSubatoms: parsed.totalAmountSubatoms,
      kind: "token-transfer",
      paidSats: 0,
      registryMutationFeeSats: 0,
      senderAddress,
      tokenId: WORK_TOKEN_ID,
      transferVersion: "batch1",
    })),
    output,
    parsed,
    reasonCode: "",
    semanticKind: "token-transfer-batch",
    stateDelta: normalizeStateDelta({
      baseContributions: [{
        field: "tokenTransferFlowSats",
        value: String(WORK_AMO_V5_MIN_PAYMENT_SATS),
      }],
      creditFixedSats: String(WORK_AMO_V5_MIN_PAYMENT_SATS),
      economicOutputs: [{
        address: registryPayment.address,
        attributedSats: String(WORK_AMO_V5_MIN_PAYMENT_SATS),
        outputSats: String(WORK_AMO_V5_MIN_PAYMENT_SATS),
        role: "pwt-token-registry",
        vout: registryPayment.vout,
      }],
      // One aggregate integer valuation freezes at the batch opening state.
      // Recipient observations never create extra frozen or live movements.
      movement: {
        amountStorageModel: WORK_SUBATOM_PROJECTION_MODEL,
        amountSubatoms: movementAmountSubatoms,
        identity: `batch-transfer:${record.txid}:${record.position.protocolVout}:${record.position.recordOrdinal}`,
      },
    }),
    valid: true,
    workState,
  };
}

function evaluateWorkMailBatch(record, context) {
  const parsed = parseWorkMailBatchPayload(record.message);
  const invalid = (reasonCode) => invalidOutcome(
    reasonCode,
    parsed,
    "token-transfer-batch",
  );
  if (!parsed) {
    return invalid("work-mail-batch-v1-payload-invalid");
  }
  if (
    !context.workMailBatchV1 ||
    record.position.blockHeight < context.workMailBatchV1.activationHeight ||
    context.workState.amountStorageModel !== WORK_SUBATOM_PROJECTION_MODEL ||
    !context.workAmoV8
  ) {
    return invalid("work-mail-batch-v1-not-active");
  }

  if (context.countsByTxid.get(record.txid) !== 2) {
    // What the check below says about any transaction without exactly one Mail
    // and one batch record.
    return invalid("work-mail-batch-v1-transaction-shape-invalid");
  }
  const transaction = validateWorkMailBatchV1RawTransaction({
    transaction: record.tx,
    protocolVout: record.position.protocolVout,
    recordOrdinal: record.position.recordOrdinal,
  });
  if (!transaction.valid) return invalid(transaction.reasonCode);
  const { senderAddress, registryPayment, mailEnvelope } = transaction;
  const claimedMail = context.claimedByTxid.get(record.txid);
  // The earlier ordinary Mail record is independently valid. An invalid WORK
  // attachment never rolls its proof contribution back, nor applies a prefix
  // of WORK recipients. Require its exact payments to have been accepted.
  if (!mailEnvelope.recipients.every(payment => claimedMail?.has(payment.vout))) {
    return invalid("work-mail-batch-v1-mail-not-accepted");
  }
  const movementAmountSubatoms = workMailBatchNonSelfAmountSubatoms(parsed, senderAddress);
  const batchPayloadCommitment = workAmoV5CanonicalPayloadCommitment({ payload: record.message });

  const workState = cloneWorkState(context.workState);
  const totalAmount = BigInt(parsed.totalAmountSubatoms);
  // Validate and debit the entire batch before any credit, including self-send
  // credits. A partially fundable batch must never mutate even one recipient.
  if (
    workSpendable(workState, senderAddress) < totalAmount ||
    !adjustWorkBalance(workState, senderAddress, -totalAmount) ||
    parsed.recipients.some(({ recipientAddress, amountSubatoms }) =>
      !adjustWorkBalance(workState, recipientAddress, BigInt(amountSubatoms)))
  ) {
    return invalid("work-mail-batch-v1-insufficient-spendable-balance");
  }
  const claimed = claimedForTx(context.claimedByTxid, record.txid);
  if (claimed.has(registryPayment.vout)) {
    return invalid("work-mail-batch-v1-registry-payment-already-claimed");
  }
  claimed.add(registryPayment.vout);
  const output = {
    amountStorageModel: WORK_SUBATOM_PROJECTION_MODEL,
    amountVersion: "mailbatch1",
    paidSats: WORK_AMO_V5_MIN_PAYMENT_SATS,
    amountSubatoms: parsed.totalAmountSubatoms,
    batchRegistryPaymentSats: WORK_AMO_V5_MIN_PAYMENT_SATS,
    batchPayloadCommitment,
    mailEnvelope,
    movementAmountSubatoms,
    recipientCount: parsed.recipientCount,
    recipients: parsed.recipients,
    senderAddress,
    tokenId: WORK_TOKEN_ID,
    totalAmountSubatoms: parsed.totalAmountSubatoms,
    transferVersion: "mailbatch1",
  };
  return {
    claimed,
    derived: parsed.recipients.map((recipient, batchRecipientIndex) => ({
      ...recipient,
      amountStorageModel: WORK_SUBATOM_PROJECTION_MODEL,
      amountVersion: "mailbatch1",
      batchRecipientCount: parsed.recipientCount,
      batchPayloadCommitment,
      mailEnvelope,
      batchRecipientIndex,
      batchTotalAmountSubatoms: parsed.totalAmountSubatoms,
      kind: "token-transfer",
      paidSats: 0,
      registryMutationFeeSats: 0,
      senderAddress,
      tokenId: WORK_TOKEN_ID,
      transferVersion: "mailbatch1",
    })),
    output,
    parsed,
    reasonCode: "",
    semanticKind: "token-transfer-batch",
    stateDelta: normalizeStateDelta({
      baseContributions: [{
        field: "tokenTransferFlowSats",
        value: String(WORK_AMO_V5_MIN_PAYMENT_SATS),
      }],
      creditFixedSats: String(WORK_AMO_V5_MIN_PAYMENT_SATS),
      economicOutputs: [{
        address: registryPayment.address,
        attributedSats: String(WORK_AMO_V5_MIN_PAYMENT_SATS),
        outputSats: String(WORK_AMO_V5_MIN_PAYMENT_SATS),
        role: "pwt-token-registry",
        vout: registryPayment.vout,
      }],
      // One aggregate integer valuation freezes at the batch opening state.
      // Recipient observations never create extra frozen or live movements.
      // A valid sole-self Mail attachment still pays its one registry fee,
      // but has no economic movement to append to the positive-only ledger.
      ...(movementAmountSubatoms !== "0" ? { movement: {
        amountStorageModel: WORK_SUBATOM_PROJECTION_MODEL,
        amountSubatoms: movementAmountSubatoms,
        identity: `mail-batch-transfer:${record.txid}:${record.position.protocolVout}:${record.position.recordOrdinal}`,
      } } : {}),
    }),
    valid: true,
    workState,
  };
}

function evaluatePwt(record, context) {
  if (record.message.startsWith("pwt1:mailbatch1:") && context.workMailBatchV1 &&
      record.position.blockHeight >= context.workMailBatchV1.activationHeight) {
    return evaluateWorkMailBatch(record, context);
  }
  if (record.message.startsWith("pwt1:batch1:") && context.workBatchV1 &&
      record.position.blockHeight >= context.workBatchV1.activationHeight) {
    return evaluateWorkBatch(record, context);
  }
  const parsed = parseWorkAmoV5RawPwtRecord(record.message);
  if (!parsed) {
    return invalidOutcome(
      "work-amo-v5-raw-pwt-record-invalid",
      null,
      "token-event-invalid",
    );
  }
  const parsedTokenId = normalizedTxid(
    parsed.tokenId ?? parsed.saleAuthorization?.tokenId,
  );
  const genericListing = parsed.listingId
    ? context.genericState.listings.get(parsed.listingId)
    : null;
  const workListing = parsed.listingId
    ? context.workState.listings.get(parsed.listingId)
    : null;
  return parsed.kind === "create" ||
    (parsedTokenId && parsedTokenId !== WORK_TOKEN_ID) ||
    (genericListing && !workListing)
    ? evaluateGenericPwt(record, context, parsed)
    : evaluateWorkPwt(record, context, parsed);
}

function evaluatePwb() {
  return {
    derived: [],
    output: null,
    parsed: null,
    reasonCode: "",
    semanticKind: "boost-event",
    stateDelta: emptyStateDelta(),
    valid: true,
  };
}

// Code is a chain-readable observation of the same ordinary Mail envelope.
// It cannot claim an output, charge another transaction fee, or mutate AMO.
function evaluatePwc(record) {
  const output = value => ({
    value: exactCodeOutputProofs(value) ?? "",
    scriptpubkey: exactTransactionOutputScript(value) ?? "",
    scriptpubkey_address: outputAddress(value),
  });
  // The answer is about the whole transaction, so it is the same for each of
  // its Code records.
  const event = transactionRead(record, "codeEvent", () => verifyCodeTransaction({
    txid: record.txid,
    status: "confirmed",
    ...record.position,
    vin: (record.tx.vin ?? []).map(input => ({ ...input, prevout: output(input.prevout) })),
    vout: (record.tx.vout ?? []).map(output),
  }, { network: "livenet", structuralOnly: true, sha256: bytes => createHash("sha256").update(bytes).digest("hex") }));
  if (!event?.valid) return invalidOutcome(event?.validationErrors?.[0] ?? "code-record-invalid", event?.metadata ?? null, event?.kind ?? "code-commit");
  const { source, ...observation } = event;
  return { derived: [], output: { ...observation, amountSats: "0", dataBytes: 0 }, parsed: event.metadata,
    reasonCode: "", semanticKind: event.kind, stateDelta: emptyStateDelta(),
    chargesTransactionFee: false, valid: true };
}

function evaluateRecord(record, context) {
  if (record.protocol === "pwa1") {
    return evaluatePwa(record, context);
  }
  if (record.protocol === "pwm1") {
    return evaluatePwm(record, context);
  }
  if (record.protocol === "pwid1") {
    return evaluatePwid(record, context);
  }
  if (record.protocol === "pwdns1") {
    return evaluatePwdns(record, context);
  }
  if (record.protocol === "pwt1") {
    return evaluatePwt(record, context);
  }
  if (record.protocol === "pwb1") {
    return evaluatePwb();
  }
  if (record.protocol === "pwc1") {
    return evaluatePwc(record);
  }
  return invalidOutcome(
    "work-amo-v5-raw-protocol-unsupported",
    null,
    "protocol-event-invalid",
  );
}

// A record whose own values have no canonical form is refused like any other
// malformed record. Every other failure stays an error.
function evaluateReadableRecord(record, context) {
  const refused = invalidOutcome(
    "work-amo-v5-raw-record-invalid",
    null,
    record.protocol === "pwt1"
      ? "token-event-invalid"
      : "protocol-event-invalid",
  );
  try {
    const outcome = evaluateRecord(record, context);
    return workAmoV5PayloadIsCanonical(
      projectionValue(outcome.parsed ?? null),
    )
      ? outcome
      : refused;
  } catch (error) {
    if (
      record.protocol !== "pwt1" ||
      workAmoV5JsonHasText(
        parseWorkAmoV5RawPwtRecord(record.message)?.saleAuthorization,
      )
    ) {
      throw error;
    }
    return refused;
  }
}

function canonicalRecord(record) {
  const txid = normalizedTxid(record?.txid);
  const position = normalizedPosition(record);
  const protocol = String(record?.protocol ?? "").trim().toLowerCase();
  const transactionMinerFeeSats = exactUnsignedText(
    record?.transactionMinerFeeSats,
  );
  const rawDecodeValid = record?.rawDecodeValid !== false;
  const rawDecodeReasonCode = String(
    record?.rawDecodeReasonCode ?? "",
  ).trim();
  if (
    !txid ||
    !position ||
    !["pwa1", "pwm1", "pwid1", "pwdns1", "pwb1", "pwt1", "pwc1"].includes(protocol) ||
    !record?.tx ||
    !transactionMinerFeeSats ||
    (
      !rawDecodeValid &&
      ![
        CANONICAL_OP_RETURN_SCRIPT_MALFORMED,
        CANONICAL_OP_RETURN_TEXT_STORAGE_INVALID,
        CANONICAL_OP_RETURN_UTF8_INVALID,
        CANONICAL_PWM_ENVELOPE_NONCONTIGUOUS,
      ].includes(rawDecodeReasonCode)
    )
  ) {
    throw new TypeError("work-amo-v5-raw-record-invalid");
  }
  return {
    ...record,
    message: String(record?.message ?? ""),
    position,
    protocol,
    rawDecodeReasonCode,
    rawDecodeValid,
    transactionMinerFeeSats,
    txid,
  };
}

function eventProjection(record, outcome) {
  return {
    ...projectionValue(outcome.output ?? {}),
    derived: projectionValue(outcome.derived ?? []),
    kind: outcome.semanticKind,
    parsed: projectionValue(outcome.parsed),
    position: record.position,
    protocol: record.protocol,
    reasonCode: outcome.reasonCode,
    txid: record.txid,
    valid: outcome.valid === true,
  };
}

function rawTransitionChainCommitment(preimage) {
  const commitment = workAmoV5CanonicalPayloadCommitment(preimage);
  return {
    model: WORK_AMO_V5_RAW_TRANSITION_CHAIN_MODEL,
    payloadBytes: commitment.payloadBytes,
    sha256: commitment.sha256,
  };
}

function advanceRawTransitionChain(priorCommitment, transition) {
  return rawTransitionChainCommitment({
    model: WORK_AMO_V5_RAW_TRANSITION_CHAIN_MODEL,
    priorCommitment,
    transition,
  });
}

function rawRecordWitnessCommitment(record, transactionWitness) {
  const rawRecordParts = Array.isArray(record.rawRecordParts)
    ? record.rawRecordParts
    : Array.isArray(record.payload?.rawRecordParts)
      ? record.payload.rawRecordParts
      : [];
  return workAmoV5CanonicalPayloadCommitment({
    message: record.message,
    payload: projectionValue(record.payload ?? null),
    position: record.position,
    protocol: record.protocol,
    rawDecodeReasonCode: record.rawDecodeReasonCode,
    rawDecodeValid: record.rawDecodeValid,
    rawRecordParts: projectionValue(rawRecordParts),
    transactionWitness,
    txid: record.txid,
  });
}

function rawRecordEvidenceMatches(actual, expected) {
  try {
    const actualCommitment =
      workAmoV5CanonicalPayloadCommitment(actual);
    const expectedCommitment =
      workAmoV5CanonicalPayloadCommitment(expected);
    return (
      actualCommitment.payloadBytes ===
        expectedCommitment.payloadBytes &&
      actualCommitment.sha256 === expectedCommitment.sha256
    );
  } catch {
    return false;
  }
}

function canonicalCoreBtcValueSats(value) {
  const text =
    typeof value === "number"
      ? Number.isFinite(value)
        ? value.toFixed(8)
        : ""
      : String(value ?? "").trim();
  const match = /^([0-9]+)(?:\.([0-9]{0,8}))?$/u.exec(text);
  if (!match) {
    return null;
  }
  const sats =
    BigInt(match[1]) * 100_000_000n +
    BigInt((match[2] ?? "").padEnd(8, "0"));
  return sats <= 2_100_000_000_000_000n ? sats : null;
}

function canonicalTransactionOutputSats(output) {
  if (
    output?.scriptPubKey &&
    typeof output.scriptPubKey === "object" &&
    !Array.isArray(output.scriptPubKey)
  ) {
    return canonicalCoreBtcValueSats(output?.value);
  }
  const value = exactUnsignedText(
    output?.value ?? output?.amountSats ?? output?.outputSats,
  );
  const sats = value ? BigInt(value) : null;
  return sats !== null &&
    sats <= 2_100_000_000_000_000n
    ? sats
    : null;
}

// One replay reads the scripts of a block several times.
const SCRIPT_ADDRESSES_MAX = 100_000;
const scriptAddresses = new Map();

function canonicalScriptAddress(scriptPubKeyHex) {
  // An OP_RETURN output pays nobody, and no script of an address has more than
  // 42 bytes.
  if (scriptPubKeyHex.startsWith("6a") || scriptPubKeyHex.length > 84) {
    return "";
  }
  const known = scriptAddresses.get(scriptPubKeyHex);
  if (known !== undefined) {
    return known;
  }
  let address = "";
  try {
    address = bitcoin.address.fromOutputScript(
      Buffer.from(scriptPubKeyHex, "hex"),
      bitcoin.networks.bitcoin,
    );
  } catch {
    // The script has no address.
  }
  if (scriptAddresses.size >= SCRIPT_ADDRESSES_MAX) {
    scriptAddresses.clear();
  }
  scriptAddresses.set(scriptPubKeyHex, address);
  return address;
}

function exactTransactionOutputScript(output) {
  const sources = [
    output?.scriptPubKeyHex,
    output?.scriptPubKey?.hex,
    output?.scriptpubkey,
    output?.script_pub_key,
  ];
  const source = sources.find(
    (value) => typeof value === "string",
  );
  if (source === undefined) {
    return null;
  }
  const scriptPubKeyHex = source.trim().toLowerCase();
  return /^(?:[0-9a-f]{2})*$/u.test(scriptPubKeyHex)
    ? scriptPubKeyHex
    : null;
}

function transactionOutputWitness(output, vout, includeAddress = true) {
  const scriptPubKeyHex = exactTransactionOutputScript(output);
  const amountSats = canonicalTransactionOutputSats(output);
  const declaredVout =
    output?.n === undefined ? vout : exactSafeInteger(output.n);
  const derivedAddress =
    includeAddress && scriptPubKeyHex
      ? canonicalScriptAddress(scriptPubKeyHex)
      : "";
  if (
    scriptPubKeyHex === null ||
    amountSats === null ||
    declaredVout !== vout
  ) {
    throw new TypeError(
      "work-amo-v5-raw-transaction-output-witness-invalid",
    );
  }
  return {
    address: derivedAddress,
    amountSats: amountSats.toString(),
    scriptPubKeyHex,
    vout,
  };
}

function transactionOutputWitnesses(transaction, includeAddress = true) {
  if (!Array.isArray(transaction?.vout)) {
    throw new TypeError(
      "work-amo-v5-raw-transaction-output-witness-invalid",
    );
  }
  return transaction.vout.map((output, vout) => transactionOutputWitness(output, vout, includeAddress));
}

function transactionInputOutpointWitnesses(transaction) {
  if (!Array.isArray(transaction?.vin) || transaction.vin.length === 0) {
    throw new TypeError(
      "work-amo-v5-raw-transaction-input-witness-invalid",
    );
  }
  return transaction.vin.map((input) => {
    if (typeof input?.coinbase === "string") {
      const coinbase = input.coinbase.trim().toLowerCase();
      if (!/^(?:[0-9a-f]{2})+$/u.test(coinbase)) {
        throw new TypeError(
          "work-amo-v5-raw-transaction-input-witness-invalid",
        );
      }
      return { coinbase };
    }
    const txid = normalizedTxid(input?.txid);
    const vout = exactSafeInteger(input?.vout);
    if (!txid || vout === null) {
      throw new TypeError(
        "work-amo-v5-raw-transaction-input-witness-invalid",
      );
    }
    return { txid, vout };
  });
}

// The library copies the whole transaction again for every number that it
// reads: minutes for one with tens of thousands of outputs. Here one pass
// returns the same fields, for every transaction this process reads.
function transactionFromBuffer(buffer, noStrict) {
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.length);
  let offset = 0;
  const skip = (length) => {
    const start = offset;
    if (length > buffer.length - start) {
      throw new RangeError("Cannot read past the end of a transaction");
    }
    offset = start + length;
    return start;
  };
  const uint32 = () => view.getUint32(skip(4), true);
  const count = () => {
    const first = view.getUint8(skip(1));
    if (first < 0xfd) {
      return first;
    }
    if (first === 0xfd) {
      return view.getUint16(skip(2), true);
    }
    return first === 0xfe
      ? uint32()
      : Number(view.getBigUint64(skip(8), true));
  };
  const bytes = (length) => {
    const start = skip(length);
    return buffer.slice(start, offset);
  };
  const transaction = new bitcoin.Transaction();
  transaction.version = uint32();
  const segwit = view.getUint16(skip(2)) === 1;
  if (!segwit) {
    offset -= 2;
  }
  for (let left = count(); left > 0; left -= 1) {
    transaction.ins.push({
      hash: bytes(32),
      index: uint32(),
      script: bytes(count()),
      sequence: uint32(),
      witness: [],
    });
  }
  for (let left = count(); left > 0; left -= 1) {
    transaction.outs.push({
      value: view.getBigInt64(skip(8), true),
      script: bytes(count()),
    });
  }
  if (segwit) {
    for (const input of transaction.ins) {
      for (let left = count(); left > 0; left -= 1) {
        input.witness.push(bytes(count()));
      }
    }
    if (!transaction.hasWitnesses()) {
      throw new Error("Transaction has superfluous witness data");
    }
  }
  transaction.locktime = uint32();
  if (!noStrict && offset !== buffer.length) {
    throw new Error("Transaction has unexpected data");
  }
  return transaction;
}
bitcoin.Transaction.fromBuffer = transactionFromBuffer;

function serializedTransactionWitness(transaction) {
  const rawHex = String(
    transaction?.hex ?? transaction?.rawHex ?? "",
  )
    .trim()
    .toLowerCase();
  if (!/^(?:[0-9a-f]{2})+$/u.test(rawHex)) {
    throw new TypeError(
      "work-amo-v5-raw-serialized-transaction-witness-invalid",
    );
  }
  let parsed;
  try {
    parsed = bitcoin.Transaction.fromHex(rawHex);
  } catch {
    throw new TypeError(
      "work-amo-v5-raw-serialized-transaction-witness-invalid",
    );
  }
  const txid = normalizedTxid(transaction?.txid);
  const parsedTxid = parsed.getId().toLowerCase();
  const parsedOutputs = parsed.outs.map((output, vout) => ({
    amountSats: BigInt(output.value).toString(),
    scriptPubKeyHex: Buffer.from(output.script).toString("hex"),
    vout,
  }));
  // Serialized parity commits scripts and exact amounts, never presentation
  // addresses. Avoid deriving an address that this projection discards.
  const envelopeOutputs = transactionOutputWitnesses(transaction, false).map(
    ({ amountSats, scriptPubKeyHex, vout }) => ({
      amountSats,
      scriptPubKeyHex,
      vout,
    }),
  );
  const parsedCoinbase = parsed.isCoinbase();
  const envelopeInputs =
    transactionInputOutpointWitnesses(transaction);
  const parsedInputs = parsedCoinbase
    ? [{
        coinbase: Buffer.from(parsed.ins[0].script).toString("hex"),
      }]
    : parsed.ins.map((input) => ({
        txid: Buffer.from(input.hash)
          .reverse()
          .toString("hex"),
        vout: input.index,
      }));
  if (
    !txid ||
    parsedTxid !== txid ||
    !rawRecordEvidenceMatches(parsedOutputs, envelopeOutputs) ||
    !rawRecordEvidenceMatches(parsedInputs, envelopeInputs)
  ) {
    throw new TypeError(
      "work-amo-v5-raw-serialized-transaction-witness-mismatch",
    );
  }
  return {
    parsedTransaction: parsed,
    rawHex,
    txid,
    witnessCommitment:
      workAmoV5CanonicalPayloadCommitment({
        inputs: parsedInputs,
        outputs: parsedOutputs,
        rawHex,
        txid,
      }),
  };
}

function transactionInputPrevoutWitnesses(transaction) {
  const outpoints = transactionInputOutpointWitnesses(transaction);
  return outpoints.map((outpoint, inputIndex) => {
    if (outpoint.coinbase) {
      return outpoint;
    }
    const prevout = transaction?.vin?.[inputIndex]?.prevout;
    if (!prevout) {
      throw new TypeError(
        "work-amo-v5-raw-transaction-prevout-witness-invalid",
      );
    }
    return {
      ...outpoint,
      prevout: transactionOutputWitness(prevout, outpoint.vout),
    };
  });
}

function canonicalInputPrevoutWitnessProjection(transaction) {
  return transactionInputPrevoutWitnesses(transaction).map(
    (input) =>
      input.coinbase
        ? { coinbase: input.coinbase }
        : {
            prevout: {
              amountSats: input.prevout.amountSats,
              scriptPubKeyHex: input.prevout.scriptPubKeyHex,
              vout: input.prevout.vout,
            },
            txid: input.txid,
            vout: input.vout,
          },
  );
}

function derivedTransactionMinerFeeSats(transaction) {
  const inputs = transactionInputPrevoutWitnesses(transaction);
  const coinbase = inputs.some((input) => input.coinbase);
  if (coinbase) {
    if (inputs.length !== 1 || !inputs[0].coinbase) {
      throw new TypeError(
        "work-amo-v5-raw-transaction-fee-witness-invalid",
      );
    }
    return "0";
  }
  let inputSats = 0n;
  for (const input of transaction.vin) {
    const value = canonicalTransactionOutputSats(input?.prevout);
    if (value === null) {
      throw new TypeError(
        "work-amo-v5-raw-transaction-fee-witness-invalid",
      );
    }
    inputSats += value;
  }
  const outputSats = transactionOutputWitnesses(transaction).reduce(
    (total, output) => total + BigInt(output.amountSats),
    0n,
  );
  if (inputSats < outputSats) {
    throw new TypeError(
      "work-amo-v5-raw-transaction-fee-witness-invalid",
    );
  }
  return (inputSats - outputSats).toString();
}

function doubleSha256(value) {
  return createHash("sha256")
    .update(
      createHash("sha256").update(value).digest(),
    )
    .digest();
}

function canonicalMerkleRootFromTxids(txids) {
  if (!Array.isArray(txids) || txids.length === 0) {
    return "";
  }
  let level = txids.map((txid) =>
    Buffer.from(txid, "hex").reverse()
  );
  while (level.length > 1) {
    if (level.length % 2 === 1) {
      level.push(Buffer.from(level[level.length - 1]));
    }
    const next = [];
    for (let index = 0; index < level.length; index += 2) {
      next.push(
        doubleSha256(
          Buffer.concat([level[index], level[index + 1]]),
        ),
      );
    }
    level = next;
  }
  return Buffer.from(level[0]).reverse().toString("hex");
}

function canonicalMerkleRootFromInternalHashes(hashes) {
  if (!Array.isArray(hashes) || hashes.length === 0) {
    throw new TypeError(
      "work-amo-v5-raw-witness-merkle-root-invalid",
    );
  }
  let level = hashes.map((hash) => {
    const value = Buffer.from(hash);
    if (value.length !== 32) {
      throw new TypeError(
        "work-amo-v5-raw-witness-merkle-root-invalid",
      );
    }
    return value;
  });
  while (level.length > 1) {
    if (level.length % 2 === 1) {
      level.push(Buffer.from(level[level.length - 1]));
    }
    const next = [];
    for (let index = 0; index < level.length; index += 2) {
      next.push(
        doubleSha256(
          Buffer.concat([level[index], level[index + 1]]),
        ),
      );
    }
    level = next;
  }
  return level[0];
}

function canonicalBip141BlockWitness(parsedTransactions) {
  if (
    !Array.isArray(parsedTransactions) ||
    parsedTransactions.length === 0 ||
    !parsedTransactions[0]?.isCoinbase() ||
    parsedTransactions
      .slice(1)
      .some((transaction) => transaction?.isCoinbase())
  ) {
    throw new TypeError(
      "work-amo-v5-raw-block-coinbase-invalid",
    );
  }
  const coinbase = parsedTransactions[0];
  const prefix = Buffer.from("6a24aa21a9ed", "hex");
  let commitmentOutput = null;
  for (let vout = 0; vout < coinbase.outs.length; vout += 1) {
    const script = Buffer.from(coinbase.outs[vout].script);
    if (
      script.length >= 38 &&
      script.subarray(0, prefix.length).equals(prefix)
    ) {
      commitmentOutput = {
        commitment: script.subarray(6, 38),
        scriptPubKeyHex: script.toString("hex"),
        vout,
      };
    }
  }
  const witnessTransactionCount = parsedTransactions.reduce(
    (count, transaction) =>
      count + (transaction.hasWitnesses() ? 1 : 0),
    0,
  );
  const required =
    witnessTransactionCount > 0 || commitmentOutput !== null;
  if (!required) {
    return {
      commitmentSha256: "",
      commitmentVout: null,
      model: WORK_AMO_V5_RAW_BIP141_WITNESS_MODEL,
      required: false,
      witnessMerkleRootInternalHex: "",
      witnessTransactionCount: 0,
    };
  }
  if (!commitmentOutput) {
    throw new TypeError(
      "work-amo-v5-raw-witness-commitment-required",
    );
  }
  const coinbaseWitness = coinbase.ins[0]?.witness;
  if (
    !Array.isArray(coinbaseWitness) ||
    coinbaseWitness.length !== 1 ||
    coinbaseWitness[0]?.length !== 32
  ) {
    throw new TypeError(
      "work-amo-v5-raw-witness-reserved-value-invalid",
    );
  }
  const reservedValue = Buffer.from(coinbaseWitness[0]);
  const witnessMerkleRoot =
    canonicalMerkleRootFromInternalHashes(
      parsedTransactions.map((transaction, index) =>
        index === 0
          ? Buffer.alloc(32)
          : Buffer.from(transaction.getHash(true)),
      ),
    );
  const derivedCommitment = doubleSha256(
    Buffer.concat([witnessMerkleRoot, reservedValue]),
  );
  if (!derivedCommitment.equals(commitmentOutput.commitment)) {
    throw new TypeError(
      "work-amo-v5-raw-witness-commitment-mismatch",
    );
  }
  return {
    coinbaseWitnessReservedValueHex: reservedValue.toString("hex"),
    commitmentScriptPubKeyHex: commitmentOutput.scriptPubKeyHex,
    commitmentSha256: derivedCommitment.toString("hex"),
    commitmentVout: commitmentOutput.vout,
    model: WORK_AMO_V5_RAW_BIP141_WITNESS_MODEL,
    required: true,
    witnessMerkleRootInternalHex: witnessMerkleRoot.toString("hex"),
    witnessTransactionCount,
  };
}

function canonicalBlockHeaderWitness(
  blockHeaderHex,
  blockHash,
  previousBlockHash,
  orderedTxids,
) {
  const normalizedHeader = String(blockHeaderHex ?? "")
    .trim()
    .toLowerCase();
  if (!/^[0-9a-f]{160}$/u.test(normalizedHeader)) {
    throw new TypeError(
      "work-amo-v5-raw-block-header-invalid",
    );
  }
  const header = Buffer.from(normalizedHeader, "hex");
  const derivedBlockHash =
    Buffer.from(doubleSha256(header)).reverse().toString("hex");
  const headerPreviousBlockHash =
    Buffer.from(header.subarray(4, 36))
      .reverse()
      .toString("hex");
  const headerMerkleRoot =
    Buffer.from(header.subarray(36, 68))
      .reverse()
      .toString("hex");
  const derivedMerkleRoot =
    canonicalMerkleRootFromTxids(orderedTxids);
  const blockTimeSeconds = header.readUInt32LE(68);
  if (
    derivedBlockHash !== blockHash ||
    headerPreviousBlockHash !== previousBlockHash ||
    headerMerkleRoot !== derivedMerkleRoot
  ) {
    throw new TypeError(
      "work-amo-v5-raw-block-header-witness-mismatch",
    );
  }
  return {
    blockHash: derivedBlockHash,
    blockTimeMs: blockTimeSeconds * 1_000,
    blockTimeSeconds,
    headerHex: normalizedHeader,
    merkleRoot: derivedMerkleRoot,
    previousBlockHash: headerPreviousBlockHash,
  };
}

function canonicalFullBlockEnvelope(
  blockTransactions,
  blockHeaderHex,
  blockHash,
  blockHeight,
  previousBlockHash,
) {
  if (
    !Array.isArray(blockTransactions) ||
    blockTransactions.length === 0
  ) {
    throw new TypeError(
      "work-amo-v5-raw-block-transactions-required",
    );
  }
  const transactionsByTxid = new Map();
  const expectedRecordsByKey = new Map();
  const candidateDescriptors = [];
  const orderedTxids = [];
  const parsedTransactions = [];
  let rawProtocolCandidateCount = 0;
  for (
    let blockTransactionIndex = 0;
    blockTransactionIndex < blockTransactions.length;
    blockTransactionIndex += 1
  ) {
    const transaction = blockTransactions[blockTransactionIndex];
    const txid = normalizedTxid(transaction?.txid);
    if (
      !txid ||
      transactionsByTxid.has(txid)
    ) {
      throw new TypeError(
        "work-amo-v5-raw-block-transaction-envelope-invalid",
      );
    }
    // serializedTransactionWitness validates the same complete inputs/outputs.
    const {
      parsedTransaction,
      ...serializedWitness
    } = serializedTransactionWitness(transaction);
    parsedTransactions.push(parsedTransaction);
    const reconstruction =
      canonicalRawProtocolRecordSetFromTransaction(
        transaction,
      );
    const transactionMinerFeeSats =
      reconstruction.records.length > 0
        ? derivedTransactionMinerFeeSats(transaction)
        : null;
    const transactionWitnessCommitment =
      reconstruction.records.length > 0
        ? workAmoV5CanonicalPayloadCommitment({
            blockTransactionIndex,
            inputPrevouts:
              canonicalInputPrevoutWitnessProjection(transaction),
            model: WORK_AMO_V5_RAW_TRANSACTION_WITNESS_MODEL,
            serializedTransactionWitnessCommitment:
              serializedWitness.witnessCommitment,
            transactionMinerFeeSats,
            txid,
          })
        : null;
    orderedTxids.push(txid);
    transactionsByTxid.set(txid, {
      blockTransactionIndex,
      reconstruction,
      transaction,
      transactionMinerFeeSats,
      transactionWitnessCommitment,
    });
    rawProtocolCandidateCount +=
      reconstruction.rawProtocolCandidateCount;
    for (const record of reconstruction.records) {
      const key = [
        txid,
        record.protocolVout,
        record.recordOrdinal,
      ].join(":");
      if (expectedRecordsByKey.has(key)) {
        throw new TypeError(
          "work-amo-v5-raw-block-transaction-envelope-invalid",
        );
      }
      expectedRecordsByKey.set(key, {
        ...record,
        blockTransactionIndex,
        txid,
      });
      candidateDescriptors.push({
        blockTransactionIndex,
        message: record.message,
        payload: record.payload,
        protocol: record.protocol,
        protocolVout: record.protocolVout,
        rawDecodeReasonCode: record.rawDecodeReasonCode,
        rawDecodeValid: record.rawDecodeValid,
        rawRecordParts: record.rawRecordParts,
        recordOrdinal: record.recordOrdinal,
        txid,
        transactionWitnessCommitment:
          transactionWitnessCommitment,
      });
    }
  }
  const candidateRecordSetCommitment =
    workAmoV5CanonicalPayloadCommitment(candidateDescriptors);
  const bip141Witness =
    canonicalBip141BlockWitness(parsedTransactions);
  const blockHeaderWitness = canonicalBlockHeaderWitness(
    blockHeaderHex,
    blockHash,
    previousBlockHash,
    orderedTxids,
  );
  const descriptor = {
    bip141Witness,
    blockHeaderWitness,
    blockHash,
    blockHeight,
    candidateRecordSetCommitment,
    candidateTransactionCount: new Set(
      candidateDescriptors.map((record) => record.txid),
    ).size,
    model: WORK_AMO_V5_RAW_BLOCK_DESCRIPTOR_MODEL,
    orderedTxids,
    protocolRecordCount: candidateDescriptors.length,
    rawProtocolCandidateCount,
    transactionCount: blockTransactions.length,
  };
  return {
    blockDescriptorCommitment:
      workAmoV5CanonicalPayloadCommitment(descriptor),
    blockDescriptorModel: WORK_AMO_V5_RAW_BLOCK_DESCRIPTOR_MODEL,
    bip141Witness,
    blockTimeMs: blockHeaderWitness.blockTimeMs,
    blockTransactionCount: blockTransactions.length,
    expectedRecordsByKey,
    rawProtocolCandidateCount,
    transactionsByTxid,
  };
}

// Discovery uses the same complete serialized-block witness as economic replay.
// It deliberately does not evaluate records or alter historical economic state.
export function workAmoV5RawBlockDiscoveryEnvelope({
  blockTransactions,
  blockHeaderHex,
  blockHash,
  blockHeight,
  previousBlockHash,
} = {}) {
  const hash = normalizedTxid(blockHash);
  const previous = normalizedTxid(previousBlockHash);
  const height = exactSafeInteger(blockHeight, { positive: true });
  if (!hash || !previous || height === null) {
    throw new TypeError("work-amo-v5-raw-discovery-checkpoint-invalid");
  }
  const envelope = canonicalFullBlockEnvelope(
    blockTransactions, blockHeaderHex, hash, height, previous,
  );
  return {
    blockDescriptorCommitment: envelope.blockDescriptorCommitment,
    blockDescriptorModel: envelope.blockDescriptorModel,
    bip141Witness: envelope.bip141Witness,
    blockTimeMs: envelope.blockTimeMs,
    blockTransactionCount: envelope.blockTransactionCount,
    rawProtocolCandidateCount: envelope.rawProtocolCandidateCount,
    records: [...envelope.expectedRecordsByKey.values()],
  };
}

function assertRawRecordTransactionParity(records, blockEnvelope) {
  if (
    records.length !== blockEnvelope.expectedRecordsByKey.size
  ) {
    throw new TypeError(
      "work-amo-v5-raw-transaction-record-set-mismatch",
    );
  }
  const unmatched = new Map(blockEnvelope.expectedRecordsByKey);
  // The records of one transaction usually share its object, so the same two
  // transactions are compared once and not once for every record.
  const matched = new Map();
  for (const record of records) {
    const transactionEnvelope =
      blockEnvelope.transactionsByTxid.get(record.txid);
    const expected = unmatched.get([
      record.txid,
      record.position.protocolVout,
      record.position.recordOrdinal,
    ].join(":"));
    if (
      !transactionEnvelope ||
      !expected ||
      record.position.blockTransactionIndex !==
        transactionEnvelope.blockTransactionIndex ||
      record.protocol !== expected.protocol ||
      record.message !== expected.message ||
      record.rawDecodeValid !== expected.rawDecodeValid ||
      record.rawDecodeReasonCode !==
        expected.rawDecodeReasonCode ||
      !rawRecordEvidenceMatches(
        record.rawRecordParts,
        expected.rawRecordParts,
      ) ||
      !rawRecordEvidenceMatches(
        record.payload,
        expected.payload,
      ) ||
      (
        record.protocolVout !== undefined &&
        exactSafeInteger(record.protocolVout) !==
          expected.protocolVout
      ) ||
      (
        record.recordOrdinal !== undefined &&
        exactSafeInteger(record.recordOrdinal) !==
          expected.recordOrdinal
      )
    ) {
      throw new TypeError(
        "work-amo-v5-raw-record-transaction-witness-mismatch",
      );
    }
    if (matched.get(record.tx) !== transactionEnvelope) {
      const embeddedTxid = normalizedTxid(record.tx?.txid);
      if (
        embeddedTxid !== record.txid ||
        !rawRecordEvidenceMatches(
          transactionOutputWitnesses(record.tx),
          transactionOutputWitnesses(
            transactionEnvelope.transaction,
          ),
        ) ||
        !rawRecordEvidenceMatches(
          transactionInputPrevoutWitnesses(record.tx),
          transactionInputPrevoutWitnesses(
            transactionEnvelope.transaction,
          ),
        )
      ) {
        throw new TypeError(
          "work-amo-v5-raw-hydrated-transaction-witness-mismatch",
        );
      }
      matched.set(record.tx, transactionEnvelope);
    }
    if (
      record.transactionMinerFeeSats !==
        transactionEnvelope.transactionMinerFeeSats
    ) {
      throw new TypeError(
        "work-amo-v5-raw-transaction-fee-witness-mismatch",
      );
    }
    unmatched.delete([
      record.txid,
      expected.protocolVout,
      expected.recordOrdinal,
    ].join(":"));
  }
  if (unmatched.size !== 0) {
    throw new TypeError(
      "work-amo-v5-raw-transaction-record-set-mismatch",
    );
  }
}

function newlyClaimedVouts(before, after) {
  const prior = before instanceof Set ? before : new Set(before ?? []);
  return [...(after instanceof Set ? after : [])]
    .filter((vout) => !prior.has(vout))
    .sort((left, right) => left - right);
}

function normalizedWorkAmoV6ReplayContext({
  blockHeight,
  referenceBlockWitnesses,
  workAmoV6,
} = {}) {
  const activationHeight = exactSafeInteger(
    workAmoV6?.activationHeight,
    { positive: true },
  );
  if (activationHeight === null) {
    if (
      Array.isArray(referenceBlockWitnesses) &&
      referenceBlockWitnesses.length > 0
    ) {
      throw new TypeError(
        "work-amo-v6-reference-witnesses-unexpected",
      );
    }
    return {
      commitment: null,
      evaluation: null,
      referenceBlockWitnesses: [],
    };
  }
  if (blockHeight < activationHeight) {
    if (
      Array.isArray(referenceBlockWitnesses) &&
      referenceBlockWitnesses.length > 0
    ) {
      throw new TypeError(
        "work-amo-v6-reference-witnesses-before-activation",
      );
    }
    return {
      commitment: null,
      evaluation: null,
      referenceBlockWitnesses: [],
    };
  }
  if (
    Array.isArray(referenceBlockWitnesses) &&
    referenceBlockWitnesses.length > 0
  ) {
    throw new TypeError(
      "work-amo-v6-reference-witnesses-unexpected",
    );
  }
  return {
    commitment: { activationHeight },
    evaluation: { activationHeight },
    referenceBlockWitnesses: [],
  };
}

function normalizedWorkAmoV8ReplayContext({
  blockHeight,
  workAmoV8,
  workState,
} = {}) {
  const activationHeight = exactSafeInteger(
    workAmoV8?.activationHeight,
    { positive: true },
  );
  if (activationHeight === null || blockHeight < activationHeight) {
    if (
      workState.amountStorageModel ===
        WORK_SUBATOM_PROJECTION_MODEL
    ) {
      throw new TypeError(
        "work-amo-v8-q16-state-before-activation",
      );
    }
    return { commitment: null, evaluation: null };
  }
  if (
    workState.amountStorageModel !==
      WORK_SUBATOM_PROJECTION_MODEL
  ) {
    throw new TypeError(
      "work-amo-v8-q16-opening-state-required",
    );
  }
  return {
    commitment: {
      activationHeight,
      amountStorageModel: WORK_SUBATOM_PROJECTION_MODEL,
      blockSequencerModel: WORK_AMO_V8_BLOCK_SEQUENCER_MODEL,
    },
    evaluation: {
      activationHeight,
      amountStorageModel: WORK_SUBATOM_PROJECTION_MODEL,
    },
  };
}

function normalizedWorkBatchV1ReplayContext({ blockHeight, workBatchV1 }) {
  const activationHeight = exactSafeInteger(workBatchV1?.activationHeight, {
    positive: true,
  });
  const declaration = workBatchV1?.declaration;
  const declarationBlockHeight = exactSafeInteger(declaration?.blockHeight, {
    positive: true,
  });
  const declarationTxid = normalizedTxid(declaration?.txid);
  const declarationBlockHash = normalizedTxid(declaration?.blockHash);
  const evidenceCommitment = workBatchV1?.evidenceCommitment;
  const declarationPosition = Object.fromEntries([
    "blockTransactionIndex", "protocolVout", "recordOrdinal", "registryPaymentVout",
  ].map(field => [field, exactSafeInteger(declaration?.[field])]));
  if (
    workBatchV1?.canonical !== true ||
    workBatchV1?.confirmed !== true ||
    workBatchV1?.evidenceComplete !== true ||
    activationHeight === null ||
    declarationBlockHeight === null ||
    declarationBlockHeight < WORK_BATCH_MIN_DECLARATION_BLOCK_HEIGHT ||
    activationHeight !== declarationBlockHeight + 1 ||
    !declarationTxid ||
    !declarationBlockHash ||
    Object.values(declarationPosition).some(value => value === null) ||
    declarationPosition.recordOrdinal !== 0 ||
    !workBatchDeclarationPaymentOrderValid({ txid: declarationTxid, ...declarationPosition }) ||
    !evidenceCommitment ||
    typeof evidenceCommitment.model !== "string" ||
    !evidenceCommitment.model ||
    !normalizedTxid(evidenceCommitment.sha256) ||
    exactSafeInteger(evidenceCommitment.payloadBytes, { positive: true }) === null ||
    blockHeight < activationHeight
  ) {
    return { commitment: null, evaluation: null };
  }
  // Authority is supplied only after the caller verifies exact declaration
  // evidence. Its commitment, not the operator write switch, binds replay.
  const commitment = {
    activationHeight,
    declaration: {
      txid: declarationTxid,
      blockHash: declarationBlockHash,
      blockHeight: declarationBlockHeight,
      ...declarationPosition,
    },
    evidenceCommitment: {
      model: evidenceCommitment.model,
      payloadBytes: evidenceCommitment.payloadBytes,
      sha256: evidenceCommitment.sha256,
    },
  };
  return { commitment, evaluation: commitment };
}

function normalizedWorkMailBatchV1ReplayContext({ blockHeight, workMailBatchV1 }) {
  const pins = normalizeWorkMailBatchDeclarationPins({ ...workMailBatchV1?.declaration,
    activationHeight: workMailBatchV1?.activationHeight });
  const evidence = workMailBatchV1?.evidenceCommitment;
  if (!pins || workMailBatchV1?.canonical !== true || workMailBatchV1?.confirmed !== true ||
      workMailBatchV1?.evidenceComplete !== true || blockHeight < pins.activationHeight ||
      evidence?.model !== WORK_MAIL_BATCH_DECLARATION_COMMITMENT_MODEL ||
      !normalizedTxid(evidence?.sha256) || exactSafeInteger(evidence?.payloadBytes, { positive: true }) === null) {
    return { commitment: null, evaluation: null };
  }
  const { activationHeight, ...declaration } = pins;
  const commitment = { activationHeight, declaration,
    evidenceCommitment: { model: evidence.model, payloadBytes: evidence.payloadBytes, sha256: evidence.sha256 } };
  return { commitment, evaluation: commitment };
}

export const INCEPTION_H_MINUS_ONE_REPAIR_HEIGHT = 975611;

// A witnessed INCB oracle is separate from the immutable AMO opening state.
// Legacy replay without a witness remains byte-for-byte unchanged.
export function normalizeInceptionHMinusOneWitness(witness, options) {
  if (!witness) return null;
  const opening = options.openingEconomicState;
  const commitment = workAmoV5CanonicalStateCommitment(opening);
  const exact = (value) => typeof value === "string" && /^(0|[1-9][0-9]*)$/u.test(value);
  if (Number(options.expectedBlockHeight) < INCEPTION_H_MINUS_ONE_REPAIR_HEIGHT ||
      witness.model !== "canonical-incb-h-minus-one-summary-witness-v1" ||
      witness.network !== "livenet" || witness.status !== "green" ||
      witness.blockHeight !== options.expectedBlockHeight - 1 ||
      witness.blockHash !== options.expectedPreviousBlockHash ||
      !/^[0-9a-f]{64}$/u.test(witness.blockHash) ||
      !/^[0-9a-f]{64}$/u.test(witness.canonicalSummaryHash) ||
      !/^[0-9a-f]{24}$/u.test(witness.snapshotId) ||
      !exact(witness.networkValueQ8) || !exact(witness.dnsOverlayQ8) ||
      !exact(witness.openingNetworkValueQ8) ||
      witness.openingNetworkValueQ8 !== opening.networkValueQ8 ||
      BigInt(witness.networkValueQ8) !== BigInt(opening.networkValueQ8) + BigInt(witness.dnsOverlayQ8) ||
      witness.openingStateCommitment?.model !== commitment.model ||
      witness.openingStateCommitment?.sha256 !== commitment.sha256 ||
      witness.openingStateCommitment?.payloadBytes !== commitment.payloadBytes) {
    throw new TypeError("work-amo-incb-h-minus-one-witness-invalid");
  }
  return {model: witness.model, network: witness.network, status: witness.status,
    blockHeight: witness.blockHeight, blockHash: witness.blockHash,
    snapshotId: witness.snapshotId, canonicalSummaryHash: witness.canonicalSummaryHash,
    networkValueQ8: witness.networkValueQ8, dnsOverlayQ8: witness.dnsOverlayQ8,
    openingNetworkValueQ8: witness.openingNetworkValueQ8,
    openingStateCommitment: commitment};
}

// Recipient issuance rounds once over the complete matched WORK amount. Each
// accepted send receives only the difference from the previous recipient total,
// so ordering does not change supply and earlier sends are never counted twice.
export function inceptionAttachmentIncrement(amount, q16, priorSends, networkValueQ8) {
  const toSubatoms = (send) => send.amountStorageModel === WORK_SUBATOM_PROJECTION_MODEL
    ? BigInt(send.amountSubatoms)
    : BigInt(send.amountAtoms) * (WORK_AMO_V8_MOVEMENT_DENOMINATOR / WORK_AMO_V5_MOVEMENT_DENOMINATOR);
  const prior = priorSends.reduce((sum, send) => sum + toSubatoms(send), 0n);
  const current = q16 ? BigInt(amount) : BigInt(amount) *
    (WORK_AMO_V8_MOVEMENT_DENOMINATOR / WORK_AMO_V5_MOVEMENT_DENOMINATOR);
  const valueBefore = prior * BigInt(networkValueQ8) / WORK_AMO_V8_MOVEMENT_DENOMINATOR;
  const valueAfter = (prior + current) * BigInt(networkValueQ8) / WORK_AMO_V8_MOVEMENT_DENOMINATOR;
  return {valueQ8: valueAfter - valueBefore,
    issuanceUnits: valueAfter / WORK_AMO_VALUE_Q8_SCALE - valueBefore / WORK_AMO_VALUE_Q8_SCALE};
}

function inceptionWitnessAttribution(replay) {
  const parents = replay.events.filter((event) => event.valid && event.protocol === "pwm1" &&
    event.parsed?.tokenFamily === "INCB").map((event) => ({txid: event.txid,
      position: event.position, recipients: event.output?.recipients ?? []}));
  const transfers = replay.events.filter((event) => event.valid && event.protocol === "pwt1" &&
    event.parsed?.kind === "send" && event.output?.tokenId === WORK_TOKEN_ID &&
    parents.some((parent) => parent.txid === event.txid &&
      parent.recipients.some((recipient) => recipient.address === event.output.recipientAddress)))
    .map((event) => ({identity: event.stateDelta.movement.identity,
      movement: event.stateDelta.movement, recipientAddress: event.output.recipientAddress}));
  return {parents, transfers};
}

// A block's replay records with one record for each event that a governed record
// derives, such as the mints of a bond, at that event's own position. A list that
// already holds them is returned as it is.
export function workAmoV5ReplayRecordsWithDerived(storedRecords) {
  if (storedRecords.some((record) => record?.rawCandidate === false)) {
    return storedRecords;
  }
  const records = storedRecords.map(withRecipientEnvelopes);
  const derivedRecords = records.flatMap((parent) =>
    (Array.isArray(parent?.derived) ? parent.derived : []).map(
      (derived) => {
        const derivedProtocol = [
          "pwid1",
          "pwt1",
        ].includes(derived.protocol)
          ? derived.protocol
          : "pwt1";
        const projection = {
          ...derived,
          derived: true,
          kind: derived.kind,
          position: derived.projectionPosition,
          protocol: derivedProtocol,
          reasonCode: "",
          txid: parent.txid,
          valid: true,
        };
        return {
          chargesTransactionFee: false,
          derived: true,
          outcome: {
            kind: workAmoV5ConsensusEventKind(
              derivedProtocol,
              true,
            ),
            reasonCode: "",
            semanticKind: derived.kind,
            valid: true,
          },
          output: {
            projection,
          },
          parentPosition: parent.position,
          position: derived.projectionPosition,
          protocol: derivedProtocol,
          rawCandidate: false,
          rawWitness: {
            descriptor: derived,
            model: "canonical-work-amo-v5-derived-child-v1",
            parentPosition: parent.position,
            parentProtocol: parent.protocol,
          },
          parentTransitionChainCommitmentAfter:
            derived.parentTransitionChainCommitmentAfter,
          stateDelta: {
            baseContributions: [],
            creditFixedQ8: "0",
            creditFixedSats: "0",
            economicOutputs: [],
          },
          transactionMinerFeeSats:
            parent.transactionMinerFeeSats,
          transactionProtocolRecordCount:
            parent.transactionProtocolRecordCount,
          txid: parent.txid,
        };
      },
    ),
  );
  return derivedRecords.length === 0
    ? records
    : [...records, ...derivedRecords].sort((left, right) =>
        comparePositions(left.position, right.position),
      );
}

export function replayWorkAmoV5RawBlock(options = {}) {
  const witness = normalizeInceptionHMinusOneWitness(options.inceptionHMinusOneWitness, options);
  if (!witness) {
    const replay = replayWorkAmoV5RawBlockInternal({...options, inceptionFrozenMovements: null});
    if (Number(options.expectedBlockHeight) >= INCEPTION_H_MINUS_ONE_REPAIR_HEIGHT &&
        inceptionWitnessAttribution(replay).parents.length) {
      const error = new TypeError("work-amo-incb-h-minus-one-witness-required");
      error.acceptedInceptionTxids = [...new Set(inceptionWitnessAttribution(replay).parents.map((parent) => parent.txid))];
      throw error;
    }
    return replay;
  }
  // Discovery is never persisted. Only the second replay is committed, and
  // its exact admitted parents/recipients/transfers must reproduce discovery.
  const discovery = replayWorkAmoV5RawBlockInternal({...options, inceptionHMinusOneWitness: witness, inceptionFrozenMovements: null});
  const attribution = inceptionWitnessAttribution(discovery);
  if (!attribution.parents.length) return discovery;
  const replay = replayWorkAmoV5RawBlockInternal({...options, inceptionHMinusOneWitness: witness,
    inceptionFrozenMovements: new Set(attribution.transfers.map((item) => item.identity))});
  if (JSON.stringify(inceptionWitnessAttribution(replay)) !== JSON.stringify(attribution)) {
    throw new TypeError("work-amo-incb-witness-admission-changed");
  }
  return replay;
}

function replayWorkAmoV5RawBlockInternal({
  blockHeaderHex,
  blockTransactions,
  expectedBlockHash,
  expectedBlockHeight,
  expectedPreviousBlockHash,
  records,
  openingEconomicState,
  openingGenericState,
  openingIdState,
  openingWorkState,
  referenceBlockWitnesses = [],
  workAmoV6 = null,
  workAmoV8 = null,
  expandedLiquidity = null,
  expandedLiquidityV2 = null,
  workBatchV1 = null,
  workMailBatchV1 = null,
  inceptionHMinusOneWitness = null,
  inceptionFrozenMovements = null,
} = {}) {
  const openingValidation = validateWorkAmoV5SufficientState(
    openingEconomicState,
  );
  if (!openingValidation.valid) {
    throw new TypeError(
      `work-amo-v5-raw-opening-economic-state-invalid:${openingValidation.reasonCode}`,
    );
  }
  const requiredBlockHash = normalizedTxid(expectedBlockHash);
  const expandedPins = normalizeExpandedLiquidityPins(expandedLiquidity);
  const expandedContext = expandedPins && expandedLiquidityPositionEligible(expandedLiquidity, {
    blockHeight: expectedBlockHeight, blockHash: requiredBlockHash, blockTransactionIndex: Number.MAX_SAFE_INTEGER,
  }) ? expandedPins : null;
  // Sealing a block without a declaration it was given would end the tier for good.
  const expandedV2Context = expandedLiquidityV2 && normalizeExpandedLiquidityV2Pins(expandedLiquidityV2);
  if (expandedLiquidityV2 && !expandedLiquidityV2PositionEligible(expandedLiquidityV2, {
    blockHeight: expectedBlockHeight, blockHash: requiredBlockHash, blockTransactionIndex: Number.MAX_SAFE_INTEGER,
  })) {
    throw new TypeError("work-amo-expanded-liquidity-v2-context-invalid");
  }
  const requiredPreviousBlockHash =
    normalizedTxid(expectedPreviousBlockHash);
  const requiredBlockHeight = exactSafeInteger(expectedBlockHeight, {
    positive: true,
  });
  if (
    !requiredBlockHash ||
    !requiredPreviousBlockHash ||
    requiredBlockHeight === null ||
    requiredBlockHeight < WORK_AMO_V5_ACTIVATION_HEIGHT ||
    openingValidation.state.throughBlockHeight !==
      requiredBlockHeight - 1 ||
    openingValidation.state.throughBlockHash !==
      requiredPreviousBlockHash
  ) {
    throw new TypeError("work-amo-v5-raw-block-envelope-invalid");
  }
  const fullBlockEnvelope = canonicalFullBlockEnvelope(
    blockTransactions,
    blockHeaderHex,
    requiredBlockHash,
    requiredBlockHeight,
    requiredPreviousBlockHash,
  );
  const genericOpeningState = strictGenericStateFromProjection(
    openingGenericState,
    openingValidation.state.genericTokenStateCommitment,
  );
  const idOpeningState = strictIdStateFromProjection(
    openingIdState,
    openingValidation.state.idStateCommitment,
  );
  const workOpeningState = strictWorkStateFromProjection(
    openingWorkState,
    openingValidation.state.tokenStateCommitment,
  );
  const ordered = (Array.isArray(records) ? records : [])
    .map(canonicalRecord)
    .map((record) => ({
      ...record,
      canonicalBlockTimeMs: fullBlockEnvelope.blockTimeMs,
    }))
    .sort((left, right) =>
      comparePositions(left.position, right.position),
    );
  const positionKeys = new Set();
  const txidByBlockTransactionIndex = new Map();
  const blockTransactionIndexByTxid = new Map();
  const transactionWitnessByTxid = new Map(
    [...fullBlockEnvelope.transactionsByTxid]
      .filter(([, transaction]) =>
        Boolean(transaction.transactionWitnessCommitment),
      )
      .map(([txid, transaction]) => [
        txid,
        transaction.transactionWitnessCommitment,
      ]),
  );
  for (const record of ordered) {
    if (
      record.position.blockHeight !== requiredBlockHeight ||
      record.position.blockHash !== requiredBlockHash
    ) {
      throw new TypeError(
        "work-amo-v5-raw-record-outside-expected-block",
      );
    }
    const key = canonicalPositionKey(record.position);
    if (positionKeys.has(key)) {
      throw new TypeError("work-amo-v5-raw-position-duplicated");
    }
    positionKeys.add(key);
    const txidAtIndex = txidByBlockTransactionIndex.get(
      record.position.blockTransactionIndex,
    );
    if (txidAtIndex && txidAtIndex !== record.txid) {
      throw new TypeError(
        "work-amo-v5-raw-block-index-txid-conflict",
      );
    }
    txidByBlockTransactionIndex.set(
      record.position.blockTransactionIndex,
      record.txid,
    );
    const indexForTxid = blockTransactionIndexByTxid.get(record.txid);
    if (
      indexForTxid !== undefined &&
      indexForTxid !== record.position.blockTransactionIndex
    ) {
      throw new TypeError(
        "work-amo-v5-raw-txid-block-index-conflict",
      );
    }
    blockTransactionIndexByTxid.set(
      record.txid,
      record.position.blockTransactionIndex,
    );
    const embeddedTxid = normalizedTxid(record.tx?.txid);
    if (embeddedTxid && embeddedTxid !== record.txid) {
      throw new TypeError(
        "work-amo-v5-raw-record-txid-witness-conflict",
      );
    }
  }
  assertRawRecordTransactionParity(ordered, fullBlockEnvelope);
  const readsByTransaction = new Map();
  for (const record of ordered) {
    const reads = readsByTransaction.get(record.tx) ?? new Map();
    readsByTransaction.set(record.tx, reads);
    transactionReadsByRecord.set(record, reads);
  }
  const ordinalsByTransactionVout = new Map();
  for (const record of ordered) {
    const key = [
      record.txid,
      record.position.protocolVout,
    ].join(":");
    const ordinals = ordinalsByTransactionVout.get(key) ?? [];
    ordinals.push(record.position.recordOrdinal);
    ordinalsByTransactionVout.set(key, ordinals);
  }
  for (const ordinals of ordinalsByTransactionVout.values()) {
    ordinals.sort((left, right) => left - right);
    if (
      ordinals.some((ordinal, index) => ordinal !== index)
    ) {
      throw new TypeError(
        "work-amo-v5-raw-record-ordinal-set-incomplete",
      );
    }
  }
  const v6Replay = normalizedWorkAmoV6ReplayContext({
    blockHeight: requiredBlockHeight,
    records: ordered,
    referenceBlockWitnesses,
    workAmoV6,
  });
  const v7Replay = normalizedWorkAmoV8ReplayContext({
    blockHeight: requiredBlockHeight,
    workAmoV8,
    workState: workOpeningState,
  });
  const batchReplay = normalizedWorkBatchV1ReplayContext({
    blockHeight: requiredBlockHeight,
    workBatchV1,
  });
  const mailBatchReplay = normalizedWorkMailBatchV1ReplayContext({
    blockHeight: requiredBlockHeight, workMailBatchV1,
  });
  const countsByTxid = new Map();
  const protocolRecordCountsByTxid = new Map();
  const validPwaRecordCountsByTxid = new Map();
  for (const record of ordered) {
    countsByTxid.set(
      record.txid,
      (countsByTxid.get(record.txid) ?? 0) + 1,
    );
    const protocolKey = `${record.txid}:${record.protocol}`;
    protocolRecordCountsByTxid.set(
      protocolKey,
      (protocolRecordCountsByTxid.get(protocolKey) ?? 0) + 1,
    );
    if (
      record.protocol === "pwa1" &&
      parseWorkAmoUsdQuoteRecord(record.message)
    ) {
      validPwaRecordCountsByTxid.set(
        record.txid,
        (validPwaRecordCountsByTxid.get(record.txid) ?? 0) + 1,
      );
    }
  }
  for (const record of ordered) {
    const declared = exactSafeInteger(
      record.transactionProtocolRecordCount,
      { positive: true },
    );
    if (declared !== countsByTxid.get(record.txid)) {
      throw new TypeError(
        "work-amo-v5-raw-transaction-record-count-invalid",
      );
    }
  }
  let economicState = structuredClone(openingValidation.state);
  const economicRuntime = createEconomicRuntime(economicState);
  let genericState = genericOpeningState;
  let idState = idOpeningState;
  let workState = workOpeningState;
  const blockOpeningEconomicState = {
    networkValueQ8: inceptionHMinusOneWitness?.networkValueQ8 ?? economicState.networkValueQ8,
  };
  const nextDerivedOrdinalByTransactionVout = new Map();
  for (const record of ordered) {
    const key = [
      record.txid,
      record.position.protocolVout,
    ].join(":");
    nextDerivedOrdinalByTransactionVout.set(
      key,
      Math.max(
        nextDerivedOrdinalByTransactionVout.get(key) ?? 0,
        record.position.recordOrdinal + 1,
      ),
    );
  }
  const claimedByTxid = new Map();
  const workAggregateRegistryGroupsByTxid =
    workAggregateRegistryGroups(ordered);
  const incbParentsByTxid = new Map();
  const outcomes = new Map();
  const events = [];
  const feeTransitions = [];
  const validTxids = new Set();
  const workSendsByTxid = new Map();
  let transitionChainCommitment = rawTransitionChainCommitment({
    block: {
      blockDescriptorCommitment:
        fullBlockEnvelope.blockDescriptorCommitment,
      blockDescriptorModel:
        fullBlockEnvelope.blockDescriptorModel,
      blockHash: requiredBlockHash,
      blockHeight: requiredBlockHeight,
      blockTransactionCount:
        fullBlockEnvelope.blockTransactionCount,
      previousBlockHash: requiredPreviousBlockHash,
      protocolRecordCount: ordered.length,
      transactionCount: countsByTxid.size,
    },
    model: WORK_AMO_V5_RAW_TRANSITION_CHAIN_MODEL,
    ...(inceptionHMinusOneWitness ? {inceptionHMinusOneWitness} : {}),
    openingStateCommitment:
      workAmoV5CanonicalStateCommitment(economicState),
    ...(v6Replay.commitment
      ? { workAmoV6: v6Replay.commitment }
      : {}),
    ...(v7Replay.commitment
      ? { workAmoV8: v7Replay.commitment }
      : {}),
    ...(expandedContext ? { expandedLiquidity: expandedContext } : {}),
    ...(expandedV2Context ? { expandedLiquidityV2: expandedV2Context } : {}),
    ...(batchReplay.commitment
      ? { workBatchV1: batchReplay.commitment }
      : {}),
    ...(mailBatchReplay.commitment
      ? { workMailBatchV1: mailBatchReplay.commitment }
      : {}),
  });
  for (let index = 0; index < ordered.length; index += 1) {
    const record = ordered[index];
    const claimedBefore = new Set(
      claimedByTxid.get(record.txid) ?? [],
    );
    const outcome = record.rawDecodeValid === false
      ? invalidOutcome(
          record.rawDecodeReasonCode,
          null,
          "protocol-event-invalid",
        )
      : evaluateReadableRecord(record, {
          blockOpeningEconomicState,
          inceptionHMinusOneWitness,
          claimedByTxid,
          countsByTxid,
          economicState,
          economicRuntime,
          genericState,
          idState,
          incbParentsByTxid,
          protocolRecordCountsByTxid,
          validPwaRecordCountsByTxid,
          workAmoV6: v6Replay.evaluation,
          workAmoV8: v7Replay.evaluation,
          expandedLiquidity: expandedContext,
          expandedLiquidityV2: expandedV2Context,
          workBatchV1: batchReplay.evaluation,
          workMailBatchV1: mailBatchReplay.evaluation,
          workAggregateRegistryGroupsByTxid,
          workSendsByTxid,
          workState,
        });
    const normalized = outcome.valid === true
      ? {
          ...outcome,
          reasonCode: "",
          stateDelta: normalizeStateDelta(outcome.stateDelta),
          valid: true,
        }
      : {
          ...invalidOutcome(
            String(
              outcome.reasonCode ??
                "work-amo-v5-raw-record-invalid",
            ),
            outcome.parsed,
            outcome.semanticKind,
          ),
          output: outcome.output ?? null,
        };
    const stateMutations = stateMutationProjection({
      genericCandidate: normalized.genericState,
      genericCurrent: genericState,
      idCandidate: normalized.idState,
      idCurrent: idState,
      workCandidate: normalized.workState,
      workCurrent: workState,
    });
    if (normalized.valid) {
      if (inceptionFrozenMovements?.has(normalized.stateDelta.movement?.identity)) {
        normalized.stateDelta.movementFrozenNetworkValueQ8 = inceptionHMinusOneWitness.networkValueQ8;
      }
      const applied = applyEconomicDelta(
        economicState,
        normalized.stateDelta,
        { mutate: true, runtime: economicRuntime },
      );
      economicState = applied.state;
      commitGenericState(genericState, normalized.genericState);
      commitIdState(idState, normalized.idState);
      commitWorkState(workState, normalized.workState);
      if (normalized.claimed) {
        claimedByTxid.set(record.txid, normalized.claimed);
      }
      if (
        record.protocol === "pwm1" &&
        normalized.parsed?.tokenFamily === "INCB"
      ) {
        incbParentsByTxid.set(record.txid, {
          position: record.position,
          recipients:
            normalized.output?.recipients ?? [],
        });
      }
      if (
        record.protocol === "pwt1" &&
        normalized.parsed?.kind === "send" &&
        normalized.output?.tokenId === WORK_TOKEN_ID
      ) {
        const sends = workSendsByTxid.get(record.txid) ?? [];
        sends.push({
          ...(normalized.output.amountSubatoms
            ? {
                amountStorageModel:
                  WORK_SUBATOM_PROJECTION_MODEL,
                amountSubatoms:
                  normalized.output.amountSubatoms,
              }
            : {
                amountAtoms:
                  normalized.output.amountAtoms,
              }),
          position: record.position,
          recipientAddress:
            normalized.output.recipientAddress,
        });
        workSendsByTxid.set(record.txid, sends);
      }
      if (
        record.protocol !== "pwb1" &&
        normalized.chargesTransactionFee !== false
      ) {
        validTxids.add(record.txid);
      }
      normalized.networkValueBeforeQ8 =
        applied.networkValueBeforeQ8;
      normalized.networkValueAfterQ8 =
        applied.networkValueAfterQ8;
      normalized.bondContributionQ8 =
        applied.bondContributionQ8;
    } else {
      const networkValueQ8 = economicState.networkValueQ8;
      normalized.networkValueBeforeQ8 = networkValueQ8;
      normalized.networkValueAfterQ8 = networkValueQ8;
      normalized.bondContributionQ8 = "0";
    }
    const claimedAfter = normalized.valid
      ? normalized.claimed
      : claimedBefore;
    delete normalized.claimed;
    delete normalized.genericState;
    delete normalized.idState;
    delete normalized.workState;
    const derivedPositionKey = [
      record.txid,
      record.position.protocolVout,
    ].join(":");
    normalized.derived = (Array.isArray(normalized.derived)
      ? normalized.derived
      : []
    ).map((derived, derivedIndex) => {
      const derivedOrdinal =
        nextDerivedOrdinalByTransactionVout.get(
          derivedPositionKey,
        );
      nextDerivedOrdinalByTransactionVout.set(
        derivedPositionKey,
        derivedOrdinal + 1,
      );
      const projectionPosition = {
        ...record.position,
        recordOrdinal: derivedOrdinal,
      };
      return {
        ...derived,
        chargesTransactionFee: false,
        claimsEconomicOutputs: false,
        containerPosition: record.position,
        derivedId: [
          record.txid,
          projectionPosition.blockHeight,
          projectionPosition.blockTransactionIndex,
          projectionPosition.protocolVout,
          projectionPosition.recordOrdinal,
        ].join(":"),
        derivedIndex,
        materializationPosition:
          derived.attachmentAppliedAtPosition ?? record.position,
        economicDelta: false,
        projectionPosition,
        rawCandidate: false,
      };
    });
    normalized.derived = projectionValue(normalized.derived);
    normalized.output = projectionValue(normalized.output);
    normalized.parsed = projectionValue(normalized.parsed);
    normalized.projection = eventProjection(record, normalized);
    normalized.transition = normalized.valid
      ? normalized.stateDelta
      : null;
    const derivedForCommitment = structuredClone(
      normalized.derived ?? [],
    );
    transitionChainCommitment = advanceRawTransitionChain(
      transitionChainCommitment,
      {
        bondContributionQ8: normalized.bondContributionQ8,
        decode: {
          reasonCode: record.rawDecodeReasonCode,
          valid: record.rawDecodeValid,
        },
        derived: derivedForCommitment,
        kind: "protocol-event",
        networkValueAfterQ8: normalized.networkValueAfterQ8,
        networkValueBeforeQ8: normalized.networkValueBeforeQ8,
        newlyClaimedVouts: newlyClaimedVouts(
          claimedBefore,
          claimedAfter,
        ),
        output: normalized.output,
        position: record.position,
        protocol: record.protocol,
        rawRecordWitnessCommitment:
          rawRecordWitnessCommitment(
            record,
            transactionWitnessByTxid.get(record.txid),
          ),
        reasonCode: normalized.reasonCode,
        semanticKind: normalized.semanticKind,
        stateDelta: normalized.stateDelta,
        stateMutations,
        txid: record.txid,
        valid: normalized.valid,
      },
    );
    normalized.transitionChainCommitmentAfter =
      transitionChainCommitment;
    normalized.derived = normalized.derived.map((derived) => ({
      ...derived,
      parentTransitionChainCommitmentAfter:
        transitionChainCommitment,
    }));
    outcomes.set(recordKey(record), normalized);
    events.push({
      derived: structuredClone(normalized.derived ?? []),
      output: {
        ...(normalized.output ?? {}),
        projection: normalized.projection,
      },
      parsed: structuredClone(normalized.parsed),
      position: record.position,
      protocol: record.protocol,
      reasonCode: normalized.reasonCode,
      semanticKind: normalized.semanticKind,
      stateDelta: normalized.stateDelta,
      transitionChainCommitmentAfter:
        transitionChainCommitment,
      txid: record.txid,
      valid: normalized.valid,
    });

    const next = ordered[index + 1];
    if (next?.txid === record.txid) {
      continue;
    }
    const feeSats = BigInt(record.transactionMinerFeeSats);
    if (validTxids.has(record.txid)) {
      const applied = applyEconomicDelta(economicState, {
        creditFixedSats: feeSats.toString(),
      }, { mutate: true, runtime: economicRuntime });
      economicState = applied.state;
      const feeTransition = {
        creditFixedQ8Added: (
          feeSats * WORK_AMO_V5_NETWORK_VALUE_Q8_SCALE
        ).toString(),
        networkValueAfterQ8: applied.networkValueAfterQ8,
        networkValueBeforeQ8: applied.networkValueBeforeQ8,
        transactionMinerFeeSats: feeSats.toString(),
        txid: record.txid,
        valid: true,
      };
      transitionChainCommitment = advanceRawTransitionChain(
        transitionChainCommitment,
        { kind: "transaction-fee", ...feeTransition },
      );
      feeTransitions.push({
        ...feeTransition,
        transitionChainCommitmentAfter:
          transitionChainCommitment,
      });
    } else {
      const value = economicState.networkValueQ8;
      const feeTransition = {
        creditFixedQ8Added: "0",
        networkValueAfterQ8: value,
        networkValueBeforeQ8: value,
        reasonCode: "work-amo-v5-invalid-only-transaction",
        transactionMinerFeeSats: feeSats.toString(),
        txid: record.txid,
        valid: false,
      };
      transitionChainCommitment = advanceRawTransitionChain(
        transitionChainCommitment,
        { kind: "transaction-fee", ...feeTransition },
      );
      feeTransitions.push({
        ...feeTransition,
        transitionChainCommitmentAfter:
          transitionChainCommitment,
      });
    }
  }
  const publicGenericState = genericProjectionFromState(genericState);
  const publicIdState = idProjectionFromState(idState);
  const publicWorkState = workProjectionFromState(workState);
  const genericTokenStateCommitment =
    workAmoV5RawGenericStateCommitment(publicGenericState);
  const idStateCommitment =
    workAmoV5RawIdStateCommitment(publicIdState);
  const tokenStateCommitment =
    v7Replay.commitment
      ? workAmoV8CanonicalTokenStateCommitment(publicWorkState)
      : workAmoV6CanonicalTokenStateCommitment(publicWorkState);
  const closingValidation = validateWorkAmoV5SufficientState({
    ...economicState,
    genericTokenStateCommitment,
    idStateCommitment,
    networkValueQ8: economicValue(
      economicState,
      economicRuntime,
    ).networkValueQ8.toString(),
    throughBlockHash: requiredBlockHash,
    throughBlockHeight: requiredBlockHeight,
    tokenStateCommitment,
  });
  if (!closingValidation.valid) {
    throw new TypeError(
      `work-amo-v5-raw-closing-economic-state-invalid:${closingValidation.reasonCode}`,
    );
  }
  economicState = closingValidation.state;
  const stateCommitment =
    workAmoV5CanonicalStateCommitment(economicState);
  transitionChainCommitment = advanceRawTransitionChain(
    transitionChainCommitment,
    {
      closingStateCommitment: stateCommitment,
      genericTokenStateCommitment,
      idStateCommitment,
      kind: "block-close",
      tokenStateCommitment,
    },
  );
  return {
    bip141Witness: fullBlockEnvelope.bip141Witness,
    blockDescriptorCommitment:
      fullBlockEnvelope.blockDescriptorCommitment,
    blockDescriptorModel:
      fullBlockEnvelope.blockDescriptorModel,
    blockTimeMs: fullBlockEnvelope.blockTimeMs,
    blockTransactionCount:
      fullBlockEnvelope.blockTransactionCount,
    derivedEventCount: events.reduce(
      (count, event) => count + event.derived.length,
      0,
    ),
    economicState,
    events,
    feeTransitions,
    genericState: publicGenericState,
    genericTokenStateCommitment,
    idState: publicIdState,
    idStateCommitment,
    outcomes,
    protocolRecordCount: ordered.length,
    rawProtocolCandidateCount:
      fullBlockEnvelope.rawProtocolCandidateCount,
    ...(v6Replay.commitment
      ? {
          referenceBlockWitnesses:
            v6Replay.referenceBlockWitnesses,
        }
      : {}),
    ...(v7Replay.commitment
      ? { workAmoV8: v7Replay.commitment }
      : {}),
    ...(expandedContext ? { expandedLiquidity: expandedContext } : {}),
    ...(expandedV2Context ? { expandedLiquidityV2: expandedV2Context } : {}),
    ...(batchReplay.commitment
      ? { workBatchV1: batchReplay.commitment }
      : {}),
    ...(mailBatchReplay.commitment
      ? { workMailBatchV1: mailBatchReplay.commitment }
      : {}),
    ...(inceptionHMinusOneWitness ? {inceptionHMinusOneWitness} : {}),
    records: ordered,
    stateCommitment,
    tokenStateCommitment,
    transitionChainCommitment,
    transitionChainModel: WORK_AMO_V5_RAW_TRANSITION_CHAIN_MODEL,
    transactionCount: countsByTxid.size,
    workState: publicWorkState,
  };
}

function baseEventProjection(event) {
  return {
    blockHash: event.position.blockHash,
    blockHeight: event.position.blockHeight,
    blockIndex: event.position.blockTransactionIndex,
    confirmed: true,
    protocol: event.protocol,
    protocolVout: event.position.protocolVout,
    recordOrdinal: event.position.recordOrdinal,
    txid: event.txid,
    valid: event.valid,
  };
}

function workListingProjectionFromCanonicalState(
  listing,
  preserved = null,
) {
  const v8 =
    listing?.saleAuthorization?.version ===
      WORK_AMO_V8_AUTH_VERSION;
  if (
    !v8 &&
    listing?.saleAuthorization?.version !==
      WORK_AMO_V6_AUTH_VERSION
  ) {
    return null;
  }
  const amountAtoms = v8
    ? ""
    : String(listing?.amountAtoms).trim();
  const amountSubatoms = v8
    ? workAmoV8ListingSubatoms(listing)
    : "";
  const listingId = normalizedTxid(listing?.listingId);
  const position = listingPosition(listing);
  if (
    !(v8 ? amountSubatoms : amountAtoms) ||
    !listingId ||
    !position?.blockHash ||
    !Number.isSafeInteger(position.blockHeight) ||
    !Number.isSafeInteger(position.blockTransactionIndex) ||
    !Number.isSafeInteger(position.protocolVout) ||
    !Number.isSafeInteger(position.recordOrdinal)
  ) {
    throw new TypeError(
      "work-amo-v5-listing-projection-position-invalid",
    );
  }
  return {
    ...(preserved &&
    typeof preserved === "object" &&
    !Array.isArray(preserved)
      ? preserved
      : {}),
    ...listing,
    amount: v8
      ? formatWorkSubatoms(amountSubatoms)
      : formatWorkAtomsAmo(amountAtoms),
    ...(v8
      ? {
          amountStorageModel: WORK_SUBATOM_PROJECTION_MODEL,
          amountSubatoms,
        }
      : { amountAtoms }),
    blockHash: position.blockHash,
    blockHeight: position.blockHeight,
    blockIndex: position.blockTransactionIndex,
    confirmed: true,
    listingId,
    protocol: "pwt1",
    protocolVout: position.protocolVout,
    recordOrdinal: position.recordOrdinal,
    ticker: "WORK",
    tokenId: WORK_TOKEN_ID,
    txid: listingId,
    valid: true,
  };
}

export function projectWorkAmoV5RawEvents(
  seedProjection,
  events,
  closingWorkState,
) {
  const seed =
    seedProjection &&
    typeof seedProjection === "object" &&
    !Array.isArray(seedProjection)
      ? seedProjection
      : {};
  const closing = normalizeWorkAmoV5RawWorkState(closingWorkState);
  const q16 =
    closing.amountStorageModel === WORK_SUBATOM_PROJECTION_MODEL;
  const preservedListings = new Map(
    (Array.isArray(seed.listings) ? seed.listings : [])
      .map((listing) => [
        normalizedTxid(listing?.listingId),
        listing,
      ])
      .filter(([listingId]) => Boolean(listingId)),
  );
  const next = {
    ...seed,
    closedListings: structuredClone(
      Array.isArray(seed.closedListings) ? seed.closedListings : [],
    ),
    ...(q16
      ? {
          amountStorageModel: WORK_SUBATOM_PROJECTION_MODEL,
          confirmedSupplySubatoms:
            closing.confirmedSupplySubatoms,
          decimals: 16,
          unitScale: WORK_SUBATOM_UNIT_SCALE.toString(),
        }
      : {
          confirmedSupplyAtoms:
            closing.confirmedSupplyAtoms,
        }),
    holders: closing.holders.map((holder) => ({
      ...holder,
      balance: q16
        ? formatWorkSubatoms(holder.balanceSubatoms)
        : holder.balanceAtoms,
      tokenId: WORK_TOKEN_ID,
    })),
    invalidEvents: structuredClone(
      Array.isArray(seed.invalidEvents) ? seed.invalidEvents : [],
    ),
    listings: closing.listings.map((listing) =>
      workListingProjectionFromCanonicalState(
        listing,
        preservedListings.get(
          normalizedTxid(listing?.listingId),
        ),
      ) ?? {
        ...listing,
        amount: q16
          ? formatWorkSubatoms(listing.amountSubatoms)
          : listing.amountAtoms,
        tokenId: WORK_TOKEN_ID,
      }
    ),
    mints: structuredClone(Array.isArray(seed.mints) ? seed.mints : []),
    sales: structuredClone(Array.isArray(seed.sales) ? seed.sales : []),
    transfers: structuredClone(
      Array.isArray(seed.transfers) ? seed.transfers : [],
    ),
  };
  if (Array.isArray(seed.transferBatches)) {
    next.transferBatches = structuredClone(seed.transferBatches);
  }
  if (q16) {
    delete next.confirmedSupplyAtoms;
  } else {
    delete next.confirmedSupplySubatoms;
  }
  for (const event of Array.isArray(events) ? events : []) {
    if (event.protocol !== "pwt1") {
      continue;
    }
    const projection = event.output?.projection ?? {};
    const referencedListing = preservedListings.get(
      normalizedTxid(event.parsed?.listingId),
    );
    const governedClosedListing =
      String(
        projection.closedListing?.saleAuthorization?.version ?? "",
      ).trim().toLowerCase();
    const closedListing =
      [
        WORK_AMO_V6_AUTH_VERSION,
        WORK_AMO_V8_AUTH_VERSION,
      ].includes(governedClosedListing)
        ? projection.closedListing
        : null;
    const governedReferencedListing =
      String(
        referencedListing?.saleAuthorization?.version ?? "",
      ).trim().toLowerCase();
    const referencedGovernedListing =
      [
        WORK_AMO_V6_AUTH_VERSION,
        WORK_AMO_V8_AUTH_VERSION,
      ].includes(governedReferencedListing)
        ? referencedListing
        : null;
    const tokenId = normalizedTxid(
      event.parsed?.tokenId ??
        event.parsed?.saleAuthorization?.tokenId ??
        projection.listing?.saleAuthorization?.tokenId ??
        closedListing?.saleAuthorization?.tokenId ??
        referencedGovernedListing?.saleAuthorization?.tokenId,
    );
    if (tokenId !== WORK_TOKEN_ID) {
      continue;
    }
    const base = baseEventProjection(event);
    if (!event.valid) {
      next.invalidEvents.push({
        ...base,
        attemptedKind: event.parsed?.kind ?? "unknown",
        kind: "token-event-invalid",
        reasonCode: event.reasonCode,
        tokenId: WORK_TOKEN_ID,
      });
      continue;
    }
    if (event.parsed?.kind === "list") {
      const listingId = normalizedTxid(
        projection.listing?.listingId,
      );
      // The verified fee output is recorded on the opening event, not in
      // canonical listing state. Keep it on the row so later blocks carry it.
      const openingFee = Array.isArray(projection.liquidityFees)
        ? { liquidityFees: structuredClone(projection.liquidityFees) }
        : Number.isSafeInteger(projection.liquidityFeeVout)
        ? {
            liquidityFeeSats: projection.liquidityFeeSats,
            liquidityFeeVout: projection.liquidityFeeVout,
          }
        : null;
      const materialized = projection.listing
        ? workListingProjectionFromCanonicalState(
            projection.listing,
            openingFee
              ? { ...preservedListings.get(listingId), ...openingFee }
              : preservedListings.get(listingId),
          )
        : null;
      const index = next.listings.findIndex(
        (listing) =>
          listing.listingId === projection.listing?.listingId,
      );
      if (materialized) {
        preservedListings.set(listingId, materialized);
        if (index >= 0) {
          next.listings[index] = materialized;
        }
      }
    } else if (event.parsed?.kind === "mint") {
      next.mints.push({
        ...base,
        ...(q16
          ? {
              amountStorageModel:
                WORK_SUBATOM_PROJECTION_MODEL,
              amountSubatoms:
                projection.amountSubatoms,
            }
          : { amountAtoms: event.parsed.amountAtoms }),
        minterAddress: projection.recipientAddress,
        paidSats: WORK_AMO_V5_WORK_MINT_PAYMENT_SATS,
        ticker: "WORK",
        tokenId: WORK_TOKEN_ID,
      });
    } else if (event.parsed?.kind === "batch" || event.parsed?.kind === "mail-batch") {
      next.transferBatches ??= [];
      if (!next.transferBatches.some(batch => batch.txid === base.txid &&
          batch.protocolVout === base.protocolVout && batch.recordOrdinal === base.recordOrdinal)) {
        next.transferBatches.push({
          ...base,
          amountStorageModel: WORK_SUBATOM_PROJECTION_MODEL,
          amountSubatoms: event.parsed.totalAmountSubatoms,
          amountVersion: event.parsed.amountVersion,
          batchPayloadCommitment: projection.batchPayloadCommitment,
          ...(event.parsed.kind === "mail-batch" ? { mailEnvelope: structuredClone(projection.mailEnvelope) } : {}),
          batchRegistryPaymentSats: WORK_AMO_V5_MIN_PAYMENT_SATS,
          kind: "token-transfer-batch",
          movementAmountSubatoms: projection.movementAmountSubatoms,
          paidSats: WORK_AMO_V5_MIN_PAYMENT_SATS,
          recipientCount: event.parsed.recipientCount,
          recipients: structuredClone(event.parsed.recipients),
          senderAddress: projection.senderAddress,
          ticker: "WORK",
          tokenId: WORK_TOKEN_ID,
          totalAmountSubatoms: event.parsed.totalAmountSubatoms,
          transferVersion: event.parsed.amountVersion,
          transitionChainCommitmentAfter: event.transitionChainCommitmentAfter,
        });
      }
      for (const child of event.derived ?? []) {
        if (child.kind !== "token-transfer" || child.transferVersion !== event.parsed.amountVersion) {
          continue;
        }
        next.transfers.push({
          ...baseEventProjection({ ...event, position: child.projectionPosition }),
          amountStorageModel: WORK_SUBATOM_PROJECTION_MODEL,
          amountSubatoms: child.amountSubatoms,
          amountVersion: event.parsed.amountVersion,
          batchRecipientCount: child.batchRecipientCount,
          batchPayloadCommitment: child.batchPayloadCommitment,
          ...(event.parsed.kind === "mail-batch" ? { mailEnvelope: child.mailEnvelope } : {}),
          batchRecipientIndex: child.batchRecipientIndex,
          batchTotalAmountSubatoms: child.batchTotalAmountSubatoms,
          chargesTransactionFee: false,
          claimsEconomicOutputs: false,
          containerPosition: child.containerPosition,
          dataBytes: 0,
          derivedId: child.derivedId,
          economicDelta: false,
          minerFeeSats: 0,
          parentTransitionChainCommitmentAfter: child.parentTransitionChainCommitmentAfter,
          paidSats: 0,
          rawCandidate: false,
          recipientAddress: child.recipientAddress,
          registryMutationFeeSats: 0,
          senderAddress: child.senderAddress,
          ticker: "WORK",
          tokenId: WORK_TOKEN_ID,
          transferVersion: event.parsed.amountVersion,
        });
      }
    } else if (event.parsed?.kind === "send") {
      next.transfers.push({
        ...base,
        ...(q16
          ? {
              amountStorageModel:
                WORK_SUBATOM_PROJECTION_MODEL,
              amountSubatoms:
                event.parsed.amountSubatoms,
            }
          : { amountAtoms: event.parsed.amountAtoms }),
        paidSats: WORK_AMO_V5_MIN_PAYMENT_SATS,
        recipientAddress: event.parsed.recipientAddress,
        senderAddress: projection.senderAddress,
        ticker: "WORK",
        tokenId: WORK_TOKEN_ID,
      });
    } else if (event.parsed?.kind === "seal") {
      const listingId = normalizedTxid(
        projection.listing?.listingId,
      );
      const materialized = projection.listing
        ? workListingProjectionFromCanonicalState(
            projection.listing,
            preservedListings.get(listingId),
          )
        : null;
      const index = next.listings.findIndex(
        (listing) =>
          listing.listingId === projection.listing?.listingId,
      );
      if (materialized) {
        const sealedListing = {
          ...materialized,
          sealBlockHash: base.blockHash,
          sealBlockHeight: base.blockHeight,
          sealBlockIndex: base.blockIndex,
          sealConfirmed: true,
          sealProtocolVout: base.protocolVout,
          sealRecordOrdinal: base.recordOrdinal,
          sealTxid: event.txid,
        };
        preservedListings.set(listingId, sealedListing);
        if (index >= 0) {
          next.listings[index] = sealedListing;
        }
      }
    } else if (event.parsed?.kind === "buy") {
      const listingId = normalizedTxid(
        projection.listing?.listingId,
      );
      const listing = projection.listing
        ? workListingProjectionFromCanonicalState(
            projection.listing,
            preservedListings.get(listingId),
          )
        : null;
      next.sales.push(
        listing
          ? {
              ...listing,
              ...base,
              buyerAddress: projection.buyerAddress,
              ticker: "WORK",
              tokenId: WORK_TOKEN_ID,
            }
          : {
              ...base,
              ...(projection.listing ?? {}),
              buyerAddress: projection.buyerAddress,
              ...(q16
                ? {
                    amountSubatoms:
                      projection.listing?.amountSubatoms,
                  }
                : {
                    amountAtoms:
                      projection.listing?.amountAtoms,
                  }),
              ticker: "WORK",
              tokenId: WORK_TOKEN_ID,
            },
      );
      if (projection.listing) {
        const derivedClose = (Array.isArray(event.derived)
          ? event.derived
          : []
        ).find(
          (derived) =>
            derived?.kind === "token-listing-closed" &&
            derived?.tokenId === WORK_TOKEN_ID,
        );
        const closeBase = derivedClose?.projectionPosition
          ? baseEventProjection({
              ...event,
              position: derivedClose.projectionPosition,
              protocol: "pwt1",
              valid: true,
            })
          : base;
        next.closedListings.push({
          ...(listing ?? projection.listing),
          ...(listing ? {} : closeBase),
          ...(listing
            ? { closedBlockHash: closeBase.blockHash }
            : {}),
          closedBlockHeight: closeBase.blockHeight,
          closedBlockIndex: closeBase.blockIndex,
          closedConfirmed: true,
          closedProtocolVout: closeBase.protocolVout,
          closedRecordOrdinal: closeBase.recordOrdinal,
          closedTxid: event.txid,
          tokenId: WORK_TOKEN_ID,
        });
      }
    } else if (event.parsed?.kind === "delist") {
      if (projection.closedListing) {
        const listingId = normalizedTxid(
          projection.closedListing.listingId,
        );
        const listing =
          workListingProjectionFromCanonicalState(
            projection.closedListing,
            preservedListings.get(listingId),
          );
        next.closedListings.push({
          ...(listing ?? projection.closedListing),
          ...(listing ? {} : base),
          ...(listing
            ? { closedBlockHash: base.blockHash }
            : {}),
          closedBlockHeight: base.blockHeight,
          closedBlockIndex: base.blockIndex,
          closedConfirmed: true,
          closedProtocolVout: base.protocolVout,
          closedRecordOrdinal: base.recordOrdinal,
          closedTxid: event.txid,
          tokenId: WORK_TOKEN_ID,
        });
      }
    }
  }
  return next;
}
