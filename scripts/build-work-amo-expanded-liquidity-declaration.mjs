#!/usr/bin/env node
// Draft and check the delayed WORK AMO expanded-liquidity declaration.
//
// The authority wallet owner signs and broadcasts locally. This script never
// signs, never broadcasts and never reads a key. It prints the exact Mail
// fields for the owner and, once the transaction exists, derives the pins the
// API needs from the transaction's own outputs.
//
//   draft --offset <blocks> [--index <n>]
//   pins  --offset <blocks> [--index <n>] --txid <hex> --block-height <n>
//         --block-hash <hex> --block-index <n> --transaction <file.json>
//   check --tier 2500000 [--raw <file.hex>] [--previous <file.hex>]
//
// draft and pins mean the 250,000-proof record unless --tier 2500000 is given.
// For that tier both accept only the saved declaration text, and the pins file
// must also state its own txid and confirmed block.
// check reads a signed transaction, sent or not, as hex from --raw or stdin and
// compares it with the saved declaration text. Mail sends as soon as the wallet
// has signed. --previous is the raw transaction input zero spends; without it
// the authority input stays unchecked.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { Transaction } from "bitcoinjs-lib";
import { canonicalProtocolCandidateFromOutput } from "../server/canonical-op-return.mjs";
import {
  expandedLiquidityDeclarationRecord, normalizeExpandedLiquidityPins,
  verifyExpandedLiquidityDeclaration,
} from "../server/work-amo-expanded-liquidity.mjs";
import {
  expandedLiquidityV2DeclarationRecord, normalizeExpandedLiquidityV2Pins,
  verifyExpandedLiquidityV2Declaration,
} from "../server/work-amo-expanded-liquidity-v2.mjs";
import {
  WORK_AMO_V5_DECLARATION_AUTHORITY_SCRIPT_PUBKEY, WORK_AMO_V5_DECLARATION_REGISTRY_ADDRESS,
} from "../server/work-amo-v5.mjs";
import {
  WORK_AMO_EXPANDED_FACE_PROOFS, WORK_AMO_LISTING_REGISTRY_SCRIPT, WORK_AMO_TIER_2500000_FACE_PROOFS,
} from "../src/shared/protocol/workAmoExpandedLiquidity.mjs";

const MAIL_PREFIX = "pwm1:m:";
const REGISTRY_SATS = 546;
const TIERS = Object.freeze({
  [WORK_AMO_EXPANDED_FACE_PROOFS]: {
    record: expandedLiquidityDeclarationRecord, normalize: normalizeExpandedLiquidityPins,
    verify: verifyExpandedLiquidityDeclaration, setting: "WORK_AMO_EXPANDED_LIQUIDITY_DECLARATION",
  },
  [WORK_AMO_TIER_2500000_FACE_PROOFS]: {
    record: expandedLiquidityV2DeclarationRecord, normalize: normalizeExpandedLiquidityV2Pins,
    verify: verifyExpandedLiquidityV2Declaration, setting: "WORK_AMO_TIER_2500000_DECLARATION",
    savedText: "declarations/work-amo-expanded-liquidity-v2.txt", fileStatesBlock: true,
  },
});
const OPTIONS = {
  draft: ["tier", "offset", "index"],
  pins: ["tier", "offset", "index", "txid", "block-height", "block-hash", "block-index", "transaction"],
  check: ["tier", "raw", "previous"],
};
const sha256 = (value) => createHash("sha256").update(value).digest("hex");

function fail(message) {
  throw new Error(message);
}

function declarationTier({ tier = WORK_AMO_EXPANDED_FACE_PROOFS }) {
  return Object.hasOwn(TIERS, tier) ? TIERS[tier] : fail(`--tier must be ${Object.keys(TIERS).join(" or ")}`);
}

function boundary(options) {
  const offset = Number(options.offset), index = Number(options.index ?? 0);
  // Offset 0 or 1 cannot be configured before the first eligible block exists.
  if (!Number.isSafeInteger(offset) || offset < 2 || !Number.isSafeInteger(index) || index < 0) {
    fail("--offset must be an integer of at least 2 blocks and --index a non-negative integer");
  }
  return { firstEligibleBlockOffset: offset, firstEligibleTransactionIndex: index };
}

const savedText = (tier) => readFileSync(new URL(`../${tier.savedText}`, import.meta.url), "utf8");

// The owner approves the saved text, so no other delay or index may reach the
// wallet or the node's settings.
function approvedRecord(tier, terms) {
  const record = tier.record(terms);
  if (tier.savedText && record !== savedText(tier)) {
    fail(`--offset ${terms.firstEligibleBlockOffset} --index ${terms.firstEligibleTransactionIndex} does not give the text in ${tier.savedText}`);
  }
  return record;
}

// Mail publishes OP_RETURN <one push of "pwm1:m:" + memo>. The record already
// begins with that prefix, so the memo is the record without it.
function carrierScript(record) {
  const data = Buffer.from(record, "utf8");
  if (data.length < 256 || data.length > 65535) fail("declaration record has an unexpected size");
  return Buffer.concat([Buffer.from([0x6a, 0x4d, data.length & 255, data.length >> 8]), data]).toString("hex");
}

export function expandedLiquidityDeclarationDraft(options) {
  const terms = boundary(options);
  const record = approvedRecord(declarationTier(options), terms);
  if (!record?.startsWith(MAIL_PREFIX)) fail("declaration record is unavailable");
  const memo = record.slice(MAIL_PREFIX.length);
  const script = carrierScript(record);
  const decoded = canonicalProtocolCandidateFromOutput({ scriptpubkey: script, value: 0 });
  if (decoded?.decodeValid !== true || decoded.text !== record) fail("carrier does not decode to the record");
  return {
    model: "work-amo-expanded-liquidity-declaration-draft-v1",
    signing: "local authority wallet only; this draft holds no key and authorizes nothing",
    ...terms,
    mail: {
      fromAuthorityScript: WORK_AMO_V5_DECLARATION_AUTHORITY_SCRIPT_PUBKEY,
      toAddress: WORK_AMO_V5_DECLARATION_REGISTRY_ADDRESS,
      amountSats: REGISTRY_SATS,
      memo,
      memoBytes: Buffer.byteLength(memo, "utf8"),
      memoSha256: sha256(memo),
    },
    expected: {
      recordBytes: Buffer.byteLength(record, "utf8"),
      recordSha256: sha256(record),
      carrierScriptBytes: script.length / 2,
      carrierScriptSha256: sha256(Buffer.from(script, "hex")),
      inputZeroPrevoutScript: WORK_AMO_V5_DECLARATION_AUTHORITY_SCRIPT_PUBKEY,
      registryScript: WORK_AMO_LISTING_REGISTRY_SCRIPT,
      rules: [
        "input 0 spends an output of the authority script",
        "exactly one output carries the record",
        `exactly one output pays the registry script at least ${REGISTRY_SATS}`,
        "change must not return to the registry script",
      ],
    },
  };
}

function declarationOutputs(transaction, record) {
  const outputs = Array.isArray(transaction?.vout) ? transaction.vout : fail("transaction has no outputs");
  const carriers = [], payments = [];
  for (const [vout, output] of outputs.entries()) {
    const decoded = canonicalProtocolCandidateFromOutput(output);
    if (decoded?.decodeValid === true && decoded.text === record) carriers.push(vout);
    if (output?.scriptpubkey === WORK_AMO_LISTING_REGISTRY_SCRIPT &&
        Number.isSafeInteger(output.value) && output.value >= REGISTRY_SATS) payments.push(vout);
  }
  if (carriers.length !== 1) fail(`expected one carrier output, found ${carriers.length}`);
  if (payments.length !== 1) fail(`expected one registry payment output, found ${payments.length}`);
  return { protocolVout: carriers[0], registryPaymentVout: payments[0] };
}

export function expandedLiquidityDeclarationPins(options, transaction) {
  const terms = boundary(options), tier = declarationTier(options);
  const { protocolVout, registryPaymentVout } = declarationOutputs(transaction, approvedRecord(tier, terms));
  const pins = {
    txid: options.txid, blockHeight: Number(options["block-height"]), blockHash: options["block-hash"],
    blockTransactionIndex: Number(options["block-index"]), protocolVout, recordOrdinal: 0,
    registryPaymentVout, ...terms,
  };
  const normalized = tier.normalize(pins) ?? fail("pins are not valid for this declaration");
  // Structure only. The API's boundary read independently proves the chain
  // position against Core and the canonical index before any rule activates.
  const block = { hash: pins.blockHash, height: pins.blockHeight, tx: [] };
  block.tx[pins.blockTransactionIndex] = pins.txid;
  const verified = tier.verify(pins, {
    // Wrong pins stop the indexer at the 2,500,000 tier's first eligible block, so
    // its file has to state the same txid and block as confirmed on its own.
    transaction: tier.fileStatesBlock ? transaction : { ...transaction, txid: pins.txid,
      status: { confirmed: true, block_height: pins.blockHeight, block_hash: pins.blockHash } },
    canonicalBlock: block, canonicalHash: pins.blockHash,
    indexedPosition: { txid: pins.txid, blockHash: pins.blockHash, blockHeight: pins.blockHeight,
      blockIndex: pins.blockTransactionIndex },
  });
  if (!verified) fail(`transaction does not satisfy the declaration rules (check ${tier.fileStatesBlock ? "its txid, confirmed block, " : ""}input 0 and outputs)`);
  return {
    pins,
    recordSha256: normalized.recordSha256,
    firstEligibleBlockHeight: pins.blockHeight + pins.firstEligibleBlockOffset,
    environment: `${tier.setting}=${JSON.stringify(pins)}`,
  };
}

function decodeTransaction(text, label) {
  const hex = text.trim().toLowerCase();
  try {
    const transaction = Transaction.fromHex(hex);
    if (transaction.toHex() === hex) return transaction;
  } catch { /* Reported below. */ }
  return fail(`${label} is not one raw transaction in hex`);
}

// Compares only. It does not verify signatures, the miner fee or where any
// other output goes, and it never asks the network whether the inputs exist.
export function expandedLiquidityDeclarationCheck(options, rawHex, previousHex) {
  const tier = declarationTier(options);
  if (!tier.savedText) fail("check needs --tier 2500000, the record with a saved text to compare");
  const text = savedText(tier);
  const [firstEligibleBlockOffset, firstEligibleTransactionIndex] =
    ["firstEligibleBlockOffset", "firstEligibleTransactionIndex"].map((name) =>
      Number(new RegExp(`^${name}=(\\d+)$`, "mu").exec(text)?.[1]));
  const terms = { firstEligibleBlockOffset, firstEligibleTransactionIndex };
  if (tier.record(terms) !== text) fail(`${tier.savedText} is not the record the server verifies`);
  const signed = decodeTransaction(rawHex, "the transaction");
  if (!signed.ins.length || signed.ins.some((input) => !input.script.length && !input.witness.length)) {
    fail("the transaction is not signed on every input");
  }
  const outputs = signed.outs.map((output) => ({
    scriptpubkey: Buffer.from(output.script).toString("hex"), value: Number(output.value) }));
  const { protocolVout, registryPaymentVout } = declarationOutputs({ vout: outputs }, text);
  const spent = { txid: Buffer.from(signed.ins[0].hash).reverse().toString("hex"), vout: signed.ins[0].index };
  let authority = "not checked: --previous was not given";
  if (previousHex !== undefined) {
    const previous = decodeTransaction(previousHex, "--previous");
    if (previous.getId() !== spent.txid) fail("--previous is not the transaction input zero spends");
    const { script } = previous.outs[spent.vout] ?? fail("--previous has no such output");
    if (Buffer.from(script).toString("hex") !== WORK_AMO_V5_DECLARATION_AUTHORITY_SCRIPT_PUBKEY) {
      fail("input zero does not spend an output of the authority script");
    }
    authority = "spends an output of the authority script";
  }
  return {
    model: "work-amo-expanded-liquidity-declaration-check-v1",
    scope: "compared with the saved text only; nothing was signed, sent or looked up",
    txid: signed.getId(),
    savedText: tier.savedText,
    recordSha256: sha256(text),
    ...terms,
    protocolVout,
    registryPayment: { vout: registryPaymentVout, sats: outputs[registryPaymentVout].value,
      address: WORK_AMO_V5_DECLARATION_REGISTRY_ADDRESS },
    inputZero: { ...spent, authority },
    readTheseAddresses: [...text.matchAll(/^liquidityFee\d+Sats=(\d+);liquidityFee\d+Address=(\S+)$/gmu)]
      .map(([, sats, address]) => ({ sats: Number(sats), address })),
  };
}

function parse(argv) {
  const [command, ...rest] = argv, options = {};
  for (let i = 0; i < rest.length; i += 2) {
    const name = rest[i]?.startsWith("--") ? rest[i].slice(2) : "";
    // An ignored misspelling of --tier would print the other record.
    if (!OPTIONS[command]?.includes(name) || rest[i + 1] === undefined) fail(`unexpected argument: ${rest[i]}`);
    options[name] = rest[i + 1];
  }
  return { command, options };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  try {
    const { command, options } = parse(process.argv.slice(2));
    const result = command === "draft" ? expandedLiquidityDeclarationDraft(options)
      : command === "pins" ? expandedLiquidityDeclarationPins(options,
        JSON.parse(readFileSync(options.transaction ?? fail("--transaction is required"), "utf8")))
      : command === "check" ? expandedLiquidityDeclarationCheck(options, readFileSync(options.raw ?? 0, "utf8"),
        options.previous === undefined ? undefined : readFileSync(options.previous, "utf8"))
      : fail("usage: draft --offset <blocks> | pins --offset <blocks> --txid … --transaction <file> | check --tier 2500000 [--raw <file>]");
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exit(1);
  }
}
