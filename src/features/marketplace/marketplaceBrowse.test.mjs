import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { WORK_BATCH_TOKEN_ID as work } from '../../shared/protocol/workBatch.mjs';
import * as workAmoLiquidity from '../../shared/protocol/workAmoExpandedLiquidity.mjs';
import * as workAmoBookFace from '../../shared/protocol/workAmoBookFace.mjs';
const require = createRequire(import.meta.url);
const ts = require('typescript');
function compile(file, dependencies = {}) {
  const source = readFileSync(new URL(file, import.meta.url), 'utf8');
  const output = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
  } }).outputText;
  const module = { exports: {} };
  new Function('require', 'exports', 'module', output)((id) => {
    if (!(id in dependencies)) throw new Error(`Unexpected dependency ${id}`);
    return dependencies[id];
  }, module.exports, module);
  return module.exports;
}
const projection = compile('../../shared/api/surfaceReadState.ts');
let lastRequest;
let response;
const api = compile('./marketplaceBrowse.ts', {
  react: {},
  '../../shared/api/proofApiClient': { fetchProofApiJson: async (...args) => { lastRequest = args; return response; } },
  '../../shared/api/surfaceReadState': projection,
  '../../shared/api/useVisibleReadLoop': {},
  '../../shared/protocol/workBatch.mjs': { WORK_BATCH_TOKEN_ID: work },
  '../../shared/protocol/workAmoExpandedLiquidity.mjs': workAmoLiquidity,
  '../../shared/protocol/workAmoBookFace.mjs': workAmoBookFace,
});
const hash = (digit) => digit.repeat(64);
const asset = hash('a');
const id = hash('b');
const version = hash('c');
const blockHash = hash('d');
const query = { asset, status: 'all', sort: 'arb-desc', q: '' };
function fixture() {
  return {
    contract: 'proof-amo-browse-v1', network: 'livenet', displayOnly: true,
    version, observedAt: '2026-10-25T14:00:00Z', checkpoint: { height: 100, blockHash },
    state: 'last-verified', refreshing: false,
    source: { membershipSha256: hash('e'), fullSourceSha256: hash('f') },
    provenance: { displayOnly: true, authoritative: false, completeAtObservation: true, signingRequiresFreshPreflight: true },
    book: {
      items: [{ network: 'livenet', confirmed: true, listingId: id, tokenId: asset,
        amountSubatoms: '123456789012345678901234567890',
        displayEvidence: { model: 'proof-token-listing-display-v2', fullRecordSha256: hash('1'), omittedFields: ['payload'],
          fullDetailPath: `/api/v1/token-history?kind=listings&projection=full&q=${id}&listingId=${id}` } }],
      totalCount: 26, counts: { all: 26, sealed: 20, unsealed: 6 },
      assetCounts: { [asset]: { all: 26, sealed: 20, unsealed: 6 } },
      hasMore: true, nextCursor: 'opaque-next', limit: 1, start: 0, end: 1,
      asset, status: 'all', sort: 'arb-desc', query: '',
    },
  };
}
const expected = { query, checkpoint: { height: 100, blockHash }, start: 0, limit: 1 };

test('a current page remains display-only and preserves exact amounts and full-server counts', () => {
  const value = fixture();
  assert.equal(api.assertMarketplaceBrowseResponse(value, version, expected), value);
  assert.equal(value.book.items.length, 1);
  assert.equal(value.book.totalCount, 26);
  assert.equal(value.book.items[0].amountSubatoms, '123456789012345678901234567890');
});

test('valid empty results require explicit complete snapshot evidence', () => {
  const value = fixture();
  Object.assign(value.book, { items: [], totalCount: 0, end: 0, hasMore: false, nextCursor: '' });
  assert.equal(api.assertMarketplaceBrowseResponse(value, version, expected).book.totalCount, 0);
  value.provenance.completeAtObservation = false;
  assert.throws(() => api.assertMarketplaceBrowseResponse(value, version, expected));
});

function tierPage(face) {
  const tierQuery = { ...query, asset: work, unitFaceProofs: face };
  const value = fixture();
  const small = { all: 3, sealed: 2, unsealed: 1 };
  Object.assign(value.book, { asset: work, unitFaceProofs: face,
    workFaceCounts: { 25000: small, 250000: small, 2500000: small, [face]: { ...value.book.counts } },
    assetCounts: { [work]: { all: 32, sealed: 24, unsealed: 8 } } });
  Object.assign(value.book.items[0], { tokenId: work, saleAuthorization: { version: 'pwt-sale-v8', unitFaceProofs: face } });
  return { tierQuery, req: { ...expected, query: tierQuery }, value };
}

for (const face of [250000, 2500000]) test(`a ${face} tier page binds query, rows, exact counts and transport to the signed WORK face`, async () => {
  const { tierQuery, req, value } = tierPage(face);
  response = value;
  await api.fetchMarketplaceBrowse({ query: tierQuery, version, limit: 1 });
  assert.equal(new URL(lastRequest[0], 'https://proof.invalid').searchParams.get('unitFaceProofs'), String(face));
  assert.notEqual(api.browseQueryKey(tierQuery), api.browseQueryKey({ ...tierQuery, unitFaceProofs: 25000 }));
  for (const mutate of [
    b => { b.unitFaceProofs = 25000; }, b => { delete b.unitFaceProofs; },
    b => { b.items[0].saleAuthorization.unitFaceProofs = 25000; },
    b => { b.items[0].listingAuthorization = { version: 'pwt-sale-v8', unitFaceProofs: 25000 }; },
    b => { b.items[0].frozenTerms = { version: 'pwt-sale-v8', unitFaceProofs: 25000 }; },
    b => { b.items[0].workAmoV8FrozenTerms = { version: 'pwt-sale-v8', unitFaceProofs: 25000 }; },
    b => { b.items[0].unitFaceProofs = String(face); },
    b => { const terms = { version: 'pwt-sale-v8', unitFaceProofs: face, unitAmountSubatoms: '99' };
      Object.assign(b.items[0], { workAmoFrozenTerms: terms, workAmoV8FrozenTerms: { ...terms, unitAmountSubatoms: '98' } }); },
    b => { b.items[0].unitFaceProofs = 25000; }, b => { b.items[0].tokenId = asset; },
    b => { b.items[0].saleAuthorization.version = 'pwt-sale-v6'; },
    b => { b.counts = b.assetCounts[work]; }, b => { b.assetCounts[work] = b.counts; },
    b => { b.bestWorkArb = { numerator: '1', denominator: '0' }; },
  ]) {
    const invalid = structuredClone(value); mutate(invalid.book);
    assert.throws(() => api.assertMarketplaceBrowseResponse(invalid, version, req));
  }
  const exact = structuredClone(value);
  Object.assign(exact.book, { query: id, totalCount: 1, hasMore: false, nextCursor: '' });
  const lookup = { ...req, query: { ...tierQuery, q: id } };
  assert.equal(api.assertMarketplaceBrowseResponse(exact, version, lookup), exact);
  const wrong = hash('9');
  exact.book.items[0].sealTxid = wrong;
  exact.book.query = wrong;
  assert.throws(() => api.assertMarketplaceBrowseResponse(exact, version, { ...req, query: { ...tierQuery, q: wrong } }));
});

test('an API that counts only the two older books keeps both and withholds only the newest', () => {
  const accepts = (face, change = () => {}) => {
    const { req, value } = tierPage(face);
    change(value.book.workFaceCounts);
    return () => api.assertMarketplaceBrowseResponse(value, version, req);
  };
  const twoBooks = (counts) => { delete counts[2500000]; };
  for (const face of [25000, 250000]) {
    const { workFaceCounts } = accepts(face, twoBooks)().book;
    assert.deepEqual([25000, 250000, 2500000].map((tier) => api.workBookServed(workFaceCounts, tier)), [true, true, false]);
    for (const missing of [25000, 250000]) {
      assert.throws(accepts(face, (counts) => { delete counts[missing]; }), /WORK book scope or counts/);
      assert.throws(accepts(face, (counts) => { twoBooks(counts); delete counts[missing]; }), /WORK book scope or counts/);
      assert.throws(accepts(face, (counts) => { counts[missing] = { ...counts[missing], sealed: 0 }; }), /WORK book scope or counts/);
    }
    for (const invalid of [null, {}, { all: 1, sealed: 0, unsealed: 0 }, { all: -1, sealed: 0, unsealed: -1 }, { all: 3, sealed: 3, unsealed: 0 }]) {
      assert.throws(accepts(face, (counts) => { counts[2500000] = invalid; }), /WORK book scope or counts/, JSON.stringify(invalid));
    }
  }
  assert.throws(accepts(2500000, twoBooks), /WORK book scope or counts/);
  assert.equal(api.workBookServed(accepts(2500000)().book.workFaceCounts, 2500000), true);
  assert.deepEqual([25000, 250000, 2500000].map((tier) => api.workBookServed(undefined, tier)), [true, true, false]);
});

test('rejects mismatched version, checkpoint, scope, query, ordering and page ranges', () => {
  const mutations = [
    (v) => { v.version = hash('0'); },
    (v) => { v.checkpoint.height += 1; },
    (v) => { v.checkpoint.blockHash = hash('0'); },
    (v) => { v.book.asset = 'credits'; },
    (v) => { v.book.status = 'sealed'; },
    (v) => { v.book.sort = 'price-asc'; },
    (v) => { v.book.query = 'different'; },
    (v) => { v.book.start = 1; v.book.end = 2; },
    (v) => { v.book.end = 0; },
    (v) => { v.book.limit = 25; },
    (v) => { v.book.hasMore = false; },
  ];
  for (const mutate of mutations) {
    const value = fixture(); mutate(value);
    assert.throws(() => api.assertMarketplaceBrowseResponse(value, version, expected));
  }
});

test('rejects truncated pages even when their end and continuation agree', () => {
  for (const change of [
    (v) => { v.book.limit = 25; },
    (v) => { v.book.items = []; v.book.end = 0; },
    (v) => { v.book.limit = 25; v.book.totalCount = 2; v.book.hasMore = true; },
    (v) => { v.book.limit = 25; v.book.end = 25; },
  ]) {
    const value = fixture(); change(value);
    assert.throws(() => api.assertMarketplaceBrowseResponse(value, version));
  }
  const lastPage = fixture();
  Object.assign(lastPage.book, { limit: 25, start: 25, end: 26, hasMore: false, nextCursor: '' });
  assert.equal(api.assertMarketplaceBrowseResponse(lastPage, version).book.items.length, 1);
});

test('rejects unqualified or malformed full-book totals without publishing a false zero', () => {
  for (const change of [
    (v) => { v.displayOnly = false; },
    (v) => { v.provenance.authoritative = true; },
    (v) => { v.book.counts.all = 0; },
    (v) => { v.book.totalCount = -1; },
    (v) => { v.book.assetCounts[asset].sealed += 1; },
    (v) => { v.observedAt = ''; },
    (v) => { v.source.fullSourceSha256 = ''; },
  ]) {
    const value = fixture(); change(value);
    assert.throws(() => api.assertMarketplaceBrowseResponse(value, version, expected));
  }
});

test('rejects wrong asset, pending records, repeated IDs and damaged full-detail evidence', () => {
  for (const change of [
    (v) => { v.book.items[0].tokenId = hash('0'); },
    (v) => { v.book.items[0].confirmed = false; },
    (v) => { v.book.items[0].displayEvidence.fullRecordSha256 = ''; },
    (v) => { v.book.items[0].displayEvidence.fullDetailPath += `&listingId=${hash('0')}`; v.book.items[0].listingId = hash('0'); },
    (v) => { v.book.items[0].displayEvidence.omittedFields.push('amountSubatoms'); },
    (v) => { v.book.items.push(v.book.items[0]); v.book.end = 2; v.book.limit = 2; },
  ]) {
    const value = fixture(); change(value);
    assert.throws(() => api.assertMarketplaceBrowseResponse(value, version));
  }
});

test('rejects a page limit above the route maximum even when its final-page size is valid', () => {
  const value = fixture();
  Object.assign(value.book, { limit: 101, totalCount: 1, hasMore: false, nextCursor: '' });
  assert.throws(() => api.assertMarketplaceBrowseResponse(value, version));
  value.book.limit = 100;
  assert.equal(api.assertMarketplaceBrowseResponse(value, version).book.items.length, 1);
});

test('query keys normalize harmless case and whitespace while preserving scope and sort', () => {
  assert.equal(api.browseQueryKey({ ...query, q: ' Hello ' }), api.browseQueryKey({ ...query, q: 'hello' }));
  assert.notEqual(api.browseQueryKey(query), api.browseQueryKey({ ...query, asset: 'credits' }));
  assert.notEqual(api.browseQueryKey(query), api.browseQueryKey({ ...query, sort: 'price-desc' }));
});

test('page transport pins the version, uses one bounded request, and forwards cancellation', async () => {
  const controller = new AbortController();
  response = fixture();
  const result = await api.fetchMarketplaceBrowse({ query, version, includeSummary: false, limit: 1, signal: controller.signal });
  const [path, network, options] = lastRequest;
  const url = new URL(path, 'https://proof.invalid');
  assert.equal(url.pathname, '/api/v1/marketplace-browse');
  assert.equal(url.searchParams.get('version'), version);
  assert.equal(url.searchParams.get('includeSummary'), '0');
  assert.equal(url.searchParams.get('limit'), '1');
  assert.equal(url.searchParams.has('fresh'), false);
  assert.equal(url.searchParams.has('refresh'), false);
  assert.equal(network, 'livenet');
  assert.equal(options.signal, controller.signal);
  assert.equal(result.book.totalCount, 26);
});

test('release verification distinguishes a closed larger List from activation at the declared checkpoint', async () => {
  const { verifyAmoLiquidity } = await import('../../../scripts/check-amo-liquidity-live.mjs');
  const { normalizeExpandedLiquidityPins } = await import('../../../server/work-amo-expanded-liquidity.mjs');
  const { createAmoBrowseFixture } = await import('../../../tests/fixtures/amoBrowseFixture.mjs');
  const height = 980000, snapshotId = 'local-amo-checkpoint';
  const checkpoint = { indexedThroughBlock: height, indexedThroughBlockHash: blockHash, snapshotId };
  const health = { ready: true, tipHeight: height, checks: { node: { bestBlockHash: blockHash }, index: {
    summarySnapshot: { ok: true, blockHash, snapshotId, coverageByKey: Array(8).fill(height) },
  } } };
  const declaration = normalizeExpandedLiquidityPins({ txid: hash('a'), blockHeight: height - 2,
    blockHash: hash('7'), blockTransactionIndex: 2, protocolVout: 1, registryPaymentVout: 0,
    recordOrdinal: 0, firstEligibleBlockOffset: 0, firstEligibleTransactionIndex: 1 });
  const closedTier = (rule) => ({ tipHeight: height, tipHash: blockHash, listingWritesEnabled: false, declaration: null,
    replayReady: false, schemaReady: false, reasonCode: `work-amo-${rule}-declaration-unavailable` });
  const v8 = { protocolReady: true, listingWritesEnabled: true, writeAdmission: true, settlementWritesEnabled: true,
    tipHeight: height, tipHash: blockHash, activation: { tipVerified: true,
      declaration: { txid: 'f90e1faf572ef8253ca5959731b9d9e99c74bced4397380059878936712bee7a' } },
    estimates: { 25000: { unitFaceProofs: 25000 } }, workerReadiness: { ready: true }, pendingWitnessReady: true,
    expandedLiquidity: closedTier('expanded-liquidity'), expandedLiquidityV2: closedTier('expanded-liquidity-v2') };
  const source = { ...checkpoint, token: { tokens: [{ tokenId: work, ticker: 'WORK' }],
    listings: [{ ...fixture().book.items[0], tokenId: work, saleAuthorization: { version: 'pwt-sale-v8', unitFaceProofs: 25000 } }] } };
  const browse = createAmoBrowseFixture(() => source);
  const read = async (_host, path) => {
    if (path === '/health') return health;
    if (path === `/api/v1/tx/${declaration.txid}/status?network=livenet`) return { network: 'livenet',
      txid: declaration.txid, contract: 'proof-of-work-tx-status-v2', canonical: true, confirmed: true,
      blockHeight: declaration.blockHeight, blockHash: declaration.blockHash };
    const listingTxid = hash('9');
    if (path.startsWith('/api/v1/log-history?')) return { ...checkpoint, items: [
      { txid: listingTxid, kind: 'token-listing', confirmed: true, blockHash, unitFaceProofs: 250000,
        amountSats: 6006, marketplaceMutationFeeSats: 6006, liquidityFeeSats: 5460 },
    ] };
    if (path.startsWith('/api/v1/search?')) return { coverage: { ready: true, checkpointHeight: height,
      checkpointHash: blockHash }, results: [{ txid: listingTxid, kind: 'token-listing', source: { type: 'event' },
      canonical: true, valid: true, amountSats: '6006', blockHash }] };
    if (path.startsWith('/api/v1/marketplace-browse?')) return browse(new URL(path, 'https://fixture.invalid'));
    assert.match(path, /^\/api\/v1\/(marketplace|work|growth|log)-summary\?network=livenet&fresh=1&compact=1$/u);
    return { ...checkpoint, workAmoV8: v8 };
  };
  const closed = await verifyAmoLiquidity(read);
  assert.equal(closed.expandedList, 'closed');
  assert.equal(closed.books[250000].listingTxid, null);
  assert.equal(closed.books[2500000].counts.all, 0);
  await assert.rejects(verifyAmoLiquidity(read, declaration.txid), /List admission/);
  Object.assign(v8.expandedLiquidity, { listingWritesEnabled: true, declaration, replayReady: true, schemaReady: true, reasonCode: '' });
  v8.estimates[250000] = { unitFaceProofs: 250000 };
  const expanded = { ...source.token.listings[0], listingId: hash('9'),
    saleAuthorization: { version: 'pwt-sale-v8', unitFaceProofs: 250000 } };
  source.token.listings.push(expanded);
  const active = await verifyAmoLiquidity(read, declaration.txid);
  assert.equal(active.expandedList, 'ready');
  assert.equal(active.books[250000].listingTxid, expanded.listingId);
  assert.equal(active.books[25000].listingTxid, id);
  await assert.rejects(verifyAmoLiquidity(read), /List admission/);
  await assert.rejects(verifyAmoLiquidity(read, hash('8')), /Expected values/);
  v8.expandedLiquidity.tipHash = hash('0');
  await assert.rejects(verifyAmoLiquidity(read, declaration.txid), /Expected values/);
});
