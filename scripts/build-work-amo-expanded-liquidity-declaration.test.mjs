import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import {
  expandedLiquidityDeclarationDraft, expandedLiquidityDeclarationPins,
} from "./build-work-amo-expanded-liquidity-declaration.mjs";
import { expandedLiquidityDeclarationRecord } from "../server/work-amo-expanded-liquidity.mjs";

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
