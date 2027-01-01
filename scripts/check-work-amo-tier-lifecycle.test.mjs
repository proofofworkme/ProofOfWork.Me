// Carries listings of all three sizes from raw blocks through the block engine, the row the API serves,
// the indexer and PostgreSQL to the readers. In December the first 250,000-proof Lists stopped the
// indexer, because nothing had ever taken a larger List through all of them.
//
// The API and the indexer are the real programs. Not covered: the mempool, and the published
// summaries (Growth, floor, Marketplace totals) that are built from the rows read here.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { START, buildChain, follow, startPostgres } from "./check-work-amo-tier-lifecycle-fixture.mjs";

const MISSING = "needs PostgreSQL 16: /usr/lib/postgresql/16/bin, or docker with the image postgres:16-bookworm";
const postgres = await startPostgres();
if (!postgres && process.env.CI) throw new Error(`This check ${MISSING}`);
const options = { skip: !postgres && MISSING };

const chain = buildChain(), { txids } = chain;
const nameOf = txid => Object.keys(txids).find(name => txids[name] === txid);
const Q8 = 100_000_000n, SUPPLY = 21_000_000n * 10n ** 16n;
const FEES = [
  { address: "15uuUe7ZUgHKxEKp2KSXTkSGJr6yoGNvhs", sats: 54_600, vout: 3 },
  { address: "1GrrXUmBftWhGCF7XfVUQENY8Js6vUiueR", sats: 5_460, vout: 4 },
];

// Every field of a row that belongs to one of the two larger sizes, so that a wrong extra one shows too.
const feeFields = row => Object.fromEntries(Object.entries(row).filter(([key]) => key.startsWith("liquidityFee")));
const declarations = row => Object.fromEntries(Object.entries(row).filter(([key]) => key.startsWith("expandedLiquidity")));

// All that one step holds about one listing, as text. Only what depends on the moment of writing is left
// out: row numbers, `updatedAt`, and the hash of the full row, which covers `updatedAt`.
function held({ engine, served, stored, read, book }, id) {
  const own = rows => rows.find(row => (row.listing_id ?? row.listingId ?? row.txid) === id);
  const { createdAt, ...terms } = read.terms[id];
  return JSON.stringify({ sealed: own(engine.closingWorkProjection.listings), served: served[id],
    events: stored.events.filter(({ txid }) => txid === id), listing: own(stored.listings), terms: own(stored.terms),
    read: { listing: own(read.listings), log: own(read.log), value: own(read.value.events), terms }, book: own(book.items) },
  (key, value) => ["event_id", "eventId", "updatedAt", "fullRecordSha256"].includes(key) ? undefined : value, 1);
}
function assertIndexed(run) {
  for (const [step, { exit, output }] of Object.entries(run)) assert.equal(exit, 0, `${step}\n${output}`);
}
function assertSameBytes(steps, others, names) {
  for (const step of names) for (const name of ["small", "middle"]) {
    assert.equal(held(steps[step], txids[name]), held(others[step], txids[name]), `${name}, ${step}`);
  }
}

let steps, without;
before(async () => {
  if (!postgres) return;
  const runs = await Promise.allSettled([follow(postgres, chain), follow(postgres, buildChain({ with2500000: false }))]);
  for (const { reason } of runs) if (reason) throw reason;
  [steps, without] = runs.map(({ value }) => value);
});
after(() => postgres?.stop());

test("a 2,500,000-proof listing goes from its block to every reader", options, async t => {
  assertIndexed(steps);
  const { smaller, opened, carried, sealed, closed } = steps;
  const [largeList] = opened.engine.replayRecords.filter(({ txid }) => txid === txids.large);

  await t.test("the engine accepts a List from the declared position on, and only with both exact fees", () => {
    const outcomes = ({ engine }) => engine.replayRecords.map(({ txid, outcome, output }) =>
      [nameOf(txid), outcome.semanticKind, outcome.reasonCode, feeFields(output)]);
    assert.deepEqual(outcomes(smaller), [
      ["small", "token-listing", "", {}],
      ["middle", "token-listing", "", { liquidityFeeSats: 5_460, liquidityFeeVout: 3 }],
    ]);
    assert.deepEqual(outcomes(opened), [
      ["early", "token-listing", "work-amo-v5-raw-list-authorization-invalid", {}],
      ["large", "token-listing", "", { liquidityFees: FEES }],
      ["underpaid", "token-listing", "work-amo-expanded-liquidity-v2-fee-invalid", {}],
      ["withdrawn", "token-listing", "", { liquidityFees: FEES }],
    ]);
  });

  await t.test("the network value moves by six times the fees, and only after the List took its price", () => {
    const moves = ({ engine }) => Object.fromEntries(engine.traces.filter(({ kind }) => kind === "protocol-record").map(trace =>
      [nameOf(trace.txid), BigInt(trace.networkValueAfterQ8) - BigInt(trace.networkValueBeforeQ8)]));
    assert.deepEqual(moves(smaller), { small: 6n * 546n * Q8, middle: 6n * 6_006n * Q8 });
    assert.deepEqual(moves(opened), { early: 0n, large: 6n * 60_606n * Q8, underpaid: 0n, withdrawn: 6n * 60_606n * Q8 });
    assert.deepEqual(moves(carried), { mail: 5n * 1_000n * Q8 });
    assert.deepEqual(moves(sealed), { seal: 6n * 546n * Q8 });
    assert.equal(moves(closed).delist, 6n * 546n * Q8);
    assert.deepEqual(closed.engine.traces[0].stateDelta.baseContributions.map(({ field, value }) => [field, value]),
      [["tokenMarketplaceFeeSats", "546"], ["tokenSaleVolumeSats", "2500000"]]);

    // The block adds both openings and their two miner fees of 300, nothing else.
    const { openingNetworkValueQ8: before, closingNetworkValueQ8: after } = opened.engine;
    assert.equal(BigInt(after) - BigInt(before), 2n * (6n * 60_606n + 300n) * Q8);
    const { frozenTerms } = largeList.output;
    assert.equal(frozenTerms.listingNetworkValueBeforeQ8, before);
    assert.equal(BigInt(frozenTerms.listingNetworkValueAfterQ8), BigInt(before) + 6n * 60_606n * Q8);
    assert.equal(BigInt(frozenTerms.unitAmountSubatoms), 2_500_000n * Q8 * SUPPLY / BigInt(before));
    assert.equal(frozenTerms.unitPriceSats, "2500000");
  });

  await t.test("the API serves the indexer one row for each List, with the fees of its own size", () => {
    const rows = ({ served }) => Object.entries(served).flatMap(([txid, items]) =>
      items.map(row => [nameOf(txid), row.kind, row.reasonCode ?? "", feeFields(row)]));
    assert.deepEqual(rows(smaller), [
      ["small", "token-listing", "", {}],
      ["middle", "token-listing", "", { liquidityFeeSats: 5_460, liquidityFeeVout: 3 }],
    ]);
    assert.deepEqual(rows(opened), [
      ["early", "token-event-invalid", "work-amo-v5-raw-list-authorization-invalid", {}],
      ["large", "token-listing", "", { liquidityFees: FEES }],
      ["underpaid", "token-event-invalid", "work-amo-expanded-liquidity-v2-fee-invalid", {}],
      ["withdrawn", "token-listing", "", { liquidityFees: FEES }],
    ]);
    assert.deepEqual(opened.served[txids.large][0].frozenTerms, largeList.output.frozenTerms);
  });

  await t.test("the indexer stores each opening once at 546, 6,006 or 60,606", () => {
    assert.deepEqual(closed.stored.events.map(({ block_height: height, txid, kind, amount_sats: amount }) =>
      [height - START, nameOf(txid), kind, Number(amount)]), [
      [1, "declaration", "mail", 546],
      [1, "declarationV2", "mail", 546],
      [2, "small", "token-listing", 546],
      [2, "middle", "token-listing", 6_006],
      [3, "early", "token-listing-invalid", 0],
      [3, "large", "token-listing", 60_606],
      [3, "underpaid", "token-listing-invalid", 0],
      [3, "withdrawn", "token-listing", 60_606],
      [4, "mail", "mail", 1_000],
      [5, "seal", "token-listing-sealed", 546],
      [6, "buy", "token-sale", 2_500_000],
      [6, "buy", "token-listing-closed", 546],
      [6, "delist", "token-listing-closed", 546],
    ]);
    const payload = name => closed.stored.events.find(({ txid }) => txid === txids[name]).payload;
    for (const [name, total] of [["middle", 6_006], ["large", 60_606], ["withdrawn", 60_606]]) {
      assert.equal(payload(name).amountSats, total);
      assert.equal(payload(name).marketplaceMutationFeeSats, total);
    }
    assert.deepEqual(feeFields(payload("small")), {});
    assert.deepEqual(feeFields(payload("middle")), { liquidityFeeSats: 5_460, liquidityFeeVout: 3 });
    assert.deepEqual(feeFields(payload("large")), { liquidityFees: FEES });

    const statuses = ({ stored }) => Object.fromEntries(stored.listings.map(row => [nameOf(row.listing_id), row.status]));
    const open = { small: "active", middle: "active" };
    assert.deepEqual(statuses(smaller), open);
    assert.deepEqual(statuses(opened), { ...open, large: "active", withdrawn: "active" });
    assert.deepEqual(statuses(carried), statuses(opened));
    assert.deepEqual(statuses(sealed), { ...open, large: "sealing", withdrawn: "active" });
    assert.deepEqual(statuses(closed), { ...open, large: "delisted", withdrawn: "delisted" });
  });

  await t.test("each declaration is stored under its own key, from its own first block on", () => {
    const { declaration, declarationV2 } = chain;
    assert.deepEqual(closed.stored.blocks.map(({ block_height: height, payload }) => [height - START, declarations(payload)]), [
      [1, {}],
      [2, { expandedLiquidity: declaration }],
      ...[3, 4, 5, 6].map(height => [height, { expandedLiquidity: declaration, expandedLiquidityV2: declarationV2 }]),
    ]);
    const proofs = closed.stored.events.map(({ txid, kind, payload }) => [nameOf(txid), kind, declarations(payload)])
      .filter(([, , proof]) => Object.keys(proof).length);
    assert.deepEqual(proofs, [
      ["middle", "token-listing", { expandedLiquidityDeclaration: declaration }],
      ["large", "token-listing", { expandedLiquidityV2Declaration: declarationV2 }],
      ["withdrawn", "token-listing", { expandedLiquidityV2Declaration: declarationV2 }],
    ]);
  });

  await t.test("the frozen terms and both fees stay the same from List to Buy or Delist", () => {
    const { frozenTerms } = largeList.output;
    for (const { stored, read } of [opened, carried, sealed, closed]) {
      const own = row => (row.listing_id ?? row.listingId) === txids.large;
      const terms = stored.terms.find(own), listing = stored.listings.find(own);
      assert.deepEqual(terms, opened.stored.terms.find(own));
      assert.deepEqual(terms.frozen_terms, frozenTerms);
      assert.deepEqual([terms.unit_face_proofs, terms.unit_price_sats, terms.unit_amount_subatoms],
        [2_500_000, "2500000", frozenTerms.unitAmountSubatoms]);
      assert.deepEqual(listing.payload.frozenTerms, frozenTerms);
      assert.deepEqual(read.terms[txids.large].frozenTerms, frozenTerms);
      for (const row of [listing.payload, read.listings.find(own)]) assert.deepEqual(feeFields(row), { liquidityFees: FEES });
      assert.deepEqual(declarations(listing.payload), { expandedLiquidityV2Declaration: chain.declarationV2 });
    }
    for (const { engine } of [sealed, closed]) assert.deepEqual(engine.replayRecords[0].output.frozenTerms, frozenTerms);
    for (const row of [...sealed.served[txids.seal], ...closed.served[txids.buy]]) assert.deepEqual(row.frozenTerms, frozenTerms);
    const inBook = ({ book }) => book.items.find(({ listingId }) => listingId === txids.large);
    assert.deepEqual(feeFields(inBook(opened)), { liquidityFees: FEES });
    assert.equal(JSON.stringify(inBook(carried)), JSON.stringify(inBook(opened)));
    const bought = ({ stored }) => stored.balances.find(({ address }) => address === chain.buyer)?.confirmed_balance;
    assert.deepEqual([bought(sealed), bought(closed)], [undefined, frozenTerms.unitAmountSubatoms]);

    const withdrawn = ({ stored, read }) => {
      const own = row => (row.listing_id ?? row.listingId) === txids.withdrawn, { payload } = stored.listings.find(own);
      return [stored.terms.find(own), payload.frozenTerms, declarations(payload), feeFields(payload), feeFields(read.listings.find(own))];
    };
    assert.deepEqual(withdrawn(opened).slice(3), [{ liquidityFees: FEES }, { liquidityFees: FEES }]);
    for (const step of [carried, sealed, closed]) assert.deepEqual(withdrawn(step), withdrawn(opened));
  });

  await t.test("the readers show the size, count the book and add every fee once", () => {
    const tags = Object.fromEntries(closed.read.log.filter(({ txid }) => nameOf(txid)).map(({ txid, kind, tags: all }) =>
      [`${nameOf(txid)} ${kind}`, all.filter(tag => /proof/u.test(tag))]));
    assert.deepEqual(tags, {
      "declaration mail": [], "declarationV2 mail": [], "mail mail": [],
      "small token-listing": ["25,000-proof tier"],
      "middle token-listing": ["250,000-proof tier", "546 registry proofs", "5,460 liquidity fee proofs"],
      "large token-listing": ["2,500,000-proof tier", "546 registry proofs", "54,600 liquidity fee proofs", "5,460 liquidity fee proofs"],
      "withdrawn token-listing": ["2,500,000-proof tier", "546 registry proofs", "54,600 liquidity fee proofs", "5,460 liquidity fee proofs"],
      "seal token-listing-sealed": ["2,500,000-proof tier"],
      "buy token-sale": ["2,500,000-proof tier"],
      "buy token-listing-closed": ["2,500,000-proof tier"],
      "delist token-listing-closed": ["2,500,000-proof tier"],
    });
    assert.equal(Number(closed.read.log.find(({ txid }) => txid === txids.large).amountSats), 60_606);

    const one = { all: 1, sealed: 0, unsealed: 1 }, none = { all: 0, sealed: 0, unsealed: 0 };
    for (const { counts } of Object.values(steps)) assert.deepEqual([counts[25_000], counts[250_000]], [one, one]);
    assert.deepEqual(Object.values(steps).map(({ counts }) => counts[2_500_000]), [none, { all: 2, sealed: 0, unsealed: 2 },
      { all: 2, sealed: 0, unsealed: 2 }, { all: 2, sealed: 1, unsealed: 1 }, none]);

    // Sums since the first block, as the summaries add them up.
    const sums = ({ read }) => Object.fromEntries(read.value.events.map(({ txid, kind, totalSats }) => [nameOf(txid) ?? kind, totalSats]));
    assert.deepEqual(sums(smaller), { mail: 1_092, small: 546, middle: 6_006 });
    assert.deepEqual(sums(opened), { mail: 1_092, small: 546, middle: 6_006, large: 60_606, withdrawn: 60_606 });
    assert.deepEqual(sums(closed), { mail: 2_092, small: 546, middle: 6_006, large: 60_606, withdrawn: 60_606,
      seal: 546, buy: 546, delist: 546, "token-sale": 2_500_000 });
    assert.equal(closed.read.value.totalSats, 2_092 + 546 + 6_006 + 2 * 60_606 + 3 * 546 + 2_500_000);
  });
});

test("the 25,000 and 250,000 rows are byte for byte what they are without any 2,500,000-proof listing", options, () => {
  for (const run of [steps, without]) assertIndexed(run);
  assertSameBytes(steps, without, ["smaller", "opened", "carried", "sealed", "closed"]);
});

test("while the database still checks for two sizes, the first 2,500,000-proof row stops the indexer", options, async () => {
  const constraint = "work_amo_v8_terms_values";
  const run = await follow(postgres, chain, { async prepare(db) {
    const { rows: [{ definition }] } = await db.query(
      "SELECT pg_get_constraintdef(oid) AS definition FROM pg_constraint WHERE conname = $1", [constraint]);
    assert.ok(definition.includes("ARRAY[25000, 250000, 2500000]"), definition);
    await db.query(`ALTER TABLE proof_indexer.work_amo_v8_listing_terms DROP CONSTRAINT ${constraint},
      ADD CONSTRAINT ${constraint} ${definition.replace("ARRAY[25000, 250000, 2500000]", "ARRAY[25000, 250000]")}`);
  } });
  assert.deepEqual(Object.keys(run), ["smaller", "opened"]);
  assert.equal(run.smaller.exit, 0, run.smaller.output);
  assertSameBytes(run, steps, ["smaller"]);
  assert.deepEqual([steps.smaller.read.opened, run.smaller.read.opened], [{ 250000: true, 2500000: true }, { 250000: true, 2500000: false }]);
  assert.equal(run.opened.exit, 1);
  assert.match(run.opened.output, new RegExp(`Block scan stopped at ${START + 2}; .*violates check constraint "${constraint}"`, "u"));
  // The refused block left nothing behind, and the two smaller listings are still there.
  assert.deepEqual(run.opened.stored, run.smaller.stored);
});
