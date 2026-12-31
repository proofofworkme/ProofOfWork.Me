import { WORK_SUBATOM_UNIT_SCALE, WORK_TOKEN_ID } from "./work-units.mjs";
import { WORK_AMO_V5_MAX_SUPPLY, WORK_AMO_V5_INCB_TOKEN_ID, workAmoV5CanonicalPayloadCommitment } from "./work-amo-v5.mjs";

const integer = (value) => /^(0|[1-9][0-9]*)$/u.test(String(value ?? "")) ? BigInt(value) : null;
const positionKey = (value) => {
  const p = value?.position ?? value;
  return p && [p.blockHeight, p.blockTransactionIndex ?? p.blockIndex, p.protocolVout, p.recordOrdinal].join(":");
};
const equal = (a, b) => workAmoV5CanonicalPayloadCommitment(a).sha256 === workAmoV5CanonicalPayloadCommitment(b).sha256;

// A bond can mint to many thousands of recipients. Each looks up its own records.
const recordIndexes = new WeakMap();
function indexedRecords(records) {
  let index = recordIndexes.get(records);
  if (index?.length !== records.length) {
    index = { length: records.length, mints: new Map(), parents: new Map() };
    for (const record of records) {
      const projection = record.output?.projection;
      if (record.rawCandidate === true) {
        const key = `${record.txid}:${positionKey(record)}`;
        if (!index.parents.has(key)) index.parents.set(key, record);
      } else if (record.rawCandidate === false && record.protocol === "pwt1" &&
          projection?.kind === "token-mint" && projection.tokenId === WORK_AMO_V5_INCB_TOKEN_ID) {
        const key = `${record.txid}:${projection.recipientAddress}`;
        if (!index.mints.has(key)) index.mints.set(key, []);
        index.mints.get(key).push(record);
      }
    }
    recordIndexes.set(records, index);
  }
  return index;
}
const recipientMints = (mint, records) =>
  indexedRecords(records).mints.get(`${mint.txid}:${mint.minterAddress}`) ?? [];

// Native replay preserves direct and WORK-attachment issuance as separate
// derived records. The application stores one canonical mint per recipient,
// at the first of its payments.
// Prove that exact fan-in without rewriting the native event set or issuing
// either component twice. This operates only on an already verified transition.
export function canonicalIncbReplayComponents(mint, records, oracle = null) {
  if (mint?.kind !== "token-mint" || mint?.tokenId !== WORK_AMO_V5_INCB_TOKEN_ID ||
      mint?.validationMode !== "canonical-incb-bond-projection") return null;
  const fail = () => { throw new Error("Canonical INCB replay components do not bind one exact recipient mint."); };
  if (mint.confirmed !== true || mint.valid === false || mint.protocol !== "pwt1" ||
      mint.sourceBondTxid !== mint.txid || !mint.minterAddress ||
      mint.bondRecipientAddress !== mint.minterAddress || integer(mint.amountSats) !== 0n) return fail();
  const forward = Number(mint.blockHeight) >= 975611;
  if (forward) {
    if (!oracle || oracle.model !== "canonical-incb-h-minus-one-summary-witness-v1" ||
        oracle.status !== "green" || oracle.network !== "livenet" || mint.network !== oracle.network ||
        oracle.blockHeight !== mint.blockHeight - 1 ||
        !/^[0-9a-f]{64}$/u.test(oracle.blockHash) ||
        !/^[0-9a-f]{64}$/u.test(oracle.canonicalSummaryHash) ||
        !/^[0-9a-f]{24}$/u.test(oracle.snapshotId) ||
        integer(oracle.networkValueQ8) === null ||
        mint.issuanceValueSnapshotBlockHeight !== oracle.blockHeight ||
        mint.issuanceValueSnapshotBlockHash !== oracle.blockHash ||
        mint.issuanceValueSnapshotId !== oracle.snapshotId ||
        mint.issuanceValueSnapshotCanonicalSummaryHash !== oracle.canonicalSummaryHash ||
        mint.issuanceValueSnapshotWorkNetworkValueQ8 !== oracle.networkValueQ8) return fail();
  } else if (oracle) return fail();
  const candidates = [...recipientMints(mint, records)];
  const direct = candidates.filter((record) => !record.output.projection.workSendPosition);
  const paidVouts = direct.map((record) => record.output.projection.recipientVout).sort((a, b) => a - b);
  const primary = direct.find((record) => positionKey(record) === positionKey(mint));
  const attachments = candidates.filter((record) => record !== primary);
  if (!primary || primary.output.projection.recipientVout !== paidVouts[0] ||
      new Set(paidVouts).size !== paidVouts.length ||
      new Set(candidates.map(positionKey)).size !== candidates.length) return fail();
  // Canonical native order defines each cumulative recipient rounding increment.
  if (forward) candidates.sort((a, b) => a.position.protocolVout - b.position.protocolVout ||
    a.position.recordOrdinal - b.position.recordOrdinal);
  let units = 0n, directUnits = 0n, attachedUnits = 0n, attachedQ8 = 0n, subatoms = 0n;
  for (const record of candidates) {
    const p = record.output.projection;
    const witness = record.rawWitness;
    const parent = indexedRecords(records).parents.get(`${mint.txid}:${positionKey(witness?.parentPosition)}`);
    const amount = integer(p.amount);
    if (amount === null || record.derived !== true || record.chargesTransactionFee !== false ||
        record.outcome?.valid !== true || record.position?.blockHash !== mint.blockHash ||
        record.position?.blockHeight !== mint.blockHeight ||
        record.position?.blockTransactionIndex !== mint.blockIndex ||
        witness?.model !== "canonical-work-amo-v5-derived-child-v1" ||
        !parent || parent.outcome?.valid !== true || parent.protocol !== witness.parentProtocol ||
        p.chargesTransactionFee !== false || p.claimsEconomicOutputs !== false || p.economicDelta !== false ||
        p.rawCandidate !== false || !p.derivedId || p.derivedId !== witness.descriptor?.derivedId ||
        positionKey(witness.descriptor.projectionPosition) !== positionKey(record) ||
        !equal(witness.descriptor, Object.fromEntries(Object.keys(witness.descriptor).map((key) => [key, p[key]])))) return fail();
    units += amount;
    if (!p.workSendPosition) {
      if (parent.protocol !== "pwm1" || parent.output?.classification?.kind !== "inception-bond" ||
          positionKey(p.parentPosition) !== positionKey(primary.output.projection.parentPosition) ||
          (record === primary && p.recipientVout !== mint.bondRecipientVout)) return fail();
      directUnits += amount;
    } else {
      const value = integer(p.attachedWorkLiveValueAtSendQ8), quantity = integer(p.attachedWorkAmountSubatoms);
      if (parent.protocol !== "pwt1" || parent.output?.projection?.kind !== "token-transfer" ||
          parent.output.projection.tokenId !== WORK_TOKEN_ID ||
          parent.output.projection.recipientAddress !== mint.minterAddress ||
          integer(parent.output.projection.amountSubatoms) !== quantity ||
          positionKey(p.workSendPosition) !== positionKey(parent) ||
          positionKey(p.parentPosition) !== positionKey(primary.output.projection.parentPosition) ||
          !Array.isArray(p.matchedBondRecipientVouts) ||
          p.matchedBondRecipientVouts.join() !== paidVouts.join() ||
          value === null || quantity === null || quantity <= 0n || (!forward && amount !== value / 100000000n)) return fail();
      if (forward) {
        const denominator = WORK_AMO_V5_MAX_SUPPLY * WORK_SUBATOM_UNIT_SCALE;
        const before = subatoms * BigInt(oracle.networkValueQ8) / denominator;
        const after = (subatoms + quantity) * BigInt(oracle.networkValueQ8) / denominator;
        if (value !== after - before || amount !== after / 100000000n - before / 100000000n) return fail();
      }
      attachedUnits += amount; attachedQ8 += value; subatoms += quantity;
    }
  }
  if (units !== integer(mint.amount) || units !== integer(mint.confirmedIssuanceUnits) ||
      directUnits !== integer(mint.bondRecipientAmountSats) || directUnits !== integer(mint.directProofIssuanceUnits) ||
      attachedUnits !== integer(mint.attachedWorkIssuanceUnits) ||
      attachedQ8 !== integer(mint.attachedWorkLiveValueAtSendQ8) ||
      subatoms !== integer(mint.attachedWorkAmountSubatoms) ||
      integer(mint.issuanceNetworkValueQ8) !== integer(mint.directProofIssuanceUnits) * 100000000n + attachedQ8) return fail();
  return { primary, attachments, witness: candidates.map((record) => ({
    position: record.position, derivedId: record.output.projection.derivedId,
    rawWitnessSha256: workAmoV5CanonicalPayloadCommitment(record.rawWitness).sha256,
  })) };
}

// Forward-only application position binding. Native replay records are immutable.
export function bindCanonicalIncbMintPosition(mint, records, oracle) {
  if (!oracle || Number(mint?.blockHeight) < 975611) {
    throw new Error("Canonical INCB forward position binding requires its oracle witness.");
  }
  const direct = recipientMints(mint, records).filter((record) =>
    record.output.projection.recipientVout === mint.bondRecipientVout &&
    !record.output.projection.workSendPosition);
  if (direct.length !== 1) throw new Error("Canonical INCB direct recipient position is not unique.");
  const bound = {...mint, protocolVout: direct[0].position.protocolVout,
    recordOrdinal: direct[0].position.recordOrdinal};
  if (!canonicalIncbReplayComponents(bound, records, oracle)) {
    throw new Error("Canonical INCB forward position binding requires one verified mint.");
  }
  return bound;
}
