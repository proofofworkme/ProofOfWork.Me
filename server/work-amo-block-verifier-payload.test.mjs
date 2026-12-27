import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

const API = readFileSync(new URL("./proof-api.mjs", import.meta.url), "utf8");
const INDEXER = readFileSync(new URL("../scripts/backfill-proof-indexer.mjs", import.meta.url), "utf8");
const functionSource = (source, name) => {
  const match = source.match(new RegExp(`^(?:async )?function ${name}\\([\\s\\S]*?^\\}$`, "mu"));
  assert.ok(match, `${name} is missing`);
  return match[0];
};

const blockHash = "a".repeat(64);
const previousBlockHash = "b".repeat(64);
const blockHeight = 981_700;
const transition = {
  blockHash,
  blockHeight,
  closingTokenState: { holders: ["only-once-marker"] },
  complete: true,
  previousBlockHash,
  replayRecords: [{ txid: "c".repeat(64) }],
};
const closingState = { listings: [], records: [] };

const build = (projection) => runInNewContext(
  `(${functionSource(API, "workAmoV5BlockVerifierPayload")})`,
  {
    WORK_AMO_V5_ACTIVATION_HEIGHT: 961_381,
    cachedWorkAmoV5BlockProjection: async () => projection,
    canonicalVerifierCurrentBlockContextFromCheckpoint: async () => ({}),
    pruneInternalVerifierStateCache() {},
  },
)("livenet", { blockHash, blockHeight, previousBlockHash });

test("the block verifier answer carries the transition once", async () => {
  const payload = await build({ closingState, transition });
  assert.deepEqual(Object.keys(payload).sort(), ["closingState", "source", "workAmoV5BlockTransition"]);
  assert.equal(payload.workAmoV5BlockTransition, transition);
  assert.equal(payload.closingState, closingState);
  assert.equal(payload.source, "canonical-block-scan-db-core-amo-v5-verifier");
  assert.equal(JSON.stringify(payload).split("only-once-marker").length - 1, 1);
});

test("an incomplete or different transition is still refused", async () => {
  for (const wrong of [
    { ...transition, complete: false },
    { ...transition, blockHash: previousBlockHash },
    { ...transition, previousBlockHash: blockHash },
  ]) {
    await assert.rejects(build({ closingState, transition: wrong }), { statusCode: 503 });
  }
  await assert.rejects(build(null), { statusCode: 503 });
});

test("the indexer takes the same transition from the old and the new answer", async () => {
  const normalizer = functionSource(INDEXER, "normalizedWorkAmoV5BlockTransition");
  const end = normalizer.indexOf("const normalizedBlockHash");
  assert.ok(end > 0);
  // Nothing after the selection may read the envelope itself.
  assert.doesNotMatch(normalizer.slice(end), /\bvalue\b/u);
  const select = runInNewContext(`(${normalizer.slice(0, end)} return transition; })`);
  const request = { blockHash, blockHeight, previousBlockHash };
  const now = JSON.parse(JSON.stringify(await build({ closingState, transition })));
  const before = { ...transition, ...now };
  assert.deepEqual(select(now, request), transition);
  assert.deepEqual(select(before, request), transition);
  // A replay binding is added around the answer, not inside the transition.
  assert.deepEqual(select({ ...now, replayVerifierBinding: { id: "x" } }, request), transition);
  assert.match(
    functionSource(INDEXER, "verifiedWorkAmoV5BlockTransition"),
    /return normalizedWorkAmoV5BlockTransition\(payload, \{/u,
  );
});
