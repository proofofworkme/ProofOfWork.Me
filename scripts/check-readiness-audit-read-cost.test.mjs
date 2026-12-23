import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import {
  WORK_AMO_V5_BASE_STATE_FIELDS,
  WORK_AMO_V5_NETWORK_ACCUMULATOR_MODEL,
  WORK_AMO_V5_PAYLOAD_COMMITMENT_MODEL,
  WORK_AMO_V5_STATE_COMMITMENT_MODEL,
  workAmoV5CanonicalStateCommitment,
} from "../server/work-amo-v5.mjs";
import {
  WORK_AMO_V8_BLOCK_SEQUENCER_MODEL,
  WORK_AMO_V8_TOKEN_STATE_PREIMAGE_MODEL,
  validateWorkAmoV8BoundaryTransitionPayload,
  workAmoV8CanonicalTokenStateCommitment,
} from "../server/work-amo-v8.mjs";

const source = readFileSync(
  new URL("../server/db/proof-index-reader.mjs", import.meta.url),
  "utf8",
);
const ast = ts.createSourceFile(
  "reader.mjs", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS,
);
const audits = ast.statements.filter((node) =>
  ts.isFunctionDeclaration(node) &&
  node.name?.text === "proofIndexWorkPrecisionV2MigrationReadinessFullAudit");
assert.equal(audits.length, 1);
const audit = audits[0].getText(ast);

function boundary() {
  const previousBlockHash = "61".repeat(32);
  const blockHash = "62".repeat(32);
  const blockHeight = 1_200_001;
  const closingTokenState = {
    confirmedSupplySubatoms: "7",
    holders: [{
      address: "bc1p0uxp0axptr8rg9dndgtlwxn00j4hq8m88kg80tqd0t6045putwhq5ca7ed",
      balanceSubatoms: "7",
    }],
    listings: [],
  };
  const commitment = (byte) => ({
    model: WORK_AMO_V5_PAYLOAD_COMMITMENT_MODEL,
    payloadBytes: 1,
    sha256: byte.repeat(32),
  });
  const state = (throughBlockHash, throughBlockHeight) => ({
    baseState: Object.fromEntries(
      WORK_AMO_V5_BASE_STATE_FIELDS.map((field) => [field, "0"]),
    ),
    creditFixedQ8: "1",
    creditMovementFrozenValueQ8: "0",
    genericTokenStateCommitment: commitment("51"),
    idStateCommitment: commitment("52"),
    model: WORK_AMO_V5_NETWORK_ACCUMULATOR_MODEL,
    movements: [],
    network: "livenet",
    networkValueQ8: "1",
    quoteHead: null,
    throughBlockHash,
    throughBlockHeight,
    tokenStateCommitment:
      workAmoV8CanonicalTokenStateCommitment(closingTokenState),
  });
  const openingSufficientState = state(previousBlockHash, blockHeight - 1);
  const closingSufficientState = state(blockHash, blockHeight);
  const openingStateCommitment =
    workAmoV5CanonicalStateCommitment(openingSufficientState);
  const closingStateCommitment =
    workAmoV5CanonicalStateCommitment(closingSufficientState);
  const shared = {
    blockAtomic: true,
    blockHash,
    blockHeight,
    complete: true,
    feeOnce: true,
    invalidZero: true,
    model: WORK_AMO_V8_BLOCK_SEQUENCER_MODEL,
    network: "livenet",
    previousBlockHash,
    workTokenStateModel: WORK_AMO_V8_TOKEN_STATE_PREIMAGE_MODEL,
  };
  return {
    ...shared,
    closingNetworkValueQ8: "1",
    closingStatePayloadBytes: closingStateCommitment.payloadBytes,
    closingStateSha256: closingStateCommitment.sha256,
    openingNetworkValueQ8: "1",
    openingStatePayloadBytes: openingStateCommitment.payloadBytes,
    openingStateSha256: openingStateCommitment.sha256,
    payload: {
      ...shared,
      closingStateCommitment,
      closingSufficientState,
      closingTokenState,
      closingWorkProjection: { transfers: [{ amount: "7" }] },
      openingStateCommitment,
      openingSufficientState,
    },
    stateCommitmentModel: WORK_AMO_V5_STATE_COMMITMENT_MODEL,
  };
}

test("the full audit leaves out only the projection it never reads", () => {
  // Both boundary payloads, activation and latest, and nothing else removed.
  const reads = audit.match(
    /'payload', proof_indexer\.read_work_transition_payload_v1\([^)]*\)[^,]*,/gu,
  );
  assert.equal(reads.length, 2);
  for (const read of reads) {
    assert.match(read, /\) - 'closingWorkProjection',$/u);
  }
  assert.equal(audit.split("closingWorkProjection").length - 1, 2);
});

test("the boundary check never reads the projection and decides the same without it", () => {
  const full = boundary();
  const read = [];
  const watched = {
    ...full,
    payload: new Proxy(full.payload, {
      get(target, key) {
        read.push(key);
        return target[key];
      },
      ownKeys() {
        assert.fail("the boundary check must not depend on the payload's key set");
      },
    }),
  };
  const expected = validateWorkAmoV8BoundaryTransitionPayload(watched);
  assert.equal(expected.valid, true);
  assert.equal(read.includes("closingWorkProjection"), false);
  const { closingWorkProjection, ...payload } = full.payload;
  assert.ok(closingWorkProjection);
  assert.deepEqual(
    validateWorkAmoV8BoundaryTransitionPayload({ ...full, payload }),
    expected,
  );
});

// Run the audit's own assignment, not a copy of it.
const assignment = audit.match(
  /closingTokenStateCommitment = (latestBoundaryValidation\.valid === true[\s\S]*?);/u,
);
assert.ok(assignment);
const auditCommitment = Function(
  "latestBoundaryValidation",
  "closingTokenState",
  "workAmoV8CanonicalTokenStateCommitment",
  `return ${assignment[1]};`,
);

test("a proven boundary supplies the closing token commitment without a second hash", () => {
  const full = boundary();
  const validation = validateWorkAmoV8BoundaryTransitionPayload(full);
  assert.equal(validation.valid, true);
  assert.deepEqual(
    auditCommitment(validation, full.payload.closingTokenState, () =>
      assert.fail("already hashed by the boundary check")),
    workAmoV8CanonicalTokenStateCommitment(full.payload.closingTokenState),
  );
});

test("an unproven boundary is still hashed from its own token state", () => {
  const mutations = {
    balance: (payload) => {
      payload.closingTokenState.holders[0].balanceSubatoms = "8";
      payload.closingTokenState.confirmedSupplySubatoms = "8";
    },
    commitment: (payload) => {
      payload.closingSufficientState.tokenStateCommitment.sha256 = "ab".repeat(32);
    },
    height: (payload) => { payload.blockHeight += 1; },
  };
  for (const [name, mutate] of Object.entries(mutations)) {
    const full = boundary();
    mutate(full.payload);
    const validation = validateWorkAmoV8BoundaryTransitionPayload(full);
    assert.equal(validation.valid, false, name);
    assert.deepEqual(
      auditCommitment(
        validation,
        full.payload.closingTokenState,
        workAmoV8CanonicalTokenStateCommitment,
      ),
      workAmoV8CanonicalTokenStateCommitment(full.payload.closingTokenState),
      name,
    );
  }
  // Every use of the commitment still needs a valid boundary to pass.
  assert.match(
    audit,
    /const closingTokenStateReady =\s*latestBoundaryValidation\.valid === true &&/u,
  );
});
