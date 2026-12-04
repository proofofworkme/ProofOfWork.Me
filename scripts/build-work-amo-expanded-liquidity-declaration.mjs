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
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { canonicalProtocolCandidateFromOutput } from "../server/canonical-op-return.mjs";
import {
  expandedLiquidityDeclarationRecord, normalizeExpandedLiquidityPins,
  verifyExpandedLiquidityDeclaration,
} from "../server/work-amo-expanded-liquidity.mjs";
import {
  WORK_AMO_V5_DECLARATION_AUTHORITY_SCRIPT_PUBKEY, WORK_AMO_V5_DECLARATION_REGISTRY_ADDRESS,
} from "../server/work-amo-v5.mjs";
import { WORK_AMO_LISTING_REGISTRY_SCRIPT } from "../src/shared/protocol/workAmoExpandedLiquidity.mjs";

const MAIL_PREFIX = "pwm1:m:";
const REGISTRY_SATS = 546;
const sha256 = (value) => createHash("sha256").update(value).digest("hex");

function fail(message) {
  throw new Error(message);
}

function boundary(options) {
  const offset = Number(options.offset), index = Number(options.index ?? 0);
  // Offset 0 or 1 cannot be configured before the first eligible block exists.
  if (!Number.isSafeInteger(offset) || offset < 2 || !Number.isSafeInteger(index) || index < 0) {
    fail("--offset must be an integer of at least 2 blocks and --index a non-negative integer");
  }
  return { firstEligibleBlockOffset: offset, firstEligibleTransactionIndex: index };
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
  const record = expandedLiquidityDeclarationRecord(terms);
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

export function expandedLiquidityDeclarationPins(options, transaction) {
  const terms = boundary(options);
  const record = expandedLiquidityDeclarationRecord(terms);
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
  const pins = {
    txid: options.txid, blockHeight: Number(options["block-height"]), blockHash: options["block-hash"],
    blockTransactionIndex: Number(options["block-index"]), protocolVout: carriers[0], recordOrdinal: 0,
    registryPaymentVout: payments[0], ...terms,
  };
  const normalized = normalizeExpandedLiquidityPins(pins) ?? fail("pins are not valid for this declaration");
  // Structure only. The API's boundary read independently proves the chain
  // position against Core and the canonical index before any rule activates.
  const block = { hash: pins.blockHash, height: pins.blockHeight, tx: [] };
  block.tx[pins.blockTransactionIndex] = pins.txid;
  const verified = verifyExpandedLiquidityDeclaration(pins, {
    transaction: { ...transaction, txid: pins.txid,
      status: { confirmed: true, block_height: pins.blockHeight, block_hash: pins.blockHash } },
    canonicalBlock: block, canonicalHash: pins.blockHash,
    indexedPosition: { txid: pins.txid, blockHash: pins.blockHash, blockHeight: pins.blockHeight,
      blockIndex: pins.blockTransactionIndex },
  });
  if (!verified) fail("transaction does not satisfy the declaration rules (check input 0 and outputs)");
  return {
    pins,
    recordSha256: normalized.recordSha256,
    firstEligibleBlockHeight: pins.blockHeight + pins.firstEligibleBlockOffset,
    environment: `WORK_AMO_EXPANDED_LIQUIDITY_DECLARATION=${JSON.stringify(pins)}`,
  };
}

function parse(argv) {
  const [command, ...rest] = argv, options = {};
  for (let i = 0; i < rest.length; i += 2) {
    if (!rest[i]?.startsWith("--") || rest[i + 1] === undefined) fail(`unexpected argument: ${rest[i]}`);
    options[rest[i].slice(2)] = rest[i + 1];
  }
  return { command, options };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  try {
    const { command, options } = parse(process.argv.slice(2));
    const result = command === "draft" ? expandedLiquidityDeclarationDraft(options)
      : command === "pins" ? expandedLiquidityDeclarationPins(options,
        JSON.parse(readFileSync(options.transaction ?? fail("--transaction is required"), "utf8")))
      : fail("usage: draft --offset <blocks> | pins --offset <blocks> --txid … --transaction <file>");
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exit(1);
  }
}
