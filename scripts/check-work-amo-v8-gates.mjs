#!/usr/bin/env node

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import {
  WORK_AMO_V5_DECLARATION_REGISTRY_ADDRESS,
  workAmoV5CanonicalPayloadCommitment,
} from "../server/work-amo-v5.mjs";
import {
  WORK_AMO_V8_AUTH_VERSION,
  WORK_AMO_V8_MODELS,
  deriveWorkAmoV8FrozenTerms, validateWorkAmoV8StaticAuthorization, workAmoV8UnitTerms,
  workAmoV8BroadcastDecision,
} from "../server/work-amo-v8.mjs";
import {
  WORK_TOKEN_ID,
} from "../server/work-units.mjs";

import {
  WORK_AMO_EXPANDED_FACE_PROOFS, WORK_AMO_LIQUIDITY_FEE_SATS, WORK_AMO_LISTING_REGISTRY_SCRIPT,
  WORK_AMO_LIQUIDITY_FEE_SCRIPT, workAmoExpandedListFeeOutput,
} from "../src/shared/protocol/workAmoExpandedLiquidity.mjs";

import { expandedLiquidityTransitionMatches, normalizeExpandedLiquidityPins } from "../server/work-amo-expanded-liquidity.mjs";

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
      workAmoV8Metadata: async () => readyMetadata,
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

{
  const auth = { ...v8SaleAuthorizationFixture(), unitFaceProofs: WORK_AMO_EXPANDED_FACE_PROOFS };
  const list = v8MarketplaceActionFixture("list5", { saleAuthorization: auth, expandedLiquidityFeeValid: true });
  const transact = async (actions, enabled) => {
    const { assertWorkMarketplaceBroadcastAllowed, transaction } = broadcastAdmissionFixture({
      actions, metadataOverrides: { expandedLiquidity: { listingWritesEnabled: enabled } },
    });
    return assertWorkMarketplaceBroadcastAllowed(transaction(546, ["pwt1:list5:work"]), "livenet");
  };
  await assert.rejects(transact([list], false), error => error.statusCode === 503);
  await assert.rejects(transact([{ ...list, expandedLiquidityFeeValid: false }], true), error => error.statusCode === 400);
  await assert.doesNotReject(transact([list], true));
  await assert.doesNotReject(transact([v8MarketplaceActionFixture("list5")], false));

  const pending = isolatedFunctions(apiSource, ["expandedLiquidityFeeVout", "pendingWorkMarketListingFromRecord"], {
    WORK_AMO_EXPANDED_FACE_PROOFS, WORK_AMO_LIQUIDITY_FEE_SATS, WORK_AMO_LISTING_REGISTRY_SCRIPT,
    WORK_TOKEN_ID, WORK_TOKEN_DEFAULT_REGISTRY_ADDRESS: auth.registryAddress, WORK_TOKEN_TICKER: "WORK",
    TOKEN_MIN_MUTATION_PRICE_SATS: 546, TOKEN_SALE_AUTH_WORK_AMO_V8_VERSION: WORK_AMO_V8_AUTH_VERSION,
    parseTokenPayload: saleAuthorization => ({ kind: "list", saleAuthorization }),
    workAmoExpandedListFeeOutput, validateWorkAmoV8StaticAuthorization,
    canonicalNonNegativeIntegerText: String, samePaymentAddress: (a, b) => a === b,
    pendingWorkMarketInvalidEvent: item => item,
    tokenPaymentAmountBeforeProtocol: outputs => outputs[0].value,
    tokenListingAnchorIsPresent: (outputs, value) => outputs[2]?.scriptpubkey === value.anchorScriptPubKey &&
      outputs[2].value === value.anchorValueSats,
  }).pendingWorkMarketListingFromRecord;
  const outputs = [{ scriptpubkey: WORK_AMO_LISTING_REGISTRY_SCRIPT, value: 546 }, { value: 0 },
    { scriptpubkey: auth.anchorScriptPubKey, value: 546 }, { scriptpubkey: WORK_AMO_LIQUIDITY_FEE_SCRIPT, value: 5460 }];
  const project = (message, vout, verified) => pending({ message, tx: { vout }, expandedCheckpoint: { verified },
    protocolVout: 1, recordOrdinal: 0, actorAddress: auth.sellerAddress, network: "livenet", txid: "ab".repeat(32) });
  const pendingLarge = project(auth, outputs, true).listing;
  assert.equal(pendingLarge.liquidityFeeVout, 3);
  assert.equal(pendingLarge.liquidityFeeSats, 5460);
  assert.equal(pendingLarge.frozenTerms, undefined);
  assert.equal(project(auth, outputs, false).listing.declarationVerificationPending, true);
  assert.equal(project(auth, outputs, false).listing.workMarketPricing.valid, null);
  assert.equal(project(auth, outputs.slice(0, 3), true).invalidEvent.reasonCode, "work-amo-expanded-liquidity-fee-invalid");
  assert.equal(project(v8SaleAuthorizationFixture(), outputs.slice(0, 3), false).listing.unitFaceProofs, 25000);
  const tip = { height: 1001, blockHash: "c1".repeat(32) };
  const pins = normalizeExpandedLiquidityPins({ txid: "11".repeat(32), blockHeight: 1000, blockHash: "aa".repeat(32),
    blockTransactionIndex: 2, protocolVout: 1, registryPaymentVout: 0, recordOrdinal: 0,
    firstEligibleBlockOffset: 1, firstEligibleTransactionIndex: 0 });
  const inherited = { blockHeight: tip.height, blockHash: tip.blockHash, payload: { blockHeight: tip.height,
    blockHash: tip.blockHash, network: "livenet", blockAtomic: true, invalidZero: true, complete: true, feeOnce: true,
    expandedLiquidity: pins, closingNetworkValueQ8: "100000000000000000000000000000",
    transitionChainCommitment: { model: "canonical-work-amo-raw-transition-chain-sha256-v1", sha256: "de".repeat(32) } } };
  let canonicalTip = tip;
  const pendingCheckpoint = isolatedFunctions(apiSource, ["pendingExpandedLiquidityCheckpoint"], {
    normalizeExpandedLiquidityPins, expandedLiquidityTransitionMatches, configuredExpandedLiquidityDeclaration: () => null,
    canonicalNonNegativeIntegerText: String, proofIndexWorkAmoBlockTransition: async () => inherited,
    bitcoinRpc: async () => canonicalTip, exactCoreTipFromBlockchainInfo: value => value,
  }).pendingExpandedLiquidityCheckpoint;
  const proof = await pendingCheckpoint("livenet", tip);
  assert.equal(proof.verified, true);
  canonicalTip = { ...tip, blockHash: "ef".repeat(32) };
  const uncertain = await pendingCheckpoint("livenet", tip);
  assert.equal(uncertain.verified, false);
  assert.equal(uncertain.beforeBoundary, false);

  const record = { mempoolCreatedAt: "2026-01-01T00:00:00Z", txid: pendingLarge.txid,
    records: [{ protocol: "pwt1", rawDecodeValid: true, message: "pwt1:list5:fixture", protocolVout: 1, recordOrdinal: 0 }],
    transaction: { vin: [{}], vout: outputs } };
  const hold = isolatedFunctions(apiSource, ["stagedExpandedLiquidityHold"], {
    WORK_TOKEN_ID, inputAddresses: () => [auth.sellerAddress], proofProtocolDataBytesForVout: () => 10,
    transactionMinerFeeSats: () => 20, tokenListingIsExpired: () => false, workAmoV8UnitTerms,
    pendingWorkMarketListingFromRecord: options => pending({ ...options, message: auth }),
    workAmountFieldsFromSubatoms: value => ({ amountSubatoms: String(value) }),
  }).stagedExpandedLiquidityHold;
  const balance = "1000000000000000000000";
  const state = { holders: [{ address: auth.sellerAddress, tokenId: WORK_TOKEN_ID, balanceSubatoms: balance },
    { address: "unrelated", tokenId: WORK_TOKEN_ID, balanceSubatoms: "99" }], listings: [] };
  const tracked = hold(state, record, "livenet", proof);
  assert.equal(tracked.confirmed, false);
  assert.equal(tracked.pendingReserveSubatoms, workAmoV8UnitTerms({ networkValueBeforeQ8: proof.networkValueQ8,
    unitFaceProofs: 250000 }).unitAmountSubatoms);
  assert.equal(tracked.frozenTerms, undefined);
  assert.equal(hold({ ...state, listings: [tracked] }, record, "livenet", proof), null);
  assert.equal(hold(state, record, "livenet", uncertain).pendingReserveSubatoms, balance);
  assert.equal(hold(state, record, "livenet", { beforeBoundary: true }), null);
  assert.equal(state.holders[1].balanceSubatoms, "99");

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
  "WORK AMO V8 gate regressions passed: pending decision normalization, aggregate transfer admission, persistent Q16 replay, next-block liveness, and canonical declaration discovery.",
);
