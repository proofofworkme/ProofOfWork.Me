import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { Transaction } from "bitcoinjs-lib";
import {
  expandedLiquidityDeclarationCheck, expandedLiquidityDeclarationDraft, expandedLiquidityDeclarationPins,
} from "./build-work-amo-expanded-liquidity-declaration.mjs";
import { expandedLiquidityDeclarationRecord } from "../server/work-amo-expanded-liquidity.mjs";
import { normalizeExpandedLiquidityV2Pins } from "../server/work-amo-expanded-liquidity-v2.mjs";

const AUTHORITY = "76a91499b91dd27a616a71c0a1e9db6a86ceb8cff284c588ac";
const REGISTRY = "76a914373fb7e4166289b3e09a82ac74c4d2c4dccdaa0288ac";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const place = { txid: "aa".repeat(32), "block-height": "978900", "block-hash": "bb".repeat(32), "block-index": "7" };

// What Mail publishes: OP_RETURN and one push of "pwm1:m:" + memo.
function mailCarrier(memo) {
  const data = Buffer.from(`pwm1:m:${memo}`, "utf8");
  return Buffer.concat([Buffer.from([0x6a, 0x4d, data.length & 255, data.length >> 8]), data]).toString("hex");
}

function mailTransaction(draft, { change = AUTHORITY, input = AUTHORITY } = {}) {
  return {
    vin: [{ prevout: { scriptpubkey: input, value: 9000 } }],
    vout: [
      { scriptpubkey: REGISTRY, value: draft.mail.amountSats },
      { scriptpubkey: mailCarrier(draft.mail.memo), value: 0 },
      { scriptpubkey: change, value: 7000 },
    ],
  };
}

test("the draft memo makes Mail publish exactly the declaration record", () => {
  const draft = expandedLiquidityDeclarationDraft({ offset: "36" });
  const record = expandedLiquidityDeclarationRecord({ firstEligibleBlockOffset: 36, firstEligibleTransactionIndex: 0 });
  assert.equal(`pwm1:m:${draft.mail.memo}`, record);
  assert.equal(draft.expected.recordSha256, sha256(record));
  assert.equal(draft.expected.carrierScriptSha256, sha256(Buffer.from(mailCarrier(draft.mail.memo), "hex")));
  assert.equal(draft.mail.toAddress, "1638Vn6KtmK8p5r4oGvAXq9nmZb1emU1DV");
  assert.equal(draft.mail.amountSats, 546);
  assert.match(record, /\nfirstEligibleBlockOffset=36\nfirstEligibleTransactionIndex=0\n/u);
});

test("offsets that cannot be configured ahead of time are refused", () => {
  for (const offset of ["0", "1", "-3", "1.5", "x"]) {
    assert.throws(() => expandedLiquidityDeclarationDraft({ offset }), /at least 2 blocks/u);
  }
});

test("pins come from the transaction's own outputs and pass the server verifier", () => {
  const draft = expandedLiquidityDeclarationDraft({ offset: "36" });
  const result = expandedLiquidityDeclarationPins({ offset: "36", ...place }, mailTransaction(draft));
  assert.deepEqual(result.pins, {
    txid: place.txid, blockHeight: 978900, blockHash: place["block-hash"], blockTransactionIndex: 7,
    protocolVout: 1, recordOrdinal: 0, registryPaymentVout: 0,
    firstEligibleBlockOffset: 36, firstEligibleTransactionIndex: 0,
  });
  assert.equal(result.firstEligibleBlockHeight, 978936);
  assert.equal(result.environment, `WORK_AMO_EXPANDED_LIQUIDITY_DECLARATION=${JSON.stringify(result.pins)}`);
});

test("a transaction that breaks a declaration rule yields no pins", () => {
  const draft = expandedLiquidityDeclarationDraft({ offset: "36" });
  const pins = (transaction, offset = "36") => expandedLiquidityDeclarationPins({ offset, ...place }, transaction);
  assert.throws(() => pins(mailTransaction(draft, { input: REGISTRY })), /declaration rules/u);
  assert.throws(() => pins(mailTransaction(draft, { change: REGISTRY })), /one registry payment output, found 2/u);
  assert.throws(() => pins(mailTransaction(draft), "37"), /one carrier output, found 0/u);
  const doubled = mailTransaction(draft);
  doubled.vout[1].scriptpubkey = mailCarrier(`pwm1:m:${draft.mail.memo}`);
  assert.throws(() => pins(doubled), /one carrier output, found 0/u);
  const underpaid = mailTransaction(draft);
  underpaid.vout[0].value = 545;
  assert.throws(() => pins(underpaid), /one registry payment output, found 0/u);
});

const V2 = { tier: "2500000", offset: "144" };
const savedText = readFileSync(new URL("../declarations/work-amo-expanded-liquidity-v2.txt", import.meta.url), "utf8");

test("the 2,500,000 draft publishes exactly the saved declaration text", () => {
  const draft = expandedLiquidityDeclarationDraft(V2);
  assert.equal(`pwm1:m:${draft.mail.memo}`, savedText);
  assert.equal(draft.mail.memo.startsWith("pwm1:m:"), false);
  assert.equal(draft.expected.recordSha256, "0752736e9094ec12615cce240f202e117aa529aa22a79e5c511bab3b8b5446c4");
  assert.equal(draft.expected.recordBytes, 1606);
  assert.equal(draft.expected.carrierScriptSha256, sha256(Buffer.from(mailCarrier(draft.mail.memo), "hex")));
  assert.equal(draft.mail.toAddress, "1638Vn6KtmK8p5r4oGvAXq9nmZb1emU1DV");
  assert.equal(draft.mail.fromAuthorityScript, AUTHORITY);
  assert.equal(draft.mail.amountSats, 546);
  for (const offset of ["0", "1", "x"]) {
    assert.throws(() => expandedLiquidityDeclarationDraft({ ...V2, offset }), /at least 2 blocks/u);
  }
  // Each of these is a complete record that the server would verify, but not the approved one.
  for (const other of [{ offset: "2" }, { offset: "143" }, { offset: "145" }, { offset: "1440" }, { index: "1" }]) {
    assert.throws(() => expandedLiquidityDeclarationDraft({ ...V2, ...other }),
      /does not give the text in declarations\/work-amo-expanded-liquidity-v2\.txt/u);
  }
  for (const tier of ["25000", "5000000", "02500000", "", "toString"]) {
    assert.throws(() => expandedLiquidityDeclarationDraft({ ...V2, tier }), /--tier must be 250000 or 2500000/u);
  }
});

test("2,500,000 pins come from a file that states its own confirmed block", () => {
  const confirmed = () => ({ ...mailTransaction(expandedLiquidityDeclarationDraft(V2)), txid: place.txid,
    status: { confirmed: true, block_height: 978900, block_hash: place["block-hash"] } });
  const pins = (transaction, options = V2) => expandedLiquidityDeclarationPins({ ...options, ...place }, transaction);
  const result = pins(confirmed());
  assert.equal(result.firstEligibleBlockHeight, 979044);
  assert.equal(result.recordSha256, sha256(savedText));
  assert.equal(result.environment, `WORK_AMO_TIER_2500000_DECLARATION=${JSON.stringify(result.pins)}`);
  assert.deepEqual(result.pins, {
    txid: place.txid, blockHeight: 978900, blockHash: place["block-hash"], blockTransactionIndex: 7,
    protocolVout: 1, recordOrdinal: 0, registryPaymentVout: 0,
    firstEligibleBlockOffset: 144, firstEligibleTransactionIndex: 0,
  });
  assert.equal(normalizeExpandedLiquidityV2Pins(result.pins).recordSha256, result.recordSha256);

  for (const change of [
    (transaction) => { delete transaction.status; }, (transaction) => { delete transaction.txid; },
    (transaction) => { transaction.txid = "cc".repeat(32); }, (transaction) => { transaction.status.confirmed = false; },
    (transaction) => { transaction.status.block_hash = "cc".repeat(32); },
    (transaction) => { transaction.status.block_height = 978901; },
    (transaction) => { transaction.vin[0].prevout.scriptpubkey = REGISTRY; },
  ]) {
    const transaction = confirmed();
    change(transaction);
    assert.throws(() => pins(transaction), /check its txid, confirmed block, input 0 and outputs/u);
  }
  // A confirmed declaration with another delay yields no pins, even with its own delay.
  const later = { ...confirmed(), vout: confirmed().vout.map((output, vout) => vout === 1 ?
    { ...output, scriptpubkey: mailCarrier(savedText.replace("firstEligibleBlockOffset=144", "firstEligibleBlockOffset=145").slice(7)) } : output) };
  assert.throws(() => pins(later, { ...V2, offset: "145" }), /--offset 145 --index 0 does not give the text/u);
  assert.throws(() => pins(later), /one carrier output, found 0/u);
  assert.throws(() => pins(confirmed(), { ...V2, offset: "143" }), /--offset 143 --index 0 does not give the text/u);
  assert.throws(() => pins(confirmed(), { ...V2, offset: "1" }), /at least 2 blocks/u);
  // Neither tier's pins can be derived from the other tier's transaction.
  assert.throws(() => pins(confirmed(), { offset: "144" }), /one carrier output, found 0/u);
  assert.throws(() => pins({ ...confirmed(), ...mailTransaction(expandedLiquidityDeclarationDraft({ offset: "144" })) }),
    /one carrier output, found 0/u);
});

// Dummy bytes stand in for signatures: the check reads a transaction, it never verifies or makes one.
function previousTransaction(script = AUTHORITY) {
  const transaction = new Transaction();
  transaction.addInput(Buffer.alloc(32, 7), 0, undefined, Buffer.alloc(107, 1));
  transaction.addOutput(Buffer.from(REGISTRY, "hex"), 1000n);
  transaction.addOutput(Buffer.from(script, "hex"), 9000n);
  return transaction;
}

function signedDeclaration({ carrier = mailCarrier(savedText.slice(7)), pay = 546n, change = AUTHORITY,
  extra = [], signature = Buffer.alloc(107, 2), previous = previousTransaction() } = {}) {
  const transaction = new Transaction();
  transaction.version = 2;
  transaction.addInput(Buffer.from(previous.getHash()), 1, undefined, signature);
  for (const [script, sats] of [[REGISTRY, pay], [carrier, 0n], [change, 7000n], ...extra]) {
    transaction.addOutput(Buffer.from(script, "hex"), sats);
  }
  return transaction;
}

test("a signed 2,500,000 declaration is compared with the saved text", () => {
  const check = (transaction, previousHex) => expandedLiquidityDeclarationCheck({ tier: "2500000" },
    typeof transaction === "string" ? transaction : transaction.toHex(), previousHex);
  const signed = signedDeclaration(), previous = previousTransaction();
  const expected = {
    model: "work-amo-expanded-liquidity-declaration-check-v1",
    scope: "compared with the saved text only; nothing was signed, sent or looked up",
    txid: signed.getId(), savedText: "declarations/work-amo-expanded-liquidity-v2.txt",
    recordSha256: "0752736e9094ec12615cce240f202e117aa529aa22a79e5c511bab3b8b5446c4",
    firstEligibleBlockOffset: 144, firstEligibleTransactionIndex: 0, protocolVout: 1,
    registryPayment: { vout: 0, sats: 546, address: "1638Vn6KtmK8p5r4oGvAXq9nmZb1emU1DV" },
    inputZero: { txid: previous.getId(), vout: 1, authority: "not checked: --previous was not given" },
    readTheseAddresses: [
      { sats: 54600, address: "15uuUe7ZUgHKxEKp2KSXTkSGJr6yoGNvhs" },
      { sats: 5460, address: "1GrrXUmBftWhGCF7XfVUQENY8Js6vUiueR" },
    ],
  };
  assert.deepEqual(check(signed), expected);
  assert.deepEqual(check(`${signed.toHex().toUpperCase()}\n`, `${previous.toHex()}\n`),
    { ...expected, inputZero: { ...expected.inputZero, authority: "spends an output of the authority script" } });
  assert.equal(check(signedDeclaration({ pay: 1000n })).registryPayment.sats, 1000);

  const changed = (text) => signedDeclaration({ carrier: mailCarrier(text.slice(7)) });
  for (const transaction of [
    changed(`${savedText}\n`), changed(savedText.replace("54600", "54601")), changed(savedText.replaceAll("\n", "\r\n")),
    changed(savedText.replace("firstEligibleBlockOffset=144", "firstEligibleBlockOffset=36")),
    changed(`pwm1:m:${savedText}`), signedDeclaration({ carrier: mailCarrier(expandedLiquidityDeclarationDraft({ offset: "144" }).mail.memo) }),
  ]) assert.throws(() => check(transaction), /one carrier output, found 0/u);
  assert.throws(() => check(signedDeclaration({ extra: [[mailCarrier(savedText.slice(7)), 0n]] })), /one carrier output, found 2/u);
  assert.throws(() => check(signedDeclaration({ pay: 545n })), /one registry payment output, found 0/u);
  assert.throws(() => check(signedDeclaration({ change: REGISTRY })), /one registry payment output, found 2/u);

  const foreign = previousTransaction(REGISTRY);
  assert.throws(() => check(signedDeclaration({ previous: foreign }), foreign.toHex()), /does not spend an output of the authority script/u);
  assert.throws(() => check(signed, foreign.toHex()), /not the transaction input zero spends/u);
  assert.throws(() => check(signed, ""), /--previous is not one raw transaction in hex/u);
  assert.throws(() => check(signedDeclaration({ signature: Buffer.alloc(0) })), /not signed on every input/u);
  for (const hex of ["", "zz", `${signed.toHex()}00`, `${signed.toHex()}zz`, signed.toHex().slice(2), signed.toHex().slice(0, -2), JSON.stringify(expected)]) {
    assert.throws(() => check(hex), /the transaction is not one raw transaction in hex/u);
  }
  assert.throws(() => expandedLiquidityDeclarationCheck({}, signed.toHex()), /check needs --tier 2500000/u);
});

test("the command line keeps the 250,000 default, reads files or stdin and never opens a connection", () => {
  const script = fileURLToPath(new URL("./build-work-amo-expanded-liquidity-declaration.mjs", import.meta.url));
  // Any socket or fetch ends the process, so a pass means none was attempted.
  const offline = "data:text/javascript," + encodeURIComponent(`import net from "node:net"; import dgram from "node:dgram";
    const stop = () => { process.stderr.write("network used"); process.exit(99); };
    net.Socket.prototype.connect = stop; dgram.Socket.prototype.send = stop; globalThis.fetch = stop;`);
  const run = (args, input) => {
    const result = spawnSync(process.execPath, ["--import", offline, script, ...args], { encoding: "utf8", input });
    return { status: result.status, stdout: result.stdout, stderr: result.stderr };
  };
  const folder = mkdtempSync(join(tmpdir(), "amo-declaration-"));
  try {
    const draft = run(["draft", "--offset", "36"]);
    assert.equal(sha256(draft.stdout), "a0d296f67e4e2dd250e65e510181b716a38975f34f0e172df160292476de4b60");
    assert.equal(run(["draft", "--tier", "250000", "--offset", "36"]).stdout, draft.stdout);
    assert.equal(`pwm1:m:${JSON.parse(run(["draft", "--tier", "2500000", "--offset", "144"]).stdout).mail.memo}`, savedText);

    const signed = signedDeclaration(), raw = join(folder, "signed.hex"), previous = join(folder, "previous.hex");
    writeFileSync(raw, signed.toHex());
    writeFileSync(previous, `${previousTransaction().toHex()}\n`);
    const piped = run(["check", "--tier", "2500000"], signed.toHex());
    assert.equal(piped.status, 0, piped.stderr);
    assert.match(JSON.parse(piped.stdout).inputZero.authority, /^not checked/u);
    const filed = run(["check", "--tier", "2500000", "--raw", raw, "--previous", previous]);
    assert.equal(JSON.parse(filed.stdout).txid, signed.getId());
    assert.equal(JSON.parse(filed.stdout).inputZero.authority, "spends an output of the authority script");
    assert.deepEqual(run(["check", "--tier", "2500000"], signedDeclaration({ pay: 545n }).toHex()),
      { status: 1, stdout: "", stderr: "expected one registry payment output, found 0\n" });

    for (const [args, message] of [
      [["draft", "--teir", "2500000", "--offset", "144"], "unexpected argument: --teir\n"],
      [["draft", "--tier=2500000", "--offset", "144"], "unexpected argument: --tier=2500000\n"],
      [["check", "--tier", "2500000", "--offset", "36"], "unexpected argument: --offset\n"],
      [["draft", "--tier", "2500000", "--offset", "1"], "--offset must be an integer of at least 2 blocks and --index a non-negative integer\n"],
    ]) assert.deepEqual(run(args), { status: 1, stdout: "", stderr: message });
  } finally { rmSync(folder, { recursive: true }); }
});
