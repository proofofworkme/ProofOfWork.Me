import * as payProtocol from "../../shared/protocol/pay.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";
import * as bitcoin from "bitcoinjs-lib";
import { createOwnerOutputCommitmentFixture, signOwnerOutputCommitmentPsbt } from "../../../tests/fixtures/ownerOutputCommitment.mjs";
import { verifyOwnerOutputCommitment } from "../../shared/protocol/ownerOutputCommitment.mjs";
import { buildWorkBatchPayload, WORK_BATCH_TOKEN_ID, WORK_BATCH_REGISTRY_ADDRESS } from "../../shared/protocol/workBatch.mjs";

const root = new URL("../../../", import.meta.url);
function loadTs(path, imports = {}) {
  const exports = {};
  const source = ts.transpileModule(readFileSync(new URL(path, root), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  vm.runInNewContext(source, { exports, Buffer, require: name => { assert.ok(Object.hasOwn(imports, name), name); return imports[name]; } });
  return exports;
}
const recovery = loadTs("src/shared/wallet/actionRecovery.ts");
const batchRecovery = loadTs("src/shared/work/workBatchRecovery.ts", { "../wallet/actionRecovery": recovery, "../protocol/pay.mjs": payProtocol });
const paymentReview = loadTs("src/shared/wallet/paymentReview.ts", { "bitcoinjs-lib": bitcoin, buffer: { Buffer } });
const app = readFileSync(new URL("src/App.tsx", root), "utf8");
const ast = ts.createSourceFile("App.tsx", app, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const functions = new Map();
function visit(node) {
  if (ts.isFunctionDeclaration(node) && node.name) functions.set(node.name.text, node.getText(ast));
  ts.forEachChild(node, visit);
}
visit(ast);
const selected = ["psbtUnsignedTransactionIntent", "rawUnsignedTransactionIntent", "assertSignedTransactionIntent", "ownerOutputEvidenceFromPreparedPayment", "walletSigningStageText", "walletSigningStageReporter", "signAndBroadcastPsbtDetailed", "reviewAndSendAction"];
const compiled = ts.transpileModule(selected.map(name => functions.get(name)).join("\n"), { compilerOptions: { module: ts.ModuleKind.None, target: ts.ScriptTarget.ES2022 } }).outputText;
const owner = createOwnerOutputCommitmentFixture({ spendPath: "p2wpkh" }).ownerAddress;
const recipients = [
  { recipientAddress: "1F1zepCJ8VPcPoeMt6G4BPKuE3CYAxCKNY", amountSubatoms: "1" },
  { recipientAddress: "1KNkUBREnfno2BeV7QsBf8XCWZN6YFfxPH", amountSubatoms: "1" },
];
const payload = buildWorkBatchPayload(recipients);

function fixture({ contextChanges = false, unknown = false, weakSignature = false, changeAfterFinalPreflight = false, retainSignedReceipt = true, failFinalFunding = false, walletStalls = false } = {}) {
  const storageValues = new Map();
  const storage = { getItem: key => storageValues.get(key) ?? null, setItem: (key, value) => storageValues.set(key, value) };
  const funding = new bitcoin.Transaction();
  funding.addInput(Buffer.alloc(32, 9), 0);
  const script = bitcoin.address.toOutputScript(owner);
  funding.addOutput(script, 20000n);
  const psbt = new bitcoin.Psbt();
  psbt.addInput({ hash: funding.getId(), index: 0, witnessUtxo: { script, value: 20000n }, sighashType: bitcoin.Transaction.SIGHASH_ALL });
  psbt.addOutput({ address: WORK_BATCH_REGISTRY_ADDRESS, value: 546n });
  psbt.addOutput({ script: bitcoin.script.compile([bitcoin.opcodes.OP_RETURN, Buffer.from(payload)]), value: 0n });
  psbt.addOutput({ address: owner, value: 18000n });
  const prepared = { psbtHex: psbt.toHex(), inputCount: 1, feeSats: 1454, changeSats: 18000, dustFeeSats: 0, strictOwnerOutputCommitment: true };
  let current = true, signCalls = 0, broadcastCalls = 0, ownerChecks = 0;
  const receiptStages = [], preflights = [], statuses = [], events = [], timers = [];
  let fundingReads = 0;
  const actionReviewResolverRef = { current: null };
  const wallet = { signPsbt: async (hex, options) => {
    signCalls++; events.push("provider-request:" + statuses.at(-1));
    // A stalled wallet outlasts the delay while the request is still open.
    if (walletStalls) for (const timer of timers.filter(item => !item.cleared && !item.fired)) { timer.fired = true; timer.run(); }
    assert.equal(options.toSignInputs[0].sighashTypes[0], bitcoin.Transaction.SIGHASH_ALL);
    const signed = signOwnerOutputCommitmentPsbt(hex, { spendPath: "p2wpkh", hashType: weakSignature ? 2 : 1 });
    if (contextChanges) current = false;
    return signed;
  } };
  const context = vm.createContext({
    ...paymentReview, ...recovery, bitcoin, Buffer, verifyOwnerOutputCommitment,
    address: owner, network: "livenet", feeRate: 1, localStorage: storage, actionReviewResolverRef,
    setTimeout: (run, delayMs) => timers.push({ run, delayMs, cleared: false, fired: false }),
    clearTimeout: id => { if (timers[id - 1]) timers[id - 1].cleared = true; },
    actionInFlightRef: { current: false }, actionReturnFocusRef: { current: null },
    bitcoinNetwork: () => bitcoin.networks.bitcoin, networkLabel: () => "Mainnet",
    bytesToHex: bytes => Buffer.from(bytes).toString("hex"),
    errorMessage: (error, fallback) => error?.message || fallback,
    setStatus: status => statuses.push(status.text), setActionRecoveryError() {}, setActionReceipts: rows => receiptStages.push(rows[0]?.status),
    setActionReview: review => { assert.equal(review.evidence.outputs.filter(row => row.kind === "payment").length, 1); actionReviewResolverRef.current(true); },
    ensureWalletNetwork: async () => {}, assertActiveWalletAddress: async () => {},
    fetchAddressApiUtxos: async () => (++fundingReads === 2 && failFinalFunding) ? [] : [{ txid: funding.getId(), vout: 0, value: 20000, status: { confirmed: true } }],
    assertTransactionIntentDoesNotSpendReservedListingAnchors: async () => {
      ownerChecks++;
      // Calls: review preparation, pre-sign signature helper, post-sign helper.
      if (changeAfterFinalPreflight && ownerChecks === 3) current = false;
    },
    broadcastSignedRawTransaction: async raw => {
      broadcastCalls++; events.push("relay:" + statuses.at(-1));
      const saved = recovery.readActionReceipts(storage)[0];
      assert.equal(saved.status, "unknown");
      assert.equal(saved.txid, bitcoin.Transaction.fromHex(raw).getId());
      if (unknown) throw new Error("Fixture broadcast outcome unknown");
      return { txid: saved.txid, opReturnCount: 1 };
    },
  });
  vm.runInContext(compiled + "\nthis.run = reviewAndSendAction;", context);
  const run = () => context.run({
    prepared, title: "Review WORK batch", fields: [["Transfer mode", batchRecovery.WORK_BATCH_RECEIPT_MARKER], ["Total subatoms", "2"]],
    payload, registry: WORK_BATCH_REGISTRY_ADDRESS, registryProofs: 546, key: "credit-transfer:" + WORK_BATCH_TOKEN_ID,
    retainSignedReceipt, context: { wallet, trigger: null, assertCurrent: () => { if (!current) throw new Error("Wallet context changed"); } },
    revalidate: async ownTxid => {
      preflights.push(ownTxid);
      batchRecovery.assertNoUnresolvedWorkBatch(storage, owner, ownTxid);
    },
  });
  return { run, storage, preflights, receiptStages, statuses, events, timers, counts: () => ({ signCalls, broadcastCalls }) };
}

test("an exact ALL-signed batch retains its receipt before revalidation and exempts only itself", async () => {
  const value = fixture();
  const txid = await value.run();
  assert.deepEqual(value.preflights, [undefined, txid]);
  assert.deepEqual(value.receiptStages, ["unknown", "pending"]);
  assert.deepEqual(value.counts(), { signCalls: 1, broadcastCalls: 1 });
  assert.throws(() => batchRecovery.assertNoUnresolvedWorkBatch(value.storage, owner), /full batch/);
});
test("a wallet context change during signing retains the captured wallet receipt and blocks broadcast", async () => {
  const value = fixture({ contextChanges: true });
  await assert.rejects(value.run(), /status check/);
  assert.equal(recovery.readActionReceipts(value.storage)[0].address, owner);
  assert.equal(recovery.readActionReceipts(value.storage)[0].status, "unknown");
  assert.equal(value.counts().broadcastCalls, 0);
});
test("a context change after final preflight cannot bypass the last broadcast guard", async () => {
  const value = fixture({ changeAfterFinalPreflight: true });
  await assert.rejects(value.run(), /context changed/);
  assert.equal(recovery.readActionReceipts(value.storage)[0].status, "unknown");
  assert.equal(value.counts().broadcastCalls, 0);
});
test("unknown broadcast persists the entire batch hold and refuses another signature", async () => {
  const value = fixture({ unknown: true });
  await assert.rejects(value.run(), /status check/);
  await assert.rejects(value.run(), /earlier transaction/);
  assert.equal(recovery.readActionReceipts(value.storage)[0].status, "unknown");
  assert.deepEqual(value.counts(), { signCalls: 1, broadcastCalls: 1 });
});
test("a wallet choosing a weak signature cannot broadcast or create a valid batch receipt", async () => {
  const value = fixture({ weakSignature: true });
  await assert.rejects(value.run(), /committing all reviewed outputs/);
  assert.equal(recovery.readActionReceipts(value.storage).length, 0);
  assert.deepEqual(value.counts(), { signCalls: 1, broadcastCalls: 0 });
});

const WAITING = "Waiting for UniSat: transaction signature…";
const BROADCASTING = "Final checks passed. Broadcasting…";
test("the wallet prompt is shown only during the provider request and relay only after final checks", async () => {
  const value = fixture();
  await value.run();
  assert.deepEqual(value.statuses.slice(-6), [
    "Rechecking current registry, balances, and confirmed funding…",
    "Checking reserved outputs before opening UniSat…",
    WAITING,
    "Signature received. Verifying the signed transaction…",
    "Signature received. Rechecking current registry, balances, and confirmed funding…",
    BROADCASTING,
  ]);
  assert.deepEqual(value.events, ["provider-request:" + WAITING, "relay:" + BROADCASTING]);
  assert.equal(value.statuses.filter(text => text === WAITING).length, 1);
});
const STUCK_HINT = " If the UniSat window is stuck loading or Sign is greyed out, close it, lock and unlock UniSat, then try again.";
test("a wallet request that outlasts the delay adds the stuck-window hint once and leaves no timer behind", async () => {
  const value = fixture({ walletStalls: true });
  await value.run();
  assert.deepEqual(value.timers.map(timer => timer.delayMs), [20000]);
  assert.deepEqual(value.statuses.slice(-5, -3), [WAITING, WAITING + STUCK_HINT]);
  assert.equal(value.statuses.filter(text => text.includes(STUCK_HINT)).length, 1);
  assert.equal(value.statuses.at(-1), BROADCASTING);
  const quick = fixture();
  await quick.run();
  assert.deepEqual(quick.timers.map(timer => [timer.cleared, timer.fired]), [[true, false]]);
  assert.equal(quick.statuses.some(text => text.includes(STUCK_HINT)), false);
  const failed = fixture({ weakSignature: true });
  await assert.rejects(failed.run(), /committing all reviewed outputs/);
  assert.equal(failed.timers.every(timer => timer.cleared), true);
});
for (const retainSignedReceipt of [true, false]) {
  test(`failed post-sign checks acknowledge the signature and never show broadcasting (retained receipt: ${retainSignedReceipt})`, async () => {
    const value = fixture({ retainSignedReceipt, failFinalFunding: true });
    await assert.rejects(value.run(), retainSignedReceipt
      ? /Final checks stopped before relay; this page did not broadcast [0-9a-f]{64}\. Run a status check.*Prepared funding changed/
      : /^Error: Prepared funding changed/);
    assert.equal(value.statuses.at(-1), "Signature received. Rechecking current registry, balances, and confirmed funding…");
    assert.equal(value.statuses.includes(BROADCASTING), false);
    assert.equal(value.counts().broadcastCalls, 0);
    assert.equal(recovery.readActionReceipts(value.storage).length, retainSignedReceipt ? 1 : 0);
  });
}
test("a lost relay response exposes the known TXID and blocks another publication", async () => {
  const value = fixture({ unknown: true, retainSignedReceipt: false });
  await assert.rejects(value.run(), /Broadcast outcome requires a status check for [0-9a-f]{64}/);
  assert.equal(value.statuses.at(-1), BROADCASTING);
  await assert.rejects(value.run(), /earlier transaction/);
  assert.deepEqual(value.counts(), { signCalls: 1, broadcastCalls: 1 });
});
test("seller authorization and publication statuses are distinct at every stage", () => {
  const text = vm.runInNewContext(compiled + "\nwalletSigningStageText;");
  const stages = ["pre-sign-check", "wallet-request", "signature-returned", "final-checks", "relay"];
  for (const stage of stages) assert.notEqual(text("seller-authorization", stage), text("transaction", stage));
  for (const kind of ["seller-authorization", "transaction"]) {
    assert.deepEqual(stages.filter(stage => /Waiting for UniSat/.test(text(kind, stage))), ["wallet-request"]);
  }
  for (const name of ["signSaleTicketAuthorization", "signTokenSaleTicketAuthorization"]) {
    const body = functions.get(name);
    const order = ['onStage?.("pre-sign-check")', "assertListingAnchorUnspent(", 'onStage?.("wallet-request")', "wallet.signPsbt(", 'onStage?.("signature-returned")'].map(part => body.indexOf(part));
    assert.ok(order.every((at, index) => at >= 0 && (index === 0 || at > order[index - 1])), name);
  }
});

const SELLER = "bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4", OTHER = "1F1zepCJ8VPcPoeMt6G4BPKuE3CYAxCKNY";
function guard(walletOverrides = {}, { network = "livenet", switched = "livenet" } = {}) {
  let current = network, switches = 0;
  const wallet = { getAccounts: async () => [SELLER], ...walletOverrides };
  const guardSource = ts.transpileModule(["samePaymentAddress", "ensureWalletNetwork", "assertActiveWalletAddress"].map(name => functions.get(name)).join("\n"),
    { compilerOptions: { module: ts.ModuleKind.None, target: ts.ScriptTarget.ES2022 } }).outputText;
  const context = vm.createContext({ networkLabel: () => "Mainnet", errorMessage: (error, fallback) => error?.message || fallback, getWalletNetwork: async () => current,
    switchWalletNetwork: async () => { switches++; current = switched; } });
  vm.runInContext(guardSource + "\nthis.ensure = ensureWalletNetwork; this.active = assertActiveWalletAddress;", context);
  return { ensure: () => context.ensure(wallet, "livenet", SELLER), active: () => context.active(wallet, SELLER), switches: () => switches };
}
const NO_SWITCH = /No network switch was requested\..*No transaction was created\./;
test("each account-guard failure on the expected network names its own operation and stops the write", async () => {
  const cases = [
    [{ getAccounts: undefined }, /does not expose an account read/],
    [{ getAccounts: async () => { throw new Error("User rejected the request."); } }, /did not complete the account read \(User rejected the request\.\)/],
    [{ getAccounts: async () => [] }, /returned no active account/],
    [{ getAccounts: async () => [OTHER] }, new RegExp(`active UniSat account ${OTHER} is not the connected address ${SELLER}`)],
  ];
  for (const [overrides, expected] of cases) {
    const value = guard(overrides);
    await assert.rejects(value.ensure(), error => expected.test(error.message) && NO_SWITCH.test(error.message) && !/network switch\. /.test(error.message), String(expected));
    assert.equal(value.switches(), 0);
  }
  assert.equal(new Set(await Promise.all(cases.map(([overrides]) => guard(overrides).ensure().catch(error => error.message)))).size, cases.length);
});
test("network switches are reported as attempted, and only an exact verified seller proceeds", async () => {
  const matched = guard();
  assert.equal(await matched.ensure(), SELLER);
  await matched.active();
  const switched = guard({}, { network: "testnet" });
  assert.equal(await switched.ensure(), SELLER);
  assert.equal(switched.switches(), 1);
  const failed = guard({}, { network: "testnet", switched: "testnet" });
  await assert.rejects(failed.ensure(), /UniSat did not switch to Mainnet\. No transaction was created\./);
  const mismatchAfterSwitch = guard({ getAccounts: async () => [OTHER] }, { network: "testnet" });
  await assert.rejects(mismatchAfterSwitch.ensure(), /is not the connected address.*A switch to Mainnet was requested first\./);
  await assert.rejects(guard({ getAccounts: async () => [] }).active(), /returned no active account/);
  await assert.rejects(guard({ getAccounts: async () => [OTHER] }).active(), /is not the connected address/);
});
