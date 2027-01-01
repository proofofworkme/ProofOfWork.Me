import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Worker } from 'node:worker_threads'
import { pathToFileURL } from 'node:url'
import { PermissionController } from './controller.mjs'
import { PermissionLedger } from './ledger.mjs'
import { normalizeConfig, CanonicalPolicyApi, DisabledUniSatBridge, SecretServiceReferenceAdapter } from './adapters.mjs'
import { canonical, digest, normalizePolicy, normalizeRequest, requestId } from './schema.mjs'
import { decodeTransaction, estimatedTransactionVirtualBytes, validatePrepared, validateSigned } from './transaction.mjs'
import { WORK_AMO_LISTING_REGISTRY_SCRIPT, WORK_AMO_LIQUIDITY_FEE_SCRIPT } from '../../src/shared/protocol/workAmoExpandedLiquidity.mjs'

const timestamp = Date.parse('2026-10-08T12:00:00Z')
const config = () => ({ version: 1, network: 'livenet', walletAddress: 'wallet-fixture', walletScriptPubKey: `5120${'bb'.repeat(32)}`, grantTxid: 'a'.repeat(64), policyApiBase: 'https://permission.proofofwork.me', stateDirectory: '/tmp/controller-fixture', agentUids: [process.getuid() + 1001], autonomousSigning: false, secretReference: { provider: 'secret-service', item: 'unisat_local' }, socketPath: '/tmp/controller-fixture/controller.sock', accessTokenFile: '/tmp/controller-fixture/access-token' })
const policy = () => ({ signingEnabled: true, allowedActions: ['mail.send', 'amo.listwork'], maxTransactionProofs: '5000', dailyLimitProofs: '30000', maxMinerFeeProofs: '1000', allowedRecipients: ['recipient-fixture'], workLimits: null })
const request = operationId => ({ operationId: operationId || 'fixture_operation_0001', action: 'mail.send', payload: { recipients: [{ address: 'recipient-fixture', proofs: '1000' }], body: 'Fixture message' } })
const checkpoint = { height: 123, hash: 'c'.repeat(64) }
function grant(c = config(), time = timestamp) { return { status: 'active', txid: c.grantTxid, headTxid: c.grantTxid, walletAddress: c.walletAddress, network: c.network, policy: policy(), evidence: { complete: true, authorityVerified: true, checkpoint, tip: checkpoint, verifiedAt: time } } }
function compact(n) { if (n < 253) return Buffer.from([n]); if (n > 65535) throw new Error('Fixture too large'); const bytes = Buffer.alloc(3); bytes[0] = 253; bytes.writeUInt16LE(n, 1); return bytes }
function field(bytes) { return Buffer.concat([compact(bytes.length), bytes]) }
function u32(n) { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b }
function u64(n) { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(n)); return b }
function wire({ witness = null, payment = '1000', change = '8900', changeScript = config().walletScriptPubKey } = {}) {
  const inputs = Buffer.concat([compact(1), Buffer.from('aa'.repeat(32), 'hex'), u32(0), compact(0), u32(0xfffffffd)])
  const outputs = Buffer.concat([compact(2), u64(payment), field(Buffer.from(`0014${'cc'.repeat(20)}`, 'hex')), u64(change), field(Buffer.from(changeScript, 'hex'))])
  const parts = [u32(2), ...(witness ? [Buffer.from([0, 1])] : []), inputs, outputs]
  if (witness) parts.push(compact(1), field(Buffer.from(witness, 'hex')))
  parts.push(u32(0)); return Buffer.concat(parts).toString('hex')
}
function fixture(c = config(), r = request(), { payment = '1000', change = '8900' } = {}) {
  const raw = wire({ payment, change, changeScript: c.walletScriptPubKey }), utxo = Buffer.concat([u64(10000), field(Buffer.from(c.walletScriptPubKey, 'hex'))])
  const psbt = Buffer.concat([Buffer.from('70736274ff', 'hex'), field(Buffer.from([0])), field(Buffer.from(raw, 'hex')), compact(0), field(Buffer.from([1])), field(utxo), compact(0), compact(0), compact(0)]).toString('hex')
  const expected = { action: r.action, requestDigest: digest(normalizeRequest(r)), checkpoint, version: 2, locktime: 0, inputs: [{ txid: 'aa'.repeat(32), vout: 0, sequence: 0xfffffffd, valueProofs: '10000', scriptPubKey: c.walletScriptPubKey, kind: 'wallet' }], outputs: [{ valueProofs: payment, scriptPubKey: `0014${'cc'.repeat(20)}`, kind: 'payment', recipientAddress: 'recipient-fixture' }, { valueProofs: change, scriptPubKey: c.walletScriptPubKey, kind: 'change' }], work: null, signaturePolicy: { verified: true, inputs: [{ index: 0, sighashTypes: [0, 1] }] } }
  return { prepared: { unsignedTransactionHex: raw, psbtHex: psbt }, expected }
}
function setup({ c = config(), bridge = new DisabledUniSatBridge(), read, clock = () => timestamp, adapt = true, fixtureOptions = {} } = {}) {
  const ledger = new PermissionLedger(':memory:', c)
  const adapter = { prepare: async ({ request: r }) => fixture(c, r, fixtureOptions).prepared, verify: async ({ request: r }) => fixture(c, r, fixtureOptions).expected, recheck: async () => {} }
  const controller = new PermissionController({ config: c, ledger, policyReader: { read: read || (async () => grant(c, clock())) }, actionAdapters: adapt ? { 'mail.send': adapter } : {}, bridge, now: clock })
  return { controller, ledger }
}
function verifiedBridge(c, overrides = {}) {
  return { readiness: async () => ({ verified: true, walletAddress: c.walletAddress, network: c.network, evidenceHash: c.bridgeEvidenceHash }), signExact: async () => ({ rawTransactionHex: wire({ witness: '11'.repeat(64) }) }), broadcastExact: async ({ expectedTxid }) => ({ txid: expectedTxid, accepted: true }), ...overrides }
}
test('agents cannot submit credentials, raw PSBTs, permission substitutions, arbitrary messages or unidentified fields', () => {
  for (const field of ['password', 'unisat_password', 'seed', 'psbtHex', 'grantTxid', 'agentId', 'expiresAt', 'feeRate', 'minerFeeRateProofsPerVbyte', 'estimatedVirtualBytes']) assert.throws(() => normalizeRequest({ ...request(), [field]: 'value' }), { code: 'UNKNOWN_OR_MISSING_FIELD' })
  assert.throws(() => normalizeRequest({ ...request(), action: 'wallet.signMessage' }), { code: 'INVALID_REQUEST' })
})
test('read-only planning verifies exact unsigned transaction and does not reserve or touch signing', async () => {
  const { controller, ledger } = setup()
  const result = await controller.plan(request())
  assert.equal(result.costProofs, '1100'); assert.equal(result.minerFeeProofs, '100'); assert.equal(result.executable, false)
  assert.equal(ledger.usage(timestamp).usedProofs, '0'); assert.equal(ledger.byOperation(request().operationId), null); ledger.close()
})
test('inspection-only action adapter absence remains useful and cannot enable execution', async () => {
  const { controller, ledger } = setup({ adapt: false })
  assert.equal((await controller.plan(request())).reason, 'VERIFIED_ACTION_ADAPTER_NOT_INSTALLED')
  await assert.rejects(controller.execute(request()), { code: 'AUTONOMOUS_SIGNING_DISABLED' }); ledger.close()
})
test('current-tip, issuer wallet, supplied head and full canonical evidence are mandatory', async () => {
  for (const change of [{ walletAddress: 'other-wallet' }, { headTxid: 'd'.repeat(64) }, { status: 'revoked' }, { evidence: { ...grant().evidence, authorityVerified: false } }, { evidence: { ...grant().evidence, tip: { height: 124, hash: 'd'.repeat(64) } } }, { evidence: { ...grant().evidence, verifiedAt: timestamp - 15001 } }]) {
    const { controller, ledger } = setup({ read: async () => ({ ...grant(), ...change }) })
    await assert.rejects(controller.plan(request())); assert.equal(ledger.usage(timestamp).usedProofs, '0'); ledger.close()
  }
})
test('wallet binding is immutable while grant replacement retains durable usage', () => {
  const dir = mkdtempSync(join(tmpdir(), 'permission-ledger-')), path = join(dir, 'wallet.sqlite'), c = config()
  const ledger = new PermissionLedger(path, c)
  reserve(ledger, '1'.repeat(64), '15000'); ledger.close()
  const replacement = new PermissionLedger(path, { ...c, grantTxid: 'd'.repeat(64) })
  assert.equal(replacement.usage(timestamp).usedProofs, '15000'); replacement.close()
  assert.throws(() => new PermissionLedger(path, { ...c, walletAddress: 'different-wallet' }), { code: 'IMMUTABLE_WALLET_BINDING_MISMATCH' })
  rmSync(dir, { recursive: true })
})
function reserve(ledger, id, cost, now = timestamp, limit = '30000') { return ledger.reserve({ id, operationId: `operation_${id}`, requestHash: id, grantTxid: config().grantTxid, cost, templateDigest: 'f'.repeat(64), evidence: {}, dailyLimit: limit, now }) }
test('durable atomic reservations reject simultaneous overspend across independent SQLite connections', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'permission-concurrent-')), path = join(dir, 'wallet.sqlite')
  const ledger = new PermissionLedger(path, config()); ledger.close()
  const moduleUrl = pathToFileURL(join(import.meta.dirname, 'ledger.mjs')).href
  const gate = new Int32Array(new SharedArrayBuffer(4)); let ready = 0
  const child = id => `import {parentPort,workerData} from 'node:worker_threads'; import {PermissionLedger} from ${JSON.stringify(moduleUrl)}; const db=new PermissionLedger(${JSON.stringify(path)},${JSON.stringify(config())});parentPort.postMessage({ready:true});Atomics.wait(workerData.gate,0,0,10000);let result; try {db.reserve(${JSON.stringify({ id, operationId: `operation_${id}`, requestHash: id, grantTxid: config().grantTxid, cost: '15000', templateDigest: 'f'.repeat(64), evidence: {}, dailyLimit: '20000', now: timestamp })});result='reserved'}catch(e){result=e.code}finally{db.close()}parentPort.postMessage({result})`
  const results = await Promise.all(['1'.repeat(64), '2'.repeat(64)].map(id => new Promise((resolve, reject) => {
    const worker = new Worker(new URL(`data:text/javascript,${encodeURIComponent(child(id))}`), { workerData: { gate }, execArgv: [] })
    worker.on('error', reject); worker.on('message', message => { if (message.ready) { ready++; if (ready === 2) { Atomics.store(gate, 0, 1); Atomics.notify(gate, 0, 2) } } else resolve(message.result) })
  })))
  assert.deepEqual(results.sort(), ['DAILY_LIMIT_EXCEEDED', 'reserved'])
  const final = new PermissionLedger(path, config()); assert.equal(final.usage(timestamp).usedProofs, '15000'); final.close(); rmSync(dir, { recursive: true })
})
test('outstanding signatures survive midnight and clock rollback never resets capacity', () => {
  const ledger = new PermissionLedger(':memory:', config()), next = timestamp + 86_400_000
  reserve(ledger, '1'.repeat(64), '20000'); ledger.transition('1'.repeat(64), 'reserved', 'signing', { now: timestamp })
  assert.equal(ledger.usage(next).usedProofs, '20000')
  assert.throws(() => reserve(ledger, '2'.repeat(64), '15000', next), { code: 'DAILY_LIMIT_EXCEEDED' })
  reserve(ledger, '3'.repeat(64), '5000', next)
  assert.throws(() => ledger.usage(timestamp), { code: 'CLOCK_ROLLBACK' }); ledger.close()
})
test('confirmed transactions are charged on both authorization and settlement days without double counting', () => {
  const ledger = new PermissionLedger(':memory:', config()), id = '1'.repeat(64), next = timestamp + 86_400_000
  reserve(ledger, id, '10000')
  for (const [from, to] of [['reserved', 'signing'], ['signing', 'signed'], ['signed', 'broadcast_unknown'], ['broadcast_unknown', 'confirmed']]) ledger.transition(id, from, to, { now: to === 'confirmed' ? next : timestamp })
  assert.equal(ledger.usage(next).usedProofs, '10000'); assert.equal(ledger.usage(next + 86_400_000).usedProofs, '0'); ledger.close()
})
test('idempotency cannot be bypassed by changing the action body or replacing a grant', () => {
  const ledger = new PermissionLedger(':memory:', config()), id = '1'.repeat(64)
  assert.equal(reserve(ledger, id, '10000').created, true); assert.equal(reserve(ledger, id, '10000').created, false)
  assert.throws(() => ledger.reserve({ id: '2'.repeat(64), operationId: `operation_${id}`, requestHash: id, grantTxid: 'd'.repeat(64), cost: '1', templateDigest: id, evidence: {}, dailyLimit: '30000', now: timestamp }), { code: 'IDEMPOTENCY_CONFLICT' }); ledger.close()
})
test('unknown signing outcome preserves reservation and never automatically re-signs', async () => {
  const c = { ...config(), autonomousSigning: true, bridgeEvidenceHash: 'e'.repeat(64) }; let calls = 0
  const { controller, ledger } = setup({ c, bridge: verifiedBridge(c, { signExact: async () => { calls++; throw new Error('Disconnected') } }) })
  await assert.rejects(controller.execute(request()), /Disconnected/)
  assert.equal((await controller.execute(request())).status, 'signing'); assert.equal(calls, 1); assert.equal(ledger.usage(timestamp).usedProofs, '1100'); ledger.close()
})
test('exact signed recovery evidence is persisted before uncertain broadcast; repeated request returns receipt', async () => {
  const c = { ...config(), autonomousSigning: true, bridgeEvidenceHash: 'e'.repeat(64) }; let calls = 0
  const { controller, ledger } = setup({ c, bridge: verifiedBridge(c, { broadcastExact: async () => { calls++; const row = ledger.byOperation(request().operationId); assert.equal(row.status, 'broadcast_unknown'); assert.ok(JSON.parse(row.evidence).rawTransactionHex); throw new Error('Timeout') } }) })
  await assert.rejects(controller.execute(request()), /Timeout/)
  const result = await controller.execute(request()); assert.equal(result.status, 'broadcast_unknown'); assert.match(result.txid, /^[a-f0-9]{64}$/); assert.equal(calls, 1); ledger.close()
})
test('same-user wallet/password isolation and missing bridge proof fail before any reservation', async () => {
  for (const c of [{ ...config(), autonomousSigning: true, bridgeEvidenceHash: 'e'.repeat(64), agentUids: [process.getuid()] }, { ...config(), autonomousSigning: true, bridgeEvidenceHash: 'e'.repeat(64) }]) {
    const { controller, ledger } = setup({ c })
    await assert.rejects(controller.execute(request())); assert.equal(ledger.usage(timestamp).usedProofs, '0'); ledger.close()
  }
})
test('raw output, funding amount, recipient, change and fee substitution all fail exact validation', () => {
  const c = config(), r = request(), f = fixture(c, r)
  const verify = value => validatePrepared({ ...value, request: r, config: c, policy: policy(), checkpoint })
  assert.equal(verify(f).costProofs, '1100')
  for (const mutate of [value => { value.expected.outputs[0].recipientAddress = 'attacker' }, value => { value.expected.inputs[0].valueProofs = '11000' }, value => { value.expected.inputs[0].scriptPubKey = `5120${'dd'.repeat(32)}` }, value => { value.prepared.unsignedTransactionHex = wire({ payment: '1001' }) }, value => { value.expected.action = 'publish.article' }]) {
    const altered = structuredClone(f); mutate(altered); assert.throws(() => verify(altered))
  }
  assert.throws(() => verify({ ...f, expected: { ...f.expected, outputs: f.expected.outputs.map(output => ({ ...output, kind: 'change' })) } }), { code: 'CHANGE_SCRIPT_MISMATCH' })
})
test('signed transaction outputs and sighash scope cannot escape the reviewed template', () => {
  const c = config(), r = request(), checked = validatePrepared({ ...fixture(c, r), request: r, config: c, policy: policy(), checkpoint })
  assert.equal(validateSigned(wire({ witness: '11'.repeat(64) }), checked), decodeTransaction(wire({ witness: '11'.repeat(64) })).txid)
  assert.throws(() => validateSigned(wire({ witness: '11'.repeat(64), payment: '1001' }), checked), { code: 'SIGNED_TRANSACTION_CHANGED' })
  assert.throws(() => validateSigned(wire({ witness: `${'11'.repeat(64)}83` }), checked), { code: 'SIGNED_SIGHASH_DENIED' })
})
test('owner-pinned endpoint cannot redirect and request cannot substitute its grant', async () => {
  let observed
  const g = grant(), wireDetail = { complete: true, currentStatusVerified: true, eventsComplete: true, status: g.status, grantTxid: g.txid, walletAddress: g.walletAddress, network: g.network, policy: g.policy, permission: { txid: g.txid, walletAddress: g.walletAddress }, currentPermission: { headTxid: g.headTxid, walletAddress: g.walletAddress }, evidence: { ...g.evidence, verifiedAt: new Date(g.evidence.verifiedAt).toISOString() }, tip: g.evidence.tip }
  const reader = new CanonicalPolicyApi({ fetchImpl: async (url, options) => { observed = { url: url.href, options }; return new Response(JSON.stringify(wireDetail), { status: 200 }) } })
  assert.deepEqual(await reader.read(config()), grant()); assert.equal(new URL(observed.url).searchParams.get('txid'), config().grantTxid); assert.equal(observed.options.redirect, 'error')
  for (const base of ['http://example.com', 'http://localhost:8081', 'https://user:pass@example.com', 'https://example.com/arbitrary']) assert.throws(() => normalizeConfig({ ...config(), policyApiBase: base }))
})
test('keyring secret access is unavailable without independent isolation and exact transaction consent', async () => {
  const keyring = new SecretServiceReferenceAdapter(config())
  await assert.rejects(keyring.withUnlockSecret({}, () => assert.fail('No secret must be fetched')), { code: 'SECRET_ACCESS_NOT_AUTHORIZED' })
})
test('disabled signing grant and absent WORK restrictions deny actions before planning', async () => {
  const { controller, ledger } = setup({ read: async () => ({ ...grant(), policy: { ...policy(), signingEnabled: false } }) })
  await assert.rejects(controller.plan(request()), { code: 'GRANT_SIGNING_DISABLED' }); ledger.close()
  const next = setup(); await assert.rejects(next.controller.plan({ operationId: 'work_fixture_0001', action: 'amo.listwork', payload: { faceProofs: '25000' } }), { code: 'WORK_ACTION_DENIED' }); next.ledger.close()
})


function ratePolicy(rate = '0.5') {
  const { maxMinerFeeProofs, ...base } = policy()
  return { ...base, minerFeeRateProofsPerVbyte: rate }
}
function checkRateFee(rate, fee, c = config()) {
  const r = request(), f = fixture(c, r, { change: (9000n - BigInt(fee)).toString() })
  return validatePrepared({ ...f, request: r, config: c, policy: normalizePolicy(ratePolicy(rate)), checkpoint })
}
test('canonical rates and historical caps stay distinct; mixed or ambiguous policy forms fail closed', () => {
  assert.deepEqual(normalizePolicy(policy()), JSON.parse(canonical(policy())))
  for (const rate of ['0.1', '0.5', '1', '2', '0.10000001', '1.00000001', '17.25']) assert.equal(normalizePolicy(ratePolicy(rate)).minerFeeRateProofsPerVbyte, rate)
  for (const rate of [0.5, null, '', '0', '0.09', '0.09999999', '00.5', '.5', '0.50', '1.0', '1e-1', '0.500000001', 'NaN', 'Infinity', '-1', ' 0.5']) assert.throws(() => normalizePolicy(ratePolicy(rate)), { code: 'INVALID_MINER_FEE_RATE' })
  assert.throws(() => normalizePolicy({ ...policy(), minerFeeRateProofsPerVbyte: '0.5' }), { code: 'UNKNOWN_OR_MISSING_FIELD' })
  const { minerFeeRateProofsPerVbyte, ...withoutFee } = ratePolicy()
  assert.throws(() => normalizePolicy(withoutFee), { code: 'UNKNOWN_OR_MISSING_FIELD' })
})
test('rate grants derive the construction fee from exact bytes and prevouts with exact upward whole-proof rounding', () => {
  // Fixed known template: 10 bytes overhead + 160 input + 31 P2WPKH payment + 43 Taproot change = 244 vB.
  for (const [rate, fee] of [['0.1', '25'], ['0.5', '122'], ['1', '244'], ['2', '488'], ['0.10000001', '25'], ['0.25', '61'], ['0.3', '74']]) {
    const checked = checkRateFee(rate, fee)
    assert.equal(checked.minerFeeProofs, fee); assert.equal(checked.estimatedVirtualBytes, 244)
    assert.equal(checked.minerFeeRateProofsPerVbyte, rate); assert.equal(checked.costProofs, (1000n + BigInt(fee)).toString())
  }
  // The native-P2WPKH wallet uses the same existing conservative input convention: 10 + 160 + 31 + 31.
  const c = { ...config(), walletScriptPubKey: `0014${'bb'.repeat(20)}` }
  assert.equal(checkRateFee('0.5', '116', c).estimatedVirtualBytes, 232)
})
test('selected rate cannot be bumped, discounted or silently increased by absorbed dust', () => {
  for (const fee of ['121', '123', '244', '667']) assert.throws(() => checkRateFee('0.5', fee), { code: 'MINER_FEE_RATE_MISMATCH' })
  const c = config(), r = request(), f = fixture(c, r, { change: '8878' })
  for (const field of ['estimatedVirtualBytes', 'feeRate', 'minerFeeRateProofsPerVbyte', 'minerFeeProofs']) {
    assert.throws(() => validatePrepared({ ...f, expected: { ...f.expected, [field]: field === 'estimatedVirtualBytes' ? 244 : '0.5' }, request: r, config: c, policy: ratePolicy(), checkpoint }), { code: 'UNKNOWN_OR_MISSING_FIELD' })
  }
  // Historical whole-proof caps are still caps and receive no invented rate.
  const historical = validatePrepared({ ...fixture(c, r), request: r, config: c, policy: policy(), checkpoint })
  assert.equal(historical.minerFeeProofs, '100'); assert.equal(historical.minerFeeRateProofsPerVbyte, undefined)
  assert.equal(historical.estimatedVirtualBytes, undefined)
  assert.equal(validatePrepared({ ...fixture(c, r, { change: '8000' }), request: r, config: c, policy: policy(), checkpoint }).minerFeeProofs, '1000')
  assert.throws(() => validatePrepared({ ...fixture(c, r, { change: '7999' }), request: r, config: c, policy: policy(), checkpoint }), { code: 'TRANSACTION_LIMIT_EXCEEDED' })
  assert.throws(() => validatePrepared({ ...f, request: r, config: c, policy: { ...ratePolicy(), maxTransactionProofs: '1121' }, checkpoint }), { code: 'TRANSACTION_LIMIT_EXCEEDED' })

})
test('rate size handles CompactSize boundaries and cannot infer an unknown input signing path', () => {
  const tx = decodeTransaction(wire()), script = config().walletScriptPubKey
  // 253 inputs and outputs use three-byte CompactSizes; 253-byte script also uses a three-byte prefix.
  const large = { ...tx, inputs: Array.from({ length: 253 }, () => tx.inputs[0]), outputs: Array.from({ length: 253 }, () => ({ valueProofs: '0', scriptPubKey: '6a'.repeat(253) })) }
  assert.equal(estimatedTransactionVirtualBytes(large, Array.from({ length: 253 }, () => script)), 8 + 3 + 3 + 253 * 160 + 253 * (8 + 3 + 253))
  const c = { ...config(), walletScriptPubKey: `0020${'bb'.repeat(32)}` }
  assert.throws(() => checkRateFee('0.5', '122', c), { code: 'UNSUPPORTED_FEE_ESTIMATE_INPUT' })
})
test('signed size variation preserves the exact construction fee; overlarge signature data fails closed', () => {
  const checked = checkRateFee('0.5', '122'), signed = wire({ witness: '11'.repeat(64), change: '8878' })
  assert.ok(decodeTransaction(signed).virtualBytes < checked.estimatedVirtualBytes)
  assert.equal(validateSigned(signed, checked), decodeTransaction(signed).txid)
  assert.throws(() => validateSigned(wire({ witness: '11'.repeat(64), change: '8877' }), checked), { code: 'SIGNED_TRANSACTION_CHANGED' })
  assert.throws(() => validateSigned(wire({ witness: '11'.repeat(600), change: '8878' }), checked), { code: 'SIGNED_FEE_ESTIMATE_EXCEEDED' })
})
test('closed rate planning exposes the selected rate and derived size without reserving or enabling signing', async () => {
  const { controller, ledger } = setup({ read: async () => ({ ...grant(), policy: ratePolicy() }), fixtureOptions: { change: '8878' } })
  const result = await controller.plan(request())
  assert.equal(result.minerFeeRateProofsPerVbyte, '0.5'); assert.equal(result.estimatedVirtualBytes, 244)
  assert.equal(result.minerFeeProofs, '122'); assert.equal(result.costProofs, '1122'); assert.equal(result.executable, false)
  assert.equal(ledger.usage(timestamp).usedProofs, '0'); assert.equal(ledger.byOperation(request().operationId), null)
  await assert.rejects(controller.execute(request()), { code: 'AUTONOMOUS_SIGNING_DISABLED' }); ledger.close()
})


function preparedOutputs(inputs, outputs) {
  const outpoint = input => Buffer.concat([Buffer.from(input.txid, 'hex').reverse(), u32(input.vout), compact(0), u32(input.sequence)])
  const utxo = output => Buffer.concat([u64(output.valueProofs), field(Buffer.from(output.scriptPubKey, 'hex'))])
  const raw = Buffer.concat([u32(2), compact(inputs.length), ...inputs.map(outpoint), compact(outputs.length), ...outputs.map(utxo), u32(0)])
  const psbt = Buffer.concat([Buffer.from('70736274ff', 'hex'), field(Buffer.from([0])), field(raw), compact(0),
    ...inputs.map(input => Buffer.concat([field(Buffer.from([1])), field(utxo(input)), compact(0)])), ...outputs.map(() => compact(0))])
  return { unsignedTransactionHex: raw.toString('hex'), psbtHex: psbt.toString('hex') }
}

test('typed WORK List preserves the original face and binds expanded admission, budget and ticket separately', async () => {
  const c = config()
  const r = faceProofs => ({ operationId: 'listwork_fixture_0001', action: 'amo.listwork', payload: { faceProofs } })
  for (const face of [250000, '0250000', '25000.0', '50000', '250,000']) {
    assert.throws(() => normalizeRequest(r(face)), { code: 'UNSUPPORTED_WORK_FACE' })
  }
  assert.notEqual(requestId(c, normalizeRequest(r('25000'))), requestId(c, normalizeRequest(r('250000'))))
  const admission = { tipHeight: checkpoint.height, tipHash: checkpoint.hash, protocolWritesEnabled: true,
    listingWritesEnabled: true, expandedLiquidity: { listingWritesEnabled: true } }
  const allowed = { ...policy(), maxTransactionProofs: '6106',
    workLimits: { maxAmountSubatoms: '100000', minSaleProofs: '25000', maxPurchaseProofs: '25000', maxOpenListings: 1 } }
  function listing(face, mutate = () => {}) {
    const request = normalizeRequest(r(face))
    const { expected } = fixture(c, request)
    expected.outputs = [
      { kind: 'registry', valueProofs: '546', scriptPubKey: WORK_AMO_LISTING_REGISTRY_SCRIPT },
      { kind: 'protocol', valueProofs: '0', scriptPubKey: '6a0153' },
      { kind: 'sale-ticket', valueProofs: '546', scriptPubKey: c.walletScriptPubKey },
    ]
    if (face === '250000') expected.outputs.push({ kind: 'liquidity-fee', valueProofs: '5460', scriptPubKey: WORK_AMO_LIQUIDITY_FEE_SCRIPT })
    expected.outputs.push({ kind: 'change', valueProofs: face === '250000' ? '3348' : '8808', scriptPubKey: c.walletScriptPubKey })
    expected.work = { canonicalVerified: true, quantityBoundVerified: true, amountSubatoms: '100000', priceProofs: face, openListings: 0 }
    if (face === '250000') expected.work.workAmoV8 = structuredClone(admission)
    mutate(expected)
    return { request, expected, prepared: preparedOutputs(expected.inputs, expected.outputs), config: c, policy: allowed, checkpoint }
  }
  assert.equal(validatePrepared(listing('25000')).costProofs, '646')
  const expanded = listing('250000')
  const { ledger, controller } = setup({ read: async () => ({ ...grant(c), policy: allowed }) })
  controller.actionAdapters['amo.listwork'] = { prepare: async () => expanded.prepared, verify: async () => expanded.expected }
  try {
    const plan = await controller.plan(expanded.request)
    assert.deepEqual(plan.listingCharges, { registryFeeProofs: '546', liquidityFeeProofs: '5460', lockedTicketProofs: '546' })
    assert.equal(plan.costProofs, '6106')
    assert.equal(plan.minerFeeProofs, '100')
    assert.equal(plan.executable, false)
    assert.equal(ledger.usage(timestamp).usedProofs, '0')
  } finally { ledger.close() }
  for (const status of [undefined, { ...admission, tipHeight: checkpoint.height - 1 }, { ...admission, tipHash: 'f'.repeat(64) },
    { ...admission, protocolWritesEnabled: false }, { ...admission, listingWritesEnabled: false },
    { ...admission, expandedLiquidity: undefined }, { ...admission, expandedLiquidity: { listingWritesEnabled: false } },
    { ...admission, expandedLiquidity: undefined, expandedLiquidityV2: { listingWritesEnabled: true } }]) {
    assert.throws(() => validatePrepared(listing('250000', e => { e.work.workAmoV8 = status })), { code: 'EXPANDED_WORK_LIST_UNAVAILABLE' })
  }
  assert.throws(() => validatePrepared(listing('250000', e => { e.work.priceProofs = '25000' })), { code: 'WORK_LISTING_FACE_MISMATCH' })
  assert.throws(() => validatePrepared({ ...expanded, policy: { ...allowed, maxTransactionProofs: '6105' } }), { code: 'TRANSACTION_LIMIT_EXCEEDED' })
  for (const mutate of [
    e => { e.outputs[3].scriptPubKey = WORK_AMO_LISTING_REGISTRY_SCRIPT },
    e => { e.outputs[3].valueProofs = '5459'; e.outputs[0].valueProofs = '547' },
    e => { [e.outputs[2], e.outputs[3]] = [e.outputs[3], e.outputs[2]] },
    e => { e.outputs[2].valueProofs = '545'; e.outputs[4].valueProofs = '3349' },
  ]) assert.throws(() => validatePrepared(listing('250000', mutate)), { code: 'EXPANDED_WORK_LIST_OUTPUTS_INVALID' })
})

test('a 2,500,000-proof WORK List needs its own admission and pays both liquidity fees in order after the ticket', async () => {
  const c = config(), open = { listingWritesEnabled: true }, closed = { listingWritesEnabled: false }
  const r = faceProofs => ({ operationId: 'listwork_fixture_0002', action: 'amo.listwork', payload: { faceProofs } })
  const admission = { tipHeight: checkpoint.height, tipHash: checkpoint.hash, protocolWritesEnabled: true,
    listingWritesEnabled: true, expandedLiquidity: closed, expandedLiquidityV2: open }
  const workLimits = { maxAmountSubatoms: '100000', minSaleProofs: '2500000', maxPurchaseProofs: '0', maxOpenListings: 1 }
  const exact = { ...policy(), maxTransactionProofs: '60706', dailyLimitProofs: '60706', workLimits }
  const wide = { ...exact, maxTransactionProofs: '200000', dailyLimitProofs: '200000', workLimits: { ...workLimits, minSaleProofs: '25000' } }
  const first = '76a91435e1f038bdcb9a120596328de860dd9189375a3788ac', second = '76a914adf79c55d637a7163c4ac03d771de50e3e5615f088ac'
  function listing(mutate = () => {}, { face = '2500000', policy: allowed = exact } = {}) {
    const request = normalizeRequest(r(face)), { expected } = fixture(c, request)
    expected.inputs[0].valueProofs = '200000'
    expected.outputs = [
      { kind: 'registry', valueProofs: '546', scriptPubKey: '76a914373fb7e4166289b3e09a82ac74c4d2c4dccdaa0288ac' },
      { kind: 'protocol', valueProofs: '0', scriptPubKey: '6a0153' },
      { kind: 'sale-ticket', valueProofs: '546', scriptPubKey: c.walletScriptPubKey },
      { kind: 'liquidity-fee', valueProofs: '54600', scriptPubKey: first },
      { kind: 'liquidity-fee', valueProofs: '5460', scriptPubKey: second },
    ]
    expected.work = { canonicalVerified: true, quantityBoundVerified: true, amountSubatoms: '100000', priceProofs: face,
      openListings: 0, workAmoV8: structuredClone(admission) }
    mutate(expected)
    // The miner fee stays 100, so only the changed output can be the reason for a refusal.
    const spent = expected.outputs.reduce((total, output) => total + BigInt(output.valueProofs), 100n)
    expected.outputs.push({ kind: 'change', valueProofs: (200000n - spent).toString(), scriptPubKey: c.walletScriptPubKey })
    return { request, expected, prepared: preparedOutputs(expected.inputs, expected.outputs), config: c, policy: allowed, checkpoint }
  }
  const refused = (code, mutate, options) => assert.throws(() => validatePrepared(listing(mutate, options)), { code })

  const list = listing(), { ledger, controller } = setup({ read: async () => ({ ...grant(c), policy: exact }) })
  controller.actionAdapters['amo.listwork'] = { prepare: async () => list.prepared, verify: async () => list.expected }
  try {
    const plan = await controller.plan(list.request)
    assert.deepEqual(plan.listingCharges, { registryFeeProofs: '546', liquidityFees: [
      { address: '15uuUe7ZUgHKxEKp2KSXTkSGJr6yoGNvhs', proofs: '54600' },
      { address: '1GrrXUmBftWhGCF7XfVUQENY8Js6vUiueR', proofs: '5460' },
    ], lockedTicketProofs: '546' })
    const { registryFeeProofs, liquidityFees, lockedTicketProofs } = plan.listingCharges
    assert.equal([registryFeeProofs, ...liquidityFees.map(fee => fee.proofs), lockedTicketProofs].reduce((sum, proofs) => sum + BigInt(proofs), 0n), 61152n)
    // The ticket returns to the wallet's own script, so the plan costs 60,606 and the 100 miner fee.
    assert.equal(plan.costProofs, '60706'); assert.equal(plan.minerFeeProofs, '100')
    assert.equal(plan.executable, false); assert.equal(ledger.usage(timestamp).usedProofs, '0')
  } finally { ledger.close() }
  assert.equal(validatePrepared(listing(e => { e.work.workAmoV8.expandedLiquidity = open })).costProofs, '60706')

  for (const status of [undefined, { ...admission, tipHeight: checkpoint.height - 1 }, { ...admission, tipHash: 'f'.repeat(64) },
    { ...admission, protocolWritesEnabled: false }, { ...admission, listingWritesEnabled: false },
    ...[undefined, null, {}, closed, { listingWritesEnabled: 'true' }].map(expandedLiquidityV2 => ({ ...admission, expandedLiquidity: open, expandedLiquidityV2 }))]) {
    refused('EXPANDED_WORK_LIST_UNAVAILABLE', e => { e.work.workAmoV8 = status })
  }
  for (const mutate of [
    e => { e.outputs.splice(3, 1) },
    e => { e.outputs.splice(4, 1) },
    e => { e.outputs.splice(3, 2) },
    e => { e.outputs[3].valueProofs = '54599' }, e => { e.outputs[3].valueProofs = '54601' },
    e => { e.outputs[4].valueProofs = '5459' }, e => { e.outputs[4].valueProofs = '5461' },
    e => { e.outputs[3].scriptPubKey = second }, e => { e.outputs[4].scriptPubKey = first },
    e => { e.outputs[3].scriptPubKey = second; e.outputs[4].scriptPubKey = first },
    e => { e.outputs[3].scriptPubKey = c.walletScriptPubKey }, e => { e.outputs[4].scriptPubKey = c.walletScriptPubKey },
    e => { e.outputs.splice(3, 2, { ...e.outputs[3], valueProofs: '60060' }) },
    e => { e.outputs.splice(3, 2, { ...e.outputs[4], valueProofs: '60060' }) },
    e => { e.outputs.push(e.outputs[3]) }, e => { e.outputs.push(e.outputs[4]) },
    e => { e.outputs.push({ kind: 'liquidity-fee', valueProofs: '1', scriptPubKey: first }) },
    e => { [e.outputs[3], e.outputs[4]] = [e.outputs[4], e.outputs[3]] },
    e => { [e.outputs[2], e.outputs[3]] = [e.outputs[3], e.outputs[2]] },
    e => { e.outputs[3].kind = 'payment'; e.outputs[3].recipientAddress = 'recipient-fixture' },
    e => { e.outputs[0].valueProofs = '547' }, e => { e.outputs[2].valueProofs = '545' },
    e => { e.outputs[2].scriptPubKey = `5120${'dd'.repeat(32)}` },
  ]) refused('EXPANDED_WORK_LIST_OUTPUTS_INVALID', mutate, { policy: wide })

  refused('EXPANDED_WORK_LIST_OUTPUTS_INVALID', e => { e.work.workAmoV8.expandedLiquidity = open }, { face: '250000', policy: wide })
  refused('OUTPUT_TEMPLATE_MISMATCH', undefined, { face: '25000', policy: wide })
  refused('WORK_LISTING_FACE_MISMATCH', e => { e.work.priceProofs = '250000' })
  refused('TRANSACTION_LIMIT_EXCEEDED', undefined, { policy: { ...exact, maxTransactionProofs: '60705' } })
  refused('WORK_AMOUNT_EXCEEDED', e => { e.work.amountSubatoms = '100001' })
  refused('WORK_SALE_PRICE_TOO_LOW', undefined, { policy: { ...exact, workLimits: { ...workLimits, minSaleProofs: '2500001' } } })
  refused('OPEN_LISTINGS_LIMIT_EXCEEDED', e => { e.work.openListings = 1 })

  for (const face of [2500000, '02500000', '2500000.0', '2,500,000', '2500001', '5000000']) {
    assert.throws(() => normalizeRequest(r(face)), { code: 'UNSUPPORTED_WORK_FACE' })
  }
  const unknown = r('5000000')
  assert.throws(() => validatePrepared({ ...list, request: unknown, expected: { ...list.expected, requestDigest: digest(unknown) } }), { code: 'UNSUPPORTED_WORK_FACE' })
})

test('buyer-funded fee targets count both wallet and independently bound foreign ticket inputs', () => {
  const c = config(), r = { operationId: 'buyer_fixture_0001', action: 'amo.buywork', payload: { listingTxid: 'd'.repeat(64) } }
  const make = (fee, foreignScript = `76a914${'dd'.repeat(20)}88ac`) => {
    const inputs = [
      { txid: 'aa'.repeat(32), vout: 0, sequence: 0xfffffffd, valueProofs: '10000', scriptPubKey: c.walletScriptPubKey, kind: 'wallet' },
      { txid: 'bb'.repeat(32), vout: 1, sequence: 0xfffffffd, valueProofs: '1000', scriptPubKey: foreignScript, kind: 'sale-ticket' },
    ]
    const outputs = [
      { valueProofs: '1000', scriptPubKey: `0014${'cc'.repeat(20)}`, kind: 'payment', recipientAddress: 'recipient-fixture' },
      { valueProofs: (10000n - BigInt(fee)).toString(), scriptPubKey: c.walletScriptPubKey, kind: 'change' },
    ]
    const expected = { action: r.action, requestDigest: digest(normalizeRequest(r)), checkpoint, version: 2, locktime: 0, inputs, outputs,
      work: { canonicalVerified: true, quantityBoundVerified: true, amountSubatoms: '1', priceProofs: '1000', listingTxid: r.payload.listingTxid }, signaturePolicy: { verified: true, inputs: [{ index: 0, sighashTypes: [0, 1] }] } }
    const p = { ...ratePolicy(), allowedActions: ['amo.buywork'], workLimits: { maxAmountSubatoms: '1000', minSaleProofs: '546', maxPurchaseProofs: '5000', maxOpenListings: 1 } }
    return validatePrepared({ prepared: preparedOutputs(inputs, outputs), expected, request: r, config: c, policy: p, checkpoint })
  }
  // Two inputs: 10 + 320 + 31 + 43 = 404 conservative vB; at 0.5 the exact target is 202.
  const checked = make('202'); assert.equal(checked.estimatedVirtualBytes, 404); assert.equal(checked.minerFeeProofs, '202')
  assert.throws(() => make('122'), { code: 'MINER_FEE_RATE_MISMATCH' })
  assert.throws(() => make('202', `a914${'dd'.repeat(20)}87`), { code: 'UNSUPPORTED_FEE_ESTIMATE_INPUT' })
})
