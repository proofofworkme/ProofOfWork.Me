import { readFileSync } from "node:fs";

const readme = readFileSync("README.md", "utf8");
const opReturnInfrastructure = readFileSync(
  "OP_RETURN_INFRASTRUCTURE.md",
  "utf8",
);
const server = readFileSync("server/proof-api.mjs", "utf8");
const electrumClient = readFileSync("server/electrum-client.mjs", "utf8");
const proofIndexReader = readFileSync("server/db/proof-index-reader.mjs", "utf8");
const proofIndexMailProjection = readFileSync(
  "server/proof-index-mail-projection.mjs",
  "utf8",
);
const proofIndexerBackfill = readFileSync("scripts/backfill-proof-indexer.mjs", "utf8");
const proofIndexerWorker = readFileSync("scripts/run-proof-indexer-worker.mjs", "utf8");
const proofIndexerParity = readFileSync("scripts/check-proof-indexer-parity.mjs", "utf8");
const summaryRouteReadiness = readFileSync(
  "scripts/check-summary-route-readiness.mjs",
  "utf8",
);
const marketplaceRegressions = readFileSync(
  "scripts/check-marketplace-regressions.mjs",
  "utf8",
);
const proofIndexerWorkerService = readFileSync(
  "deploy/proofofwork-indexer-worker.service",
  "utf8",
);
const proofIndexerSchema = readFileSync(
  "server/sql/proof-indexer-v1.sql",
  "utf8",
);
const workAmoV5Core = readFileSync("server/work-amo-v5.mjs", "utf8");
const workAmoV5SeedEvidence = readFileSync(
  "server/work-amo-v5-seed-evidence.mjs",
  "utf8",
);
const workAmoV5Migration = readFileSync(
  "scripts/migrate-work-amo-v5.mjs",
  "utf8",
);
const workAmoV6Core = readFileSync("server/work-amo-v6.mjs", "utf8");
const workAmoV6Migration = readFileSync(
  "scripts/migrate-work-amo-v6.mjs",
  "utf8",
);
const workAmoV8Core = readFileSync("server/work-amo-v8.mjs", "utf8");
const workAmoV8WorkerReadiness = readFileSync(
  "server/work-amo-v8-worker-readiness.mjs",
  "utf8",
);
const workAmoV8Migration = readFileSync(
  "scripts/migrate-work-precision-v2.mjs",
  "utf8",
);
const workAmoV8MetadataSource = sourceSliceBetween(
  server,
  /async function workAmoV8Metadata/,
  /async function withWorkMarketplaceV4Metadata/,
);
const ledgerSnapshotRetentionSource = sourceSliceBetween(
  proofIndexerBackfill,
  /async function pruneLedgerSnapshots/,
  /async function storeCanonicalSummarySnapshot/,
);
const bondHardPriceDeclaration = readFileSync(
  "server/bond-hard-price-declaration.mjs",
  "utf8",
);
const bondHardPriceDeclarationBuilder = readFileSync(
  "scripts/build-bond-hard-price-declaration.mjs",
  "utf8",
);
const bondHardPriceDeclarationPreparation = readFileSync(
  "scripts/prepare-bond-hard-price-declaration.mjs",
  "utf8",
);
const workUnits = readFileSync("server/work-units.mjs", "utf8");
const app = readFileSync("src/App.tsx", "utf8");
const appEntry = readFileSync("src/main.tsx", "utf8");
const seoMetadata = readFileSync("src/app/seoMetadata.mjs", "utf8");
const documentMetadata = readFileSync("src/app/documentMetadata.ts", "utf8");
const routeRegistry = readFileSync("src/app/routeRegistry.ts", "utf8");
const proofIndexDeploy = readFileSync("deploy/proofofwork-api-proof-index.conf", "utf8");
const proofIndexDbRoleLimits = readFileSync(
  "deploy/proof-indexer-db-role-limits.sql",
  "utf8",
);
const packageJson = readFileSync("package.json", "utf8");
const failures = [];

expectAll("API Electrum reads use one bounded persistent client", server, [
  /import \{ createElectrumClient \} from "\.\/electrum-client\.mjs"/,
  /const ELECTRUM_CLIENT = createElectrumClient\(\{[\s\S]*?maxInFlight:[\s\S]*?maxQueue:[\s\S]*?maxResponseBytes:/,
  /function electrumRequest\(method, params, timeoutMs = 30_000\) \{[\s\S]*?ELECTRUM_CLIENT\.request\(method, params, timeoutMs\)/,
]);
expectAll("Electrum transport is multiplexed and capacity bounded", electrumClient, [
  /class ElectrumClient/,
  /#operationsById = new Map\(\)/,
  /#queue = \[\]/,
  /#singleflight = new Map\(\)/,
  /new ElectrumQueueFullError/,
  /setKeepAlive\?\.\(true/,
  /this\.#operationsById\.set\(String\(id\), operation\)/,
]);
expectAll("canonical summary work is linear and latency-overlapped", server, [
  /function growthActualLiveTotalSatsAtProvider/,
  /function growthActualBaseNetworkValueBeforeCanonicalItemProvider/,
  /const baseValueBeforeCanonicalItem =\s*growthActualBaseNetworkValueBeforeCanonicalItemProvider\(/,
  /canonicalBaseLookup: canonicalBaseLookupDiagnostics/,
  /invalidCreatedAtRows/,
  /This provider preserves the same frozen\/live credit math/,
  /const BITCOIN_ADDRESS_VALIDATION_CACHE_MAX = 20_000/,
  /addresses\.size >= SEEDED_MAIL_ACTIVITY_MAX_ADDRESSES/,
  /currentTokenTableState,[\s\S]*?currentMarketOverlay,[\s\S]*?= await Promise\.all/,
  /workFloorWithIndexedMarketSummaryOverlay\([\s\S]*?currentMarketOverlay/,
]);
expect(
  "proof-index parity snapshot selector binds transition checks to the outer ledger snapshot payload",
  /ledger_snapshots\.payload->'workSufficientState'[\s\S]*?->'closingStateCommitment'[\s\S]*?transition\.closing_state_payload_bytes/u.test(
    proofIndexerParity,
  ) &&
    /ledger_snapshots\.payload->'workSufficientState'[\s\S]*?->'tokenStateCommitment'\s*=\s*transition\.payload/u.test(
      proofIndexerParity,
    ),
);
expect(
  "proof-index parity treats summary pending activity as a floor when no fresh log snapshot is loaded",
  /const pendingActivityCoverageExact = canonicalActivityRows\.length > 0/u.test(
    proofIndexerParity,
  ) &&
    /pendingCoverageMode:[\s\S]*?fresh-log-exact[\s\S]*?summary-floor/u.test(
      proofIndexerParity,
    ) &&
    /pendingActivityEventsForCoverage >=\s+expectedPendingActivityItems/u.test(
      proofIndexerParity,
    ),
);
expect(
  "proof-index parity counts fresh Log pending events with the snapshot first-seen fence",
  /PUBLIC_LOG_EVENT_KINDS/u.test(proofIndexerParity) &&
    /async function countSnapshotPendingPublicActivityEvents\([\s\S]*?COALESCE\(e\.event_time, e\.created_at\) <= \$3::timestamptz[\s\S]*?pending_tx\.first_seen_at[\s\S]*?pending_tx\.network = e\.network[\s\S]*?pending_tx\.txid = e\.txid[\s\S]*?e\.created_at[\s\S]*?e\.event_time[\s\S]*?<= \$3::timestamptz/u.test(
      proofIndexerParity,
    ) &&
    /pendingActivityEventsForCoverage[\s\S]*?snapshotPendingPublicActivityEvents[\s\S]*?pendingAllEvents/u.test(
      proofIndexerParity,
    ),
);
expect(
  "proof-index parity accepts current token tables that advance past the sampled summary checkpoint",
  /"token-state-current-relational"[\s\S]*?Number\(indexedTokenState\?\.indexedThroughBlock\) >=\s+canonicalSummaryIndexedThroughBlock/u.test(
    proofIndexerParity,
  ) &&
    /"work-token-state-current-relational"[\s\S]*?Number\(indexedWorkTokenState\?\.indexedThroughBlock\) >=\s+canonicalSummaryIndexedThroughBlock/u.test(
      proofIndexerParity,
    ),
);
expect(
  "proof-index parity skips optional activity snapshot identity when compact summaries do not store it",
  /const indexedActivitySnapshotAvailable =[\s\S]*?Boolean\(indexedActivityPayload\?\.snapshotId\)[\s\S]*?Array\.isArray\(indexedActivityPayload\?\.activity\)/u.test(
    proofIndexerParity,
  ) &&
    /"log-payload-snapshot-parity"[\s\S]*?!indexedActivitySnapshotAvailable \|\|[\s\S]*?indexedActivityPayload\.snapshotId ===[\s\S]*?indexedSnapshotAvailable/u.test(
      proofIndexerParity,
    ),
);
expect(
  "registry semantic parity keeps pre-V5 display enrichment out of activity fingerprints",
  /function registryParityPreWorkAmoV5Confirmed\([\s\S]*?WORK_AMO_V5_ACTIVATION_HEIGHT/u.test(
    proofIndexReader,
  ) &&
    /delete semantic\.participants;[\s\S]*?eventKind === "id-buy"[\s\S]*?delete semantic\.listingId/u.test(
      proofIndexReader,
    ),
);
const canonicalLedgerBuilderSource = sourceSliceBetween(
  server,
  /async function buildIndexedCanonicalLedgerPayload/,
  /function internalCanonicalWorkSummaryPayload/,
);
expectAll(
  "exact canonical value publication is block-ordered rather than wall-clock gated",
  server + canonicalLedgerBuilderSource,
  [
    /const CANONICAL_CONFIRMED_TIP_CUTOFF_MS = Number\.MAX_SAFE_INTEGER/,
    /cutoffMs: CANONICAL_CONFIRMED_TIP_CUTOFF_MS/,
    /valueCutoffMs: CANONICAL_CONFIRMED_TIP_CUTOFF_MS/,
    /function workFloorValueCutoffMs\(options = \{\}\) \{[\s\S]*?Number\.isSafeInteger\(requestedValueCutoffMs\)[\s\S]*?: Date\.now\(\)/,
    /const valueCutoffMs = workFloorValueCutoffMs\(options\)/,
    /growthActualNetworkValue\([\s\S]*?tokenSalesForValue,[\s\S]*?valueCutoffMs/,
  ],
);
const ledgerSnapshotChecksSource = sourceSliceBetween(
  server,
  /function ledgerSnapshotChecks\(/,
  /function attachLedgerMetadata/,
);
const uniqueMarketplaceMutationActivitySource = sourceSliceBetween(
  server,
  /function uniqueMarketplaceMutationActivity\(/,
  /function marketplaceMutationPaymentFlowSats\(/,
);
const confirmedActivityFlowSatsSource = sourceSliceBetween(
  server,
  /function confirmedActivityFlowSats\(/,
  /function tokenCanUseCreditNetworkFloor\(/,
);
const exactCreditFrozenValueComponentsSource = sourceSliceBetween(
  server,
  /function exactCreditFrozenValueComponentsAgree\(/,
  /function ledgerSnapshotChecks\(/,
);
const tokenRouteSource = sourceSliceBetween(
  server,
  /if \(url\.pathname === "\/api\/v1\/token"\)/,
  /if \(url\.pathname === "\/api\/v1\/token-summary"\)/,
);
const legacyBootstrapEvidenceReaderSource = sourceSliceBetween(
  proofIndexReader,
  /export function workAmoV5LegacyBootstrapCarryEvidenceFromRows\(/,
  /export async function proofIndexWorkAmoRelationalTokenStateEvidence\(/,
);
const legacyBootstrapEvidenceMatcherSource = sourceSliceBetween(
  server,
  /function workAmoV5LegacyBootstrapEvidenceMatches\(/,
  /function workAmoV5LegacyBootstrapReconciliation\(/,
);
const legacyBootstrapReconciliationSource = sourceSliceBetween(
  server,
  /function workAmoV5LegacyBootstrapReconciliation\(/,
  /function workAmoV5ClosingSummaryProjection\(/,
);
const legacyBootstrapProjectionSource = sourceSliceBetween(
  server,
  /function workAmoV5ClosingSummaryProjection\(/,
  /function exactWorkAmoV5RawTransitionChainCommitment\(/,
);
const verifiedWorkAmoV5ClosingStateSource = sourceSliceBetween(
  server,
  /async function workFloorWithVerifiedWorkAmoV5ClosingState\(/,
  /function exactCanonicalAmoPositionInteger\(/,
);
const marketplaceMutationEqualitySource = sourceSliceBetween(
  ledgerSnapshotChecksSource,
  /addCheck\(\s*"marketplace-mutation-fees-counted"/,
  /addCheck\(\s*"work-amo-v5-legacy-bootstrap-carry-proven"/,
);
const marketplaceMutationFeeHelperSource = sourceSliceBetween(
  server,
  /function marketplaceMutationFeesCountedOk/,
  /function activityKindHasDedicatedGrowthBucket/,
);
const q16MempoolBackfillSource = sourceSliceBetween(
  proofIndexerBackfill,
  /async function backfillMempoolScanSource/,
  /async function backfillSource/,
);
expect(
  "canonical ledger builds the expensive WORK floor exactly once",
  (canonicalLedgerBuilderSource.match(/workFloorPayloadFromState\(/gu) ?? [])
    .length === 1,
);
expect(
  "legacy frozen credit fallback includes explicit legacy and post-activation fixed value with only sub-proof tolerance",
  /"credit-frozen-value-includes-event-components"[\s\S]*?creditMinerFeeFlowSats \+[\s\S]*?legacyBootstrapCreditFixedSats \+[\s\S]*?postActivationCreditFixedSats,[\s\S]*?0\.01,/u.test(
    ledgerSnapshotChecksSource,
  ),
);

if (/\bWORK_TOKEN_REGISTRY_ADDRESS\b/u.test(server)) {
  failures.push(
    "proof-api references the removed WORK_TOKEN_REGISTRY_ADDRESS identifier",
  );
}

function expect(name, condition) {
  if (!condition) {
    failures.push(name);
  }
}

function expectAll(name, text, patterns) {
  for (const pattern of patterns) {
    expect(`${name}: ${pattern}`, pattern.test(text));
  }
}

function sourceSliceBetween(text, startPattern, endPattern) {
  const start = text.search(startPattern);
  if (start === -1) {
    return "";
  }
  const rest = text.slice(start);
  const end = rest.search(endPattern);
  return end === -1 ? rest : rest.slice(0, end);
}

function serviceEnvironmentNumber(
  name,
  source = proofIndexerWorkerService,
) {
  const matches = [
    ...source.matchAll(
      new RegExp(`^Environment=${name}=([0-9]+)\\s*$`, "gmu"),
    ),
  ];
  if (matches.length !== 1) {
    return Number.NaN;
  }
  return Number(matches[0][1]);
}

const fetchAddressMailSource = sourceSliceBetween(
  app,
  /async function fetchAddressMail/,
  /async function fetchTransactionJson/,
);
const loadDesktopTargetSource = sourceSliceBetween(
  app,
  /\n  async function loadDesktopTarget/,
  /\n  function clearDesktop/,
);
const desktopAppSource = sourceSliceBetween(
  app,
  /function DesktopApp/,
  /function ActivityApp/,
);
const pendingMempoolBasesSource = sourceSliceBetween(
  server,
  /function pendingMempoolBases/,
  /function firstPartyAddressReadBases/,
);
const txHexPayloadSource = sourceSliceBetween(
  server,
  /async function txHexPayload/,
  /async function directTxOutspendPayload/,
);
const infinityAppSource = sourceSliceBetween(
  app,
  /function InfinityApp\(/,
  /function TokenWalletApp\(/,
);
const growthWorkspaceSource = sourceSliceBetween(
  app,
  /function GrowthWorkspace\(/,
  /function IdLaunchApp\(/,
);
const workFloorRouteSource = sourceSliceBetween(
  server,
  /url\.pathname === "\/api\/v1\/work-floor"/,
  /url\.pathname === "\/api\/v1\/work-summary"/,
);
const tokenHistoryRouteSource = sourceSliceBetween(
  server,
  /url\.pathname === "\/api\/v1\/token-history"/,
  /url\.pathname === "\/api\/v1\/work-floor"/,
);
const ledgerSnapshotWithPayloadSource = sourceSliceBetween(
  proofIndexReader,
  /async function ledgerSnapshotWithPayload/,
  /async function tokenStateSnapshotForScope/,
);
const compactActivitySummarySource = sourceSliceBetween(
  server,
  /function compactActivitySummaryPayload/,
  /function activityStatsFromItems/,
);
const proofIndexSnapshotPayloadSource = sourceSliceBetween(
  proofIndexReader,
  /export async function proofIndexSnapshotPayload/,
  /export async function proofIndexValueSummaryPayload/,
);
const strictCoreTokenListingReconciliationSource = sourceSliceBetween(
  server,
  /async function strictCoreTokenListingReconciliation/,
  /function tokenListingWithoutCloseMetadata/,
);
const storedEligibleCanonicalSummarySnapshotPayloadSource =
  sourceSliceBetween(
    proofIndexerBackfill,
    /async function storedEligibleCanonicalSummarySnapshotPayload/,
    /async function storedExactEligibleCanonicalSummarySnapshotPayload/,
  );
const canonicalQ16SummarySnapshotSqlEligibilitySource =
  sourceSliceBetween(
    proofIndexReader,
    /function canonicalQ16SummarySnapshotSqlEligibility/,
    /function workPrecisionStateCommitment/,
  );
const workPrecisionV2MigrationReadinessFullAuditSource =
  sourceSliceBetween(
    proofIndexReader,
    /async function proofIndexWorkPrecisionV2MigrationReadinessFullAudit/,
    /export async function proofIndexWorkAmoV8ActivationLatch/,
  );
const workerWorkPrecisionReplayReadySource = sourceSliceBetween(
  proofIndexerWorker,
  /async function assertWorkPrecisionReplayReady/,
  /async function assertWorkPrecisionPendingReady/,
);
const pendingWorkStageRequestSource = sourceSliceBetween(
  proofIndexerBackfill,
  /async function requestWorkQ16PendingStage/,
  /function canonicalWorkQ16PendingParentWitness/,
);
const workerBackfillPhasePlanSource = sourceSliceBetween(
  proofIndexerWorker,
  /export function workerBackfillPhasePlan/,
  /export function runScript/,
);
const workerRunCycleSource = sourceSliceBetween(
  proofIndexerWorker,
  /async function runCycle/,
  /async function main/,
);
const fetchIdRecordStateSource = sourceSliceBetween(
  app,
  /async function fetchIdRecordState/,
  /async function fetchGlobalActivity/,
);
const registerIdSource = sourceSliceBetween(
  app,
  /\n  async function registerId/,
  /\n  async function broadcastIdMutation/,
);
const broadcastIdMutationSource = sourceSliceBetween(
  app,
  /\n  async function broadcastIdMutation/,
  /\n  async function prepareIdSaleAuthorization/,
);
const idSalePreflightSource = sourceSliceBetween(
  app,
  /\n  async function prepareIdSaleAuthorization/,
  /\n  async function publishIdListing/,
);
const idLaunchAppSource = sourceSliceBetween(
  app,
  /function IdLaunchApp\(/,
  /function finitePositiveNumber\(/,
);
const storedHistoryPageSource = sourceSliceBetween(
  proofIndexReader,
  /function historyPageFromStoredPayload\(/,
  /function tokenHistoryItemsFromSnapshot\(/,
);
const snapshotTokenHistoryPageSource = sourceSliceBetween(
  proofIndexReader,
  /function tokenHistoryPageFromSnapshot\(/,
  /export async function proofIndexTokenMarketHistoryOverlayPayload\(/,
);
const exactTransferRecoverySource = sourceSliceBetween(
  server,
  /function exactTransferHistoryNeedsCanonicalRecovery\(/,
  /async function tokenHistoryPageWithCanonicalCreditValueOverlay\(/,
);
const repairWorkParticipantsSource = sourceSliceBetween(
  proofIndexerBackfill,
  /async function repairConfirmedWorkTransferParticipants\(/,
  /async function repairWorkMintMinterAttribution\(/,
);
const canonicalIdRepairSource = sourceSliceBetween(
  proofIndexerBackfill,
  /async function canonicalIdRepairTarget\(/,
  /\nif \(DRY_RUN\)/,
);
const tokenHistoryCoverageProjectionSource = sourceSliceBetween(
  proofIndexReader,
  /function tokenHistoryPageWithScanCoverage\(/,
  /function tokenListingId\(/,
);
const canonicalRecoverySource = sourceSliceBetween(
  proofIndexerBackfill,
  /function recoveryEndpointSpecs\(/,
  /async function replaceCreditBalancesFromVerifier\(/,
);
const blockScanCheckpointSource = sourceSliceBetween(
  proofIndexerBackfill,
  /async function latestBlockScanCheckpoint\(/,
  /async function backfillBlockScanSource\(/,
);
const blockScanSource = sourceSliceBetween(
  proofIndexerBackfill,
  /async function backfillBlockScanSource\(/,
  /async function mempoolScanState\(/,
);
const mempoolScanSource = sourceSliceBetween(
  proofIndexerBackfill,
  /async function backfillMempoolScanSource\(/,
  /async function backfillSource\(/,
);
const livePendingRegistrySource = sourceSliceBetween(
  server,
  /async function livePendingRegistryPayload\(/,
  /async function proveCurrentIdAbsence\(/,
);
const currentIdCoverageSource = sourceSliceBetween(
  server,
  /async function proveCurrentIdAbsence\(/,
  /function promiseOutcomeWithin\(/,
);
const confirmedIdRecordFromRowSource = sourceSliceBetween(
  proofIndexReader,
  /function confirmedIdRecordFromRow\(/,
  /async function confirmedIdRecordsFromCurrentTables\(/,
);
const confirmedIdRecordsFromCurrentTablesSource = sourceSliceBetween(
  proofIndexReader,
  /async function confirmedIdRecordsFromCurrentTables\(/,
  /function idLifecycleStateFromItems\(/,
);
const idRegistryProtocolFeeSource = sourceSliceBetween(
  proofIndexReader,
  /function idRegistryProtocolFeeSats\(/,
  /function eventRowPayload\(/,
);
const eventRowPayloadSource = sourceSliceBetween(
  proofIndexReader,
  /function eventRowPayload\(/,
  /function tokenMarketCanonicalListingProjectionPayload\(/,
);
const confirmedValueEventsAfterBlockSource = sourceSliceBetween(
  proofIndexReader,
  /export async function proofIndexConfirmedValueEventsAfterBlock\(/,
  /export async function proofIndexCreditListingsPayload\(/,
);
const valueSummaryPayloadSource = sourceSliceBetween(
  proofIndexReader,
  /export async function proofIndexValueSummaryPayload\(/,
  /function marketplaceMutationPaymentIdentityFromRow\(/,
);
const currentIdRegistryEventStateSource = sourceSliceBetween(
  proofIndexReader,
  /async function currentIdRegistryEventState\(/,
  /function registryHistoryEventKinds\(/,
);
const exactIdRouteSource = sourceSliceBetween(
  server,
  /const id = normalizePowId\(decodeURIComponent\(pathParts\[3\]\)\);/,
  /\n    if \(\n      pathParts\.length === 5/,
);
const tokenVerifierPayloadSource = sourceSliceBetween(
  server,
  /async function tokenVerifierPayload\(/,
  /async function idVerifierStateBundle\(/,
);
const idVerifierPayloadSource = sourceSliceBetween(
  server,
  /async function idVerifierPayload\(/,
  /function internalVerifierRequestAllowed\(/,
);
const indexedRegistryPayloadSource = sourceSliceBetween(
  server,
  /async function indexedRegistryPayload\(/,
  /function transactionInputAddresses\(/,
);
const internalVerifierRoutesSource = sourceSliceBetween(
  server,
  /if \(url\.pathname === "\/api\/v1\/internal\/token-verifier"\)/,
  /if \(url\.pathname === "\/api\/v1\/prices\/btc-usd"\)/,
);
const operationalScanMetadataSource = sourceSliceBetween(
  proofIndexReader,
  /async function latestProofIndexScanMetadata\(/,
  /async function latestProofIndexOperationalMetadata\(/,
);
const operationalHealthMetadataSource = sourceSliceBetween(
  proofIndexReader,
  /async function latestProofIndexOperationalMetadata\(/,
  /export async function proofIndexOperationalStatusPayload\(/,
);
const canonicalSummaryLedgerPayloadSource = sourceSliceBetween(
  proofIndexReader,
  /export async function proofIndexCanonicalSummaryLedgerPayload\(/,
  /export async function proofIndexSnapshotPayload\(/,
);
const addressIndexHealthSource = sourceSliceBetween(
  server,
  /async function addressIndexHealthPayload\(/,
  /async function electrumHealthPayload\(/,
);
const electrumHealthSource = sourceSliceBetween(
  server,
  /async function electrumHealthPayload\(/,
  /async function boundedHealthElectrumPayload\(/,
);
const boundedHealthElectrumSource = sourceSliceBetween(
  server,
  /async function boundedHealthElectrumPayload\(/,
  /async function filesystemHealthPayload\(/,
);
const fetchAddressUtxosFromElectrumSource = sourceSliceBetween(
  server,
  /async function fetchAddressUtxosFromElectrum\(/,
  /async function fetchAddressUtxosFromBlockchainInfo\(/,
);
const firstPartyAddressUtxoSource = sourceSliceBetween(
  server,
  /async function firstPartyAddressUtxoPayload\(/,
  /async function addressUtxoPayload\(/,
);
const addressUtxoPayloadSource = sourceSliceBetween(
  server,
  /async function addressUtxoPayload\(/,
  /async function txHexPayload\(/,
);
const healthPayloadSource = sourceSliceBetween(
  server,
  /async function loadHealthPayload\(/,
  /const CANONICAL_PUBLIC_READ_GATE_TTL_MS/,
);
const canonicalRebuildSource = sourceSliceBetween(
  proofIndexerBackfill,
  /async function prepareCanonicalRebuild\(/,
  /async function latestBlockScanCheckpoint\(/,
);
const canonicalTransactionDetailsSource = sourceSliceBetween(
  proofIndexerBackfill,
  /function canonicalOpReturnPayloadFromVout\(/,
  /async function persistCanonicalBlock\(/,
);
const canonicalRawPersistenceSource = sourceSliceBetween(
  proofIndexerBackfill,
  /async function persistCanonicalBlock\(/,
  /async function upsertTransaction\(/,
);
const historicalTransactionDetailHydrationSource = sourceSliceBetween(
  proofIndexerBackfill,
  /async function hydrateHistoricalCanonicalTransactionDetails\(/,
  /async function upsertTransaction\(/,
);
const canonicalBalanceReplaySource = sourceSliceBetween(
  proofIndexerBackfill,
  /async function rebuildConfirmedCreditBalancesFromCanonicalEvents\(/,
  /function snapshotSourceParams\(/,
);
const canonicalTransactionsReaderSource = sourceSliceBetween(
  proofIndexReader,
  /async function canonicalStateMetaFromPool\(/,
  /function tokenDefinitionFromRow\(/,
);
const pwmAggregationSource = sourceSliceBetween(
  proofIndexerBackfill,
  /function aggregatePwmProtocolItem\(/,
  /function protocolItemsFromTx\(/,
);
const indexedWalletTokenOverlaySource = sourceSliceBetween(
  proofIndexReader,
  /export async function proofIndexWalletTokenOverlayPayload\(/,
  /async function proofIndexScopedHolderHistoryPayload\(/,
);
const walletTokenOverlayMergeSource = sourceSliceBetween(
  server,
  /async function tokenPayloadWithIndexedWalletOverlay\(/,
  /function transferBalanceDeltaForAddress\(/,
);

expectAll("canonical ledger cache is first-class", server, [
  /LEDGER_CACHE_TTL_MS/,
  /LEDGER_CACHE_STALE_MS/,
  /LEDGER_FRESH_MIN_INTERVAL_MS/,
  /cacheKey === "ledger:livenet"/,
  /`payload:ledger:\$\{network\}`/,
  /`json:ledger:\$\{network\}`/,
  /function ledgerPayloadHasCurrentChecks\(/,
  /function ledgerPayloadAgeMs\(/,
]);

expectAll("live index worker confirms blocks before best-effort mempool visibility", proofIndexerWorker, [
  /const DEFAULT_WORKER_BACKFILL_SOURCES = "block-scan,mempool-scan"/,
  /const BACKFILL_RETRIES = Math\.min\(/,
  /async function runBackfillWithRetries\([\s\S]*?await runScript\("backfill-proof-indexer\.mjs"[\s\S]*?phase: "worker-backfill-retry"/,
  /await runBackfillWithRetries\(backfillEnv, runtime\)/,
  /POW_INDEX_BACKFILL_STORE_CANONICAL_SUMMARY_SNAPSHOT:[\s\S]*?BACKFILL_STORE_CANONICAL_SUMMARY_SNAPSHOT/,
  /POW_INDEX_BACKFILL_STORE_LEDGER_SNAPSHOT: BACKFILL_STORE_LEDGER_SNAPSHOT/,
  /const MAX_CONSECUTIVE_FAILURES = Math\.max\([\s\S]*?3/,
  /const escalating = shouldEscalateWorkerFailure\([\s\S]*?MAX_CONSECUTIVE_FAILURES[\s\S]*?if \(escalating\) \{\s*throw error;\s*\}/,
]);
expectAll("worker child processes and pending cleanup have strict wall-clock budgets", proofIndexerWorker, [
  /const STATUS_REQUEST_TIMEOUT_MS = Number\([\s\S]*?Math\.min\([\s\S]*?5_000/,
  /const PENDING_STATUS_BUDGET_MS = Number\([\s\S]*?15_000/,
  /const PENDING_STATUS_CONCURRENCY = Math\.min\([\s\S]*?5/,
  /const BACKFILL_CHILD_TIMEOUT_MS = Math\.min\([\s\S]*?15 \* 60_000[\s\S]*?4 \* 60_000/,
  /function runScript\([\s\S]*?wall-clock budget/,
  /function runScript\([\s\S]*?child\.kill\("SIGTERM"\)/,
  /function runScript\([\s\S]*?child\.kill\("SIGKILL"\)/,
  /const deadlineMs = Date\.now\(\) \+ PENDING_STATUS_BUDGET_MS[\s\S]*?await Promise\.all\([\s\S]*?PENDING_STATUS_CONCURRENCY/,
  /runScript\("backfill-proof-indexer\.mjs"[\s\S]*?timeoutMs: BACKFILL_CHILD_TIMEOUT_MS/,
  /runScript\("check-proof-indexer-parity\.mjs"[\s\S]*?timeoutMs: PARITY_CHILD_TIMEOUT_MS/,
]);
expectAll("cold canonical-summary rebuilds retain a finite supervised budget", proofIndexerBackfill, [
  /const CANONICAL_SUMMARY_REFRESH_TIMEOUT_MS = Math\.min\([\s\S]*?10 \* 60_000[\s\S]*?120_000/,
  /import \{ request as httpRequest \} from "node:http"/,
  /const CANONICAL_SUMMARY_RESPONSE_MAX_BYTES = 64 \* 1024 \* 1024/,
  /function readCanonicalSummaryJsonViaLoopbackHttp\([\s\S]*?agent: false[\s\S]*?method: "GET"[\s\S]*?signal: options\.signal/,
  /response\.headers\["content-length"\][\s\S]*?receivedBytes > maxBytes[\s\S]*?response\.complete !== true/,
  /url\.pathname === "\/api\/v1\/internal\/canonical-summary"[\s\S]*?loopbackApi[\s\S]*?url\.protocol === "http:"[\s\S]*?readCanonicalSummaryJsonViaLoopbackHttp/,
]);
expectAll(
  "historical canonical-summary barriers delegate to the exact reader and cannot use the generic shortcut",
  proofIndexerBackfill + server + canonicalSummaryLedgerPayloadSource,
  [
    /storedExactEligibleCanonicalSummarySnapshotPayload\([\s\S]*?searchParams\.set\("storedExact", "1"\)[\s\S]*?readJson\(exactSummaryUrl/,
    /!checkpointRequired &&[\s\S]*?previousCoverage === latestIndexedHeight/,
    /exactSnapshotStatus === "missing"[\s\S]*?eligibleSnapshotCount === 0[\s\S]*?exactSnapshotStatus !== "found"[\s\S]*?failed closed with status/,
    /const storedExact =[\s\S]*?url\.searchParams\.get\("storedExact"\)[\s\S]*?proofIndexCanonicalSummaryLedgerPayload\([\s\S]*?checkpointHeight,[\s\S]*?checkpointHash,[\s\S]*?exactStatus: true[\s\S]*?exactSnapshotStatus:/,
    /exactStatusRequested[\s\S]*?exactStatusResult\("invalid-request"\)[\s\S]*?exactStatusResult\("missing"\)[\s\S]*?"incomplete"[\s\S]*?"conflict"[\s\S]*?snapshotVersionCount: matchingSnapshotCount/,
  ],
);
expectAll("production worker pins confirmed-first and liveness budgets", proofIndexerWorkerService, [
  /POW_INDEX_WORKER_BACKFILL_SOURCES=block-scan,mempool-scan/,
  /POW_INDEX_BACKFILL_BLOCK_SCAN_MAX_BLOCKS=200/,
  /POW_INDEX_BACKFILL_BLOCK_SCAN_MAX_TXIDS=250/,
  /POW_INDEX_WORKER_BACKFILL_STORE_CANONICAL_SUMMARY_SNAPSHOT=1/,
  /POW_INDEX_MEMPOOL_SCAN_MAX_PROTOCOL_TXIDS=5/,
  /POW_INDEX_MEMPOOL_SCAN_BUDGET_MS=30000/,
  /POW_INDEX_PENDING_VERIFIER_TIMEOUT_MS=30000/,
  /POW_INDEX_STATUS_FETCH_TIMEOUT_MS=5000/,
  /POW_INDEX_PENDING_STATUS_LIMIT=64/,
  /POW_INDEX_PENDING_STATUS_BUDGET_MS=15000/,
  /POW_INDEX_PENDING_STATUS_CONCURRENCY=5/,
  /POW_INDEX_WORKER_PENDING_WITNESS_MAX_AGE_MS=600000/,
  /POW_INDEX_CANONICAL_SUMMARY_REFRESH_TIMEOUT_MS=600000/,
  /POW_INDEX_WORKER_BACKFILL_TIMEOUT_MS=900000/,
  /POW_INDEX_WORKER_PARITY_TIMEOUT_MS=120000/,
]);
expect(
  "production worker service must not pin supervised replay start height",
  !/POW_INDEX_BACKFILL_BLOCK_SCAN_FROM_HEIGHT/u.test(
    proofIndexerWorkerService,
  ),
);
expectAll("index worker strips supervised replay env from child backfills", proofIndexerWorker, [
  /function workerBackfillChildEnv\([\s\S]*?POW_INDEX_BACKFILL_BLOCK_SCAN_FROM_HEIGHT[\s\S]*?POW_INDEX_BACKFILL_CANONICAL_REBUILD[\s\S]*?POW_INDEX_REPAIR_ID_TXIDS/,
  /if \(!overrideKeys\.has\(key\)\) \{[\s\S]*?delete env\[key\]/,
  /const childEnv = workerBackfillChildEnv\(process\.env, envOverrides\)/,
  /env: childEnv/,
]);
const canonicalSummaryRefreshTimeoutMs = serviceEnvironmentNumber(
  "POW_INDEX_CANONICAL_SUMMARY_REFRESH_TIMEOUT_MS",
);
const workerBackfillTimeoutMs = serviceEnvironmentNumber(
  "POW_INDEX_WORKER_BACKFILL_TIMEOUT_MS",
);
const workerPendingBackfillTimeoutMs = serviceEnvironmentNumber(
  "POW_INDEX_WORKER_PENDING_BACKFILL_TIMEOUT_MS",
);
const workerPendingScanBudgetMs = serviceEnvironmentNumber(
  "POW_INDEX_MEMPOOL_SCAN_BUDGET_MS",
);
const workerPendingVerifierTimeoutMs = serviceEnvironmentNumber(
  "POW_INDEX_PENDING_VERIFIER_TIMEOUT_MS",
);
const workerCanonicalSummarySnapshotMaxBytes = serviceEnvironmentNumber(
  "POW_INDEX_CANONICAL_SUMMARY_SNAPSHOT_MAX_BYTES",
);
const workerCanonicalSummarySnapshotSqlTextMaxBytes =
  serviceEnvironmentNumber(
    "POW_INDEX_CANONICAL_SUMMARY_SNAPSHOT_SQL_TEXT_MAX_BYTES",
  );
const apiHealthMaxAgeMs = serviceEnvironmentNumber(
  "POW_INDEX_HEALTH_MAX_AGE_MS",
  proofIndexDeploy,
);
const apiCanonicalSummarySnapshotMaxBytes = serviceEnvironmentNumber(
  "POW_INDEX_CANONICAL_SUMMARY_SNAPSHOT_MAX_BYTES",
  proofIndexDeploy,
);
const apiCanonicalSummarySnapshotSqlTextMaxBytes = serviceEnvironmentNumber(
  "POW_INDEX_CANONICAL_SUMMARY_SNAPSHOT_SQL_TEXT_MAX_BYTES",
  proofIndexDeploy,
);
const apiPendingWitnessMaxAgeMs = serviceEnvironmentNumber(
  "POW_INDEX_WORKER_PENDING_WITNESS_MAX_AGE_MS",
  proofIndexDeploy,
);
const workerPendingWitnessMaxAgeMs = serviceEnvironmentNumber(
  "POW_INDEX_WORKER_PENDING_WITNESS_MAX_AGE_MS",
);
expect(
  "production worker canonical-summary timeout parses as the configured 600000ms",
  canonicalSummaryRefreshTimeoutMs === 600_000,
);
expect(
  "production worker child timeout leaves at least 300000ms beyond canonical-summary work",
  Number.isSafeInteger(workerBackfillTimeoutMs) &&
    workerBackfillTimeoutMs >= canonicalSummaryRefreshTimeoutMs + 300_000,
);
expect(
  "production pending work keeps hot scans bounded while Q16 witness publication has a supervised watchdog",
  workerPendingVerifierTimeoutMs === 30_000 &&
    workerPendingScanBudgetMs === 30_000 &&
    workerPendingBackfillTimeoutMs === 600_000 &&
    workerPendingBackfillTimeoutMs >= 9 * 60_000,
);
expect(
  "production API and worker share the bounded canonical-summary storage envelope",
  workerCanonicalSummarySnapshotMaxBytes === 16 * 1024 * 1024 &&
    apiCanonicalSummarySnapshotMaxBytes ===
      workerCanonicalSummarySnapshotMaxBytes &&
    workerCanonicalSummarySnapshotSqlTextMaxBytes ===
      18 * 1024 * 1024 &&
    apiCanonicalSummarySnapshotSqlTextMaxBytes ===
      workerCanonicalSummarySnapshotSqlTextMaxBytes,
);
expect(
  "production API worker-health freshness is pinned to the ten-minute ceiling",
  apiHealthMaxAgeMs === 600_000,
);
expect(
  "production API and worker share the ten-minute pending-witness ceiling",
  apiPendingWitnessMaxAgeMs === 600_000 &&
    workerPendingWitnessMaxAgeMs === apiPendingWitnessMaxAgeMs,
);
expectAll("API worker-health fallback uses the ten-minute ceiling", server, [
  /POW_INDEX_HEALTH_MAX_AGE_MS \?\? 10 \* 60_000/u,
]);
expectAll(
  "reader pending-witness fallback uses the ten-minute ceiling",
  proofIndexReader,
  [
    /POW_INDEX_WORKER_PENDING_WITNESS_MAX_AGE_MS \?\?[\s\S]*?10 \* 60_000[\s\S]*?\|\| 10 \* 60_000/u,
  ],
);
expectAll(
  "worker pending-witness fallback uses the ten-minute ceiling",
  proofIndexerWorker,
  [
    /POW_INDEX_WORKER_PENDING_WITNESS_MAX_AGE_MS \?\?[\s\S]*?10 \* 60_000[\s\S]*?\|\| 10 \* 60_000/u,
  ],
);
const [beforeSummaryLedger, summaryLedgerAndPublication = ""] = sourceSliceBetween(
  server,
  /async function internalCanonicalSummaryPayloadObserved\(/u,
  /async function buildCanonicalLedgerPayload\(/u,
).split("buildIndexedCanonicalLedgerPayload(");
expectAll("canonical summary samples its checkpoint before building the ledger", beforeSummaryLedger, [
  /const before = await measurePrivatePhase\("canonical-summary-checkpoint-before", \(\) => exactCanonicalSummaryCheckpoint\(network, checkpointOptions\)\)/u,
]);
expectAll("canonical summary binds the ledger and rejects a changed closing checkpoint before publication", summaryLedgerAndPublication, [
  /^\s*network,\s*"internal canonical summary",\s*\{\s*exactHash: before\.tipHash,\s*exactHeight: before\.indexedThroughBlock,/u,
  new RegExp(
    String.raw`const after = await measurePrivatePhase\("canonical-summary-checkpoint-after", \(\) => exactCanonicalSummaryCheckpoint\(network, checkpointOptions\)\);` +
    String.raw`\s*if \(\s*after\.indexedThroughBlock !== before\.indexedThroughBlock \|\|\s*after\.tipHash !== before\.tipHash\s*\) \{` +
    String.raw`\s*throw freshDataUnavailableError\([^;]*\);\s*\}\s*return \{\s*indexedThroughBlock: before\.indexedThroughBlock,` +
    String.raw`\s*indexedThroughBlockHash: before\.tipHash,`,
    "u",
  ),
]);
// These Boolean checks use lazy spans where repeated tokens in the concatenated
// source otherwise cause broad greedy backtracking; the accepted language is unchanged.
expectAll("hot worker summary publication is canonical, conservative, and health-gated", proofIndexerBackfill + proofIndexReader + server, [
  /STORE_CANONICAL_SUMMARY_SNAPSHOT/,
  /function canonicalSummaryRefreshCanDefer\([\s\S]*?statusCode === 503[\s\S]*?Bitcoin Core tip/,
  /async function storeCanonicalSummarySnapshot\(/,
  /canonicalSummaryRefreshCanDefer\(error\)[\s\S]*?reason: "canonical-summary-deferred"/,
  /unpagedEndpoint\(\s*"\/api\/v1\/internal\/canonical-summary",?\s*\)/,
  /async function internalCanonicalSummaryPayload\([\s\S]*?buildIndexedCanonicalLedgerPayload\(/,
  /exactCanonicalSummaryCheckpoint\([\s\S]*?indexedThroughBlock !== tipHeight[\s\S]*?storedHash !== tipHash/,
  /buildIndexedCanonicalLedgerPayload\([\s\S]*?indexedActivityStateForCanonicalLedger\(network, \{\s*exactHash,\s*exactHeight,\s*replayBridgeEra,?\s*\}\)[\s\S]*?exactTokenTablePayloadForCanonicalLedger\(/,
  /const PROTOCOL_PREFIXES = \["pwm1:", "pwa1:", "pwid1:", "pwdns1:", "pwb1:", "pwt1:", "pwc1:"\]/,
  /function tokenTablePayloadHasConservedBalances\([\s\S]*?!tokenIds\.has\(tokenId\)[\s\S]*?minted === held[\s\S]*?mintedSupply === heldSupply/,
  /async function tokenStatePayloadAtCanonicalCheckpoint\([\s\S]*?canonical_blocks AS[\s\S]*?checkpoint_block\.canonical = true[\s\S]*?GREATEST\(latest_scan\.height, canonical_blocks\.height\) AS scan_height[\s\S]*?token_event\.protocol = 'pwt1'[\s\S]*?token_event\.kind LIKE 'token-%'[\s\S]*?token_event\.status = 'confirmed'[\s\S]*?indexedThroughBlock: checkpointHeight[\s\S]*?indexedThroughBlockHash: normalizedCheckpointHash/,
  /proofIndexCanonicalSummaryTokenTablePayload\([\s\S]*?checkpointRelationalPayload[\s\S]*?tokenStatePayloadAtCanonicalCheckpoint\([\s\S]*?payloadWithCurrentWorkPrecisionReadPolicy\([\s\S]*?checkpointRelationalPayload/,
  /proofIndexCanonicalSummaryTokenTablePayload\([\s\S]*?payloadWithCurrentWorkMarketListingReadPolicy\([\s\S]*?activatedPayload[\s\S]*?applyWorkMarketV2CutoverToTokenState\([\s\S]*?heightScopedListingPayload/,
  /payloadWithCanonicalWorkLifecyclePositions\([\s\S]*?expectationKeys\.has\(key\)[\s\S]*?return true[\s\S]*?closedLifecycleListingKeys[\s\S]*?tokenListingsWithoutClosedEvents\([\s\S]*?payload\.listings[\s\S]*?closedListings[\s\S]*?closedLifecycleListingKeys\.has[\s\S]*?positionedListings/,
  /currentProofIndexTokenTablePayloadForLedger\([\s\S]*?options\.exactHeight[\s\S]*?proofIndexPayloadIndexedThroughBlock\(payload\) !== exactHeight/,
  /indexedActivityStateForCanonicalLedger\([\s\S]*?options\.exactHeight[\s\S]*?proofIndexPayloadIndexedThroughBlock\(payload\) !== exactHeight/,
  /indexedRegistryStateForCanonicalLedger\([\s\S]*?options\.exactHeight[\s\S]*?proofIndexPayloadIndexedThroughBlock\(payload\) !== exactHeight/,
  /const snapshotIdsAligned =[\s\S]*?summarySnapshotIds\.every\(\(value\) => value === snapshotId\)/,
  /const checkpointHashesAligned = summaryCheckpointHashes\.every\([\s\S]*?latestIndexedThroughBlockHash/,
  /phase: "canonical-summary-refresh-guard"/,
  /summaryRefresh: _canonicalSummaryRefresh[\s\S]*?legacyBasePayload/,
  /const workSufficientState = exactWorkState\.required[\s\S]*?canonicalSummarySnapshotPayload\(\{[\s\S]*?workSufficientState/,
  /mode: "canonical-summary-refresh"/,
  /payload->'summaryRefresh'->>'mode' = 'canonical-summary-refresh'/,
  /previousCoverage === latestIndexedHeight[\s\S]*?previousIndexedThroughBlockHash === latestIndexedThroughBlockHash/,
  /blockScan: latestIndexedThroughBlockHash[\s\S]*?indexedThroughBlockHash: latestIndexedThroughBlockHash/,
  /"inceptionSummary"/,
  /"infinitySummary"/,
  /function summaryPayloadConservativeCoverage\([\s\S]*?Math\.min\(parentCoverage, nestedCoverage\)/,
  /COALESCE\(consistency->>'ok', payload->>'ok', 'false'\) = 'true'/,
  /summary-snapshot-fallback/,
  /latest_summary AS \([\s\S]*?payload->'summaryPayloads'/,
  /summarySnapshot:[\s\S]*?coverageByKey/,
  /function summarySnapshotCoversCanonicalReadModels\([\s\S]*?summaryIndexedThroughBlock === indexedThroughBlock[\s\S]*?indexedThroughBlock === scanTipHeight[\s\S]*?summaryBlockHash === scanBlockHash/,
  /confirmed_events AS \([\s\S]*?confirmed_event_max_block/,
  /readModelsOk &&[\s\S]*?summarySnapshotOk/,
]);
expectAll("current unfiltered Log history uses the snapshot-bound relational page", sourceSliceBetween(
  proofIndexReader, /export async function proofIndexLogHistoryPayload\(/,
  /export async function proofIndexTokenMarketSummaryOverlayPayload\(/,
), [
  /if \(currentRelational\) \{[\s\S]*?snapshotHeightParam = addParam\(snapshotHeight\)[\s\S]*?snapshotTimeParam = addParam\(snapshotGeneratedAt\)/,
  /if \(!requestedKind && !pagination\.query && pagination\.snapshotId\) \{\s*return canonicalLogHistoryPageFromRelationalIds\(pool, network, pagination, snapshot, \{\s*conditions, params, includePending,/,
]);
expectAll("relational Log pages authenticate selected identities and return the exact snapshot count", sourceSliceBetween(
  proofIndexReader, /async function canonicalLogHistoryPageFromRelationalIds\(/,
  /export async function proofIndexLogHistoryPayload\(/,
), [
  /SELECT count\(\*\) AS total_count[\s\S]*?LIMIT \$\{limitParam\} OFFSET \$\{offsetParam\}/,
  /proofIndexCanonicalActivityPayload\(network, \{\s*eventIds, includePending, snapshotId,/,
  /page\?\.snapshotId !== snapshotId[\s\S]*?page\?\.indexedThroughBlock !== snapshotHeight[\s\S]*?membership\.some\(\(id, index\) => id !== eventIds\[index\]\)/,
  /snapshotTotalCount: totalCount, snapshotId, indexedThroughBlock: snapshotHeight/,
]);
expectAll("authoritative current active token listings evict stale closed projections", server, [
  /function tokenStateWithAuthoritativeCurrentListings\([\s\S]*?const authoritativeActiveListingKeys = new Set\([\s\S]*?const closedListings = mergeTokenStateItemsByKey\([\s\S]*?\.filter\([\s\S]*?!authoritativeActiveListingKeys\.has\(tokenListingItemKey\(listing\)\)/,
]);
expectAll("ordinary ledger snapshot retention is height-deduplicated and bounded by rows and logical bytes", ledgerSnapshotRetentionSource, [
  /canonicalSummaryLogicalByteBudget =/,
  /LEDGER_CANONICAL_SUMMARY_LOGICAL_BYTE_BUDGET/,
  /canonical_block_authority AS MATERIALIZED/,
  /proof_indexer\.blocks canonical_block/,
  /canonical_block\.canonical = true/,
  /canonical_height_safety AS MATERIALIZED/,
  /candidate\.payload->>'snapshotId' = candidate\.snapshot_id/,
  /candidate\.source_hashes->>'blockScan'/,
  /candidate\.payload->>'indexedThroughBlockHash'/,
  /candidate\.payload->'summaryRefresh'[\s\S]*?->>'indexedThroughBlockHash'/,
  /unsafe_canonical_heights AS MATERIALIZED/,
  /canonical_block_count <> 1/,
  /canonical_snapshot_matches < 1/,
  /retention_guard AS MATERIALIZED/,
  /retention_guard\.safe_to_prune/,
  /canonical_versions AS MATERIALIZED/,
  /PARTITION BY indexed_through_block/,
  /canonical_summary_shape/,
  /unprotected\.canonical_summary_shape/,
  /canonical_now DESC NULLS LAST/,
  /canonical_newest_by_height AS MATERIALIZED/,
  /height_version = 1/,
  /canonical_budgeted AS MATERIALIZED/,
  /indexed_through_block DESC NULLS LAST/,
  /sum\(logical_bytes\) OVER/,
  /ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW/,
  /canonical_versions\.height_version <> 1/,
  /NOT canonical_versions\.canonical_now/,
  /detached-block-version/,
  /canonical_budgeted\.retention_rank > \$2::integer/,
  /canonical_budgeted\.cumulative_logical_bytes > \$9::bigint/,
  /octet_length\([\s\S]*?COALESCE\(snapshot\.payload, 'null'::jsonb\)::text[\s\S]*?\)::bigint/,
  /canonical_summary_logical_byte_headroom/,
  /canonical_summary_max_versions_per_height/,
  /canonical_summary_protected_rows/,
  /beforeMaxVersionsPerHeight:/,
  /detachedVersionsRemoved:/,
  /duplicateVersionsRemoved:/,
  /logicalByteBudget:/,
  /logicalByteHeadroom:/,
  /maxVersionsPerHeight:/,
  /protectedRows:/,
  /unsafeHeights,/,
]);
expect(
  "both canonical and scan snapshot deletion lanes fail closed behind the exact-canonical retention guard",
  (ledgerSnapshotRetentionSource.match(/CROSS JOIN retention_guard/gu) ?? [])
    .length === 2 &&
    (ledgerSnapshotRetentionSource.match(/retention_guard\.safe_to_prune/gu) ?? [])
      .length === 2,
);
expect(
  "ordinary canonical snapshot retention never preserves all same-height versions through dense ranking",
  !/dense_rank\(\)/u.test(ledgerSnapshotRetentionSource),
);
expectAll("ledger snapshot retention excludes every declared oracle and replay reference before budgeting and rechecks protection at delete", ledgerSnapshotRetentionSource, [
  /referenced AS MATERIALIZED/,
  /payload->>'issuanceValueSnapshotId'/,
  /entry->'snapshot'->>'snapshotId'/,
  /entry->>'disposition' = 'preserve'/,
  /JOIN proof_indexer\.ledger_snapshots oracle_snapshot/,
  /oracle_snapshot\.indexed_through_block/,
  /source_hashes->>'blockScan'/,
  /payload->>'indexedThroughBlockHash'/,
  /payload->'summaryRefresh'->>'mode'/,
  /canonical-summary-refresh/,
  /work_amo_v5_protected AS MATERIALIZED/,
  /replayEvidence'->'seed'/,
  /replayEvidence'->'closing'/,
  /replayEvidence'->>'complete' = 'true'/,
  /canonical-work-amo-v5-h-minus-one-seed-evidence-v1/,
  /unprotected AS MATERIALIZED/,
  /DELETE FROM proof_indexer\.ledger_snapshots snapshot/,
  /USING deletion_candidates candidate/,
]);
expect(
  "oracle and replay protection is applied before canonical retention ranking",
  ledgerSnapshotRetentionSource.indexOf("referenced AS MATERIALIZED") <
    ledgerSnapshotRetentionSource.indexOf("unprotected AS MATERIALIZED") &&
    ledgerSnapshotRetentionSource.indexOf("work_amo_v5_protected AS MATERIALIZED") <
      ledgerSnapshotRetentionSource.indexOf("unprotected AS MATERIALIZED") &&
    ledgerSnapshotRetentionSource.indexOf("unprotected AS MATERIALIZED") <
      ledgerSnapshotRetentionSource.indexOf("canonical_versions AS MATERIALIZED") &&
    (ledgerSnapshotRetentionSource.match(/FROM referenced/gu) ?? []).length >= 2 &&
    (ledgerSnapshotRetentionSource.match(/FROM work_amo_v5_protected/gu) ?? [])
      .length >= 2,
);
expectAll("ledger snapshot retention has deterministic finite defaults and publishes capacity telemetry", proofIndexerBackfill, [
  /POW_INDEX_LEDGER_CANONICAL_SUMMARY_RETENTION[\s\S]*?4_096/,
  /POW_INDEX_LEDGER_CANONICAL_SUMMARY_LOGICAL_BYTE_BUDGET[\s\S]*?2 \* 1024 \* 1024 \* 1024/,
  /POW_INDEX_LEDGER_SCAN_SNAPSHOT_RETENTION[\s\S]*?20_000/,
  /POW_INDEX_PRUNE_LEDGER_SNAPSHOTS_AFTER_SUMMARY \?\? "1"/,
  /const snapshotRetention = PRUNE_LEDGER_SNAPSHOTS_AFTER_CANONICAL_SUMMARY[\s\S]*\? await pruneLedgerSnapshots\(client\)[\s\S]*skipped: true[\s\S]*reason: "disabled-by-env"/,
  /const CANONICAL_SUMMARY_ONLY_BACKFILL = Boolean\([\s\S]*SOURCE_FILTER\.has\("canonical-summary"\)[\s\S]*SOURCES\.length === 0/,
  /!CANONICAL_SUMMARY_ONLY_BACKFILL[\s\S]*repairConfirmedWorkTransferParticipants/,
  /!CANONICAL_SUMMARY_ONLY_BACKFILL[\s\S]*repairWorkMintMinterAttribution\(client\)[\s\S]*backfillScopedTokenHolders\(client\)/,
]);
expectAll("the production database role has finite temp-file safeguards", proofIndexDbRoleLimits, [
  /ALTER ROLE proof_indexer IN DATABASE proof_indexer[\s\S]*?SET temp_file_limit = '1GB'/,
  /ALTER ROLE proof_indexer IN DATABASE proof_indexer[\s\S]*?SET log_temp_files = '256MB'/,
]);
expectAll("canonical read gate timeouts recover without a pinned public outage", server, [
  /const CANONICAL_PUBLIC_READ_GATE_TIMEOUT_MS = Math\.min\([\s\S]*?15_000/,
  /const CANONICAL_PUBLIC_READ_GATE_TIMEOUT_TTL_MS = Math\.min\(/,
  /loadCanonicalPublicReadGate\(network\),[\s\S]*?CANONICAL_PUBLIC_READ_GATE_TIMEOUT_MS/,
  /outcome\.timedOut[\s\S]*?CANONICAL_PUBLIC_READ_GATE_TIMEOUT_TTL_MS[\s\S]*?CANONICAL_PUBLIC_READ_GATE_TTL_MS/,
]);
expectAll("canonical exact-tip reads are not blocked by worker heartbeat age", server, [
  /const atTip =[\s\S]*?available &&[\s\S]*?indexedThroughBlock === tipHeight/,
  /const broadcastReady =[\s\S]*?atTip/,
  /const ready =[\s\S]*?broadcastReady &&[\s\S]*?workerReadiness\.ready === true/,
  /const checkpointedRead = freshRead \|\| workFloorDisplayRead/,
  /let serveFreshLastGood = false[\s\S]*?serveFreshLastGood =[\s\S]*?canonicalFreshReadCanUseLastGood\(url, gate\)/,
  /checkpointedRead &&\s+gate\.atTip !== true &&\s+!serveFreshLastGood &&\s+!serveLastGoodFloorDisplay\s+\)/,
  /function canonicalGateCanUseBoundedLastGood\([\s\S]*?lagBlocks <= CANONICAL_FRESH_LAST_GOOD_MAX_LAG_BLOCKS/,
  /function walletTokenOverlayMatchesCanonicalGate\([\s\S]*?gate\?\.atTip !== true/,
  /checkpointedRead &&\s*canonicalSummarySnapshotReadGateApplies\(url\.pathname\) &&\s*!gate\.summarySnapshotOk/,
]);
expectAll("backfill source execution keeps confirmed blocks ahead of mempool work", proofIndexerBackfill, [
  /const ALL_SOURCES = \[[\s\S]*?\{ blockScan: true, label: "block-scan" \}[\s\S]*?\{ label: "mempool-scan", mempoolScan: true \}/,
]);
expectAll("stateful block discoveries require the first-party ordered verifier", canonicalRecoverySource, [
  /path: "\/api\/v1\/internal\/id-verifier"/,
  /path: "\/api\/v1\/internal\/token-verifier"/,
  /payload = await readJson\([\s\S]*?confirmed:[\s\S]*?fresh: "1"[\s\S]*?retries: 0/,
  /recovered\.length === 0[\s\S]*?throw new Error\(`Canonical verifier did not resolve protocol transaction/,
  /validationMode:[\s\S]*?canonical-first-party-state/,
]);
expectAll("ordered credit verifier distinguishes deterministic invalidity from unresolved state", tokenVerifierPayloadSource, [
  /tokenVerifierItemsFromState\(\s*state,\s*normalizedTxid,\s*\{\s*requireConfirmed,\s*requiredBlockHeight\s*\}/,
  /tokenVerifierDeterministicInvalidReason\(/,
  /if \(invalidReason\) \{[\s\S]*?valid: false/,
  /if \(items\.length === 0\) \{[\s\S]*?error\.statusCode = 503[\s\S]*?code: "TOKEN_VERIFIER_UNRESOLVED"/,
]);
expectAll("pending WORK marketplace verification replays only Core-current exact evidence", server, [
  /async function pendingCoreWorkMarketplaceVerifierContext\([\s\S]*?requireCanonicalPrevouts: true/,
  /bitcoinRpc\("getmempoolentry", \[normalizedTxid\]\)[\s\S]*?coreMempoolEntryPresent\(initialMempoolResponse\)/,
  /marketplaceKinds = new Set\(\["buy", "delist", "list", "seal"\]\)/,
  /tokenIds\.size !== 1 \|\| !tokenIds\.has\(WORK_TOKEN_ID\)/,
  /coreMempoolEntryPresent\(finalMempoolResponse\)[\s\S]*?cachePendingTokenTransaction\(/,
  /token-indexed-current:[\s\S]*?currentProofIndexTokenPayloadForRead\([\s\S]*?pending-core-work-marketplace-verifier[\s\S]*?10_000[\s\S]*?PENDING_WORK_MARKETPLACE_BASE_UNAVAILABLE/,
  /token-pending-core:[\s\S]*?workTokenStateWithDeltaTransactions\(/,
  /confirmedClosedListing[\s\S]*?Referenced ProofOfWork credit listing is already closed/,
]);
expectAll("pending WORK listing reads hydrate address misses from Core before rendering", server, [
  /const PENDING_ADDRESS_MEMPOOL_RECOVERY_MAX_TXS = Number/,
  /async function fetchAddressMempoolTxidsFromElectrum\([\s\S]*?blockchain\.scripthash\.get_history[\s\S]*?Number\(entry\?\.height\) <= 0/,
  /async function fetchPendingTransactionsFromCoreTxids\([\s\S]*?fetchTransactionFromBitcoinRpc\(txid, network, \{[\s\S]*?includeRawHex: true,[\s\S]*?requireCanonicalPrevouts: true/,
  /async function fetchAddressMempoolTransactions\(address, network, options = \{\}\)[\s\S]*?fetchAddressMempoolTransactionsFromCore\(\s*address,\s*network,\s*options\.signal \?\? null,\s*\)[\s\S]*?\.\.\.coreRecoveredTransactions/,
  /function pendingWorkMarketListingFromRecord\([\s\S]*?validateWorkAmoV8StaticAuthorization\(authorization\)[\s\S]*?tokenListingAnchorIsPresent\(vout, staticAuthorization\)/,
  /function pendingWorkMarketPayloadFromTransactions\([\s\S]*?tx\._powCanonicalRpcHydration === true[\s\S]*?pendingWorkVerifierStageRawTransaction\(tx, txid, network\)/,
  /async function tokenPayloadWithPendingAddressWorkMarketOverlay\([\s\S]*?pendingWorkMarketPayloadForAddresses\(\s*network,\s*recoveryAddresses,\s*cancelSignal,\s*\)/,
]);
expectAll("pending WORK listing visibility cannot be bypassed by indexed fast paths", server, [
  /async function walletScopedPayloadWithIndexedEnrichment\([\s\S]*?tokenPayloadWithPendingAddressWorkMarketOverlay\([\s\S]*?walletScopedPayloadUsesAuthoritativeOverlay/,
  /async function tokenHistoryPayload\([\s\S]*?pendingWorkMarketHistoryPage\([\s\S]*?if \(pendingMarketPage\) \{[\s\S]*?return tokenMarketActivityHistoryPageWithAuthority\([\s\S]*?pendingMarketPage/,
  /url\.pathname === "\/api\/v1\/token-history"[\s\S]*?const pendingWorkMarketFastPage =[\s\S]*?pendingWorkMarketHistoryPage\([\s\S]*?if \(pendingWorkMarketFastPage\)/,
  /async function recoveredWorkTokenActivityItemsForLogSearch\([\s\S]*?kind !== "token-listing"[\s\S]*?tokenHistoryPayload\([\s\S]*?"listings"/,
  /async function exactLogHistoryMissPayload\([\s\S]*?recoveredWorkTokenActivityItemsForLogSearch[\s\S]*?queryDisposition: "recovered-pending-proof-event"/,
  /async function eventHistoryRecoveryPayload\([\s\S]*?recoveredWorkTokenActivityItemsForLogSearch/,
]);
expectAll("additive AMO history authority requires an exact echoed kind", server, [
  /function tokenMarketActivityHistoryPageWithAuthority\([\s\S]*?const requestedKind = normalizedTokenHistoryKind\(kind\)[\s\S]*?const pageKind = String\(page\?\.kind \?\? ""\)[\s\S]*?const authoritative = complete === true && pageKind === requestedKind[\s\S]*?complete: authoritative[\s\S]*?preview: !authoritative/,
]);
expect(
  "credit verifier must not turn a current node tip into a negative state verdict",
  !/nodeTip|tipHeight|ledgerTipHeight/.test(tokenVerifierPayloadSource),
);
expectAll("ordered ID verifier fails closed when registry replay has no verdict", idVerifierPayloadSource, [
  /idVerifierItemsFromState\(\s*bundle\.state,\s*normalizedTxid,\s*\{\s*requireConfirmed,\s*requiredBlockHeight\s*\}/,
  /idVerifierDeterministicInvalidReason\(/,
  /if \(invalidReason\) \{[\s\S]*?valid: false/,
  /if \(items\.length === 0\) \{[\s\S]*?error\.statusCode = 503[\s\S]*?code: "ID_VERIFIER_UNRESOLVED"/,
]);
expectAll("internal ordered verifier routes are loopback-only and uncached", internalVerifierRoutesSource, [
  /internalVerifierRequestAllowed\(request\)[\s\S]*?errorResponse\(response, 404, "Not found\."\)/,
  /await tokenVerifierPayload\(/,
  /await idVerifierPayload\(/,
  /"no-store"/,
]);
expectAll("authenticated loopback snapshot bootstrap bypasses only the rebuilding public gate", server + proofIndexerBackfill, [
  /const loopbackApi = \["127\.0\.0\.1", "::1", "\[::1\]", "localhost"\]/,
  /const headers = \{[\s\S]*?internalVerifier &&[\s\S]*?loopbackApi &&[\s\S]*?INTERNAL_VERIFIER_TOKEN\.length >= 32[\s\S]*?"X-PoW-Internal-Verifier"/,
  /const authenticatedLoopbackRead = internalVerifierRequestAllowed\(request\)/,
  /canonicalPublicReadGateApplies\(url\.pathname\) &&[\s\S]*?!authenticatedLoopbackRead/,
]);
expectAll("confirmed verifier context is shared per block without eviction by token scopes", server, [
  /key\.startsWith\("canonical-context:"\)/,
  /entry\?\.settled && !key\.startsWith\("canonical-context:"\)/,
  /async function loadCanonicalVerifierContextFromCheckpoint\(/,
  /canonicalPwtReplayVerifierBindingCacheKey\(replayBinding, network\)/,
  /`canonical-context:\$\{network\}:h\$\{height\}:\$\{previousBlockHash\}:\$\{blockHash\}\$\{replayBindingCacheKey\}`/,
  /cachedInternalVerifierState\([\s\S]*?loadCanonicalVerifierContextFromCheckpoint\([\s\S]*?network,[\s\S]*?height,[\s\S]*?blockHash,[\s\S]*?previousBlockHash/,
]);
expectAll("missing exact Inception H-1 snapshots are not cached during recovery", server, [
  /key\.startsWith\("incb-value-snapshot-source:"\)/,
  /!value\.snapshot/,
  /entry\.expiresAt = exactInceptionSnapshotUnavailable[\s\S]*?\? 0[\s\S]*?: Date\.now\(\) \+ INTERNAL_VERIFIER_STATE_TTL_MS/,
]);
expectAll("confirmed block scan bootstraps explicitly and checkpoints canonical hashes", blockScanCheckpointSource + blockScanSource, [
  /POW_INDEX_BACKFILL_BLOCK_SCAN_FROM_HEIGHT/,
  /source_hashes \? 'blockScan'[\s\S]*?payload->>'source' = 'proof-indexer-block-scan'/,
  /NULLIF\([\s\S]*?payload->>'indexedThroughBlockHash'[\s\S]*?payload->>'blockHash'[\s\S]*?IS NOT NULL/,
  /No hashed authoritative block-scan checkpoint exists/,
  /!\/\^\[0-9a-f\]\{64\}\$\/u\.test\(blockHash\)[\s\S]*?explicit supervised replay is required/,
  /indexedThroughBlockHash/,
  /status: payload\.complete === true[\s\S]*?"block-scan-current"[\s\S]*?"block-scan-partial"/,
  /BITCOIN_RPC_URL is required for \$\{source\.label\}; no block scan was performed/,
  /Bitcoin reorg detected at indexed checkpoint[\s\S]*?operator replay is required/,
  /const firstHeight = latestIndexedHeight \+ 1/,
]);
expectAll("operational health prefers hashed replay checkpoints over newer legacy rows", operationalScanMetadataSource, [
  /ORDER BY[\s\S]*?CASE[\s\S]*?payload->>'indexedThroughBlockHash'[\s\S]*?payload->>'blockHash'[\s\S]*?source_hashes->>'blockScan'[\s\S]*?IS NOT NULL THEN 0[\s\S]*?ELSE 1[\s\S]*?indexed_through_block DESC NULLS LAST/,
]);
expectAll("operational health uses compact indexed snapshot projections", operationalHealthMetadataSource, [
  /source_hashes \? 'blockScan'[\s\S]*?ORDER BY[\s\S]*?CASE[\s\S]*?payload->>'indexedThroughBlockHash'[\s\S]*?payload->>'blockHash'[\s\S]*?source_hashes->>'blockScan'[\s\S]*?IS NOT NULL THEN 0[\s\S]*?ELSE 1[\s\S]*?indexed_through_block DESC NULLS LAST[\s\S]*?generated_at DESC/,
  /COALESCE\([\s\S]*?payload->>'indexedThroughBlockHash'[\s\S]*?payload->>'blockHash'[\s\S]*?source_hashes->>'blockScan'[\s\S]*?AS scan_block_hash/,
  /payload \? 'summaryPayloads'/,
  /ORDER BY[\s\S]*?indexed_through_block DESC NULLS LAST[\s\S]*?generated_at DESC[\s\S]*?LIMIT 1/,
  /jsonb_build_object\([\s\S]*?AS summary_coverage/,
  /readiness_parts\."summaryPayloads" #> '\{growthSummary,indexedThroughBlock\}/,
  /readiness_parts\."summaryPayloads" #> '\{growthSummary,workFloor,indexedThroughBlock\}/,
  /readiness_parts\."summaryPayloads" #> '\{inceptionSummary,indexedThroughBlock\}/,
  /readiness_parts\."summaryPayloads" #> '\{infinitySummary,indexedThroughBlock\}/,
  /readiness_parts\."summaryPayloads" #> '\{marketplaceSummary,indexedThroughBlock\}/,
  /readiness_parts\."summaryPayloads" #> '\{marketplaceSummary,workFloor,indexedThroughBlock\}/,
  /readiness_parts\."summaryPayloads" #> '\{workFloor,indexedThroughBlock\}/,
  /readiness_parts\."summaryPayloads" #> '\{workSummary,indexedThroughBlock\}/,
  /readiness_parts\."summaryPayloads" #> '\{workSummary,floor,indexedThroughBlock\}/,
  /confirmed_id_count[\s\S]*?confirmed_id_max_block/,
  /confirmed_transfer_count[\s\S]*?confirmed_transfer_max_block/,
  /confirmed_event_count[\s\S]*?confirmed_event_max_block/,
  /worker_meta\.value AS worker[\s\S]*?worker_meta\.updated_at AS worker_updated_at/,
]);
expect(
  "operational health must not hydrate full ledger or summary snapshot JSON",
  !/latest_scan\.(?:payload|metrics|consistency|source_hashes)|latest_summary\.summary_payloads|payload->'summaryPayloads'\s+AS\s+summary_payloads/u.test(
    operationalHealthMetadataSource,
  ),
);
expectAll("snapshot health reads have order-matching spill guards", proofIndexerSchema, [
  /CREATE INDEX IF NOT EXISTS ledger_snapshots_scan_health_idx[\s\S]*?payload->>'indexedThroughBlockHash'[\s\S]*?payload->>'blockHash'[\s\S]*?source_hashes->>'blockScan'[\s\S]*?indexed_through_block DESC NULLS LAST,[\s\S]*?generated_at DESC/,
  /CREATE INDEX IF NOT EXISTS ledger_snapshots_canonical_payload_latest_idx[\s\S]*?payload->>'snapshotId' = snapshot_id[\s\S]*?payload \? 'activityPayload'[\s\S]*?payload \? 'registryHistoryPayloads'[\s\S]*?payload \? 'summaryPayloads'[\s\S]*?payload \? 'tokenHistoryPayloads'[\s\S]*?payload \? 'tokenStatePayloads'[\s\S]*?generated_at DESC[\s\S]*?WHERE payload \? 'snapshotId'/,
]);
expect(
  "canonical scan metadata does not hydrate an unused summary snapshot",
  !/latest_summary|summary_payloads|summary_snapshot_id/u.test(
    operationalScanMetadataSource,
  ),
);
expectAll("canonical summary ledger reads imply their indexed payload class", canonicalSummaryLedgerPayloadSource, [
  /source_hashes \? 'canonicalSummary'[\s\S]*?payload \? 'summaryPayloads'/,
  /ORDER BY[\s\S]*?indexed_through_block DESC NULLS LAST,[\s\S]*?generated_at DESC/,
]);
expectAll("health probes use bounded Electrum balance checks", addressIndexHealthSource, [
  /blockchain\.scripthash\.get_balance/,
  /ELECTRUM_HEALTH_SCRIPTHASH/,
  /Number\.isSafeInteger\(confirmedSats\)[\s\S]*?confirmedSats === 0/,
  /Number\.isSafeInteger\(unconfirmedSats\)[\s\S]*?unconfirmedSats === 0/,
  /canary:/,
  /confirmedSats:/,
  /unconfirmedSats:/,
  /timedOut: balanceOutcome\.timedOut === true/,
]);
expect(
  "health probes must not hydrate full Electrum address histories",
  !/blockchain\.scripthash\.(?:get_history|listunspent)/u.test(
    addressIndexHealthSource,
  ),
);
expectAll("health probes keep a bounded production sweep budget", server, [
  /POW_API_HEALTH_CHECK_TIMEOUT_MS\s*\?\?\s*10_000/,
]);
expectAll("Electrum health proves the exact Core tip with one bounded header", electrumHealthSource, [
  /async function electrumHealthPayload\(\s*expectedHeight,\s*expectedHash,\s*timeoutMs = HEALTH_CHECK_TIMEOUT_MS,\s*\)/,
  /blockchain\.block\.header/,
  /\[height\]/,
  /\^\[0-9a-f\]\{160\}\$/,
  /bitcoin\.crypto\.hash256/,
  /headerHash === coreHash/,
]);
expect(
  "Electrum health must not create one-shot subscriptions or version sessions",
  !/server\.version|blockchain\.headers\.subscribe/u.test(electrumHealthSource),
);
expectAll("health Electrum probes keep a bounded tip proof after the canary", boundedHealthElectrumSource, [
  /addressIndex\?\.ok !== true/,
  /tip proof was skipped/,
  /Number\(deadlineMs\) - Date\.now\(\)/,
  /HEALTH_ELECTRUM_TIP_PROOF_TIMEOUT_MS/,
  /const headerTimeoutMs = Math\.max\(/,
  /electrumHealthPayload\([\s\S]*?headerTimeoutMs/,
]);
expectAll("health calls bind Electrum to the sampled Core checkpoint", server, [
  /loadHealthPayload\(\)[\s\S]*?boundedHealthElectrumPayload\([\s\S]*?addressIndex,[\s\S]*?tipHeight,[\s\S]*?sampledBestBlockHash/,
]);
expectAll("health exposes canonical worker containment diagnostics", healthPayloadSource, [
  /const workerNoProgress =[\s\S]*?database\.worker\.network === "livenet"[\s\S]*?database\.worker\.noProgress\.network === "livenet"/,
  /containment: \{[\s\S]*?active: workerContainmentActive[\s\S]*?failingBlockHeight:[\s\S]*?nextRetryAt:[\s\S]*?txid:/,
]);
expectAll("concurrent and adjacent health requests share one dependency sweep", healthPayloadSource, [
  /let healthPayloadCache = null/,
  /!healthPayloadCache\.settled \|\| healthPayloadCache\.expiresAt > now/,
  /return healthPayloadCache\.promise/,
  /entry\.promise = loadHealthPayload\(\)[\s\S]*?healthPayloadCache = entry/,
  /entry\.expiresAt = Date\.now\(\) \+ HEALTH_PAYLOAD_CACHE_TTL_MS/,
  /entry\.settled = true/,
]);
expectAll("each confirmed block persists events and its checkpoint atomically", blockScanSource, [
  /bitcoinRpc\("getblock", \[blockHash, 2\]\)/,
  /transactionWithInputPrevouts\([\s\S]*?assertHydratedProtocolTransaction/,
  /preparedTransactions\.push\([\s\S]*?preparedProtocolItemsForTx\(hydratedTx, messages\)[\s\S]*?rawTx: hydratedTx/,
  /await client\.query\("BEGIN"\)[\s\S]*?persistCanonicalBlock\(client,[\s\S]*?persistCanonicalRawTransaction\(client,[\s\S]*?persistPreparedProtocolItems\(client, prepared\.items\)[\s\S]*?storeBlockScanSnapshot\(client,[\s\S]*?await client\.query\("COMMIT"\)/,
  /await client\.query\("ROLLBACK"\)[\s\S]*?stopReason = "block-transaction-failed"/,
]);
expectAll("supervised canonical rebuild resets mixed-era state behind a hashed bootstrap", canonicalRebuildSource + proofIndexerBackfill, [
  /POW_INDEX_BACKFILL_CANONICAL_REBUILD/,
  /--prepare-canonical-rebuild/,
  /requires NETWORK=livenet and an explicit positive POW_INDEX_BACKFILL_BLOCK_SCAN_FROM_HEIGHT/,
  /DELETE FROM proof_indexer\.events[\s\S]*?\["pwid1", "pwdns1", "pwt1", "pwm1", "pwa1", "pwb1", "pwc1"\]/,
  /DELETE FROM proof_indexer\.id_records/,
  /DELETE FROM proof_indexer\.credit_balances/,
  /DELETE FROM proof_indexer\.credit_listings/,
  /DELETE FROM proof_indexer\.credit_definitions/,
  /DELETE FROM proof_indexer\.mail_items/,
  /DELETE FROM proof_indexer\.file_attachments/,
  /UPDATE proof_indexer\.blocks[\s\S]*?canonical = false/,
  /DELETE FROM proof_indexer\.ledger_snapshots[\s\S]*?WHERE network = \$1/,
  /`mempoolScan:\$\{NETWORK\}`/,
  /seedCanonicalWorkDefinition\(client\)/,
  /stopReason: "canonical-rebuild-bootstrap"/,
  /await client\.query\("BEGIN"\)[\s\S]*?storeBlockScanSnapshot\(client,[\s\S]*?await client\.query\("COMMIT"\)/,
]);
expect(
  "canonical rebuild preserves relational tx details for idempotent raw replay",
  !/DELETE FROM proof_indexer\.(?:tx_inputs|tx_outputs|op_returns)/.test(
    canonicalRebuildSource,
  ),
);
expectAll("canonical block raw transactions replace legacy wrappers", canonicalRawPersistenceSource + blockScanSource, [
  /canonicalBlockScan:[\s\S]*?blockHash[\s\S]*?height[\s\S]*?network: NETWORK/,
  /raw_tx = EXCLUDED\.raw_tx/,
  /_powBlockIndex: blockIndex/,
  /assertHydratedProtocolTransaction\(hydratedTx\)/,
  /assertCanonicalBlockEnvelope\(block, height, blockHash\)/,
]);
expectAll(
  "canonical raw transactions materialize full-node relational details idempotently",
  canonicalTransactionDetailsSource + canonicalRawPersistenceSource,
  [
    /function canonicalTransactionDetailRows\(tx\)/,
    /input\?\.txinwitness \?\? input\?\.witness/,
    /address: address \|\| null,[\s\S]*?prev_txid:[\s\S]*?prev_vout:[\s\S]*?sequence:[\s\S]*?value_sats:[\s\S]*?witness/,
    /scriptpubkey:[\s\S]*?scriptpubkey_asm:[\s\S]*?scriptpubkey_type:[\s\S]*?value_sats:[\s\S]*?vout/,
    /INSERT INTO proof_indexer\.tx_inputs[\s\S]*?ON CONFLICT \(network, txid, vin\)[\s\S]*?witness = EXCLUDED\.witness/,
    /INSERT INTO proof_indexer\.tx_outputs[\s\S]*?ON CONFLICT \(network, txid, vout\)[\s\S]*?scriptpubkey_type = EXCLUDED\.scriptpubkey_type/,
    /function canonicalOpReturnPayloadFromVout\(vout\)[\s\S]*?script\[0\] !== 0x6a[\s\S]*?payloadHex: payload\.toString\("hex"\)/,
    /INSERT INTO proof_indexer\.op_returns[\s\S]*?ON CONFLICT \(network, txid, vout, output_index\)[\s\S]*?data_bytes = EXCLUDED\.data_bytes/,
    /SELECT[\s\S]*?spent_output\.spent_by_txid[\s\S]*?FOR UPDATE OF spent_output/,
    /Canonical spend-link conflict/,
    /UPDATE proof_indexer\.tx_outputs AS spent_output[\s\S]*?spent_by_txid = \$2[\s\S]*?spent_by_vin = incoming\.vin[\s\S]*?spent_by_txid IS NULL[\s\S]*?spent_by_vin IS NOT DISTINCT FROM incoming\.vin/,
  ],
);
expectAll(
  "historical canonical transaction details hydrate explicitly in bounded batches",
  proofIndexerBackfill + historicalTransactionDetailHydrationSource,
  [
    /--hydrate-transaction-details/,
    /POW_INDEX_TX_DETAIL_HYDRATION_BATCH_SIZE/,
    /POW_INDEX_TX_DETAIL_HYDRATION_MAX_ROWS/,
    /Historical transaction-detail hydration is exclusive with rebuild and repair modes/,
    /JOIN proof_indexer\.blocks AS canonical_block[\s\S]*?canonical_block\.network = transaction_row\.network[\s\S]*?canonical_block\.block_hash = transaction_row\.block_hash[\s\S]*?canonical_block\.height = transaction_row\.block_height[\s\S]*?canonical_block\.canonical = true/,
    /jsonb_typeof\(transaction_row\.raw_tx->'canonicalBlockScan'\) = 'object'/,
    /canonicalBlockScan'->>'network' = \$1[\s\S]*?canonicalBlockScan'->>'height'[\s\S]*?transaction_row\.block_height[\s\S]*?canonicalBlockScan'->>'blockHash'[\s\S]*?transaction_row\.block_hash/,
    /AND \(block_height, block_index, txid\) >[\s\S]*?ORDER BY block_height, block_index, txid[\s\S]*?LIMIT \$5/,
    /await client\.query\("BEGIN"\)[\s\S]*?persistCanonicalTransactionDetails\([\s\S]*?await client\.query\("COMMIT"\)/,
    /await client\.query\("ROLLBACK"\)/,
    /historicalTransactionDetailHydration: true/,
  ],
);
expect(
  "historical transaction hydration cannot mutate checkpoints or event projections",
  !/\b(?:INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+proof_indexer\.(?:meta|events|credit_|id_records|ledger_snapshots|blocks)\b/iu.test(
    historicalTransactionDetailHydrationSource,
  ),
);
expectAll("canonical replay faults before crossing a reorg", blockScanSource, [
  /await storeCanonicalReorgFault\(client,[\s\S]*?phase: "checkpoint"[\s\S]*?throw new Error\([\s\S]*?Bitcoin reorg detected at indexed checkpoint/,
  /await storeCanonicalReorgFault\(client,[\s\S]*?phase: "before-block"[\s\S]*?throw new Error\([\s\S]*?Bitcoin reorg detected before block/,
]);
expectAll("canonical balances replay by chain order and fail before publication", canonicalBalanceReplaySource, [
  /e\.valid = true/,
  /COALESCE\(t\.status, e\.status\) = 'confirmed'/,
  /e\.block_index AS canonical_block_index/,
  /e\.op_return_vout AS canonical_protocol_vout/,
  /e\.record_ordinal AS canonical_record_ordinal/,
  /payload\.blockIndex/,
  /payload\._powEventIndex/,
  /Canonical credit replay would make[\s\S]*?negative/,
  /replayedSupply !== minted/,
  /storedSupply > minted/,
  /DELETE FROM proof_indexer\.credit_balances/,
]);
expectAll("PWM block parsing aggregates value once and projects bond credits without value duplication", pwmAggregationSource + proofIndexerBackfill, [
  /const pwmMessages = messages\.filter/,
  /const memo = memoChunks\.join\(""\)/,
  /dataBytes: pwmMessages\.reduce/,
  /validationMode: `canonical-\$\{bondTag\.ticker\.toLowerCase\(\)\}-bond-projection`/,
  /amountSats: 0/,
  /eventKeyVout: ordinal/,
  /Malformed or unknown aggregated PWM protocol payload/,
]);
expectAll("reader exposes exact canonical raw chain state", canonicalTransactionsReaderSource, [
  /export async function proofIndexCanonicalStateMetaPayload\(/,
  /export async function proofIndexCanonicalTransactionsPayload\(/,
  /indexed_through_block = \$2/,
  /!checkpoint[\s\S]*?boundedHeight > Number\(rebuild\?\.bootstrapHeight\)[\s\S]*?boundedHeight <= Number\(rebuild\?\.indexedThroughBlock\)/,
  /FROM proof_indexer\.blocks[\s\S]*?height = \$2[\s\S]*?canonical = true/,
  /WITH RECURSIVE canonical_chain/,
  /raw_tx->'canonicalBlockScan'/,
  /canonicalVerifierIncbInvalidEventQueryParts\(/,
  /t\.block_height BETWEEN \$4 AND \$5/,
  /Invalid-event disposition[\s\S]*?is not canonically bound to a rejected INCB bond mint/,
  /invalidEvents: fault\?\.active \? \[\] : invalidEvents/,
  /canonicalCoreValueSats/,
  /scriptpubkey_type: canonicalCoreScriptType/,
  /Duplicate canonical transaction position/,
  /CANONICAL_BLOCK_CHAIN_INCOMPLETE/,
]);
expectAll("mempool discovery is bounded and unresolved pending state is retried", mempoolScanSource, [
  /bitcoinRpc\("getrawmempool", \[true\]\)/,
  /MEMPOOL_SCAN_MAX_TXIDS/,
  /MEMPOOL_SCAN_MAX_PROTOCOL_TXIDS/,
  /preparedProtocolItemsForTx\([\s\S]*?hydrated,[\s\S]*?messages/,
  /unresolved \+= 1/,
]);
expectAll("mempool priority recovery rotates independently and preserves invalid pending observations", proofIndexerBackfill, [
  /priorityCursor: normalizedMempoolScanCursor\(value\?\.priorityCursor\)/,
  /mempoolEntriesAfterCursor\([\s\S]*?state\?\.priorityCursor/,
  /candidate\.lane === "priority"[\s\S]*?priorityCursor =[\s\S]*?mempoolScanCursorForEntry/,
  /function pendingTransactionObservationItem\([\s\S]*?items\.some\(\(item\) => item\?\.valid !== false\)[\s\S]*?status: "pending"/,
  /const transactionObservation = pendingTransactionWriteItem\([\s\S]*?\?\? pendingProtocolTransactionObservation\([\s\S]*?upsertTransaction\([\s\S]*?transactionObservation[\s\S]*?"pending"/,
  /function mempoolRecoveryTxidsFromRows\([\s\S]*?Boolean\(mempool\?\.\[row\.txid\]\)[\s\S]*?remainingSlots/,
  /const attemptedMints = Math\.max\([\s\S]*?row\.attemptedMints[\s\S]*?row\.validDecisions[\s\S]*?row\.invalidDecisions/,
  /let orderingUncertain = false[\s\S]*?if \(row\.recoveryNeeded\) \{[\s\S]*?orderingUncertain = true[\s\S]*?if \(attemptedMints > 1\) \{[\s\S]*?orderingUncertain = true/,
  /pendingWorkMintInspectionVersion[\s\S]*?AS inspection_version[\s\S]*?pendingWorkMintAttemptCount[\s\S]*?AS attempted_mints[\s\S]*?pendingWorkMintRecoveryNeeded[\s\S]*?AS recovery_needed[\s\S]*?pendingWorkMintResolvedInvalid[\s\S]*?AS resolved_invalid[\s\S]*?pendingProtocolResolvedInvalid[\s\S]*?AS protocol_resolved_invalid/,
  /function storePendingWorkMintInspection\([\s\S]*?jsonb_build_object\([\s\S]*?pendingWorkMintInspectionVersion[\s\S]*?pendingWorkMintRecoveryNeeded[\s\S]*?pendingWorkMintResolvedInvalid[\s\S]*?pendingProtocolResolvedInvalid[\s\S]*?canonicalBlockScan/,
  /function storePendingWorkMintAttemptPreinspection\([\s\S]*?pendingWorkMintAttemptCount[\s\S]*?pendingWorkMintInspectionVersion[\s\S]*?pendingWorkMintRecoveryNeeded', true[\s\S]*?pendingWorkMintResolvedInvalid', false[\s\S]*?canonicalBlockScan[\s\S]*?!~ '\^\[1-9\]\[0-9\]\*\$'/,
  /const PENDING_LEGACY_VERIFIER_TIMEOUT_MS = 30_000[\s\S]*?function pendingVerifierRequestTimeoutMs\([\s\S]*?options\?\.pendingVerifierTimeoutMs[\s\S]*?async function canonicalRecoveryItemsForTx\(tx, messages, options = \{\}\)[\s\S]*?pendingVerifierRequestTimeoutMs\(options\)/,
  /const workMintAttemptCount = pendingWorkMintAttemptCount\(messages\)[\s\S]*?storePendingWorkMintAttemptPreinspection\([\s\S]*?pendingExtendedVerifierTimeoutMs\(\)[\s\S]*?preparedProtocolItemsForTx/,
  /function pendingCoreMarketplaceVerifierNeeded\([\s\S]*?buy5[\s\S]*?delist5[\s\S]*?list5[\s\S]*?seal5[\s\S]*?const extendedPendingVerifier =[\s\S]*?pendingCoreMarketplaceVerifierNeeded\(messages\)[\s\S]*?pendingExtendedVerifierTimeoutMs\(\)/,
  /const protocolResolvedInvalid =[\s\S]*?rawVerifiedPrepared\.length > 0[\s\S]*?rawVerifiedPrepared\.every\([\s\S]*?valid === false[\s\S]*?storePendingWorkMintInspection\([\s\S]*?protocolResolvedInvalid/,
  /row\.status === "pending"[\s\S]*?row\.eventCount === 0[\s\S]*?!row\.protocolResolvedInvalid[\s\S]*?!row\.resolvedInvalid/,
  /const resolvedInvalids = items\.filter\([\s\S]*?token-event-invalid[\s\S]*?!Number\.isSafeInteger\(workMintAttemptCount\)[\s\S]*?workMintAttemptCount < 1[\s\S]*?items\.length !== workMintAttemptCount[\s\S]*?resolvedInvalids\.length === workMintAttemptCount[\s\S]*?return \{ kind: "resolved-invalid", persistInvalid: false \}/,
  /function reconcilePendingWorkMintDecision\([\s\S]*?WITH canonical_guard AS[\s\S]*?e\.status IN \('pending', 'dropped', 'orphaned'\)[\s\S]*?e\.kind = 'token-mint'[\s\S]*?provisionalReason'[\s\S]*?supply-cap/,
  /function lockedCanonicalTransactionForMempool\([\s\S]*?FOR UPDATE/,
  /upsertTransaction\([\s\S]*?transactionObservation[\s\S]*?lockedCanonicalTransactionForMempool[\s\S]*?storePendingWorkMintInspection/,
  /pendingWorkReconciliation\.persistInvalid/,
  /function removeVolatileWorkMintDecisionEvents\([\s\S]*?e\.status IN \('pending', 'dropped', 'orphaned'\)[\s\S]*?e\.kind = 'token-mint'[\s\S]*?provisionalReason'[\s\S]*?supply-cap/,
  /persistCanonicalRawTransaction\([\s\S]*?removeVolatileWorkMintDecisionEvents\([\s\S]*?persistPreparedProtocolItems/,
]);
expectAll("ordered credit verifier classifies supply-saturated pending mints", server, [
  /acceptedMints[\s\S]*?confirmedSupply[\s\S]*?pendingSupply/,
  /confirmedSupply \+ pendingSupply \+ parsed\.amount > maxSupply/,
  /mint exceeds max supply:[\s\S]*?confirmed[\s\S]*?pending[\s\S]*?requested/,
]);
expectAll("credit balance recovery can be scoped without dropping pending deltas", proofIndexerBackfill, [
  /POW_INDEX_REBUILD_CREDIT_BALANCE_TOKEN_IDS/,
  /parseCreditBalanceReplayTokenIds/,
  /preservePendingDeltas:\s*REBUILD_CREDIT_BALANCE_PRESERVE_PENDING_DELTAS/,
  /tokenIds:\s*REBUILD_CREDIT_BALANCE_TOKEN_IDS/,
  /scopeTokenIds:\s*REBUILD_CREDIT_BALANCE_TOKEN_IDS/,
]);
const pendingWorkSupplyCapVerifierSource = sourceSliceBetween(
  server,
  /function pendingWorkMintFromHydratedTransaction/,
  /async function tokenVerifierDeterministicInvalidReason/,
);
expectAll("proof-index mint stats expose a complete bounded pending witness set", proofIndexReader, [
  /const TOKEN_PENDING_MINT_WITNESS_LIMIT = 32/,
  /const pendingCandidatesByTxid = new Map\(\)/,
  /pendingCandidateCount: pendingCandidateRows\.length/,
  /pendingCandidates:\s*pendingCandidateRows[\s\S]*?\.slice\(0, TOKEN_PENDING_MINT_WITNESS_LIMIT\)[\s\S]*?amount: workScoped[\s\S]*?formatWorkAmountByProjectionMeta[\s\S]*?exactWholeUnits/,
  /amountStorageModel: workStorageModel[\s\S]*?amountSubatoms:[\s\S]*?amountAtoms:/,
  /pendingCandidateSupplySubatoms:[\s\S]*?pendingCandidateSupplyAtoms:/,
  /pendingCandidatesComplete:[\s\S]*?TOKEN_PENDING_MINT_WITNESS_LIMIT/,
  /pendingCandidateSupply/,
  /targetMintStats/,
]);
expectAll("pending WORK supply-cap fast path fails closed on exact live truth", pendingWorkSupplyCapVerifierSource, [
  /network !== "livenet"[\s\S]*?options\.requireConfirmed === true[\s\S]*?tokenScope !== WORK_TOKEN_ID/,
  /messages\.length !== 1/,
  /parsed\.amount !== WORK_TOKEN_MINT_AMOUNT/,
  /WORK_TOKEN_DEFAULT_REGISTRY_ADDRESS[\s\S]*?!== WORK_TOKEN_MINT_PRICE_SATS/,
  /fetchTransactionFromBitcoinRpc[\s\S]*?requireCanonicalPrevouts: true[\s\S]*?getmempoolentry/,
  /inputAddresses\(vin\)\[0\]/,
  /transactionHasCompleteCanonicalPrevouts\(tx\)/,
  /isValidBitcoinAddress\(actorAddress, network\)/,
  /proofIndexExactlyCoversCoreTip/,
  /targetConfirmedMints !== 0[\s\S]*?!\[0, 1\]\.includes\(targetPendingMints\)/,
  /candidate\.txid !== normalizedTxid/,
  /pendingCandidatesComplete !== true/,
  /pendingCandidateCount !== pendingMints/,
  /pendingCandidateSupply !== pendingSupply/,
  /compareCanonicalUtf8\([\s\S]*?candidate\.txid,[\s\S]*?normalizedTargetTxid,[\s\S]*?\) >= 0/,
  /witnessMint\?\.amount === candidate\.amount/,
  /validatedWitnessSupply !== witnessProof\.witnessSupply/,
  /finalSupply\.confirmedSupply !== supply\.confirmedSupply/,
  /finalSupply\.targetPendingMints !== supply\.targetPendingMints/,
  /finalWitnessProof\.witnesses\.some/,
  /finalMempoolMembership\.some\(\(present\) => present !== true\)/,
  /proof-indexer-pending-work-supply-cap-verifier/,
]);
expect(
  "pending WORK supply-cap fast path never trusts aggregate pending supply",
  !/supply\.acceptedSupply/u.test(pendingWorkSupplyCapVerifierSource) &&
    !/supply\.confirmedSupply \+ supply\.pendingSupply/u.test(
      pendingWorkSupplyCapVerifierSource,
    ),
);
expect(
  "WORK pending cap ordering matches canonical txid replay before display time",
  /function sortWorkMintsForPendingCap[\s\S]*?compareCanonicalUtf8\(left\.txid, right\.txid\)[\s\S]*?Date\.parse\(left\.createdAt\)/u.test(
    server,
  ),
);
expect(
  "pending WORK supply-cap fast path verifies mint membership twice",
  (pendingWorkSupplyCapVerifierSource.match(
    /proofIndexTokenMintStatsPayload\(/gu,
  ) ?? []).length === 2,
);
expectAll("pending ordered-verifier work has bounded normal and one-time legacy delay budgets", proofIndexerBackfill + canonicalRecoverySource, [
  /const MEMPOOL_SCAN_MAX_PROTOCOL_TXIDS = Math\.min\([\s\S]*?250[\s\S]*?POW_INDEX_MEMPOOL_SCAN_MAX_PROTOCOL_TXIDS \?\? 5/,
  /const MEMPOOL_SCAN_BUDGET_MS = Math\.min\([\s\S]*?9 \* 60_000[\s\S]*?POW_INDEX_MEMPOOL_SCAN_BUDGET_MS \?\? 15_000/,
  /const PENDING_VERIFIER_TIMEOUT_MS = Math\.min\([\s\S]*?30_000[\s\S]*?Math\.max\([\s\S]*?1_000/,
  /function pendingVerifierRequestTimeoutMs\([\s\S]*?pendingVerifierDeadlineMs[\s\S]*?remainingMs < 1_000[\s\S]*?Math\.min\(configured, remainingMs\)/,
  /const verifierTimeoutMs = pendingTransaction[\s\S]*?pendingVerifierRequestTimeoutMs\(options\)[\s\S]*?timeoutMs: verifierTimeoutMs/,
]);

expectAll("Log summary preserves full activity stats before compaction", compactActivitySummarySource, [
  /const activity = Array\.isArray\(payload\?\.activity\) \? payload\.activity : \[\]/,
  /activityStatsFromItems\(activity,\s*payload\?\.stats \?\? \{\}\)/,
  /const compactActivity = recentByCreatedAt\([\s\S]*?activity,[\s\S]*?SUMMARY_ACTIVITY_LIMIT,[\s\S]*?\)\.map\(canonicalSummaryItemPreview\)[\s\S]*?activity:\s*compactActivity/,
  /stats,/,
]);

expectAll("Growth and consistency preserve the canonical public Log action count", server, [
  /const canonicalConfirmedComputerActions = Number\(\s*computerActivity\?\.stats\?\.confirmed,?\s*\)/,
  /Number\.isSafeInteger\(canonicalConfirmedComputerActions\)[\s\S]*?\? canonicalConfirmedComputerActions[\s\S]*?activityForGrowth\.filter/,
  /const workFloorConfirmedComputerActions = Number\([\s\S]*?workFloor\?\.stats\?\.confirmedComputerActions/,
  /function tokenActivityItemsFromState[\s\S]*?token\?\.tokenId !== WORK_TOKEN_ID[\s\S]*?!BOND_TOKEN_IDS\.has\(token\?\.tokenId\)/,
  /function tokenStateLogExpectations[\s\S]*?token\.tokenId === WORK_TOKEN_ID[\s\S]*?BOND_TOKEN_IDS\.has\(token\.tokenId\)/,
]);

expectAll("current canonical registry coverage outlives wall-clock cache age", server, [
  /rejectReason\.startsWith\("stale indexedAt"\)/,
  /proofIndexPayloadHasExplicitCurrentCoverage\([\s\S]*?indexed-registry-current-coverage/,
  /function proofIndexPayloadHasExplicitCurrentCoverage[\s\S]*?!Number\.isSafeInteger\(tipHeight\)[\s\S]*?return false/,
]);

expectAll("canonical ledger builder owns shared state", server, [
  /async function buildCanonicalLedgerPayload\(network,\s*fresh\s*=\s*false\)/,
  /activityStateForCanonicalLedger\(network,\s*fresh\)/,
  /const valueTokenState = tokenStateWithScopedTokenOverride\(/,
  /let ledgerTokenState = valueTokenState/,
  /const indexedPowbState = ledgerTokenTableState[\s\S]*?POWB_TOKEN_ID/,
  /const indexedIncbState = ledgerTokenTableState[\s\S]*?INCB_TOKEN_ID/,
  /tokenStateWithScopedTokenOverride\([\s\S]*?indexedPowbState[\s\S]*?POWB_TOKEN_ID/,
  /tokenStateWithScopedTokenOverride\([\s\S]*?indexedIncbState[\s\S]*?INCB_TOKEN_ID/,
  /const seededMailActivityState = activityStateIsProofIndexCanonical\(activityState\)[\s\S]*?seededMailActivityPayloadFromIndexedActivity\([\s\S]*?seededMailActivityPayload\(network,\s*seedAddresses\)/,
  /\.\.\.\(Array\.isArray\(seededMailActivityState\?\.activity\)/,
  /tokenActivityItemsFromState\(\s*ledgerTokenState/,
  /workFloorPayloadFromState\(/,
  /growthSummaryPayloadFromLedger\(/,
  /infinitySummaryPayloadFromLedger\(/,
  /inceptionSummaryPayloadFromLedger\(/,
  /ledgerSnapshotChecks\(/,
  /snapshotId/,
]);

expectAll("canonical ledger directly merges seeded Computer mail", server, [
  /function canonicalMailSeedAddresses\(/,
  /function addTokenStateActivityAddresses\(/,
  /async function seededMailActivityPayload\(/,
  /function seededMailActivityPayloadFromIndexedActivity\(/,
  /async function buildSeededMailActivityPayload\(/,
  /seededMailActivityState/,
  /sourceCollectionFingerprint\(seededMailActivityState\?\.activity\)/,
]);

expectAll("WORK Growth Log and token views use the same ledger", server, [
  /async function canonicalLedgerPayload\(network,\s*fresh\s*=\s*false\)/,
  /async function summaryCanonicalLedgerPayload\(network,\s*fresh\s*=\s*false\)[\s\S]*?currentLedgerPayloadOrNull\([\s\S]*?"canonical ledger fallback"[\s\S]*?refreshCanonicalLedgerPayloadInBackground\(network,\s*true\)/,
  /async function activityPayloadWithLiveWorkTokenOverlay\(ledger,\s*fresh\s*=\s*false\)[\s\S]*?liveWorkTokenStateWithFallbackAfterMs\([\s\S]*?tokenActivityItemsFromState\(/,
  /async function mergedLogActivityPayload\(network,\s*fresh\s*=\s*false\)[\s\S]*?network === "livenet" && !fresh[\s\S]*?stableProofIndexLogPayload\(network\)[\s\S]*?summaryCanonicalLedgerPayload\(network,\s*fresh\)[\s\S]*?activityPayloadWithLiveWorkTokenOverlay\(ledger,\s*fresh\)/,
  /async function proofIndexWorkFloorPayload\(network\)[\s\S]*?canonical ledger required[\s\S]*?return null/,
  /async function cachedWorkFloorPayload\(network,\s*fresh\s*=\s*false\)[\s\S]*?existingCurrentCanonicalLedgerPayloadWithinMs\([\s\S]*?"work-floor canonical ledger"[\s\S]*?Current WORK floor ledger is unavailable[\s\S]*?summaryCanonicalLedgerPayload\(network,\s*fresh\)[\s\S]*?Fresh WORK floor ledger is unavailable/,
  /async function growthSummaryPayload\(network,\s*fresh\s*=\s*false\)[\s\S]*?summaryCanonicalLedgerPayload\(network,\s*fresh\)[\s\S]*?workFloorWithSummaryMarketOverlay\([\s\S]*?growthSummaryWithCanonicalWorkFloor\([\s\S]*?Current Growth summary ledger is unavailable/,
  /async function tokenPayloadForRead[\s\S]*?summaryCanonicalLedgerPayload\(network,\s*true\)[\s\S]*?existingCanonicalLedgerPayload\(network\)[\s\S]*?ledgerTokenStateForScope\(ledger,\s*scope\)/,
  /function liveWorkReadWaitMs\(options[\s\S]*?Number\.isFinite\(options\.liveWorkWaitMs\)[\s\S]*?liveWorkTokenStateWithFallbackAfterMs\([\s\S]*?liveWorkReadWaitMs\(options\)/,
  /async function tokenSummaryPayload[\s\S]*?let payload = await tokenPayloadForRead\(network,\s*scope,\s*fresh/,
  /async function tokenHistoryPayload[\s\S]*?proofIndexTokenMarketHistoryOverlayPayload\([\s\S]*?proofIndexWalletTokenOverlayPayload\([\s\S]*?workTokenStateWithIndexedActiveListings\([\s\S]*?let payload = await tokenPayloadForRead\(\s*network,\s*scope,\s*fresh \|\| scopedWorkMarketHistory/,
  /url\.pathname === "\/api\/v1\/token"[\s\S]*?const tokenFreshRead[\s\S]*?const payload = await tokenPayloadForRead\(network,\s*tokenScope,\s*tokenFreshRead/,
]);
expectAll("livenet summaries prefer one exact stored canonical snapshot", server, [
  /async function workSummaryPayload\(network,\s*fresh\s*=\s*false,\s*includeWorkTransferProjection\s*=\s*true\)[\s\S]*?currentProofIndexSummarySnapshotFallbackPayload\([\s\S]*?"workSummary"[\s\S]*?if \(!fresh\)/,
  /async function livenetMarketplaceSummaryPayload\(network,\s*fresh\s*=\s*false\)[\s\S]*?currentProofIndexMarketplaceSummaryFallbackPayload\([\s\S]*?if \(exactIndexedPayload\)[\s\S]*?if \(!fresh\)/,
  /async function growthSummaryPayload\(network,\s*fresh\s*=\s*false\)[\s\S]*?if \(network === "livenet"\)[\s\S]*?currentProofIndexSummarySnapshotFallbackPayload\([\s\S]*?"growthSummary"/,
]);

expectAll("searched WORK balance history uses exact recovery inputs", server, [
  /function recoveryAddressCandidateValuesFromSearchParams\(searchParams\)[\s\S]*?for \(const key of \["q",\s*"search"\]\)/,
  /function recoveryAddressHintsFromSearchParams\(searchParams,\s*network\)[\s\S]*?addressLooksRecoverable\(value,\s*network\)/,
  /function recoveryAddressesFromSearchParams\(searchParams,\s*network\)[\s\S]*?recoveryAddressCandidateValuesFromSearchParams\(searchParams\)[\s\S]*?isValidBitcoinAddress\(value,\s*network\)/,
  /function recoveryTxidsFromSearchParams\(searchParams\)/,
  /async function liveWorkTokenState\(network,\s*cachedWorkTokenState,\s*options = \{\}\)[\s\S]*?const recoveryTxids = Array\.isArray\(options\.recoveryTxids\)/,
  /const \[confirmedPendingTxs,\s*recoveredTxidTxs\] = await Promise\.all/,
  /async function tokenPayloadForRead[\s\S]*?hasRecoveryTxids[\s\S]*?recoveryTxids: options\.recoveryTxids/,
  /async function tokenHistoryPayload[\s\S]*?const recoveryTxids = recoveryTxidsFromSearchParams\(searchParams\)[\s\S]*?recoveryTxids,/,
]);

expectAll("frontend holder searches use remote holder history", app, [
  /const \[remoteHolderPage,\s*setRemoteHolderPage\] = useState/,
  /fetchTokenHistoryPage<PowTokenHolder>\(network,\s*"holders"/,
  /fresh:\s*true/,
  /holderHistoryTotalHint > holderHistoryLocalCount/,
  /const selectedRemoteHolderPage =[\s\S]*?historyPageToPagedItems\([\s\S]*?activeRemoteHolderPage/,
  /const detailRemoteHolderPage =[\s\S]*?historyPageToPagedItems\([\s\S]*?activeRemoteHolderPage/,
  /renderHolderList = \([\s\S]*?loadingRemotePage = false/,
]);

expectAll("scoped token holder identity survives summary compaction and paging", server + proofIndexReader, [
  /function tokenPayloadWithScopedHolderIdentity\([\s\S]*?tokens\.length !== 1[\s\S]*?ticker: token\.ticker[\s\S]*?tokenId: token\.tokenId/,
  /function scopedTokenPayloadFromState\([\s\S]*?return tokenPayloadWithScopedHolderIdentity\([\s\S]*?normalizedScope\)/,
  /function compactTokenSummaryPayload\([\s\S]*?return tokenPayloadWithScopedHolderCountFloor\(\s*tokenPayloadWithScopedHolderIdentity\([\s\S]*?scope\),\s*scope,?\s*\)/,
  /async function workSummaryWithCurrentBtcUsd\([\s\S]*?tokenPayloadWithScopedHolderIdentity\([\s\S]*?WORK_TOKEN_ID/,
  /async function scopedHoldersFromBalances\([\s\S]*?JOIN proof_indexer\.credit_definitions[\s\S]*?ticker: row\.ticker[\s\S]*?tokenId:/,
  /async function proofIndexScopedHolderHistoryPayload\([\s\S]*?ticker: token\.ticker[\s\S]*?tokenId: token\.token_id/,
]);

expectAll("frontend scoped credit mint supply ignores global summary totals", app, [
  /function nonNegativeSafeInteger\(value:\s*unknown\)/,
  /function tokenSupplyValue\([\s\S]*?key:\s*"confirmedSupply" \| "pendingSupply"/,
  /function scopedTopLevelSupplyValue\([\s\S]*?supply > maxSupply[\s\S]*?return undefined/,
  /const tokenRowConfirmedSupply = tokenSupplyValue\([\s\S]*?"confirmedSupply"/,
  /const scopedTopLevelConfirmedSupply = summaryOnly[\s\S]*?scopedTopLevelSupplyValue\(\s*state\.confirmedSupply,\s*tokens\[0\],\s*state\.confirmedSupplySubatoms,?\s*\)/,
  /confirmedSupply:\s*mixedTokenScope[\s\S]*?\?\s*null[\s\S]*?:\s*confirmedWorkSupply\?\.amount \?\?[\s\S]*?scopedConfirmedSupply \?\?[\s\S]*?scopedTopLevelConfirmedSupply \?\?[\s\S]*?topLevelConfirmedSupply \?\?/,
  /pendingSupply:\s*mixedTokenScope[\s\S]*?\?\s*null[\s\S]*?:\s*pendingWorkSupply\?\.amount \?\?[\s\S]*?scopedPendingSupply \?\?[\s\S]*?scopedTopLevelPendingSupply \?\?[\s\S]*?topLevelPendingSupply \?\?/,
]);

expectAll("server scoped credit fresh reads use direct scoped refresh before ledger", server, [
  /fresh &&[\s\S]*?scope &&[\s\S]*?scope !== WORK_TOKEN_ID &&[\s\S]*?options\.preferScopedRefresh !== false[\s\S]*?refreshTokenPayload\(network,\s*scope\)/,
]);

expectAll("server bond activity rejects stale proof-index seed data", server, [
  /const POWB_ACTIVITY_FRESH_WAIT_MS = Number\(/,
  /async function indexedBondActivityForTokenState\(network,\s*config\)[\s\S]*?indexedThroughBlock[\s\S]*?stats:\s*{[\s\S]*?indexedThroughBlock/,
  /async function bondActivityForTokenState\([\s\S]*?proofIndexPayloadCoversConfirmedTip\([\s\S]*?`\$\{config\.ticker\.toLowerCase\(\)\}-activity`[\s\S]*?payloadWithFallbackAfterMs\([\s\S]*?globalActivityPayload\(network,\s*true\)/,
]);

expectAll("server bond listings recover confirmed parent mints", server, [
  /async function bondSeedMintsWithSaleTicketParents\([\s\S]*?fetchTransactionWithSourceFallback\(parentTxid,\s*network\)[\s\S]*?mailActivityItemFromTransaction\(parentTx,\s*network\)[\s\S]*?isBondActivityItem\(activityItem,\s*config\)/,
  /const seedMints = await bondSeedMintsWithSaleTicketParents\([\s\S]*?bondSeed\.seedMints[\s\S]*?registryTxs[\s\S]*?config/,
  /function bondRegistryAddressFromTokenTransactions\(txs,\s*network,\s*config\)[\s\S]*?tokenPaymentAmountBeforeProtocol\(vout,\s*registryAddress\)/,
  /async function recoveredBondTokenPayloadFromTransactions\([\s\S]*?bondRegistryAddressFromTokenTransactions\(confirmedTxs,\s*network,\s*config\)[\s\S]*?bondSeedMintsWithSaleTicketParents\([\s\S]*?first-party-\$\{config\.ticker\.toLowerCase\(\)\}-txid-recovery/,
  /BOND_TOKEN_IDS\.has\(scope\)[\s\S]*?recoveryTxids\.length > 0[\s\S]*?recoveredBondTokenPayloadFromTransactions\(/,
]);

expectAll("server bond fresh scoped reads do not return stale cached fallback", server, [
  /const scopedRefreshWaitMs = Number\.isFinite\(options\.scopedRefreshWaitMs\)[\s\S]*?BOND_TOKEN_IDS\.has\(scope\)[\s\S]*?WORK_TOKEN_CANONICAL_FRESH_WAIT_MS/,
  /fallback &&[\s\S]*?!BOND_TOKEN_IDS\.has\(scope\)[\s\S]*?scoped-token-fallback/,
]);

expectAll("server token reads preserve canonical ledger rows when table state regresses", server, [
  /function tokenPayloadWithCanonicalHistoryFloor\(canonicalPayload,\s*payload\)[\s\S]*?confirmedSupplyRegressed[\s\S]*?holdersRegressed[\s\S]*?mergeCanonicalHistoryItems/,
  /function mergeTokenPayloadWithCanonicalFloor\(canonicalPayload,\s*payload,\s*scope\)[\s\S]*?const canonicalScopedPayload = scopedTokenPayloadFromState[\s\S]*?const scopedState = tokenPayloadWithCanonicalHistoryFloor/,
  /async function indexedTokenPayloadFreshnessFloor\(network,\s*scope,\s*options = \{\}\)[\s\S]*?tokenPayloadWithCanonicalLedgerFloor\([\s\S]*?`token-state fresh-floor:\$\{scope \|\| "all"\}`/,
  /const flooredScopedPayload =[\s\S]*?tokenPayloadWithCanonicalLedgerFloor\([\s\S]*?`scoped-token:\$\{scope\}`[\s\S]*?tokenPayloadReadResult\(\s*flooredScopedPayload/,
  /payload = await tokenPayloadWithCanonicalLedgerFloor\([\s\S]*?`token-payload:\$\{scope \|\| "all"\}`/,
]);

expectAll("server fresh token state reads fall back to valid cached snapshots", server, [
  /url\.pathname === "\/api\/v1\/token"[\s\S]*?currentProofIndexTokenPayloadForRead\([\s\S]*?"token-state",[\s\S]*?freshRead \? TOKEN_SCOPED_FRESH_WAIT_MS : 10_000/,
  /const EXACT_TIP_TOKEN_CACHE = new Map\(\)/,
  /function cacheTokenPayload\(network,\s*tokenScope = "",\s*payload,\s*options = \{\}\)[\s\S]*?EXACT_TIP_TOKEN_CACHE\.set\(cacheKey,[\s\S]*?PROOF_INDEX_HEALTH_MAX_AGE_MS/,
  /function cacheTokenPayload\([\s\S]*?greenUntil:[\s\S]*?pendingValidThroughMs[\s\S]*?indexedThroughBlockHash: payloadIndexedThroughBlockHash\(payload\)/,
  // Avoid greedy backtracking across repeated return/cache tokens in the full API source.
  /async function currentExactTipTokenPayloadForRead\([\s\S]*?canonicalGate = null[\s\S]*?EXACT_TIP_TOKEN_CACHE\.get\(cacheKey\)[\s\S]*?validatedUntil[\s\S]*?tokenPayloadMatchesCanonicalGate\(payload, canonicalGate\)[\s\S]*?retainedExactTipTokenPayloadForRead\(payload, canonicalGate, cached\)[\s\S]*?healthNodeTipHeight\(\)[\s\S]*?!Number\.isSafeInteger\(tipHeight\)[\s\S]*?return null;[\s\S]*?indexedThroughBlock === tipHeight[\s\S]*?return payload;[\s\S]*?EXACT_TIP_TOKEN_CACHE\.delete\(cacheKey\)/,
  /function tokenPayloadMatchesCanonicalGate\([\s\S]*?canonicalGate\.atTip !== true[\s\S]*?tokenPayloadMatchesCanonicalIndexedGate\(payload, canonicalGate\)/,
  /function tokenPayloadMatchesCanonicalIndexedGate\([\s\S]*?payloadIndexedThroughBlockHash\(payload\)[\s\S]*?canonicalGate\.indexedThroughBlock[\s\S]*?canonicalHash === indexedThroughBlockHash/,
  /function readOnlyRetainedWorkAmoV8Metadata\([\s\S]*?indexReady: false[\s\S]*?listingWritesEnabled: false[\s\S]*?migrationReady: false[\s\S]*?protocolWritesEnabled: false[\s\S]*?settlementWritesEnabled: false[\s\S]*?writeAdmission: false[\s\S]*?pendingReady: false/,
  /function retainedExactTipTokenPayloadForRead\([\s\S]*?canonicalGate\?\.ready === true[\s\S]*?cached\?\.greenUntil[\s\S]*?readOnlyRetainedWorkAmoV8Metadata/,
  /function stableTipCoreTokenListingAuthorityComplete\([\s\S]*?proof-token-market-core-gettxout-v1[\s\S]*?checkedOutpointsSha256[\s\S]*?spentListingCount \+ unspentListingCount === checkedListingCount/,
  /async function completeWorkListingAuthorityForTokenRead\([\s\S]*?completeTokenListingHistoryPayload\([\s\S]*?includeAuthorityListingIds:\s*true[\s\S]*?WORK_LISTING_AUTHORITY_CACHE_MAX_ENTRIES/,
  /function completeWorkListingAuthorityMatchesPayload\([\s\S]*?authorityInputListingIds[\s\S]*?authorityCoreUnspentListingIds[\s\S]*?authorityListingIds[\s\S]*?stableTipCoreTokenListingAuthorityComplete/,
  /async function tokenReadResponsePayload\([\s\S]*?requireWorkListingAuthority[\s\S]*?completeWorkListingAuthorityForTokenRead\([\s\S]*?tokenPayloadWithCompleteWorkListingAuthority\([\s\S]*?CANONICAL_WORK_LISTING_AUTHORITY_UNAVAILABLE/,
  /if \(cachedPayload\) \{[\s\S]*?const responsePayload = await tokenReadResponsePayload\([\s\S]*?cachedPayload,[\s\S]*?network,[\s\S]*?tokenScope,[\s\S]*?requireWorkListingAuthority: freshRead[\s\S]*?jsonResponse\([\s\S]*?responsePayload/,
  /indexedPayload && \(!freshRead \|\| indexedPayloadExact\)[\s\S]*?const responsePayload = await tokenReadResponsePayload\([\s\S]*?indexedPayload,[\s\S]*?network,[\s\S]*?tokenScope,[\s\S]*?requireWorkListingAuthority: freshRead[\s\S]*?cacheTokenPayload\(network,\s*tokenScope,\s*responsePayload,\s*\{[\s\S]*?exactTipValidated:\s*indexedPayloadExact[\s\S]*?\}\)[\s\S]*?jsonResponse\([\s\S]*?responsePayload/,
  /async function cachedTokenPayloadFallbackForRead\([\s\S]*?cachedTokenPayloadSnapshotNoRefresh\(network,\s*scope\)[\s\S]*?rejectEmptyMainnetTokenPayload\(network,\s*payload,\s*scope,\s*label\)[\s\S]*?existingCurrentCanonicalLedgerPayloadWithinMs\([\s\S]*?existingCanonicalLedgerPayload\(network\)[\s\S]*?ledgerPayloadForFreshnessCompare\(ledger,\s*scope\)[\s\S]*?refreshTokenPayloadCacheInBackground\(network,\s*scope\)/,
  /url\.pathname === "\/api\/v1\/token"[\s\S]*?currentExactTipTokenPayloadForRead\([\s\S]*?"token-state-fresh-exact-tip-memory"[\s\S]*?"token-state-exact-tip-memory"[\s\S]*?canonicalReadGate[\s\S]*?currentProofIndexTokenPayloadForRead\([\s\S]*?currentMemoryTokenPayloadForRead\([\s\S]*?"token-state-fresh-memory"[\s\S]*?cachedTokenPayloadFallbackForRead\([\s\S]*?"token-state-fresh-cache"[\s\S]*?Fresh credit state is still catching up/,
  /const indexedPayloadExact = tokenPayloadMatchesCanonicalGate\([\s\S]*?indexedPayload,[\s\S]*?canonicalReadGate[\s\S]*?indexedPayload && \(!freshRead \|\| indexedPayloadExact\)[\s\S]*?exactTipValidated: indexedPayloadExact/,
  /currentMemoryTokenPayloadForRead\([\s\S]*?tokenPayloadMatchesCanonicalGate\(cachedPayload, canonicalReadGate\)[\s\S]*?cachedTokenPayloadFallbackForRead\([\s\S]*?tokenPayloadMatchesCanonicalGate\(fallbackPayload, canonicalReadGate\)/,
]);

expectAll("server token reads expose the AMO activation envelope except in wallet replies", server + tokenRouteSource, [
  /async function tokenReadResponsePayload\([\s\S]*?options\.walletScoped === true\s*\? payload\s*: await withWorkMarketplaceV4Metadata\(payload, network\)/,
  /const responsePayload = await tokenReadResponsePayload\([\s\S]*?indexedPayload,[\s\S]*?network,[\s\S]*?tokenScope/,
  /if \(cachedPayload\) \{[\s\S]*?tokenReadResponsePayload\([\s\S]*?cachedPayload,[\s\S]*?network,[\s\S]*?tokenScope[\s\S]*?jsonResponse\([\s\S]*?responsePayload/,
  /tokenReadResponsePayload\([\s\S]*?fallbackPayload,[\s\S]*?network,[\s\S]*?tokenScope/,
  /tokenReadResponsePayload\(walletPayload, network, tokenScope, \{\s*walletScoped: true,\s*\}\)/,
  /tokenReadResponsePayload\(payload,\s*network,\s*tokenScope/,
]);

expectAll("server canonical summaries require hash-bound database snapshots", server, [
  /async function storedCanonicalTokenSummaryPayload\([\s\S]*?proofIndexSnapshotPayload\([\s\S]*?payloadIndexedThroughBlockHash/,
  /async function tokenSummaryPayload\([\s\S]*?storedCanonicalTokenSummaryPayload\([\s\S]*?if \(storedSummary\) \{[\s\S]*?return storedSummary;[\s\S]*?currentProofIndexTokenPayloadForRead/,
  /async function activitySummaryPayload\([\s\S]*?"logSummary"[\s\S]*?payloadIndexedThroughBlockHash\(storedSummary\)/,
]);

expectAll("stable Log reads stay pinned to one authenticated last-good snapshot", server, [
  /async function stableCanonicalLogSummaryPayload[\s\S]*?summaryPayloadWithCanonicalProvenance\([\s\S]*?activitySummaryPayload\(network,\s*false\)[\s\S]*?"log-summary"/,
  /async function stableProofIndexLogPayload[\s\S]*?proofIndexCanonicalActivityPayload\(network,\s*\{[\s\S]*?snapshotId:\s*summarySnapshotId/,
  /async function stableProofIndexLogPayload[\s\S]*?publicLogTotalCountFromSummary\([\s\S]*?pageConfirmed === provenCounts\.confirmed[\s\S]*?activity\.length === publicSummaryTotal[\s\S]*?!pageCountsMatch[\s\S]*?verifyStableLogCheckpointAfterRead\(summary,\s*network,\s*"log"\)/,
  /async function stableProofIndexLogHistoryPayload[\s\S]*?pageConfirmed === provenCounts\.confirmed && pageTotal >= pageConfirmed[\s\S]*?pageTotal === publicSummaryTotal[\s\S]*?fullLogPage && !pageCountsMatch[\s\S]*?verifyStableLogCheckpointAfterRead\(summary,\s*network,\s*"log-history"\)/,
  /async function stableProofIndexLogHistoryPayload[\s\S]*?boundSearchParams\.set\("snapshot",\s*summarySnapshotId\)[\s\S]*?proofIndexLogHistoryPayload\([\s\S]*?\{\s*currentRelational:\s*true\s*\}/,
  /CANONICAL_LOG_HISTORY_STABLE_SNAPSHOT_MISMATCH/,
  /CANONICAL_LOG_EXACT_QUERY_OUTSIDE_SNAPSHOT/,
  /CANONICAL_LOG_EXACT_QUERY_NOT_IN_SNAPSHOT/,
  /provenance:\s*\{[\s\S]*?summary\.provenance[\s\S]*?surface:\s*"log-history"/,
]);

expectAll("stable consistency uses the same authenticated last-good summary", server, [
  /async function ledgerConsistencyPayload\(network,\s*fresh\s*=\s*false\)[\s\S]*?if \(!fresh\)[\s\S]*?activitySummaryPayload\(network,\s*false\)[\s\S]*?summaryPayloadWithCanonicalProvenance/,
  /proofIndexCanonicalSummaryLedgerPayload\([\s\S]*?summaryHeight,[\s\S]*?summaryHash/,
  /verifyStableLogCheckpointAfterRead\([\s\S]*?summary,[\s\S]*?network,[\s\S]*?"ledger-consistency"/,
  /CANONICAL_CONSISTENCY_SNAPSHOT_MISMATCH/,
  /surface:\s*"ledger-consistency"/,
]);

expectAll("server WORK transfer txid history recovers without full ledger rebuild", server, [
  /const WORK_TOKEN_TRANSFER_RECOVERY_TXIDS = new Set\(/,
  /const TOKEN_ADDRESS_TRANSFER_RECOVERY_MAX_PAGES = Number\(/,
  /const TOKEN_ADDRESS_TRANSFER_RECOVERY_WAIT_MS = Number\(/,
  /function workTransfersFromTransactions\(txs,\s*network\)[\s\S]*?messageEntries[\s\S]*?protocolVout[\s\S]*?parsed\?\.kind !== "send"[\s\S]*?WORK_TOKEN_DEFAULT_REGISTRY_ADDRESS/,
  /async function recoveredWorkTransfersForAddresses\(\s*addresses,\s*network,\s*options = \{\},?\s*\)/,
  /const maxPages = Number\.isSafeInteger\(Number\(options\.maxPages\)\)[\s\S]{0,300}TOKEN_ADDRESS_TRANSFER_RECOVERY_MAX_PAGES/,
  /fetchAddressTransactionsViaMempoolPagination\(\s*address,\s*network,\s*maxPages/,
  /function tokenTransferHistoryItemKey\(item\)[\s\S]*?canonicalTokenReplayPosition\(item\)[\s\S]*?position\.recordOrdinal[\s\S]*?const identity = \[[\s\S]*?item\?\.protocolVout,[\s\S]*?item\?\._powEventIndex/,
  /scope === WORK_TOKEN_ID &&[\s\S]*?recoveryTxids\.length > 0[\s\S]*?safeKind === "transfers"[\s\S]*?first-party-work-transfer-txid-recovery/,
  /scope === WORK_TOKEN_ID &&[\s\S]*?recoveryAddresses\.length > 0[\s\S]*?safeKind === "transfers"[\s\S]*?first-party-work-transfer-address-recovery/,
]);

expectAll("server WORK market invalid txid history recovers related listings", server, [
  /function workRelatedListingTxidsFromTransactions\(txs,\s*network\)[\s\S]*?parsed\?\.kind === "seal"[\s\S]*?listingTxids\.add\(listingId\)/,
  /async function recoveredWorkMarketPayloadFromTransactions\([\s\S]*?workRelatedListingTxidsFromTransactions\([\s\S]*?workTokenStateWithRecoveredListingSeals\(/,
  /safeKind === "invalidEvents"[\s\S]*?recoveredWorkMarketPayloadFromTransactions\([\s\S]*?hasRecoveredValidMarketEvent/,
]);

expectAll("server compact token summaries preserve existing row supply metrics", server, [
  /function tokenSummaryMetricValue\(value\)[\s\S]*?Number\.isFinite\(number\) && number >= 0/,
  /function mergedTokenSummaryMetric\([\s\S]*?\{ workAmountStorageModel = "" \} = \{\},[\s\S]*?preserveExisting && tokenValue !== undefined/,
  /const preserveExistingTokenMetrics =\s*payload\.summaryOnly === true \|\| walletScopedSummary/,
  /confirmedSupply:\s*mergedTokenSummaryMetric\(\s*token,\s*summary,\s*"confirmedSupply",\s*preserveExistingTokenMetrics,\s*summaryMetricOptions,\s*\)/,
  /pendingSupply:\s*mergedTokenSummaryMetric\(\s*token,\s*summary,\s*"pendingSupply",\s*preserveExistingTokenMetrics,\s*summaryMetricOptions,\s*\)/,
  /next\.confirmedSupplySubatoms = confirmedSupplySubatoms/,
  /next\.pendingSupplySubatoms = pendingSupplySubatoms/,
  /nextConfirmedSupply > scopedConfirmedSupply[\s\S]*?nextPendingSupply > scopedPendingSupply/,
]);

expectAll("Desktop public search stays on first-party ProofOfWork API", app, [
  /function DesktopApp\([\s\S]*?<DesktopWorkspace[\s\S]*?onSearch=\{onSearch\}/,
]);
expectAll("Desktop address mail read stays first-party", fetchAddressMailSource, [
  /async function fetchAddressMail\(\s*targetAddress:\s*string,\s*targetNetwork:\s*BitcoinNetwork,\s*fresh = false,\s*signal\?:\s*AbortSignal,\s*\)/,
  /const suffix = fresh \? "\?fresh=1" : ""/,
  /fetchProofApiJson<[\s\S]*?`\/api\/v1\/address\/\$\{encodeURIComponent\(targetAddress\)\}\/mail\$\{suffix\}`/,
]);
expectAll("Desktop search loader uses address mail read", loadDesktopTargetSource, [
  /async function loadDesktopTarget\(target = desktopQuery\)/,
  /fetchAddressMail\(resolved\.paymentAddress,\s*requestNetwork,\s*true,\s*controller\.signal\)/,
]);
expect("Desktop public search must keep fetchAddressMail source present", Boolean(fetchAddressMailSource));
expect("Desktop public search must keep loadDesktopTarget source present", Boolean(loadDesktopTargetSource));
expect("Desktop public app source must stay present", Boolean(desktopAppSource));
expect("Desktop public route must not expose network switching controls", !/onNetworkChange/.test(desktopAppSource));
expectAll("Desktop public route has dedicated metadata", seoMetadata, [
  /\["desktop",\s*"Desktop",\s*"desktop",\s*"ProofOfWork Desktop \| Explore public verified files",/,
  /"ProofOfWork Desktop \| Explore public verified files",\s*"Search an address or confirmed ProofOfWork ID to explore public files and inspect their transaction evidence\. File content is verified against its chain record\."/,
]);
expectAll("Browser public route has dedicated metadata", seoMetadata, [
  /\["browser",\s*"Browser",\s*"browser",\s*"ProofOfWork Browser \| Read verified pages and apps",/,
  /"ProofOfWork Browser \| Read verified pages and apps",\s*"Open verified HTML pages by transaction ID or \.pow name\. Inspect their source and proof, with static viewing and an isolated option to run supported apps\."/,
]);
expectAll("public route metadata initializes before product rendering", appEntry, [
  /import\s*\{[^}]*initializeDocumentMetadata[^}]*\}\s*from "\.\/app\/documentMetadata"/,
  /initializeDocumentMetadata\(\);[\s\S]*?ReactDOM\.createRoot\([\s\S]*?\.render\(/,
]);
expectAll("public route metadata applies current surface title and description", documentMetadata, [
  /function refreshDocumentMetadata\(\)[\s\S]*?resolvePageMetadata\(detectAppSurface\(\),\s*href,\s*view\?\.metadata\)[\s\S]*?applyMetadata\(metadata\)/,
  /function applyMetadata\(metadata:\s*Metadata\)[\s\S]*?document\.title = metadata\.title;[\s\S]*?setMeta\("name",\s*"description",\s*metadata\.description\)/,
]);
expectAll("public route metadata refreshes on history navigation", documentMetadata, [
  /const locationChanged = \(\) => \{[\s\S]*?refreshDocumentMetadata\(\)/,
  /for \(const method of \["pushState",\s*"replaceState"\] as const\)[\s\S]*?original\.apply\(this,\s*args\);[\s\S]*?locationChanged\(\)/,
  /window\.addEventListener\("popstate",\s*locationChanged\)/,
]);
expectAll("Browser .pow page resolution uses current first-party DNS and confirmed HTML", app, [
  /async function fetchBrowserTargetPage/,
  /new URLSearchParams\(\{ current: "1", fresh: "1" \}\)/,
  /fetchProofApiJson<unknown>\(`\/api\/v1\/dns\//,
  /fetchBrowserPage\(dnsLink\.pageTxid, network, signal\)/,
  /if \(!page\.confirmed\) throw new Error/,
]);
expect("fetchAddressMail must not call public mempool.space", !/mempool\.space/i.test(fetchAddressMailSource));
expect("loadDesktopTarget must not call public mempool.space", !/mempool\.space/i.test(loadDesktopTargetSource));
expect("DesktopApp must not call public mempool.space", !/mempool\.space/i.test(desktopAppSource));
expect(
  "frontend app reads must not call public mempool.space address APIs",
  !/mempool\.space\/api\/address/i.test(app),
);
expectAll("API address app reads stay first-party", server, [
  /const ADDRESS_ELECTRUM_HISTORY_TIMEOUT_MS = Number\([\s\S]*?30_000/,
  /function firstPartyAddressReadBases\(network\)[\s\S]*?mempoolBase\(network\)[\s\S]*?pendingMempoolBases\(network\)\.filter/,
  /async function fetchAddressMempoolTransactions\(address,\s*network,\s*options = \{\}\)[\s\S]*?options\.includeExternal === false[\s\S]*?firstPartyAddressReadBases\(network\)/,
  /async function fetchAddressTransactionsViaMempoolPagination\([\s\S]*?options = \{\}[\s\S]*?options\.includeExternal === false[\s\S]*?firstPartyAddressReadBases\(network\)/,
  /async function fetchAddressTransactions\([\s\S]*?const includeExternal = options\.includeExternal !== false[\s\S]*?fetchAddressMempoolTransactions\(address,\s*network,\s*\{[\s\S]*?includeExternal/,
  /async function fetchAddressTransactions\([\s\S]*?if \(!includeExternal\) \{[\s\S]*?throw error;[\s\S]*?\}/,
  /proofIndexAddressMailPayload/,
  /async function nodeMailPayload\(address,\s*network,\s*options = \{\}\)[\s\S]*?let scanError = ""[\s\S]*?MAIL_ADDRESS_TX_PAGES[\s\S]*?includeExternal:\s*options\.includeExternal !== false[\s\S]*?preferExternal:\s*options\.preferExternal === true[\s\S]*?Mail scan failed[\s\S]*?scanFailed: Boolean\(scanError\)/,
  /async function indexedMailPayload\(address,\s*network\)[\s\S]*?proofIndexReadFeatureEnabled\("address-mail,mail,event-history,events"\)[\s\S]*?proofIndexAddressMailPayload\(network,\s*address,\s*\{\s*timeoutMs: MAIL_INDEXED_LOOKUP_WAIT_MS/,
  /async function reconcileMailPayloadStatuses\(payload,\s*network\)[\s\S]*?txStatusPayload\(txid,\s*network\)[\s\S]*?status\?\.status === "dropped"[\s\S]*?return \[\]/,
  /function mailActivityItemFromTransaction\(tx,\s*network\)[\s\S]*?memo: protocolMessage\.memo[\s\S]*?subject: protocolMessage\.subject/,
  /function mailPayloadHasMessages\(payload\)/,
  /function mailMessageNeedsAttachmentRepair\(message\)[\s\S]*?return !message\?\.attachment/,
  /function mailMessageNeedsContentRepair\(message\)[\s\S]*?mailMessageNeedsBodyRepair\(message\)[\s\S]*?mailMessageNeedsAttachmentRepair\(message\)/,
  /async function repairMailPayloadBodies\(payload,\s*address,\s*network\)[\s\S]*?mailMessageNeedsContentRepair[\s\S]*?fetchTransactionWithSourceFallback\(txid,\s*network\)[\s\S]*?inboxMessagesFromTransactions\(\[tx\],\s*address,\s*network\)[\s\S]*?repairedAttachments/,
  /function livenetAddressMailRequiresProofIndex\(network\)[\s\S]*?proofIndexReadFeatureEnabled\("address-mail,mail,event-history,events"\)/,
  /async function mailPayload\(address,\s*network,\s*options = \{\}\)[\s\S]*?const indexedPayload = await indexedMailPayload\(address,\s*network\)[\s\S]*?const requiresIndexedMail = livenetAddressMailRequiresProofIndex\(network\)[\s\S]*?if \(indexedPayload && \(!fresh \|\| requiresIndexedMail\)\) \{[\s\S]*?return enrichIndexedPayload\(\)/,
  /async function mailPayload\(address,\s*network,\s*options = \{\}\)[\s\S]*?if \(requiresIndexedMail\) \{[\s\S]*?Current indexed mailbox is unavailable/,
  /async function mailPayload\(address,\s*network,\s*options = \{\}\)[\s\S]*?const indexedWasEmpty = Boolean\(indexedPayload\) && !mailPayloadHasMessages\(indexedPayload\)[\s\S]*?includeExternal:\s*indexedWasEmpty \|\| fresh \|\| !indexedPayload[\s\S]*?preferExternal:\s*indexedWasEmpty/,
  /async function mailPayload\(address,\s*network,\s*options = \{\}\)[\s\S]*?mergeMailPayloads\(indexedPayload,\s*scannedPayload\)/,
  /mailPayload\(address,\s*network,\s*\{ fresh: freshRead \}\)/,
  /async function firstPartyAddressUtxoPayload\(address,\s*network\)[\s\S]*?firstPartyAddressReadBases\(network\)/,
]);
expectAll("proof-index mail reader preserves sender-side dropped outbox witnesses", proofIndexReader, [
  /HISTORICAL_DROPPED_MAIL_OUTBOX_WITNESSES[\s\S]*?function historicalDroppedMailOutboxWitnessesForAddress[\s\S]*?normalizedAddressKey\(witness\.senderAddress\) === targetKey[\s\S]*?status = 'dropped'/,
]);
expectAll("interactive wallet UTXO reads use an isolated local Electrum lane", server, [
  /const ELECTRUM_INTERACTIVE_CLIENT = createElectrumClient\(\{[\s\S]*?maxInFlight: ELECTRUM_INTERACTIVE_MAX_IN_FLIGHT[\s\S]*?maxQueue: ELECTRUM_INTERACTIVE_MAX_QUEUE/,
  /function interactiveElectrumRequest\(method,\s*params,\s*timeoutMs = 30_000\)[\s\S]*?ELECTRUM_INTERACTIVE_CLIENT\.request\(method,\s*params,\s*timeoutMs\)/,
]);
expectAll("interactive wallet UTXO reads prefer authoritative Electrum", fetchAddressUtxosFromElectrumSource, [
  /interactiveElectrumRequest\([\s\S]*?"blockchain\.scripthash\.listunspent"/,
  /ADDRESS_UTXO_FETCH_TIMEOUT_MS/,
]);
expectAll("mainnet wallet UTXO resolution fails closed on the first-party lane", firstPartyAddressUtxoSource + addressUtxoPayloadSource, [
  /network === "livenet"[\s\S]*?return await requireUtxoArray\([\s\S]*?"Electrum"[\s\S]*?fetchAddressUtxosFromElectrum\(address,\s*network\)[\s\S]*?catch \(error\)[\s\S]*?throw error/,
  /const candidates = firstPartyAddressReadBases\(network\)[\s\S]*?for \(const candidate of candidates\)[\s\S]*?return await candidate\.read\(\)/,
  /network !== "livenet"[\s\S]*?fetchAddressUtxosFromSecondaryExplorers\(address,\s*network\)/,
  /async function addressUtxoPayload\(address,\s*network\)[\s\S]*?return await firstPartyAddressUtxoPayload\(address,\s*network\)/,
]);
expect(
  "interactive wallet UTXO resolution must not wait for every slow fallback",
  !/Promise\.all/.test(firstPartyAddressUtxoSource + addressUtxoPayloadSource),
);
expect(
  "mainnet wallet UTXO resolution must not call external explorer fallbacks",
  !/fetchAddressUtxosFromBlockchainInfo|Blockchain\.info/.test(
    firstPartyAddressUtxoSource + addressUtxoPayloadSource,
  ),
);
expectAll("proof index mail body projection separates subject from body", proofIndexReader + proofIndexMailProjection, [
  /function mailMemoFromEvent\(row,\s*payload\)[\s\S]*?payload\.body \?\? payload\.message \?\? payload\.memo[\s\S]*?!subjectOnlyMailBody\(storedBody\)/,
  /function mailBodyText\(payload\)[\s\S]*?payload\?\.body \?\? payload\?\.message \?\? payload\?\.memo[\s\S]*?!subjectOnlyMailBody\(detail\)/,
]);
expectAll("proof index address mail exposes file kinds for Desktop repair", proofIndexReader, [
  /protocolKind:\s*row\.kind/,
]);
expectAll("proof index address mail recovers sender-only file rows", proofIndexReader, [
  /\{\s*address:\s*row\.sender_address,\s*role:\s*"sender"\s*\}/,
  /knownMailAddress\(payload\.actor\)[\s\S]*?knownMailAddress\(payload\.senderAddress\)[\s\S]*?knownMailAddress\(row\.sender_address\)/,
  /m\.sender_address/,
  /WITH candidate_events AS \([\s\S]*?proof_indexer\.event_participants ep[\s\S]*?ep\.address = ANY\(\$2::text\[\]\)[\s\S]*?UNION[\s\S]*?proof_indexer\.mail_items m[\s\S]*?m\.sender_address = ANY\(\$2::text\[\]\)[\s\S]*?JOIN candidate_mail_events ce/,
]);
expect(
  "proof index address mail has no raw transaction item rendering fallback",
  !/function rawTransactionItemPayload|function transactionOverlayResult|raw_tx->'item'/u.test(
    proofIndexReader,
  ),
);
expect("pending mempool bases must not hardcode public explorer data sources", !/explorerBase|explorerReadBases|mempool\.space/i.test(pendingMempoolBasesSource));
expectAll("transaction hex PSBT reads stay first-party", txHexPayloadSource, [
  /fetchTransactionHexFromBitcoinRpc\(txid,\s*network\)/,
  /fetchTransactionHexFromElectrum\(txid,\s*network\)/,
  /for \(const base of firstPartyAddressReadBases\(network\)\)/,
]);
expect("transaction hex PSBT reads must not call public explorer fallbacks", !/explorerBase|explorerReadBases|fetchTextViaHttps|mempool\.space/i.test(txHexPayloadSource));
expectAll("wallet scoped token reads keep confirmed lifecycle history", server, [
  /function compactTokenSummaryPayload\(payload,\s*tokenScope = ""(?:,\s*options = \{\})?\)[\s\S]*?const walletScopedSummary =[\s\S]*?payload\.walletScoped === true \|\| stats\.walletScoped === true/,
  /const closedListingLimit = walletScopedSummary[\s\S]*?Math\.max\(closedListings\.length,\s*SUMMARY_MARKET_LIMIT\)/,
  /const compactClosedListings = recentClosedTokenListings\([\s\S]*?closedListingLimit[\s\S]*?closedListings:\s*compactClosedListings/,
  /function tokenStateWithPreservedListingRecords\(state,\s*sourceState\)[\s\S]*?const preservedClosedListingIds = new Set\([\s\S]*?sourceState\?\.closedListings[\s\S]*?if \(!preservedClosedListingIds\.has\(listingId\)\)/,
  /async function tokenPayloadWithIndexedWalletOverlay\([\s\S]*?proofIndexWalletTokenOverlayPayload\([\s\S]*?mergeTokenStateItemsByKey\([\s\S]*?transfers/,
  /async function tokenPayloadWithIndexedWalletOverlay\([\s\S]*?const invalidEvents = mergeTokenStateItemsByKey\([\s\S]*?overlay\.invalidEvents[\s\S]*?invalidEvents: invalidEvents\.length/,
  /async function tokenPayloadWithIndexedWalletOverlay\([\s\S]*?sourceTokens = \[\][\s\S]*?walletTokenIds[\s\S]*?const tokens = mergeTokenStateItemsByKey/,
  /async function walletScopedTokenPayload\([\s\S]*?currentProofIndexTokenPayloadForRead\([\s\S]*?tokenPayloadScopedToAddresses[\s\S]*?tokenPayloadWithIndexedWalletOverlay[\s\S]*?tokenPayloadWithIndexedWalletHolders[\s\S]*?tokenPayloadWithWalletActiveListings/,
  /async function walletScopedTokenPayload\([\s\S]*?return await walletScopedTokenSingleFlight\(walletCacheKey,[\s\S]*?cachedWalletScopedTokenPayload\(walletCacheKey\)/,
  /async function walletScopedTokenPayload\([\s\S]*?proofIndexWalletScopedTokenPayloadForRead\([\s\S]*?if \(requireCurrent\) \{[\s\S]*?throw freshWalletIndexUnavailable\(\)[\s\S]*?currentProofIndexTokenPayloadForRead/,
  /async function walletScopedTokenPayload\([\s\S]*?Fresh wallet credit state is temporarily unavailable[\s\S]*?requireCurrent[\s\S]*?authoritativeWallet: true/,
  /async function walletScopedTokenSummaryPayload\([\s\S]*?currentProofIndexTokenPayloadForRead\([\s\S]*?tokenPayloadScopedToAddresses[\s\S]*?tokenPayloadWithIndexedWalletOverlay[\s\S]*?tokenPayloadWithIndexedWalletHolders/,
  /async function indexedWalletClosedListings\([\s\S]*?kind: "token-closed-listings"[\s\S]*?proofIndexEventHistoryPayload/,
  /async function tokenPayloadWithIndexedWalletClosedListings\([\s\S]*?tokenStateWithPreservedListingRecords/,
  /url\.pathname === "\/api\/v1\/token"[\s\S]*?if \(walletScoped\) \{[\s\S]*?walletScopedTokenPayload/,
  /url\.pathname === "\/api\/v1\/token"[\s\S]*?walletScopedTokenPayload\([\s\S]*?allowLastGood: freshRead && serveFreshLastGood[\s\S]*?requireCurrent: freshRead/,
  /url\.pathname === "\/api\/v1\/token-summary"[\s\S]*?const walletScoped =[\s\S]*?walletScopedTokenSummaryPayload/,
]);
expectAll("wallet scoped WORK reads do not publish orphan Q16 price aliases", server, [
  /function tokenPayloadWithReconciledActiveListingCounts\([\s\S]*?if \(isWorkTokenId\(tokenId\)\) \{[\s\S]*?canonicalWorkQ16SummaryUnitPriceDescriptor\([\s\S]*?summary\.lowestAskPricePerTokenExact[\s\S]*?token\?\.lowestAskPricePerTokenExact[\s\S]*?delete next\.lowestAskPricePerToken/,
  /function compactTokenSummaryPayload\([\s\S]*?if \(tokenWorkQ16\) \{[\s\S]*?if \(lastSalePricePerTokenExact\)[\s\S]*?delete next\.lastSalePricePerToken[\s\S]*?if \(lowestAskPricePerTokenExact\)[\s\S]*?delete next\.lowestAskPricePerToken/,
  /function workQ16PayloadWithoutOrphanPriceAliases\([\s\S]*?canonicalWorkQ16SummaryUnitPriceDescriptor\([\s\S]*?delete next\[aliasKey\][\s\S]*?delete next\[exactKey\]/,
  /function walletScopedWorkSupplySubatoms\([\s\S]*?canonicalWorkSubatomsText\([\s\S]*?parseWorkAmountToSubatoms\([\s\S]*?return "0"/,
  /function walletScopedWorkTokenWithQ16Supply\([\s\S]*?canonicalWorkTokenDefinition\(\s*network,\s*WORK_SUBATOM_PROJECTION_MODEL[\s\S]*?confirmedSupplySubatoms[\s\S]*?pendingSupplySubatoms[\s\S]*?precisionModel: WORK_PRECISION_V2_MODEL/,
  /function walletScopedWorkPayloadWithQ16Supply\([\s\S]*?singleWorkEnvelope[\s\S]*?amountStorageModel: WORK_SUBATOM_PROJECTION_MODEL[\s\S]*?confirmedSupplySubatoms: workToken\.confirmedSupplySubatoms[\s\S]*?pendingSupplySubatoms: workToken\.pendingSupplySubatoms/,
  /function walletScopedTokenPayloadFromOverlay\([\s\S]*?return walletScopedWorkPayloadWithQ16Supply\(\{[\s\S]*?confirmedSupply: 0[\s\S]*?pendingSupply: 0[\s\S]*?\}, network, tokenScope\)/,
  /async function walletScopedTokenPayload\([\s\S]*?const authoritativeOverlay =[\s\S]*?walletScopedPayloadUsesAuthoritativeOverlay\(walletPayload\)[\s\S]*?if \(!requireCurrent && !authoritativeOverlay\)[\s\S]*?authoritativeWallet: true/,
  /async function walletScopedTokenPayload\([\s\S]*?const withWalletAuthority = \(payload\) => \{[\s\S]*?walletScopedWorkPayloadWithQ16Supply\([\s\S]*?workQ16PayloadWithoutOrphanPriceAliases\(\s*normalizedPayload,\s*scope,?\s*\)[\s\S]*?walletScopedPayloadUsesAuthoritativeOverlay\(walletPayload\)/,
  /async function walletScopedTokenSummaryPayload\([\s\S]*?const checkedSummary = \(payload\) => \{\s*const summary = compactTokenSummaryPayload\(payload, scope\);\s*assertCanonicalCreditAggregateResponse\(summary, network\);[\s\S]*?if \(!scope \|\| scope === WORK_TOKEN_ID \|\| requireCurrent\) \{\s*return checkedSummary\(\s*await walletScopedTokenPayload\([\s\S]*?allowLastGood: options\.allowLastGood === true[\s\S]*?requireCurrent/,
  /url\.pathname === "\/api\/v1\/token-summary"[\s\S]*?walletScopedTokenSummaryPayload\([\s\S]*?allowLastGood: freshRead && serveFreshLastGood[\s\S]*?requireCurrent: freshRead/,
]);
expectAll("proof index wallet token overlay reads balances and events", proofIndexReader, [
  /export async function proofIndexWalletTokenOverlayPayload\(/,
  /proof_indexer\.credit_balances cb/,
  /const invalidResult = await pool\.query\([\s\S]*?tokenInvalidEventSelectSql\(\)[\s\S]*?ep_wallet_invalid[\s\S]*?invalidEvents/,
  /e\.kind IN \([\s\S]*?'token-transfer'[\s\S]*?'token-sale'[\s\S]*?'token-listing'[\s\S]*?'token-listing-closed'[\s\S]*?\)/,
  /export async function proofIndexTokenMarketSummaryOverlayPayload\(/,
  /proofIndexTokenMarketSummaryOverlayPayload\([\s\S]*?latestProofIndexScanMetadata\(pool,\s*network\)[\s\S]*?scanIndexedThroughBlock[\s\S]*?stats:[\s\S]*?complete:/,
  /export async function proofIndexCreditListingsPayload\([\s\S]*?options\.requireComplete === true[\s\S]*?BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY[\s\S]*?const queryable = options\.transactionClient \?\? pool[\s\S]*?latestProofIndexScanMetadata\(queryable,\s*network\)[\s\S]*?const countResult = await queryable\.query\([\s\S]*?const result = await queryable\.query\([\s\S]*?proof_indexer\.credit_listings[\s\S]*?stats:[\s\S]*?complete:/,
  /e\.kind = ANY\(\$2::text\[\]\)/,
  /"proof-indexer-token-market-summary-overlay"/,
]);
expectAll("wallet token overlays publish canonical token definitions", proofIndexReader, [
  /async function proofIndexTokenDefinitionsByIds\(pool,\s*network,\s*tokenIds\)[\s\S]*?normalizedTokenIds/,
  /FROM proof_indexer\.credit_definitions[\s\S]*?token_id = ANY\(\$2::text\[\]\)/,
  /const tokens = result\.rows[\s\S]*?\.map\(tokenDefinitionFromRow\)[\s\S]*?\.filter\(\(token\) => token\.tokenId\)/,
]);
expectAll("wallet token overlays enforce the holder-to-definition invariant", proofIndexReader, [
  /const definedTokenIds = new Set\(tokens\.map\(\(token\) => token\.tokenId\)\)/,
  /const missingTokenIds = normalizedTokenIds\.filter\([\s\S]*?!definedTokenIds\.has\(tokenId\)/,
  /if \(missingTokenIds\.length > 0\) \{[\s\S]*?throw new Error\([\s\S]*?without canonical definitions/,
]);
expectAll("wallet token overlay definitions cover every returned token-bearing row", indexedWalletTokenOverlaySource, [
  /const tokenBearingItems = \[[\s\S]*?\.\.\.holders,[\s\S]*?\.\.\.transfers,[\s\S]*?\.\.\.sales,[\s\S]*?\.\.\.mergedListings,[\s\S]*?\.\.\.closedListings,[\s\S]*?\]/,
  /proofIndexWalletTokenDefinitions\([\s\S]*?scope,[\s\S]*?tokenBearingItems\.map\(\(item\) => item\?\.tokenId\)/,
  /return \{[\s\S]*?tokens,[\s\S]*?transfers:/,
]);
expectAll("wallet legacy seal recovery is canonical, pre-cutover, and V3-isolated", indexedWalletTokenOverlaySource, [
  /wallet_legacy_work_listing_seals/,
  /normalizedLowerText\(network\) === "livenet"/,
  /canonical_seal_tx\.status = 'confirmed'/,
  /canonical_seal_block\.canonical = true/,
  /e\.status = 'confirmed'/,
  /e\.protocol = 'pwt1'/,
  /canonical_seal_tx\.block_height < \$3/,
  /canonical_input_totals\.input_value_sats[\s\S]*?canonical_output_totals\.output_value_sats[\s\S]*?canonical_miner_fee_sats/,
  /true AS canonical_miner_fee_covered/,
  /ANY\(ARRAY\['pwt-sale-v1','pwt-sale-v2'\]::text\[\]\)/,
  /const payload = eventRowPayload\(row, network\)/,
  /sealTxid: payload\.txid/,
  /walletTokenListingsWithLegacySealEvents\([\s\S]*?listings,[\s\S]*?legacySealEvents/,
]);
expectAll("scoped zero-balance wallet projections retain their canonical definition", proofIndexReader, [
  /async function proofIndexWalletTokenDefinitions\(/,
  /scoped[\s\S]*?proofIndexTokenDefinitionsFromTables\(pool, network, scope\)/,
  /for \(const token of \[\.\.\.itemDefinitions, \.\.\.scopedDefinitions\]\)/,
]);
expectAll("wallet token overlays use indexed exact-address lookups", indexedWalletTokenOverlaySource, [
  /cb\.address = ANY\(\$2::text\[\]\)/,
  /ep_wallet_invalid\.address = ANY\([^)]*::text\[\]\)/,
  /ep\.address = ANY\(\$2::text\[\]\)/,
  /cl\.seller_address = ANY\(\$2::text\[\]\)/,
]);
expectAll("authoritative wallet projections fail closed before row caps can hide spendability", indexedWalletTokenOverlaySource, [
  /walletAuthoritativeRowLimit = 500/,
  /walletAuthoritativeRowLimit \+ 1/,
  /CASE WHEN e\.status = 'pending' THEN 0 ELSE 1 END ASC/,
  /walletProjectionExceedsLimit\([\s\S]*?eventResult\.rows[\s\S]*?"pending"[\s\S]*?throw new Error/,
  /walletProjectionExceedsLimit\([\s\S]*?legacySealResult\.rows[\s\S]*?legacy-seal authoritative limit/,
  /walletProjectionExceedsLimit\([\s\S]*?listingResult\.rows[\s\S]*?throw new Error/,
]);
expect(
  "wallet token overlays must not bypass address indexes with lower expressions",
  !/lower\((?:cb|ep|ep_wallet_invalid|cl)\.(?:address|seller_address)\)/.test(
    indexedWalletTokenOverlaySource,
  ),
);
expectAll("API wallet overlay merge consumes indexed canonical token definitions", walletTokenOverlayMergeSource, [
  /const definitionCandidates = \[[\s\S]*?sourceTokens[\s\S]*?overlay\.tokens/,
  /const tokens = mergeTokenStateItemsByKey\([\s\S]*?definitionCandidates\.filter\(/,
]);
expectAll("wallet balance reads require an exact hashed checkpoint or bounded canonical last-good gate", server, [
  /function walletTokenOverlayHasExactCheckpoint\(overlay\)[\s\S]*?checkpointComplete === true[\s\S]*?Number\.isSafeInteger\(indexedThroughBlock\)[\s\S]*?sourceBlockHash === indexedThroughBlockHash[\s\S]*?snapshotId/,
  /function walletTokenOverlayMatchesPayloadCheckpoint\(payload,\s*overlay\)[\s\S]*?walletTokenOverlayHasExactCheckpoint\(overlay\)[\s\S]*?payloadHeight === overlayHeight[\s\S]*?\^\[0-9a-f\]\{64\}[\s\S]*?payloadHash === overlay\.indexedThroughBlockHash/,
  /function walletTokenOverlayMatchesCanonicalGate\(overlay,\s*gate\)[\s\S]*?gate\?\.atTip !== true[\s\S]*?gate\?\.tipHeight[\s\S]*?canonicalHash === overlayHash[\s\S]*?storedHash === overlayHash/,
  /function walletTokenOverlayMatchesCanonicalIndexedGate\(overlay,\s*gate\)[\s\S]*?walletTokenOverlayHasExactCheckpoint\(overlay\)[\s\S]*?Number\(gate\?\.indexedThroughBlock\) === overlayHeight[\s\S]*?canonicalHash === overlayHash[\s\S]*?storedHash === overlayHash/,
  /function walletTokenOverlayMatchesCanonicalFreshGate\([\s\S]*?walletTokenOverlayMatchesCanonicalGate\(overlay, gate\)[\s\S]*?allowLastGood === true[\s\S]*?canonicalGateCanUseBoundedLastGood\(gate\)[\s\S]*?walletTokenOverlayMatchesCanonicalIndexedGate\(overlay, gate\)/,
  /async function proofIndexWalletScopedTokenPayloadForRead\([\s\S]*?if \(!walletTokenOverlayHasExactCheckpoint\(overlay\)\)[\s\S]*?return null/,
  /async function walletScopedTokenPayload\([\s\S]*?authoritativeWallet:\s*true[\s\S]*?proofIndexWalletScopedTokenPayloadForRead\([\s\S]*?\{\s*allowLastGood,\s*requireCurrent,\s*\.\.\.\(options\.narrowPositionAudit === true && !requireCurrent/,
  /const freshWalletIndexUnavailable = \(\) => \{[\s\S]*?CANONICAL_WALLET_INDEX_UNAVAILABLE[\s\S]*?if \(requireCurrent\) \{[\s\S]*?throw freshWalletIndexUnavailable\(\)/,
  /function walletScopedTokenPayloadFromOverlay\(overlay,\s*network,\s*tokenScope\)[\s\S]*?walletTokenPayloadWithCanonicalDefinitions\([\s\S]*?confirmedTokens:\s*tokens\.filter/,
]);
expectAll("fresh wallet overlays preserve their exact checkpoint proof", walletTokenOverlayMergeSource, [
  /walletTokenOverlayMatchesPayloadCheckpoint\(payload,\s*overlay\)/,
  /checkpointComplete:\s*true/,
  /indexedThroughBlock:\s*overlay\.indexedThroughBlock/,
  /indexedThroughBlockHash:\s*overlay\.indexedThroughBlockHash/,
  /snapshotId:\s*overlay\.snapshotId/,
  /sourceHashes:\s*overlay\.sourceHashes/,
]);
expectAll("marketplace summary and tabs keep confirmed sealed inventory canonical", server + app, [
  /const MARKETPLACE_SUMMARY_FRESH_HARD_CAP_MS = Number\([\s\S]*?12_000/,
  /const MARKETPLACE_SUMMARY_FRESH_WAIT_MS_UNCAPPED = Number\([\s\S]*?const MARKETPLACE_SUMMARY_FRESH_WAIT_MS =[\s\S]*?MARKETPLACE_SUMMARY_FRESH_HARD_CAP_MS > 0[\s\S]*?MARKETPLACE_SUMMARY_FRESH_WAIT_MS_UNCAPPED/,
  /async function marketplaceSummaryFastFallbackPayload\(network,\s*options\s*=\s*\{\}\)[\s\S]*?const cached = await payloadWithFallbackAfterMs\(\s*cachedMarketplaceSummaryPayloadNoRefresh\(network\),\s*null,\s*Math\.min\(2_500,\s*MARKETPLACE_SUMMARY_FRESH_WAIT_MS\)/,
  /async function marketplaceSummaryPayloadWithIndexedMarketOverlay\([\s\S]*?indexedTokenMarketSummaryOverlay\([\s\S]*?tokenPayloadWithCurrentWorkActiveListingPolicy\([\s\S]*?tokenStateWithCanonicalWorkListingBookForMarketplaceSummary\([\s\S]*?compactTokenSummaryPayload\(canonicalTokenState\)/,
  /async function marketplaceSummaryPayloadWithIndexedMarketOverlay\([\s\S]*?const immutableSnapshot =[\s\S]*?options\.fast !== true[\s\S]*?tokenPayloadWithSpendableActiveListings\([\s\S]*?summaryWithDerivedSnapshot\([\s\S]*?"marketplace-token-listing-authority"/,
  /async function indexedTokenMarketSummaryOverlay\([\s\S]*?tokenMarketLifecycleOverlayFromCreditListings\([\s\S]*?proofIndexPayloadCoversConfirmedTip\(/,
  /function tokenMarketLifecycleOverlayFromCreditListings\([\s\S]*?closedListings\.push\([\s\S]*?sales\.push\(/,
  /async function indexedTokenMarketSummaryOverlay\([\s\S]*?proofIndexCreditListingsPayload\(network,\s*tokenScope,\s*\{[\s\S]*?limit: TOKEN_LISTING_LIFECYCLE_MATERIALIZATION_LIMIT/,
  /async function indexedWorkCreditListingStateForSummary\([\s\S]*?proofIndexCreditListingsPayload\(network,\s*WORK_TOKEN_ID,\s*\{[\s\S]*?limit: TOKEN_LISTING_LIFECYCLE_MATERIALIZATION_LIMIT[\s\S]*?requireComplete: true[\s\S]*?proofIndexPayloadCoversConfirmedTip/,
  /async function tokenStateWithCanonicalWorkListingBookForMarketplaceSummary\([\s\S]*?scopedWorkHeight === tokenStateHeight[\s\S]*?tokenStateHasFullerWorkListingBook\(tokenState,\s*scopedWorkState\)[\s\S]*?Rejected smaller same-checkpoint WORK canonical listing book/,
  /const fast = options\.fast === true;[\s\S]*?if \(fast\) \{[\s\S]*?indexedTokenMarketSummaryOverlay\(network\)[\s\S]*?return null;[\s\S]*?tokenStateWithIndexedMarketSummaryOverlay\(/,
  /async function marketplaceSummaryWithCurrentBtcUsd\([\s\S]*?workFloorWithCurrentBtcUsd\(/,
  /function tokenStateWithIndexedMarketSummaryOverlay\([\s\S]*?overlay\.listings[\s\S]*?tokenListingItemKey/,
  /async function workTokenStateForSummaryRead\([\s\S]*?tokenPayloadForRead\([\s\S]*?reconcileListingStatus:\s*fresh[\s\S]*?reconcileSpendable:\s*fresh/,
  /async function tokenSummaryPayload\([\s\S]*?summaryRecoveryAddresses\.length === 0 &&[\s\S]*?scope !== WORK_TOKEN_ID/,
  /async function reconciledLivenetMarketplaceSummaryPayload\([\s\S]*?workTokenStateForSummaryRead\([\s\S]*?tokenStateWithPreservedListingRecords/,
  /const includeAllScopedListings =[\s\S]*?options\.includeAllScopedListings !== false[\s\S]*?const includeAllActiveListings =[\s\S]*?walletScopedSummary \|\| \(Boolean\(scope\) && includeAllScopedListings\)/,
  /openListings: mergedTokenSummaryMetric\([\s\S]*?"openListings"[\s\S]*?preserveExistingTokenMetrics/,
  /function workFloorWithIndexedMarketSummaryOverlay\([\s\S]*?tokenSaleVolumeSats[\s\S]*?marketplaceSaleVolumeSats/,
  /function marketplaceSummaryHasIndexedMarketOverlay\([\s\S]*?proof-indexer-token-market-summary-overlay/,
  /function compactTokenSummaryPayload\([\s\S]*?sealedActiveListingsByKey[\s\S]*?closedTxid[\s\S]*?activeListing\.sealTxid/,
  /function compactTokenSummaryPayload\([\s\S]*?payload\.listingAuthority[\s\S]*?listingAuthority:\s*payload\.listingAuthority/,
  /function tokenSummaryListings\(items,\s*limit = SUMMARY_MARKET_LIMIT\)[\s\S]*?tokenListingHasConfirmedSaleTicketSeal\(listing\)/,
  /const TOKEN_SUMMARY_MARKET_PREVIEW_KEYS = \[[\s\S]*?"recordOrdinal",\s*"refundEligible",\s*"relic",/,
  /const TOKEN_SUMMARY_MARKET_PREVIEW_KEYS = \[[\s\S]*?"closeTransactionBlockHeight"[\s\S]*?"closedBlockHeight"[\s\S]*?"closedBlockIndex"[\s\S]*?"closedByCanonicalOutpointSpend"[\s\S]*?"closedProtocolVout"[\s\S]*?"closedRecordOrdinal"/,
  /function tokenSummaryMarketPreviewRecord\([\s\S]*?TOKEN_SUMMARY_MARKET_PREVIEW_KEYS[\s\S]*?includeNestedListings[\s\S]*?"closedListing",\s*"listing"[\s\S]*?TOKEN_SUMMARY_NESTED_LISTING_PREVIEW_KEYS/,
  /const compactMarketRecords = options\.compactMarketRecords === true[\s\S]*?tokenSummaryMarketPreviewRecord\(record\)[\s\S]*?includeNestedListings:\s*true[\s\S]*?\.map\(compactClosedMarketRecord\)/,
  /const compactInvalidEvents = compactMarketRecords[\s\S]*?TOKEN_SUMMARY_INVALID_EVENT_PREVIEW_KEYS/,
  /const compactListings = tokenSummaryListings\(listings,\s*listingLimit\)[\s\S]*?listings:\s*compactListings/,
  /const indexedAt = newerIso\(\s*ledger\.generatedAt,\s*canonicalTokenState\?\.indexedAt,\s*\)/,
  /async function currentProofIndexMarketplaceSummaryFallbackPayload\([\s\S]*?currentProofIndexSummarySnapshotFallbackPayload\([\s\S]*?"marketplaceSummary"[\s\S]*?"marketplace-summary"[\s\S]*?workFloorWithSummaryMarketOverlay\([\s\S]*?indexedPayload\.workFloor[\s\S]*?marketplaceSummaryPayloadWithIndexedMarketOverlay/,
  /async function marketplaceSummaryFastFallbackPayload\([\s\S]*?currentProofIndexMarketplaceSummaryFallbackPayload\(network,\s*false,\s*\{[\s\S]*?fast:\s*true/,
  /if \(fresh\) \{[\s\S]*?refreshMarketplaceSummaryPayloadCache\(network,\s*true\)[\s\S]*?summaryPayloadHasFiniteNetworkValue\([\s\S]*?"marketplaceSummary"[\s\S]*?refreshed[\s\S]*?return refreshed[\s\S]*?throw freshDataUnavailableError\([\s\S]*?"Fresh marketplace summary is unavailable\."/,
  /url\.pathname === "\/api\/v1\/marketplace-summary"[\s\S]*?const rawMarketplaceSummary = await measureMarketplaceReadPhase\(\s*"snapshot-assembly",\s*\(\) => deduplicatedSummaryRead\(\s*`marketplace-summary:\$\{network\}:\$\{freshRead \? "fresh" : "cached"\}`,[\s\S]*?\(\) => marketplaceSummaryPayload\(network,\s*freshRead\)/,
  /const sealedListings = marketListings\.filter\(\s*tokenListingHasConfirmedSaleTicketSeal,\s*\)/,
  /const unsealedListings = marketListings\.filter\(\s*\(listing\) => !tokenListingHasConfirmedSaleTicketSeal\(listing\),\s*\)/,
  /tokenMarketHistoryRefreshNonce[\s\S]*?fresh:\s*tokenMarketHistoryRefreshNonce > 0/,
]);
expectAll("credit-listing lifecycle capacity is named, observable, and fail-closed", server, [
  /const TOKEN_LISTING_LIFECYCLE_MATERIALIZATION_LIMIT = 5_000/,
  /const TOKEN_LISTING_LIFECYCLE_WARNING_THRESHOLD = Math\.ceil\([\s\S]*?TOKEN_LISTING_LIFECYCLE_MATERIALIZATION_LIMIT \* 0\.8/,
  /function tokenListingLifecycleCapacityStats\([\s\S]*?lifecycleCapacityCount:[\s\S]*?lifecycleCapacityHeadroom:[\s\S]*?lifecycleCapacityLimit:[\s\S]*?lifecycleCapacityStatus:[\s\S]*?lifecycleCapacityWarningThreshold:/,
  /function logTokenListingLifecycleCapacity\([\s\S]*?lifecycleCapacityStatus === "exhausted"[\s\S]*?console\.error\([\s\S]*?lifecycleCapacityStatus === "warning"[\s\S]*?console\.warn\(/,
  /function tokenMarketLifecycleOverlayFromCreditListings\([\s\S]*?lifecycleCapacityCount > capacity\.lifecycleCapacityLimit[\s\S]*?stats: \{[\s\S]*?\.\.\.capacity/,
  /async function indexedTokenMarketSummaryOverlay\([\s\S]*?payload\.stats = \{[\s\S]*?\.\.\.lifecycleCapacity,[\s\S]*?lifecycleTotalCount:/,
  /async function completeTokenListingRelationalRead\([\s\S]*?limit: TOKEN_LISTING_LIFECYCLE_MATERIALIZATION_LIMIT[\s\S]*?requireComplete: true/,
  /async function completeTokenListingHistoryPayload\([\s\S]*?await completeTokenListingRelationalRead\([\s\S]*?declaredTotal > TOKEN_LISTING_LIFECYCLE_MATERIALIZATION_LIMIT[\s\S]*?tokenListingHistoryUnavailable\(/,
]);
expectAll(
  "empty livenet token-listing books retain exact stable Core evidence",
  strictCoreTokenListingReconciliationSource,
  [
    /const candidates = inputListings\.filter\(requiresProof\)[\s\S]*?if \(network !== "livenet"\)/,
    /getblockchaininfo[\s\S]*?exactCoreTipFromBlockchainInfo/,
    /const maximumTipAttempts = suppliedCheckpoint \? 1 : 3[\s\S]*?const finalTipRequired =[\s\S]*?options\.verifyFinalTip !== false \|\| tipChangedEntries\.length > 0[\s\S]*?finalTip\.height !== initialTip\.height[\s\S]*?finalTip\.blockHash !== initialTip\.blockHash[\s\S]*?options\.verifyFinalTip !== false && exactTipChanged/,
    /checkedOutpointsSha256: registryAuditProjectionSha256\(evidenceRows\)[\s\S]*?checkpoint: \{ \.\.\.initialTip \}/,
  ],
);
expect(
  "empty livenet token-listing books must not bypass the Core checkpoint fence",
  !/network !== "livenet"\s*\|\|\s*candidates\.length === 0/u.test(
    strictCoreTokenListingReconciliationSource,
  ),
);
expect(
  "complete credit-listing lifecycle reads do not use a magic 5000-row limit",
  !/proofIndexCreditListingsPayload\([\s\S]{0,180}limit:\s*5000/.test(server),
);
expect(
  "marketplace summary must not serve stale proof-index summary snapshots before reconciliation",
  !/proofIndexSnapshotPayload\(\s*network,\s*"marketplaceSummary"/.test(server),
);
expect(
  "summary proof-index snapshots use a dedicated lookback window",
  /const SUMMARY_SNAPSHOT_LOOKBACK_LIMIT = 5_000/.test(proofIndexReader),
);
expectAll(
  "canonical summary candidate reads use the order-matched partial index contract",
  proofIndexerSchema,
  [
    /CREATE INDEX IF NOT EXISTS ledger_snapshots_summary_latest_idx[\s\S]*?ON proof_indexer\.ledger_snapshots \([\s\S]*?network,[\s\S]*?indexed_through_block DESC NULLS LAST,[\s\S]*?generated_at DESC[\s\S]*?\)[\s\S]*?WHERE payload \? 'summaryPayloads'/,
  ],
);
expectAll("snapshot-bound Log reads use the embedded Log summary timestamp", proofIndexReader, [
  /async function ledgerSnapshotMetadata[\s\S]*?payload->'summaryPayloads'->'logSummary'->>'indexedAt'[\s\S]*?AS log_summary_indexed_at/,
  /function pendingLogSnapshotTimeSql\([\s\S]*?COALESCE\(e\.event_time, e\.created_at\) <= \$\{snapshotTimeParam\}::timestamptz[\s\S]*?pending_tx\.first_seen_at[\s\S]*?pending_tx\.network = e\.network[\s\S]*?pending_tx\.txid = e\.txid[\s\S]*?e\.created_at[\s\S]*?e\.event_time[\s\S]*?<= \$\{snapshotTimeParam\}::timestamptz/,
  /async function proofIndexCanonicalActivityPayload[\s\S]*?const snapshotLogIndexedAt = boundSnapshot\?\.log_summary_indexed_at[\s\S]*?Date\.parse\(snapshotLogIndexedAt\)[\s\S]*?boundSnapshot\?\.generated_at/,
  /async function proofIndexLogHistoryPayload[\s\S]*?const snapshotLogIndexedAt = snapshot\.log_summary_indexed_at[\s\S]*?Date\.parse\(snapshotLogIndexedAt\)[\s\S]*?snapshot\.generated_at/,
  /async function proofIndexCanonicalActivityPayload[\s\S]*?pendingLogSnapshotTimeSql\(snapshotTimeParam\)/,
]);
expectAll(
  "canonical token-state candidate reads retain their order-matched partial index contract",
  proofIndexerSchema,
  [
    /CREATE INDEX IF NOT EXISTS ledger_snapshots_token_state_latest_idx[\s\S]*?ON proof_indexer\.ledger_snapshots \([\s\S]*?network,[\s\S]*?indexed_through_block DESC NULLS LAST,[\s\S]*?generated_at DESC[\s\S]*?\)[\s\S]*?WHERE payload \? 'tokenStatePayloads'/,
  ],
);
expectAll(
  "Q16 readiness summary reads use the order-matched compact-state partial index contract",
  proofIndexerSchema,
  [
    /CREATE INDEX IF NOT EXISTS ledger_snapshots_work_q16_summary_latest_idx[\s\S]*?ON proof_indexer\.ledger_snapshots \([\s\S]*?network,[\s\S]*?indexed_through_block DESC NULLS LAST,[\s\S]*?generated_at DESC[\s\S]*?\)[\s\S]*?WHERE payload \? 'workSufficientState'[\s\S]*?AND NOT \(payload \? 'tokenStatePayloads'\)/,
  ],
);
expectAll(
  "Q16 readiness reader predicate implies its partial index",
  canonicalQ16SummarySnapshotSqlEligibilitySource,
  [
    /AND \$\{alias\}\.payload \? 'workSufficientState'/,
    /AND NOT \(\$\{alias\}\.payload \? 'tokenStatePayloads'\)/,
  ],
);
expectAll(
  "Q16 migration audit applies the shared predicate in index order",
  workPrecisionV2MigrationReadinessFullAuditSource,
  [
    /canonicalQ16SummarySnapshotSqlEligibility\("snapshot"\)/,
    /AND \$\{q16SummaryEligibility\}/,
    /ORDER BY snapshot\.indexed_through_block DESC NULLS LAST,\s*snapshot\.generated_at DESC[\s\S]*?LIMIT 1/,
  ],
);
expectAll(
  "worker Q16 replay audit implies the same partial index in index order",
  workerWorkPrecisionReplayReadySource,
  [
    /snapshot\.payload \? 'workSufficientState'/,
    /NOT \(snapshot\.payload \? 'tokenStatePayloads'\)/,
    /ORDER BY snapshot\.indexed_through_block DESC NULLS LAST,\s*snapshot\.generated_at DESC[\s\S]*?LIMIT 1/,
  ],
);
expectAll(
  "worker canonical summary reuse constrains and orders the partial-index candidate set",
  storedEligibleCanonicalSummarySnapshotPayloadSource,
  [
    /WHERE network = \$1[\s\S]*?AND payload \? 'summaryPayloads'/,
    /AND source_hashes \? 'canonicalSummary'/,
    /ORDER BY indexed_through_block DESC NULLS LAST,\s*generated_at DESC[\s\S]*?LIMIT 1/,
  ],
);
expectAll(
  "AMO exact-tip replay readiness coalesces reads and binds immutable seed evidence",
  proofIndexReader,
  [
    /const workAmoReplayReadinessInFlight = new Map\(\)/,
    /const workAmoReplayReadinessReadyCache = new Map\(\)/,
    /function workAmoReplayReadinessRequest\([\s\S]*?Object\.freeze\(\{ \.\.\.options \}\)[\s\S]*?requestOptions\.force === true[\s\S]*?requestOptions\.singleFlightBypass === true/,
    /function exactCheckpointSingleFlight\([\s\S]*?inFlight\.set\(key, pending\)[\s\S]*?finally[\s\S]*?inFlight\.delete\(key\)/,
    /function deepFreezeReadinessSnapshot\([\s\S]*?Object\.values\(value\)[\s\S]*?Object\.freeze\(value\)/,
    /function rememberExactCheckpointReadiness\([\s\S]*?maxEntries = 2[\s\S]*?cache\.delete\(oldestKey\)/,
    /function exactCheckpointReadinessWithCache\([\s\S]*?readyCache\.get\(checkpointKey\)[\s\S]*?exactCheckpointSingleFlight\([\s\S]*?workAmoReplayReadinessResultIsExactPositive\([\s\S]*?deepFreezeReadinessSnapshot\(\{ \.\.\.result \}\)[\s\S]*?rememberExactCheckpointReadiness\(/,
    /proofIndexWorkAmoReplayReadiness\([\s\S]*?workAmoReplayReadinessRequest\(network, options\)[\s\S]*?exactCheckpointReadinessWithCache\([\s\S]*?singleFlightBypass[\s\S]*?readyCache: workAmoReplayReadinessReadyCache/,
    /FROM proof_indexer\.ledger_snapshots seed_evidence[\s\S]*?WHERE seed_evidence\.network = \$1[\s\S]*?seed_evidence\.payload->>'model' = \$12/,
    /FROM proof_indexer\.blocks seed_block[\s\S]*?seed_block\.height = \$2[\s\S]*?lower\(seed_block\.block_hash\) = \$6[\s\S]*?seed_block\.canonical = true/,
    /FROM proof_indexer\.work_amo_block_transitions activation[\s\S]*?activation\.block_height = \$5[\s\S]*?activation\.model = \$7/,
    /validatedWorkAmoV5HMinusOneSeedEvidence\(payload\)/,
    /independentSeed\.source ===\s*"pinned-h-minus-one-seed-evidence"/,
    /WORK_AMO_V5_H_MINUS_ONE_CANONICAL_SUMMARY_SNAPSHOT_ID/,
    /closing_snapshot\.source_hashes \? 'canonicalSummary'[\s\S]*?closing_snapshot\.payload \? 'summaryPayloads'/,
  ],
);
expectAll("summary proof-index snapshots prefer latest summary scan rows before historical fallback", proofIndexSnapshotPayloadSource, [
  /\(summary_parts\."summaryPayloads"->\$2\)\$\{componentSuffix\} AS summary_payload[\s\S]*?FROM proof_indexer\.ledger_snapshots snapshot[\s\S]*?CROSS JOIN LATERAL \([\s\S]*?snapshot\.payload->'workSufficientState' AS "workSufficientState",\s*snapshot\.payload->'summaryPayloads' AS "summaryPayloads",\s*snapshot\.payload->'totals' AS "totals"\s*OFFSET 0\s*\) AS summary_parts[\s\S]*?WHERE network = \$1[\s\S]*?AND \$\{latestSummaryEligibility\}[\s\S]*?payload \? 'summaryPayloads'[\s\S]*?summary_parts\."summaryPayloads" \? \$2[\s\S]*?ORDER BY indexed_through_block DESC NULLS LAST,\s*generated_at DESC[\s\S]*?LIMIT 1/,
  /if \(!snapshot\) \{[\s\S]*?WITH recent AS \([\s\S]*?summary_parts\."summaryPayloads" AS summary_payloads[\s\S]*?FROM proof_indexer\.ledger_snapshots snapshot[\s\S]*?CROSS JOIN LATERAL \([\s\S]*?snapshot\.payload->'workSufficientState' AS "workSufficientState",\s*snapshot\.payload->'summaryPayloads' AS "summaryPayloads",\s*snapshot\.payload->'totals' AS "totals"\s*OFFSET 0\s*\) AS summary_parts[\s\S]*?WHERE network = \$1[\s\S]*?AND \$\{latestSummaryEligibility\}[\s\S]*?AND payload \? 'summaryPayloads'[\s\S]*?ORDER BY generated_at DESC[\s\S]*?LIMIT \$\{SUMMARY_SNAPSHOT_LOOKBACK_LIMIT\}[\s\S]*?\(summary_payloads->\$2\)\$\{componentSuffix\} AS summary_payload[\s\S]*?FROM recent[\s\S]*?WHERE payload \? 'summaryPayloads'[\s\S]*?AND summary_payloads \? \$2[\s\S]*?ORDER BY generated_at DESC[\s\S]*?LIMIT 1/,
]);
expectAll(
  "pending Q16 tip races return control to the outer canonical retry",
  pendingWorkStageRequestSource + workerRunCycleSource,
  [
    /readJson\([\s\S]*?retries:\s*PENDING_ONLY_BACKFILL\s*\?\s*0\s*:\s*REQUEST_RETRIES/,
    /assertWorkerPendingCheckpointCoversCoreTip\([\s\S]*?runBackfillPhase\(backfillPhases\[1\]\)/,
    /const coreTipAdvance = workerCoreTipAdvanceFromError\(error\)[\s\S]*?state: "canonical-tip-deferred"[\s\S]*?workerSleep\(runtime, retryDelayMs\)/,
  ],
);
expectAll(
  "hot worker publishes confirmed canonical summaries before bounded best-effort pending work",
  workerBackfillPhasePlanSource +
    workerRunCycleSource +
    proofIndexerBackfill +
    proofIndexerWorkerService,
  [
    /sourceLabels: \["block-scan"\][\s\S]*?storeCanonicalSummarySnapshot: String\([\s\S]*?storeCanonicalSummarySnapshot \?\? ""[\s\S]*?\)/,
    /kind: "best-effort-pending"[\s\S]*?sourceLabels: \["mempool-scan"\][\s\S]*?storeCanonicalSummarySnapshot: "0"/,
    /runCanonicalBeforePending\([\s\S]*?runBackfillPhase\(backfillPhases\[0\]\)[\s\S]*?publishCanonicalSummaryAtConfirmedCheckpoint\(\)[\s\S]*?runBackfillPhase\(backfillPhases\[1\]\)/,
    /POW_INDEX_BACKFILL_CANONICAL_SUMMARY_REQUIRED_HASH:[\s\S]*?POW_INDEX_BACKFILL_CANONICAL_SUMMARY_REQUIRED_HEIGHT:/,
    /POW_INDEX_BACKFILL_SOURCES: "canonical-summary"[\s\S]*?POW_INDEX_BACKFILL_STORE_CANONICAL_SUMMARY_SNAPSHOT: "1"/,
    /canonicalSummaryRequiredCheckpointFromEnv\([\s\S]*?POW_INDEX_BACKFILL_CANONICAL_SUMMARY_REQUIRED_HEIGHT[\s\S]*?POW_INDEX_BACKFILL_CANONICAL_SUMMARY_REQUIRED_HASH/,
    /POW_INDEX_BACKFILL_PENDING_ONLY:[\s\S]*?POW_INDEX_BACKFILL_PENDING_CHILD_TIMEOUT_MS:[\s\S]*?runBestEffortPendingBackfill\(/,
    /const PENDING_ONLY_BACKFILL = pendingOnlyBackfillMode\([\s\S]*?if \(PENDING_ONLY_BACKFILL\) \{[\s\S]*?runPendingOnlyBackfillPass\(client, SOURCES\)[\s\S]*?postSourceMaintenance: false/,
    /const MEMPOOL_SCAN_BUDGET_MS = Math\.min\([\s\S]*?POW_INDEX_MEMPOOL_SCAN_BUDGET_MS \?\? 15_000/,
    /const PENDING_ONLY_VERIFIER_MAX_MS = 30_000[\s\S]*?const PENDING_ONLY_PERSISTENCE_HEADROOM_MS = 9_000/,
    /mempoolScanTimeBudgetReached\(startedAtMs,\s*scanned\)[\s\S]*?stopReason = "time-budget"/,
    /pendingExtendedVerifierTimeoutMs\(\)[\s\S]*?pendingVerifierTimeoutMs: extendedPendingVerifierTimeoutMs/,
    /^Environment=POW_INDEX_MEMPOOL_SCAN_BUDGET_MS=30000$/m,
    /POW_INDEX_MEMPOOL_SCAN_MAX_PROTOCOL_TXIDS:[\s\S]*?"250"/,
    /POW_INDEX_MEMPOOL_SCAN_BUDGET_MS:[\s\S]*?String\(9 \* 60_000\)/,
    /^Environment=POW_INDEX_WORKER_PENDING_BACKFILL_TIMEOUT_MS=600000$/m,
  ],
);
expectAll("generic payload snapshots select the latest matching payload without a finite lookback", ledgerSnapshotWithPayloadSource, [
  /FROM proof_indexer\.ledger_snapshots[\s\S]*?WHERE network = \$1[\s\S]*?AND payload \? \$2[\s\S]*?ORDER BY generated_at DESC[\s\S]*?LIMIT 1/,
]);
expect(
  "payload-bearing snapshot lookup must not hide old derived payloads behind a recent-row window",
  !/WITH recent AS|LEDGER_SNAPSHOT_PAYLOAD_LOOKBACK_LIMIT/.test(
    ledgerSnapshotWithPayloadSource,
  ),
);
expect(
  "summary proof-index snapshot age must be validated by API coverage, not DB wall-clock freshness",
  !/snapshotPayloadFresh/.test(proofIndexSnapshotPayloadSource),
);
expect(
  "summary proof-index snapshots must not be hidden by the generic recent window",
  !/LIMIT \$\{LEDGER_SNAPSHOT_RECENT_READ_LIMIT\}/.test(
    proofIndexSnapshotPayloadSource,
  ),
);
expectAll("summary proof-index reads reject stale snapshot ids", server, [
  /function payloadSnapshotMatchesLedger\(payload,\s*ledger\)[\s\S]*?payloadSnapshotId\(payload\)[\s\S]*?payloadSnapshotId\(ledger\)/,
  /async function currentProofIndexSummarySnapshotPayload\(\s*network,\s*key,\s*label,\s*options = \{\},\s*\)[\s\S]*?existingCurrentCanonicalLedgerPayloadWithinMs\([\s\S]*?`canonical snapshot check for \$\{label\}`[\s\S]*?summaryKeyRequiresCanonicalLedger\(network,\s*key\)[\s\S]*?options\.allowWithoutCanonicalLedger !== true[\s\S]*?!payloadSnapshotMatchesLedger\(indexedPayload,\s*ledger\)/,
  /async function currentProofIndexSummarySnapshotFallbackPayload\([\s\S]*?allowWithoutCanonicalLedger:\s*true[\s\S]*?refreshCanonicalLedgerPayloadInBackground\(network,\s*true\)/,
  /async function currentProofIndexWorkFloorFallbackPayload\([\s\S]*?currentProofIndexSummarySnapshotFallbackPayload\([\s\S]*?"workSummary"[\s\S]*?workFloorWithSummaryMarketOverlay\([\s\S]*?currentProofIndexSummarySnapshotFallbackPayload\([\s\S]*?"growthSummary"/,
  /url\.pathname === "\/api\/v1\/work-floor"[\s\S]*?workFloorResponsePayload\(network,\s*freshRead\)/,
  /async function workFloorResponsePayload\(network,\s*fresh\s*=\s*false\)[\s\S]*?deduplicatedSummaryRead\([\s\S]*?withWorkMarketplaceV4Metadata\([\s\S]*?summaryPayloadWithCanonicalProvenance\([\s\S]*?cachedWorkFloorPayload\(network,\s*fresh\),\s*network,\s*fresh,\s*"work-floor"/,
  /url\.pathname === "\/api\/v1\/work-summary"[\s\S]*?currentProofIndexSummarySnapshotPayload\([\s\S]*?"workSummary"[\s\S]*?"work-summary"/,
  /url\.pathname === "\/api\/v1\/growth-summary"[\s\S]*?currentProofIndexSummarySnapshotPayload\([\s\S]*?"growthSummary"[\s\S]*?"growth-summary"/,
  /async function cachedMarketplaceSummaryPayloadNoRefresh\(network\)[\s\S]*?existingCanonicalLedgerPayload\(network\)[\s\S]*?payloadSnapshotMatchesLedger\(cachedPayload,\s*ledger\)[\s\S]*?payloadSnapshotMatchesLedger\(persistedPayload,\s*ledger\)/,
]);
expect(
  "work-floor route must stay mediated by the checked cached payload helper",
  !/currentProofIndexSummarySnapshotPayload/.test(workFloorRouteSource),
);
expectAll("WORK floor display is an explicit checked read with no readiness metadata", server, [
  /const workFloorDisplayRead = !freshRead && url\.pathname === "\/api\/v1\/work-floor" && url\.searchParams\.get\("view"\) === "display"/,
  /workFloorDisplayRead\s*\? await workFloorDisplayResponsePayload\(network\)\s*: await workFloorResponsePayload\(network, freshRead\)/,
  /async function workFloorDisplayResponsePayload\(network\)\s*\{[\s\S]*?summaryPayloadWithCanonicalProvenance\([\s\S]*?cachedWorkFloorPayload\(network, false\), network, true, "work-floor"[\s\S]*?workFloorWithoutWriteStatus\(quote\)[\s\S]*?view: "display"/,
]);
expect(
  "work-floor fallback must not use raw proof-index value summaries",
  !/async function currentProofIndexWorkFloorFallbackPayload\([\s\S]*?proofIndexValueSummaryPayload/.test(server),
);
expectAll("legacy request fallback deltas keep nested WORK/Growth coverage aligned", server, [
  /function workFloorWithProofIndexEventDelta\([\s\S]*?Number\(deltaPayload\.indexedThroughBlock\)[\s\S]*?const coveredWorkFloor[\s\S]*?if \(numericValue\(deltaPayload\?\.totalSats\) <= 0\) \{[\s\S]*?return coveredWorkFloor/,
  /function growthSummaryWithProofIndexEventDelta\([\s\S]*?const coveredWorkFloor[\s\S]*?workFloorWithProofIndexEventDelta\(growthSummary\.workFloor,\s*deltaPayload\)[\s\S]*?const coveredGrowthSummary[\s\S]*?workFloor: coveredWorkFloor[\s\S]*?return coveredWorkFloor[\s\S]*?growthSummaryWithCanonicalWorkFloor\(coveredGrowthSummary,\s*coveredWorkFloor\)/,
  /async function proofIndexSummaryPayloadWithValueEventDelta\([\s\S]*?key === "workSummary"[\s\S]*?workFloorWithProofIndexEventDelta\(payload\.floor,\s*deltaPayload\)[\s\S]*?key === "growthSummary"[\s\S]*?growthSummaryWithProofIndexEventDelta\(payload,\s*deltaPayload\)[\s\S]*?key === "marketplaceSummary"[\s\S]*?workFloorWithProofIndexEventDelta\([\s\S]*?payload\.workFloor/,
]);
expectAll("fresh token history can use checked proof-index snapshots", tokenHistoryRouteSource, [
  /const proofIndexTokenHistoryEligibility =[\s\S]*?proofIndexTokenHistoryReadEligibility\(/,
  /const freshProofIndexTokenHistoryRead =[\s\S]*?freshRead[\s\S]*?!exactProofIndexHistoryRead[\s\S]*?!proofIndexMintHistoryRead[\s\S]*?proofIndexTokenHistoryEligibility\.eligible/,
  /\(!freshRead \|\|[\s\S]*?exactProofIndexHistoryRead \|\|[\s\S]*?proofIndexMintHistoryRead \|\|[\s\S]*?freshProofIndexTokenHistoryRead\)/,
  /proofIndexPayloadCoversConfirmedTip\([\s\S]*?canonicalValuePayload[\s\S]*?`token-history:\$\{tokenScope \|\| "all"\}:\$\{historyKind\}`/,
  /freshProofIndexTokenHistoryRead[\s\S]*?\? FRESH_READ_CACHE_CONTROL[\s\S]*?: TOKEN_READ_CACHE_CONTROL/,
]);
expectAll("token history pages carry embedded payload coverage instead of outer snapshot height", proofIndexReader, [
  /function embeddedHistoryIndexedThroughBlock\([\s\S]*?storedPayload\.indexedThroughBlock[\s\S]*?storedPayload\.stats\?\.indexedThroughBlock[\s\S]*?indexedThroughBlockFromItems\(storedPayload\.items\)/,
  /function historyPageFromStoredPayload\([\s\S]*?indexedThroughBlockFromItems\(filtered\) \?\? 0[\s\S]*?embeddedHistoryIndexedThroughBlock\(storedPayload\)/,
  /function tokenHistoryPageFromSnapshot\([\s\S]*?indexedThroughBlockFromItems\(filtered\) \?\? 0[\s\S]*?embeddedHistoryIndexedThroughBlock\(source\.payload\)/,
]);
expect(
  "outer ledger snapshot height must not be promoted into embedded token-history coverage",
  !/rowNumber\(snapshot,\s*"indexed_through_block"\)/.test(
    storedHistoryPageSource + snapshotTokenHistoryPageSource,
  ),
);
expect(
  "block-scan checkpoints must not relabel an older history payload as current",
  /void coverage;[\s\S]*?return page/.test(tokenHistoryCoverageProjectionSource) &&
    !/indexedThroughBlock|mergedSourceLabel|proof-indexer-scan-coverage/.test(
      tokenHistoryCoverageProjectionSource,
    ),
);
expectAll("unpinned transfer history reads the current event and participant tables", proofIndexReader, [
  /async function currentTokenTransferHistoryPage\(/,
  /e\.valid = true/,
  /e\.kind = 'token-transfer'/,
  /COALESCE\(t\.status, e\.status\) IN \('confirmed', 'pending'\)/,
  /FROM proof_indexer\.event_participants epq[\s\S]*?lower\(epq\.address\) LIKE/,
  /eligibility\.kind === "transfers"[\s\S]*?!eligibility\.pagination\.snapshotId[\s\S]*?return currentTokenTransferHistoryPage\(/,
]);
expectAll("exact WORK transfer reads recover when a requested tx is absent or incomplete", exactTransferRecoverySource, [
  /const txids = new Set\(recoveryTxidsFromSearchParams\(searchParams\)\)/,
  /const itemsByTxid = new Map\(/,
  /return \[\.\.\.txids\]\.some\(\(requestedTxid\) =>/,
  /const item = itemsByTxid\.get\(requestedTxid\)[\s\S]*?if \(!item\) \{[\s\S]*?return true/,
  /!isValidBitcoinAddress\(item\?\.senderAddress, network\)[\s\S]*?!isValidBitcoinAddress\(item\?\.recipientAddress, network\)/,
]);
expectAll("targeted WORK participant repair fails closed on missing or unverifiable txids", repairWorkParticipantsSource, [
  /const explicit = REPAIR_WORK_PARTICIPANTS_TXIDS\.length > 0/,
  /const missingRequested = REPAIR_WORK_PARTICIPANTS_TXIDS\.filter\([\s\S]*?!rowsByTxid\.has\(txid\)/,
  /if \(missingRequested\.length > 0\) \{[\s\S]*?throw new Error\([\s\S]*?confirmed valid event row is missing/,
  /const tx = await rawTransactionFromCore\(txid\)[\s\S]*?Number\(tx\.confirmations\) <= 0[\s\S]*?transaction is not confirmed in Bitcoin Core/,
  /await client\.query\("BEGIN"\)[\s\S]*?await client\.query\("COMMIT"\)[\s\S]*?await client\.query\("ROLLBACK"\)/,
  /if \(failures\.length > 0\) \{[\s\S]*?throw new Error\([\s\S]*?WORK participant repair failed/,
]);
expectAll("canonical replay preserves readable legacy pwid1:r registrations", proofIndexerBackfill, [
  /action === "r" \|\| action === "r2"[\s\S]*?"id-register"/,
  /action === "r" \? parts\[2\] : decodeBase64UrlText\(parts\[2\]\)/,
  /if \(action === "r" \|\| action === "r2"\)[\s\S]*?ownerAddress[\s\S]*?receiveAddress/,
]);
expectAll("targeted canonical ID repair replaces aliases and rebuilds projections", canonicalIdRepairSource + proofIndexerBackfill, [
  /rawTransactionFromCore\(txid\)[\s\S]*?Number\(raw\?\.confirmations\) <= 0/,
  /bitcoinRpc\("getblock", \[blockHash, 2\]\)[\s\S]*?assertCanonicalBlockEnvelope/,
  /protocolMessagesFromTx\(hydrated\)\.filter\([\s\S]*?message\?\.prefix === "pwid1:"/,
  /must include its registration transaction/,
  /DELETE FROM proof_indexer\.events[\s\S]*?protocol = 'pwid1'/,
  /DELETE FROM proof_indexer\.id_records/,
  /preparedProtocolItemsForTx\([\s\S]*?entry\?\.item\?\.valid === false/,
  /persistCanonicalRawTransaction\([\s\S]*?persistPreparedProtocolItems/,
  /invalidEvents !== 0/,
  /--repair-id-txids requires POW_INDEX_REPAIR_ID_TXIDS/,
]);
expectAll("closed token listings preserve and repair canonical seal metadata", proofIndexerBackfill + proofIndexReader, [
  /seal_txid = COALESCE\(NULLIF\(EXCLUDED\.seal_txid, ''\), proof_indexer\.credit_listings\.seal_txid\)/,
  /payload =[\s\S]*?proof_indexer\.credit_listings\.payload[\s\S]*?EXCLUDED\.payload[\s\S]*?'actionAuthorization'[\s\S]*?'listingFrozenTerms'/,
  /async function repairConfirmedListingSealMetadata\([\s\S]*?kind = 'token-listing-sealed'[\s\S]*?UPDATE proof_indexer\.credit_listings[\s\S]*?'sealConfirmed', true[\s\S]*?'sealTxid', seals\.seal_txid/,
  /results\.push\(await repairConfirmedListingSealMetadata\(client\)\)/,
  /function tokenClosedListingFromEventPayload\(payload\)[\s\S]*?payload\?\.closedAt[\s\S]*?saleAuthorization: objectRecord\(payload\?\.saleAuthorization\)[\s\S]*?sealConfirmed:[\s\S]*?sealTxid:/,
  /const sales = canonicalTokenSalesWithListingEnrichment\(\s*marketEvents\.sales,\s*listingProjection\.sales,\s*network,\s*\)/,
  /const closedListings = uniqueTokenItems\([\s\S]*?marketEvents\.closedListings[\s\S]*?listingProjection\.closedListings[\s\S]*?mergeCanonicalTokenClosedListingRecord/,
  /function mergeCanonicalTokenClosedListingRecord\([\s\S]*?closedAt: current\.closedAt \?\? incoming\.closedAt[\s\S]*?createdAt: current\.createdAt \?\? incoming\.createdAt/,
]);
expectAll("unpinned ID history reads current records and event projections", proofIndexReader, [
  /async function currentRegistryEventHistoryPage\(/,
  /e\.kind = ANY\(\$2::text\[\]\)/,
  /e\.valid = true/,
  /COALESCE\(t\.status, e\.status\) IN \('confirmed', 'pending'\)/,
  /FROM proof_indexer\.event_participants epq[\s\S]*?lower\(epq\.address\) LIKE/,
  /async function currentRegistryRecordsHistoryPage\([\s\S]*?confirmedIdRecordsFromCurrentTables\(/,
  /async function currentRegistryLifecycleHistoryPage\([\s\S]*?currentProofIndexRegistryPayload\([\s\S]*?historyPageFromStoredPayload\(/,
  /if \(!eligibility\.pagination\.snapshotId\)[\s\S]*?currentRegistryLifecycleHistoryPage\(/,
]);
expectAll("wallet token listing refresh preserves bounded spendable local pending marketplace rows", app, [
  /const TOKEN_LOCAL_PENDING_LISTING_TTL_MS = 30 \* 60_000/,
  /function tokenListingShouldSurviveRefresh\(listing:\s*PowTokenListing\)[\s\S]*?tokenListingHasPendingSaleTicketSeal\(listing\)[\s\S]*?tokenListingHasSpendableSaleTicketAnchor\(listing\)[\s\S]*?TOKEN_LOCAL_PENDING_LISTING_TTL_MS/,
  /function tokenListingsWithPreservedLocalPending\([\s\S]*?tokenListingShouldSurviveRefresh\(listing\)[\s\S]*?mergeTokenListingsById\(incoming,\s*preserved\)/,
  /function replaceTokenListingsForOwnerScope\([\s\S]*?tokenListingShouldSurviveRefresh\(listing\)/,
  /function applyTokenState\([\s\S]*?preserveListings = true[\s\S]*?tokenListingsWithPreservedLocalPending\([\s\S]*?current\.listings[\s\S]*?applyPendingTokenListingSeals\(state\.listings\)[\s\S]*?state\.closedListings[\s\S]*?setTokenListings\(accepted\.listings\)/,
]);
expectAll("current ledger reads reject non-OK summary snapshot fallback rows", server + proofIndexerBackfill, [
  /status:\s*"summary-snapshot-fallback"/,
  /ok:\s*false/,
  /function ledgerPayloadHasCurrentChecks\(payload\)[\s\S]*?payload\?\.consistency\?\.status !== "summary-snapshot-fallback"[\s\S]*?checkNames\.has\("work-amo-v5-legacy-bootstrap-carry-proven"\)[\s\S]*?checkNames\.has\("ledger-covers-node-tip"\)/,
]);
expectAll("DB mail reads use indexed address matching and self-send folders", proofIndexReader, [
  /function addressMailRowPayloads\(row,\s*address,\s*network\)/,
  /WITH candidate_events AS \([\s\S]*?proof_indexer\.event_participants ep[\s\S]*?ep\.address = ANY\(\$2::text\[\]\)/,
  /JOIN proof_indexer\.mail_items m[\s\S]*?m\.network = e\.network[\s\S]*?m\.txid = e\.txid/,
  /e\.status IN \('pending', 'confirmed', 'dropped', 'orphaned'\)/,
  /const confirmed = row\.status === "confirmed"/,
  /const deliveryStatus = row\.status === "orphaned" \? "dropped" : row\.status/,
  /const targetIsRecipient =[\s\S]*?\["recipient",\s*"receiver",\s*"counterparty"\]/,
  /if \(actorKey && actorKey === targetKey\)[\s\S]*?folder: "sent"/,
  /deliveryStatus !== "dropped"[\s\S]*?targetIsRecipient[\s\S]*?folder: "inbox"/,
]);
expectAll("local self-send broadcasts appear in Incoming immediately", app, [
  /function samePaymentAddress\(left:\s*string,\s*right:\s*string\)/,
  /const selfRecipient = mailRecipients\.find\([\s\S]*?samePaymentAddress\(mailRecipient\.address,\s*address\)/,
  /const selfIncomingMessage: InboxMessage \| undefined = selfRecipient/,
  /setInbox\(\(current\) => \[/,
]);
expectAll("proof index deploy flags keep mailbox DB reads enabled", proofIndexDeploy, [
  /POW_INDEX_READS=[^\n]*event-history/,
  /POW_INDEX_READS=[^\n]*address-mail/,
  /POW_INDEX_TOKEN_HISTORY_MAX_AGE_MS=86400000/,
]);
expectAll("historical AMO V5 stays fail-closed", proofIndexDeploy, [
  /WORK_AMO_V5_DECLARATION_TXID=54d7a367a3998ce1327ee89d983a25c80ce34b96d9811807df215a8694aead36/,
  /WORK_AMO_V5_DECLARATION_HEIGHT=959620/,
  /WORK_AMO_V5_DECLARATION_BLOCK_HASH=0000000000000000000094195957f498f894c92f5d5f75ff5b9c9afc749a6811/,
  /WORK_AMO_V5_DECLARATION_BLOCK_INDEX=141/,
  /WORK_AMO_V5_DECLARATION_MEMO_SHA256=d947a9adaa9d84d05571d2addd210cc4aa194eac94562411397553ef8135f95f/,
  /WORK_AMO_V5_WRITES_ENABLED=0/,
]);
expectAll("historical AMO V5 derives the pinned declaration height only from a complete Core position proof", server, [
  /const canonicalDeclarationPosition =[\s\S]*?canonicalBlockHash === WORK_AMO_V5_DECLARATION_BLOCK_HASH[\s\S]*?declarationBlockHash === WORK_AMO_V5_DECLARATION_BLOCK_HASH[\s\S]*?declarationIndex === WORK_AMO_V5_DECLARATION_BLOCK_INDEX/,
  /workAmoV5DeclarationEvidenceFromTransaction\([\s\S]*?canonicalDeclarationPosition[\s\S]*?canonicalDeclarationPosition[\s\S]*?blockHeight: WORK_AMO_V5_DECLARATION_HEIGHT/,
]);
expectAll("historical AMO V5 uses exact position-derived immutable unit terms", workAmoV5Core, [
  /WORK_AMO_V5_AUTH_VERSION = "pwt-sale-v5"/,
  /WORK_AMO_V5_ALLOWED_FACE_USD_CENTS = Object\.freeze\(\[\s*2_000,\s*5_000,\s*10_000,\s*\]\)/,
  /WORK_AMO_V5_STATE_ORDER_MODEL =\s*"canonical-proof-state-order-v1"/,
  /export function deriveWorkAmoV5FrozenTerms\(/,
  /export function validateWorkAmoV5SealOrBuyTerms\(/,
  /export function workAmoV5BroadcastDecision\(/,
]);
expectAll("historical AMO V5 migration preserves relic and invalid-history distinctions", workAmoV5Migration, [
  /WORK_AMO_V5_PRE_V1_RELIC_LISTING_TXID/,
  /WORK_AMO_V5_POST_V1_INVALID_LISTING_TXID/,
  /Post-V1 WORK pwt-sale-v3 actions are invalid audit history/,
  /proof_indexer\.work_amo_listing_terms/,
  /WORK_AMO_V5_MIGRATION_APPLY/,
]);
expectAll("AMO V6 production remains exactly declared for replay and write-closed at the V8 boundary", proofIndexDeploy, [
  /^Environment=WORK_AMO_V6_DECLARATION_TXID=975fd82aa84995e014b240618ee1a1254d0a735e6e1241372d0bed0a0d9f0799$/mu,
  /^Environment=WORK_AMO_V6_DECLARATION_HEIGHT=960218$/mu,
  /^Environment=WORK_AMO_V6_DECLARATION_BLOCK_HASH=00000000000000000001ac35a5b7e43c782297fcb9cde0fb458fbd5451ad55df$/mu,
  /^Environment=WORK_AMO_V6_DECLARATION_BLOCK_INDEX=102$/mu,
  /^Environment=WORK_AMO_V6_DECLARATION_MEMO_SHA256=b43daeea38fcacaf6afa6a48d3d0fde631497a4af9f3bb137fc07975d18bbe01$/mu,
  /^Environment=WORK_AMO_V6_DECLARATION_MEMO_BYTES=3350$/mu,
  /^Environment=WORK_AMO_V6_DECLARATION_PROTOCOL_VOUT=3$/mu,
  /^Environment=WORK_AMO_V6_DECLARATION_RECORD_ORDINAL=0$/mu,
  /^Environment=WORK_AMO_V6_DECLARATION_REGISTRY_PAYMENT_VOUT=4$/mu,
  /^Environment=WORK_AMO_V6_WRITES_ENABLED=0$/mu,
]);
expect(
  "AMO V6 production has no oracle credential or attestor configuration",
  !/WORK_AMO_V6_(?:ORACLE|ATTESTOR)|work-amo-v6-oracle-key/u.test(
    proofIndexDeploy,
  ),
);
expectAll(
  "AMO V8 production pins the confirmed declaration with the independent deployment write gate open",
  proofIndexDeploy,
  [
    /^Environment=WORK_AMO_V8_DECLARATION_TXID=f90e1faf572ef8253ca5959731b9d9e99c74bced4397380059878936712bee7a$/mu,
    /^Environment=WORK_AMO_V8_DECLARATION_HEIGHT=960600$/mu,
    /^Environment=WORK_AMO_V8_DECLARATION_BLOCK_HASH=00000000000000000001ec938998cde4fd86ee6e3c672a6d3d95200cd8a984ac$/mu,
    /^Environment=WORK_AMO_V8_DECLARATION_BLOCK_INDEX=2369$/mu,
    /^Environment=WORK_AMO_V8_DECLARATION_MEMO_SHA256=1ba53b285f95f8d69f0272c8e75c76b09cd3bd26281c68e665749368e7694528$/mu,
    /^Environment=WORK_AMO_V8_DECLARATION_MEMO_BYTES=5593$/mu,
    /^Environment=WORK_AMO_V8_DECLARATION_PROTOCOL_VOUT=3$/mu,
    /^Environment=WORK_AMO_V8_DECLARATION_RECORD_ORDINAL=0$/mu,
    /^Environment=WORK_AMO_V8_DECLARATION_REGISTRY_PAYMENT_VOUT=4$/mu,
    /^Environment=WORK_AMO_V8_ACTIVATION_HEIGHT=960601$/mu,
    /^Environment=WORK_AMO_V8_WRITES_ENABLED=1$/mu,
  ],
);
expectAll(
  "AMO V8 index worker carries the same confirmed declaration pins and open deployment write gate",
  proofIndexerWorkerService,
  [
    /^Environment=WORK_AMO_V8_DECLARATION_TXID=f90e1faf572ef8253ca5959731b9d9e99c74bced4397380059878936712bee7a$/mu,
    /^Environment=WORK_AMO_V8_DECLARATION_HEIGHT=960600$/mu,
    /^Environment=WORK_AMO_V8_DECLARATION_BLOCK_HASH=00000000000000000001ec938998cde4fd86ee6e3c672a6d3d95200cd8a984ac$/mu,
    /^Environment=WORK_AMO_V8_DECLARATION_BLOCK_INDEX=2369$/mu,
    /^Environment=WORK_AMO_V8_DECLARATION_MEMO_SHA256=1ba53b285f95f8d69f0272c8e75c76b09cd3bd26281c68e665749368e7694528$/mu,
    /^Environment=WORK_AMO_V8_DECLARATION_MEMO_BYTES=5593$/mu,
    /^Environment=WORK_AMO_V8_DECLARATION_PROTOCOL_VOUT=3$/mu,
    /^Environment=WORK_AMO_V8_DECLARATION_RECORD_ORDINAL=0$/mu,
    /^Environment=WORK_AMO_V8_DECLARATION_REGISTRY_PAYMENT_VOUT=4$/mu,
    /^Environment=WORK_AMO_V8_ACTIVATION_HEIGHT=960601$/mu,
    /^Environment=WORK_AMO_V8_WRITES_ENABLED=1$/mu,
  ],
);
expectAll(
  "AMO V8 worker treats any requested pin as fail-closed and requires exact D+1 configuration",
  proofIndexerWorker,
  [
    /export function workerWorkAmoV8DeclarationConfig/,
    /rawValues\.some\(\(value\) => value !== ""\)[\s\S]*?writesEnabled[\s\S]*?!writesDisabled/,
    /configuredActivationHeight === declarationHeight \+ 1/,
    /declarationConfig\.requested === true &&[\s\S]*?declarationConfig\.configured !== true[\s\S]*?declaration pins are partial/,
  ],
);
expectAll(
  "AMO V8 API, backfill, and precision migration reject noncanonical pin aliases consistently",
  `${server}\n${proofIndexerBackfill}\n${workAmoV8Migration}`,
  [
    /function canonicalWorkAmoV8ConfiguredInteger[\s\S]*?const raw = String\(value \?\? ""\);[\s\S]*?\/\^\(\?:0\|\[1-9\]\[0-9\]\*\)\$\//,
    /function canonicalWorkAmoV8ConfiguredHash[\s\S]*?const raw = String\(value \?\? ""\);[\s\S]*?\/\^\[0-9a-f\]\{64\}\$\//,
    /WORK_AMO_V8_WRITES_SOURCE[\s\S]*?WORK_AMO_V8_WRITES_SOURCE !== WORK_AMO_V8_WRITES_RAW/,
    /WORK_AMO_V8_DECLARATION_PINS_REQUESTED[\s\S]*?\.some\(\(value\) => String\(value \?\? ""\)\.length > 0\)/,
    /function optionalSafeInteger[\s\S]*?UNSIGNED_INTEGER_PATTERN\.test\(raw\)/,
    /function canonicalConfiguredHash[\s\S]*?TXID_PATTERN\.test\(raw\)/,
    /configuredActivationHeight !== declarationHeight \+ 1/,
  ],
);
expectAll(
  "AMO V8 worker binds Q16 replay to stable Core, exact DB tip hashes, chain continuity, snapshot, and relational parity",
  proofIndexerWorker,
  [
    /async function readExactWorkerCoreTip[\s\S]*?getblockchaininfo[\s\S]*?getblockhash[\s\S]*?stable: true/,
    /const coreTipBefore = await readExactWorkerCoreTip\(\)[\s\S]*?WITH canonical_tip AS[\s\S]*?AS tip_height[\s\S]*?AS tip_hash[\s\S]*?const coreTipAfter = await readExactWorkerCoreTip\(\)/,
    /block\.previous_block_hash <>[\s\S]*?transition\.previous_block_hash/,
    /previous_transition\.block_hash <>[\s\S]*?transition\.previous_block_hash/,
    /previous_transition\.closing_state_sha256 <>[\s\S]*?transition\.opening_state_sha256/,
    /workerWorkPrecisionSnapshotReady[\s\S]*?consistencyStatus === "green"[\s\S]*?WORK_SUBATOM_PROJECTION_MODEL/,
    /workerWorkPrecisionRelationalParity\(\{[\s\S]*?balanceRows: balanceResult\.rows[\s\S]*?listingRows: listingResult\.rows/,
    /transition\.model <> \$3[\s\S]*?transition\.work_token_state_model <> \$4[\s\S]*?transition\.state_commitment_model <> \$5/,
    /previous_transition\.closing_network_value_q8 <>[\s\S]*?transition\.opening_network_value_q8/,
    /previous_transition\.closing_state_payload_bytes <>[\s\S]*?transition\.opening_state_payload_bytes/,
  ],
);
expect(
  "AMO V8 worker historical replay does not detoast every immutable transition payload",
  !/previous_transition\.payload/.test(proofIndexerWorker),
);
expectAll(
  "AMO V8 worker and reader fully validate only the two payload boundaries",
  `${proofIndexerWorker}\n${proofIndexReader}`,
  [
    /validateWorkAmoV8BoundaryTransitionPayload\(activation\)/,
    /validateWorkAmoV8BoundaryTransitionPayload\(latest\)/,
    /validateWorkAmoV8BoundaryTransitionPayload\(activationTransition\)/,
    /validateWorkAmoV8BoundaryTransitionPayload\(latestTransition\)/,
  ],
);
expect(
  "AMO V8 worker does not require a duplicate model inside the canonical bare closingTokenState preimage",
  !/transition\.payload->'closingTokenState'\s*->>'model'\s*IS DISTINCT FROM \$4/.test(
    proofIndexerWorker,
  ),
);
expectAll(
  "AMO V8 worker publishes confirmed readiness while keeping pending witness readiness separate",
  proofIndexerWorker,
  [
    /export function workerWorkPrecisionPendingWitnessReady[\s\S]*?witness\.ready === true[\s\S]*?WORK_SUBATOM_PROJECTION_MODEL[\s\S]*?canonicalWorkerMempoolSnapshot/,
    /async function assertWorkPrecisionPendingReady[\s\S]*?stableCore[\s\S]*?stableMempool[\s\S]*?workerWorkPrecisionPendingWitnessReady/,
    /pendingRequired: true,[\s\S]*?ready: false,[\s\S]*?state: "canonical-phase-complete"/,
    /runCanonicalBeforePending\([\s\S]*?runBackfillPhase\(backfillPhases\[0\]\)[\s\S]*?publishCanonicalSummaryAtConfirmedCheckpoint\(\)[\s\S]*?pendingStatus = await refreshPendingStatusesSafely\(\);[\s\S]*?runBackfillPhase\(backfillPhases\[1\]\)/,
    /await assertWorkPrecisionPendingReady\([\s\S]*?catch \(error\)[\s\S]*?pendingReady: false[\s\S]*?pendingRebuild:[\s\S]*?workPrecisionReplay\.pendingReady !== false/,
  ],
);
expectAll(
  "AMO V8 readiness remains available through healthy worker phases without accepting failed state",
  `${proofIndexerWorker}\n${workAmoV8WorkerReadiness}`,
  [
    /const currentSuccess = \{[\s\S]*?workPrecision: runtime\.workPrecision[\s\S]*?lastSuccess: currentSuccess/,
    /canonicalPhase,[\s\S]*?lastSuccess,[\s\S]*?state: "canonical-phase-complete"/,
    /WORK_AMO_V8_TRANSIENT_WORKER_STATES[\s\S]*?"canonical-phase-complete"[\s\S]*?"running"[\s\S]*?"starting"/,
    /function confirmedReplayProof[\s\S]*?const confirmed = objectRecord\(replay\.confirmed\)[\s\S]*?currentConfirmedProofReady[\s\S]*?durableConfirmedProofReady/,
  ],
);
expect(
  "AMO V8 write readiness separates confirmed migration proof from pending mempool witness churn",
  /const pendingAtSweep =[\s\S]*?migrationReadiness\?\.pendingReady === true &&[\s\S]*?pendingValidThrough > Date\.now\(\) &&[\s\S]*?pendingMembershipLive;/.test(
    workAmoV8MetadataSource,
  ) &&
    /const confirmedMigrationReady =[\s\S]*?migrationReadiness\?\.canonical === true &&[\s\S]*?migrationReadiness\?\.confirmedReplayReady === true[\s\S]*?migrationReadiness\?\.constraintsReady === true[\s\S]*?migrationReadiness\?\.declarationIndexReady === true[\s\S]*?migrationReadiness\?\.definitionReady === true[\s\S]*?migrationReadiness\?\.legacyProjectionReady === true[\s\S]*?migrationReadiness\?\.markerReady === true[\s\S]*?migrationReadiness\?\.openingReady === true[\s\S]*?migrationReadiness\?\.parityReady === true[\s\S]*?migrationReadiness\?\.replayReady === true[\s\S]*?tipVerified;/.test(
      workAmoV8MetadataSource,
    ) &&
    /const indexReady = confirmedMigrationReady;/.test(
      workAmoV8MetadataSource,
    ) &&
    /await expandedLiquidityMetadata\([\s\S]*?pendingAtSweep &&[\s\S]*?const pendingWitnessReady = pendingAtSweep && pendingValidThrough > Date\.now\(\);/.test(
      workAmoV8MetadataSource,
    ) &&
    /pendingWitnessReady,/.test(workAmoV8MetadataSource) &&
    !/workerReadiness\.pendingMembershipCount ===[\s\S]*?pendingMembershipSnapshot\?\.count/.test(
      workAmoV8MetadataSource,
    ) &&
    !/const indexReady =[\s\S]*?migrationReadiness\?\.pendingReady === true/.test(
      workAmoV8MetadataSource,
    ) &&
    !/const indexReady =[\s\S]*?workerReadiness\.ready === true/.test(
      workAmoV8MetadataSource,
    ) &&
    !/workerReadiness\.pendingProjectionSha256 ===[\s\S]*?migrationReadiness\?\.pendingWitness/.test(
      workAmoV8MetadataSource,
    ),
);
expect(
  "AMO V8 relic cutover visibility follows confirmed write readiness, not pending witness freshness",
  /relicCutover:[\s\S]*?indexReady === true[\s\S]*?migrationReadiness\?\.marker\?\.relicCutover/.test(
    workAmoV8MetadataSource,
  ),
);
expectAll(
  "marketplace deploy checks converge on authoritative V8 while preserving legacy history audits",
  marketplaceRegressions,
  [
    /function canonicalWorkAmoStatusIndexReady[\s\S]*?workAmoV8IsAuthoritative\(v8\)[\s\S]*?workAmoV8StatusIndexReady\(v8\)[\s\S]*?workAmoV6StatusFromPayload/,
    /function isRetryableWorkAmoTipRacePayload[\s\S]*?workAmoV8IsAuthoritative\(v8\)[\s\S]*?!workAmoV8StatusIndexReady\(v8\)/,
    /function assertWorkAmoV8Surface[\s\S]*?WORK_AMO_V8_PRECISION[\s\S]*?WORK_AMO_V8_ALLOWED_FACE_PROOFS/,
    /assertWorkAmoV5CutoverContract[\s\S]*?assertWorkAmoV6Surface[\s\S]*?assertWorkAmoV8Surface/,
  ],
);
expectAll(
  "AMO V8 backfill owns one durable pending witness and marks it ready only after exact Core and DB recomputation",
  proofIndexerBackfill,
  [
    /WORK_Q16_PENDING_REBUILD_META_KEY =\s*"workQ16PendingRebuild:livenet"/,
    /WORK_Q16_PENDING_REBUILD_MODEL =\s*"canonical-work-q16-pending-rebuild-v2"/,
    /WORK_Q16_PENDING_STAGE_META_KEY =\s*"workQ16PendingStage:livenet"/,
    /persistExactWorkQ16PendingWitness[\s\S]*?WORK_PROJECTION_STATE_Q16[\s\S]*?getrawmempool[\s\S]*?BEGIN ISOLATION LEVEL SERIALIZABLE[\s\S]*?workQ16PendingCommitment[\s\S]*?recheckedMempoolSnapshot[\s\S]*?recheckedTipHeight[\s\S]*?ready: true[\s\S]*?complete:/,
    /atomic-staged-pending-work-projection-audit-v1[\s\S]*?WORK_Q16_PENDING_REBUILD_META_KEY[\s\S]*?COMMIT/,
  ],
);
expect(
  "AMO V8 pending rebuild keeps the prior exact witness visible until replacement commit",
  /const q16PendingActive =[\s\S]*?const state = await mempoolScanState/.test(
    q16MempoolBackfillSource,
  ) &&
    !/storeWorkQ16PendingWitnessNotReady/.test(proofIndexerBackfill) &&
    /await persistExactWorkQ16PendingWitness\(client/.test(
      q16MempoolBackfillSource,
    ) &&
    /storeCurrentWorkQ16PendingStage/.test(q16MempoolBackfillSource),
);
expectAll(
  "AMO V8 pending projections use the canonical events output column across writer, worker, and reader",
  `${proofIndexerBackfill}\n${proofIndexerWorker}\n${proofIndexReader}`,
  [
    /op_return_vout AS protocol_vout[\s\S]*?FROM proof_indexer\.events/,
  ],
);
expectAll(
  "AMO V8 pending projections qualify joined listing state across writer, worker, and reader",
  `${proofIndexerBackfill}\n${proofIndexerWorker}\n${proofIndexReader}`,
  [
    /listing\.listing_id,[\s\S]*?listing\.status,[\s\S]*?listing\.payload[\s\S]*?FROM proof_indexer\.credit_listings listing[\s\S]*?LEFT JOIN proof_indexer\.transactions seal_tx/,
  ],
);
expectAll("AMO V6 historical and preactivation writes retain proof-native Q8 terms and one exact readiness gate", workAmoV6Core, [
  /WORK_AMO_V6_AUTH_VERSION = "pwt-sale-v6"/,
  /WORK_AMO_V6_ALLOWED_FACE_PROOFS = Object\.freeze\(\[\s*20_000,\s*50_000,\s*100_000,\s*\]\)/,
  /WORK_AMO_V6_UNIT_MODEL =\s*"canonical-work-amo-proof-unit-v1"/,
  /export function workAmoV6UnitTerms\([\s\S]*?unitPriceSats = BigInt\(face\)[\s\S]*?unitAmountAtoms = workAmoFloorDiv[\s\S]*?unitMinimumPriceSats = workAmoCeilDiv/,
  /export function workAmoV6StatusFromEvidence\([\s\S]*?settlementWritesEnabled =\s*ready && protocolWritesEnabled === true[\s\S]*?listingWritesEnabled = settlementWritesEnabled/,
  /export function workAmoV6BroadcastDecision\([\s\S]*?metadata\?\.protocolWritesEnabled !== true[\s\S]*?actionName === "list5"[\s\S]*?metadata\?\.listingWritesEnabled !== true/,
  /export function validateWorkAmoV6SealOrBuyTerms\([\s\S]*?validateWorkAmoV6FrozenTerms[\s\S]*?validateWorkAmoV6LegacyListingReference/,
]);
expectAll("AMO V6 API exposes deterministic proof estimates and no attestation path", server, [
  /function workAmoV6Estimates\(networkValueBeforeQ8\)[\s\S]*?WORK_AMO_V6_ALLOWED_FACE_PROOFS\.flatMap[\s\S]*?workAmoV6UnitTerms/,
  /unitFaceProofs,[\s\S]*?unitPriceSats: terms\.unitPriceSats/,
  /workAmoV6Metadata\([\s\S]*?estimates: workAmoV6Estimates\(networkValueBeforeQ8\)/,
]);
expect(
  "AMO V6 API has no public attestation endpoint",
  !/\/api\/v1\/work-amo-v6\/attestation/u.test(server),
);
expectAll("AMO V6 index migration is immutable, declaration-bound, and consumed by API readiness", `${proofIndexerSchema}\n${proofIndexReader}\n${workAmoV6Migration}\n${server}`, [
  /CREATE TABLE IF NOT EXISTS proof_indexer\.work_amo_v6_listing_terms/,
  /unit_face_proofs integer NOT NULL/,
  /unit_face_proofs IN \(20000, 50000, 100000\)/,
  /work_amo_v6_listing_terms_immutable/,
  /work_amo_v6_migration_marker_immutable/,
  /export async function proofIndexWorkAmoV6MigrationReadiness/,
  /export async function proofIndexWorkAmoV6ListingTerms/,
  /canonical-work-amo-v6-proof-native-index-migration-v1/,
  /workAmoV6Migration:livenet/,
  /proofIndexWorkAmoV6MigrationReadiness/,
]);
expectAll(
  "WORK V8 keeps the historical Q8 scale immutable and introduces explicit Q16 subatoms",
  `${workUnits}\n${workAmoV8Core}`,
  [
    /WORK_DECIMALS = 8/,
    /WORK_UNIT_SCALE = 100_000_000n/,
    /WORK_SUBATOM_DECIMALS = 16/,
    /WORK_SUBATOM_UNIT_SCALE = 10_000_000_000_000_000n/,
    /WORK_SUBATOM_CONVERSION_FACTOR =\s*WORK_SUBATOM_UNIT_SCALE \/ WORK_LEGACY_UNIT_SCALE/,
    /WORK_AMO_DECIMALS = WORK_LEGACY_DECIMALS/,
    /WORK_AMO_V8_AUTH_VERSION = "pwt-sale-v8"/,
    /WORK_AMO_V8_TRANSFER_VERSION = "send3"/,
    /WORK_AMO_V8_SUBATOMS_PER_WORK =\s*WORK_SUBATOM_UNIT_SCALE/,
  ],
);
expectAll(
  "WORK Q16 projection rejects ambiguous aliases and requires an explicit storage model",
  workUnits,
  [
    /function normalizeWorkSubatoms[\s\S]*?must not use surrounding whitespace/,
    /function workAmountSubatomsFromRecord[\s\S]*?WORK precision metadata is required to project subatoms/,
    /Native Q16 WORK requires exactly one subatom alias and no legacy atom alias/,
    /Legacy WORK amount aliases are ambiguous/,
    /Legacy WORK atom and normalized subatom aliases conflict/,
  ],
);
expectAll(
  "proof-index WORK payloads preserve exact Q8 atoms or Q16 subatoms through holders and mint aggregates",
  proofIndexReader,
  [
    /export function workBalanceProjection[\s\S]*?subatoms: units[\s\S]*?atoms: units/,
    /export function workSupplyFieldsForStorageModel[\s\S]*?confirmedSupplySubatoms[\s\S]*?pendingSupplySubatoms[\s\S]*?confirmedSupplyAtoms[\s\S]*?pendingSupplyAtoms/,
    /proofIndexTokenMintStatsPayload[\s\S]*?currentWorkAmountStorageModel[\s\S]*?workAmountUnitsForStorageModel[\s\S]*?workSupplyFieldsForStorageModel/,
    /proofIndexTokenHoldersFromTables[\s\S]*?subatomField: "balanceSubatoms"[\s\S]*?subatomField: "pendingDeltaSubatoms"/,
    /tokenMetricSummariesFromHolders[\s\S]*?confirmedSupplyUnits = addAtomicStrings[\s\S]*?pendingSupplyUnits = addAtomicStrings[\s\S]*?workSupplyFieldsForStorageModel/,
    /proofIndexTokenPayloadFromCurrentTables[\s\S]*?workStorageModels = new Map[\s\S]*?workAmountUnitsForStorageModel[\s\S]*?workSupplyFieldsForStorageModel/,
    /scopedTokenStateFromAllPayload[\s\S]*?confirmedWorkUnits[\s\S]*?pendingWorkUnits[\s\S]*?workSupplyFieldsForStorageModel/,
    /proofIndexWalletTokenOverlayPayload[\s\S]*?subatomField: "balanceSubatoms"[\s\S]*?subatomField: "pendingDeltaSubatoms"/,
    /proofIndexScopedHolderHistoryPayload[\s\S]*?subatomField: "balanceSubatoms"/,
  ],
);
expectAll(
  "AMO V8 derives the singleton Q16 face and excludes pre-V8 relics from active settlement",
  workAmoV8Core,
  [
    /WORK_AMO_V8_ALLOWED_FACE_PROOFS = Object\.freeze\(\[\s*25_000,\s*\]\)/,
    /export function workAmoV8UnitTerms\([\s\S]*?unitAmountSubatoms = workAmoFloorDiv[\s\S]*?unitMinimumPriceSats = workAmoCeilDiv/,
    /function canonicalWorkAmoV8TokenStateListing[\s\S]*?version === WORK_AMO_V8_AUTH_VERSION[\s\S]*?return null/,
    /validateWorkAmoV8SealOrBuyTerms[\s\S]*?listingVersion !== WORK_AMO_V8_AUTH_VERSION[\s\S]*?work-amo-v8-relic-listing-nonsettleable/,
  ],
);
expectAll(
  "WORK transfers cut over deterministically from send2 to send3 without a postactivation fallback",
  `${workAmoV8Core}\n${server}`,
  [
    /export function workAmoV8TransferEraDecision[\s\S]*?v8Required = height >= activation[\s\S]*?nativeV8 !== v8Required[\s\S]*?work-amo-v8-send3-required[\s\S]*?work-amo-v8-send3-before-activation/,
    /TOKEN_SEND_SUBATOMS_ACTION = WORK_AMO_V8_TRANSFER_VERSION/,
    /TOKEN_SEND_SUBATOMS_ACTION !== "send3"/,
    /parts\.length === 4 && parts\[0\] === TOKEN_SEND_SUBATOMS_ACTION[\s\S]*?canonicalWorkSubatomsText\(parts\[2\]\)[\s\S]*?amountVersion: TOKEN_SEND_SUBATOMS_ACTION/,
    /workAmoV8TransferEraDecision\([\s\S]*?activationHeight:[\s\S]*?blockHeight,[\s\S]*?confirmed,[\s\S]*?projectionModel:[\s\S]*?transferVersion: parsedTransferVersion/,
  ],
);
expectAll(
  "the active V8 order book admits only V8 listings while prior versions remain history",
  proofIndexReader,
  [
    /async function currentWorkMarketAuthorizationVersionsAtSnapshot[\s\S]*?const precisionHeightReached[\s\S]*?const precisionBoundaryReached[\s\S]*?return \[WORK_AMO_V8_AUTH_VERSION\]/,
  ],
);
expectAll(
  "WORK precision migration binds the declaration-height close and rebuilds the activation opening",
  `${workAmoV8Migration}\n${proofIndexerSchema}\n${proofIndexReader}\n${server}`,
  [
    /canonical-work-q8-to-q16-migration-v1/,
    /workPrecisionV2Migration:livenet/,
    /indexedWorkPrecisionV2DeclarationEvidence/,
    /coreWorkPrecisionV2DeclarationEvidence/,
    /readWorkPrecisionV2ActivationOpening[\s\S]*?canonical-work-amo-full-position-block-sequencer-v2/,
    /DELETE FROM proof_indexer\.credit_balances[\s\S]*?INSERT INTO proof_indexer\.credit_balances/,
    /DELETE FROM proof_indexer\.work_amo_block_transitions[\s\S]*?block_height >= \$1/,
    /work_precision_v2_marker_immutable/,
    /CREATE TABLE IF NOT EXISTS proof_indexer\.work_amo_v8_listing_terms/,
    /export async function proofIndexWorkPrecisionV2MigrationReadiness/,
    /\) AS tip_height,[\s\S]*?\) AS tip_hash,[\s\S]*?\) AS transition_height,[\s\S]*?\) AS transition_hash/,
    /const tipHash = normalizedLowerText\(row\.tip_hash\)[\s\S]*?normalizedLowerText\(row\.transition_hash\) === tipHash/,
    /Number\(migrationReadiness\?\.tipHeight\) === tipHeight[\s\S]*?String\(migrationReadiness\?\.tipHash \?\? ""\)[\s\S]*?\.toLowerCase\(\) === tipHash/,
  ],
);
expectAll(
  "AMO V5 opening state releases legacy market reservations before replay",
  `${workAmoV5Core}\n${server}`,
  [
    /WORK_AMO_V5_LEGACY_LISTING_AUTH_VERSIONS[\s\S]*?"pwt-sale-v1"[\s\S]*?"pwt-sale-v2"[\s\S]*?"pwt-sale-v3"/,
    /function workAmoV5WorkStateWithoutLegacyListingReservations\([\s\S]*?presentAuthorizations\.some[\s\S]*?new Set\(presentVersions\)\.size === 1[\s\S]*?WORK_AMO_V5_LEGACY_LISTING_AUTH_VERSIONS\.includes/,
    /function workAmoV5TokenStateCommitmentProjection\([\s\S]*?listingAuthorization: listing\?\.listingAuthorization \?\? null/,
    /function workAmoV5WorkStateWithCanonicalListingWitnesses\([\s\S]*?workAmoV5WorkStateWithoutLegacyListingReservations\(tokenState\)[\s\S]*?TOKEN_SALE_AUTH_WORK_MARKET_V4_VERSION[\s\S]*?TOKEN_SALE_AUTH_WORK_AMO_V5_VERSION[\s\S]*?listings: listings\.map/,
  ],
);
expectAll("proof-index token state exposes the exact AMO relic boundary", proofIndexReader, [
  /async function payloadWithVerifiedWorkAmoV5Activation\([\s\S]*?Promise\.all\(\[[\s\S]*?proofIndexWorkAmoV5Declaration\([\s\S]*?proofIndexWorkAmoV5PreUnitRelicEvidence\([\s\S]*?workAmoV5CutoverActivationIsExact\(activation\)[\s\S]*?workAmoV5PreUnitRelicEvidence: relicEvidence/,
  /const cutoverPayload = async \(payload\) => \{[\s\S]*?applyWorkMarketV2CutoverToTokenState\([\s\S]*?workPrecisionV2ProjectCurrentPayload\([\s\S]*?applyWorkAmoV5CutoverToTokenState\(/,
  /async function proofIndexTokenMarketEventsFromTables\([\s\S]*?COALESCE\(e\.block_time, event_tx\.block_time\) AS block_time[\s\S]*?COALESCE\([\s\S]*?event_tx\.block_time/,
]);
expectAll("AMO token projection preserves pre-unit listings only as nonrefundable relics", workAmoV5Core, [
  /export function applyWorkAmoV5CutoverToTokenState\([\s\S]*?workAmoV5CutoverActivationIsExact\([\s\S]*?workAmoV5PreUnitRelicEvidenceIsExact\([\s\S]*?listingId !== WORK_AMO_V5_PRE_UNIT_RELIC_LISTING_TXID[\s\S]*?version === WORK_AMO_V5_AUTH_VERSION[\s\S]*?version === WORK_AMO_V4_AUTH_VERSION/,
  /relicDisposition === "relic"[\s\S]*?closedTxid: WORK_AMO_V5_DECLARATION_TXID[\s\S]*?disabledReason: WORK_AMO_V5_PRE_UNIT_RELIC_DISABLED_REASON[\s\S]*?refundEligible: false[\s\S]*?relic: true[\s\S]*?status: "disabled"[\s\S]*?txid: WORK_AMO_V5_DECLARATION_TXID/,
  /const invalidEvents = Array\.isArray\(state\.invalidEvents\)[\s\S]*?return \{[\s\S]*?invalidEvents,[\s\S]*?workAmoV5ProjectionReady: projectionReady/,
]);
expectAll(
  "AMO V5 activation consumes one immutable independently captured H-1 seed",
  `${workAmoV5SeedEvidence}\n${server}\n${proofIndexerBackfill}\n${workAmoV5Migration}\n${proofIndexerSchema}\n${proofIndexReader}`,
  [
    /canonical-work-amo-v5-h-minus-one-seed-evidence-v1/,
    /export function canonicalWorkAmoV5HMinusOneSeedEvidence\(/,
    /export function validatedWorkAmoV5HMinusOneSeedEvidence\(/,
    /export async function proofIndexWorkAmoV5HMinusOneSeedEvidence\(/,
    /async function workAmoV5HMinusOneSeedEvidencePayload\(/,
    /\/api\/v1\/internal\/work-amo-v5-seed-evidence/,
    /const movements = workAmoV5HistoricalMovements\([\s\S]*?amountStorageModel[\s\S]*?amountSubatoms[\s\S]*?amountAtoms/,
    /BEGIN ISOLATION LEVEL SERIALIZABLE/,
    /async function captureWorkAmoV5HMinusOneSeedEvidence\(/,
    /existingBeforeProduce[\s\S]*storedWorkAmoV5HMinusOneSeedEvidenceRows\(client, ""\)[\s\S]*workAmoV5HMinusOneSeedEvidenceFromStoredRow[\s\S]*readJson\(/,
    /proofIndexWorkAmoV5HMinusOneSeedEvidence\(network,[\s\S]*blockHeight: priorHeight[\s\S]*seedEvidence\.seedSufficientState[\s\S]*seedEvidence\.commitments\.sufficientState/,
    /source:\s*"pinned-h-minus-one-seed-evidence"/,
    /persistedActivationSeed\.source ===[\s\S]*"pinned-h-minus-one-seed-evidence"[\s\S]*persistedActivationSeedVerified: true/,
    /FROM proof_indexer\.transactions transaction_row[\s\S]*JOIN proof_indexer\.blocks block_row[\s\S]*block_row\.canonical = true[\s\S]*transaction_row\.block_height > \$2/,
    /await captureWorkAmoV5HMinusOneSeedEvidence\(client,[\s\S]*?await verifiedWorkAmoV5BlockTransition\(/,
    /amoSeedCanonicalSummary/,
    /validatedWorkAmoV5HMinusOneSeedEvidence\(evidenceRow\.payload\)/,
    /pinned-h-minus-one-seed-evidence/,
    /CREATE UNIQUE INDEX IF NOT EXISTS\s+ledger_snapshots_work_amo_v5_h_minus_one_seed_evidence_network_uidx[\s\S]*?ON proof_indexer\.ledger_snapshots \(network\)/,
    /work_amo_h_minus_one_seed_evidence_immutable/,
    /BEFORE UPDATE OR DELETE ON proof_indexer\.ledger_snapshots/,
  ],
);
const canonicalAmoSeedMigrationSource = sourceSliceBetween(
  workAmoV5Migration,
  /async function canonicalWorkAmoSeedEvidence\(/,
  /export function classifyWorkAmoV5LegacyRows/,
);
expect(
  "AMO V5 migration no longer assumes full token and ID payloads on summary rows",
  !/tokenStatePayloads|registryHistoryPayloads/u.test(
    canonicalAmoSeedMigrationSource,
  ),
);

expectAll("registry default reads use proof index with canonical fallback", server, [
  /proofIndexRegistryPayload/,
  /function duplicateRegistryRecordIds\(payload\)[\s\S]*?duplicates\.add\(id\)/,
  /function registryIndexedPayloadRejectReason\(payload,\s*previousPayload\s*=\s*null\)[\s\S]*?duplicateRegistryRecordIds\(payload\)[\s\S]*?stale indexedAt[\s\S]*?registryPayloadLooksWorse/,
  /async function indexedRegistryPayload\(network,\s*options\s*=\s*\{\}\)[\s\S]*?proofIndexReadFeatureEnabled\([\s\S]*?registry-history[\s\S]*?const exactCheckpointRequested =[\s\S]*?Number\.isSafeInteger\(exactHeight\)[\s\S]*?exactHeight > 0[\s\S]*?const readOptions = \{\s*\.\.\.\(exactCheckpointRequested\s*\? \{\s*allowIncompleteScan:\s*true,\s*expectedHash:\s*exactHash,\s*expectedHeight:\s*exactHeight,[\s\S]*?registryAddress,\s*\};\s*return deduplicatedSummaryRead\(\s*`registry-rows:\$\{JSON\.stringify\(\[network, readOptions\]\)\}`,[\s\S]*?\(\) => proofIndexRegistryPayload\(network,\s*readOptions\),[\s\S]*?\.then\(async \(sharedPayload\) => \{[\s\S]*?const payload = structuredClone\(sharedPayload\)/,
  /async function indexedRegistryPayload\(network,\s*options\s*=\s*\{\}\)[\s\S]*?records:[\s\S]*?sort\(compareRegistryRecordDisplayOrder\)[\s\S]*?registryIndexedPayloadRejectReason\(orderedPayload\)[\s\S]*?exactCheckpointMatches[\s\S]*?Rejected proof-index registry payload/,
  /async function safeRegistryPayload\(network\)[\s\S]*?registryConfirmedCount\(nextPayload\) <= 0[\s\S]*?Current livenet registry is unavailable/,
  /async function registrySummaryPayload\(network,\s*fresh\s*=\s*false\)[\s\S]*?await indexedRegistryPayload\(network\)[\s\S]*?fastJsonBackedPayload/,
  /url\.pathname === "\/api\/v1\/registry" \|\| url\.pathname === "\/api\/v1\/ids"[\s\S]*?strictPublicRegistryPayload\(network, \{ fresh: freshRead \}\)/,
]);
expectAll("current ID tables must agree with canonical registration events", proofIndexReader, [
  /const registeredEventIds = new Set\([\s\S]*?item\?\.confirmed === true[\s\S]*?"id-register"/,
  /const missingRelationalIds = \[\.\.\.registeredEventIds\][\s\S]*?!confirmedIds\.has\(id\)/,
  /const orphanRelationalIds = \[\.\.\.confirmedIds\][\s\S]*?!registeredEventIds\.has\(id\)/,
  /missingRelationalIds\.length > 0 \|\| orphanRelationalIds\.length > 0[\s\S]*?return null/,
]);
expectAll(
  "current ID records and events require matching canonical dispositions",
  confirmedIdRecordsFromCurrentTablesSource +
    currentIdRegistryEventStateSource,
  [
    /lower\(COALESCE\(candidate_event\.payload->>'id', ''\)\) AS registered_id[\s\S]*?candidate_event\.kind = 'id-register'[\s\S]*?candidate_event\.status = 'confirmed'[\s\S]*?candidate_event\.valid = true[\s\S]*?SELECT r\.id_lower AS registered_id\s+UNION\s+SELECT lower\(r\.display_id\)[\s\S]*?ON e\.txid = r\.registration_txid\s+AND e\.registered_id = record_id\.registered_id/,
    /t\.status IN \('confirmed', 'pending'\)[\s\S]*?t\.status = 'confirmed'[\s\S]*?e\.status = 'confirmed'[\s\S]*?t\.status = 'pending'[\s\S]*?e\.status = 'pending'/,
  ],
);
expectAll(
  "post-AMO-V5 ID records bind one exact canonical registration position",
  confirmedIdRecordFromRowSource +
    confirmedIdRecordsFromCurrentTablesSource,
  [
    /typeof value === "string" && value\.trim\(\) === ""/,
    /typeof value === "boolean"/,
    /Number\.isSafeInteger\(parsed\) && parsed >= minimum/,
    /unknownConfirmedBlockHeight = distinctBlockHeights\.size === 0/,
    /height >= WORK_AMO_V5_ACTIVATION_HEIGHT/,
    /registrationEventMatchCount !== 1/,
    /eventBlockHeight !== transactionBlockHeight/,
    /eventBlockIndex !== transactionBlockIndex/,
    /\^\[0-9a-f\]\{64\}\$/,
    /\.\.\.\(blockHash \? \{ blockHash \} : \{\}\)/,
    /\.\.\.\(blockHeight !== null \? \{ blockHeight \} : \{\}\)/,
    /\.\.\.\(blockIndex !== null \? \{ blockIndex \} : \{\}\)/,
    /\.\.\.\(protocolVout !== null \? \{ protocolVout \} : \{\}\)/,
    /\.\.\.\(recordOrdinal !== null \? \{ recordOrdinal \} : \{\}\)/,
    /t\.block_hash AS registration_block_hash/,
    /t\.block_height AS registration_transaction_block_height/,
    /t\.block_index AS registration_transaction_block_index/,
    /'block_height'\)::integer AS registration_block_height/,
    /'block_index'\)::integer AS registration_block_index/,
    /'op_return_vout'\)::integer\s+AS registration_protocol_vout/,
    /'record_ordinal'\)::integer\s+AS registration_record_ordinal/,
    /registrations_by_id\.items->r\.id_lower AS item/,
    /COUNT\(\*\) OVER \(PARTITION BY r\.id_lower\) AS registration_event_match_count/,
    /candidate_event\.protocol = 'pwid1'[\s\S]*?candidate_event\.kind = 'id-register'[\s\S]*?candidate_event\.status = 'confirmed'[\s\S]*?candidate_event\.valid = true[\s\S]*?ON e\.txid = r\.registration_txid\s+AND e\.registered_id = record_id\.registered_id[\s\S]*?WHERE e\.registration_event_rank = 1/,
    /registration_block\.block_hash = t\.block_hash[\s\S]*?registration_block\.height = t\.block_height[\s\S]*?registration_block\.canonical = true/,
    /registration_event\.registration_block_index DESC NULLS LAST,[\s\S]*?registration_event\.registration_protocol_vout DESC NULLS LAST,[\s\S]*?registration_event\.registration_record_ordinal DESC NULLS LAST,[\s\S]*?registration_event\.registration_event_id DESC NULLS LAST/,
    /const records = result\.rows\.map\(\(row\) =>[\s\S]*?confirmedIdRecordFromRow\(row, network\)[\s\S]*?records\.some\(\(record\) => !record\)[\s\S]*?Confirmed ID registration projection is incomplete or noncanonical/,
  ],
);
expectAll(
  "valid PWID lifecycle rows project fixed protocol fees",
  idRegistryProtocolFeeSource +
    eventRowPayloadSource +
    valueSummaryPayloadSource +
    confirmedValueEventsAfterBlockSource,
  [
    /valid !== true/,
    /pwid1/,
    /case "id-register":[\s\S]*?ID_REGISTRATION_PRICE_SATS/,
    /case "id-update":[\s\S]*?case "id-transfer":[\s\S]*?case "id-list":[\s\S]*?case "id-seal":[\s\S]*?case "id-delist":[\s\S]*?case "id-buy":[\s\S]*?ID_MUTATION_PRICE_SATS/,
    /rowProtocol === "pwid1" && rowKind[\s\S]*?\? rowKind[\s\S]*?: payloadKind/,
    /idRegistryProtocolFeeSats\([\s\S]*?row\?\.valid !== false && payload\?\.valid !== false/,
    /\.\.\.canonicalIdRegistryFeePatch/,
    /e\.protocol = 'pwid1' AND e\.kind = 'id-register'[\s\S]*?ID_REGISTRATION_PRICE_SATS/,
    /e\.protocol = 'pwid1' AND e\.kind IN \([\s\S]*?'id-update'[\s\S]*?'id-transfer'[\s\S]*?'id-list'[\s\S]*?'id-seal'[\s\S]*?'id-delist'[\s\S]*?'id-buy'[\s\S]*?ID_MUTATION_PRICE_SATS/,
  ],
);
expectAll("checkpoint registry reads are exact and default reads stay complete-only", proofIndexReader, [
  /async function currentProofIndexRegistryPayload\(pool,\s*network,\s*options\s*=\s*\{\}\)/,
  /expectedCheckpointOptionPresent[\s\S]*?exactCheckpointRequested[\s\S]*?allowIncompleteExactCheckpoint/,
  /scanPayload\.complete !== true && !allowIncompleteExactCheckpoint/,
  /scanIndexedThroughBlock !== expectedHeight[\s\S]*?scanBlockHash !== expectedHash/,
]);
expect(
  "canonical proof-index registry reads can correct a stale higher cached count",
  /registryIndexedPayloadRejectReason\(orderedPayload\)/.test(
    indexedRegistryPayloadSource,
  ) && !/existingRegistryPayload/.test(indexedRegistryPayloadSource),
);

expectAll("exact ID availability requires healthy confirmed and pending coverage", currentIdCoverageSource + livePendingRegistrySource, [
  /proofIndexOperationalStatusPayload\(network\)/,
  /bitcoinRpc\("getblockchaininfo", \[\]\)/,
  /exactCoreTipFromBlockchainInfo\(tipResponse\)/,
  /livePendingRegistryPayload\(network\)/,
  /scan\?\.scan\?\.complete === true/,
  /Boolean\(String\(scan\?\.scan\?\.blockHash \?\? ""\)\)/,
  /indexedThroughBlock === tipHeight/,
  /proofIndexWorkerExactTipReadiness\(scan/,
  /tipHash: tip\?\.blockHash/,
  /workerReadiness\.ready === true/,
  /Number\(scan\?\.readModels\?\.confirmedIds\?\.count\) > 0/,
  /No healthy first-party pending registry reader is available/,
  /error\.statusCode = 503[\s\S]*?code: "ID_AVAILABILITY_UNPROVEN"/,
]);
expectAll("exact ID route fails closed before declaring a name available", exactIdRouteSource, [
  /try \{[\s\S]*?proofIndexIdRecordPayload\(network, id\)[\s\S]*?catch \(error\)[\s\S]*?unavailable\.statusCode = 503/,
  /const requireCurrent =[\s\S]*?const currentProof = requireCurrent[\s\S]*?await proveCurrentIdAbsence\(network\)/,
  /if \(!records\.some\(\(record\) => record\.confirmed === true\)\) \{[\s\S]*?currentProof \?\? \(await proveCurrentIdAbsence\(network\)\)[\s\S]*?livePendingRecords/,
  /status: confirmed \? "confirmed" : pending \? "pending" : "available"/,
]);

expectAll("ID registration performs a fresh exact preflight", fetchIdRecordStateSource + registerIdSource, [
  /purpose: IdRecordReadPurpose = "availability"/,
  /new URLSearchParams\(\{ current: "1", fresh: "1" \}\)/,
  /if \(purpose === "confirmed-ownership"\) params\.delete\("current"\)/,
  /\/api\/v1\/ids\/\$\{encodeURIComponent\(normalizedId\)\}\?\$\{params\.toString\(\)\}/,
  /const latestState = await fetchIdRecordState\(network,\s*normalizedIdName\)/,
]);
expectAll("ID owner and sale actions preserve purpose-specific fresh exact coverage", fetchIdRecordStateSource + broadcastIdMutationSource + idSalePreflightSource, [
  /new URLSearchParams\(\{ current: "1", fresh: "1" \}\)/,
  /readPurpose = "availability"/,
  /fetchIdRecordState\(network,\s*id,\s*undefined,\s*readPurpose\)/,
  /fetchIdRecordState\(network,\s*managedIdRecord\.id,\s*undefined,\s*"confirmed-ownership"\)/,
]);
expectAll("ID launch does not declare cache misses available", idLaunchAppSource, [
  /needs a live check/,
  /Submit to verify the exact ID against current chain coverage before signing/,
  /Verify and register for 1,000 proofs/,
]);
expect(
  "ID launch must not show a cache-derived open claim",
  !/\$\{normalizedId\}@proofofwork\.me is open|Claimable now/.test(idLaunchAppSource),
);

expectAll("WORK floor USD uses live price metadata", server, [
  /function satsToUsdAtBtcUsd\(sats,\s*btcUsd\)/,
  /function btcUsdResponseMetadata\(quote\)/,
  /btcUsdPricePayload\(network,\s*\{\s*fresh\s*\}\)/,
  /async function workSummaryWithCurrentBtcUsd\([\s\S]*?floor: await workFloorWithCurrentBtcUsd\([\s\S]*?scopedPayload\.floor,[\s\S]*?network,[\s\S]*?fresh/,
  /url\.pathname === "\/api\/v1\/work-summary"[\s\S]*?await workSummaryWithCurrentBtcUsd\([\s\S]*?workFloorWithSummaryMarketOverlay\([\s\S]*?indexedPayload\.floor/,
  /url\.pathname === "\/api\/v1\/growth-summary"[\s\S]*?await growthSummaryWithCurrentBtcUsd\([\s\S]*?indexedPayload[\s\S]*?network[\s\S]*?false/,
  /modelTotalUsd/,
  /totalUsd:\s*liveTotalUsd/,
  /btcUsdIndexedAt/,
  /usdSource/,
]);

expectAll("consistency endpoint guards the public invariant", server, [
  /function ledgerSnapshotChecks\(/,
  /"livenet-confirmed-history-present"/,
  /"token-definitions-cover-confirmed-mints"/,
  /"token-components-cover-confirmed-activity"/,
  /"inception-live-issuance-matches-incb-supply"/,
  /"inception-fixed-value-reconciles"/,
  /"infinity-bond-flow-matches-powb-supply"/,
  /"work-floor-actual-total"/,
  /"growth-actual-total"/,
  /"growth-work-floor-total"/,
  /"marketplace-mutation-fees-counted"/,
  /"marketplace-value-includes-mutation-fees"/,
  /"dns-activity-counted"/,
  /"computer-event-flow-excludes-marketplace"/,
  /"token-events-logged"/,
  /"token-sales-logged"/,
  /"seeded-mail-events-logged"/,
  /"seeded-inception-bonds-logged"/,
  /"seeded-infinity-bonds-logged"/,
  /"ledger-covers-node-tip"/,
  /async function ledgerConsistencyPayload\(network,\s*fresh\s*=\s*false\)/,
  /url\.pathname === "\/api\/v1\/consistency"/,
  /url\.pathname === "\/api\/v1\/ledger-consistency"/,
]);

expectAll("WORK and Growth consistency reconciliation uses exact Q8 values", server, [
  /q8IntegerTextsAgree\(workNetworkValueQ8, workActualValueQ8\)/,
  /q8IntegerTextsAgree\(workNetworkValueQ8, growthActualValueQ8\)/,
  /q8IntegerTextsAgree\(workNetworkValueQ8, growthFloorValueQ8\)/,
  /workNetworkValueQ8:\s*workNetworkValueQ8/,
  /workNetworkValueSatsExact:\s*q8SatsDecimalText\(workNetworkValueQ8\)/,
  /totalsApproximate:/,
]);
expectAll("backfill chooses consistency snapshots by exact Q8", proofIndexerBackfill, [
  /function ledgerConsistencyValue\(payload\)[\s\S]*?totals\?\.workNetworkValueQ8/,
  /candidateValue > baseValue\)/,
  /canonicalNonNegativeQ8Text/,
]);

expectAll("seeded mail coverage guards confirmed Computer message value", server, [
  /async function buildSeededMailActivityPayload[\s\S]*?return await fetchAddressTransactions\(address,\s*network\);[\s\S]*?fetchAddressTransactionsViaMempoolPagination\(/,
  /const seededConfirmedMail = \(seededMailActivityState\?\.activity \?\? \[\]\)\.filter/,
  /missingSeededMailEvents\.push\(missing\)/,
  /missingSeededInceptionBondEvents\.push\(missing\)/,
  /missingSeededInfinityBondEvents\.push\(missing\)/,
  /loggedInceptionBondFlowSats >= seededInceptionBondFlowSats/,
  /loggedInfinityBondFlowSats >= seededInfinityBondFlowSats/,
]);

expectAll("token sales must be searchable in Log by txid and participants", server, [
  /participants:\s*\[\s*sale\.buyerAddress,\s*sale\.sellerAddress,\s*sale\.registryAddress,\s*\]/,
  /kind:\s*"token-sale"/,
  /tokenId:\s*sale\.tokenId/,
  /tokenStateLogExpectations\(tokenState\)/,
  /missingTokenLogEvents\.push\(missing\)/,
]);

expectAll("token market history reads merge direct DB event overlays", server, [
  /proofIndexTokenMarketHistoryOverlayPayload/,
  /async function tokenHistoryPayload[\s\S]*?if \(workMarketHistoryKind && network === "livenet"\)[\s\S]*?proofIndexTokenMarketHistoryOverlayPayload\(/,
  /mergeTokenHistoryPageWithOverlay\(page,\s*overlayPage,\s*pagination\)/,
]);

expectAll("WORK transfer history keeps height, hash, and snapshot on one exact tip", server, [
  /function tokenHistoryPageWithCanonicalWorkTransferValues\([\s\S]*?indexedThroughBlock: proofIndexPayloadIndexedThroughBlock\(summary\)[\s\S]*?indexedThroughBlockHash: summary\.indexedThroughBlockHash[\s\S]*?snapshotId: summary\.snapshotId/,
]);

expectAll("proof index token history merges market event rows", proofIndexReader, [
  /export async function proofIndexTokenMarketHistoryOverlayPayload/,
  /e\.kind = ANY\(\$2::text\[\]\)/,
  /tokenHistoryItemFromMarketEventPayload/,
  /mergeTokenHistoryPages\(\s*snapshotPage,\s*marketOverlayPage/,
]);

expectAll("log history searches fall back to direct DB event rows", proofIndexReader, [
  /logHistoryPageFromSnapshot/,
  /requestedKind \|\| pagination\.query/,
  /lower\(e\.payload::text\) LIKE/,
  /source:\s*"proof-indexer"/,
]);
const publicLogKinds = /const PUBLIC_LOG_EVENT_KINDS = new Set\(\[([\s\S]*?)\]\);/u.exec(
  proofIndexReader,
)?.[1] ?? "";
const backfillPublicLogKinds =
  /const PUBLIC_LOG_EVENT_KINDS = new Set\(\[([\s\S]*?)\]\);/u.exec(
    proofIndexerBackfill,
  )?.[1] ?? "";
expect(
  "public Log must exclude invalid protocol attempts",
  !/"token-event-invalid"/u.test(publicLogKinds),
);
for (const kind of [
  "dns-buy",
  "dns-delist",
  "dns-list",
  "dns-register",
  "dns-seal",
  "dns-transfer",
  "dns-update",
]) {
  expect(
    `public Log reader must include canonical DNS action ${kind}`,
    publicLogKinds.includes(`"${kind}"`),
  );
  expect(
    `public Log backfill must include canonical DNS action ${kind}`,
    backfillPublicLogKinds.includes(`"${kind}"`),
  );
}
expectAll("public Log SQL counts valid confirmed or pending actions only", proofIndexReader, [
  /const conditions = \[[\s\S]*?"e\.valid = true"[\s\S]*?"e\.status IN \('confirmed', 'pending'\)"[\s\S]*?"e\.kind = ANY\(\$2::text\[\]\)"/,
  /export async function proofIndexCanonicalActivityPayload\(\s*network,\s*options = \{\},?\s*\)[\s\S]*?AND e\.valid = true[\s\S]*?AND e\.status IN \('confirmed', 'pending'\)[\s\S]*?AND e\.kind = ANY\(\$2::text\[\]\)/,
  /e\.status = 'confirmed'[\s\S]*?e\.updated_at <= \$\{snapshotTimeParam\}::timestamptz[\s\S]*?e\.status = 'pending'[\s\S]*?pendingLogSnapshotTimeSql\(/,
]);
expectAll("canonical ledger can read direct proof-index event rows", proofIndexReader, [
  /export async function proofIndexCanonicalActivityPayload\(\s*network,\s*options = \{\},?\s*\)/,
  /FROM proof_indexer\.events e/,
  /const rows = rowsWithSharedRawTransactions\(result\.rows\);[\s\S]*?normalizeHistoryEventRows\(rows,\s*network\)/,
  /source:\s*"proof-indexer-events"/,
]);
expectAll("bond-family mail normalization spans DB reads", proofIndexReader, [
  /const INFINITY_BOND_MEMO = "powb"/,
  /const INCEPTION_BOND_MEMO = "incb"/,
  /const BOND_TAGS = \[/,
  /function bondTagForEventPayload\(payload,\s*row = \{\}\)/,
  /function normalizeEventPayload\(payload,\s*row = \{\}\)/,
  /(?:export\s+)?function normalizeHistoryEventItem\(\s*item,\s*network,\s*\{\s*publicOnly = false\s*\}\s*=\s*\{\}\s*,?\s*\)/,
  /function normalizeHistoryEventRows\(rows,\s*network,\s*options = \{\}\)/,
  /function eventKindSqlCondition\(kind,\s*addValue\)/,
  /normalizeHistoryEventItem\(normalizeEventPayload\(item\),\s*network,\s*\{/,
  /filters\.push\(eventKindSqlCondition\(kind,\s*addValue\)\)/,
  /items: normalizeHistoryEventRows\(rowsResult\.rows,\s*network/,
]);
expectAll("Infinity and Inception recipient-credit markets are wired", server + app + routeRegistry, [
  /const POWB_TOKEN_TICKER = "POWB"/,
  /const POWB_REGISTRY_ID = "infinity@proofofwork.me"/,
  /const INCB_TOKEN_TICKER = "INCB"/,
  /const INCB_REGISTRY_ID = "inception@proofofwork.me"/,
  /const BOND_TOKEN_CONFIGS = \[INFINITY_BOND_CONFIG, INCEPTION_BOND_CONFIG\]/,
  /function tokenPayloadHasKnownMainnetHistory[\s\S]*?hasCanonicalEmptyDefinition[\s\S]*?INCB_TOKEN_ID/,
  /function bondRecipientMintsFromActivityItem\(item,\s*network,\s*config\)/,
  /function infinityBondChartPointsFromEvents\(/,
  /const chartPoints = infinityBondChartPointsFromEvents\([\s\S]*?config/,
  /const confirmedBondActions = confirmedActivity\.filter\([\s\S]*?isBondActivityItem\(item,\s*config\)/,
  /const bondMintFlow = sumIntegerValues\([\s\S]*?confirmedBondActions,[\s\S]*?activityAmountSats[\s\S]*?const bondMintFlowSats = bondMintFlow\.toString\(\)/,
  /async function bondSummaryFromCanonicalLedger\([\s\S]*?bondSummaryPayloadFromLedger\(\{[\s\S]*?btcUsdQuote,[\s\S]*?\},\s*config\)/,
  /async function bondSummaryPayload\(network,\s*fresh\s*=\s*false,\s*config\)[\s\S]*?summaryCanonicalLedgerPayload\(network,\s*fresh\)[\s\S]*?bondSummaryFromCanonicalLedger\(\s*ledger,\s*network,\s*fresh,\s*config,?\s*\)[\s\S]*?config\.displayName/,
  /item\.recipients[\s\S]*?recipient\.amountSats[\s\S]*?recipient\.address/,
  /minterAddress:\s*recipientMint\.minterAddress/,
  /url\.pathname === "\/api\/v1\/infinity-summary"/,
  /url\.pathname === "\/api\/v1\/inception-summary"/,
  /function isInfinityRoute\(\)/,
  /function isInceptionRoute\(\)/,
  /function InfinityApp\(/,
  /embedded\?:\s*boolean/,
  /activeFolder === "infinity"/,
  /activeFolder === "inception"/,
  /openFolder\("infinity"\)/,
  /openFolder\("inception"\)/,
  /refreshInfinity\(false,\s*true,\s*activeBondConfig\)/,
  /function InfinityBondChart\(/,
  /function InfinityBondMarketPanel\(/,
  /\{bondConfig\.ticker\} Sale Tickets/,
  /\{bondConfig\.ticker\} Sales & Listings Log/,
  /fetchBondSummary\(config,\s*fresh\)/,
  /submitBond=\{createInfinityBond\}/,
  /address:\s*resolvedRecipient\.paymentAddress/,
  /minterAddress:\s*mailRecipient\.address/,
]);
expectAll(
  "POWB and INCB hard-price AMO declaration is explicit and buildable",
  bondHardPriceDeclaration +
    bondHardPriceDeclarationBuilder +
    bondHardPriceDeclarationPreparation +
    packageJson,
  [
    /BOND_HARD_PRICE_DECLARATION_EVIDENCE_MODEL =\s*"canonical-bond-hard-price-declaration-evidence-v1"/,
    /buildBondHardPriceDeclarationText/,
    /bondHardPriceDeclarationCommitment/,
    /bondHardPriceDeclarationOnChainDraft/,
    /bondHardPriceDeclarationCarrierEvidence/,
    /bondHardPriceDeclarationTransactionEvidence/,
    /canonicalProtocolCandidateFromOutput/,
    /firstInputPrevoutScriptPubKey/,
    /evidenceComplete =[\s\S]*?carrier !== null[\s\S]*?authorityScriptPubKey ===/,
    /"ProofOfWork\.Me POWB and INCB Hard-Price Bond AMO Declaration"/,
    /BOND_HARD_PRICE_DECLARATION_AUTHORITY_ADDRESS =\s*"1F1p9UEHuH5KTFR7Zsx93Khdrqhj6t5nFv"/,
    /BOND_HARD_PRICE_DECLARATION_AUTHORITY_SCRIPT_PUBKEY =\s*"76a91499b91dd27a616a71c0a1e9db6a86ceb8cff284c588ac"/,
    /BOND_HARD_PRICE_DECLARATION_AUTH_VERSION = "pwt-sale-v1"/,
    /BOND_HARD_PRICE_DECLARATION_LIFECYCLE =\s*"list5\/seal5\/buy5\/delist5"/,
    /"a3d0bc8528f91dfc52400a885bed7e49235396aa82aa9f95db41be629f1d5562"/,
    /"3cb25745f937f2b4e5508e5400189fe8fe679cd8e84bfa1e9176d70c9761f15d"/,
    /"infinity@proofofwork\.me"/,
    /"inception@proofofwork\.me"/,
    /declarationEvidenceRule=this declaration is valid only when its transaction is confirmed and canonical/,
    /declarationSelectionRule=the earliest exact valid declaration transaction by confirmed block height then transaction index is authoritative/,
    /activation=the first confirmed block after this declaration transaction/,
    /valueSignalRule=mail recipients, self-send outputs, attached WORK, additional payments, and miner fee can signal value/,
    /quantityRule=the seller chooses any positive whole POWB or INCB quantity/,
    /priceRule=the seller chooses an exact positive integer total proof price/,
    /hardPriceRule=confirmation freezes the signed pwt-sale-v1 quantity, price/,
    /nonRepricingRule=a later seal, buy, delist attempt, transfer, bond, floor move, network-value change, or WORK value change cannot derive a different amount or reprice the listing/,
    /workSeparationRule=POWB and INCB are not governed WORK units/,
    /settlementRule=a confirmed bond listing may be sealed, bought, or delisted only against its frozen signed terms/,
    /issuanceSeparationRule=POWB and INCB issuance remains bound to confirmed Infinity Bond and Inception Bond projections/,
    /implementationRule=the open-source ProofOfWork\.Me computer enforces this rule from canonical confirmed ProofOfWork state/,
    /"build:bond-hard-price-declaration":\s*"node scripts\/build-bond-hard-price-declaration\.mjs"/,
    /"prepare:bond-hard-price-declaration":\s*"node scripts\/prepare-bond-hard-price-declaration\.mjs"/,
    /bondHardPriceDeclarationCommitment/,
    /bondHardPriceDeclarationOnChainDraft/,
    /The presentation newline is not part of declaration\.text or either hash/,
    /process\.stdout\.write\(\s*`\$\{JSON\.stringify\(bondHardPriceDeclarationOnChainDraft\(\), null, 2\)\}\\n`,/,
  ],
);
expectAll("Inception issuance is fixed from the exact green H-1 WORK snapshot", server, [
  /"canonical-pre-bond-live-network-value-v2"/,
  /"canonical-summary-h-minus-one-v1"/,
  /"fixed-incb-issuance-plus-market-flow-v1"/,
  /function canonicalInceptionValueSnapshotCheckpoint\(/,
  /async function canonicalInceptionIssuanceOptions\(/,
  /function inceptionIssuanceCheckpoint\(/,
  /issuanceCheckpointMode:\s*"bond-transaction-provenance"/,
  /issuanceCheckpointBlockHeight/,
  /issuanceCheckpointBlockHash/,
  /issuanceCheckpointBlockIndex/,
  /issuanceValueSnapshotId/,
  /issuanceValueSnapshotBlockHeight/,
  /issuanceValueSnapshotBlockHash/,
  /issuanceValueSnapshotCanonicalSummaryHash/,
  /issuanceValueSnapshotWorkNetworkValueSats/,
  /attachedWorkAmountSubatoms:\s*attachedWorkAmountSubatoms\.toString\(\)/,
  /attachedWorkLiveFloorAtSendSats/,
  /attachedWorkLiveValueAtSendSats/,
  /issuanceValuationFixedAtSend:\s*true/,
  /networkValueAccountingModel/,
]);
expectAll(
  "INCB index repair is exact, transactional, scoped, and pre-bond pinned",
  proofIndexerBackfill + proofIndexReader,
  [
    /--repair-incb-issuance/,
    /complete pinned 46-mint historical INCB issuance set/,
    /CANONICAL_INCB_ISSUANCE_REPAIR_EXPECTATION_ROWS/,
    /acceptedMints:\s*46/,
    /parentBondEvents:\s*47/,
    /directProofIssuanceUnits:\s*"27386"/,
    /attachedWorkIssuanceUnits:\s*"224847713398420540"/,
    /confirmedSupply:\s*"224847713398447926"/,
    /networkValueQ8:\s*"22484771339844794793582060"/,
    /issuanceDustQ8:\s*"2193582060"/,
    /dd743fb69c519200cc190627219ba34ca2e63e6893e600b73e9aee8d4dac8fa4/,
    /000000000000000000016ea78b0d57a7979de3542518c8690a1e5a808e691cc5/,
    /\["dd743fb69c519200cc190627219ba34ca2e63e6893e600b73e9aee8d4dac8fa4","000000000000000000016ea78b0d57a7979de3542518c8690a1e5a808e691cc5",957950,382,"1BPVvi1GK4QkfqFMU4jHGjsQjyGwjJJJ7x","546",0,"3644060","","1421798915","1421799461","546"/,
    /\["a22d5e3c5f9325360f23d79c277ce3fee5f27a0d4d180a60054caaaf1312884b","00000000000000000000296088f006957c756fa7a1d6f9da3af2a647d7a36996",959004,1781/,
    /\["number", "string"\]\.includes\(row\?\.work_network_value_sats_type\)/,
    /async function canonicalIncbIssuanceRepairTarget\(/,
    /async function repairCanonicalIncbIssuance\(/,
    /function canonicalIncbHistoricalMintAggregate\(/,
    /function assertCanonicalIncbHistoricalBaselineAggregate\(/,
    /async function verifiedCanonicalIncbHistoricalBaselineAggregate\(/,
    /verifiedCanonicalIncbHistoricalBaselineAggregate\(client\)/,
    /has no pinned historical oracle/,
    /canonicalIncbRepairIntegerEquals/,
    /await client\.query\("BEGIN"\)/,
    /LOCK TABLE proof_indexer\.ledger_snapshots IN SHARE ROW EXCLUSIVE MODE/,
    /INCB_MISSING_ATOMIC_METADATA_REPAIR_REASON/,
    /kind = 'token-event-invalid'[\s\S]*?attemptedKind[\s\S]*?'token-mint'[\s\S]*?INCB_MISSING_ATOMIC_METADATA_REPAIR_REASON/,
    /DELETE FROM proof_indexer\.events[\s\S]*?kind = 'token-event-invalid'[\s\S]*?lower\(COALESCE\(payload->>'tokenId', ''\)\) = \$4/,
    /const upsert = await upsertEvent\([\s\S]*?sourceLabelForProtocolItem\(integrityItem\)[\s\S]*?integrityItem/,
    /rebuildConfirmedCreditBalancesFromCanonicalEvents\([\s\S]*?supplyCorrectionMode:\s*"canonical-incb-issuance-repair"[\s\S]*?supplyCorrectionTokenIds:\s*\[INCB_TOKEN_ID\][\s\S]*?tokenIds:\s*\[INCB_TOKEN_ID\]/,
    /finalBlockHash[\s\S]*?bitcoinRpc\("getblockhash",\s*\[target\.height\]\)[\s\S]*?finalBlock[\s\S]*?bitcoinRpc\("getblock",\s*\[finalBlockHash,\s*1\]\)[\s\S]*?finalTxids\[target\.blockIndex\]/,
    /finalRaw[\s\S]*?bitcoinRpc\("getrawtransaction",\s*\[[\s\S]*?target\.txid[\s\S]*?true/,
    /canonicalBlockScanSnapshotPredicate[\s\S]*?NOT COALESCE\(source_hashes \? 'canonicalSummary', false\)[\s\S]*?COALESCE\(source_hashes \? 'blockScan', false\)[\s\S]*?payload->>'source' = 'proof-indexer-block-scan'/,
    /DELETE FROM proof_indexer\.ledger_snapshots[\s\S]*?AND NOT \(\$\{canonicalBlockScanSnapshotPredicate\}\)[\s\S]*?snapshot_id = ANY\(\$2::text\[\]\)/,
    /await client\.query\("ROLLBACK"\)/,
    /function incbIssuanceMetadataFault\(/,
    /function assertCanonicalIncbCurrentProjection\(/,
    /issuanceValuationFixedAtSend/,
  ],
);
const canonicalIncbRepairSource = sourceSliceBetween(
  proofIndexerBackfill,
  /async function repairCanonicalIncbIssuance\(/,
  /async function canonicalIdRepairTarget\(/,
);
expect(
  "INCB repair must not delete pure block-scan checkpoints wholesale",
  !/DELETE FROM proof_indexer\.ledger_snapshots WHERE network = \$1/.test(
    canonicalIncbRepairSource,
  ),
);
expect(
  "INCB repair must not use stored confirmed mint rows as an oracle",
  !/canonicalIncbStoredConfirmedMint|repair-incb-issuance-stored-mint/.test(
    proofIndexerBackfill,
  ),
);
expect(
  "bond apps must use the dedicated parameterized market panel",
  /<InfinityBondMarketPanel/.test(infinityAppSource) &&
    !/<TokenMarketplacePanel/.test(infinityAppSource),
);
expectAll("Growth surfaces both bond families as first-class product lanes", app, [
  /\|\s*"infinity-bond"/,
  /\|\s*"inception-bond"/,
  /infinityBondFlowSats:\s*number/,
  /infinityBondSats:\s*number/,
  /infinityBondActions:\s*number/,
  /inceptionBondFlowSats:\s*number/,
  /inceptionBondSats:\s*number/,
  /inceptionBondActions:\s*number/,
  /function isInfinityBondActivityItem\(item:\s*PowActivityItem\)/,
  /function isInceptionBondActivityItem\(item:\s*PowActivityItem\)/,
  /confirmedValueTokenMints = confirmedTokenMints\.filter\([\s\S]*?!BOND_TOKEN_IDS\.has\(mint\.tokenId\)/,
  /const infinityBondFlowSats = confirmedActivity[\s\S]*?\.filter\(isInfinityBondActivityItem\)/,
  /const inceptionBondFlowSats = confirmedActivity[\s\S]*?\.filter\(isInceptionBondActivityItem\)/,
  /const infinityBondSats =[\s\S]*?infinityBondFlowSats \* GROWTH_MODEL_INPUTS\.valueMultiple/,
  /const inceptionBondSats =[\s\S]*?inceptionBondFlowSats \* GROWTH_MODEL_INPUTS\.valueMultiple/,
  /infinityBondSats \+/,
  /inceptionBondSats \+/,
  /infinityBondActions =[\s\S]*?confirmedActivity\.filter\(isInfinityBondActivityItem\)\.length/,
  /inceptionBondActions =[\s\S]*?confirmedActivity\.filter\(isInceptionBondActivityItem\)\.length/,
]);
expect(
  "Growth product cards include Infinity/POWB and Inception/INCB bond value",
  /name="Infinity"/.test(growthWorkspaceSource) &&
    /InfinityIcon/.test(growthWorkspaceSource) &&
    /actualValue\.infinityBondSats/.test(growthWorkspaceSource) &&
    /actualValue\.infinityBondFlowSats/.test(growthWorkspaceSource) &&
    /name="Inception"/.test(growthWorkspaceSource) &&
    /actualValue\.inceptionBondSats/.test(growthWorkspaceSource) &&
    /actualValue\.inceptionBondFlowSats/.test(growthWorkspaceSource) &&
    /bond actions/.test(growthWorkspaceSource),
);
expectAll("backfill writes both mail bond families as projections", proofIndexerBackfill, [
  /const INFINITY_BOND_MEMO = "powb"/,
  /const INCEPTION_BOND_MEMO = "incb"/,
  /const BOND_TAGS = \[/,
  /function bondTagForItem\(item,\s*kind = rawEventKind\(item\)\)/,
  /return bondTagForItem\(item,\s*kind\)\?\.kind \?\? kind/,
  /stableEventKeyKind\(item,\s*kind,\s*sourceLabel\)/,
  /Boolean\(bondTagForKind\(projectionKind\)\)/,
  /proofIndexCanonicalMailProjectionRows\([\s\S]*?canonicalEventRow \? \[canonicalEventRow\] : \[\][\s\S]*?mailRow\.body_text/,
]);

expectAll("all confirmed token state rows must be searchable in Log", server, [
  /function tokenStateLogExpectations\(tokenState\)/,
  /const activeListingKeys = new Set\([\s\S]*?tokenState\?\.listings[\s\S]*?activeListingKeys\.has\(`\$\{tokenId\}:\$\{listingId\}`\)[\s\S]*?continue/,
  /const closedTxid = listing\?\.closedTxid;[\s\S]*?!closedTxid/,
  /function activityCoverageByTxidKind\(activity\)/,
  /kind:\s*"token-transfer"/,
  /kind:\s*"token-listing-sealed"/,
  /activityByTxidKind\.get\(\s*`\$\{expected\.kind\}:\$\{expected\.txid\}`/,
  /"token-events-logged"/,
]);

expectAll("marketplace mutation fees are first-class network value", server, [
  /const MARKETPLACE_MUTATION_KINDS = new Set/,
  /MARKETPLACE_MUTATION_KINDS\.has\(item\.kind\)/,
  /const marketplaceFlowSats =\s*marketplaceSaleVolumeSats \+ marketplaceMutationFeeSats/,
  /marketplaceFlowSats \* GROWTH_MODEL_INPUTS\.valueMultiple/,
  /"marketplace-mutation-fees-counted"/,
  /"marketplace-value-includes-mutation-fees"/,
]);

expectAll("DNS is a first-class canonical Growth input", server + proofIndexReader + app, [
  /const DNS_REGISTRY_ACTIVITY_KINDS = new Set/,
  /const DNS_MARKETPLACE_MUTATION_KINDS = new Set/,
  /const DNS_ACTIVITY_KINDS = new Set/,
  /DNS_REGISTRY_ACTIVITY_KINDS\.has\(item\.kind\)/,
  /DNS_MARKETPLACE_MUTATION_KINDS\.has\(item\.kind\)/,
  /function dnsLogSearchQueryAlias/,
  /e\.kind LIKE 'dns-%'/,
  /function dnsHistoryDisplayItem/,
  /displayName: displayName \|\| undefined/,
  /dnsRegistryFlowSats \* GROWTH_MODEL_INPUTS\.valueMultiple/,
  /dnsMarketplaceFeeSats \+ dnsMarketplaceVolumeSats/,
  /dnsSats/,
  /dnsTotalSats/,
  /name="DNS"/,
  /actualValue\.dnsSats/,
  /\.pow names/,
]);
expectAll("new product integration standard covers every shared product surface", readme + opReturnInfrastructure, [
  /Product Integration Standard/,
  /canonical event parsing\/replay/,
  /public Log/,
  /Growth\/network-value\/WORK-floor accounting/,
  /shared navigation/,
  /Explore Computer/,
  /product stats/,
  /production verification/,
]);
expectAll("canonical ledger imports accepted DNS registry activity", server, [
  /function dnsActivityStateForCanonicalLedger\(/,
  /"The canonical DNS registry state is unavailable\."/,
  /dnsRegistryPayload\(network\)/,
  /dnsActivityStateForCanonicalLedger\([\s\S]*?throughBlockHeight: exactHeight/,
  /dnsActivityStateForCanonicalLedger\([\s\S]*?throughBlockHeight: sourceTipHeight/,
  /dnsActivity: sourceCollectionFingerprint\(dnsActivityState\?\.activity\)/,
  /"dns-activity-counted"/,
]);
expectAll("DNS AMO mutations have their own marketplace identity family", server, [
  /DNS_MARKETPLACE_MUTATION_KINDS\.has\(kind\)[\s\S]*\? "dns"/,
  /family === "dns"[\s\S]*dnsRegistryAddressForNetwork\(item\?\.network\)/,
]);
expectAll("backfill routes DNS registry records as registry history", proofIndexerBackfill, [
  /parseWorkAmoV5RawPwdnsRecord/,
  /message\.prefix === "pwdns1:"/,
  /\["dns-register", "dns-update", "dns-transfer"\]\.includes\(kind\)/,
  /return "registry-records"/,
]);

expectAll("invalid marketplace mutations contribute no canonical fee flow", uniqueMarketplaceMutationActivitySource + confirmedActivityFlowSatsSource, [
  /item\?\.valid !== false && kinds\.has\(item\?\.kind\)/,
  /item\?\.valid !== false && kinds\.has\(item\.kind\)/,
]);
expectAll("AMO V5 legacy bootstrap carry is proved from one exact relational row", legacyBootstrapEvidenceReaderSource, [
  /sourceRows\.length !== 1/,
  /row\?\.valid !== false/,
  /row\?\.canonical_block !== true/,
  /txid !== WORK_AMO_V5_LEGACY_BOOTSTRAP_CARRY_TXID/,
  /blockHash !== WORK_AMO_V5_LEGACY_BOOTSTRAP_CARRY_BLOCK_HASH/,
  /blockHeight !== WORK_AMO_V5_LEGACY_BOOTSTRAP_CARRY_BLOCK_HEIGHT/,
  /blockIndex !== WORK_AMO_V5_LEGACY_BOOTSTRAP_CARRY_BLOCK_INDEX/,
  /protocolVout !== WORK_AMO_V5_LEGACY_BOOTSTRAP_CARRY_PROTOCOL_VOUT/,
  /recordOrdinal !== WORK_AMO_V5_LEGACY_BOOTSTRAP_CARRY_RECORD_ORDINAL/,
  /minerFeeSats !== WORK_AMO_V5_LEGACY_BOOTSTRAP_CARRY_MINER_FEE_SATS/,
  /const droppedListingEvidence =/,
  /eventKind === "token-listing"[\s\S]*?eventAmountSats ===\s*WORK_AMO_V5_LEGACY_BOOTSTRAP_CARRY_MUTATION_SATS[\s\S]*?listingCount === 1[\s\S]*?activeListingCount === 0[\s\S]*?listingStatuses\[0\] === "dropped"/,
  /const invalidOnlyReplayEvidence =/,
  /eventKind === "token-event-invalid"[\s\S]*?eventAmountSats === 0[\s\S]*?payloadAmountSats === 0[\s\S]*?payloadAuditRegistryPaymentSats ===\s*WORK_AMO_V5_LEGACY_BOOTSTRAP_CARRY_MUTATION_SATS[\s\S]*?registryPaymentOutputCount === 1[\s\S]*?saleTicketOutputCount === 1[\s\S]*?listingCount === 0[\s\S]*?activeListingCount === 0[\s\S]*?listingStatuses\.length === 0/,
  /\(!droppedListingEvidence && !invalidOnlyReplayEvidence\)/,
  /const mutationSats =\s*WORK_AMO_V5_LEGACY_BOOTSTRAP_CARRY_MUTATION_SATS/,
  /creditFixedSats = mutationSats \+ minerFeeSats/,
  /growthValueSats = mutationSats \* 5/,
  /listingCount: 1/,
  /JOIN proof_indexer\.transactions event_tx/,
  /JOIN proof_indexer\.blocks event_block/,
  /WHERE event_row\.network = \$1[\s\S]*?AND event_row\.txid = \$2/,
  /ORDER BY event_row\.event_id/,
]);
expectAll("AMO V5 legacy bootstrap carry is exact and separately reconciled", legacyBootstrapEvidenceMatcherSource + legacyBootstrapReconciliationSource + legacyBootstrapProjectionSource + verifiedWorkAmoV5ClosingStateSource, [
  /WORK_AMO_V5_LEGACY_BOOTSTRAP_CARRY_MODEL/,
  /WORK_AMO_V5_LEGACY_BOOTSTRAP_CARRY_TXID/,
  /WORK_AMO_V5_LEGACY_BOOTSTRAP_CARRY_REASON_CODE/,
  /const legacyBootstrapCarryFields = new Set\(\[[\s\S]*?"tokenMarketplaceFeeSats"[\s\S]*?"tokenTransferFlowSats"[\s\S]*?\]\)/,
  /committed !== valid \+ expectedCarry/,
  /publishedBaseNetworkValueCandidates[\s\S]*?dnsOverlay\.dnsTotalQ8/,
  /publishedBaseNetworkValueEquals\(committedBaseNetworkValueQ8\)/,
  /committedBaseNetworkValueQ8 !==\s*finalValidBaseNetworkValueQ8 \+ legacyBootstrapGrowthValueQ8/,
  /legacyBootstrapEffectiveCreditFixedQ8 =[\s\S]*?legacyBootstrapCreditRemainderQ8[\s\S]*?legacyBootstrapCreditFixedQ8/,
  /legacyBootstrapCreditFixedOverlapQ8 =\s*legacyBootstrapCreditFixedQ8 - legacyBootstrapEffectiveCreditFixedQ8/,
  /legacyBaselineCreditFixedQ8 =\s*validCreditFixedQ8 \+ legacyBootstrapEffectiveCreditFixedQ8/,
  /postActivationCreditFixedQ8 =[\s\S]*?committedCreditFixedQ8 >= legacyBaselineCreditFixedQ8[\s\S]*?committedCreditFixedQ8 - legacyBaselineCreditFixedQ8/,
  /publishedCreditFixedQ8Matches[\s\S]*?publishedValidCreditFixedQ8 === validCreditFixedQ8[\s\S]*?publishedValidCreditFixedQ8 === legacyBaselineCreditFixedQ8[\s\S]*?publishedValidCreditFixedQ8 === committedCreditFixedQ8/,
  /const baseState = reconciliation\.validBaseState/,
  /const dnsOverlay =[\s\S]*?workAmoV5DnsGrowthOverlayFromActualValue/,
  /const baseNetworkValueQ8 = value\.baseNetworkValueQ8/,
  /workAmoV5ExactValueAliases\(\s*"baseNetworkValue",\s*baseNetworkValueQ8/,
  /workAmoV5ExactValueAliases\("creditFixed", creditFixedQ8\)/,
  /marketplaceFeeSats:\s*Number\(marketplaceFee\)/,
  /legacyBootstrapMarketplaceCarrySats:/,
  /legacyBootstrapCreditFixedQ8:/,
  /proofIndexWorkAmoLegacyBootstrapCarryEvidence\(network\)/,
  /legacyBootstrapEvidence\?\.complete !== true/,
  /workAmoV5LegacyBootstrapReconciliation\(/,
  /reconciliation\.valid !== true/,
]);
expectAll("credit frozen value proves valid flows plus the explicit legacy carry", exactCreditFrozenValueComponentsSource, [
  /legacyCreditFixedQ8Present/,
  /legacyCreditFixedSatsPresent/,
  /legacyCreditFixedQ8Present !== legacyCreditFixedSatsPresent/,
  /BigInt\(legacyCreditFixedQ8\) !==\s*BigInt\(legacyCreditFixedSats\) \* VALUE_Q8_SCALE/,
  /flows\.reduce\([\s\S]*?BigInt\(legacyCreditFixedQ8\)/,
  /BigInt\(legacyCreditFixedQ8\) \+[\s\S]*?BigInt\(postActivationCreditFixedQ8\)/,
]);
expectAll("marketplace consistency counts confirmed valid fees with exact legacy carry handling", marketplaceMutationEqualitySource + marketplaceMutationFeeHelperSource, [
  /numbersAgree\(marketplaceFeeSats, marketplaceMutationFeeSats\)/,
  /marketplaceMutationFeesCountedOk\([\s\S]*?marketplaceMutationFeeSats,[\s\S]*?confirmedMarketplaceMutationFeeSats,[\s\S]*?legacyBootstrapMarketplaceCarrySats/,
  /function marketplaceMutationFeesCountedOk[\s\S]*?numbersAgree\(marketplaceMutationFeeSats, confirmedMarketplaceMutationFeeSats\)[\s\S]*?legacyBootstrapMarketplaceCarrySats <= 0[\s\S]*?confirmedMarketplaceMutationFeeSats \+[\s\S]*?legacyBootstrapMarketplaceCarrySats/,
]);
expect(
  "marketplace fee equality permits already-counted or exact proven legacy bootstrap carry",
  /function marketplaceMutationFeesCountedOk[\s\S]*?return true;[\s\S]*?return false;[\s\S]*?return numbersAgree/u.test(
    marketplaceMutationFeeHelperSource,
  ) &&
    !/WORK_AMO_V5_LEGACY_BOOTSTRAP_CARRY_MUTATION_SATS/u.test(
      marketplaceMutationEqualitySource + marketplaceMutationFeeHelperSource,
    ),
);

expectAll("confirmed token protocol failures stay diagnosable", server, [
  /invalidEvents:\s*\[\]/,
  /reason:\s*"no-valid-token-event"/,
  /reasonCode:\s*"insufficient-spendable-balance"/,
  /availableAmount:\s*spendableBalance/,
  /function insufficientTokenBalanceInvalidEvent\([\s\S]*?attemptedAmount:\s*attemptedFields\.amount/,
  /auditMinerFeeSats:\s*minerFeeSats/,
  /auditRegistryPaymentSats:\s*originalRegistrySats/,
  /auditTotalCostSats:\s*minerFeeSats \+ originalRegistrySats/,
  /\["invalid-events",\s*"invalidEvents"\]/,
  /invalidTokenEvents:\s*confirmedItemCount\(tokenState\?\.invalidEvents\)/,
]);
expectAll("invalid credit costs stay audit-only", proofIndexReader, [
  /function tokenInvalidAuditCosts\([\s\S]*?auditMinerFeeSats[\s\S]*?auditRegistryPaymentSats[\s\S]*?auditTotalCostSats/,
  /function canonicalRawTransactionMinerFeeSats\([\s\S]*?canonicalBlockScan[\s\S]*?valueSats[\s\S]*?100_000_000/,
  /function eventRowPayload\([\s\S]*?invalidTokenEvent[\s\S]*?amountSats:\s*0[\s\S]*?minerFeeSats:\s*0[\s\S]*?registryMutationFeeSats:\s*0/,
  /function tokenInvalidEventFromRow\([\s\S]*?amountSats:\s*0[\s\S]*?auditCosts[\s\S]*?minerFeeSats:\s*0[\s\S]*?registryMutationFeeSats:\s*0/,
]);

expectAll("WORK fresh replay favors correctness over recent-page luck", server, [
  /WORK_TOKEN_CANONICAL_FRESH_WAIT_MS/,
  /WORK_TOKEN_LIVE_HISTORY_MAX_TXS[\s\S]*?WORK_TOKEN_LIVE_DELTA_MAX_TXS/,
  /scope === WORK_TOKEN_ID[\s\S]*?WORK_TOKEN_CANONICAL_FRESH_WAIT_MS[\s\S]*?WORK_FLOOR_FRESH_WAIT_MS/,
]);

expectAll("summary routes cache only non-fresh canonical payloads", server, [
  /const workSummaryResponsePayload = async \(\) => \{[\s\S]*?summaryPayloadWithCanonicalProvenance\([\s\S]*?"work-summary"/,
  /if \(!freshRead\) \{[\s\S]*?cachedJsonResponse\([\s\S]*?`work-summary:\$\{network\}:\$\{compactRead \? "compact" : "full"\}`,[\s\S]*?workSummaryResponsePayload,[\s\S]*?READ_CACHE_CONTROL,[\s\S]*?RESPONSE_CACHE_TTL_MS,[\s\S]*?0,/,
  /jsonResponse\([\s\S]*?await workSummaryResponsePayload\(\),[\s\S]*?FRESH_READ_CACHE_CONTROL/,
  /const marketplaceSummaryResponsePayload = \(\) => withMarketplaceReadPhases\(async \(\) => \{[\s\S]*?return withWorkMarketplaceV4Metadata\(\s*await measureMarketplaceReadPhase\(\s*"confirmed-barrier",\s*\(\) => summaryPayloadWithCanonicalProvenance\(\s*marketplaceSummary,\s*network,\s*freshRead,\s*"marketplace-summary"/,
  /if \(!freshRead\) \{[\s\S]*?cachedJsonResponse\([\s\S]*?`marketplace-summary:\$\{network\}:\$\{compactRead \? "compact" : "full"\}`,[\s\S]*?marketplaceSummaryResponsePayload,[\s\S]*?READ_CACHE_CONTROL,[\s\S]*?RESPONSE_CACHE_TTL_MS,[\s\S]*?0,/,
  /jsonResponse\([\s\S]*?await marketplaceSummaryResponsePayload\(\),[\s\S]*?FRESH_READ_CACHE_CONTROL/,
]);

expectAll("indexer parity exposes compact failure buckets", proofIndexerParity, [
  /function parityFailureSummary\(checks\)/,
  /knownHistoricalWorkAmoV5Warnings/,
  /activeInvariantFailures/,
  /compactFailureSummary: failureSummary/,
]);

expectAll("summary route readiness separates staleness, latency, and V8 parity", summaryRouteReadiness, [
  /WORK_AMO_V8_DECLARATION_TXID/,
  /function pushV8Issues\(issues, work, marketplace\)/,
  /"stale-readiness"/,
  /"route-latency-warning"/,
  /"work-amo-v8-cross-route-mismatch"/,
  /activeInvariantFailures/,
  /process\.exitCode = 1/,
]);

expectAll("endpoint caches cannot bypass the ledger", server, [
  /jsonResponse\(\s*response,\s*200,\s*await logPayloadWithDnsSubdomainAuthority\(await mergedLogActivityPayload\(network\),\s*network\)/,
  /summaryPayloadWithCanonicalProvenance\(\s*await growthSummaryPayload\(network,\s*freshRead\)/,
  /attachLedgerMetadata\(\s*\{[\s\S]*?ledgerTokenStateForScope\(ledger,\s*scope\)[\s\S]*?indexedAt:\s*ledger\.generatedAt[\s\S]*?\},\s*ledger,?\s*\)/,
  /return payload\.snapshotId[\s\S]*?\.\.\.page[\s\S]*?ledgerGeneratedAt:\s*payload\.ledgerGeneratedAt[\s\S]*?snapshotId:\s*payload\.snapshotId/,
]);

expectAll("fresh reads do not rebuild the ledger in a tight loop", server, [
  /ledgerPayloadAgeMs\(cached\.payload,\s*now\)\s*<\s*LEDGER_FRESH_MIN_INTERVAL_MS/,
  /if \(url\.pathname === "\/api\/v1\/activity" \|\| url\.pathname === "\/api\/v1\/log"\)[\s\S]*?if \(freshRead\)[\s\S]*?await freshProofIndexLogPayload\(network\)/,
]);

expect(
  "growth-summary route no longer uses its old per-endpoint JSON cache",
  !/cachedJsonResponse\(\s*response,\s*`growth-summary:\$\{network\}`/.test(
    server,
  ),
);

expect(
  "activity route no longer uses its old per-endpoint JSON cache for normal reads",
  !/cachedJsonResponse\(\s*response,\s*`activity:\$\{network\}`/.test(server),
);

expectAll("frontend Log items retain participant and token fields", app, [
  /participants\?:\s*string\[\]/,
  /tokenId\?:\s*string/,
]);
const logSearchTarget = sourceSliceBetween(
  app,
  /async function loadActivityTarget\(/u,
  /function changeActivityQuery\(/u,
);
expectAll("Log searches transaction IDs and resolved participant addresses through the same history reader", logSearchTarget, [
  /if \(txidOnly\) \{\s*const normalizedTxid = query\.toLowerCase\(\);/u,
  /fetchGlobalActivityHistoryRead\(network,\s*\{[^}]*?query: normalizedTxid,\s*signal,\s*\}, requestIsActive/u,
  /fetchGlobalActivityHistoryRead\(network,\s*\{[^}]*?query: resolved\.paymentAddress,\s*signal,\s*\}, requestIsActive/u,
  /Log search found/,
]);
const logHistoryReader = sourceSliceBetween(
  app,
  /async function fetchGlobalActivityHistoryPage\(/u,
  /function normalizeRegistryApiState\(/u,
);
expectAll("Log history sends the submitted query to the server and preserves it during snapshot recovery", logHistoryReader, [
  /params\.set\("q", options\.query\.trim\(\)\)/u,
  /fetchProofApiJson<\s*PowPaginatedApiResponse<PowActivityItem>\s*>\(`\/api\/v1\/log-history\?\$\{params\.toString\(\)\}`, targetNetwork,/u,
  /return \{ page: await fetchGlobalActivityHistoryPage\(targetNetwork, options\) \}/u,
  /const page = await fetchGlobalActivityHistoryPage\(targetNetwork,\s*\{\s*\.\.\.options, fresh: false, pageIndex: 0, snapshotId: head\.snapshotId,\s*\}\)/u,
]);

expect(
  "package exposes this live-data regression contract",
  /"check:live-data":\s*"node scripts\/check-live-data-contract\.mjs"/.test(
    packageJson,
  ),
);
expect(
  "package exposes credit mint regression checks",
  /"check:credit-mint-regressions":\s*"node scripts\/check-credit-mint-regressions\.mjs"/.test(
    packageJson,
  ),
);
expect(
  "package exposes AMO V5 protocol checks",
  /"check:work-amo-v5":\s*"node scripts\/check-work-amo-v5\.mjs"/.test(
    packageJson,
  ),
);
expect(
  "package exposes the supervised AMO V5 migration",
  /"migrate:work-amo-v5":\s*"node scripts\/migrate-work-amo-v5\.mjs"/.test(
    packageJson,
  ),
);
expect(
  "package exposes AMO V6 protocol and peak-load checks",
  /"check:work-amo-v6":\s*"node scripts\/check-work-amo-v6\.mjs"/.test(
    packageJson,
  ) &&
    /"check:work-amo-v6-peak":\s*"node --expose-gc scripts\/check-work-amo-v6-peak\.mjs"/.test(
      packageJson,
    ),
);
expect(
  "package exposes the supervised AMO V6 migration",
  /"migrate:work-amo-v6":\s*"node scripts\/migrate-work-amo-v6\.mjs"/.test(
    packageJson,
  ),
);
expect(
  "package exposes AMO V8 declaration, protocol, peak-load, and precision checks",
  /"build:work-amo-v8-declaration":\s*"node scripts\/build-work-amo-v8-declaration\.mjs"/.test(
    packageJson,
  ) &&
    /"check:work-amo-v8":\s*"node scripts\/check-work-amo-v8\.mjs && node scripts\/check-work-amo-v8-gates\.mjs"/.test(
      packageJson,
    ) &&
    /"check:work-amo-v8-peak":\s*"node --expose-gc scripts\/check-work-amo-v8-peak\.mjs"/.test(
      packageJson,
    ) &&
    /"check:work-precision-v2":\s*"node scripts\/check-work-precision-v2\.mjs"/.test(
      packageJson,
    ),
);
expect(
  "package exposes the supervised WORK precision V2 migration",
  /"migrate:work-precision-v2":\s*"node scripts\/migrate-work-precision-v2\.mjs"/.test(
    packageJson,
  ),
);
expect(
  "AMO V6 API readiness requires the dedicated V6 migration proof",
  /proofIndexWorkAmoV6MigrationReadiness/.test(server) &&
    /workAmoV6Metadata[\s\S]*?proofIndexWorkAmoV6MigrationReadiness/.test(
      server,
    ) &&
    /Number\.isSafeInteger\(WORK_AMO_V6_DECLARATION_RECORD_ORDINAL\) &&\s*WORK_AMO_V6_DECLARATION_RECORD_ORDINAL === 0/.test(
      server,
    ) &&
    /function workAmoV6ReplayInputsForBlock[\s\S]*?proofIndexWorkAmoV6MigrationReadiness\([\s\S]*?migrationReadiness\?\.ready !== true[\s\S]*?migrationReadiness\?\.active !== true[\s\S]*?migrationReadiness\?\.canonical !== true[\s\S]*?migrationReadiness\?\.confirmed !== true[\s\S]*?migrationReadiness\?\.evidenceComplete !== true/.test(
      server,
    ),
);

if (failures.length) {
  console.error("Live data contract failed:");
  for (const failure of failures) {
    console.error(`- ${failure}`);
  }
  process.exit(1);
}

console.log("Live data contract passed.");
