import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { withSharedWorkBatchEvidence, withWorkBatchEvidence } from "./work-batch-reader.mjs";

const tick = () => new Promise(resolve => setImmediate(resolve));
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, reject, resolve };
};

test("outside a build every read gets its own evidence", async () => {
  const pool = {};
  const maps = [];
  for (let i = 0; i < 2; i++) await withWorkBatchEvidence(pool, "batch1", map => { maps.push(map); });
  assert.notEqual(maps[0], maps[1]);
});

test("two readers of one build share evidence and the second waits its turn", async () => {
  const pool = {};
  const gate = deferred();
  const order = [];
  await withSharedWorkBatchEvidence(() => Promise.all([
    withWorkBatchEvidence(pool, "batch1", async map => {
      order.push("first in");
      map.set(1, "one");
      await gate.promise;
      order.push("first out");
    }),
    withWorkBatchEvidence(pool, "batch1", async map => {
      order.push("second in");
      assert.equal(map.get(1), "one");
    }),
    (async () => {
      for (let i = 0; i < 5; i++) await tick();
      assert.deepEqual(order, ["first in"]);
      gate.resolve();
    })(),
  ]));
  assert.deepEqual(order, ["first in", "first out", "second in"]);
});

test("ordinary and Mail batches keep separate evidence and do not wait for each other", async () => {
  const pool = {};
  const gate = deferred();
  await withSharedWorkBatchEvidence(() => Promise.all([
    withWorkBatchEvidence(pool, "batch1", async map => { map.set(1, "batch"); await gate.promise; }),
    withWorkBatchEvidence(pool, "mailbatch1", async map => { assert.equal(map.size, 0); gate.resolve(); }),
  ]));
});

test("a nested scope is part of the same build, not a second one", async () => {
  const pool = {};
  await withSharedWorkBatchEvidence(async () => {
    await withWorkBatchEvidence(pool, "batch1", map => { map.set(1, "one"); });
    await withSharedWorkBatchEvidence(() =>
      withWorkBatchEvidence(pool, "batch1", map => { assert.equal(map.get(1), "one"); }));
  });
});

test("a different pool never sees this build's evidence", async () => {
  await withSharedWorkBatchEvidence(async () => {
    await withWorkBatchEvidence({ name: "pool" }, "batch1", map => { map.set(1, "one"); });
    await withWorkBatchEvidence({ name: "snapshot" }, "batch1", map => { assert.equal(map.size, 0); });
  });
});

test("evidence ends with the build, and concurrent builds never share it", async () => {
  const pool = {};
  const build = value => withSharedWorkBatchEvidence(async () => {
    await withWorkBatchEvidence(pool, "batch1", map => { assert.equal(map.size, 0); map.set(1, value); });
    await tick();
    await withWorkBatchEvidence(pool, "batch1", map => { assert.equal(map.get(1), value); });
  });
  await Promise.all([build("a"), build("b")]);
  await build("c");
});

test("a failed reader discards all shared evidence and releases the next reader", async () => {
  const pool = {};
  await withSharedWorkBatchEvidence(async () => {
    const results = await Promise.allSettled([
      withWorkBatchEvidence(pool, "batch1", async map => {
        map.set(1, "partial");
        await tick();
        throw new Error("refused");
      }),
      withWorkBatchEvidence(pool, "batch1", map => { assert.equal(map.size, 0); return "read again"; }),
    ]);
    assert.equal(results[0].reason.message, "refused");
    assert.equal(results[1].value, "read again");
  });
});

test("a reader that outlives a failed build cannot lend or take evidence", async () => {
  const pool = {};
  const gate = deferred();
  let outlived;
  await assert.rejects(withSharedWorkBatchEvidence(() => {
    const first = withWorkBatchEvidence(pool, "batch1", async map => { map.set(1, "one"); await gate.promise; });
    outlived = Promise.all([first,
      withWorkBatchEvidence(pool, "batch1", map => { assert.equal(map.size, 0); }),
      gate.promise.then(() => withWorkBatchEvidence(pool, "batch1", map => { assert.equal(map.size, 0); }))]);
    throw new Error("build refused");
  }), /build refused/u);
  gate.resolve();
  await outlived;
});

test("only the live canonical summary build opens the shared scope", () => {
  const api = readFileSync(new URL("../proof-api.mjs", import.meta.url), "utf8");
  assert.equal(api.split("withSharedWorkBatchEvidence").length - 1, 2);
  assert.match(api, /"canonical-summary-ledger", \(\) =>\n    options\.replayVerifierBinding \? buildLedger\(\) : withSharedWorkBatchEvidence\(buildLedger\)\);/u);
  const build = api.slice(api.indexOf("async function internalCanonicalSummaryPayloadObserved("));
  const before = build.indexOf('"canonical-summary-checkpoint-before"');
  const shared = build.indexOf("withSharedWorkBatchEvidence(buildLedger)");
  const after = build.indexOf('"canonical-summary-checkpoint-after"');
  assert.ok(before > 0 && before < shared && shared < after);
});

const captureLogs = async operation => {
  const original = console.log;
  const lines = [];
  console.log = (...values) => { lines.push(values.join(" ")); };
  try {
    return { result: await operation(), lines };
  } finally {
    console.log = original;
  }
};

test("one build logs one count-only timing line per lane", async () => {
  const pool = {};
  const { result, lines } = await captureLogs(() => withSharedWorkBatchEvidence(async () => {
    await withWorkBatchEvidence(pool, "batch1", (map, timing) => {
      timing.candidates += 3; timing.pages += 1; timing.queriedIds += 3; timing.rows += 1;
    });
    await withWorkBatchEvidence(pool, "batch1", () => {});
    await withWorkBatchEvidence(pool, "mailbatch1", () => {});
    return "built";
  }));
  assert.equal(result, "built");
  assert.equal(lines.length, 1);
  const logged = JSON.parse(lines[0]);
  assert.equal(logged.phase, "work-batch-proof-timing");
  assert.deepEqual(Object.keys(logged.lanes).sort(), ["batch1", "mailbatch1"]);
  assert.deepEqual({ ...logged.lanes.batch1, waitMs: 0, readMs: 0, queryMs: 0, expandMs: 0 },
    { reads: 2, candidates: 3, pages: 1, queriedIds: 3, rows: 1, waitMs: 0, readMs: 0, queryMs: 0, expandMs: 0 });
  for (const lane of Object.values(logged.lanes)) {
    assert.ok(Object.values(lane).every(value => Number.isSafeInteger(value) && value >= 0));
  }
});

test("reads outside a build, or on another pool, log nothing and get no timing", async () => {
  const pool = {};
  const { lines } = await captureLogs(async () => {
    await withWorkBatchEvidence(pool, "batch1", (map, timing) => { assert.equal(timing, undefined); });
    await withSharedWorkBatchEvidence(async () => {
      await withWorkBatchEvidence(pool, "batch1", () => {});
      await withWorkBatchEvidence({}, "batch1", (map, timing) => { assert.equal(timing, undefined); });
    });
    await withSharedWorkBatchEvidence(async () => "no reads");
  });
  assert.equal(lines.length, 1);
});

test("a failing timing log never replaces the build's result or error", async () => {
  const original = console.log;
  console.log = () => { throw new Error("log unavailable"); };
  try {
    const pool = {};
    assert.equal(await withSharedWorkBatchEvidence(async () => {
      await withWorkBatchEvidence(pool, "batch1", () => {});
      return "built";
    }), "built");
    await assert.rejects(() => withSharedWorkBatchEvidence(async () => {
      await withWorkBatchEvidence(pool, "batch1", () => {});
      throw new Error("build refused");
    }), /build refused/u);
  } finally {
    console.log = original;
  }
});
