#!/usr/bin/env node

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import {
  WORK_AMO_V5_DECLARATION_REGISTRY_ADDRESS,
  selectWorkAmoV5DistinctRegistryPayment,
  workAmoV5CanonicalPayloadCommitment,
} from "../server/work-amo-v5.mjs";
import {
  WORK_AMO_V8_ALLOWED_FACE_PROOFS,
  WORK_AMO_V8_AUTH_VERSION,
  WORK_AMO_V8_MODELS,
  deriveWorkAmoV8FrozenTerms, validateWorkAmoV8StaticAuthorization, workAmoV8UnitTerms,
  workAmoV8BroadcastDecision,
} from "../server/work-amo-v8.mjs";
import {
  WORK_SUBATOM_PROJECTION_MODEL,
  WORK_TOKEN_ID,
} from "../server/work-units.mjs";

import {
  WORK_AMO_EXPANDED_FACE_PROOFS, WORK_AMO_FACE_PROOFS, WORK_AMO_LIQUIDITY_TIERS,
  WORK_AMO_LISTING_REGISTRY_SCRIPT, workAmoLiquidityTier, workAmoTierListFeeOutputs,
} from "../src/shared/protocol/workAmoExpandedLiquidity.mjs";

import { tokenListingCanProjectCloseActivity, workListingFaceProofs, workListingLiquidityFees,
  workListingLiquidityFeeSats, workListingLiquidityPayment } from "../server/token-listing-lifecycle.mjs";
import { expandedLiquidityTransitionMatches, normalizeExpandedLiquidityPins } from "../server/work-amo-expanded-liquidity.mjs";
import {
  EXPANDED_LIQUIDITY_V2_MODEL, expandedLiquidityV2FirstHeight, expandedLiquidityV2ForReplay,
  expandedLiquidityV2TransitionMatches, normalizeExpandedLiquidityV2Pins,
} from "../server/work-amo-expanded-liquidity-v2.mjs";

const apiSource = readFileSync("server/proof-api.mjs", "utf8");
const backfillSource = readFileSync(
  "scripts/backfill-proof-indexer.mjs",
  "utf8",
);

function topLevelFunctionSource(source, name) {
  const startPattern = new RegExp(
    `^(?:export\\s+)?(?:async\\s+)?function\\s+${name}\\s*\\(`,
    "mu",
  );
  const startMatch = startPattern.exec(source);
  if (!startMatch) {
    throw new Error(`Could not find ${name}.`);
  }
  const rest = source.slice(startMatch.index + startMatch[0].length);
  const nextMatch =
    /\n(?:export\s+)?(?:async\s+)?function\s+[A-Za-z_$][\w$]*\s*\(/mu.exec(
      rest,
    );
  const end = nextMatch
    ? startMatch.index + startMatch[0].length + nextMatch.index
    : source.length;
  return source
    .slice(startMatch.index, end)
    .trim()
    .replace(/^export\s+/u, "");
}

function isolatedFunctions(
  source,
  names,
  globals = {},
  stateSource = "",
) {
  const context = vm.createContext({
    Buffer,
    Map,
    console,
    ...globals,
  });
  const definitions = names
    .map((name) => topLevelFunctionSource(source, name))
    .join("\n\n");
  const exports = names
    .map((name) => `${JSON.stringify(name)}: ${name}`)
    .join(",");
  new vm.Script(
    `${stateSource}\n${definitions}\nthis.__checkedFunctions = {${exports}};`,
  ).runInContext(context);
  return context.__checkedFunctions;
}

{
  const decisions = isolatedFunctions(
    apiSource,
    ["pendingWorkVerifierStageDecisions"],
    {
      WORK_TOKEN_ID: "work-token",
      WORK_TOKEN_TICKER: "WORK",
      compareCanonicalUtf8: (left, right) =>
        Buffer.compare(
          Buffer.from(String(left), "utf8"),
          Buffer.from(String(right), "utf8"),
        ),
      pendingWorkVerifierStageCanonicalItem: (item) => item,
      pendingWorkVerifierStageHistoricalListingScopeMap: () => new Map(),
      pendingWorkVerifierStageInvalidEvidence: (
        _state,
        _transaction,
        parsed,
      ) => ({ saleAuthorization: parsed.saleAuthorization }),
      pendingWorkVerifierStageJsonClone: (value) =>
        JSON.parse(JSON.stringify(value)),
      pendingWorkVerifierStageOrderConflictReason: () =>
        "Fixture pending replay conflict.",
      pendingWorkVerifierStageRecordHistoricalListingScopes: () => [],
      pendingWorkVerifierStageRecordPositionKey: (value) =>
        `${value.protocolVout}:${value.recordOrdinal}`,
      pendingWorkVerifierStageReplayState: (state) => state,
      pendingWorkVerifierStageTransactionInvalidReason: async () =>
        "Fixture invalid transaction.",
      tokenVerifierItemsFromState: () => [],
      workAmoV5CanonicalPayloadCommitment,
    },
  ).pendingWorkVerifierStageDecisions;
  const txid = "7".repeat(64);
  const result = await decisions(
    {},
    [{
      mempoolCreatedAt: "2026-08-04T12:00:00.000Z",
      parsedMessages: [0, 1].map((index) => ({
        kind: "buy",
        saleAuthorization: {
          buyerAddress: undefined,
          sellerAddress: `seller-${index}`,
        },
      })),
      records: [0, 1].map((index) => ({
        message: `pwt1:fixture:${index}`,
        protocolVout: index + 1,
        recordOrdinal: 0,
      })),
      transaction: { vin: [] },
      txid,
    }],
    "livenet",
    1_000_000,
  );
  assert.equal(result.length, 1);
  assert.equal(result[0].items.length, 2);
  for (const item of result[0].items) {
    assert.equal(item.kind, "token-event-invalid");
    assert.equal(
      Object.hasOwn(item.saleAuthorization, "buyerAddress"),
      false,
      "invalid decisions must commit to their JSON wire shape",
    );
    assert.doesNotThrow(() =>
      workAmoV5CanonicalPayloadCommitment(item)
    );
  }
}

function broadcastAdmissionFixture({
  actions = [],
  metadataOverrides = {},
} = {}) {
  const askedFaces = [];
  const workTokenId = WORK_TOKEN_ID;
  const registryAddress = WORK_AMO_V5_DECLARATION_REGISTRY_ADDRESS;
  const readyMetadata = Object.freeze({
    activation: {
      activationHeight: 101,
      reached: true,
      tipVerified: true,
    },
    declarationDiscoveryReady: true,
    evidenceComplete: true,
    legacyWriteEmbargo: false,
    listingWritesEnabled: true,
    protocolReady: true,
    protocolWritesEnabled: true,
    tipHeight: 200,
    writeAdmission: true,
    ...metadataOverrides,
  });
  const { assertWorkMarketplaceBroadcastAllowed } = isolatedFunctions(
    apiSource,
    [
      "workAmoV8SignedMutationShape",
      "workAmoV8ActiveMutationDecision",
      "workAmoV8RejectionLogRecord",
      "assertWorkMarketplaceBroadcastAllowed",
    ],
    {
      console: { warn() {} },
      TOKEN_DELIST_ACTION: "delist5",
      TOKEN_LIST_ACTION: "list5",
      TOKEN_MIN_MUTATION_PRICE_SATS: 546,
      TOKEN_PROTOCOL_PREFIX: "pwt1:",
      TOKEN_SALE_AUTH_WORK_AMO_V8_VERSION: WORK_AMO_V8_AUTH_VERSION,
      TOKEN_SEND_SUBATOMS_ACTION: "send3",
      PROTOCOL_PREFIX: "pwm1:",
      WORK_AMO_V8_ACTIVATION_HEIGHT: 101,
      WORK_AMO_V5_DECLARATION_REGISTRY_ADDRESS: registryAddress,
      WORK_AMO_V6_DECLARATION_PINS_CONFIGURED: true,
      WORK_AMO_V8_DECLARATION_PINS_CONFIGURED: true,
      WORK_AMO_V8_DECLARATION_PINS_REQUESTED: true,
      WORK_AMO_V8_DECLARATION_PIN_STATE: "configured",
      WORK_TOKEN_ID: workTokenId,
      WORK_TOKEN_MINT_AMOUNT: "1000",
      WORK_TOKEN_MINT_PRICE_SATS: 1000,
      decodedOpReturnMessages: ([output]) =>
        Array.isArray(output?.messages) ? output.messages : [],
      decodedProtocolMessages: ([output], prefix) =>
        (Array.isArray(output?.messages) ? output.messages : [])
          .filter((message) => message.startsWith(prefix)),
      parseTokenPayload: (message) => {
        if (message === "pwt1:send3:work") {
          return {
            amountVersion: "send3",
            kind: "send",
            tokenId: workTokenId,
          };
        }
        if (message === "pwt1:send2:work") {
          return {
            amountVersion: "send2",
            kind: "send",
            tokenId: workTokenId,
          };
        }
        if (message === "pwt1:send3:other") {
          return {
            amountVersion: "send3",
            kind: "send",
            tokenId: "other-token",
          };
        }
        return null;
      },
      selectWorkAmoV5DistinctRegistryPayment: (
        outputs,
        {
          protocolVout,
          registryAddress: expectedRegistry,
          requiredSats,
          requireBeforeProtocol,
          claimedVouts = [],
        },
      ) => {
        const claimed = new Set(claimedVouts);
        const matches = outputs.filter(
          (output) =>
            output.address === expectedRegistry &&
            Number.isSafeInteger(output.valueSats) &&
            output.valueSats >= requiredSats &&
            !claimed.has(output.protocolVout) &&
            (
              requireBeforeProtocol !== true ||
              output.protocolVout < protocolVout
            ),
        );
        return matches.length > 0
          ? {
              registryPaymentSats: matches[0].valueSats,
              registryPaymentVout: matches[0].protocolVout,
            }
          : null;
      },
      signedTransactionOutputs: (fixture) => fixture,
      signedWorkAmoEconomicOutputs: (outputs) =>
        outputs.map((output, protocolVout) => ({
          ...output,
          protocolVout,
        })),
      signedWorkMarketplaceWriteActions: async () => actions,
      workAmoV8BroadcastDecision,
      // A larger size that the broadcast did not ask for is closed, as in the real status.
      workAmoV8Metadata: async (_network, { includeExpandedLiquidity, expandedFaces }) => {
        askedFaces.push(includeExpandedLiquidity ? [...expandedFaces] : []);
        return { ...readyMetadata, ...Object.fromEntries(WORK_AMO_LIQUIDITY_TIERS
          .filter(({ unitFaceProofs }) => !askedFaces.at(-1).includes(unitFaceProofs))
          .map(({ statusKey }) => [statusKey, { listingWritesEnabled: false }])) };
      },
      // These fixtures isolate transaction-shape admission. Exact replay capacity
      // and the real broadcast call path are exercised by check-h19-work-capacity-admission.mjs.
      assertCanonicalWorkTransferCapacity: async () => {},
    },
  );
  const transaction = (
    registryPaymentSats,
    messages,
    {
      protocolBeforePayment = [],
      protocolAfterPayment = [],
    } = {},
  ) => [
    ...protocolBeforePayment.map((message) => ({
      messages: [message],
    })),
    ...(Array.isArray(registryPaymentSats)
      ? registryPaymentSats
      : [registryPaymentSats]
    ).map((valueSats) => ({
      address: registryAddress,
      valueSats,
    })),
    ...protocolAfterPayment.map((message) => ({
      messages: [message],
    })),
    ...messages.map((message) => ({ messages: [message] })),
  ];
  return {
    askedFaces,
    assertWorkMarketplaceBroadcastAllowed,
    transaction,
  };
}

function v8SaleAuthorizationFixture() {
  return {
    ...WORK_AMO_V8_MODELS,
    anchorScriptPubKey: `76a914${"2".repeat(40)}88ac`,
    anchorSigHashType: 0x83,
    anchorType: "sale-ticket-v1",
    anchorValueSats: 546,
    anchorVout: 2,
    buyerAddress: "",
    expiresAt: "",
    network: "livenet",
    nonce: "v8-gate-regression",
    registryAddress: WORK_AMO_V5_DECLARATION_REGISTRY_ADDRESS,
    sellerAddress:
      "bc1p0uxp0axptr8rg9dndgtlwxn00j4hq8m88kg80tqd0t6045putwhq5ca7ed",
    sellerPublicKey: `02${"1".repeat(64)}`,
    ticker: "WORK",
    tokenId: WORK_TOKEN_ID,
    unitFaceProofs: 25_000,
    version: WORK_AMO_V8_AUTH_VERSION,
  };
}

function v8MarketplaceActionFixture(action, overrides = {}) {
  const saleAuthorization = v8SaleAuthorizationFixture();
  return {
    action,
    actionPosition: {
      blockHash: "4".repeat(64),
      blockHeight: 102,
      blockTransactionIndex: 0,
      protocolVout: 0,
      recordOrdinal: 0,
    },
    authVersion: WORK_AMO_V8_AUTH_VERSION,
    canonicalParsed: true,
    governed: true,
    listingId: action === "list5" ? "" : "3".repeat(64),
    paysWorkRegistry: true,
    registryAddress: WORK_AMO_V5_DECLARATION_REGISTRY_ADDRESS,
    saleAuthorization,
    signedShapeValid: true,
    staticShapeValid: true,
    ticker: "WORK",
    tokenId: WORK_TOKEN_ID,
    tokenProtocolMessageCount: 1,
    ...overrides,
  };
}

// One signed List with the outputs a wallet makes: registry, record, sale
// ticket, liquidity fees, change.
function tierList(face, fees = workAmoLiquidityTier(face)?.fees ?? []) {
  const auth = { ...v8SaleAuthorizationFixture(), unitFaceProofs: face };
  return { auth, outputs: [
    { scriptpubkey: WORK_AMO_LISTING_REGISTRY_SCRIPT, value: 546 },
    { message: `pwt1:list5:${JSON.stringify(auth)}`, value: 0 },
    { scriptpubkey: auth.anchorScriptPubKey, value: 546 },
    ...fees.map(({ scriptPubKeyHex, sats }) => ({ scriptpubkey: scriptPubKeyHex, value: sats })),
    { scriptpubkey: `0014${"9".repeat(40)}`, value: 10_000 },
  ] };
}

function tierSend(amountSubatoms) {
  return [
    { scriptpubkey: WORK_AMO_LISTING_REGISTRY_SCRIPT, value: 546 },
    { message: `pwt1:send3:${amountSubatoms}`, value: 0 },
  ];
}

function unpaidFeeSets(fees) {
  return fees.flatMap((fee, index) => {
    const changed = (value) => fees.map((entry, at) => at === index ? { ...entry, ...value } : entry);
    return [
      [`fee ${index + 1} missing`, fees.filter((_, at) => at !== index)],
      [`fee ${index + 1} one proof short`, changed({ sats: fee.sats - 1 })],
      [`fee ${index + 1} one proof over`, changed({ sats: fee.sats + 1 })],
      [`fee ${index + 1} paid to another address`, changed({ scriptPubKeyHex: `76a914${"7".repeat(40)}88ac` })],
      [`fee ${index + 1} paid twice`, [...fees, fee]],
    ];
  });
}

const tierTip = { blockHash: "c1".repeat(32), height: 1_200 };
const tierPins = {
  expandedLiquidity: (blockHeight) => normalizeExpandedLiquidityPins({
    txid: "11".repeat(32), blockHeight, blockHash: "aa".repeat(32), blockTransactionIndex: 2, protocolVout: 1,
    registryPaymentVout: 0, recordOrdinal: 0, firstEligibleBlockOffset: 10, firstEligibleTransactionIndex: 0 }),
  expandedLiquidityV2: (blockHeight) => normalizeExpandedLiquidityV2Pins({
    txid: "22".repeat(32), blockHeight, blockHash: "bb".repeat(32), blockTransactionIndex: 2, protocolVout: 1,
    registryPaymentVout: 0, recordOrdinal: 0, firstEligibleBlockOffset: 10, firstEligibleTransactionIndex: 0 }),
};
const tierSettings = {
  expandedLiquidity: "WORK_AMO_EXPANDED_LIQUIDITY_DECLARATION",
  expandedLiquidityV2: "WORK_AMO_TIER_2500000_DECLARATION",
};
const gateRefusal = "WORK AMO V8 rejected this listing or frozen settlement transaction.";
const startedTier = (statusKey) => tierPins[statusKey](tierTip.height - 100);
const futureTier = (statusKey) => tierPins[statusKey](tierTip.height - 1);

// The real pending path of a List, from its signed outputs to the seller's
// hold and the next spend. Core, the index and address decoding are stubbed.
function tierPendingFixture() {
  const world = { boundaries: {}, env: {}, reads: [], sealed: {}, shared: 0, timers: [], tip: tierTip };
  const seller = v8SaleAuthorizationFixture().sellerAddress;
  const boundary = (statusKey) => {
    world.reads.push(statusKey);
    if (world.boundaries[statusKey] instanceof Error) throw world.boundaries[statusKey];
    return world.boundaries[statusKey] ?? null;
  };
  const functions = isolatedFunctions(apiSource, [
    "configuredExpandedLiquidityDeclaration", "configuredExpandedLiquidityV2Declaration",
    "expandedLiquidityFeeFields", "tokenListingAnchorIsPresent", "tokenListingIsExpired",
    "signedWorkMarketplaceWriteActions", "workAmoV8SignedMutationShape", "workAmoV8ActiveMutationDecision",
    "workAmoV8RejectionLogRecord", "pendingWorkMarketListingFromRecord", "pendingExpandedLiquidityCheckpoint",
    "pendingExpandedLiquidityForTransactions", "pendingWorkVerifierStageTransactionInvalidReason", "stagedExpandedLiquidityHold",
    "workTokenStateWithDeltaTransactions", "pendingWorkVerifierStageReplayState", "pendingWorkVerifierStageDecisions",
    "pendingWorkVerifierStageStableDecisionItem", "payloadWithFallbackAfterMs",
  ], {
    clearTimeout() {}, setTimeout: (callback, ms) => { world.timers.push({ callback, ms }); },
    console: { error() {}, warn() {} },
    process: world,
    PROTOCOL_PREFIX: "pwm1:", TOKEN_PROTOCOL_PREFIX: "pwt1:",
    TOKEN_BUY_ACTION: "buy5", TOKEN_DELIST_ACTION: "delist5", TOKEN_LIST_ACTION: "list5", TOKEN_SEAL_ACTION: "seal5",
    TOKEN_LISTING_ANCHOR_VOUT: 2, TOKEN_MIN_MUTATION_PRICE_SATS: 546, TOKEN_SEND_SUBATOMS_ACTION: "send3",
    TOKEN_SALE_AUTH_WORK_AMO_V5_VERSION: "pwt-sale-v5", TOKEN_SALE_AUTH_WORK_AMO_V6_VERSION: "pwt-sale-v6",
    TOKEN_SALE_AUTH_WORK_AMO_V8_VERSION: WORK_AMO_V8_AUTH_VERSION, TX_FETCH_CONCURRENCY: 1,
    WORK_AMO_V5_DECLARATION_REGISTRY_ADDRESS, WORK_AMO_V8_ACTIVATION_HEIGHT: 101,
    WORK_PRECISION_V2_MODEL: "", WORK_SUBATOM_DECIMALS: 16, WORK_SUBATOM_PROJECTION_MODEL, WORK_SUBATOM_UNIT_SCALE_TEXT: "",
    WORK_TOKEN_DEFAULT_REGISTRY_ADDRESS: WORK_AMO_V5_DECLARATION_REGISTRY_ADDRESS, WORK_TOKEN_ID, WORK_TOKEN_TICKER: "WORK",
    EXPANDED_LIQUIDITY_V2_MODEL, WORK_AMO_EXPANDED_FACE_PROOFS, WORK_AMO_LISTING_REGISTRY_SCRIPT,
    expandedLiquidityTransitionMatches, expandedLiquidityV2FirstHeight, expandedLiquidityV2TransitionMatches,
    normalizeExpandedLiquidityPins, normalizeExpandedLiquidityV2Pins, selectWorkAmoV5DistinctRegistryPayment,
    validateWorkAmoV8StaticAuthorization, workAmoLiquidityTier, workAmoTierListFeeOutputs, workAmoV5CanonicalPayloadCommitment,
    workAmoV8BroadcastDecision, workAmoV8UnitTerms, workListingFaceProofs,
    expandedLiquidityReplayContext: async () => boundary("expandedLiquidity"),
    expandedLiquidityV2Boundary: async () => boundary("expandedLiquidityV2"),
    sharedExpandedLiquidityV2Boundary: async () => {
      world.shared += 1;
      try { return await boundary("expandedLiquidityV2"); } catch { return null; }
    },
    bitcoinRpc: async () => {
      if (world.tip instanceof Error) throw world.tip;
      return world.tip;
    },
    exactCoreTipFromBlockchainInfo: (value) => value,
    rawTokenSaleAuthorization: (message) => JSON.parse(message.slice("pwt1:list5:".length)),
    proofIndexWorkAmoBlockTransition: async (network, blockHeight, blockHash) => {
      world.reads.push("transition");
      if (!world.sealed) return null;
      return { blockHash, blockHeight, payload: { blockHash, blockHeight, network, blockAtomic: true, complete: true,
        feeOnce: true, invalidZero: true, closingNetworkValueQ8: "17996608429827348604076055450",
        transitionChainCommitment: { model: "canonical-work-amo-raw-transition-chain-sha256-v1", sha256: "de".repeat(32) },
        ...world.sealed } };
    },
    parseTokenPayload: (message) => message.startsWith("pwt1:list5:")
      ? { kind: "list", saleAuthorization: JSON.parse(message.slice("pwt1:list5:".length)) }
      : { amountSubatoms: message.split(":")[2], amountVersion: "send3", kind: "send", recipientAddress: "recipient",
          tokenId: WORK_TOKEN_ID },
    canonicalProtocolCandidateFromOutput: ({ message }) =>
      message ? { decodeValid: true, prefix: "pwt1:", text: message } : null,
    decodedOpReturnMessages: ([{ message }]) => message ? [message] : [],
    decodedProtocolMessages: (outputs, prefix) => outputs.flatMap(({ message }) => message?.startsWith(prefix) ? [message] : []),
    canonicalRawProtocolRecordSetFromTransaction: ({ vout }) =>
      ({ records: vout.flatMap(({ message }) => message ? [{ message }] : []) }),
    signedTransactionInputAddresses: async () => [seller], inputAddresses: () => [seller],
    signedTransactionInputOutpoints: () => [{ txid: "a0".repeat(32), vout: 1 }],
    signedSinglePaymentAmountBeforeTokenProtocol: () => 0, signedTransactionOutputs: (outputs) => outputs,
    signedWorkAmoEconomicOutputs: (outputs) => outputs.flatMap(({ scriptpubkey, value }, vout) => scriptpubkey
      ? [{ address: scriptpubkey === WORK_AMO_LISTING_REGISTRY_SCRIPT ? WORK_AMO_V5_DECLARATION_REGISTRY_ADDRESS : scriptpubkey,
          amountSats: String(value), vout }] : []),
    mapWithConcurrency: async (items, _limit, read) => Promise.all(items.map(read)),
    workMarketplaceWriteActionIsGoverned: () => true, tokenVerifierDeterministicInvalidReason: async () => "",
    canonicalNonNegativeIntegerText: String, samePaymentAddress: (a, b) => a === b, isValidBitcoinAddress: () => true,
    pendingWorkMarketInvalidEvent: (event) => event, tokenPaymentAmountBeforeProtocol: ([registry]) => registry.value,
    proofProtocolDataBytesForVout: () => 10, transactionMinerFeeSats: () => 20, tokenTransactionTime: () => 0,
    transactionBlockHash: () => undefined, transactionBlockHeight: () => undefined, transactionBlockIndex: () => undefined,
    transactionConfirmed: () => false, transactionTxid: ({ txid }) => txid, numericValue: Number,
    paymentOutputsBeforeTokenProtocol: () => [], spentOutpoints: () => [], tokenProtocolSortedTransactions: (txs) => txs,
    addTokenStateTxids: () => {}, isWorkTokenId: (tokenId) => tokenId === WORK_TOKEN_ID, workRecordUsesSubatoms: () => true,
    mergeTokenListingRecord: (_current, listing) => listing, workMintRowsWithinPendingCap: (mints) => mints,
    workMintSupplyTotals: () => ({ confirmedSupply: 0, pendingSupply: 0 }), sortWorkMintsForDisplay: (mints) => mints,
    sortClosedTokenListings: (listings) => listings, compareCanonicalUtf8: (left, right) => left < right ? -1 : Number(left > right),
    tokenLedgerAmountFromRecord: (_tokenId, { amountSubatoms }) => amountSubatoms === undefined ? null : BigInt(amountSubatoms),
    tokenLedgerAmountFields: (_tokenId, amount) => ({ amountSubatoms: String(amount) }),
    tokenLedgerBalanceFields: (tokenId, balance) => ({ balanceSubatoms: String(balance), tokenId }),
    workAmountFieldsFromSubatoms: (amount) => ({ amountSubatoms: String(amount) }), formatWorkSubatoms: String,
    insufficientTokenBalanceInvalidEvent: ({ amount, reservedBalance }) =>
      ({ amountSubatoms: String(amount), reason: "insufficient-spendable-balance", reservedSubatoms: String(reservedBalance) }),
    tokenVerifierItemsFromState: ({ invalidEvents, listings, transfers }, txid) => [
      ...listings.map((item) => ({ ...item, kind: "token-listing", valid: true })),
      ...transfers.map((item) => ({ ...item, kind: "token-transfer", valid: true })),
      ...invalidEvents.map((item) => ({ ...item, kind: "token-event-invalid", valid: false })),
    ].filter((item) => item.txid === txid),
    pendingWorkVerifierStageCanonicalItem: (item) => item, pendingWorkVerifierStageInvalidEvidence: () => ({}),
    pendingWorkVerifierStageHistoricalListingScopeMap: () => new Map(), pendingWorkVerifierStageJsonClone: structuredClone,
    pendingWorkVerifierStageOrderConflictReason: () => "no-valid-event",
    pendingWorkVerifierStageRecordHistoricalListingScopes: () => [],
    pendingWorkVerifierStageRecordPositionKey: ({ protocolVout, recordOrdinal }) => `${protocolVout}:${recordOrdinal}`,
  });
  const record = (outputs, txid) => ({ mempoolCreatedAt: "2026-01-01T00:00:00Z", txid,
    parsedMessages: [outputs[1].message.startsWith("pwt1:list5:")
      ? { kind: "list", saleAuthorization: JSON.parse(outputs[1].message.slice("pwt1:list5:".length)) } : { kind: "send" }],
    records: [{ message: outputs[1].message, protocol: "pwt1", protocolVout: 1, rawDecodeValid: true, recordOrdinal: 0 }],
    transaction: { hex: outputs, txid, vin: [{}], vout: outputs } });
  return {
    ...functions,
    world,
    row: async ({ auth, outputs }, checkpoint) => functions.pendingWorkMarketListingFromRecord({
      actorAddress: auth.sellerAddress, message: outputs[1].message, network: "livenet", protocolVout: 1, recordOrdinal: 0,
      expandedCheckpoint: checkpoint === undefined
        ? await functions.pendingExpandedLiquidityCheckpoint("livenet", tierTip) : checkpoint,
      tx: { vout: outputs }, txid: "ab".repeat(32),
    }),
    // The verdict on each transaction, in order, for a seller with this balance.
    stage: async (balance, ...transactions) => {
      const state = {
        amountStorageModel: WORK_SUBATOM_PROJECTION_MODEL, blockHash: tierTip.blockHash, closedListings: [], invalidEvents: [],
        holders: [{ address: seller, balanceSubatoms: String(balance), tokenId: WORK_TOKEN_ID },
          { address: "unrelated", balanceSubatoms: "99", tokenId: WORK_TOKEN_ID }],
        listings: [], mints: [], sales: [], transfers: [],
      };
      const before = structuredClone(state);
      const decisions = await functions.pendingWorkVerifierStageDecisions(state,
        transactions.map((outputs, index) => record(outputs, String(index + 1).repeat(64))), "livenet", tierTip.height);
      assert.deepEqual(state, before, "a pending hold changes no confirmed balance");
      return decisions.map(({ items }) => items[0]);
    },
  };
}

{
  // Fees, write gate and pending state of a larger face are all found through
  // the tier table. A face without an entry would pass as a 25,000-proof List.
  const larger = WORK_AMO_FACE_PROOFS.filter((face) => face > 25_000);
  for (const face of larger) {
    assert.ok(workAmoLiquidityTier(face), `WORK face ${face} has no List fee rule`);
  }
  assert.deepEqual(WORK_AMO_LIQUIDITY_TIERS.map((tier) => tier.unitFaceProofs), larger);
  assert.equal(new Set(WORK_AMO_LIQUIDITY_TIERS.map((tier) => tier.statusKey)).size, larger.length);
}

const tierKeys = WORK_AMO_LIQUIDITY_TIERS.map((tier) => tier.statusKey);
for (const { fees, statusKey, unitFaceProofs: face } of WORK_AMO_LIQUIDITY_TIERS) {
  const others = tierKeys.filter((key) => key !== statusKey);
  const code = statusKey === "expandedLiquidity" ? "work-amo-expanded-liquidity" : EXPANDED_LIQUIDITY_V2_MODEL;
  const list = tierList(face);
  const pending = tierPendingFixture();
  const { world } = pending;

  // The write gate of a new List, from its signed outputs.
  const broadcast = async ({ auth, outputs }, ...open) => {
    const { askedFaces, assertWorkMarketplaceBroadcastAllowed, transaction } = broadcastAdmissionFixture({
      actions: await pending.signedWorkMarketplaceWriteActions(outputs, "livenet"),
      metadataOverrides: Object.fromEntries(tierKeys.map((key) => [key, { listingWritesEnabled: open.includes(key) }])),
    });
    await assertWorkMarketplaceBroadcastAllowed(transaction(546, ["pwt1:list5:work"]), "livenet").finally(() =>
      assert.deepEqual(askedFaces, [auth.unitFaceProofs > 25_000 ? [auth.unitFaceProofs] : []], "a List waits for no other size"));
  };
  const refused = (statusCode, reasonCode) => (error) =>
    error.statusCode === statusCode && error.details.reasonCode === reasonCode;
  const closed = refused(503, "work-amo-expanded-liquidity-admission-unavailable");
  await assert.rejects(broadcast(list), closed);
  await assert.rejects(broadcast(list, ...others), closed, `another gate must not open ${face}`);
  await assert.doesNotReject(broadcast(list, statusKey));
  await assert.doesNotReject(broadcast(tierList(25_000)), "25,000-proof Lists need no larger gate");

  // The pending row, with this size's declaration sealed at the tip.
  world.sealed = { [statusKey]: startedTier(statusKey) };
  const { listing } = await pending.row(list);
  assert.equal(listing.unitFaceProofs, face);
  assert.equal(listing.declarationVerificationPending, undefined);
  assert.equal(listing.workMarketPricing.valid, true);
  assert.equal(listing.workMarketPricing.reasonCode, "pending-work-listing-awaiting-confirmation");
  assert.equal(listing.frozenTerms, undefined);
  const paid = fees.map(({ address, sats }, index) => ({ address, sats, vout: 3 + index }));
  assert.deepEqual(
    [listing.liquidityFeeSats, listing.liquidityFeeVout, listing.liquidityFees],
    face === WORK_AMO_EXPANDED_FACE_PROOFS ? [paid[0].sats, paid[0].vout, undefined] : [undefined, undefined, paid],
  );

  for (const [name, wrong] of unpaidFeeSets(fees)) {
    const unpaid = tierList(face, wrong);
    await assert.rejects(broadcast(unpaid, ...tierKeys),
      refused(400, "work-amo-expanded-liquidity-fee-invalid"), `${face}: ${name}`);
    assert.equal((await pending.row(unpaid)).invalidEvent.reasonCode, `${code}-fee-invalid`, `${face}: ${name}`);
    assert.equal((await pending.stage(1n << 90n, unpaid.outputs))[0].valid, false, `${face}: ${name}`);
  }

  // Held WORK cannot be spent again, and only what this List needs is held.
  const { networkValueQ8 } = await pending.pendingExpandedLiquidityCheckpoint("livenet", tierTip);
  const amount = BigInt(workAmoV8UnitTerms({ networkValueBeforeQ8: networkValueQ8, unitFaceProofs: face }).unitAmountSubatoms);
  const balance = amount * 3n;
  const holds = async (reserve, awaiting) => {
    const [held, rest] = await pending.stage(balance, list.outputs, tierSend(balance - reserve));
    assert.equal(held.kind, "token-listing");
    assert.equal(held.confirmed, false);
    assert.equal(held.frozenTerms, undefined);
    assert.equal(held.pendingReserveSubatoms, String(reserve));
    assert.equal(held.declarationVerificationPending, awaiting ? true : undefined);
    if (reserve < balance) assert.equal(rest.kind, "token-transfer", `${face}: the rest stays spendable`);
    const [, spent] = await pending.stage(balance, list.outputs, tierSend(balance - reserve + 1n));
    assert.equal(spent.valid, false, `${face}: held WORK was spent`);
    assert.equal(spent.reason, "insufficient-spendable-balance");
    assert.equal(spent.reservedSubatoms, String(reserve));
  };
  const holdsNothing = async (reasonCode) => {
    assert.equal((await pending.row(list)).invalidEvent.reasonCode, reasonCode);
    const [refusedList, spend] = await pending.stage(balance, list.outputs, tierSend(balance));
    assert.equal(refusedList.valid, false);
    assert.equal(refusedList.reason, gateRefusal);
    assert.equal(spend.kind, "token-transfer", `${face}: a refused List held WORK`);
  };
  const awaits = async (reserve) => {
    const row = (await pending.row(list)).listing;
    assert.equal(row.declarationVerificationPending, true);
    assert.equal(row.workMarketPricing.valid, null);
    assert.equal(row.workMarketPricing.reasonCode, `${code}-awaiting-evidence`);
    await holds(reserve, true);
  };
  await holds(amount, false);
  // The stored rows copy the listing, but each states only what its own transaction pays.
  const feeSats = 546 + fees.reduce((total, { sats }) => total + sats, 0);
  const stored = (kind, item) => {
    const row = pending.pendingWorkVerifierStageStableDecisionItem({ ...item, kind }, "2026-01-01T00:00:00Z");
    return [row.amountSats, row.marketplaceMutationFeeSats];
  };
  const confirmedList = { ...listing, amountSats: feeSats, confirmed: true, marketplaceMutationFeeSats: feeSats };
  assert.deepEqual(stored("token-listing", listing), [feeSats, feeSats]);
  assert.deepEqual(stored("token-listing-sealed", confirmedList), [546, undefined]);
  assert.deepEqual(stored("token-listing-closed", confirmedList), [546, undefined]);
  assert.deepEqual(stored("token-sale", { ...listing, amountSats: face }), [face, undefined]);
  assert.equal((await pending.stage(balance, list.outputs, list.outputs))[1].pendingReserveSubatoms, String(amount));
  assert.equal((await pending.stage(amount, list.outputs, list.outputs))[1].valid, false);

  // Another size's sealed declaration never vouches for this one, and one whose
  // first block has come is no longer "before its first block".
  world.env[tierSettings[statusKey]] = JSON.stringify(startedTier(statusKey));
  world.boundaries[statusKey] = startedTier(statusKey);
  world.sealed = Object.fromEntries(others.map((key) => [key, startedTier(key)]));
  await awaits(amount);

  // Early is decided for the next block: refused while that is still too early, awaited when it is the first one.
  for (const [blocksAgo, early] of [[8, true], [9, false]]) {
    const pins = tierPins[statusKey](tierTip.height - blocksAgo);
    world.env[tierSettings[statusKey]] = JSON.stringify(pins);
    world.boundaries[statusKey] = pins;
    await (early ? holdsNothing(`${code}-before-boundary`) : awaits(amount));
  }

  // Before its own first block it is refused, whatever the other sizes say.
  world.env[tierSettings[statusKey]] = JSON.stringify(futureTier(statusKey));
  world.boundaries[statusKey] = futureTier(statusKey);
  await holdsNothing(`${code}-before-boundary`);
  world.boundaries[statusKey] = null;
  await awaits(amount);

  // The sealed block outranks a setting that names a later declaration.
  world.boundaries[statusKey] = futureTier(statusKey);
  world.sealed = { [statusKey]: startedTier(statusKey) };
  for (const key of others) {
    world.env[tierSettings[key]] = JSON.stringify(futureTier(key));
    world.boundaries[key] = futureTier(key);
  }
  await holds(amount, false);

  // With no readable tip there is no exact amount: all the seller has is held.
  world.tip = { ...tierTip, blockHash: "ef".repeat(32) };
  await awaits(balance);
  world.tip = tierTip;
  world.sealed = null;
  await awaits(balance);

  // The pending market reads the evidence once it holds a List of this size.
  const market = (...lists) => pending.pendingExpandedLiquidityForTransactions("livenet",
    lists.map(({ outputs }) => ({ vout: outputs })));
  world.tip = new Error("Bitcoin Core is unavailable.");
  assert.equal(await market(tierList(25_000)), null);
  assert.equal((await pending.row(list, await market(list))).listing.workMarketPricing.reasonCode, `${code}-awaiting-evidence`);
  world.tip = tierTip;
  world.sealed = { [statusKey]: startedTier(statusKey) };
  assert.equal((await market(tierList(25_000), list))[statusKey].verified, true);
}

{
  // The 2,500,000-proof book is refused until its declaration is set. A setting
  // that cannot be read is a fault, not "no declaration".
  const pending = tierPendingFixture();
  const { world } = pending;
  const list = tierList(2_500_000);
  const setting = tierSettings.expandedLiquidityV2;
  const pins = startedTier("expandedLiquidityV2");
  const replay = (configured) => expandedLiquidityV2ForReplay({
    blockHeight: expandedLiquidityV2FirstHeight(pins), configured, previousBlockHash: "",
    priorTransition: { payload: {} }, readBoundary: async () => null,
  });
  for (const [value, configured] of [[undefined, undefined], ["", undefined], ["  ", undefined],
    ["{", null], ["null", null], ["{}", null], [JSON.stringify({ ...pins, firstEligibleBlockOffset: 1 }), null]]) {
    if (value === undefined) delete world.env[setting];
    else world.env[setting] = value;
    assert.equal(pending.configuredExpandedLiquidityV2Declaration(), configured, String(value));
    if (configured === undefined) assert.equal(await replay(configured), null);
    else await assert.rejects(replay(configured), /declaration-pins-invalid/u);
    for (const sealed of [{ expandedLiquidity: startedTier("expandedLiquidity") }, {}, null]) {
      world.sealed = sealed;
      const { invalidEvent, listing } = await pending.row(list);
      if (configured === undefined) assert.equal(invalidEvent.reasonCode, `${EXPANDED_LIQUIDITY_V2_MODEL}-declaration-unavailable`);
      else assert.equal(listing.workMarketPricing.reasonCode, `${EXPANDED_LIQUIDITY_V2_MODEL}-awaiting-evidence`);
      const [staged, spend] = await pending.stage(1_000n, list.outputs, tierSend(1_000n));
      assert.equal(staged.valid, configured === null);
      assert.equal(staged.reason, configured === null ? undefined : gateRefusal);
      assert.equal(spend.valid, configured === undefined);
    }
  }
  assert.equal(world.reads.includes("expandedLiquidityV2"), false, "no declaration was set, so none may be read");
  world.env[setting] = JSON.stringify(pins);
  assert.equal(JSON.stringify(pending.configuredExpandedLiquidityV2Declaration()), JSON.stringify(pins));
  assert.equal((await pending.row(list, null)).invalidEvent.reasonCode, `${EXPANDED_LIQUIDITY_V2_MODEL}-declaration-unavailable`);
  assert.equal((await pending.row(tierList(WORK_AMO_EXPANDED_FACE_PROOFS), null)).listing.declarationVerificationPending, true);

  // A failed proof of one declaration leaves the other size's answer alone.
  delete world.env[setting];
  world.env[tierSettings.expandedLiquidity] = JSON.stringify(futureTier("expandedLiquidity"));
  world.boundaries.expandedLiquidity = futureTier("expandedLiquidity");
  world.sealed = {};
  const alone = await pending.pendingExpandedLiquidityCheckpoint("livenet", tierTip);
  assert.equal(alone.expandedLiquidity.beforeBoundary, true);
  world.env[setting] = JSON.stringify(futureTier("expandedLiquidityV2"));
  world.boundaries.expandedLiquidityV2 = new Error("Bitcoin Core is unavailable.");
  world.reads.length = 0;
  const both = await pending.pendingExpandedLiquidityCheckpoint("livenet", tierTip);
  assert.equal(JSON.stringify(both.expandedLiquidity), JSON.stringify(alone.expandedLiquidity));
  assert.equal(both.expandedLiquidityV2.beforeBoundary, false);
  assert.equal(world.reads.filter((read) => read === "transition").length, 1, "one sealed transition answers for every size");

  // A read of the second declaration that never ends hides no List of another
  // size. It is read only when a List of its own size waits. Visitors share the
  // read and wait a second; the worker stores the verdict, so it reads for
  // itself and waits as long as Core may take.
  const older = tierList(WORK_AMO_EXPANDED_FACE_PROOFS);
  world.env[tierSettings.expandedLiquidity] = JSON.stringify(startedTier("expandedLiquidity"));
  world.sealed = { expandedLiquidity: startedTier("expandedLiquidity") };
  world.boundaries.expandedLiquidityV2 = new Promise(() => {});
  const outputs = (...lists) => lists.map((entry) => ({ vout: entry.outputs }));
  world.reads.length = world.timers.length = 0;
  const olderAlone = await pending.pendingExpandedLiquidityForTransactions("livenet", outputs(tierList(25_000), older));
  assert.equal((await pending.row(older, olderAlone)).listing.workMarketPricing.valid, true);
  assert.equal((await pending.stage(1n << 90n, older.outputs))[0].declarationVerificationPending, undefined);
  assert.deepEqual([world.reads.includes("expandedLiquidityV2"), world.timers], [false, []]);
  for (const [read, limit, shared] of [
    [async () => {
      const checkpoint = await pending.pendingExpandedLiquidityForTransactions("livenet", outputs(older, list));
      return [(await pending.row(older, checkpoint)).listing, (await pending.row(list, checkpoint)).listing];
    }, 1_000, 1],
    [() => pending.stage(1n << 90n, older.outputs, list.outputs), 10_000, 0],
  ]) {
    world.reads.length = world.timers.length = world.shared = 0;
    const answer = read();
    for (let turn = 0; turn < 200 && world.reads.length < 2; turn += 1) await new Promise(setImmediate);
    assert.deepEqual([[...world.reads].sort(), world.timers.map(({ ms }) => ms), world.shared],
      [["expandedLiquidityV2", "transition"], [limit], shared]);
    world.timers[0].callback();
    const [first, second] = await answer;
    assert.deepEqual([first.unitFaceProofs, first.declarationVerificationPending], [WORK_AMO_EXPANDED_FACE_PROOFS, undefined]);
    assert.deepEqual([second.unitFaceProofs, second.declarationVerificationPending], [2_500_000, true]);
  }

  // A 25,000-proof List has no liquidity fee and waits for no declaration.
  const base = (await pending.row(tierList(25_000), null)).listing;
  assert.equal(base.unitFaceProofs, 25_000);
  assert.equal(base.declarationVerificationPending, undefined);
  for (const field of ["liquidityFeeSats", "liquidityFeeVout", "liquidityFees"]) {
    assert.equal(Object.hasOwn(base, field), false, field);
  }
}

{
  // Signed terms of a larger face are judged as they were signed, not as the
  // draft that keeps only known fields.
  const { parseTokenSaleAuthorizationJson } = isolatedFunctions(apiSource,
    ["tokenSaleAuthorizationDraft", "parseTokenSaleAuthorizationJson"], {
      TOKEN_LISTING_ANCHOR_SIGHASH_TYPE: 0x83, TOKEN_LISTING_ANCHOR_TYPE: "sale-ticket-v1", TOKEN_LISTING_ANCHOR_VALUE_SATS: 546,
      TOKEN_LISTING_ANCHOR_VOUT: 2, TOKEN_SALE_AUTH_ATOMS_VERSION: "pwt-sale-v2", TOKEN_SALE_AUTH_VERSION: "pwt-sale-v1",
      TOKEN_SALE_AUTH_WORK_AMO_V5_VERSION: "pwt-sale-v5", TOKEN_SALE_AUTH_WORK_AMO_V6_VERSION: "pwt-sale-v6",
      TOKEN_SALE_AUTH_WORK_AMO_V8_VERSION: WORK_AMO_V8_AUTH_VERSION, TOKEN_SALE_AUTH_WORK_MARKET_VERSIONS: new Set(),
      TOKEN_SALE_AUTH_WORK_MARKET_V2_VERSION: "pwt-sale-v3", TOKEN_SALE_AUTH_WORK_MARKET_V4_VERSION: "pwt-sale-v4",
      WORK_TOKEN_ID, WORK_TOKEN_TICKER: "WORK", isBondTokenId: () => false, isValidBitcoinAddress: () => true,
      normalizeTokenTicker: String, validPublicKeyHex: () => true, validSignatureHex: () => true,
      workAmoV5HasNoTextStorageNul: () => true,
      validateWorkAmoV8StaticAuthorization: (terms) => validateWorkAmoV8StaticAuthorization(JSON.parse(JSON.stringify(terms))),
    });
  const parse = (unitFaceProofs, extra) => parseTokenSaleAuthorizationJson(
    JSON.stringify({ ...v8SaleAuthorizationFixture(), unitFaceProofs, ...extra }), "livenet");
  for (const face of WORK_AMO_FACE_PROOFS) assert.equal(parse(face).unitFaceProofs, face);
  for (const extra of [{ memo: "unknown" }, { amountSubatoms: "1" }]) {
    assert.equal(parse(25_000, extra).unitFaceProofs, 25_000);
    for (const { unitFaceProofs: face } of WORK_AMO_LIQUIDITY_TIERS) {
      assert.throws(() => parse(face, extra), /Credit sale authorization is invalid/u, `${face}: ${Object.keys(extra)}`);
    }
  }
  assert.throws(() => parse(25_000_000), /Credit sale authorization is invalid/u);
}

{
  const { readOnlyRetainedWorkAmoV8Metadata, workAmoV8Estimates } = isolatedFunctions(
    apiSource, ["readOnlyRetainedWorkAmoV8Metadata", "workAmoV8Estimates"], {
      WORK_AMO_V8_ALLOWED_FACE_PROOFS, canonicalNonNegativeIntegerText: (value) => value ?? "", workAmoV8UnitTerms,
    });
  const networkValueQ8 = "17996608429827348604076055450";
  assert.deepEqual(Object.keys(workAmoV8Estimates(networkValueQ8)), ["25000"]);
  assert.deepEqual(Object.keys(workAmoV8Estimates("")), []);
  for (const open of [[], ...WORK_AMO_LIQUIDITY_TIERS.map((tier) => [tier.unitFaceProofs]), WORK_AMO_FACE_PROOFS.slice(1)]) {
    const estimates = workAmoV8Estimates(networkValueQ8, [25_000, ...open]);
    assert.deepEqual(Object.keys(estimates), [25_000, ...open].map(String));
    for (const [face, estimate] of Object.entries(estimates)) assert.equal(estimate.unitPriceSats, face);
  }

  const open = { listingWritesEnabled: true, reasonCode: "", replayReady: true, schemaReady: true };
  const retained = readOnlyRetainedWorkAmoV8Metadata({
    ...Object.fromEntries(tierKeys.map((key) => [key, open])),
    estimates: workAmoV8Estimates(networkValueQ8, WORK_AMO_FACE_PROOFS),
    listingWritesEnabled: true,
  });
  assert.deepEqual(Object.keys(retained.estimates), ["25000"]);
  for (const [key, reasonCode] of [["expandedLiquidity", "work-amo-expanded-liquidity-retained"],
    ["expandedLiquidityV2", `${EXPANDED_LIQUIDITY_V2_MODEL}-retained`]]) {
    assert.equal(retained[key].listingWritesEnabled, false, key);
    assert.equal(retained[key].replayReady, false, key);
    assert.equal(retained[key].reasonCode, reasonCode);
  }
  assert.deepEqual(tierKeys, ["expandedLiquidity", "expandedLiquidityV2"], "a new size needs its own retained copy");
}

{
  // One List of each size, from its ledger row to the credit value, the Log,
  // the row rebuilt from the Log, and the previews that keep only named fields.
  const previewKeys = (name) => [...apiSource.split(`const ${name} = [`)[1].split("];")[0].matchAll(/"(\w+)"/gu)]
    .map(([, key]) => key);
  const rows = isolatedFunctions(apiSource, [
    "tokenStateWithCreditNetworkValueDetails", "tokenActivityItemsFromState", "tokenValueStateFromIndexedActivity",
    "tokenSummaryPreviewRecord", "tokenSummaryMarketPreviewRecord", "summaryPreviewValue", "summaryPreviewLevels",
  ], {
    Buffer, SUMMARY_MARKET_PREVIEW_MAX_BYTES: 16 * 1024, SUMMARY_PREVIEW_MAX_BYTES: 64 * 1024, SUMMARY_PREVIEW_MAX_DEPTH: 16,
    INCB_TOKEN_ID: "incb", POWB_TOKEN_ID: "powb", TOKEN_MIN_MUTATION_PRICE_SATS: 546, WORK_ATOMIC_PROJECTION_MODEL: "atoms",
    WORK_PRECISION_V2_MODEL: "", WORK_SUBATOM_DECIMALS: 16, WORK_SUBATOM_PROJECTION_MODEL, WORK_SUBATOM_UNIT_SCALE_TEXT: "",
    WORK_AMO_V5_ACTIVATION_HEIGHT: 1, WORK_TOKEN_ID,
    TOKEN_SUMMARY_MARKET_PREVIEW_KEYS: previewKeys("TOKEN_SUMMARY_MARKET_PREVIEW_KEYS"),
    TOKEN_SUMMARY_NESTED_LISTING_PREVIEW_KEYS: previewKeys("TOKEN_SUMMARY_NESTED_LISTING_PREVIEW_KEYS"),
    tokenListingCanProjectCloseActivity, workListingFaceProofs, workListingLiquidityFees, workListingLiquidityFeeSats,
    workListingLiquidityPayment, numericValue: (value) => Number(value) || 0,
    activityStatusTag: String, networkLabel: String, shortAddress: String, mergedSourceLabel: String, normalizeTokenScope: String,
    formatWorkSubatoms: String, isBondTokenId: () => false, isWorkTokenId: (tokenId) => tokenId === WORK_TOKEN_ID,
    tokenListingHasConfirmedSaleTicketSeal: () => false, tokenListingHasPendingSaleTicketSeal: () => false,
    isWorkBatchTransferParent: () => false, tokenCanUseCreditNetworkFloor: () => true,
    tokenStateWithPendingStats: (state) => state,
    canonicalIntegerText: () => "", canonicalEventIdentityDetails: () => ({}),
    canonicalMinerFeeDetailsFromActivity: () => ({}), canonicalWorkDefaults: () => ({}), emptyTokenPayloadSnapshot: () => ({}),
    canonicalWorkTokenDefinition: () => ({ registryAddress: "registry", ticker: "WORK", tokenId: WORK_TOKEN_ID }),
    canonicalPowbTokenDefinition: () => ({}), canonicalIncbTokenDefinition: () => ({}), indexedThroughBlockFromItems: () => 0,
    tokenAmountFieldsFromRecord: ({ amountSubatoms }) => ({ amountSubatoms }), workAmountStorageModelFromActivity: () => "",
    tokenLedgerAmountFromRecord: (_tokenId, { amountSubatoms }) => BigInt(amountSubatoms),
    tokenLedgerAmountFields: (_tokenId, amount) => ({ amountSubatoms: String(amount) }),
    indexedActivityValue: (item, ...keys) => keys.map((key) => item[key]).find(Boolean),
    creditSalePriceFromActivityItem: ({ unitFaceProofs }) => unitFaceProofs, completeTokenMarketOverlayItems: async () => [],
    mergeTokenStateItemsByKey: (items) => items, mergeTokenListingRecord: (_current, listing) => listing,
    tokenSaleItemKey: () => "", mergeTokenSaleRecord: (sale) => sale, tokenClosedListingItemKey: () => "",
  });
  for (const face of WORK_AMO_FACE_PROOFS) {
    const { fees = [], totalFeeSats = 0 } = workAmoLiquidityTier(face) ?? {};
    const paid = fees.map(({ address, sats }, index) => ({ address, sats, vout: 3 + index }));
    const listing = {
      amountSubatoms: "7", blockHash: "c1".repeat(32), blockHeight: 1_200, blockIndex: 3, confirmed: true,
      createdAt: "2026-01-01T00:00:00Z", listingId: "ab".repeat(32), minerFeeSats: 20, network: "livenet", priceSats: face,
      protocolVout: 1, recordOrdinal: 0, registryAddress: "registry", sellerAddress: "seller", ticker: "WORK",
      saleAuthorization: { unitFaceProofs: face, version: WORK_AMO_V8_AUTH_VERSION }, tokenId: WORK_TOKEN_ID,
      ...(face === WORK_AMO_EXPANDED_FACE_PROOFS ? { liquidityFeeSats: paid[0].sats, liquidityFeeVout: paid[0].vout }
        : paid.length > 0 ? { liquidityFees: paid } : {}),
    };
    const value = (row) => rows.tokenStateWithCreditNetworkValueDetails({ listings: [row], tokens: [{ tokenId: WORK_TOKEN_ID }] });
    const log = (row) => rows.tokenActivityItemsFromState({ listings: [row] }, "index");
    const [valued] = value(listing).listings;
    const [opening] = log(listing);
    for (const row of [valued, opening]) {
      assert.equal(row.marketplaceMutationFeeSats, 546 + totalFeeSats, `${face}: List fees count once`);
      assert.equal(row.frozenNetworkValueSats, 546 + totalFeeSats + 20);
    }
    assert.equal(opening.amountSats, 546 + totalFeeSats);
    assert.deepEqual([...opening.participants], ["seller", "registry", ...paid.map(({ address }) => address)]);

    const [rebuilt] = (await rows.tokenValueStateFromIndexedActivity("livenet", {
      activity: [{ ...opening, saleAuthorization: listing.saleAuthorization }],
    }, WORK_TOKEN_ID, { workAmountStorageModel: WORK_SUBATOM_PROJECTION_MODEL })).listings;
    const preview = rows.tokenSummaryMarketPreviewRecord({ ...listing, closedListing: listing, listing },
      { includeNestedListings: true });
    for (const row of [rebuilt, preview, preview.closedListing, preview.listing]) {
      assert.deepEqual(workListingLiquidityFees(row), paid, `${face}: a copied row lost its List fees`);
    }
    for (const project of fees.length > 0 ? [value, log] : []) {
      assert.throws(() => project({ ...listing, liquidityFeeSats: undefined, liquidityFees: paid.slice(1) }),
        /missing its verified liquidity fee/u, `${face}: an unproven fee is never counted as zero`);
    }
  }
}

{
  // The block replay around a stubbed engine: which declaration it gets, what
  // the sealed block keeps, and what a failed proof leaves behind.
  const pins = startedTier("expandedLiquidityV2");
  const firstHeight = expandedLiquidityV2FirstHeight(pins);
  const world = { env: {}, reads: [] };
  const empty = { blockTransactionCount: 0, derivedEventCount: 0, economicState: {}, events: [], feeTransitions: [],
    outcomes: new Map(), protocolRecordCount: 0, rawProtocolCandidateCount: 0, records: [] };
  const { cachedWorkAmoV5BlockProjection } = isolatedFunctions(apiSource, [
    "configuredExpandedLiquidityV2Declaration", "pruneInternalVerifierStateCache", "cachedInternalVerifierState",
    "completeWorkAmoV5BlockProjection", "cachedWorkAmoV5BlockProjection", "storedWorkAmoV5ReplayRecords", "storedWorkAmoV5Traces",
    "storedWorkAmoV5WorkProjection", "workMailEnvelopesFillReplay",
  ], {
    INTERNAL_VERIFIER_BLOCK_STATE_TTL_MS: 60_000, WORK_AMO_V5_FULL_REPLAY_RECORDS_MAX: 2_056, WORK_AMO_V5_FULL_REPLAY_JSON_MAX: 160_000_000,
    INTERNAL_VERIFIER_STATE_TTL_MS: 60_000, WORK_AMO_V5_ACTIVATION_HEIGHT: 2, process: world,
    WORK_AMO_V5_BLOCK_SEQUENCER_MODEL: "", WORK_AMO_V5_RAW_BLOCK_DESCRIPTOR_MODEL: undefined,
    WORK_AMO_V5_RAW_TRANSITION_CHAIN_MODEL: undefined, WORK_BATCH_CONFIGURATION: {}, WORK_MAIL_BATCH_CONFIGURATION: {},
    configuredExpandedLiquidityDeclaration: () => null, expandedLiquidityForReplay: async () => null,
    expandedLiquidityV2ForReplay, normalizeExpandedLiquidityV2Pins,
    expandedLiquidityV2Boundary: async (network, declaration, height, blockHash) => {
      world.reads.push([network, declaration.txid, height, blockHash]);
      if (world.boundary instanceof Error) throw world.boundary;
      return world.boundary;
    },
    replayWorkAmoV5RawBlock: ({ expandedLiquidityV2 }) => {
      world.replayed = expandedLiquidityV2;
      return { ...empty, ...(expandedLiquidityV2 ? { expandedLiquidityV2 } : {}) };
    },
    workAmoV5OpeningAccumulatorState: async () => ({ priorTransition: world.prior, state: {} }),
    workAmoV5ProtocolRecordsForCurrentBlock: () => ({ rawProtocolCandidateCount: 0, records: [] }),
    workAmoV5ReplayRecordsWithDerived: (records) => records,
    workAmoV6ReplayInputsForBlock: async () => ({}), workAmoV8ReplayInputsForBlock: async () => ({}),
    workBatchReplayContext: async () => null, workMailBatchReplayContext: async () => null,
    normalizedWorkAmoV5Bip141Witness: () => ({}), exactWorkAmoV5RawBlockDescriptorCommitment: () => true,
    exactWorkAmoV5RawTransitionChainCommitment: () => true, workAmoV5CanonicalPayloadCommitment: () => ({}),
    workAmoV5EventSetCommitment: () => ({}), workAmoV5CanonicalStateCommitment: () => ({}), projectWorkAmoV5RawEvents: () => ({}),
  }, "const INTERNAL_VERIFIER_STATE_CACHE = new Map();");
  const seal = async (height) => (await cachedWorkAmoV5BlockProjection(
    { blockHash: "c1".repeat(32), blockTransactions: [], previousBlockHash: "c0".repeat(32) }, "livenet", height)).transition;
  const sealsWithout = async (height, message) => {
    assert.equal(Object.hasOwn(await seal(height), "expandedLiquidityV2"), false, message);
    assert.equal(world.replayed, null, message);
  };
  // The indexer's log repeats only the status, code and reason of a failure.
  const stops = (height, reason) => assert.rejects(seal(height), ({ details, message, statusCode }) => reason.test(message) &&
    statusCode === 503 && details.code === "WORK_AMO_EXPANDED_LIQUIDITY_V2_REPLAY_STOPPED" && details.reason === message);
  await sealsWithout(firstHeight, "nothing is declared");
  world.env.WORK_AMO_TIER_2500000_DECLARATION = "{}";
  await stops(firstHeight - 2, /declaration-pins-invalid/u);
  world.env.WORK_AMO_TIER_2500000_DECLARATION = JSON.stringify(pins);
  await sealsWithout(firstHeight - 1, "the block before the first eligible one");
  assert.deepEqual(world.reads, []);

  // Without its proof the first eligible block is not sealed and the next try
  // reads again. A block kept from before the setting is not reused either.
  world.boundary = new Error("Bitcoin Core is unavailable.");
  await stops(firstHeight, /Bitcoin Core is unavailable/u);
  world.boundary = null;
  await stops(firstHeight, /declaration-unverified/u);
  world.boundary = pins;
  assert.equal(JSON.stringify((await seal(firstHeight)).expandedLiquidityV2), JSON.stringify(pins));
  assert.equal(await seal(firstHeight), await seal(firstHeight), "a proved block is kept");
  assert.deepEqual(world.reads, Array(3).fill(["livenet", pins.txid, firstHeight, "c1".repeat(32)]));

  // Later blocks inherit it from the sealed one, even with the setting cleared.
  delete world.env.WORK_AMO_TIER_2500000_DECLARATION;
  world.prior = { payload: { blockAtomic: true, blockHash: "c0".repeat(32), blockHeight: firstHeight, complete: true,
    expandedLiquidityV2: pins, feeOnce: true, invalidZero: true, network: "livenet",
    transitionChainCommitment: { model: "canonical-work-amo-raw-transition-chain-sha256-v1", sha256: "de".repeat(32) } } };
  assert.equal(JSON.stringify((await seal(firstHeight + 1)).expandedLiquidityV2), JSON.stringify(pins));
  world.prior.payload.expandedLiquidityV2 = { ...pins, txid: "" };
  await stops(firstHeight + 2, /sealed-declaration-invalid/u);
  assert.equal(world.reads.length, 3);
}

{
  const { assertWorkMarketplaceBroadcastAllowed, transaction } =
    broadcastAdmissionFixture();
  await assert.doesNotReject(
    assertWorkMarketplaceBroadcastAllowed(
      transaction(
        1_092,
        ["pwt1:send3:work", "pwt1:send3:work"],
        { protocolBeforePayment: ["pwm1:m:mail"] },
      ),
      "livenet",
    ),
    "two canonical send3 records must accept one exact 546*n payment",
  );
  await assert.doesNotReject(
    assertWorkMarketplaceBroadcastAllowed(
      transaction(600, ["pwt1:send3:work"]),
      "livenet",
    ),
    "one transfer retains the historical >=546 payment rule",
  );
  await assert.doesNotReject(
    assertWorkMarketplaceBroadcastAllowed(
      transaction(
        [546, 546],
        ["pwt1:send3:work", "pwt1:send3:work"],
      ),
      "livenet",
    ),
    "two distinct registry outputs remain valid",
  );
  await assert.rejects(
    assertWorkMarketplaceBroadcastAllowed(
      transaction(
        546,
        ["pwt1:send3:work", "pwt1:send3:work"],
      ),
      "livenet",
    ),
    (error) =>
      error?.details?.code ===
      "WORK_AMO_V8_TRANSFER_SHAPE_INVALID",
    "an underpaid aggregate registry output must fail closed",
  );
  await assert.rejects(
    assertWorkMarketplaceBroadcastAllowed(
      transaction(
        1_093,
        ["pwt1:send3:work", "pwt1:send3:work"],
      ),
      "livenet",
    ),
    (error) =>
      error?.details?.code ===
      "WORK_AMO_V8_TRANSFER_SHAPE_INVALID",
    "multi-transfer aggregate payment must be exact",
  );
  await assert.rejects(
    assertWorkMarketplaceBroadcastAllowed(
      transaction(1_092, [
        "pwt1:send3:work",
        "pwt1:send3:work",
        "pwt1:send3:other",
      ]),
      "livenet",
    ),
    (error) =>
      error?.details?.code ===
      "WORK_AMO_V8_TRANSFER_SHAPE_INVALID",
    "a mixed pwt record set must not reuse the WORK aggregate payment",
  );
  await assert.rejects(
    assertWorkMarketplaceBroadcastAllowed(
      transaction(
        1_092,
        ["pwt1:send3:work", "pwt1:send3:work"],
        { protocolAfterPayment: ["pwm1:m:late-mail"] },
      ),
      "livenet",
    ),
    (error) =>
      error?.details?.code ===
      "WORK_AMO_V8_TRANSFER_SHAPE_INVALID",
    "an aggregate payment cannot fund transfers around a later mail envelope",
  );
  await assert.rejects(
    assertWorkMarketplaceBroadcastAllowed(
      transaction(
        1_092,
        ["pwt1:send3:work", "pwt1:send3:work"],
        { protocolBeforePayment: ["pwa1:usd1:forbidden"] },
      ),
      "livenet",
    ),
    (error) =>
      error?.details?.code ===
      "WORK_AMO_V8_TRANSFER_SHAPE_INVALID",
    "aggregate WORK transfers permit only an earlier PWM envelope",
  );
}

{
  const listAction = v8MarketplaceActionFixture("list5", {
    actionPosition: {
      blockHash: "3".repeat(64),
      blockHeight: 101,
      blockTransactionIndex: 0,
      protocolVout: 2,
      recordOrdinal: 0,
    },
  });
  const { assertWorkMarketplaceBroadcastAllowed, transaction } =
    broadcastAdmissionFixture({
      actions: [listAction],
      metadataOverrides: { legacyWriteEmbargo: true },
    });
  await assert.doesNotReject(
    assertWorkMarketplaceBroadcastAllowed(
      transaction(546, []),
      "livenet",
    ),
    "V8 declaration embargo must not reject a valid V8 listing as legacy",
  );

  const frozen = deriveWorkAmoV8FrozenTerms(
    listAction.saleAuthorization,
    {
      activationHeight: 101,
      listingBondContributionQ8: "54600000000",
      listingPosition: listAction.actionPosition,
      networkValueBeforeQ8: "7000000000000000",
      spendableAmountSubatoms: "210000000000000000000000",
    },
  );
  assert.equal(frozen.valid, true);
  const sealAction = v8MarketplaceActionFixture("seal5", {
    actionPosition: {
      blockHash: "5".repeat(64),
      blockHeight: 102,
      blockTransactionIndex: 0,
      protocolVout: 2,
      recordOrdinal: 0,
    },
    listingAuthorization: listAction.saleAuthorization,
    listingFrozenTerms: frozen.frozenTerms,
    listingId: "3".repeat(64),
    listingPosition: listAction.actionPosition,
    referencesListingFrozenTerms: true,
  });
  const sealFixture = broadcastAdmissionFixture({
    actions: [sealAction],
    metadataOverrides: { legacyWriteEmbargo: true },
  });
  await assert.doesNotReject(
    sealFixture.assertWorkMarketplaceBroadcastAllowed(
      sealFixture.transaction(546, []),
      "livenet",
    ),
    "V8 declaration embargo must not reject a valid V8 seal as legacy",
  );
}

{
  const calls = { discovery: 0 };
  const { workAmoV8ReplayPrecisionOptions } = isolatedFunctions(
    apiSource,
    ["workAmoV8ReplayPrecisionOptions"],
    {
      workBatchReplayContext: async () => null,
      workMailBatchReplayContext: async () => null,
      WORK_ATOMIC_PROJECTION_MODEL: "work-atoms-v1",
      WORK_SUBATOM_PROJECTION_MODEL: "work-subatoms-v2",
      discoverExactWorkAmoV8Declaration: async () => {
        calls.discovery += 1;
        return {
          checked: true,
          declaration: null,
        };
      },
      freshDataUnavailableError: (message) => new Error(message),
      proofIndexWorkAmoV8ActivationLatch: async () => ({
        markerReady: true,
        pins: {
          activationHeight: 101,
        },
        reached: true,
      }),
    },
  );
  const current = await workAmoV8ReplayPrecisionOptions(
    "livenet",
    102,
  );
  assert.equal(current.workAmoV8ActivationHeight, 101);
  assert.equal(
    current.workAmountStorageModel,
    "work-subatoms-v2",
  );
  const historical = await workAmoV8ReplayPrecisionOptions(
    "livenet",
    100,
  );
  assert.equal(historical.workAmoV8ActivationHeight, 101);
  assert.equal(
    historical.workAmountStorageModel,
    "work-atoms-v1",
  );
  assert.equal(
    calls.discovery,
    0,
    "the persistent activation latch must remain authoritative without env pins",
  );
}

{
  let discoveryOptions = null;
  const { workAmoV8ReplayPrecisionOptions } = isolatedFunctions(
    apiSource,
    ["workAmoV8ReplayPrecisionOptions"],
    {
      workBatchReplayContext: async () => null,
      workMailBatchReplayContext: async () => null,
      WORK_ATOMIC_PROJECTION_MODEL: "work-atoms-v1",
      WORK_SUBATOM_PROJECTION_MODEL: "work-subatoms-v2",
      discoverExactWorkAmoV8Declaration: async (
        _network,
        options,
      ) => {
        discoveryOptions = options;
        return { checked: true, declaration: null };
      },
      freshDataUnavailableError: (message) => new Error(message),
      proofIndexWorkAmoV8ActivationLatch: async () => null,
    },
  );
  const checkpointHash = "c".repeat(64);
  const exact = await workAmoV8ReplayPrecisionOptions(
    "livenet",
    500,
    checkpointHash,
  );
  assert.equal(exact.workAmountStorageModel, "work-atoms-v1");
  assert.equal(discoveryOptions?.expectedTipHeight, 500);
  assert.equal(discoveryOptions?.expectedTipHash, checkpointHash);
}

function blockReplayInputsFixture({
  configuredDeclaration = null,
  discoveredDeclaration = null,
  latch = null,
} = {}) {
  let discoveryOptions = null;
  const replay = isolatedFunctions(
    apiSource,
    ["workAmoV8ReplayInputsForBlock"],
    {
      WORK_SUBATOM_PROJECTION_MODEL: "work-subatoms-v2",
      configuredWorkAmoV8Declaration: () =>
        configuredDeclaration,
      discoverExactWorkAmoV8Declaration: async (
        _network,
        options,
      ) => {
        discoveryOptions = options;
        return {
          checked: true,
          declaration: discoveredDeclaration,
        };
      },
      proofIndexWorkAmoV8ActivationLatch: async () => latch,
    },
    "let cachedWorkAmoV8ReplayInputs = null;",
  ).workAmoV8ReplayInputsForBlock;
  return {
    discoveryOptions: () => discoveryOptions,
    replay,
  };
}

{
  const contextAt501 = {
    blockHash: "b".repeat(64),
    blockTransactions: [{}],
    canonicalCoverage: true,
    coverageHeight: 501,
    indexedThroughBlock: 501,
    previousBlockHash: "a".repeat(64),
    transactions: [],
  };
  const preactivationFixture = blockReplayInputsFixture();
  const preactivation = await preactivationFixture.replay(
    contextAt501,
    501,
  );
  assert.equal(
    preactivation.workAmoV8,
    null,
    "next-block replay must remain live before any V8 declaration latch exists",
  );
  assert.equal(
    preactivationFixture.discoveryOptions()?.canonicalPrefix,
    contextAt501,
    "block replay must resolve declarations from its proven canonical prefix",
  );

  const activationWithoutLatch = blockReplayInputsFixture({
    discoveredDeclaration: { activationHeight: 501 },
  });
  const contextAt500 = {
    ...contextAt501,
    coverageHeight: 500,
    indexedThroughBlock: 500,
  };
  const beforeActivation = await activationWithoutLatch.replay(
    contextAt500,
    500,
  );
  assert.equal(beforeActivation.workAmoV8, null);
  await assert.rejects(
    activationWithoutLatch.replay(contextAt501, 501),
    /activated without a persistent Q16 migration latch/u,
    "a configured activation boundary must still fail closed without its migration latch",
  );
  await assert.rejects(
    activationWithoutLatch.replay(contextAt501, 500),
    /replay context does not match the required block height/u,
    "block replay must reject a verifier context from a different height",
  );

  const activatedReplay = blockReplayInputsFixture({
    latch: {
      activationHeight: 501,
      markerReady: true,
      pins: { activationHeight: 501 },
      reached: true,
    },
  });
  const activated = await activatedReplay.replay(
    contextAt501,
    501,
  );
  assert.equal(activated.workAmoV8?.activationHeight, 501);
  assert.equal(
    activated.workAmoV8?.amountStorageModel,
    "work-subatoms-v2",
  );
}

const declarationCommitment = Object.freeze({
  protocolRecord: "pwm1:m:work-amo-v8-declaration",
  protocolRecordBytes: 34,
  protocolRecordSha256: "9".repeat(64),
});
const authorityScriptPubKey = "a".repeat(44);
const declarationRegistry = "work-registry";
const minimumDeclarationPayment = 1_000;
const canonicalTipHash = "f".repeat(64);

function declarationCandidate({
  blockHeight,
  blockIndex,
  duplicateCarrier = false,
  txid,
}) {
  const blockHash = blockHeight.toString(16).padStart(64, "0");
  const vout = [
    {
      address: declarationRegistry,
      value: minimumDeclarationPayment,
    },
    { message: declarationCommitment.protocolRecord },
  ];
  if (duplicateCarrier) {
    vout.push({ message: declarationCommitment.protocolRecord });
  }
  return {
    blockHash,
    blockHeight,
    blockIndex,
    confirmed: true,
    txid,
    vin: [
      {
        prevout: {
          scriptpubkey: authorityScriptPubKey,
        },
      },
    ],
    vout,
  };
}

function declarationPins(candidate) {
  return {
    activationHeight: candidate.blockHeight + 1,
    authorityScriptPubKey,
    blockHash: candidate.blockHash,
    blockHeight: candidate.blockHeight,
    blockTransactionIndex: candidate.blockIndex,
    minimumPaymentSats: minimumDeclarationPayment,
    payloadBytes: declarationCommitment.protocolRecordBytes,
    payloadSha256: declarationCommitment.protocolRecordSha256,
    protocolVout: 1,
    recordOrdinal: 0,
    registryAddress: declarationRegistry,
    registryPaymentVout: 0,
    txid: candidate.txid,
  };
}

function apiDeclarationDiscoveryFixture(configured, candidates) {
  let checkpointReads = 0;
  let checkpointHeight = null;
  let indexReads = 0;
  let indexOptions = null;
  const rpcMethods = [];
  const byTxid = new Map(
    candidates.map((candidate) => [candidate.txid, candidate]),
  );
  const byHash = new Map(
    candidates.map((candidate) => [
      candidate.blockHash,
      candidate,
    ]),
  );
  const discovery = isolatedFunctions(
    apiSource,
    [
      "workAmoV8DeclarationCandidatesFromCanonicalTransactions",
      "workAmoV8DeclarationCandidatesFromCanonicalPrefix",
      "workAmoV8DeclarationCandidatesFromCanonicalCheckpoint",
      "workAmoV8DeclarationsEqual",
      "discoverExactWorkAmoV8Declaration",
    ],
    {
      TX_FETCH_CONCURRENCY: 4,
      WORK_AMO_V5_DECLARATION_AUTHORITY_SCRIPT_PUBKEY:
        authorityScriptPubKey,
      WORK_AMO_V5_DECLARATION_MIN_PAYMENT_SATS:
        minimumDeclarationPayment,
      WORK_AMO_V5_DECLARATION_REGISTRY_ADDRESS:
        declarationRegistry,
      WORK_AMO_V8_EXPECTED_DECLARATION_COMMITMENT:
        declarationCommitment,
      addressFromVout: (output) => output?.address ?? "",
      bitcoinRpc: async (method, params) => {
        rpcMethods.push(method);
        if (method === "getblockcount") {
          return { ok: true, result: 500 };
        }
        if (method === "getbestblockhash") {
          return { ok: true, result: canonicalTipHash };
        }
        if (method === "getblockhash") {
          const candidate = candidates.find(
            (entry) => entry.blockHeight === Number(params?.[0]),
          );
          return {
            ok:
              Boolean(candidate) ||
              Number(params?.[0]) === 500,
            result:
              candidate?.blockHash ??
              (Number(params?.[0]) === 500
                ? canonicalTipHash
                : ""),
          };
        }
        throw new Error(`Unexpected RPC method ${method}.`);
      },
      configuredWorkAmoV8Declaration: () => configured,
      decodedOpReturnAt: (outputs, vout) =>
        outputs?.[vout]?.message ?? "",
      errorSummary: (error) => String(error?.message ?? error),
      fetchCoreBlockTxidIndex: async (blockHash) => {
        const candidate = byHash.get(blockHash);
        return new Map(
          candidate
            ? [[candidate.txid, candidate.blockIndex]]
            : [],
        );
      },
      fetchTransactionFromBitcoinRpc: async (txid) =>
        byTxid.get(txid) ?? null,
      mapWithConcurrency: async (items, _limit, mapper) =>
        Promise.all(items.map(mapper)),
      proofIndexCanonicalTransactionsPayload: async (
        _network,
        height,
      ) => {
        checkpointReads += 1;
        checkpointHeight = Number(height);
        const checkpointCandidate = candidates.find(
          (candidate) =>
            candidate.blockHeight === checkpointHeight,
        );
        return {
          checkpointHash:
            checkpointCandidate?.blockHash ??
            (checkpointHeight === 500
              ? canonicalTipHash
              : ""),
          fault: null,
          indexedThroughBlock: checkpointHeight,
          transactions: candidates.filter(
            (candidate) =>
              candidate.blockHeight <= checkpointHeight,
          ),
        };
      },
      proofIndexWorkAmoV8DeclarationCandidates: async (
        _network,
        options,
      ) => {
        indexReads += 1;
        indexOptions = options;
        return {
          candidates: candidates.flatMap((candidate) =>
            candidate.vout.flatMap((output, protocolVout) =>
              output?.message === declarationCommitment.protocolRecord
                ? [{
                    blockHash: candidate.blockHash,
                    blockHeight: candidate.blockHeight,
                    blockTransactionIndex: candidate.blockIndex,
                    protocolVout,
                    recordOrdinal: 0,
                    txid: candidate.txid,
                  }]
                : [],
            )
          ),
          complete: true,
          overflow: false,
          scan: {
            blockHash: canonicalTipHash,
            complete: true,
            indexedThroughBlock: 500,
            tipHeight: 500,
          },
        };
      },
      transactionBlockHash: (transaction) =>
        transaction?.blockHash ?? "",
      transactionBlockHeight: (transaction) =>
        transaction?.blockHeight ?? null,
      transactionBlockIndex: (transaction) =>
        transaction?.blockIndex ?? null,
      transactionConfirmed: (transaction) =>
        transaction?.confirmed === true,
      transactionTxid: (transaction) => transaction?.txid ?? "",
      compareCanonicalUtf8: (left, right) =>
        Buffer.compare(
          Buffer.from(String(left), "utf8"),
          Buffer.from(String(right), "utf8"),
        ),
      workAmoV8DeclarationEvidenceFromTransaction: () => ({
        evidenceComplete: true,
      }),
    },
    `
      let workAmoV8DiscoveredDeclaration = null;
      let workAmoV8DeclarationEmbargoLatch = false;
      let workAmoV8DeclarationDiscoveryCache = {
        checked: false,
        declaration: null,
        error: "",
        expiresAt: 0,
        network: "",
        tipHash: "",
        tipHeight: 0,
      };
    `,
  ).discoverExactWorkAmoV8Declaration;
  discovery.checkpointHeight = () => checkpointHeight;
  discovery.checkpointReads = () => checkpointReads;
  discovery.indexOptions = () => indexOptions;
  discovery.indexReads = () => indexReads;
  discovery.rpcMethods = () => [...rpcMethods];
  return discovery;
}

{
  const earliest = declarationCandidate({
    blockHeight: 100,
    blockIndex: 9,
    txid: "1".repeat(64),
  });
  const later = declarationCandidate({
    blockHeight: 101,
    blockIndex: 0,
    txid: "2".repeat(64),
  });
  const configuredLater = apiDeclarationDiscoveryFixture(
    declarationPins(later),
    [later, earliest],
  );
  const conflict = await configuredLater("livenet", {
    force: true,
  });
  assert.equal(conflict.checked, false);
  assert.match(
    conflict.error,
    /configured-pins-conflict-with-earliest-canonical-declaration/u,
  );

  const configuredEarliest = apiDeclarationDiscoveryFixture(
    declarationPins(earliest),
    [later, earliest],
  );
  const discovered = await configuredEarliest("livenet", {
    force: true,
  });
  assert.equal(discovered.checked, true);
  assert.equal(discovered.declaration?.txid, earliest.txid);

  const ambiguous = declarationCandidate({
    blockHeight: 102,
    blockIndex: 3,
    duplicateCarrier: true,
    txid: "3".repeat(64),
  });
  const configuredAmbiguous = apiDeclarationDiscoveryFixture(
    declarationPins(ambiguous),
    [ambiguous],
  );
  const ambiguousResult = await configuredAmbiguous("livenet", {
    force: true,
  });
  assert.equal(ambiguousResult.checked, false);
  assert.match(
    ambiguousResult.error,
    /configured-pins-conflict-with-earliest-canonical-declaration/u,
  );
}

function canonicalReplayPrefix(
  blockHeight,
  blockHash,
  transactions = [],
) {
  return {
    blockHash,
    blockTransactions: [{}],
    canonicalCoverage: true,
    coverageHeight: blockHeight,
    indexedThroughBlock: blockHeight,
    previousBlockHash: "e".repeat(64),
    transactions,
  };
}

{
  const exactCheckpointDiscovery =
    apiDeclarationDiscoveryFixture(null, []);
  const exactCheckpoint = await exactCheckpointDiscovery(
    "livenet",
    {
      expectedTipHash: canonicalTipHash,
      expectedTipHeight: 500,
      force: true,
    },
  );
  assert.equal(exactCheckpoint.checked, true);
  assert.equal(exactCheckpoint.declaration, null);
  assert.equal(
    exactCheckpointDiscovery.checkpointHeight(),
    500,
  );
  assert.equal(exactCheckpointDiscovery.checkpointReads(), 1);
  assert.equal(exactCheckpointDiscovery.indexReads(), 0);
  assert.deepEqual(
    exactCheckpointDiscovery.rpcMethods(),
    ["getblockhash", "getblockhash"],
    "an exact summary checkpoint must not depend on the newer Core best tip",
  );
  const liveAfterCheckpoint = await exactCheckpointDiscovery(
    "livenet",
  );
  assert.equal(liveAfterCheckpoint.checked, true);
  assert.equal(exactCheckpointDiscovery.checkpointReads(), 1);
  assert.equal(exactCheckpointDiscovery.indexReads(), 1);
  assert.ok(
    exactCheckpointDiscovery.rpcMethods().includes("getblockcount") &&
      exactCheckpointDiscovery.rpcMethods().includes(
        "getbestblockhash",
      ),
    "an exact-checkpoint negative must not populate the live discovery cache",
  );

  const negativePrefixDiscovery =
    apiDeclarationDiscoveryFixture(null, []);
  const negative = await negativePrefixDiscovery("livenet", {
    canonicalPrefix: canonicalReplayPrefix(
      500,
      canonicalTipHash,
    ),
    force: true,
  });
  assert.equal(negative.checked, true);
  assert.equal(negative.declaration, null);
  assert.equal(
    negative.source,
    "canonical-replay-declaration-negative",
  );
  assert.equal(
    negativePrefixDiscovery.indexReads(),
    0,
    "canonical-prefix discovery must not require a published exact-tip snapshot",
  );

  const currentDeclaration = declarationCandidate({
    blockHeight: 500,
    blockIndex: 4,
    txid: "7".repeat(64),
  });
  const currentPrefixDiscovery =
    apiDeclarationDiscoveryFixture(
      null,
      [currentDeclaration],
    );
  const current = await currentPrefixDiscovery("livenet", {
    canonicalPrefix: canonicalReplayPrefix(
      500,
      currentDeclaration.blockHash,
      [currentDeclaration],
    ),
    force: true,
  });
  assert.equal(current.checked, true, current.error);
  assert.equal(
    current.declaration?.txid,
    currentDeclaration.txid,
    "a declaration in the current replay prefix must be discovered without a published exact-tip snapshot",
  );
  assert.equal(currentPrefixDiscovery.indexReads(), 0);

  const futureDeclaration = declarationCandidate({
    blockHeight: 501,
    blockIndex: 2,
    txid: "8".repeat(64),
  });
  const futurePrefixDiscovery =
    apiDeclarationDiscoveryFixture(
      declarationPins(futureDeclaration),
      [futureDeclaration],
    );
  const beforeFuture = await futurePrefixDiscovery("livenet", {
    canonicalPrefix: canonicalReplayPrefix(
      500,
      canonicalTipHash,
    ),
    force: true,
  });
  assert.equal(beforeFuture.checked, true);
  assert.equal(
    beforeFuture.declaration,
    null,
    "configured future declaration pins must not bleed backward into historical replay",
  );
  const atFuture = await futurePrefixDiscovery("livenet", {
    canonicalPrefix: canonicalReplayPrefix(
      501,
      futureDeclaration.blockHash,
      [futureDeclaration],
    ),
    force: true,
  });
  assert.equal(atFuture.checked, true);
  assert.equal(atFuture.declaration?.txid, futureDeclaration.txid);
  const omittedAfterLatch = await futurePrefixDiscovery(
    "livenet",
    {
      canonicalPrefix: canonicalReplayPrefix(
        501,
        futureDeclaration.blockHash,
      ),
      force: true,
    },
  );
  assert.equal(omittedAfterLatch.checked, false);
  assert.match(
    omittedAfterLatch.error,
    /canonical-replay-prefix-conflicts-with-process-latch/u,
    "an in-scope process latch must be rediscovered identically from every replay prefix",
  );

  const wrongCurrentBlockHash = await apiDeclarationDiscoveryFixture(
    null,
    [currentDeclaration],
  )("livenet", {
    canonicalPrefix: canonicalReplayPrefix(
      500,
      canonicalTipHash,
      [currentDeclaration],
    ),
    force: true,
  });
  assert.equal(wrongCurrentBlockHash.checked, false);
  assert.match(
    wrongCurrentBlockHash.error,
    /canonical-declaration-prefix-transaction-position-invalid/u,
    "the current block's transactions must be bound to the replay prefix hash",
  );

  const reorged = await apiDeclarationDiscoveryFixture(
    null,
    [],
  )("livenet", {
    canonicalPrefix: canonicalReplayPrefix(
      500,
      "d".repeat(64),
    ),
    force: true,
  });
  assert.equal(reorged.checked, false);
  assert.match(
    reorged.error,
    /canonical-replay-checkpoint-unavailable/u,
  );
}

function indexedPins(candidate) {
  return {
    activationHeight: candidate.block_height + 1,
    declarationBlockHash: candidate.block_hash,
    declarationBlockIndex: candidate.block_index,
    declarationHeight: candidate.block_height,
    declarationMemoBytes: candidate.data_bytes,
    declarationMemoSha256:
      declarationCommitment.protocolRecordSha256,
    declarationProtocolVout: candidate.protocol_vout,
    declarationRecordOrdinal: candidate.record_ordinal,
    declarationRegistryPaymentVout:
      candidate.registry_payment_vout,
    declarationTxid: candidate.txid,
  };
}

function indexDeclarationDiscoveryFixture(configured) {
  return isolatedFunctions(
    backfillSource,
    [
      "exactWorkAmoV8DeclarationPins",
      "discoverIndexedWorkAmoV8DeclarationPins",
    ],
    {
      NETWORK: "livenet",
      WORK_AMO_USD_QUOTE_AUTHORITY_SCRIPTPUBKEY:
        authorityScriptPubKey,
      WORK_AMO_USD_QUOTE_REGISTRY_ADDRESS:
        declarationRegistry,
      WORK_AMO_V5_DECLARATION_MIN_PAYMENT_SATS:
        minimumDeclarationPayment,
      WORK_AMO_V8_EXPECTED_DECLARATION_COMMITMENT:
        declarationCommitment,
      canonicalJsonText: (value) => JSON.stringify(value),
      configuredWorkAmoV8DeclarationPins: () => configured,
      normalizedLowerText: (value) =>
        String(value ?? "").trim().toLowerCase(),
      objectValue: (value) =>
        value &&
        typeof value === "object" &&
        !Array.isArray(value)
          ? value
          : {},
    },
  ).discoverIndexedWorkAmoV8DeclarationPins;
}

{
  const exactRow = {
    block_hash: "4".repeat(64),
    block_height: 200,
    block_index: 7,
    data_bytes: declarationCommitment.protocolRecordBytes,
    exact_carrier_count: 1,
    protocol_vout: 1,
    record_ordinal: 0,
    registry_payment_count: 1,
    registry_payment_vout: 0,
    txid: "5".repeat(64),
  };
  let queryCount = 0;
  let capturedSql = "";
  const configured = indexedPins(exactRow);
  const discoverExact =
    indexDeclarationDiscoveryFixture(configured);
  const result = await discoverExact({
    query: async (sql) => {
      queryCount += 1;
      capturedSql = sql;
      return { rows: [exactRow] };
    },
  });
  assert.equal(queryCount, 1);
  assert.equal(result.declarationTxid, exactRow.txid);
  assert.match(
    capturedSql,
    /ORDER BY\s+tx\.block_height ASC,\s+tx\.block_index ASC,\s+carrier\.vout ASC,\s+carrier\.output_index ASC[\s\S]*LIMIT 2/iu,
  );
  assert.match(
    capturedSql,
    /SELECT count\(\*\)[\s\S]*proof_indexer\.op_returns exact_carrier[\s\S]*\) = 1/iu,
    "invalid duplicate-carrier declarations must be filtered before canonical ordering",
  );
  assert.match(
    capturedSql,
    /SELECT count\(\*\)[\s\S]*proof_indexer\.tx_outputs exact_registry[\s\S]*\) = 1/iu,
    "invalid duplicate-payment declarations must be filtered before canonical ordering",
  );

  const discoverConflict = indexDeclarationDiscoveryFixture({
    ...configured,
    declarationTxid: "6".repeat(64),
  });
  await assert.rejects(
    discoverConflict({
      query: async () => ({ rows: [exactRow] }),
    }),
    /conflict with the earliest exact indexed declaration/u,
  );

  const discoverAmbiguous =
    indexDeclarationDiscoveryFixture(configured);
  await assert.rejects(
    discoverAmbiguous({
      query: async () => ({
        rows: [{
          ...exactRow,
          exact_carrier_count: 2,
        }],
      }),
    }),
    /indexed AMO V8 declaration selection diverged/iu,
    "a database result that violates the valid-candidate SQL must fail closed",
  );
}

console.log(
  "WORK AMO V8 gate regressions passed: pending decision normalization, larger List sizes, aggregate transfer admission, persistent Q16 replay, next-block liveness, and canonical declaration discovery.",
);
