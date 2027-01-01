import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import * as bitcoin from "bitcoinjs-lib";
import * as React from "react";
import ts from "typescript";
import { saleEndState } from "../src/shared/protocol/saleEnd.mjs";

// Runs the site's own functions. No wallet, network or broadcast is used here.
const read = path => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const compile = (source, module = ts.ModuleKind.None) => ts.transpileModule(source, { compilerOptions: {
  target: ts.ScriptTarget.ES2022, module, jsx: ts.JsxEmit.React } }).outputText;
function load(path, imports = {}) {
  const exports = {};
  vm.runInNewContext(compile(read(path), ts.ModuleKind.CommonJS), { exports, React, require: () => imports });
  return exports;
}
const { assertSalePrice, salePriceReason, WholePriceInput } = load("src/shared/components/WholePriceInput.tsx", { useState: () => [undefined, () => {}] });
const feeRates = load("src/shared/feeRate.ts");

const ast = ts.createSourceFile("App.tsx", read("src/App.tsx"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const ACTIONS = ["prepareIdSaleAuthorization", "prepareDnsSaleAuthorization", "purchaseId", "purchaseDns", "buyTokenListing", "reviewMarketplaceSeal", "reviewAndSendMarketplace"];
const declarations = new Map();
(function visit(node) {
  if (ts.isFunctionDeclaration(node) && ACTIONS.includes(node.name?.text)) declarations.set(node.name.text, node);
  ts.forEachChild(node, visit);
})(ast);
for (const node of ast.statements) {
  if (ts.isFunctionDeclaration(node) && node.name) declarations.set(node.name.text, node);
  if (ts.isVariableStatement(node)) for (const item of node.declarationList.declarations) {
    if (ts.isIdentifier(item.name)) declarations.set(item.name.text, node);
  }
}
function action(name, bindings) {
  const context = vm.createContext({ React, Date, Buffer, bitcoin, saleEndState, assertSalePrice, salePriceReason, ...feeRates,
    formatDate: value => `at ${value}`, shortAddress: value => value, networkLabel: value => value, ...bindings });
  const selected = new Set(), ordered = [];
  const include = wanted => {
    if (wanted in context || selected.has(wanted) || !declarations.has(wanted)) return;
    selected.add(wanted);
    const node = declarations.get(wanted);
    (function dependency(child) {
      if (ts.isTypeNode(child)) return;
      if (ts.isIdentifier(child) && child.text !== wanted) include(child.text);
      ts.forEachChild(child, dependency);
    })(node);
    ordered.push(node.getText(ast));
  };
  include(name);
  vm.runInContext(`${compile(ordered.join("\n"))}\nthis.action = ${name};`, context);
  return context.action;
}

const HOUR = 60 * 60 * 1000;
const inHours = hours => new Date(Date.now() + hours * HOUR).toISOString();
const ENDED = "This listing has ended.";
const closes = expiresAt => `This listing ends at ${expiresAt}. Buying stops a day before that.`;
const SELLER = "seller-fixture", BUYER = "buyer-fixture", LISTING = "5".repeat(64);
const listing = expiresAt => ({ id: "ownedfixture", network: "livenet", confirmed: true, createdAt: inHours(-48), listingId: LISTING, txid: LISTING,
  listingVersion: "list5", amountSats: 546, priceSats: 12345, sellerAddress: SELLER, saleAuthorization: { version: "pwid-sale-v4", id: "ownedfixture",
    network: "livenet", sellerAddress: SELLER, priceSats: 12345, nonce: "fixture", expiresAt, anchorType: "sale-ticket-v1", anchorVout: 2,
    anchorValueSats: 546, anchorSigHashType: 131, anchorTxid: LISTING, anchorSignature: "aa" } });

test("a price field counts plain digits of at least 1 and nothing else", () => {
  const priceOf = text => {
    let price;
    WholePriceInput({ price: 1000, setPrice: value => { price = value; } }).props.onChange({ target: { value: text } });
    return price;
  };
  for (const [text, price] of [["12345", 12345], [" 7 ", 7], ["1", 1]]) {
    assert.equal(priceOf(text), price);
    assert.equal(salePriceReason(price), "");
  }
  for (const text of ["12.345", "12.000", "12,345", "12 345", "0.5", "0", "-5", "1e3", "", "9007199254740992"]) {
    assert.equal(salePriceReason(priceOf(text)), "A price is a whole number of proofs, at least 1. Write 12345, not 12.345.", text);
  }
});

for (const [name, kind] of [["prepareIdSaleAuthorization", "id"], ["prepareDnsSaleAuthorization", "dns"]]) {
  test(`${name} stops before any read without a whole price`, async () => {
    const record = { id: "ownedfixture", ownerAddress: SELLER, network: "livenet", confirmed: true };
    const stop = async () => { throw new Error("Fixture stops at the registry read"); };
    const list = price => action(name, { window: { unisat: {} }, address: SELLER, network: "livenet", isValidBitcoinAddress: () => true,
      managedIdRecord: record, managedDnsRecord: record, saleBuyerAddress: "", saleReceiveAddress: "", dnsSaleBuyer: "", dnsSaleReceive: "",
      [`${kind}SalePriceSats`]: price, fetchIdRecordState: stop, fetchDnsRecordState: stop })();
    for (const price of [0, 0.5, 12.345, NaN]) await assert.rejects(list(price), /A price is a whole number of proofs, at least 1/u);
    await assert.rejects(list(1), /Fixture stops at the registry read/u);
  });
}

/** Runs one purchase up to its review and returns the last status and the review it asked for. */
async function purchase(name, item, endAfterReview) {
  let status, review;
  const setters = Object.fromEntries(["IdRegistry", "IdListings", "IdSales", "DnsRegistry", "DnsListings", "DnsSales", "DnsPendingEvents",
    "IdMarketplaceAction", "DnsMarketplaceAction", "Busy", "TokenAction"].map(key => [`set${key}`, () => {}]));
  const state = { records: [{ id: "ownedfixture", network: "livenet", confirmed: true, ownerAddress: SELLER }], listings: [item], sales: [], pendingEvents: [] };
  await action(name, { ...setters, setStatus: value => { status = value; }, window: { unisat: { signPsbt() {} } }, captureActionContext: () => ({ assertCurrent() {} }),
    address: BUYER, network: "livenet", feeRate: 1, registryAddress: "registry-fixture", dnsRegistryAddress: "registry-fixture", tokenListings: [],
    idSaleAuthorization: JSON.stringify(item.saleAuthorization), dnsSaleAuthorization: JSON.stringify(item.saleAuthorization),
    parseSaleAuthorizationText: value => ({ ...JSON.parse(value), ...(name === "purchaseDns" ? { version: "pwdns-sale-v1" } : {}) }),
    idPurchaseReceiveAddress: "", dnsPurchaseReceiveAddress: "", dnsPurchaseOwnerAddress: BUYER, selectedMarketplaceListing: item,
    selectedDnsMarketplaceListing: item, isValidBitcoinAddress: () => true, dataCarrierBytesForPayload: () => 1, MAX_DATA_CARRIER_BYTES: 100_000,
    buildIdMarketplaceTransferPayload: () => "payload", buildDnsMarketplaceTransferPayload: () => "payload", buildTokenBuyPayload: () => "payload",
    saleAuthorizationUsesSaleTicketAnchor: () => true, tokenListingHasConfirmedSaleTicketSeal: () => true, tokenListingHasPendingSaleTicketSeal: () => false,
    tokenListingHasSpendableSaleTicketAnchor: () => true, marketplaceFields: () => [], tokenAmountDisplay: () => "5",
    fetchIdRecordState: async () => state, fetchDnsRecordState: async () => state, ensureWalletNetwork: async () => {}, assertActiveWalletAddress: async () => {},
    buildAnchoredMarketplacePsbt: async () => ({}), activeListingAnchorOutpointsForAddress: () => [], activeTokenListingAnchorOutpointsForAddress: () => [],
    errorMessage: error => error.message, proofFundingErrorMessage: error => error.message, connectedWalletProofFundingContext: {},
    revalidateMarketplaceListing: async () => {}, listingAnchorOutpoint: () => undefined, tokenListingAnchorOutpoint: () => undefined,
    reviewAndSendAction: async request => {
      review = request;
      if (endAfterReview) item.saleAuthorization.expiresAt = endAfterReview;
      await request.revalidate();
      throw new Error("Fixture stops after the last check");
    } })(name === "buyTokenListing" ? item : undefined);
  return { status: status.text, review };
}

for (const name of ["purchaseId", "purchaseDns", "buyTokenListing"]) {
  const item = expiresAt => ({ ...listing(expiresAt), ...(name === "buyTokenListing"
    ? { tokenId: "9".repeat(64), ticker: "FIXTURE", amount: 5, registryAddress: "registry-fixture", sealConfirmed: true } : {}) });
  test(`${name} stops before its review in the last day of a listing and after its end`, async () => {
    for (const [hours, reason] of [[-1, () => ENDED], [23, closes]]) {
      const expiresAt = inHours(hours);
      assert.deepEqual(await purchase(name, item(expiresAt)), { status: reason(expiresAt), review: undefined });
    }
  });
  test(`${name} asks for the listing's end again after the review`, async () => {
    for (const expiresAt of ["", undefined, inHours(25)]) {
      assert.equal((await purchase(name, item(expiresAt))).status, "Fixture stops after the last check");
    }
    assert.equal((await purchase(name, item(inHours(25)), inHours(-1))).status, ENDED);
  });
}

test("a seal is refused before its signature when nobody can buy with it or its miner fee cannot be used", async () => {
  const reviewed = [], signed = [], actionReviewResolverRef = {};
  const seal = (expiresAt, { feeRate = 1, endAfterReview } = {}) => {
    const item = listing(expiresAt);
    return action("reviewMarketplaceSeal", { actionInFlightRef: { current: false }, actionReviewResolverRef,
      actionReturnFocusRef: {}, address: SELLER, network: "livenet", feeRate, localStorage: {}, setStatus() {}, readActionReceipts: () => [],
      walletSigningStageReporter: () => ({ stage() {}, stop() {} }), revalidateMarketplaceListing: async () => {}, marketplaceFields: () => [],
      setActionReview: review => queueMicrotask(() => {
        if (review) reviewed.push(expiresAt);
        if (endAfterReview) item.saleAuthorization.expiresAt = endAfterReview;
        actionReviewResolverRef.current?.(true);
      }), ensureWalletNetwork: async () => {}, assertActiveWalletAddress: async () => {},
    })(item, "ids", { assertCurrent() {} }, async () => { signed.push(expiresAt); return "signature"; });
  };
  await assert.rejects(seal(inHours(-1)), /This listing has ended/u);
  await assert.rejects(seal(inHours(23)), /This listing ends at .+ Buying stops a day before that/u);
  await assert.rejects(seal("", { feeRate: 0 }), /Choose a miner fee of at least 0\.1 proofs\/vB/u);
  assert.deepEqual(reviewed, []);
  await assert.rejects(seal(inHours(25), { endAfterReview: inHours(23) }), /This listing ends at .+ Buying stops a day before that/u);
  assert.equal(reviewed.length, 1);
  assert.deepEqual(signed, []);
  assert.equal(await seal(""), "signature");
  assert.equal(await seal(inHours(25)), "signature");
});

test("after a listing's end only its delisting is still sent", async () => {
  const send = (payload, expiresAt) => action("reviewAndSendMarketplace", { address: SELLER, revalidateMarketplaceListing: async () => {},
    listingAnchorOutpoint: () => undefined, reviewAndSendAction: async ({ revalidate }) => { await revalidate(); return "sent"; },
  })({ prepared: {}, payload, context: { assertCurrent() {} }, listing: listing(expiresAt), kind: "ids" });
  const delistings = ["buildIdDelistingPayload", "buildDnsDelistingPayload", "buildTokenDelistingPayload"].map(name => action(name)(LISTING));
  assert.deepEqual(delistings, ["pwid1", "pwdns1", "pwt1"].map(prefix => `${prefix}:delist5:${LISTING}`));
  for (const expiresAt of [inHours(-1), inHours(23)]) {
    for (const payload of [...delistings, action("buildIdDelistingPayload")(LISTING, "delist3")]) assert.equal(await send(payload, expiresAt), "sent");
    for (const payload of delistings) for (const step of ["seal5", "buy5"]) {
      await assert.rejects(send(payload.replace("delist5", step), expiresAt), /This listing (?:has ended|ends at)/u);
      assert.equal(await send(payload.replace("delist5", step), inHours(25)), "sent");
    }
  }
});
