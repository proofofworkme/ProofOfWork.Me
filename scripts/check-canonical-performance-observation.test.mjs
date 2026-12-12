import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { readFileSync } from 'node:fs';
import { canonicalSummaryReadClass, observePrivateHttpRequest, withPrivateRegistryObservation, measurePrivateRegistryPhase, withPrivatePhaseTimings, measurePrivatePhase, measurePrivateStep } from '../server/wallet-read-observation.mjs';

test('summary class distinguishes effective modes without leaking request details', () => {
  const url = new URL('http://localhost/api/v1/internal/canonical-summary?storedExact=1&workProjectionTransport=v1&checkpointHash=secret&replayBindingId=private');
  assert.deepEqual(canonicalSummaryReadClass(url), { mode: 'stored-exact', transport: 'json', checkpointRequested: true });
  url.searchParams.delete('storedExact');
  assert.deepEqual(canonicalSummaryReadClass(url), { mode: 'live-build', transport: 'projection-v1', checkpointRequested: true });
  url.search = '?unexpected=secret';
  assert.deepEqual(canonicalSummaryReadClass(url), { mode: 'live-build', transport: 'json', checkpointRequested: false });
  url.pathname = '/api/v1/registry';
  assert.equal(canonicalSummaryReadClass(url), undefined);
});

test('HTTP receipt emits safe mode and leaves handler return value unchanged', () => {
  const response = new EventEmitter();
  response.statusCode = 200;
  response.getHeader = () => '12';
  let receipt;
  const value = {};
  assert.equal(observePrivateHttpRequest({method:'GET',url:'/api/v1/internal/canonical-summary?workProjectionTransport=v1&secret=hidden'},response,()=>{response.emit('finish');return value;},{observer:r=>{receipt=r;}}), value);
  assert.equal(receipt.summaryClass.transport, 'projection-v1');
  assert.equal(JSON.stringify(receipt).includes('hidden'), false);
});

test('new registry phases preserve results and failures; outside registry no diagnostics', async () => {
  const receipts=[];
  const failure=new Error('exact failure');
  const value={canonical:true};
  assert.equal(await measurePrivateRegistryPhase('registry-raw-transaction',()=>value),value);
  await withPrivateRegistryObservation(async()=>{
    assert.equal(await measurePrivateRegistryPhase('registry-hydration-admission',()=>value),value);
    await assert.rejects(measurePrivateRegistryPhase('registry-raw-transaction',()=>Promise.reject(failure)), e=>e===failure);
    assert.equal(await measurePrivateRegistryPhase('registry-prevouts',()=>value),value);
  },{observer:r=>receipts.push(r)});
  for(const name of ['registry-hydration-admission','registry-raw-transaction','registry-prevouts']) assert.equal(receipts[0].phases[name].count,1);
});

test('canonical build phases are grouped and observer errors never replace build failure', async()=>{
  const failure = new Error('checkpoint changed');
  let receipt;
  await assert.rejects(withPrivatePhaseTimings(()=>measurePrivatePhase('canonical-summary-build',async()=>{
    await measurePrivatePhase('canonical-summary-checkpoint-before',()=>1);
    await measurePrivatePhase('canonical-summary-ledger',()=>2);
    return measurePrivatePhase('canonical-summary-checkpoint-after',()=>Promise.reject(failure));
  }),r=>{receipt=r;throw new Error('observer');}),e=>e===failure);
  assert.equal(Object.keys(receipt.phases).length,4);
});

test('source retains proof freshness and instruments both checkpoint fences',()=>{
 const source=readFileSync(new URL('../server/proof-api.mjs',import.meta.url),'utf8');
 const section=source.slice(source.indexOf('async function internalCanonicalSummaryPayload('),source.indexOf('async function buildCanonicalLedgerPayload('));
 for(const phase of ['canonical-summary-build','canonical-summary-checkpoint-before','canonical-summary-ledger','canonical-summary-checkpoint-after']) assert.ok(section.includes('"'+phase+'"'));
 assert.ok(section.includes('after.tipHash !== before.tipHash'));
 const registry=source.slice(source.indexOf('async function buildInternalRegistryParityPayload('),source.indexOf('async function buildInternalRegistryParityPayload(')+4500);
 assert.match(registry,/bypassCache: true/);
 assert.match(registry,/cacheResult: false/);
});

test('read steps are timed only inside a build scope and never change results or failures', async () => {
  const warned = [];
  const warn = console.warn;
  console.warn = (...args) => warned.push(args);
  try {
    const value = { rows: [] };
    assert.equal(await measurePrivateStep('activity-events-query', () => value), value);
    assert.equal(measurePrivateStep('activity-normalize', () => value), value, 'outside a scope the step runs unwrapped');
    assert.equal(warned.length, 0, 'ordinary reads log nothing new');
  } finally { console.warn = warn; }
  let receipt;
  const failure = new Error('activity read failed');
  await withPrivatePhaseTimings(async () => {
    assert.deepEqual(await measurePrivateStep('token-current-tables', async () => [1]), [1]);
    await measurePrivateStep('token-current-tables', () => 2);
    assert.equal(await measurePrivateStep('not-a-step', () => 3), 3);
    await assert.rejects(measurePrivateStep('activity-transfer-fees', () => Promise.reject(failure)), e => e === failure);
  }, r => { receipt = r; });
  assert.deepEqual(Object.keys(receipt.phases).sort(), ['activity-transfer-fees', 'token-current-tables']);
  assert.equal(receipt.phases['token-current-tables'].count, 2);
});

test('activity and token summary reads time each sequential step in order', () => {
  const source = readFileSync(new URL('../server/db/proof-index-reader.mjs', import.meta.url), 'utf8');
  const body = name => { const start = source.indexOf(`export async function ${name}(`); return source.slice(start, source.indexOf('\n}\n', start)); };
  const order = (text, steps) => {
    const at = steps.map(step => text.indexOf(`measurePrivateStep("${step}"`));
    assert.ok(at.every(index => index > 0), steps.join());
    assert.deepEqual([...at].sort((a, b) => a - b), at);
  };
  order(body('proofIndexCanonicalActivityPayload'), ['activity-events-query', 'activity-transfer-fees', 'activity-mint-payments', 'activity-normalize']);
  order(body('proofIndexCanonicalSummaryTokenTablePayload'), ['token-current-tables', 'token-checkpoint-state', 'token-precision-policy',
    'token-market-v4', 'token-listing-policy', 'token-amo-v5', 'token-lifecycle-positions']);
  assert.doesNotMatch(body('proofIndexCanonicalActivityPayload'), /measurePrivatePhase\(/u, 'shared reads never open their own timing scope');
});

test('every step named in the reader is a known timed phase', async () => {
  const source = readFileSync(new URL('../server/db/proof-index-reader.mjs', import.meta.url), 'utf8');
  const steps = [...new Set([...source.matchAll(/measurePrivateStep\("([^"]+)"/gu)].map(match => match[1]))];
  assert.equal(steps.length, 11);
  let receipt;
  await withPrivatePhaseTimings(async () => { for (const step of steps) await measurePrivateStep(step, () => null); }, r => { receipt = r; });
  assert.deepEqual(Object.keys(receipt.phases).sort(), [...steps].sort());
});
