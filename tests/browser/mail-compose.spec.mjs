import { expect, test } from "@playwright/test";
import { createHash } from "node:crypto";
import * as bitcoin from "bitcoinjs-lib";
import { validateWorkMailBatchV1TransactionShape } from "../../server/work-mail-batch-transaction.mjs";
import { parseWorkMailBatchPayload } from "../../src/shared/protocol/workMailBatch.mjs";
import { parseWorkBatchPayload } from "../../src/shared/protocol/workBatch.mjs";
import { composerAppearance, composerViewports, expectAlignedFields, expectComposerContained, expectFeePresetsContained } from "../fixtures/composerGeometry.mjs";
import { createAmoBrowseFixture } from "../fixtures/amoBrowseFixture.mjs";

const NOW = "2026-08-01T12:00:00.000Z";
const HASH = "1".repeat(64);
const SENDER = "1BPVvi1GK4QkfqFMU4jHGjsQjyGwjJJJ7x";
const RECIPIENT = "1F1p9UEHuH5KTFR7Zsx93Khdrqhj6t5nFv";
const WORK_TOKEN_ID =
  "d4e5ebf11d104d6a63fb74e42094364b25a5f7199a09e5c0e71408972466a8b8";
const POWB_TOKEN_ID =
  "a3d0bc8528f91dfc52400a885bed7e49235396aa82aa9f95db41be629f1d5562";
const INCB_TOKEN_ID =
  "3cb25745f937f2b4e5508e5400189fe8fe679cd8e84bfa1e9176d70c9761f15d";
const WORK_REGISTRY = "1638Vn6KtmK8p5r4oGvAXq9nmZb1emU1DV";
const WORK_PRECISION_MODEL = "canonical-work-subatoms-v2";
const WORK_STORAGE_MODEL = "work-subatoms-v2";
const WORK_UNIT_SCALE = "10000000000000000";
const WORK_NETWORK_VALUE_MODEL = "canonical-exact-work-network-q8-v1";
const NETWORK_VALUE_Q8 = "2100000000000000";
const NETWORK_VALUE = "21000000";
const FLOOR_Q8 = "100000000";
const FLOOR = "1";
const V8_LISTING_TXID =
  "07c9ca719adf7a7e94ff17c917e599e872ae1c0348f282219907c060a72b8043";
const SECOND_V8_LISTING_TXID =
  "e299613d222222222222222222222222222222222222222222222222114691e0";
const V8_SEAL_TXID = "9".repeat(64);
const V8_ANCHOR_SIGNATURE = "aa".repeat(64);
const LISTING_CHECKPOINT_HEIGHT = 960_220;
const LISTING_SNAPSHOT_ID = "2".repeat(64);
const LISTING_AUTHORITY_DIGEST = "3".repeat(64);
const LISTING_PROJECTION_DIGEST = "4".repeat(64);
const LISTING_PAGE_CURSOR = "opaque-complete-listings-page-2";
const TOKEN_HISTORY_PAGE_SIZE = 200;

const fundingTransaction = new bitcoin.Transaction();
fundingTransaction.version = 2;
fundingTransaction.addInput(Buffer.alloc(32), 0xffffffff);
fundingTransaction.addOutput(
  bitcoin.address.toOutputScript(SENDER, bitcoin.networks.bitcoin),
  100_000n,
);
const FUNDING_TXID = fundingTransaction.getId();
const FUNDING_HEX = fundingTransaction.toHex();

function batchStatusFixture(active = true) {
  return { protocol: "work-batch-v1", network: "livenet", active, writeEnabled: active, ready: active,
    reasonCode: active ? null : "declaration-unconfirmed", declarationTxid: active ? "d".repeat(64) : null,
    activationHeight: active ? 960000 : null, checkedTipHeight: LISTING_CHECKPOINT_HEIGHT, checkedTipHash: HASH,
    registryFeeProofs: 546, limits: { minRecipients: 2, maxRecipients: 256, maxPayloadBytes: 65536 } };
}
function batchFixtureAddresses(count) {
  return Array.from({ length: count }, (_, index) => bitcoin.payments.p2wpkh({ hash: Buffer.from((index + 1).toString(16).padStart(40, "0"), "hex") }).address);
}

function pausedBatchStatusFixture() {
  return { ...batchStatusFixture(), ready: false, reasonCode: "work-batch-work-writes-paused" };
}

function batchResponseGate() {
  let release;
  const promise = new Promise(resolve => { release = resolve; });
  return { promise, release };
}

async function openBatchWalletSurface(page, surface) {
  if (surface === "standalone") return openConnectedWallet(page);
  await page.goto("/?folder=wallet", { waitUntil: "domcontentloaded" });
  const connect = page.getByRole("button", { name: "Connect UniSat", exact: true }).first();
  if (await connect.isVisible({ timeout: 1000 }).catch(() => false)) await connect.click();
  await expect(page.locator(".topbar-wallet-button")).toContainText("1BPVvi1G");
  await expect(page.locator(".token-wallet-workspace")).toBeVisible();
}

async function checkBatchRecipients(page, count = 2) {
  const panel = page.locator(".work-batch-panel");
  const recipients = batchFixtureAddresses(count);
  await panel.getByRole("textbox", { name: "Recipients", exact: true }).fill(recipients.join(", "));
  await panel.getByLabel("WORK each", { exact: true }).fill("0.0000000000000001");
  await panel.getByRole("button", { name: "Check recipients", exact: true }).click();
  await expect(panel.locator("tbody tr")).toHaveCount(count);
  return { panel, recipients, review: panel.getByRole("button", { name: "Review WORK batch", exact: true }) };
}

async function forbidBatchBroadcasts(page) {
  const requests = [];
  await page.route("**/api/v1/broadcast/tx*", async route => {
    requests.push(route.request().url());
    await route.fulfill({ status: 503, json: { error: "Unexpected broadcast blocked by browser fixture." } });
  });
  return requests;
}

for (const surface of ["standalone", "computer"]) {
  test(`WORK batch readiness: ${surface} keeps the section visible while credit balances are delayed`, async ({ page }) => {
    await installWallet(page);
    const fixture = await installApiFixtures(page, { holdWalletBalanceReads: true });
    await page.route("**/api/v1/work-batch-status**", route => route.fulfill({ json: batchStatusFixture() }));
    try {
      await openBatchWalletSurface(page, surface);
      await expect(page.getByText("Loading credit balances", { exact: true })).toBeVisible();
      const summary = page.getByText("Send WORK to many", { exact: true });
      await expect(summary).toBeVisible();
      await summary.click();
      const { panel } = await checkBatchRecipients(page, 78);
      await expect(panel).toContainText("78 wallets");
      await expect(panel.getByRole("textbox", { name: "Recipients", exact: true })).toHaveValue(batchFixtureAddresses(78).join(", "));
      expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
    } finally { fixture.releaseWalletBalanceReads(); }
  });

  test(`WORK batch readiness: ${surface} preserves a two-recipient WORK batch while POWB is selected and WORK arrives later`, async ({ page }) => {
    await installWallet(page);
    const fixture = await installApiFixtures(page);
    const broadcasts = await forbidBatchBroadcasts(page);
    await page.route("**/api/v1/work-batch-status**", route => route.fulfill({ json: batchStatusFixture() }));
    const work = authoritativeWorkState();
    const bond = { ...workTokenDefinition(), ticker: "POWB", tokenId: POWB_TOKEN_ID, txid: POWB_TOKEN_ID,
      decimals: 0, uncapped: true, maxSupply: null, mintAmount: "1", registryAddress: RECIPIENT };
    const bondHolder = { address: SENDER, ticker: "POWB", tokenId: POWB_TOKEN_ID, balance: "100", pendingDelta: "0" };
    let workArrived = false;
    await page.route("**/api/v1/token**", route => {
      const url = new URL(route.request().url());
      if (!["/api/v1/token", "/api/v1/token-summary"].includes(url.pathname) || url.searchParams.get("fresh") === "1") return route.fallback();
      return route.fulfill({ json: { ...work, tokens: workArrived ? [bond, ...work.tokens] : [bond],
        holders: workArrived ? [bondHolder, ...work.holders] : [bondHolder],
        canonicalWorkCapacities: workArrived ? work.canonicalWorkCapacities : [],
        hasMore: false, collectionHasMore: { tokens: false }, totalCounts: { tokens: workArrived ? 2 : 1 } } });
    });
    await openBatchWalletSurface(page, surface);
    const selector = page.locator("#wallet-send").getByRole("combobox", { name: "Credit", exact: true });
    await expect(selector).toHaveValue(POWB_TOKEN_ID);
    await page.getByText("Send WORK to many", { exact: true }).click();
    const { panel, recipients, review } = await checkBatchRecipients(page);
    workArrived = true;
    await page.locator(".topbar-refresh-button").click();
    await expect(selector.locator(`option[value="${WORK_TOKEN_ID}"]`)).toHaveCount(1);
    await expect(selector).toHaveValue(POWB_TOKEN_ID);
    await expect(panel.getByRole("textbox", { name: "Recipients", exact: true })).toHaveValue(recipients.join(", "));
    await review.click();
    const dialog = page.getByRole("dialog", { name: "Review WORK batch" });
    await expect(dialog).toContainText("0.0000000000000002 WORK");
    expect(fixture.requests.some(value => {
      const url = new URL(value);
      return url.pathname === "/api/v1/token" && url.searchParams.get("asset") === WORK_TOKEN_ID &&
        url.searchParams.get("wallet") === "1" && url.searchParams.get("fresh") === "1";
    })).toBe(true);
    await dialog.getByRole("button", { name: "Continue to wallet" }).click();
    await expect.poll(() => page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(1);
    const psbt = bitcoin.Psbt.fromHex(await page.evaluate(() => window.__mailComposeFixture.psbtHexes[0]));
    const payments = psbt.txOutputs.filter(output => output.address && output.address !== SENDER);
    expect(payments.map(output => [output.address, output.value])).toEqual([[WORK_REGISTRY, 546n]]);
    const carriers = psbt.txOutputs.filter(output => output.script[0] === 0x6a);
    expect(carriers).toHaveLength(1);
    const batch = parseWorkBatchPayload(Buffer.from(bitcoin.script.decompile(carriers[0].script)[1]).toString("utf8"));
    expect(batch.recipientCount).toBe(2); expect(batch.totalAmountSubatoms).toBe("2");
    expect(batch.recipients.map(row => row.recipientAddress)).toEqual(recipients);
    expect(broadcasts).toHaveLength(0);
  });

  test(`WORK batch readiness: ${surface} refreshes paused status on reopen and refocus without losing the checked draft`, async ({ page }) => {
    await page.clock.install();
    await installWallet(page); await installApiFixtures(page);
    const broadcasts = await forbidBatchBroadcasts(page);
    let status = pausedBatchStatusFixture();
    await page.route("**/api/v1/work-batch-status**", route => route.fulfill({ json: status }));
    await openBatchWalletSurface(page, surface);
    const summary = page.getByText("Send WORK to many", { exact: true });
    await summary.click();
    const { panel, recipients, review } = await checkBatchRecipients(page);
    await expect(panel.locator(".work-batch-status")).toContainText("temporarily paused");
    await expect(review).toBeDisabled();
    await summary.click(); status = batchStatusFixture(); await summary.click();
    await expect(review).toBeEnabled();
    await expect(panel.getByRole("textbox", { name: "Recipients", exact: true })).toHaveValue(recipients.join(", "));
    status = pausedBatchStatusFixture();
    await page.clock.fastForward(2000);
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(panel.locator(".work-batch-status")).toContainText("temporarily paused");
    await expect(review).toBeDisabled();
    status = batchStatusFixture();
    await page.clock.fastForward(2000);
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(review).toBeEnabled();
    await expect(panel.locator("tbody tr")).toHaveCount(2);
    expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
    expect(broadcasts).toHaveLength(0);
  });

  test(`WORK batch readiness: ${surface} refuses fresh paused status before signing an already reviewed batch`, async ({ page }) => {
    await page.clock.install();
    await installWallet(page); await installApiFixtures(page);
    const broadcasts = await forbidBatchBroadcasts(page);
    let status = batchStatusFixture(), statusReads = 0;
    await page.route("**/api/v1/work-batch-status**", route => { statusReads++; return route.fulfill({ json: status }); });
    await openBatchWalletSurface(page, surface);
    await page.getByText("Send WORK to many", { exact: true }).click();
    const { panel, recipients, review } = await checkBatchRecipients(page);
    await review.click();
    const dialog = page.getByRole("dialog", { name: "Review WORK batch" });
    await expect(dialog).toBeVisible();
    const readsAtReview = statusReads;
    await page.clock.fastForward(35000);
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(dialog).toBeVisible();
    expect(statusReads).toBe(readsAtReview);
    status = pausedBatchStatusFixture();
    await dialog.getByRole("button", { name: "Continue to wallet" }).click();
    await expect(page.locator(".status-text")).toContainText("currently paused");
    await expect(panel.locator(".work-batch-status")).toContainText("temporarily paused");
    await expect(review).toBeDisabled();
    await expect(panel.getByRole("textbox", { name: "Recipients", exact: true })).toHaveValue(recipients.join(", "));
    expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
    expect(broadcasts).toHaveLength(0);
  });
}

test("WORK batch readiness: failed preparation refreshes the displayed status and never opens signing", async ({ page }) => {
  await installWallet(page); await installApiFixtures(page);
  const broadcasts = await forbidBatchBroadcasts(page);
  let status = batchStatusFixture();
  await page.route("**/api/v1/work-batch-status**", route => route.fulfill({ json: status }));
  await openConnectedWallet(page);
  await page.getByText("Send WORK to many", { exact: true }).click();
  const { panel, recipients, review } = await checkBatchRecipients(page, 78);
  await expect(review).toBeEnabled();
  status = pausedBatchStatusFixture();
  await review.click();
  await expect(page.locator(".status-text")).toContainText("currently paused");
  await expect(page.getByRole("dialog", { name: "Review WORK batch" })).toHaveCount(0);
  await expect(panel.locator(".work-batch-status")).toContainText("temporarily paused");
  await expect(review).toBeDisabled();
  await expect(panel.getByRole("textbox", { name: "Recipients", exact: true })).toHaveValue(recipients.join(", "));
  expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
  expect(broadcasts).toHaveLength(0);
});

test("WORK batch readiness: unavailable status stays closed to signing and manual refresh preserves the draft", async ({ page }) => {
  await installWallet(page); await installApiFixtures(page);
  const broadcasts = await forbidBatchBroadcasts(page);
  let unavailable = true;
  await page.route("**/api/v1/work-batch-status**", route => route.fulfill(unavailable
    ? { status: 503, json: { error: "Batch status fixture is temporarily unavailable." } }
    : { json: batchStatusFixture() }));
  await openConnectedWallet(page);
  await page.getByText("Send WORK to many", { exact: true }).click();
  const { panel, recipients, review } = await checkBatchRecipients(page);
  await expect(panel.locator(".work-batch-status")).toContainText(/unavailable|503/u);
  await expect(review).toBeDisabled();
  expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
  unavailable = false;
  await panel.getByRole("button", { name: "Refresh status", exact: true }).click();
  await expect(review).toBeEnabled();
  await expect(panel.getByRole("textbox", { name: "Recipients", exact: true })).toHaveValue(recipients.join(", "));
  await expect(panel.locator("tbody tr")).toHaveCount(2);
  expect(broadcasts).toHaveLength(0);
});

test("WORK batch readiness: a ready status cannot bypass unavailable fresh WORK capacity", async ({ page }) => {
  await installWallet(page);
  const fixture = await installApiFixtures(page, { freshWorkWalletFailure: true });
  const broadcasts = await forbidBatchBroadcasts(page);
  await page.route("**/api/v1/work-batch-status**", route => route.fulfill({ json: batchStatusFixture() }));
  await openConnectedWallet(page);
  await page.getByText("Send WORK to many", { exact: true }).click();
  const { panel, recipients, review } = await checkBatchRecipients(page);
  const requestsBeforeReview = fixture.requests.length;
  await review.click();
  await expect(page.locator(".status-text")).toContainText(
    "The ProofOfWork index is catching up to the latest block. No transaction was created. Try again in a moment.",
    { timeout: 30_000 },
  );
  await expect(page.getByRole("dialog", { name: "Review WORK batch" })).toHaveCount(0);
  await expect(panel.getByRole("textbox", { name: "Recipients", exact: true })).toHaveValue(recipients.join(", "));
  expect(fixture.requests.slice(requestsBeforeReview).some(value => {
    const url = new URL(value);
    return url.pathname === "/api/v1/token" && url.searchParams.get("asset") === WORK_TOKEN_ID &&
      url.searchParams.get("wallet") === "1" && url.searchParams.get("fresh") === "1";
  })).toBe(true);
  expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
  expect(broadcasts).toHaveLength(0);
});

test("WORK batch readiness: loading stays single flight and a cancelled ready response cannot re-enable the reopened panel", async ({ page }) => {
  await page.clock.install();
  await installWallet(page); await installApiFixtures(page);
  const broadcasts = await forbidBatchBroadcasts(page);
  const oldReady = batchResponseGate(), freshPaused = batchResponseGate();
  let next = "ready", heldReady = 0, heldPaused = 0;
  await page.route("**/api/v1/work-batch-status**", async route => {
    const mode = next;
    if (mode === "held-ready") { heldReady++; await oldReady.promise; }
    if (mode === "held-paused") { heldPaused++; await freshPaused.promise; }
    await route.fulfill({ json: mode === "held-paused" ? pausedBatchStatusFixture() : batchStatusFixture() });
  });
  try {
    await openConnectedWallet(page);
    const summary = page.getByText("Send WORK to many", { exact: true });
    await summary.click();
    const { panel, recipients, review } = await checkBatchRecipients(page);
    await expect(review).toBeEnabled();
    next = "held-ready";
    await page.clock.fastForward(2000);
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect.poll(() => heldReady).toBe(1);
    await expect(panel.locator(".work-batch-status")).toContainText("Checking batch availability");
    await expect(review).toBeDisabled();
    await expect(panel.getByRole("button", { name: "Refresh status", exact: true })).toBeDisabled();
    await page.clock.fastForward(2000);
    await page.evaluate(async () => {
      for (let index = 0; index < 8; index++) window.dispatchEvent(new Event("focus"));
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
    expect(heldReady).toBe(1);
    await summary.click(); next = "held-paused"; await summary.click();
    oldReady.release();
    await expect.poll(() => heldPaused).toBe(1);
    await expect(review).toBeDisabled();
    await expect(panel.locator(".work-batch-status")).toContainText("Checking batch availability");
    freshPaused.release();
    await expect(panel.locator(".work-batch-status")).toContainText("temporarily paused");
    await expect(review).toBeDisabled();
    await expect(panel.getByRole("textbox", { name: "Recipients", exact: true })).toHaveValue(recipients.join(", "));
    expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
    expect(broadcasts).toHaveLength(0);
  } finally { oldReady.release(); freshPaused.release(); }
});

test("WORK batch remains unavailable before declared activation and preserves its checked draft", async ({ page }) => {
  await installWallet(page); await installApiFixtures(page);
  await page.route("**/api/v1/work-batch-status**", route => route.fulfill({ json: batchStatusFixture(false) }));
  await openConnectedWallet(page);
  await page.getByText("Send WORK to many", { exact: true }).click();
  const panel = page.locator(".work-batch-panel");
  await panel.getByLabel("Recipients", { exact: true }).fill(batchFixtureAddresses(78).join(", "));
  await panel.getByLabel("WORK each", { exact: true }).fill("1");
  await panel.getByRole("button", { name: "Check recipients", exact: true }).click();
  await expect(panel).toContainText("78 wallets");
  await expect(panel).toContainText("78 WORK total");
  await expect(panel.getByRole("button", { name: "Review WORK batch" })).toBeDisabled();
  await expect(panel).toContainText("declaration-unconfirmed");
  expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
});

test("WORK batch reviews 78 exact recipients with one 546-proof output and no Mail payments", async ({ page }) => {
  await installWallet(page); await installApiFixtures(page);
  await page.route("**/api/v1/work-batch-status**", route => route.fulfill({ json: batchStatusFixture() }));
  await openConnectedWallet(page);
  await page.getByText("Send WORK to many", { exact: true }).click();
  const panel = page.locator(".work-batch-panel"), recipients = batchFixtureAddresses(78);
  await panel.getByLabel("Recipients", { exact: true }).fill(recipients.join(", "));
  await panel.getByLabel("WORK each", { exact: true }).fill("0.0000000000000001");
  await panel.getByRole("button", { name: "Check recipients", exact: true }).click();
  await expect(panel).toContainText("78 wallets");
  await panel.getByRole("button", { name: "Review WORK batch" }).click();
  const review = page.getByRole("dialog", { name: "Review WORK batch" });
  await expect(review).toContainText(recipients[77]);
  await expect(review).toContainText("0.0000000000000078 WORK");
  expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
  await review.getByRole("button", { name: "Continue to wallet" }).click();
  await expect.poll(() => page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(1);
  const psbt = bitcoin.Psbt.fromHex(await page.evaluate(() => window.__mailComposeFixture.psbtHexes[0]));
  const payments = psbt.txOutputs.filter(output => output.address && output.address !== SENDER);
  expect(payments).toHaveLength(1); expect(payments[0].address).toBe(WORK_REGISTRY); expect(payments[0].value).toBe(546n);
  const carriers = psbt.txOutputs.filter(output => output.script[0] === 0x6a).map(output => Buffer.from(bitcoin.script.decompile(output.script)[1]).toString("utf8"));
  expect(carriers).toHaveLength(1);
  const batch = parseWorkBatchPayload(carriers[0]);
  expect(batch.recipientCount).toBe(78); expect(batch.totalAmountSubatoms).toBe("78");
  expect(batch.recipients.map(row => row.recipientAddress)).toEqual(recipients);
  expect(psbt.data.inputs.every(input => input.sighashType === bitcoin.Transaction.SIGHASH_ALL)).toBe(true);
});

test("WORK batch rechecks ID receiver changes before opening the signing wallet", async ({ page }) => {
  await installWallet(page); await installApiFixtures(page);
  await page.route("**/api/v1/work-batch-status**", route => route.fulfill({ json: batchStatusFixture() }));
  let changed = false;
  const destinations = batchFixtureAddresses(3);
  await page.route("**/api/v1/ids/**", route => {
    const id = decodeURIComponent(new URL(route.request().url()).pathname.split("/").pop());
    const record = { id, network: "livenet", confirmed: true, ownerAddress: destinations[id === "alice" ? 0 : 1],
      receiveAddress: destinations[id === "alice" ? changed ? 2 : 0 : 1], txid: "a".repeat(64), blockHeight: 960000 };
    return route.fulfill({ json: { ...registryState(), record, records: [record] } });
  });
  await openConnectedWallet(page);
  await page.getByText("Send WORK to many", { exact: true }).click();
  const panel = page.locator(".work-batch-panel");
  await panel.getByLabel("Recipients", { exact: true }).fill("alice@proofofwork.me,bob@proofofwork.me");
  await panel.getByRole("button", { name: "Check recipients", exact: true }).click();
  await panel.getByRole("button", { name: "Review WORK batch" }).click();
  const review = page.getByRole("dialog", { name: "Review WORK batch" }); await expect(review).toBeVisible();
  changed = true;
  await review.getByRole("button", { name: "Continue to wallet" }).click();
  await expect(page.locator(".status-text")).toContainText("recipient route or amount changed");
  expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
});


for (const surface of ["standalone", "computer"]) {
  for (const theme of ["light", "dark"]) {
    for (const viewport of [{ width: 320, height: 640 }, { width: 1440, height: 900 }]) {
      test(`WORK batch layout stays usable in ${surface} ${theme} ${viewport.width}px`, async ({ page }, testInfo) => {
        await page.setViewportSize(viewport);
        await composerAppearance(page, theme);
        await installWallet(page); await installApiFixtures(page);
        await page.route("**/api/v1/work-batch-status**", route => route.fulfill({ json: batchStatusFixture() }));
        if (surface === "standalone") await openConnectedWallet(page);
        else {
          await page.goto("/?folder=wallet", { waitUntil: "domcontentloaded" });
          const connect = page.getByRole("button", { name: "Connect UniSat", exact: true }).first();
          if (await connect.isVisible({ timeout: 1000 }).catch(() => false)) await connect.click();
          await expect(page.locator(".topbar-wallet-button")).toContainText("1BPVvi1G");
          await expect(page.locator(".token-wallet-workspace")).toBeVisible();
        }
        await page.getByText("Send WORK to many", { exact: true }).click();
        const panel = page.locator(".work-batch-panel");
        await panel.getByLabel("Recipients", { exact: true }).fill(batchFixtureAddresses(78).join(", "));
        await panel.getByLabel("WORK each", { exact: true }).fill("0.0000000000000001");
        await panel.getByRole("button", { name: "Check recipients", exact: true }).click();
        await expect(panel).toContainText("78 wallets");
        await expect(panel.locator("tbody tr")).toHaveCount(78);
        await expectComposerContained(page, panel, viewport);
        await expectFeePresetsContained(panel);
        const controls = await panel.locator("summary, textarea, input, button").evaluateAll(nodes => nodes.map(node => ({ height: node.getBoundingClientRect().height, fontSize: Number.parseFloat(getComputedStyle(node).fontSize), textField: node.matches("textarea,input") })));
        for (const control of controls) {
          expect(control.height).toBeGreaterThanOrEqual(44);
          if (viewport.width === 320 && control.textField) expect(control.fontSize).toBeGreaterThanOrEqual(16);
        }
        const destinations = panel.locator(".work-batch-destinations");
        await destinations.scrollIntoViewIfNeeded();
        await page.screenshot({ path: testInfo.outputPath("verified-recipients.png") });
        await panel.getByRole("button", { name: "Review WORK batch" }).click();
        const review = page.getByRole("dialog", { name: "Review WORK batch" });
        await expect(review).toBeVisible();
        await expectComposerContained(page, review, viewport);
        await expect(review.getByRole("button", { name: "Continue to wallet" })).toBeVisible();
        await page.screenshot({ path: testInfo.outputPath("transaction-review.png") });
        expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
      });
    }
  }
}

test("Mail Compose opens the shared Publish page and restores the complete private Mail draft", async ({ page }) => {
  await installWallet(page);
  await installApiFixtures(page);
  await openConnectedCompose(page);
  await page.getByLabel("To", { exact: true }).fill(RECIPIENT);
  await page.getByLabel("CC", { exact: true }).fill(SENDER);
  await page.getByLabel("Subject", { exact: true }).fill("Private Mail subject");
  await page.getByLabel("Message", { exact: true }).fill("Private message stays in Mail.  \n");
  await page.getByLabel("Proofs each", { exact: true }).fill("765");
  await page.getByLabel("WORK each", { exact: true }).fill("0.1234567890123456");
  await page.locator('form.compose-pane input[type="file"]').setInputFiles({
    name: "mail-only.txt", mimeType: "text/plain", buffer: Buffer.from("Private attachment"),
  });
  await expect(page.locator(".compose-pane")).toContainText("mail-only.txt");
  await page.evaluate(sender => localStorage.setItem(`proofofwork.publish.draft.v1:livenet:${sender}`,
    JSON.stringify({title:"Existing article",body:"Article draft stays separate",signal:546,feeRate:1})), SENDER);
  await page.getByLabel("Compose type").selectOption("publish");
  await expect(page).toHaveURL(/folder=publish.*write=1/);
  await expect(page.getByLabel("Article title", { exact: true })).toHaveValue("Existing article");
  await expect(page.getByLabel("Article text", { exact: true })).toHaveValue("Article draft stays separate");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByLabel("Article text", { exact: true }).fill("Article draft revised.  \n");
  await page.getByRole("button", { name: "Back to Mail", exact: true }).click();
  await expect(page.getByLabel("Compose type")).toHaveValue("mail");
  await expect(page.getByLabel("To", { exact: true })).toHaveValue(RECIPIENT);
  await expect(page.getByLabel("CC", { exact: true })).toHaveValue(SENDER);
  await expect(page.getByLabel("Subject", { exact: true })).toHaveValue("Private Mail subject");
  await expect(page.locator(".compose-pane textarea")).toHaveValue("Private message stays in Mail.  \n");
  await expect(page.getByLabel("Proofs each", { exact: true })).toHaveValue("765");
  await expect(page.getByLabel("WORK each", { exact: true })).toHaveValue("0.1234567890123456");
  await expect(page.locator(".compose-pane")).toContainText("mail-only.txt");
  await expect(page).not.toHaveURL(/write=1/);
  await page.goForward();
  await expect(page.getByLabel("Article text", { exact: true })).toHaveValue("Article draft revised.  \n");
  expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
});

test("Mail Compose keeps Boost self-send mode and refuses Publish handoff when saving fails", async ({ page }) => {
  await installWallet(page); await installApiFixtures(page); await openConnectedCompose(page);
  await page.getByLabel("Compose type").selectOption("boost");
  await expect(page.getByLabel("To", { exact: true })).toHaveValue(SENDER);
  await expect(page.getByLabel("To", { exact: true })).toHaveAttribute("readonly", "");
  await expect(page.getByLabel("Message", { exact: true })).toHaveAttribute("maxlength", "140");
  await page.getByLabel("Compose type").selectOption("mail");
  await page.getByLabel("Message", { exact: true }).fill("Keep this unsaved Mail text");
  await page.evaluate(() => { const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key,value) {
      if(key.startsWith("proofofwork.draft.v1:")) throw new Error("Fixture storage full");
      return original.call(this,key,value);
    };
  });
  await page.getByLabel("Compose type").selectOption("publish");
  await expect(page.locator(".compose-pane textarea")).toHaveValue("Keep this unsaved Mail text");
  await expect(page).not.toHaveURL(/folder=publish/);
  await expect(page.locator(".status-text")).toContainText("Fixture storage full");
});

for (const corruption of ["none", "body", "network"]) test(`Mail Publish reader ${corruption === "none" ? "shows verified full article in Inbox and Sent" : `refuses changed ${corruption} evidence`}`, async ({page}) => {
  await installWallet(page); await installApiFixtures(page);
  const body = "  Article body with café and 東京.\n\nFull text.  \n";
  const article = {v:1,title:"Canonical article title",source:"same-tx-pwm1-message",
    size:Buffer.byteLength(body),sha256:createHash("sha256").update(body).digest("hex")};
  const txid = "e".repeat(64);
  const mail = {txid,from:SENDER,to:SENDER,recipients:[{address:SENDER,amountSats:546}],network:"livenet",
    createdAt:NOW,memo:body,amountSats:546,socialMode:true,article,
    articleVerification:"canonical-same-tx-pwm1-message-v1",replyTo:SENDER};
  await page.route(`**/api/v1/address/${SENDER}/mail*`,route=>route.fulfill({contentType:"application/json",body:JSON.stringify({
    address:SENDER,network:"livenet",inboxMessages:[{...mail,confirmed:true}],sentMessages:[{...mail,status:"confirmed",feeRate:1}],
    historyCoverage:{complete:true,model:"proof-index-address-mail-complete-v1"},
  })}));
  await page.route("**/api/v1/boost?**",route=>route.fulfill({contentType:"application/json",body:JSON.stringify({
    complete:true,mode:"detail",snapshotId:HASH,network:corruption === "network" ? "testnet4" : "livenet",post:{...mail,kind:"boost-post",confirmed:true,
      authorAddress:SENDER,text:article.title,articleBody:corruption === "body"?body+"changed":body},items:[],totalCount:0,
  })}));
  await page.goto("/");
  await page.locator(".onboarding-pane").getByRole("button",{name:"Connect UniSat"}).click();
  await page.locator(".message-row").filter({hasText:article.title}).first().click();
  await expect(page.locator(".reader h2")).toHaveText(article.title);
  await expect(page.getByRole("link",{name:"Open Publish",exact:true})).toHaveAttribute("href",new RegExp(`article=${txid}`));
  if(corruption !== "none"){
    await expect(page.locator(".reader [role=alert]")).toContainText("Article text unavailable");
    await expect(page.locator(".reader > pre")).toHaveCount(0);
  }else{
    await expect(page.locator(".reader > pre")).toHaveText(body);
    await page.locator(".sidebar").getByRole("button",{name:/^Sent/}).click();
    await page.locator(".message-row").filter({hasText:article.title}).first().click();
    await expect(page.locator(".reader > pre")).toHaveText(body);
  }
});

function workTokenDefinition() {
  return {
    amountStorageModel: WORK_STORAGE_MODEL,
    confirmed: true,
    createdAt: NOW,
    creationFeeSats: 1_000,
    creatorAddress: "1L4xrDurN9VghknrbsSju2vQb6oXZe1Pbn",
    decimals: 16,
    maxSupply: 21_000_000,
    maxSupplySubatoms: "210000000000000000000000",
    mintAmount: 1_000,
    mintAmountSubatoms: "10000000000000000000",
    mintPriceSats: 1_000,
    network: "livenet",
    precisionModel: WORK_PRECISION_MODEL,
    registryAddress: WORK_REGISTRY,
    ticker: "WORK",
    tokenId: WORK_TOKEN_ID,
    txid: WORK_TOKEN_ID,
    unitScale: WORK_UNIT_SCALE,
  };
}

test("Mail to Publish history restores only the current account's draft", async ({page}) => {
  await installWallet(page); await installApiFixtures(page); await openConnectedCompose(page);
  await page.getByLabel("Message", {exact:true}).fill("Original account private draft");
  await page.getByLabel("Compose type").selectOption("publish");
  await expect(page.getByLabel("Article title", {exact:true})).toBeVisible();
  await page.evaluate(({sender, next}) => {
    localStorage.setItem(`proofofwork.draft.v1:livenet:${next}`, JSON.stringify({
      from:next,network:"livenet",recipient:sender,ccRecipient:"",subject:"Other account",memo:"Other account draft",
      amountSats:546,feeRate:1,workAmount:"0",updatedAt:new Date().toISOString(),
    }));
    window.unisat.getAccounts = async () => [next];
    window.__mailComposeFixture.emit("accountsChanged");
  }, {sender:SENDER,next:RECIPIENT});
  await expect(page.locator(".topbar-wallet-button")).toContainText("1F1p9UEH");
  await page.getByRole("button",{name:"Back to Mail",exact:true}).click();
  await expect(page.locator(".compose-pane textarea")).toHaveValue("Other account draft");
  expect(await page.evaluate(sender=>JSON.parse(localStorage.getItem(`proofofwork.draft.v1:livenet:${sender}`)).memo,SENDER))
    .toBe("Original account private draft");
});

test("Mail raw article fallback verifies multichunk UTF-8 and refuses malformed or ambiguous envelopes", async ({page}) => {
  await installApiFixtures(page); await page.goto("/?publish=1");
  const body = "  First paragraph café.\n\n東京 🧭 trailing.  \n";
  const article = {v:1,title:"Raw article",source:"same-tx-pwm1-message",size:Buffer.byteLength(body),
    sha256:createHash("sha256").update(body).digest("hex")};
  const post = `pwb1:post:${Buffer.from(JSON.stringify({v:1,text:article.title,article})).toString("base64url")}`;
  const output = text => ({scriptpubkey:Buffer.from(bitcoin.payments.embed({data:[Buffer.from(text)]}).output).toString("hex")});
  const tx = {status:{confirmed:true},vout:[output(post),output(`pwm1:m:${body.slice(0,23)}`),output(`pwm1:m:${body.slice(23)}`)]};
  const cases = [tx,{...tx,status:{confirmed:false}}, {...tx,vout:[...tx.vout,output(post)]},
    {...tx,vout:[...tx.vout,output("pwm1:a:extra")]},
    {...tx,vout:[tx.vout[0],tx.vout[1],output("pwb1:like:unrelated"),tx.vout[2]]},
    {...tx,vout:[tx.vout[0],tx.vout[1],output("pwm1:m:bad"),tx.vout[2]]},
    {...tx,vout:[output("\uFEFF"+post),tx.vout[1],tx.vout[2]]}];
  const unrelated = {...tx,vout:[tx.vout[0],tx.vout[1],{scriptpubkey:"6a01ff"},
    {scriptpubkey:"6a"},output("unrelated text"),tx.vout[2]]};
  const results = await page.evaluate(async cases => {
    const {mailArticleFromTransaction} = await import("/src/features/publish/publishMail.ts");
    return cases.map(tx=>mailArticleFromTransaction(tx));
  }, cases);
  expect(results[0].article).toEqual(article);
  for(const result of results.slice(1)) expect(result).toEqual({});
  expect(await page.evaluate(async tx => {
    const {mailArticleFromTransaction} = await import("/src/features/publish/publishMail.ts");
    return mailArticleFromTransaction(tx).article;
  },unrelated)).toEqual(article);
});

test("Publish round trip preserves a Mail reply draft and an intentionally empty new composition", async ({page}) => {
  await installWallet(page); await installApiFixtures(page); await openConnectedCompose(page);
  await page.evaluate(sender => localStorage.setItem(`proofofwork.draft.v1:livenet:${sender}`, JSON.stringify({
    from:sender,network:"livenet",recipient:sender,amountSats:546,feeRate:0.5,workAmount:"0",
    memo:"Reply draft",subject:"Reply subject",parentTxid:"7".repeat(64),updatedAt:new Date().toISOString(),
  })), SENDER);
  await page.locator(".sidebar").getByRole("button",{name:/^Drafts/}).click();
  await expect(page.locator(".reply-banner")).toContainText("7".repeat(64));
  await page.getByLabel("Compose type").selectOption("publish");
  await page.getByRole("button",{name:"Back to Mail",exact:true}).click();
  await expect(page.locator(".reply-banner")).toContainText("7".repeat(64));
  await expect(page.getByLabel("Fee proofs/vB",{exact:true})).toHaveValue("0.5");
  await page.locator(".sidebar").getByRole("button",{name:"Compose",exact:true}).click();
  await expect(page.locator(".compose-pane textarea")).toHaveValue("");
  await page.getByLabel("Compose type").selectOption("publish");
  await page.getByRole("button",{name:"Back to Mail",exact:true}).click();
  await expect(page.locator(".compose-pane textarea")).toHaveValue("");
  await expect(page.getByLabel("Subject",{exact:true})).toHaveValue("");
  await expect(page.locator(".reply-banner")).toHaveCount(0);
});

function v8AmoListing({
  createdAt = NOW,
  includeFrozenTerms = true,
  listingId = V8_LISTING_TXID,
  nonce = "browser-v8-listing",
  sealed = false,
  sellerAddress = SENDER,
} = {}) {
  return {
    amount: "0.0000000752009741",
    amountAtoms: "752009741",
    amountStorageModel: WORK_STORAGE_MODEL,
    amountSubatoms: "752009741",
    confirmed: true,
    createdAt,
    dataBytes: 994,
    decimals: 16,
    displayEvidence: {
      fullDetailPath: `/api/v1/token-history?kind=listings&projection=full&q=${listingId}&listingId=${listingId}`,
      fullRecordSha256: HASH,
      model: "proof-token-listing-display-v1",
      omittedFields: [],
    },
    ...(includeFrozenTerms
      ? {
          frozenTerms: {
            amountModel: "canonical-work-amo-proof-unit-amount-v3",
            blockSequencerModel:
              "canonical-work-amo-full-position-block-sequencer-v4",
            bondTransitionModel: "canonical-compute-then-bond-v1",
            listingBlockHash:
              "000000000000000000006589e2b946b1ab0f6e36ee69f337601fbf0397111c34",
            listingBlockHeight: 962_104,
            listingBlockIndex: 567,
            listingBondContributionQ8: "2969148577200",
            listingNetworkValueAfterQ8: "698129253763347407892080965",
            listingNetworkValueBeforeQ8: "698129253763344438743503765",
            listingProtocolVout: 1,
            listingRecordOrdinal: 0,
            stateOrderModel: "canonical-proof-state-order-v1",
            unitAmountSubatoms: "752009741",
            unitFaceProofs: 25_000,
            unitMinimumPriceSats: "25000",
            unitModel: "canonical-work-amo-proof-unit-v3",
            unitPriceSats: "25000",
            unitWorkOracleModel: "canonical-work-prefix-before-action-v1",
            version: "pwt-sale-v8",
          },
        }
      : {}),
    listingId,
    network: "livenet",
    precisionModel: WORK_PRECISION_MODEL,
    priceSats: 25_000,
    registryAddress: WORK_REGISTRY,
    saleAuthorization: {
      amountModel: "canonical-work-amo-proof-unit-amount-v3",
      anchorSignature: sealed ? V8_ANCHOR_SIGNATURE : "",
      anchorScriptPubKey: "76a9144752142b83faf13d526a59212f3f228012890dbe88ac",
      anchorSigHashType: 131,
      anchorTxid: sealed ? listingId : "",
      anchorType: "sale-ticket-v1",
      anchorValueSats: 546,
      anchorVout: 2,
      blockSequencerModel: "canonical-work-amo-full-position-block-sequencer-v4",
      bondTransitionModel: "canonical-compute-then-bond-v1",
      buyerAddress: "",
      expiresAt: "",
      network: "livenet",
      nonce,
      registryAddress: WORK_REGISTRY,
      sellerAddress,
      sellerPublicKey:
        "02777b8fd3dc524694c52f2b505d14eacf289430f42b5785c48b7cb4948db8499b",
      stateOrderModel: "canonical-proof-state-order-v1",
      ticker: "WORK",
      tokenId: WORK_TOKEN_ID,
      unitFaceProofs: 25_000,
      unitModel: "canonical-work-amo-proof-unit-v3",
      unitWorkOracleModel: "canonical-work-prefix-before-action-v1",
      version: "pwt-sale-v8",
    },
    ...(sealed
      ? {
          sealConfirmed: true,
          sealTxid: V8_SEAL_TXID,
        }
      : {}),
    sellerAddress,
    ticker: "WORK",
    tokenId: WORK_TOKEN_ID,
    unitScale: WORK_UNIT_SCALE,
    ...(includeFrozenTerms
      ? {
          workAmoFrozenTerms: {
            amountModel: "canonical-work-amo-proof-unit-amount-v3",
            blockSequencerModel:
              "canonical-work-amo-full-position-block-sequencer-v4",
            bondTransitionModel: "canonical-compute-then-bond-v1",
            listingBlockHash:
              "000000000000000000006589e2b946b1ab0f6e36ee69f337601fbf0397111c34",
            listingBlockHeight: 962_104,
            listingBlockIndex: 567,
            listingBondContributionQ8: "2969148577200",
            listingNetworkValueAfterQ8: "698129253763347407892080965",
            listingNetworkValueBeforeQ8: "698129253763344438743503765",
            listingProtocolVout: 1,
            listingRecordOrdinal: 0,
            stateOrderModel: "canonical-proof-state-order-v1",
            unitAmountSubatoms: "752009741",
            unitFaceProofs: 25_000,
            unitMinimumPriceSats: "25000",
            unitModel: "canonical-work-amo-proof-unit-v3",
            unitPriceSats: "25000",
            unitWorkOracleModel: "canonical-work-prefix-before-action-v1",
            version: "pwt-sale-v8",
          },
        }
      : {}),
  };
}

function remoteV8Listings() {
  return [
    v8AmoListing({
      createdAt: "2026-08-12T06:37:00.000Z",
      listingId: V8_LISTING_TXID,
      nonce: "browser-v8-listing-one",
      sealed: true,
    }),
    v8AmoListing({
      createdAt: "2026-08-12T15:38:00.000Z",
      includeFrozenTerms: false,
      listingId: SECOND_V8_LISTING_TXID,
      nonce: "browser-v8-listing-two",
      sellerAddress: RECIPIENT,
    }),
  ];
}

function completeListingHistoryPage({
  allListings = remoteV8Listings(),
  cursor = "",
}) {
  const start = cursor ? 1 : 0;
  const items = allListings.slice(start, start + 1);
  const end = start + items.length;
  const totalCount = allListings.length;
  const hasMore = end < totalCount;
  return {
    cursor,
    end,
    hasMore,
    indexedAt: NOW,
    indexedThroughBlock: LISTING_CHECKPOINT_HEIGHT,
    indexedThroughBlockHash: HASH,
    items,
    itemProjection: {
      fullMembershipSha256: HASH,
      fullSourceSha256: HASH,
      model: "proof-token-listing-display-v1",
    },
    kind: "listings",
    limit: TOKEN_HISTORY_PAGE_SIZE,
    listingAuthority: {
      checkedListingCount: totalCount,
      checkedOutpointsSha256: LISTING_AUTHORITY_DIGEST,
      checkpoint: {
        blockHash: HASH,
        height: LISTING_CHECKPOINT_HEIGHT,
      },
      includeMempool: true,
      inputListingCount: totalCount,
      model: "proof-token-market-core-gettxout-v1",
      outputListingCount: totalCount,
      spentListingCount: 0,
      unspentListingCount: totalCount,
    },
    listingProjection: {
      activeListingCount: totalCount,
      coreUnspentListingCount: totalCount,
      excludedByProtocolCount: 0,
      membershipSha256: LISTING_PROJECTION_DIGEST,
      model: "proof-token-market-cutover-after-core-v1",
    },
    network: "livenet",
    nextCursor: hasMore ? LISTING_PAGE_CURSOR : "",
    page: 0,
    pageCount: 1,
    snapshotId: LISTING_SNAPSHOT_ID,
    source: "proof-indexer-complete-core-reconciled-token-listings",
    start,
    totalCount,
  };
}

function bondTokenState({ listingSummaryMismatch = false } = {}) {
  return {
    ...authoritativeWorkState(),
    authoritativeWallet: false,
    collectionHasMore: { listings: false },
    hasMore: false,
    holders: [],
    indexedAt: NOW,
    indexedThroughBlock: listingSummaryMismatch
      ? LISTING_CHECKPOINT_HEIGHT - 1
      : LISTING_CHECKPOINT_HEIGHT,
    indexedThroughBlockHash: HASH,
    listings: [],
    snapshotId: LISTING_SNAPSHOT_ID,
    source: "proof-indexer-bond-summary-browser-fixture",
    tokens: [],
    totalCounts: { listings: listingSummaryMismatch ? 1 : 0 },
    walletScoped: false,
  };
}

function staleInvalidListingEvent() {
  return {
    amount: "0.0000000752009741",
    amountStorageModel: WORK_STORAGE_MODEL,
    amountSubatoms: "752009741",
    attemptedKind: "listing",
    confirmed: true,
    createdAt: NOW,
    network: "livenet",
    participants: [SENDER],
    precisionModel: WORK_PRECISION_MODEL,
    reason: "work-market-v2-version-required",
    recipientAddress: "",
    senderAddress: SENDER,
    ticker: "WORK",
    tokenId: WORK_TOKEN_ID,
    txid: V8_LISTING_TXID,
    unitScale: WORK_UNIT_SCALE,
    valid: false,
  };
}

function authoritativeWorkState({ repairedV8Listing = false, pendingV8Listing = false } = {}) {
  const listing = repairedV8Listing || pendingV8Listing ? v8AmoListing() : undefined;
  if (pendingV8Listing) {
    Object.assign(listing, { confirmed: false, sealConfirmed: false, amount: 0,
      amountSubatoms: undefined, frozenTerms: undefined, createdAt: new Date().toISOString() });
  }
  const balanceSubatoms = pendingV8Listing ? "1000000000000000000000" : repairedV8Listing
    ? "20000000000000000"
    : "1000000000000000000";
  const reservedSubatoms = listing?.amountSubatoms ?? "0";
  const commitment = {
    model: "canonical-work-amo-payload-sha256-v1",
    payloadBytes: 1,
    sha256: "5".repeat(64),
  };
  return {
    amountStorageModel: WORK_STORAGE_MODEL,
    authoritativeWallet: true,
    canonicalWorkCapacities: [
      {
        address: SENDER,
        confirmedBalanceSubatoms: balanceSubatoms,
        indexedThroughBlock: LISTING_CHECKPOINT_HEIGHT,
        indexedThroughBlockHash: HASH,
        model: "canonical-work-wallet-capacity-v1",
        network: "livenet",
        pendingListingNetworkValueQ8: NETWORK_VALUE_Q8,
        pendingListingReserveSubatoms: "250000000000000000000",
        reservations: listing?.confirmed
          ? [{
              amountSubatoms: listing.amountSubatoms,
              listingId: listing.listingId,
            }]
          : [],
        reservedBalanceSubatoms: reservedSubatoms,
        tokenId: WORK_TOKEN_ID,
        tokenStateCommitment: commitment,
        transferableBalanceSubatoms: (
          BigInt(balanceSubatoms) - BigInt(reservedSubatoms)
        ).toString(),
      },
    ],
    closedListings: [],
    indexedThroughBlock: LISTING_CHECKPOINT_HEIGHT,
    indexedThroughBlockHash: HASH,
    confirmedSupplySubatoms: "10000000000000000000",
    creationSats: 1_000,
    decimals: 16,
    holders: [
      {
        address: SENDER,
        balanceSubatoms,
        pendingDeltaSubatoms: "0",
        ticker: "WORK",
        tokenId: WORK_TOKEN_ID,
      },
    ],
    invalidEvents: repairedV8Listing ? [staleInvalidListingEvent()] : [],
    listings: listing ? [listing] : [],
    mints: [],
    pendingSupplySubatoms: "0",
    precisionModel: WORK_PRECISION_MODEL,
    sales: [],
    source: "proof-indexer-wallet-token-overlay-browser-fixture",
    summaryOnly: true,
    tokens: [workTokenDefinition()],
    transfers: [],
    unitScale: WORK_UNIT_SCALE,
    walletScoped: true,
  };
}

function canonicalActualValue() {
  return {
    baseNetworkValueQ8: NETWORK_VALUE_Q8,
    baseNetworkValueSats: Number(NETWORK_VALUE),
    baseNetworkValueSatsExact: NETWORK_VALUE,
    baseTotalQ8: NETWORK_VALUE_Q8,
    baseTotalSats: Number(NETWORK_VALUE),
    baseTotalSatsExact: NETWORK_VALUE,
    creditMinerFeeAccountingModel: "canonical-unique-tx-input-output-v1",
    creditMinerFeeCoverage: {
      complete: true,
      confirmedEvents: 1,
      confirmedTransactions: 1,
      coveredConfirmedEvents: 1,
      coveredConfirmedTransactions: 1,
      missingConfirmedEvents: 0,
      missingConfirmedTransactions: 0,
      missingConfirmedTxids: [],
      source: "proof-indexer-normalized-input-output-totals",
    },
    creditEventFrozenValueQ8: "0",
    creditEventLiveValueQ8: "0",
    creditFrozenNetworkValueQ8: "0",
    creditLiveNetworkValueQ8: "0",
    creditMovementFrozenValueQ8: "0",
    creditMovementLiveValueQ8: "0",
    creditNetworkValueQ8: "0",
    floorQ8: FLOOR_Q8,
    floorSats: Number(FLOOR),
    floorSatsExact: FLOOR,
    frozenFloorQ8: FLOOR_Q8,
    frozenFloorSats: Number(FLOOR),
    frozenFloorSatsExact: FLOOR,
    frozenNetworkValueQ8: NETWORK_VALUE_Q8,
    frozenNetworkValueSats: Number(NETWORK_VALUE),
    frozenNetworkValueSatsExact: NETWORK_VALUE,
    frozenTotalQ8: NETWORK_VALUE_Q8,
    frozenTotalSats: Number(NETWORK_VALUE),
    frozenTotalSatsExact: NETWORK_VALUE,
    liveFloorQ8: FLOOR_Q8,
    liveFloorSats: Number(FLOOR),
    liveFloorSatsExact: FLOOR,
    liveNetworkValueQ8: NETWORK_VALUE_Q8,
    liveNetworkValueSats: Number(NETWORK_VALUE),
    liveNetworkValueSatsExact: NETWORK_VALUE,
    liveTotalQ8: NETWORK_VALUE_Q8,
    liveTotalSats: Number(NETWORK_VALUE),
    liveTotalSatsExact: NETWORK_VALUE,
    networkValueQ8: NETWORK_VALUE_Q8,
    networkValueSats: Number(NETWORK_VALUE),
    networkValueSatsExact: NETWORK_VALUE,
    totalQ8: NETWORK_VALUE_Q8,
    totalSats: Number(NETWORK_VALUE),
    totalSatsExact: NETWORK_VALUE,
    workNetworkValueAccountingModel: WORK_NETWORK_VALUE_MODEL,
  };
}

function workFloor(mode) {
  const preV8 = mode === "pre-v8";
  const precisionPaused = mode === "precision-paused";
  const paused = mode === "paused" || precisionPaused;
  const activationReady = !paused || precisionPaused;
  return {
    actualValue: canonicalActualValue(),
    floorQ8: FLOOR_Q8,
    floorSats: Number(FLOOR),
    floorSatsExact: FLOOR,
    frozenFloorQ8: FLOOR_Q8,
    frozenFloorSats: Number(FLOOR),
    frozenFloorSatsExact: FLOOR,
    frozenNetworkValueQ8: NETWORK_VALUE_Q8,
    frozenNetworkValueSats: Number(NETWORK_VALUE),
    frozenNetworkValueSatsExact: NETWORK_VALUE,
    indexedAt: NOW,
    indexedThroughBlock: preV8 ? 960_218 : 960_220,
    indexedThroughBlockHash: HASH,
    liveFloorQ8: FLOOR_Q8,
    liveFloorSats: Number(FLOOR),
    liveFloorSatsExact: FLOOR,
    liveNetworkValueQ8: NETWORK_VALUE_Q8,
    liveNetworkValueSats: Number(NETWORK_VALUE),
    liveNetworkValueSatsExact: NETWORK_VALUE,
    network: "livenet",
    networkValueQ8: NETWORK_VALUE_Q8,
    networkValueSats: Number(NETWORK_VALUE),
    networkValueSatsExact: NETWORK_VALUE,
    snapshotId: `mail-compose-${mode}`,
    stats: { indexedThroughBlock: preV8 ? 960_218 : 960_220 },
    totalQ8: NETWORK_VALUE_Q8,
    workAmoV6: {
      activation: {
        active: true,
        evidenceComplete: true,
      },
      version: "pwt-sale-v6",
    },
    workAmoV8: preV8
      ? {
          activation: {
            active: false,
            confirmed: false,
            declarationConfirmed: false,
            evidenceComplete: false,
            reached: false,
            tipVerified: false,
          },
          legacyWriteEmbargo: false,
          pinsConfigured: false,
          pinsRequested: false,
          protocolReady: false,
          reasonCode: "",
          version: "pwt-sale-v8",
          writeAdmission: false,
        }
      : {
          activation: {
            activationHeight: 960_219,
            active: activationReady,
            confirmed: true,
            declarationConfirmed: true,
            declarationHeight: 960_218,
            evidenceComplete: activationReady,
            reached: true,
            tipVerified: true,
          },
          ...(mode === "expanded" ? { expandedLiquidity: { listingWritesEnabled: true } } : {}),
          ...(mode === "expanded-v2" ? { expandedLiquidityV2: { listingWritesEnabled: true } } : {}),
          legacyWriteEmbargo: true,
          listingWritesEnabled: !paused,
          pinsConfigured: true,
          pinsRequested: true,
          protocolReady: !paused,
          protocolWritesEnabled: !paused,
          ready: !paused,
          reasonCode: precisionPaused
            ? "work-amo-v8-precision-migration-not-ready"
            : paused
              ? "work-amo-v8-writes-paused"
              : "",
          settlementWritesEnabled: !paused,
          version: "pwt-sale-v8",
          writeAdmission: !paused,
        },
    workNetworkValueAccountingModel: WORK_NETWORK_VALUE_MODEL,
  };
}

function registryState() {
  return {
    activity: [],
    listings: [],
    pendingEvents: [],
    records: [],
    sales: [],
  };
}

async function installWallet(page) {
  await page.addInitScript(({ sender }) => {
    const listeners = new Map();
    window.__mailComposeFixture = {
      psbtHexes: [],
      signCalls: 0,
      emit: (event) => { for (const listener of [...(listeners.get(event) ?? [])]) listener(); },
    };
    window.confirm = () => true;
    window.unisat = {
      getAccounts: async () => [sender],
      getChain: async () => ({ enum: "BITCOIN_MAINNET" }),
      getNetwork: async () => "livenet",
      on: (event, listener) => {
        if (!listeners.has(event)) listeners.set(event, new Set());
        listeners.get(event).add(listener);
      },
      removeListener: (event, listener) => listeners.get(event)?.delete(listener),
      requestAccounts: async () => [sender],
      signPsbt: async (psbtHex) => {
        window.__mailComposeFixture.signCalls += 1;
        window.__mailComposeFixture.psbtHexes.push(psbtHex);
        return new Promise(() => {});
      },
    };
  }, { sender: SENDER });
}

async function installApiFixtures(
  page,
  {
    compactZeroListingSummary = false,
    completeListingHistoryFailure = false,
    floorFailure = false,
    freshMarketLogFailure = false,
    freshWorkWalletFailure = false,
    holdInitialFloor = false,
    holdWalletBalanceReads = false,
    walletBalanceSubatoms,
    inboxMessage = false,
    listingSummaryMismatch = false,
    mode = "post-v8",
    repairedV8Listing = false,
    pendingV8Listing = false,
    remoteV8MarketListings = false,
    marketRegistryState,
    mailBatchMode = "inactive",
  } = {},
) {
  const requests = [];
  let releaseInitialFloor;
  const initialFloorGate = new Promise((resolve) => {
    releaseInitialFloor = resolve;
  });
  let initialFloorHeld = false;
  let releaseWalletBalanceReads;
  const walletBalanceGate = new Promise((resolve) => { releaseWalletBalanceReads = resolve; });
  const browse = createAmoBrowseFixture({
    summary: { indexedAt: NOW, network: "livenet", registry: marketRegistryState ?? registryState(),
      summaryOnly: true, token: authoritativeWorkState(), workFloor: workFloor(mode) },
    items: remoteV8MarketListings ? remoteV8Listings() : [],
  });

  await page.route("**/api/v1/**", async (route) => {
    const url = new URL(route.request().url());
    requests.push(url.toString());
    const { pathname, searchParams } = url;
    let json = {};
    let status = 200;

    if (pathname === "/api/v1/work-mail-batch-status") {
      if (mailBatchMode === "unavailable") { status = 503; json = { error: "unavailable" }; }
      else {
        const active = mailBatchMode !== "inactive";
        json = { ...batchStatusFixture(active), protocol: "work-mail-batch-v1",
          active, writeEnabled: mailBatchMode === "ready", ready: mailBatchMode === "ready",
          reasonCode: mailBatchMode === "inactive" ? "work-mail-batch-declaration-unconfigured" : mailBatchMode === "ready" ? null : "work-mail-batch-writes-disabled",
          limits: { minRecipients: 1, maxRecipients: 256, maxPayloadBytes: 65536 } };
      }
    } else if (pathname.endsWith(`/address/${SENDER}/mail`)) {
      json = {
        address: SENDER,
        network: "livenet",
        historyCoverage: { complete: true, model: "proof-index-address-mail-complete-v1" },
        inboxMessages: inboxMessage
          ? [
              {
                amountSats: 546,
                confirmed: true,
                createdAt: NOW,
                from: RECIPIENT,
                memo: "Confirmed Inbox reply fixture",
                network: "livenet",
                recipients: [
                  {
                    address: SENDER,
                    amountSats: 546,
                    display: SENDER,
                  },
                ],
                replyTo: RECIPIENT,
                subject: "Confirmed WORK reply fixture",
                to: SENDER,
                txid: "3".repeat(64),
              },
            ]
          : [],
        sentMessages: [],
      };
    } else if (pathname.endsWith(`/address/${SENDER}/utxo`)) {
      json = [
        {
          status: {
            block_hash: HASH,
            block_height: 960_000,
            confirmed: true,
          },
          txid: FUNDING_TXID,
          value: 100_000,
          vout: 0,
        },
      ];
    } else if (pathname === `/api/v1/tx/${FUNDING_TXID}/hex`) {
      json = { hex: FUNDING_HEX };
    } else if (pathname === `/api/v1/tx/${FUNDING_TXID}/status`) {
      json = {
        blockHash: HASH,
        blockHeight: 960_000,
        confirmed: true,
        status: "confirmed",
      };
    } else if (pathname === "/api/v1/marketplace-browse") {
      json = await browse(url);
      if (listingSummaryMismatch) {
        // The response can never publish components from a different checkpoint.
        if (json.summary) json = { ...json, summary: { ...json.summary,
          token: { ...json.summary.token, indexedThroughBlock: json.checkpoint.height - 1 } } };
      } else if (completeListingHistoryFailure) {
        // An unverified empty display page is not evidence of an empty market.
        json = { ...json, provenance: { ...json.provenance, completeAtObservation: false },
          book: { ...json.book, items: [], totalCount: 0, end: 0, hasMore: false, nextCursor: "" } };
      }
    } else if (pathname === "/api/v1/marketplace-summary") {
      const token = authoritativeWorkState();
      if (remoteV8MarketListings) {
        Object.assign(token, {
          collectionHasMore: {
            listings: compactZeroListingSummary ? false : true,
          },
          hasMore: false,
          indexedAt: NOW,
          indexedThroughBlock: listingSummaryMismatch
            ? LISTING_CHECKPOINT_HEIGHT - 1
            : LISTING_CHECKPOINT_HEIGHT,
          indexedThroughBlockHash: HASH,
          listings: compactZeroListingSummary
            ? []
            : remoteV8Listings().slice(0, 1),
          snapshotId: LISTING_SNAPSHOT_ID,
          totalCounts: {
            listings: compactZeroListingSummary
              ? 0
              : listingSummaryMismatch
                ? remoteV8Listings().length + 1
                : remoteV8Listings().length,
          },
        });
      }
      json = {
        indexedAt: NOW,
        network: "livenet",
        registry: marketRegistryState ?? registryState(),
        summaryOnly: true,
        token,
        workFloor: workFloor(mode),
      };
    } else if (
      pathname === "/api/v1/infinity-summary" ||
      pathname === "/api/v1/inception-summary"
    ) {
      const inception = pathname === "/api/v1/inception-summary";
      json = {
        actualValue: {},
        indexedAt: NOW,
        network: "livenet",
        stats: {},
        ticker: inception ? "INCB" : "POWB",
        token: bondTokenState({ listingSummaryMismatch }),
        tokenId: inception ? INCB_TOKEN_ID : POWB_TOKEN_ID,
      };
    } else if (pathname === "/api/v1/token-history") {
      const kind = searchParams.get("kind");
      if (remoteV8MarketListings && kind === "listings") {
        if (completeListingHistoryFailure) {
          json = {
            error: "The complete Core-reconciled listing book is unavailable.",
            network: "livenet",
            ok: false,
          };
          status = 503;
        } else {
          const cursor = searchParams.get("cursor") ?? "";
          const tokenScope = searchParams.get("asset") ?? "";
          json = completeListingHistoryPage({
            allListings:
              tokenScope === POWB_TOKEN_ID || tokenScope === INCB_TOKEN_ID
                ? []
                : remoteV8Listings(),
            cursor,
          });
        }
      } else if (remoteV8MarketListings && kind === "market-log") {
        if (freshMarketLogFailure && searchParams.get("fresh") === "1") {
          json = {
            error: "The canonical ProofOfWork index is catching up.",
            network: "livenet",
            ok: false,
          };
          return route.fulfill({
            body: JSON.stringify(json),
            contentType: "application/json",
            status,
          });
        }
        const listings = remoteV8Listings();
        json = {
          indexedAt: NOW,
          items: listings.map((listing) => ({
            createdAt: listing.createdAt,
            kind: "listing",
            listing,
            txid: listing.listingId,
          })),
          network: "livenet",
          page: Number(searchParams.get("page") ?? 0),
          pageSize: Number(searchParams.get("limit") ?? listings.length),
          totalCount: listings.length,
        };
      } else {
        json = {
          indexedAt: NOW,
          items: [],
          network: "livenet",
          page: Number(searchParams.get("page") ?? 0),
          pageSize: Number(searchParams.get("limit") ?? 0),
          totalCount: 0,
        };
      }
    } else if (
      pathname === "/api/v1/token" ||
      pathname === "/api/v1/token-summary"
    ) {
      if (holdWalletBalanceReads && searchParams.get("wallet") === "1") await walletBalanceGate;
      if (
        freshWorkWalletFailure &&
        pathname === "/api/v1/token" &&
        searchParams.get("asset") === WORK_TOKEN_ID &&
        searchParams.get("fresh") === "1" &&
        searchParams.get("wallet") === "1"
      ) {
        json = {
          error: "Fresh wallet credit state is temporarily unavailable for WORK.",
          network: "livenet",
          ok: false,
        };
        status = 503;
      } else {
        json = authoritativeWorkState({ repairedV8Listing, pendingV8Listing });
        if (walletBalanceSubatoms && searchParams.get("wallet") === "1") {
          json.holders[0].balanceSubatoms = walletBalanceSubatoms;
          json.canonicalWorkCapacities[0].confirmedBalanceSubatoms = walletBalanceSubatoms;
          json.canonicalWorkCapacities[0].transferableBalanceSubatoms = (
            BigInt(walletBalanceSubatoms) - BigInt(json.canonicalWorkCapacities[0].reservedBalanceSubatoms)
          ).toString();
        }
      }
    } else if (
      pathname === "/api/v1/registry" ||
      pathname === "/api/v1/registry-summary"
    ) {
      json = registryState();
    } else if (pathname === "/api/v1/work-floor") {
      if (floorFailure) {
        json = { error: "WORK admission fixture unavailable" };
        status = 503;
      } else {
        if (holdInitialFloor && !initialFloorHeld) {
          initialFloorHeld = true;
          await initialFloorGate;
        }
        json = workFloor(mode);
      }
    } else if (pathname === "/api/v1/prices/btc-usd") {
      json = { USD: 100_000, usd: 100_000 };
    } else if (pathname.endsWith("/status")) {
      json = {
        blockHash: HASH,
        blockHeight: 960_000,
        confirmed: true,
        status: "confirmed",
      };
    }

    await route.fulfill({
      body: JSON.stringify(json),
      contentType: "application/json",
      status,
    });
  });

  return {
    releaseWalletBalanceReads: () => releaseWalletBalanceReads(),
    releaseInitialFloor: () => releaseInitialFloor(),
    requests,
  };
}

async function openConnectedCompose(page, route = "/") {
  await page.goto(route, { waitUntil: "domcontentloaded" });
  await page
    .locator(".onboarding-pane")
    .getByRole("button", { name: "Connect UniSat" })
    .click();
  await expect(page.locator(".topbar-wallet-button")).toContainText("1BPVvi1G");
  await page.locator(".compose-button:visible").first().click();
  await expect(page.getByRole("heading", { name: "New Message" })).toBeVisible();
  await expect(page.getByLabel("From")).toHaveValue(SENDER);
  await expect(page.getByLabel("WORK each")).toBeVisible();
}

for (const layout of ["focus", "desktop"]) for (const theme of ["light", "dark"]) {
  for (const viewport of composerViewports) {
    test(`composer alignment: Mail ${layout} ${theme} ${viewport.width}x${viewport.height}`, async ({ page }, testInfo) => {
      await page.setViewportSize(viewport);
      await composerAppearance(page, theme, layout);
      await installWallet(page);
      await installApiFixtures(page);
      await openConnectedCompose(page);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      const form = page.locator(".compose-pane");
      const proofs = form.getByLabel("Proofs each", { exact: true });
      const fee = form.getByLabel("Fee proofs/vB", { exact: true });
      const message = form.getByRole("textbox", { name: "Message", exact: true });
      await proofs.fill("123456789");
      await form.getByLabel("WORK each", { exact: true }).fill("0.1234567890123456");
      await message.fill("An unsent message with room to write.\nExact trailing spaces stay.  \n");
      await expectAlignedFields(proofs, fee, { equalWidths: true });
      expect((await message.boundingBox()).height).toBeGreaterThanOrEqual(180);
      await expectFeePresetsContained(form);
      await expectComposerContained(page, form, viewport);
      await form.getByRole("button", { name: "0.5 proofs/vB", exact: true }).click();
      await expect(fee).toHaveValue("0.5");
      await expect(proofs).toHaveValue("123456789");
      await expect(message).toHaveValue("An unsent message with room to write.\nExact trailing spaces stay.  \n");
      await form.locator(".compose-grid").first().scrollIntoViewIfNeeded();
      await page.screenshot({ path: testInfo.outputPath("mail-fields.png") });
      await message.scrollIntoViewIfNeeded();
      await expect(message).toBeInViewport();
      await page.screenshot({ path: testInfo.outputPath("mail-composer.png") });
      expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
    });
  }
}

async function openConnectedWallet(page) {
  await page.goto("/?wallet=1", { waitUntil: "domcontentloaded" });
  const connect = page
    .getByRole("button", { name: /Connect (UniSat|wallet)/u })
    .first();
  if (await connect.isVisible({ timeout: 1_000 }).catch(() => false)) {
    await connect.click();
  }
  await expect(page.locator(".topbar-wallet-button")).toContainText("1BPVvi1G");
  await expect(page.locator(".token-wallet-workspace")).toBeVisible();
}

// The wallet page reads write admission only when it is asked to.
async function openWalletList(page) {
  const form = page.locator("#wallet-list");
  await form.getByRole("button", { name: "Check WORK readiness", exact: true }).click();
  return form;
}

async function openConnectedInboxReply(page) {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page
    .locator(".onboarding-pane")
    .getByRole("button", { name: "Connect UniSat" })
    .click();
  await expect(page.locator(".topbar-wallet-button")).toContainText("1BPVvi1G");

  const confirmedMessage = page
    .locator(".message-row")
    .filter({ hasText: "Confirmed WORK reply fixture" });
  await expect(confirmedMessage).toBeVisible();
  await confirmedMessage.click();
  await expect(
    page.locator(".reader").getByRole("heading", {
      name: "Confirmed WORK reply fixture",
    }),
  ).toBeVisible();
  await page
    .locator(".reader")
    .getByRole("button", { exact: true, name: "Reply" })
    .click();

  await expect(page.getByRole("heading", { name: "Reply" })).toBeVisible();
  await expect(page.getByLabel("From")).toHaveValue(SENDER);
  await expect(
    page.getByRole("combobox", { exact: true, name: "To" }),
  ).toHaveValue(RECIPIENT);
  await expect(page.getByLabel("WORK each")).toBeVisible();
}

async function fillReadyMail(page, workAmount) {
  await page
    .getByRole("combobox", { exact: true, name: "To" })
    .fill(RECIPIENT);
  await page.getByLabel("Message").fill("Mail admission browser contract");
  await page.getByLabel("WORK each").fill(workAmount);
}

function opReturnPayloads(psbtHex) {
  const psbt = bitcoin.Psbt.fromHex(psbtHex, {
    network: bitcoin.networks.bitcoin,
  });
  return psbt.txOutputs.flatMap((output) => {
    const chunks = bitcoin.script.decompile(output.script);
    if (!chunks || chunks[0] !== bitcoin.opcodes.OP_RETURN) {
      return [];
    }
    return chunks.slice(1).flatMap((chunk) =>
      typeof chunk === "number" ? [] : [Buffer.from(chunk).toString("utf8")],
    );
  });
}

function rgbChannels(value) {
  const match = value.match(
    /^rgba?\(\s*([0-9.]+)[, ]+\s*([0-9.]+)[, ]+\s*([0-9.]+)/u,
  );
  if (!match) {
    throw new Error(`Unsupported computed color: ${value}`);
  }
  return match.slice(1, 4).map(Number);
}

function relativeLuminance(value) {
  const channels = rgbChannels(value).map((channel) => {
    const normalized = channel / 255;
    return normalized <= 0.04045
      ? normalized / 12.92
      : ((normalized + 0.055) / 1.055) ** 2.4;
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

async function expectReadableButton(locator, state) {
  await expect
    .poll(
      async () => {
        const styles = await locator.evaluate((element) => {
          const style = getComputedStyle(element);
          return {
            backgroundColor: style.backgroundColor,
            color: style.color,
          };
        });
        const foreground = relativeLuminance(styles.color);
        const background = relativeLuminance(styles.backgroundColor);
        return (
          (Math.max(foreground, background) + 0.05) /
          (Math.min(foreground, background) + 0.05)
        );
      },
      {
        message: `${state} Send must settle at 4.5:1 contrast or better`,
      },
    )
    .toBeGreaterThanOrEqual(4.5);
}

async function capturedPsbt(page) {
  await page.getByRole("dialog", { name: "Review mail transaction" }).getByRole("button", { name: "Continue to wallet" }).click();
  await expect
    .poll(() =>
      page.evaluate(() => window.__mailComposeFixture?.signCalls ?? 0),
    )
    .toBe(1);
  return page.evaluate(() => window.__mailComposeFixture.psbtHexes[0]);
}

test("Inbox WORK admission hydrates fresh authority and explains a paused send", async ({
  page,
}) => {
  await installWallet(page);
  const fixture = await installApiFixtures(page, {
    holdInitialFloor: true,
    inboxMessage: true,
    mode: "paused",
  });
  await openConnectedInboxReply(page);

  const send = page.locator(".mail-send-button");
  const recipient = page.getByRole("combobox", {
    exact: true,
    name: "To",
  });
  await recipient.fill("");
  await expect(send).toHaveAttribute("data-state", "disabled");
  await expect(send).toBeDisabled();
  await expectReadableButton(send, "disabled");
  const disabledBackground = await send.evaluate(
    (element) => getComputedStyle(element).backgroundColor,
  );
  await send.hover({ force: true });
  await expect
    .poll(() =>
      send.evaluate((element) => getComputedStyle(element).backgroundColor),
    )
    .toBe(disabledBackground);

  await recipient.fill(RECIPIENT);
  await page.getByLabel("Message").fill("Proofs-only mail stays independent.");
  await expect(send).toHaveAttribute("data-state", "ready");
  await expect(send).toBeEnabled();
  await expectReadableButton(send, "ready");

  const readyBackground = await send.evaluate(
    (element) => getComputedStyle(element).backgroundColor,
  );
  await send.hover();
  await expect
    .poll(() =>
      send.evaluate((element) => getComputedStyle(element).backgroundColor),
    )
    .not.toBe(readyBackground);
  await send.focus();
  await expect
    .poll(() =>
      send.evaluate((element) => {
        const style = getComputedStyle(element);
        return (
          element.matches(":focus-visible") &&
          (style.boxShadow !== "none" || style.outlineStyle !== "none")
        );
      }),
    )
    .toBe(true);

  await page.getByLabel("WORK each").fill("0.00000000000000001");
  await expect(page.locator("#compose-send-status")).toContainText(
    "up to 16 decimal places",
  );
  await expect(send).toBeDisabled();

  await page.getByLabel("WORK each").fill("0.00000001");
  await expect(page.locator("#compose-send-status")).toContainText(
    "Checking the current WORK transfer protocol",
  );
  await expect(send).toHaveAttribute("data-state", "disabled");

  fixture.releaseInitialFloor();
  await expect(page.locator("#compose-send-status")).toContainText(
    "work-amo-v8-writes-paused",
  );
  await expect(send).toBeDisabled();
  await expectReadableButton(send, "paused");

  await expect
    .poll(
      () =>
        fixture.requests.filter((requestUrl) => {
          const url = new URL(requestUrl);
          return (
            url.pathname === "/api/v1/work-floor" &&
            url.searchParams.get("fresh") === "1"
          );
        }).length,
    )
    .toBeGreaterThan(0);

  const freshWalletReads = fixture.requests.filter((requestUrl) => {
    const url = new URL(requestUrl);
    return (
      url.pathname === "/api/v1/token" &&
      url.searchParams.get("asset") === WORK_TOKEN_ID &&
      url.searchParams.get("address") === SENDER &&
      url.searchParams.get("fresh") === "1" &&
      url.searchParams.get("wallet") === "1"
    );
  });
  expect(freshWalletReads.length).toBeGreaterThan(0);
});

test("failed initial WORK admission becomes an explicit unavailable state", async ({
  page,
}) => {
  await installWallet(page);
  const fixture = await installApiFixtures(page, { floorFailure: true });
  await openConnectedCompose(page);
  await fillReadyMail(page, "0.00000001");

  const send = page.locator(".mail-send-button");
  await expect(page.locator("#compose-send-status")).toContainText(
    "Verified WORK transfer admission is unavailable",
  );
  await expect(send).toHaveAttribute("data-state", "disabled");
  await expect(send).toBeDisabled();
  await expectReadableButton(send, "unavailable");

  await expect
    .poll(
      () =>
        fixture.requests.filter((requestUrl) => {
          const url = new URL(requestUrl);
          return (
            url.pathname === "/api/v1/work-floor" &&
            url.searchParams.get("fresh") === "1"
          );
        }).length,
    )
    .toBeGreaterThan(0);
});

test("proofs-only mail fails closed when fresh WORK anchor proof is unavailable", async ({
  page,
}) => {
  await installWallet(page);
  const fixture = await installApiFixtures(page, {
    freshWorkWalletFailure: true,
  });
  await openConnectedCompose(page);
  await fillReadyMail(page, "0");

  const send = page.locator(".mail-send-button");
  await expect(send).toHaveAttribute("data-state", "ready");
  await send.click();
  await expect(page.getByRole("alert")).toContainText(
    "No transaction was created",
    { timeout: 30_000 },
  );
  await expect
    .poll(
      () =>
        page.evaluate(() => window.__mailComposeFixture?.signCalls ?? 0),
    )
    .toBe(0);
  expect(
    fixture.requests.some((requestUrl) => {
      const url = new URL(requestUrl);
      return (
        url.pathname === "/api/v1/token" &&
        url.searchParams.get("asset") === WORK_TOKEN_ID &&
        url.searchParams.get("fresh") === "1" &&
        url.searchParams.get("wallet") === "1"
      );
    }),
  ).toBe(true);
  expect(
    fixture.requests.some((requestUrl) => {
      const url = new URL(requestUrl);
      return (
        url.pathname === "/api/v1/token" &&
        url.searchParams.get("asset") === WORK_TOKEN_ID &&
        url.searchParams.get("fresh") !== "1" &&
        url.searchParams.get("wallet") === "1"
      );
    }),
  ).toBe(true);
});

test("wallet V8 AMO repair hides stale invalid rows and reserves spendable WORK", async ({
  page,
}) => {
  await installWallet(page);
  await installApiFixtures(page, { mode: "post-v8", repairedV8Listing: true });
  await openConnectedWallet(page);

  await expect(page.getByText("25,000 proofs AMO unit")).toBeVisible();
  await expect(
    page.getByText("0.0000000752009741 WORK · 25,000 frozen proofs"),
  ).toBeVisible();
  await expect(page.getByText("Attempted listing")).toHaveCount(0);
  await expect(page.getByText("Pre-V8 relic")).toHaveCount(0);
  await expect(page.getByRole("button", { exact: true, name: "Seal" })).toBeVisible();
  const balancesPanel = page
    .locator(".token-mint-panel")
    .filter({ hasText: "Balances" });
  await expect(
    balancesPanel.getByText("1.9999999247990259 WORK"),
  ).toBeVisible();
  await expect(balancesPanel.getByText("0.0000000752009741 reserved")).toBeVisible();
});

test("wallet V8 AMO seal can retry during exact-tip catch-up", async ({
  page,
}) => {
  await installWallet(page);
  await installApiFixtures(page, {
    mode: "precision-paused",
    repairedV8Listing: true,
  });
  await openConnectedWallet(page);

  const listing = page
    .locator(".token-list-item")
    .filter({ hasText: "25,000 proofs AMO unit" });
  await expect(listing).toBeVisible();
  await expect(
    listing.getByText("0.0000000752009741 WORK · 25,000 frozen proofs"),
  ).toBeVisible();
  await expect(listing.getByText("Pre-V8 relic")).toHaveCount(0);
  await expect(listing.getByText("Relic")).toHaveCount(0);
  const seal = listing.getByRole("button", { exact: true, name: "Seal" });
  await expect(seal).toBeVisible();
  await expect(seal).toBeEnabled();

  await seal.click();
  await expect(
    page
      .locator(".field-note.bad")
      .filter({ hasText: "work-amo-v8-precision-migration-not-ready" }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => window.__mailComposeFixture?.signCalls ?? 0),
    )
    .toBe(0);
});

for (const route of ["/?marketplace=1", "/?folder=marketplace"]) {
test(`AMO directory reads confirmed wallet balance from the account lane despite compact empty movement history: ${route}`, async ({ page }) => {
  await installWallet(page);
  const fixture = await installApiFixtures(page, {
    holdWalletBalanceReads: true,
    remoteV8MarketListings: true,
    walletBalanceSubatoms: "9999997003878536",
  });
  await page.goto(route, { waitUntil: "domcontentloaded" });
  await expect(page.locator(".marketplace-summary-read-state").first()).toHaveAttribute("data-state", "last-verified");
  const card = page.locator("article.token-market-row").filter({ has: page.getByText("WORK", { exact: true }) });
  await expect(card).toContainText("Your confirmed balance Loading WORK");
  await expect(card).not.toContainText("Your confirmed balance 0.0000000000000000 WORK");
  fixture.releaseWalletBalanceReads();
  await expect(card).toContainText("Your confirmed balance 0.9999997003878536 WORK");
  const tokenReads = fixture.requests.map((request) => new URL(request))
    .filter((url) => url.pathname === "/api/v1/token");
  expect(tokenReads.every((url) => url.searchParams.get("wallet") === "1" && url.searchParams.get("address") === SENDER)).toBe(true);
  expect(tokenReads.some((url) => url.searchParams.get("asset") === WORK_TOKEN_ID)).toBe(true);
  let releaseNextWallet;
  const nextWalletGate = new Promise((resolve) => { releaseNextWallet = resolve; });
  await page.route("**/api/v1/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.searchParams.get("wallet") !== "1" || url.searchParams.get("address") !== RECIPIENT) return route.fallback();
    await nextWalletGate;
    const next = authoritativeWorkState();
    next.holders[0].address = RECIPIENT;
    next.holders[0].balanceSubatoms = "2500000000000000";
    Object.assign(next.canonicalWorkCapacities[0], { address: RECIPIENT,
      confirmedBalanceSubatoms: "2500000000000000", transferableBalanceSubatoms: "2500000000000000" });
    return route.fulfill({ json: next });
  });
  await page.evaluate((next) => {
    window.unisat.getAccounts = async () => [next];
    window.__mailComposeFixture.emit("accountsChanged");
  }, RECIPIENT);
  await expect(card).toContainText("Your confirmed balance Loading WORK");
  await expect(card).not.toContainText("0.9999997003878536 WORK");
  releaseNextWallet();
  await expect(card).toContainText("Your confirmed balance 0.2500000000000000 WORK");
});
}

test("AMO directory uses the clean all-account fallback when the dedicated fresh capacity read fails", async ({ page }) => {
  await installWallet(page);
  await installApiFixtures(page, { freshWorkWalletFailure: true,
    remoteV8MarketListings: true, walletBalanceSubatoms: "9999997003878536" });
  await page.goto("/?marketplace=1", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".marketplace-summary-read-state").first()).toHaveAttribute("data-state", "last-verified");
  const card = page.locator("article.token-market-row").filter({ has: page.getByText("WORK", { exact: true }) });
  await expect(card).toContainText("Your confirmed balance 0.9999997003878536 WORK");
  await expect(card).not.toContainText("Your confirmed balance 0.0000000000000000 WORK");
});

test("AMO order book counts sealed and unsealed V8 listings with exact buyer arb", async ({
  page,
}) => {
  await installWallet(page);
  const fixture = await installApiFixtures(page, {
    freshMarketLogFailure: true,
    mode: "precision-paused",
    remoteV8MarketListings: true,
  });

  await page.goto(`/?marketplace=1&asset=${WORK_TOKEN_ID}`, {
    waitUntil: "domcontentloaded",
  });
  const amoUnits = page
    .locator(".token-market-card")
    .filter({ has: page.getByRole("heading", { name: "AMO Units" }) })
    .first();
  await expect(amoUnits).toBeVisible();
  await expect(amoUnits.getByText("No credit listings yet")).toHaveCount(0);
  // Complete counts and this visible page share an immutable server version;
  // wallet connection does not trigger a global listing hydration.
  await expect(page.locator(".marketplace-summary-read-state").first()).toHaveAttribute("data-state", "last-verified");
  await expect(amoUnits.getByRole("button", { name: "Load complete sale-ticket history" })).toHaveCount(0);
  await expect(
    amoUnits.getByRole("button", { name: "All 2" }),
  ).toContainText("2");
  await expect(
    amoUnits.getByRole("button", { exact: true, name: "Sealed 1" }),
  ).toContainText("1");
  await expect(
    amoUnits.getByRole("button", { exact: true, name: "Unsealed 1" }),
  ).toContainText("1");
  const amoRows = amoUnits.locator(".token-market-grid .token-market-row");
  await expect(amoRows.getByText("Sealed", { exact: true })).toHaveCount(1);
  await expect(
    amoRows.getByText("Waiting for seal", { exact: true }),
  ).toHaveCount(1);
  await expect(
    amoRows.filter({ hasText: "0.0000000752009741 WORK" }),
  ).toHaveCount(2);
  await expect(amoRows.getByTestId("work-buyer-arb")).toHaveText(
    "-24,999.9999999247990259 proofs",
  );
  await expect(amoUnits.getByText("Pending confirmation")).toHaveCount(0);
  await expect(amoUnits.getByText("Pre-V8 relic")).toHaveCount(0);
  await expect(amoRows).toHaveCount(2);
  await expect
    .poll(() =>
      fixture.requests.some((request) => {
        const url = new URL(request);
        return (
          url.pathname === "/api/v1/marketplace-browse" &&
          url.searchParams.get("includeSummary") === "0" &&
          url.searchParams.get("asset") === WORK_TOKEN_ID &&
          url.searchParams.get("limit") === "25" &&
          /^[0-9a-f]{64}$/u.test(url.searchParams.get("version") ?? "")
        );
      }),
    )
    .toBe(true);

  await page.getByRole("button", { name: "Refresh" }).first().click();
  await expect(
    amoUnits.getByRole("button", { name: "All 2" }),
  ).toContainText("2");
  await expect(
    amoUnits.getByRole("button", { exact: true, name: "Sealed 1" }),
  ).toContainText("1");
  await expect(
    amoUnits.getByRole("button", { exact: true, name: "Unsealed 1" }),
  ).toContainText("1");
  await expect(amoRows.getByTestId("work-buyer-arb")).toHaveText(
    "-24,999.9999999247990259 proofs",
  );
  await expect(amoUnits.getByText("Pre-V8 relic")).toHaveCount(0);
});

for (const scenario of [
  { name: "mismatched display summary checkpoint", options: { listingSummaryMismatch: true, mode: "precision-paused" } },
  { name: "unverified empty display inventory", options: { compactZeroListingSummary: true, completeListingHistoryFailure: true } },
]) {
  test(`AMO withholds inventory and offers retry for ${scenario.name}`, async ({ page }) => {
    const fixture = await installApiFixtures(page, { ...scenario.options, remoteV8MarketListings: true });
    await page.goto(`/?marketplace=1&asset=${WORK_TOKEN_ID}`, { waitUntil: "domcontentloaded" });
    const state = page.locator(".marketplace-summary-read-state").first();
    await expect(state).toHaveAttribute("data-state", "unavailable");
    await expect(page.getByRole("heading", { name: "AMO inventory unavailable" })).toBeVisible();
    await expect(page.locator(".marketplace-summary-gate")).toContainText("Totals and empty-book claims are withheld");
    await expect(page.getByText("No credit listings yet", { exact: true })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "AMO Units", exact: true })).toHaveCount(0);
    const countReads = () => fixture.requests.filter(request => new URL(request).pathname === "/api/v1/marketplace-browse").length;
    const before = countReads();
    await state.getByRole("button", { name: "Retry", exact: true }).click();
    await expect.poll(countReads).toBeGreaterThan(before);
    await expect(state).toHaveAttribute("data-state", "unavailable");
    await expect(page.getByRole("heading", { name: "AMO inventory unavailable" })).toBeVisible();
  });
}

test("standalone INCB clears its compact preview after filtering the exact global listing book", async ({
  page,
}) => {
  const fixture = await installApiFixtures(page, {
    remoteV8MarketListings: true,
  });

  await page.goto("/?inception=1", { waitUntil: "domcontentloaded" });
  const incbBook = page
    .locator(".token-market-card")
    .filter({ has: page.getByRole("heading", { name: "INCB Sale Tickets" }) })
    .first();
  await expect(incbBook).toBeVisible();
  await expect(incbBook.getByText(/Showing a verified AMO preview/u)).toBeVisible();
  await expect(
    incbBook.getByRole("heading", {
      name: "Complete INCB history not loaded",
    }),
  ).toBeVisible();
  expect(
    fixture.requests.some((request) => {
      const url = new URL(request);
      return url.pathname === "/api/v1/token-history" && url.searchParams.get("kind") === "listings";
    }),
  ).toBe(false);
  await incbBook
    .getByRole("button", { name: "Load complete INCB history" })
    .click();
  await expect(incbBook.getByText(/Showing a verified AMO preview/u)).toHaveCount(0);
  await expect(
    incbBook.getByRole("heading", { name: "No INCB sale tickets yet" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Refresh" }).first().click();
  await expect(page.locator(".desktop-route-status.status.good")).toContainText(
    "Inception Bond loaded.",
  );
  await expect(incbBook.getByText(/Showing a verified AMO preview/u)).toHaveCount(0);
  await expect(incbBook.getByRole("button", { name: "Load complete INCB history" })).toHaveCount(0);
});

test("standalone INCB stays idle with a labeled preview on scoped checkpoint and count mismatch", async ({
  page,
}) => {
  await installApiFixtures(page, {
    listingSummaryMismatch: true,
    remoteV8MarketListings: true,
  });

  await page.goto("/?inception=1", { waitUntil: "domcontentloaded" });
  const incbBook = page
    .locator(".token-market-card")
    .filter({ has: page.getByRole("heading", { name: "INCB Sale Tickets" }) })
    .first();
  await expect(incbBook).toBeVisible();
  await expect(
    incbBook.getByText(
      /0 INCB tickets visible; 1 total credit and bond tickets declared/u,
    ),
  ).toBeVisible();
  await expect(
    incbBook.getByRole("heading", {
      name: "Complete INCB history not loaded",
    }),
  ).toBeVisible();
  await incbBook
    .getByRole("button", { name: "Load complete INCB history" })
    .click();
  await expect(
    incbBook.locator(".listing-history-load-controls .field-note.bad"),
  ).toContainText("exact indexed summary snapshot");
  await expect(incbBook.getByText(/Showing a verified AMO preview/u)).toBeVisible();

  await page.getByRole("button", { name: "Refresh" }).first().click();
  await expect(page.locator(".desktop-route-status.status.idle")).toContainText(
    "Inception Bond summary loaded. The verified INCB preview is ready. Load complete Core-reconciled sale-ticket history when you need full search or inventory.",
  );
  await expect(page.locator(".desktop-route-status.status.good")).toHaveCount(0);
});

for (const viewport of [{ width: 320, height: 568 }, { width: 1440, height: 900 }]) {
  test(`Mail WORK batch reviews 78 To/CC recipients with one fee at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await installWallet(page); await installApiFixtures(page, { mailBatchMode: "ready" });
    await openConnectedCompose(page); await fillReadyMail(page, "0.0000000000000001");
    const recipients = [SENDER, WORK_REGISTRY, ...batchFixtureAddresses(76)];
    await page.getByRole("combobox", { name: "To", exact: true }).fill(recipients.slice(0, 40).join(", "));
    await page.getByRole("combobox", { name: "CC", exact: true }).fill([recipients[0], ...recipients.slice(40)].join(", "));
    await expect(page.getByText("WORK attachment: 546 proofs once for all recipients. Mail payments and the miner fee are separate.", { exact: true })).toBeVisible();
    await expect(page.locator(".mail-send-button")).toBeEnabled();
    await page.locator(".mail-send-button").click();
    const review = page.getByRole("dialog", { name: "Review mail transaction" });
    await expect(review.locator(".review-work")).toHaveCount(78);
    await expect(review.locator(".review-fields")).toContainText("0.0000000000000078 WORK");
    await expect(review.locator(".review-fields")).toContainText("546 proofs");
    expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
    expect(await review.evaluate(element => element.scrollWidth <= element.clientWidth + 2)).toBe(true);
    await review.getByRole("button", { name: "Continue to wallet" }).click();
    await expect.poll(() => page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(1);
    const hex = await page.evaluate(() => window.__mailComposeFixture.psbtHexes[0]);
    const psbt = bitcoin.Psbt.fromHex(hex), payloads = opReturnPayloads(hex);
    const batch = parseWorkMailBatchPayload(payloads.find(value => value.startsWith("pwt1:mailbatch1:")));
    expect(batch.recipients.map(row => row.recipientAddress)).toEqual(recipients);
    expect(batch.totalAmountSubatoms).toBe("78");
    expect(payloads.filter(value => value.startsWith("pwt1:send"))).toHaveLength(0);
    const pwmIndexes = psbt.txOutputs.flatMap((output, index) => output.script[0] === bitcoin.opcodes.OP_RETURN &&
      Buffer.from(bitcoin.script.decompile(output.script)[1]).toString().startsWith("pwm1:") ? [index] : []);
    const registry = psbt.txOutputs[Math.max(...pwmIndexes) + 1];
    expect(bitcoin.address.fromOutputScript(registry.script)).toBe(WORK_REGISTRY);
    expect(registry.value).toBe(546n);
    expect(psbt.data.inputs.every(input => input.sighashType === bitcoin.Transaction.SIGHASH_ALL)).toBe(true);
  });
}
test("Mail WORK batch preserves a one-recipient reply, subject and file envelope", async ({ page }) => {
  await installWallet(page); await installApiFixtures(page, { mailBatchMode: "ready", inboxMessage: true });
  await openConnectedInboxReply(page);
  await page.getByLabel("WORK each").fill("0.0000000000000001");
  await page.getByLabel("Message").fill("incb"); // A file/reply remains Mail, unlike a naked bond action.
  await page.locator('form.compose-pane input[type="file"]').setInputFiles({ name: "evidence.txt", mimeType: "text/plain", buffer: Buffer.from("Verified file fixture") });
  await expect(page.getByText("evidence.txt", { exact: true })).toBeVisible();
  await page.locator(".mail-send-button").click();
  const review = page.getByRole("dialog", { name: "Review mail transaction" });
  await expect(review.locator(".review-work")).toHaveCount(1);
  await expect(review.locator(".review-fields")).toContainText("546 proofs");
  await review.getByRole("button", { name: "Continue to wallet" }).click();
  await expect.poll(() => page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(1);
  const hex = await page.evaluate(() => window.__mailComposeFixture.psbtHexes[0]);
  const psbt = bitcoin.Psbt.fromHex(hex), tx = bitcoin.Transaction.fromBuffer(psbt.data.globalMap.unsignedTx.toBuffer());
  const vout = tx.outs.map(output => ({ scriptpubkey: Buffer.from(output.script).toString("hex"), value: output.value.toString() }));
  const protocolVout = vout.findIndex(output => Buffer.from(output.scriptpubkey, "hex").includes(Buffer.from("pwt1:mailbatch1:")));
  const validation = validateWorkMailBatchV1TransactionShape({ transaction: { txid: tx.getId(), hex: tx.toHex(), vout }, protocolVout, senderAddress: SENDER });
  expect(validation.valid, validation.reasonCode).toBe(true);
  expect(validation.parsed.recipientCount).toBe(1);
  expect(validation.mailEnvelope.kind).toBe("file");
  expect(opReturnPayloads(hex)).toContain(`pwm1:r:${"3".repeat(64)}`);
});

for (const mailBatchMode of ["inactive", "paused", "unavailable"]) {
  test(`Mail WORK ${mailBatchMode} never silently signs a 78-recipient legacy fallback`, async ({ page }) => {
    await installWallet(page); await installApiFixtures(page, { mailBatchMode });
    await openConnectedCompose(page); await fillReadyMail(page, "0.0000000000000001");
    await page.getByRole("combobox", { name: "To", exact: true }).fill(batchFixtureAddresses(78).join(", "));
    await expect(page.locator(".mail-send-button")).toBeDisabled();
    await expect(page.locator("#compose-send-status")).toContainText(mailBatchMode === "inactive" ? "at most 10" : mailBatchMode === "paused" ? "paused" : "unavailable");
    expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
    await page.getByLabel("WORK each").fill("0");
    await expect(page.locator(".mail-send-button")).toBeEnabled();
  });
}

test("pre-V8 mail prepares send2 once and exposes the busy state", async ({
  page,
}) => {
  await installWallet(page);
  await installApiFixtures(page, { mode: "pre-v8" });
  await openConnectedCompose(page);
  await fillReadyMail(page, "100.00000001");

  const send = page.locator(".mail-send-button");
  await expect(page.locator("#compose-send-status")).toContainText(
    "exceeds 100.0000000000000000 spendable WORK",
  );
  await expect(send).toBeDisabled();

  await page.getByLabel("WORK each").fill("0.00000001");
  await expect(send).toHaveAttribute("data-state", "ready");
  await page.locator("form.compose-pane").evaluate((form) => {
    form.requestSubmit();
    form.requestSubmit();
  });
  const psbtHex = await capturedPsbt(page);
  await expect(send).toHaveAttribute("data-state", "busy");
  await expect(send).toHaveAttribute("aria-busy", "true");
  await expect(send).toBeDisabled();
  await expect(send).toContainText("Sending");
  await expectReadableButton(send, "busy");

  await page.locator("form.compose-pane").evaluate((form) => {
    form.requestSubmit();
    form.requestSubmit();
  });
  await page.waitForTimeout(100);
  await expect
    .poll(() =>
      page.evaluate(() => window.__mailComposeFixture?.signCalls ?? 0),
    )
    .toBe(1);

  expect(opReturnPayloads(psbtHex)).toContain(
    `pwt1:send2:${WORK_TOKEN_ID}:1:${RECIPIENT}`,
  );
});

test("post-V8 mail prepares an exact one-subatom send3", async ({ page }) => {
  await installWallet(page);
  await installApiFixtures(page, { mode: "post-v8" });
  await openConnectedCompose(page);
  await fillReadyMail(page, "0.0000000000000001");

  const send = page.locator(".mail-send-button");
  await expect(send).toHaveAttribute("data-state", "ready");
  await send.click();
  const psbtHex = await capturedPsbt(page);

  expect(opReturnPayloads(psbtHex)).toContain(
    `pwt1:send3:${WORK_TOKEN_ID}:1:${RECIPIENT}`,
  );
  expect(
    opReturnPayloads(psbtHex).some((payload) =>
      payload.startsWith("pwt1:send2:"),
    ),
  ).toBe(false);
});

test("Mail reviews exact payments and WORK before any wallet invocation; cancel preserves draft and focus", async ({ page }) => {
  await installWallet(page);
  await installApiFixtures(page);
  await openConnectedCompose(page);
  await fillReadyMail(page, "0.1234567890123456");
  const send = page.locator(".mail-send-button");
  await send.click();
  const review = page.getByRole("dialog", { name: "Review mail transaction" });
  await expect(review).toBeVisible();
  await expect(review.locator(".review-work").getByText("0.1234567890123456 WORK", { exact: true })).toBeVisible();
  await expect(review.getByText(RECIPIENT, { exact: true }).first()).toBeVisible();
  await expect(review.locator(".review-fields").getByText("546 proofs", { exact: true })).toBeVisible();
  await expect(review.getByRole("button", { name: "Cancel", exact: true })).toBeFocused();
  expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
  await page.keyboard.press("Escape");
  await expect(review).toHaveCount(0);
  await expect(send).toBeFocused();
  await expect(send).toBeEnabled();
  await expect(page.getByLabel("Message")).toHaveValue("Mail admission browser contract");
  await expect(page.getByLabel("WORK each")).toHaveValue("0.1234567890123456");
  expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
});

test("Mail signing rejection retains draft and permits a newly prepared review", async ({ page }) => {
  await installWallet(page);
  await installApiFixtures(page);
  await openConnectedCompose(page);
  await fillReadyMail(page, "0");
  await page.evaluate(() => { window.unisat.signPsbt = async () => { window.__mailComposeFixture.signCalls++; throw new Error("User rejected request"); }; });
  await page.locator(".mail-send-button").click();
  await page.getByRole("dialog").getByRole("button", { name: "Continue to wallet" }).click();
  await expect(page.locator(".status-text").getByText("Signature rejected or canceled. Draft preserved; review again when ready.")).toBeVisible();
  await expect(page.getByLabel("Message")).toHaveValue("Mail admission browser contract");
  await expect(page.locator(".mail-send-button")).toBeEnabled();
  await page.locator(".mail-send-button").click();
  await expect(page.getByRole("dialog", { name: "Review mail transaction" })).toBeVisible();
  expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(1);
});

test("Wallet events invalidate an open Mail review without signing", async ({ page }) => {
  await installWallet(page);
  await installApiFixtures(page);
  await openConnectedCompose(page);
  await fillReadyMail(page, "0");
  await page.locator(".mail-send-button").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.evaluate(() => window.__mailComposeFixture.emit("accountsChanged"));
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
});

test("Changing a draft during preparation invalidates its signing review", async ({ page }) => {
  await installWallet(page); await installApiFixtures(page); await openConnectedCompose(page, "/?folder=inbox");
  await fillReadyMail(page, "0");
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  let waiting = false;
  await page.route(`**/api/v1/tx/${FUNDING_TXID}/hex*`, async route => {
    waiting = true; await gate;
    await route.fulfill({ contentType: "application/json", body: JSON.stringify({ hex: FUNDING_HEX }) });
  });
  await page.locator(".mail-send-button").click();
  await expect.poll(() => waiting).toBe(true);
  await page.getByLabel("Message").fill("Changed while preparing");
  release();
  await expect(page.locator(".status-text")).toContainText("Mail or wallet context changed");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
});

test("Mail stops before signing when a reviewed funding input is no longer available", async ({ page }) => {
  await installWallet(page); await installApiFixtures(page); await openConnectedCompose(page);
  await fillReadyMail(page, "0"); await page.locator(".mail-send-button").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.route(`**/api/v1/address/${SENDER}/utxo*`, route => route.fulfill({ contentType: "application/json", body: '[]' }));
  await page.getByRole("dialog").getByRole("button", { name: "Continue to wallet" }).click();
  await expect(page.locator(".status-text")).toContainText("Prepared funding changed or is unavailable");
  expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
  await expect(page.getByLabel("Message")).toHaveValue("Mail admission browser contract");
});

test("Mail review separates To and CC, exact WORK each, registry total, and file evidence", async ({ page }) => {
  await installWallet(page); await installApiFixtures(page); await openConnectedCompose(page);
  await fillReadyMail(page, "0.0000000000000001");
  await page.getByRole("combobox", { name: "CC", exact: true }).fill(WORK_REGISTRY);
  await page.locator('form.compose-pane input[type="file"]').setInputFiles({ name: "evidence.txt", mimeType: "text/plain", buffer: Buffer.from("Verified file fixture") });
  await expect(page.getByText("evidence.txt", { exact: true })).toBeVisible();
  await page.locator(".mail-send-button").click();
  const review = page.getByRole("dialog");
  await expect(review.locator(".review-work")).toHaveCount(2);
  await expect(review.locator(".review-work").first()).toContainText("0.0000000000000001 WORK");
  await expect(review.locator(".review-fields").getByText("1092 proofs", { exact: true })).toBeVisible();
  await expect(review.locator(".review-value-row").getByText("CC", { exact: true })).toBeVisible();
  await review.getByText("Inspect message and transaction evidence", { exact: true }).click();
  await expect(review.getByText(/File: evidence.txt · 21 bytes/)).toBeVisible();
  await expect(review.getByText(/SHA-256: [0-9a-f]{64}/)).toBeVisible();
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: {
    writeText: async text => { window.__copiedReview = text; },
  }}));
  await review.getByRole("button", { name: "Copy review evidence" }).click();
  const copied = await page.evaluate(() => JSON.parse(window.__copiedReview));
  expect(copied.recipients[0].work).toBe("0.0000000000000001");
  expect(copied.totalWork).toBe("0.0000000000000002");
  expect(copied.evidence.records.some(record => record.startsWith("pwt1:send3:"))).toBe(true);
  expect(copied.registry.proofs).toBe("1092");
  expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
});

test("Unknown Mail broadcast persists its txid and draft until a status check resolves it", async ({ page }) => {
  await installWallet(page); await installApiFixtures(page); await openConnectedCompose(page);
  await fillReadyMail(page, "0");
  await page.exposeFunction("fixtureFinalizeMail", hex => {
    const psbt = bitcoin.Psbt.fromHex(hex);
    // Structurally finalized fixture only; broadcast is intercepted and never reaches a node.
    for (let index = 0; index < psbt.inputCount; index++) psbt.updateInput(index, {
      finalScriptSig: bitcoin.script.compile([Buffer.alloc(72, 1), Buffer.alloc(33, 2)]),
    });
    return psbt.toHex();
  });
  await page.evaluate(() => { window.unisat.signPsbt = async hex => {
    window.__mailComposeFixture.signCalls++; return window.fixtureFinalizeMail(hex);
  }; });
  let broadcastCalls = 0;
  let resolved = false;
  await page.route("**/api/v1/broadcast/tx*", async route => {
    broadcastCalls++;
    await route.fulfill({ status: 400, contentType: "application/json", body: '{"error":"fixture result unavailable"}' });
  });
  await page.route("**/api/v1/tx/*/status*", async route => {
    if (route.request().url().includes(FUNDING_TXID)) return route.fulfill({ contentType: "application/json", body: '{"status":"confirmed","confirmed":true}' });
    await route.fulfill({ contentType: "application/json", body: JSON.stringify({ status: resolved ? "dropped" : "unknown" }) });
  });
  await page.locator(".mail-send-button").click();
  await page.getByRole("dialog").getByRole("button", { name: "Continue to wallet" }).click();
  await expect(page.locator(".status-text")).toContainText("Signed transaction outcome requires a status check");
  expect(broadcastCalls).toBe(1);
  await expect(page.locator(".mail-send-button")).toBeDisabled();
  await expect(page.getByLabel("Message")).toHaveValue("Mail admission browser contract");
  const records = await page.evaluate(() => JSON.parse(localStorage.getItem("proofofwork.sent.v5")));
  expect(records).toHaveLength(1); expect(records[0].status).toBe("unknown"); expect(records[0].txid).toMatch(/^[0-9a-f]{64}$/);
  resolved = true;
  await page.locator(".list-toolbar").getByRole("button", { name: "Refresh", exact: true }).click();
  await page.locator(".compose-button").first().click();
  await fillReadyMail(page, "0");
  await expect(page.locator(".mail-send-button")).toBeEnabled();
  const checked = await page.evaluate(() => JSON.parse(localStorage.getItem("proofofwork.sent.v5")));
  expect(checked[0].status).toBe("dropped"); expect(broadcastCalls).toBe(1);
});

for (const viewport of [{ width: 320, height: 568 }, { width: 320, height: 180 }, { width: 768, height: 512 }, { width: 1440, height: 360 }]) {
  test(`Mail review reflows and keeps controls reachable at ${viewport.width}×${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await installWallet(page); await installApiFixtures(page); await openConnectedCompose(page);
    await fillReadyMail(page, "0.1234567890123456");
    await page.locator(".mail-send-button").click();
    const review = page.getByRole("dialog");
    await expect(review).toBeVisible();

    const geometry = await review.evaluate(element => ({ width: element.getBoundingClientRect().width, client: element.clientWidth, scroll: element.scrollWidth }));
    expect(geometry.width).toBeLessThanOrEqual(viewport.width);
    expect(geometry.scroll).toBeLessThanOrEqual(geometry.client + 1);
    const approve = review.getByRole("button", { name: "Continue to wallet" });
    await approve.scrollIntoViewIfNeeded();
    await expect(approve).toBeInViewport();
    const target = await approve.boundingBox();
    expect(target.height).toBeGreaterThanOrEqual(44); expect(target.width).toBeGreaterThanOrEqual(44);
    if (viewport.width === 320) await page.screenshot({ path: "/tmp/pow-batch-two-mail-review-320.png" });
    await review.getByRole("button", { name: "Back to compose" }).click();
    expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
  });
}


test("wallet keeps remaining WORK and a second listing available while the first V8 intent is pending", async ({ page }) => {
  await installWallet(page);
  await installApiFixtures(page, { pendingV8Listing: true });
  await openConnectedWallet(page);
  const form = await openWalletList(page);
  await expect(form.getByText("75,000.0000000000000000 WORK", { exact: true })).toBeVisible();
  await expect(form.getByRole("button", { name: "Create 25,000 proofs AMO intent" })).toBeEnabled();
  for (const face of ["250,000", "2,500,000"]) {
    await form.getByRole("button", { name: `${face} proofs`, exact: true }).click();
    await expect(form.getByRole("button", { name: `Create ${face} proofs AMO intent` })).toBeDisabled();
    await expect(form.getByText(`New ${face}-proof listings are waiting for verified declaration, index and live admission.`)).toBeVisible();
  }
  await form.getByRole("button", { name: "25,000 proofs", exact: true }).click();
  await expect(form.getByRole("button", { name: "Create 25,000 proofs AMO intent" })).toBeEnabled();
  await expect(page.getByText(/Additional WORK spending stays paused/)).toHaveCount(0);
  expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
});

test("Computer Wallet preserves remaining WORK with a pending V8 listing", async ({ page }) => {
  await installWallet(page);
  await installMarketPublicKey(page);
  await installApiFixtures(page, { pendingV8Listing: true, mode: "expanded", walletBalanceSubatoms: "10000000000000000000000" });
  await openBatchWalletSurface(page, "computer");
  const form = await openWalletList(page);
  await expect(form.getByText("975,000.0000000000000000 WORK", { exact: true })).toBeVisible();
  await expect(form.getByRole("button", { name: "Create 25,000 proofs AMO intent" })).toBeEnabled();
  await form.getByRole("button", { name: "250,000 proofs", exact: true }).click();
  await form.getByRole("button", { name: "Create 250,000 proofs AMO intent" }).click();
  const review = page.getByRole("dialog", { name: "Review marketplace listing intent" });
  await expect(review).toBeVisible();
  const payments = review.getByRole("listitem");
  await expect(payments.filter({ hasText: "Listing registry fee" })).toContainText("546 proofs");
  await expect(payments.filter({ hasText: "Seller-controlled ticket locked" })).toContainText("546 proofs");
  const liquidity = payments.filter({ hasText: "Liquidity fee" });
  await expect(liquidity).toContainText("1GrrXUmBftWhGCF7XfVUQENY8Js6vUiueR");
  await expect(liquidity).toContainText("5460 proofs");
  await expect(review.getByText("Miner fee", { exact: true })).toBeVisible();
  await review.getByRole("button", { name: "Back to task" }).click();
  expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
});

for (const [mode, open, closed] of [["expanded", "250,000", "2,500,000"], ["expanded-v2", "2,500,000", "250,000"]]) {
  test(`wallet opens the ${open}-proof List while the ${closed}-proof List stays closed`, async ({ page }) => {
    await installWallet(page);
    await installApiFixtures(page, { mode, walletBalanceSubatoms: "30000000000000000000000" });
    await openConnectedWallet(page);
    const form = await openWalletList(page);
    await form.getByRole("button", { name: `${open} proofs`, exact: true }).click();
    await expect(form.getByRole("button", { name: `Create ${open} proofs AMO intent` })).toBeEnabled();
    await expect(form.getByText(/waiting for verified declaration/)).toHaveCount(0);
    await form.getByRole("button", { name: `${closed} proofs`, exact: true }).click();
    await expect(form.getByRole("button", { name: `Create ${closed} proofs AMO intent` })).toBeDisabled();
    await expect(form.getByText(`New ${closed}-proof listings are waiting for verified declaration, index and live admission.`)).toBeVisible();
  });
}

test("the 2,500,000-proof List shows both liquidity fees and hands the wallet exactly what was reviewed", async ({ page }) => {
  await installWallet(page);
  await installMarketPublicKey(page);
  await installApiFixtures(page, { mode: "expanded-v2", walletBalanceSubatoms: "30000000000000000000000" });
  await openConnectedWallet(page);
  const form = await openWalletList(page);
  const total = form.locator(".id-launch-stats > div").filter({ hasText: "Total before miner fee" });
  await expect(form.getByRole("button", { name: "Create 25,000 proofs AMO intent" })).toBeEnabled();
  await expect(form.getByText(/Liquidity fee/)).toHaveCount(0);
  await expect(total).toHaveCount(0);
  await form.getByRole("button", { name: "2,500,000 proofs", exact: true }).click();
  const fees = [
    ["Liquidity fee for the 2,500,000-proof book", "15uuUe7ZUgHKxEKp2KSXTkSGJr6yoGNvhs", 54_600],
    ["Liquidity fee for the 250,000-proof book", "1GrrXUmBftWhGCF7XfVUQENY8Js6vUiueR", 5_460],
  ];
  for (const [label, address, proofs] of fees) {
    const row = form.locator(".id-launch-stats > div").filter({ hasText: label });
    await expect(row).toContainText(`${proofs.toLocaleString("en-US")} proofs`);
    await expect(row).toContainText(address);
  }
  await expect(total).toContainText("61,152 proofs");
  await form.getByRole("button", { name: "Create 2,500,000 proofs AMO intent" }).click();
  const review = page.getByRole("dialog", { name: "Review marketplace listing intent" });
  await expect(review).toBeVisible();
  for (const [label, address, proofs] of fees) {
    const payment = review.getByRole("listitem").filter({ hasText: label });
    await expect(payment).toHaveCount(1);
    await expect(payment).toContainText(address);
    await expect(payment).toContainText(`${proofs} proofs`);
  }
  await expect(review.getByText(/Confirmed registry, liquidity and miner fees are not refunded\./)).toBeVisible();
  expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
  await review.getByRole("button", { name: "Continue to wallet" }).click();
  await expect.poll(() => page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(1);
  const signed = await page.evaluate(() => window.__mailComposeFixture.psbtHexes[0]);
  const outputs = bitcoin.Psbt.fromHex(signed, { network: bitcoin.networks.bitcoin }).txOutputs;
  expect(outputs.slice(0, 5).map(({ address, value }) => [address, Number(value)])).toEqual([
    [WORK_REGISTRY, 546], [undefined, 0], [SENDER, 546], ...fees.map(([, address, proofs]) => [address, proofs]),
  ]);
  expect(outputs).toHaveLength(6);
  expect(outputs[5].address).toBe(SENDER);
  const [payload] = opReturnPayloads(signed);
  expect(JSON.parse(Buffer.from(payload.split(":").at(-1), "base64url").toString("utf8")).unitFaceProofs).toBe(2_500_000);
});

for (const width of [320, 360, 430]) {
  test(`the List form keeps three proof faces, both liquidity fees and the review contained at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await installWallet(page);
    await installMarketPublicKey(page);
    await installApiFixtures(page, { mode: "expanded-v2", walletBalanceSubatoms: "30000000000000000000000" });
    await openConnectedWallet(page);
    const form = await openWalletList(page);
    const faces = form.locator(".work-amo-face-selector button");
    await expect(faces).toHaveText(["25,000 proofs", "250,000 proofs", "2,500,000 proofs"]);
    await faces.last().click();
    const submit = form.getByRole("button", { name: "Create 2,500,000 proofs AMO intent" });
    await expect(submit).toBeEnabled();
    const layout = await form.evaluate(element => {
      const box = node => node.getBoundingClientRect();
      const buttons = [...element.querySelectorAll(".work-amo-face-selector button, form > button.primary")];
      const outside = [...element.querySelectorAll(".work-amo-face-selector button, form > button.primary, form > button.primary span, .id-launch-stats > div, .id-launch-stats :is(strong, code)")]
        .filter(node => box(node).left < box(node.parentElement).left - 1 || box(node).right > box(node.parentElement).right + 1);
      return { buttons: buttons.length, small: buttons.filter(node => box(node).height < 44 || box(node).width < 44).length,
        clipped: buttons.filter(node => node.scrollWidth > node.clientWidth + 1).map(node => node.textContent),
        outside: outside.map(node => node.textContent), overflow: document.documentElement.scrollWidth - innerWidth };
    });
    expect(layout).toEqual({ buttons: 4, small: 0, clipped: [], outside: [], overflow: 0 });
    await submit.click();
    const review = page.getByRole("dialog", { name: "Review marketplace listing intent" });
    const fee = review.getByRole("listitem").filter({ hasText: "15uuUe7ZUgHKxEKp2KSXTkSGJr6yoGNvhs" });
    await fee.scrollIntoViewIfNeeded();
    await expect(fee).toBeInViewport();
    expect(await review.evaluate(element => element.scrollWidth <= element.clientWidth + 2)).toBe(true);
    await review.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(review).toHaveCount(0);
    expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
  });
}

for (const rate of ["0.35", "0.45", "0.12345678"]) {
  test(`AMO listing submits custom fee ${rate} and shares it with seal controls`, async ({ page }) => {
    await installWallet(page);
    await installApiFixtures(page, { pendingV8Listing: true });
    await openConnectedWallet(page);
    const form = await openWalletList(page);
    const fee = form.locator("form").getByLabel("Fee proofs/vB");
    await fee.fill(rate);
    expect(await fee.evaluate(el => el.checkValidity())).toBe(true);
    await expect(form.getByLabel("Fee proofs/vB").last()).toHaveValue(rate);
    await form.locator("form").evaluate(el => {
      el.addEventListener("submit", event => {
        event.preventDefault();
        event.stopImmediatePropagation();
        el.dataset.testSubmitted = "true";
      }, { capture: true });
    });
    await form.getByRole("button", { name: "Create 25,000 proofs AMO intent" }).click();
    await expect(form.locator("form")).toHaveAttribute("data-test-submitted", "true");
    await fee.fill("0.123456789");
    expect(await fee.evaluate(el => el.checkValidity())).toBe(false);
  });
}


test("A miner fee with a decimal comma keeps its value, typed or pasted", async ({ page }) => {
  await serveNameForSale(page, false);
  await openConnected(page, "/?marketplace=1");
  await page.getByLabel("AMO asset tabs").getByRole("button", { name: /^IDs/u }).click();
  await page.getByRole("button", { name: "Select Listing", exact: true }).click();
  const fee = page.locator("form.id-action-form").getByLabel("Fee proofs/vB", { exact: true });
  for (const [typed, shown] of [["0,15", "0.15"], [",5", ".5"], ["1.", "1."], ["1,5", "1.5"]]) {
    await fee.fill("");
    await fee.pressSequentially(typed);
    await expect(fee).toHaveValue(shown);
    expect(await fee.evaluate(field => field.checkValidity())).toBe(true);
  }
  await expect(fee).toHaveAttribute("inputmode", "decimal");
  // Inside a number the cursor stays where it was.
  await fee.fill("15");
  await fee.press("ArrowLeft");
  await fee.pressSequentially(",2");
  await expect(fee).toHaveValue("1.25");
  // What is not a plain number stays as typed and is refused. It never becomes another number.
  for (const [unusable, shown] of [["1.500,5", "1.500.5"], ["1e3", "1e3"], ["1 5", "1 5"], ["-1", "-1"], ["0,05", "0.05"], ["", ""]]) {
    await fee.fill(unusable);
    await expect(fee).toHaveValue(shown);
    expect(await fee.evaluate(field => field.validationMessage)).toBe("Choose a miner fee of at least 0.1 proofs/vB with up to 8 decimal places.");
  }
  await fee.focus();
  await page.evaluate(() => document.execCommand("insertText", false, "1,5"));
  await expect(fee).toHaveValue("1.5");
  await page.getByRole("button", { name: "Buy Listing On-Chain", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("selected rate 1.5 proofs/vB");
});

test("The ID page opens its advanced options when their miner fee cannot be used", async ({ page }) => {
  const form = await openActionRegistration(page);
  const review = page.getByRole("dialog"), options = form.locator("details.id-advanced");
  await review.getByRole("button", { name: "Back to task" }).click();
  await options.locator("summary").click();
  const fee = options.getByLabel("Fee proofs/vB", { exact: true });
  await fee.fill("2 sat/vB");
  await options.locator("summary").click();
  await expect(fee).toBeHidden();
  await form.locator("button[type=submit]").click();
  await expect(fee).toBeVisible();
  await expect(fee).toBeFocused();
  await expect(review).toHaveCount(0);
  await fee.fill("2");
  await form.locator("button[type=submit]").click();
  await expect(review).toContainText("selected rate 2 proofs/vB");
  expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
});

test("The split fee of the wallet's funding lanes takes a decimal comma", async ({ page }) => {
  await installWallet(page); await installApiFixtures(page);
  await openConnected(page, "/?folder=wallet");
  await page.getByText("Transfer funding lanes", { exact: true }).click();
  const fee = page.getByLabel("Split fee proofs/vB", { exact: true });
  await fee.fill("");
  await fee.pressSequentially("0,5");
  await expect(fee).toHaveValue("0.5");
  await expect(page.getByLabel("Transfer split fee presets", { exact: true }).getByRole("button", { name: "0.5 proofs/vB", exact: true })).toHaveAttribute("aria-pressed", "true");
});

for (const route of ["/?marketplace=1", "/?folder=marketplace"]) {
  test(`DNS AMO loads independently and never reports an unverified empty registry: ${route}`, async ({ page }) => {
    await installApiFixtures(page);
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    let dnsReads = 0;
    let dnsFailed = true;
    let dnsMalformed = false;
    await page.route("**/api/v1/dns*", async request => {
      dnsReads++;
      await gate;
      await request.fulfill({ status: dnsFailed ? 503 : 200, contentType: "application/json",
        body: JSON.stringify(dnsFailed ? {error:"DNS temporarily unavailable"} : dnsMalformed ? {records:[],listings:[]} : {
          records: [], listings: [], pendingEvents: [], activity: [], sales: [],
          coverage: {complete:true}, checkpointHash: HASH, indexedThroughBlock:960220, indexedAt:NOW,
        }) });
    });
    await page.goto(route);
    const tabs = page.getByLabel("AMO asset tabs");
    await tabs.getByRole("button", { name: /^DNS/ }).click();
    await expect(page.getByRole("heading", { name: "DNS loading", exact: true })).toBeVisible();
    await expect(tabs.getByRole("button", { name: /^DNS/ })).toContainText("—");
    await expect(page.getByText("No confirmed DNS records found yet.", {exact:true})).toHaveCount(0);
    expect(dnsReads).toBeGreaterThan(0);
    release();
    await expect(page.getByRole("heading", { name: "DNS unavailable", exact: true })).toBeVisible();
    await expect(page.getByText("No confirmed DNS records found yet.", {exact:true})).toHaveCount(0);
    dnsFailed = false;
    dnsMalformed = true;
    await page.getByRole("button", {name:"Refresh DNS",exact:true}).click();
    await expect(page.getByRole("heading", { name: "DNS unavailable", exact: true })).toBeVisible();
    await expect(page.getByText("No confirmed DNS records found yet.", {exact:true})).toHaveCount(0);
    dnsMalformed = false;
    await page.getByRole("button", {name:"Refresh DNS",exact:true}).click();
    await expect(page.getByText("No confirmed DNS records found yet.", {exact:true})).toBeVisible();
    await expect(tabs.getByRole("button", {name:/^DNS/})).toContainText("0");
  });
}

async function openActionRegistration(page, dns = false, receiver = RECIPIENT) {
  await installWallet(page); await installApiFixtures(page);
  await page.route("**/api/v1/ids/*", route => route.fulfill({ contentType: "application/json", body: JSON.stringify(registryState()) }));
  await page.route("**/api/v1/dns**", route => route.fulfill({ contentType: "application/json", body: JSON.stringify(registryState()) }));
  await page.goto(dns ? '/?dns-launch=1' : '/?id-launch=1');
  const connect = page.getByRole('button', { name: /Connect (UniSat|wallet)/ }).first();
  if (await connect.isVisible({ timeout: 1000 }).catch(() => false)) await connect.click();
  await expect(page.locator('.topbar-wallet-button')).toContainText('1BPVvi1G', { timeout: 40_000 });
  const form = page.locator(dns ? '#dns-register' : '#id-register');
  await form.getByPlaceholder(dns ? 'alice' : 'user', { exact: true }).fill('reviewfixture');
  await form.getByLabel(dns ? 'Resolves to' : 'Receive address', { exact: true }).fill(receiver);
  await form.locator('button[type=submit]').click();
  return form;
}
for (const dns of [false, true]) {
  test(`Action review: ${dns ? 'DNS' : 'ID'} registration preserves task on cancel and rejected signing`, async ({ page }) => {
    const form = await openActionRegistration(page, dns);
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible(); await expect(dialog).toContainText('1000 proofs');
    await expect(dialog).toContainText(RECIPIENT);
    expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
    await page.keyboard.press('Escape');
    await expect(form.getByPlaceholder(dns ? 'alice' : 'user', { exact: true })).toHaveValue('reviewfixture');
    await page.evaluate(() => { window.unisat.signPsbt = async () => { window.__mailComposeFixture.signCalls++; throw new Error('User rejected signing'); }; });
    await form.locator('button[type=submit]').click();
    await dialog.getByRole('button', { name: 'Continue to wallet' }).click();
    await expect(page.locator('.status-text')).toContainText('User rejected signing');
    await expect(form.getByPlaceholder(dns ? 'alice' : 'user', { exact: true })).toHaveValue('reviewfixture');
    expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(1);
  });
}

test('Action recovery retains unknown broadcast across reload and releases retry only on explicit dropped evidence', async ({ page }) => {
  const form = await openActionRegistration(page);
  await page.exposeFunction('fixtureFinalizeAction', hex => {
    const psbt = bitcoin.Psbt.fromHex(hex);
    for (let index = 0; index < psbt.inputCount; index++) psbt.updateInput(index, { finalScriptSig: bitcoin.script.compile([Buffer.alloc(72, 1), Buffer.alloc(33, 2)]) });
    return psbt.toHex();
  });
  await page.evaluate(() => { window.unisat.signPsbt = async hex => { window.__mailComposeFixture.signCalls++; return window.fixtureFinalizeAction(hex); }; });
  let broadcastCalls = 0; let state = 'unknown';
  await page.route('**/api/v1/broadcast/tx*', async route => { broadcastCalls++; await route.fulfill({ status: 400, contentType: 'application/json', body: '{"error":"fixture unavailable"}' }); });
  await page.route('**/api/v1/tx/*/status*', async route => {
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ status: route.request().url().includes(FUNDING_TXID) ? 'confirmed' : state }) });
  });
  await page.getByRole('dialog').getByRole('button', { name: 'Continue to wallet' }).click();
  await expect(page.getByRole('region', { name: 'Transaction recovery' })).toContainText('Broadcast outcome unknown');
  await expect(form.getByPlaceholder('user', { exact: true })).toHaveValue('reviewfixture');
  await form.locator('button[type=submit]').click();
  await expect(page.locator('.status-text')).toContainText('earlier transaction');
  expect(broadcastCalls).toBe(1);
  await page.reload();
  const connect = page.getByRole('button', { name: /Connect (UniSat|wallet)/ }).first();
  if (await connect.isVisible({ timeout: 1000 }).catch(() => false)) await connect.click();
  await expect(page.locator('.topbar-wallet-button')).toContainText('1BPVvi1G');
  await expect(page.getByRole('region', { name: 'Transaction recovery' })).toContainText('reviewfixture');
  await revealActionRecovery(page);
  await page.getByRole('button', { name: 'Check transaction status' }).click();
  await expect(page.getByRole('region', { name: 'Transaction recovery' })).toContainText('Broadcast outcome unknown');
  state = 'dropped'; await page.getByRole('button', { name: 'Check transaction status' }).click();
  await expect(page.getByRole('region', { name: 'Transaction recovery' })).toContainText('Dropped transaction');
  await page.locator('.action-recovery-history > summary').click();
  await page.getByRole('button', { name: 'Restore task fields' }).click();
  await expect(page.locator('#id-register').getByPlaceholder('user', { exact: true })).toHaveValue('reviewfixture');
  expect(broadcastCalls).toBe(1);
});

const ACTION_RECOVERY_STORAGE_KEY = "proofofwork-action-receipts-v1";

function actionRecoveryReceipt(txid, overrides = {}) {
  return {
    address: SENDER,
    createdAt: NOW,
    fields: [["Listing transaction", txid], ["Asset", "WORK"]],
    key: `marketplace:${txid}`,
    network: "livenet",
    status: "pending",
    title: "Review marketplace seal publication",
    txid,
    ...overrides,
  };
}

async function seedActionRecovery(page, receipts) {
  await page.addInitScript(({ key, receipts }) => {
    // Reload must exercise persisted status changes, not reinstall the seed.
    if (localStorage.getItem(key) === null) {
      localStorage.setItem(key, JSON.stringify(receipts));
    }
  }, { key: ACTION_RECOVERY_STORAGE_KEY, receipts });
}

async function savedActionRecovery(page) {
  return page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? "[]"), ACTION_RECOVERY_STORAGE_KEY);
}

async function revealActionRecovery(page) {
  const region = page.getByRole("region", { name: "Transaction recovery" });
  const disclosure = region.locator(".action-recovery-disclosure");
  if (await disclosure.getAttribute("open") === null) {
    await disclosure.locator(":scope > summary").click();
  }
  return region;
}

for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
  test(`Action recovery: Wallet keeps compact recovery below its header and retains resolved history at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await installWallet(page);
    await installApiFixtures(page);
    const pending = actionRecoveryReceipt("a".repeat(64));
    const confirmed = actionRecoveryReceipt("b".repeat(64), { status: "confirmed" });
    const dropped = actionRecoveryReceipt("c".repeat(64), { status: "dropped" });
    const foreign = actionRecoveryReceipt("d".repeat(64), { address: RECIPIENT });
    const statusChecks = [];
    await seedActionRecovery(page, [pending, confirmed, dropped, foreign]);
    await page.route(`**/api/v1/tx/${pending.txid}/status*`, async route => {
      statusChecks.push(route.request().url());
      await route.fulfill({ contentType: "application/json", body: JSON.stringify({ status: "pending" }) });
    });
    await openConnectedWallet(page);
    await expect.poll(() => statusChecks.length).toBeGreaterThan(0);
    const region = page.getByRole("region", { name: "Transaction recovery" });
    await expect(region).toBeVisible();
    await expect(region.locator(".action-recovery-disclosure > summary")).toContainText("1 unresolved");
    await expect(region.locator(".action-recovery-disclosure")).not.toHaveAttribute("open", "");
    await expect(region.getByText(pending.txid, { exact: true }).first()).not.toBeVisible();
    const headerBox = await page.locator(".app-header-stack").boundingBox();
    const recoveryBox = await region.boundingBox();
    expect(recoveryBox.y).toBeGreaterThanOrEqual(headerBox.y + headerBox.height - 1);
    expect(await page.locator(".app-header-stack").evaluate(node => getComputedStyle(node).position)).toBe("sticky");
    expect(await page.locator(".app-header-stack + .action-recovery-panel + .app-status-row").evaluate(node => getComputedStyle(node).position)).toBe("sticky");
    expect(recoveryBox.height).toBeLessThan(160);
    expect(recoveryBox.x).toBeGreaterThanOrEqual(0);
    expect(recoveryBox.x + recoveryBox.width).toBeLessThanOrEqual(viewport.width + 1);

    await revealActionRecovery(page);
    await expect(region.getByText(pending.txid, { exact: true }).first()).toBeVisible();
    const history = region.locator(".action-recovery-history");
    await expect(history.locator(":scope > summary")).toHaveText("Resolved transaction history (2)");
    await expect(history).not.toHaveAttribute("open", "");
    await expect(history.getByText(confirmed.txid, { exact: true }).first()).not.toBeVisible();
    await expect(history.getByText(dropped.txid, { exact: true }).first()).not.toBeVisible();
    await history.locator(":scope > summary").click();
    await expect(history.getByText(confirmed.txid, { exact: true }).first()).toBeVisible();
    await expect(history.getByText(dropped.txid, { exact: true }).first()).toBeVisible();
    await expect(history).toContainText("Confirmed transaction");
    await expect(history).toContainText("Dropped transaction");
    await expect(region.getByText(foreign.txid, { exact: true })).toHaveCount(0);
    expect(await savedActionRecovery(page)).toEqual([pending, confirmed, dropped, foreign]);
    expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
  });
}

test("Action recovery: short Computer viewports keep recovery, header and status in document flow", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await installWallet(page);
  await installApiFixtures(page);
  const receipt = actionRecoveryReceipt("5".repeat(64));
  await seedActionRecovery(page, [receipt]);
  await page.route(`**/api/v1/tx/${receipt.txid}/status*`, route => route.fulfill({ contentType: "application/json", body: '{"status":"pending"}' }));
  await page.goto("/?folder=wallet");
  const connect = page.getByRole("button", { name: "Connect UniSat", exact: true }).first();
  if (await connect.isVisible({ timeout: 1000 }).catch(() => false)) await connect.click();
  await expect(page.locator(".topbar-wallet-button")).toContainText("1BPVvi1G");
  const region = page.getByRole("region", { name: "Transaction recovery" });
  await expect(region).toBeVisible();
  expect(await page.locator(".mail-app > .app-header-stack").evaluate(node => getComputedStyle(node).position)).toBe("static");
  expect(await page.locator(".mail-app > .app-header-stack + .action-recovery-panel + .app-status-row").evaluate(node => getComputedStyle(node).position)).toBe("static");
  const headerBox = await page.locator(".mail-app > .app-header-stack").boundingBox();
  const recoveryBox = await region.boundingBox();
  expect(recoveryBox.y).toBeGreaterThanOrEqual(headerBox.y + headerBox.height - 1);
  await revealActionRecovery(page);
  await expect(region.getByText(receipt.txid, { exact: true }).first()).toBeVisible();
  expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
});

test("Action recovery: checks every receipt beyond ten with two requests and coalesces Refresh", async ({ page }) => {
  await installWallet(page);
  await installApiFixtures(page);
  const unresolved = Array.from({ length: 12 }, (_, index) => actionRecoveryReceipt((index + 32).toString(16).padStart(64, "0"), {
    status: index % 2 ? "unknown" : "pending",
  }));
  const historical = [
    actionRecoveryReceipt("3".repeat(64), { status: "confirmed" }),
    actionRecoveryReceipt("4".repeat(64), { status: "dropped" }),
  ];
  const foreign = actionRecoveryReceipt("2".repeat(64), { address: RECIPIENT });
  const receipts = [...unresolved, ...historical, foreign];
  const targetTxids = new Set(unresolved.map(receipt => receipt.txid));
  let releaseStatus;
  const statusGate = new Promise(resolve => { releaseStatus = resolve; });
  const calls = [];
  let active = 0;
  let maximumActive = 0;
  await seedActionRecovery(page, receipts);
  await page.route("**/api/v1/tx/*/status*", async route => {
    const txid = new URL(route.request().url()).pathname.split("/")[4];
    if (!targetTxids.has(txid)) return route.fallback();
    calls.push(txid);
    active++;
    maximumActive = Math.max(maximumActive, active);
    await statusGate;
    await route.fulfill({ contentType: "application/json", body: '{"status":"confirmed"}' });
    active--;
  });
  await openConnectedWallet(page);
  await expect.poll(() => calls.length).toBe(2);
  const region = await revealActionRecovery(page);
  await expect(region.locator(".action-recovery-disclosure > summary")).toContainText("12 unresolved");
  await expect(region.locator(".action-recovery-content > .review-recovery")).toHaveCount(12);
  await page.locator(".topbar-refresh-button").click();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  expect(calls).toHaveLength(2);
  await expect(region).toHaveAttribute("aria-busy", "true");
  releaseStatus();
  await expect.poll(async () => (await savedActionRecovery(page)).filter(receipt => targetTxids.has(receipt.txid) && receipt.status === "confirmed").length).toBe(12);
  await expect(region).toHaveAttribute("aria-busy", "false");
  expect(calls).toHaveLength(12);
  expect(new Set(calls)).toEqual(targetTxids);
  expect(maximumActive).toBe(2);
  await expect(region.locator(".action-recovery-history > summary")).toHaveText("Resolved transaction history (14)");
  const saved = await savedActionRecovery(page);
  expect(saved).toHaveLength(receipts.length);
  for (const receipt of receipts) {
    expect(saved.find(item => item.txid === receipt.txid)).toEqual(targetTxids.has(receipt.txid) ? { ...receipt, status: "confirmed" } : receipt);
  }
  expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
});

test("Action recovery: entry automatically reconciles pending receipts into retained confirmed history", async ({ page }) => {
  await installWallet(page);
  await installApiFixtures(page);
  const receipt = actionRecoveryReceipt("e".repeat(64));
  let statusChecks = 0;
  await seedActionRecovery(page, [receipt]);
  await page.route(`**/api/v1/tx/${receipt.txid}/status*`, async route => {
    statusChecks++;
    await route.fulfill({ contentType: "application/json", body: JSON.stringify({ status: "confirmed" }) });
  });
  await openConnectedWallet(page);
  await expect.poll(async () => (await savedActionRecovery(page))[0]?.status).toBe("confirmed");
  expect(statusChecks).toBeGreaterThan(0);
  const region = await revealActionRecovery(page);
  await expect(region.locator(".action-recovery-disclosure > summary")).toContainText("0 unresolved");
  const history = region.locator(".action-recovery-history");
  await expect(history.locator(":scope > summary")).toHaveText("Resolved transaction history (1)");
  await expect(history.getByText(receipt.txid, { exact: true }).first()).not.toBeVisible();
  await history.locator(":scope > summary").click();
  await expect(history.getByText(receipt.txid, { exact: true }).first()).toBeVisible();
  await expect(history).toContainText("Confirmed transaction");
  expect(await savedActionRecovery(page)).toEqual([{ ...receipt, status: "confirmed" }]);
  expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
});

test("Action recovery: Wallet Refresh reconciles unresolved receipts without opening recovery or signing", async ({ page }) => {
  await installWallet(page);
  await installApiFixtures(page);
  const receipt = actionRecoveryReceipt("f".repeat(64));
  let status = "pending";
  let statusChecks = 0;
  await seedActionRecovery(page, [receipt]);
  await page.route(`**/api/v1/tx/${receipt.txid}/status*`, async route => {
    statusChecks++;
    await route.fulfill({ contentType: "application/json", body: JSON.stringify({ status }) });
  });
  await openConnectedWallet(page);
  await expect.poll(() => statusChecks).toBeGreaterThan(0);
  const region = page.getByRole("region", { name: "Transaction recovery" });
  await expect(region.locator(".action-recovery-disclosure > summary")).toContainText("1 unresolved");
  await expect(region.locator(".action-recovery-disclosure")).not.toHaveAttribute("open", "");
  const initialChecks = statusChecks;
  status = "confirmed";
  await page.locator(".topbar-refresh-button").click();
  await expect.poll(async () => (await savedActionRecovery(page))[0]?.status).toBe("confirmed");
  expect(statusChecks).toBeGreaterThan(initialChecks);
  await expect(region.locator(".action-recovery-disclosure > summary")).toContainText("0 unresolved");
  await expect(region.locator(".action-recovery-disclosure")).not.toHaveAttribute("open", "");
  await page.reload();
  await expect(page.getByRole("region", { name: "Transaction recovery" })).toContainText("Resolved transaction history (1)");
  expect(await savedActionRecovery(page)).toEqual([{ ...receipt, status: "confirmed" }]);
  expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
});

test("Action recovery: a late status response cannot update receipts after the wallet disconnects", async ({ page }) => {
  await installWallet(page);
  await installApiFixtures(page);
  const receipt = actionRecoveryReceipt("6".repeat(64));
  let statusStarted = false;
  let statusFinished = false;
  let releaseStatus;
  const statusGate = new Promise(resolve => { releaseStatus = resolve; });
  await seedActionRecovery(page, [receipt]);
  await page.route(`**/api/v1/tx/${receipt.txid}/status*`, async route => {
    statusStarted = true;
    await statusGate;
    await route.fulfill({ contentType: "application/json", body: '{"status":"confirmed"}' }).catch(() => {});
    statusFinished = true;
  });
  await openConnectedWallet(page);
  await expect.poll(() => statusStarted).toBe(true);
  await page.getByRole("button", { name: "Disconnect UniSat", exact: true }).click();
  await expect(page.locator(".topbar-wallet-button")).toContainText("Connect UniSat");
  releaseStatus();
  await expect.poll(() => statusFinished).toBe(true);
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await expect(page.getByRole("region", { name: "Transaction recovery" })).toHaveCount(0);
  expect(await savedActionRecovery(page)).toEqual([receipt]);
  expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
});

for (const status of ["unknown", "pending"]) {
  test(`Action recovery: unavailable status retains ${status} receipt and duplicate signing protection`, async ({ page }) => {
    await installWallet(page);
    await installApiFixtures(page);
    const receipt = actionRecoveryReceipt(status === "unknown" ? "7".repeat(64) : "8".repeat(64), {
      fields: [["ID", "reviewfixture"], ["Mail receiver", RECIPIENT]],
      key: "registerId:reviewfixture",
      status,
      title: "Review ID registration",
    });
    let statusChecks = 0;
    let broadcasts = 0;
    await seedActionRecovery(page, [receipt]);
    await page.route("**/api/v1/ids/*", route => route.fulfill({ contentType: "application/json", body: JSON.stringify(registryState()) }));
    await page.route(`**/api/v1/tx/${receipt.txid}/status*`, async route => {
      statusChecks++;
      await route.fulfill({ status: 503, contentType: "application/json", body: '{"error":"Recovery status temporarily unavailable"}' });
    });
    await page.route("**/api/v1/broadcast/tx*", async route => {
      broadcasts++;
      await route.fulfill({ status: 400, contentType: "application/json", body: '{"error":"Unexpected fixture broadcast"}' });
    });
    await page.goto("/?id-launch=1");
    const connect = page.getByRole("button", { name: "Connect UniSat", exact: true }).first();
    if (await connect.isVisible({ timeout: 1000 }).catch(() => false)) await connect.click();
    await expect(page.locator(".topbar-wallet-button")).toContainText("1BPVvi1G");
    await expect.poll(() => statusChecks).toBeGreaterThan(0);
    const initialChecks = statusChecks;
    await page.locator(".topbar-refresh-button").click();
    await expect.poll(() => statusChecks).toBeGreaterThan(initialChecks);
    expect(await savedActionRecovery(page)).toEqual([receipt]);
    const region = await revealActionRecovery(page);
    await expect(region.locator(".action-recovery-disclosure > summary")).toContainText("1 unresolved");
    await expect(region).toContainText(status === "unknown" ? "Broadcast outcome unknown" : "Pending confirmation");
    const form = page.locator("#id-register");
    await form.getByPlaceholder("user", { exact: true }).fill("reviewfixture");
    await form.getByLabel("Receive address", { exact: true }).fill(RECIPIENT);
    await form.locator("button[type=submit]").click();
    await expect(page.locator(".status-text")).toContainText("earlier transaction");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
    expect(broadcasts).toBe(0);
    expect(await savedActionRecovery(page)).toEqual([receipt]);
  });
}

for (const transfer of [false, true]) {
  test(`Action review: Computer ID ${transfer ? 'ownership transfer' : 'receiver update'} retains destinations on rejection`, async ({ page }) => {
    await installWallet(page); await installApiFixtures(page);
    const record = { id: 'ownedfixture', ownerAddress: SENDER, receiveAddress: SENDER, confirmed: true, network: 'livenet', txid: HASH, amountSats: 1000, createdAt: NOW };
    const state = { ...registryState(), records: [record], record };
    await page.route('**/api/v1/registry*', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify(state) }));
    await page.route('**/api/v1/ids/*', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify(state) }));
    await page.goto('/');
    await page.locator('.onboarding-pane').getByRole('button', { name: 'Connect UniSat' }).click();
    await page.locator('.sidebar').getByRole('button', { name: /^IDs/ }).click();
    const label = transfer ? 'New owner address or ID' : 'New receive address or ID';
    await page.getByLabel(label, { exact: true }).fill(RECIPIENT);
    await page.evaluate(() => { window.unisat.signPsbt = async () => { window.__mailComposeFixture.signCalls++; throw new Error('User rejected signing'); }; });
    await page.getByRole('button', { name: transfer ? 'Transfer ID' : 'Update Receiver', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('546 proofs'); await expect(dialog).toContainText(RECIPIENT);
    await dialog.getByRole('button', { name: 'Continue to wallet' }).click();
    await expect(page.locator('.status-text')).toContainText('User rejected signing');
    await expect(page.getByLabel(label, { exact: true })).toHaveValue(RECIPIENT);
  });
}
for (const computer of [false, true]) {
  test(`Action review: ${computer ? 'Computer' : 'standalone'} Wallet preserves exact Q16 WORK and cancels safely`, async ({ page }) => {
    await installWallet(page); await installApiFixtures(page);
    if (computer) {
      await page.goto('/'); await page.locator('.onboarding-pane').getByRole('button', { name: 'Connect UniSat' }).click();
      await page.locator('.sidebar').getByRole('button', { name: /^Wallet/ }).click();
    } else await openConnectedWallet(page);
    const form = page.locator('#wallet-send');
    await form.getByLabel('Amount', { exact: true }).fill('0.0000000000000001');
    await form.getByLabel('Recipient address', { exact: true }).fill(RECIPIENT);
    await form.getByRole('button', { name: 'Transfer credit', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('0.0000000000000001 WORK'); await expect(dialog).toContainText('546 proofs');
    await dialog.getByRole('button', { name: 'Back to task' }).click();
    await expect(form.getByLabel('Amount', { exact: true })).toHaveValue('0.0000000000000001');
    expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
  });
}

test('Action review fails closed on unavailable fresh registry and wallet context changes', async ({ page }) => {
  const form = await openActionRegistration(page);
  await page.route('**/api/v1/ids/*', route => route.fulfill({ contentType: 'application/json', body: '{}' }));
  await page.getByRole('dialog').getByRole('button', { name: 'Continue to wallet' }).click();
  await expect(page.locator('.status-text')).toContainText('registry evidence is incomplete');
  expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
  await page.unroute('**/api/v1/ids/*');
  await page.route('**/api/v1/ids/*', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify(registryState()) }));
  await form.locator('button[type=submit]').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.evaluate(() => window.__mailComposeFixture.emit('accountsChanged'));
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
});
for (const viewport of [{ width: 320, height: 180 }, { width: 768, height: 512 }, { width: 1440, height: 360 }]) {
  test(`Action review remains keyboard reachable at ${viewport.width}×${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport); const form = await openActionRegistration(page);
    const dialog = page.getByRole('dialog'); await expect(dialog).toBeVisible();
    const cancel = dialog.getByRole('button', { name: 'Cancel', exact: true });
    await expect(cancel).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    const approve = dialog.getByRole('button', { name: 'Continue to wallet' });
    await expect(approve).toBeFocused(); await expect(approve).toBeInViewport();
    expect((await approve.boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: `/tmp/pow-batch4a-review-${viewport.width}x${viewport.height}.png` });
    await page.keyboard.press('Escape');
    await expect(form.getByPlaceholder('user', { exact: true })).toHaveValue('reviewfixture');
    expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
  });
}

test('Action recovery storage failure prevents broadcast after fixture signing', async ({ page }) => {
  await openActionRegistration(page);
  await page.exposeFunction('fixtureFinalizeStorageAction', hex => {
    const psbt = bitcoin.Psbt.fromHex(hex);
    for (let index = 0; index < psbt.inputCount; index++) psbt.updateInput(index, { finalScriptSig: bitcoin.script.compile([Buffer.alloc(72, 1), Buffer.alloc(33, 2)]) });
    return psbt.toHex();
  });
  await page.evaluate(() => {
    window.unisat.signPsbt = async hex => window.fixtureFinalizeStorageAction(hex);
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) { if (key === 'proofofwork-action-receipts-v1') throw new Error('Recovery storage unavailable'); return original.call(this, key, value); };
  });
  let calls = 0; await page.route('**/api/v1/broadcast/tx*', async route => { calls++; await route.abort(); });
  await page.getByRole('dialog').getByRole('button', { name: 'Continue to wallet' }).click();
  await expect(page.locator('.status-text')).toContainText('Recovery storage unavailable');
  expect(calls).toBe(0);
  await expect(page.locator('#id-register').getByPlaceholder('user', { exact: true })).toHaveValue('reviewfixture');
});

test('Action review rechecks confirmed funding before requesting a signature', async ({ page }) => {
  await openActionRegistration(page);
  // Remove funding only after the first review has captured it.
  const approve = page.getByRole('dialog').getByRole('button', { name: 'Continue to wallet' });
  await expect(approve).toBeVisible();
  await page.route(`**/api/v1/address/${SENDER}/utxo*`, route => route.fulfill({ contentType: 'application/json', body: '[]' }));
  await approve.click();
  await expect(page.locator('.status-text')).toContainText('Prepared funding changed');
  expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
});

async function openWalletWithBonds(page, amount) {
  await installWallet(page); await installApiFixtures(page);
  const token = { ...workTokenDefinition(), ticker: 'POWB', tokenId: POWB_TOKEN_ID, txid: POWB_TOKEN_ID, decimals: 0, uncapped: true, maxSupply: null, mintAmount: '1', registryAddress: RECIPIENT };
  const state = { ...authoritativeWorkState(), tokens: [token], holders: [{ address: SENDER, ticker: 'POWB', tokenId: POWB_TOKEN_ID, balance: amount, pendingDelta: '0' }], hasMore: false, collectionHasMore: { tokens: false }, totalCounts: { tokens: 1 } };
  await page.route('**/api/v1/token?**', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify(state) }));
  await page.route('**/api/v1/token-summary?**', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify(state) }));
  await openConnectedWallet(page);
}

test('Action review retains exact whole bond quantity beyond Number precision', async ({ page }) => {
  const amount = '9007199254740993';
  await openWalletWithBonds(page, amount);
  const form = page.locator('#wallet-send');
  await form.getByRole('combobox', { name: 'Credit', exact: true }).selectOption(POWB_TOKEN_ID);
  await form.getByLabel('Amount', { exact: true }).fill(amount);
  await form.getByLabel('Recipient address', { exact: true }).fill(RECIPIENT);
  await form.getByRole('button', { name: 'Transfer credit', exact: true }).click();
  const dialog = page.getByRole('dialog'); await expect(dialog).toContainText(amount + ' POWB');
  await page.evaluate(() => { window.unisat.signPsbt = async () => { window.__mailComposeFixture.signCalls++; throw new Error('User rejected signing'); }; });
  await dialog.getByRole('button', { name: 'Continue to wallet' }).click();
  await expect(page.locator('.status-text')).toContainText('User rejected signing');
  await expect(form.getByLabel('Amount', { exact: true })).toHaveValue(amount);
});

test("A credit listing takes only a whole price of at least 1 proof", async ({ page }) => {
  await openWalletWithBonds(page, "5");
  await page.locator("#wallet-send").getByRole("combobox", { name: "Credit", exact: true }).selectOption(POWB_TOKEN_ID);
  const form = page.locator("#wallet-list");
  await form.getByLabel("Amount", { exact: true }).fill("5");
  await expectWholePrices(form.getByLabel("Hard price proofs", { exact: true }),
    form.getByRole("button", { name: "Create POWB hard-price listing", exact: true }));
});

test('Action review checks funding again after signing and prevents an obsolete broadcast', async ({ page }) => {
  await openActionRegistration(page);
  let fundingAvailable = true;
  await page.route(`**/api/v1/address/${SENDER}/utxo*`, route => route.fulfill({ contentType: 'application/json', body: JSON.stringify(fundingAvailable ? [{ txid: FUNDING_TXID, vout: 0, value: 100000, status: { confirmed: true } }] : []) }));
  await page.exposeFunction('fixtureFinalizeStaleAction', hex => {
    fundingAvailable = false;
    const psbt = bitcoin.Psbt.fromHex(hex);
    for (let index = 0; index < psbt.inputCount; index++) psbt.updateInput(index, { finalScriptSig: bitcoin.script.compile([Buffer.alloc(72, 1), Buffer.alloc(33, 2)]) });
    return psbt.toHex();
  });
  await page.evaluate(() => { window.unisat.signPsbt = async hex => { window.__mailComposeFixture.signCalls++; return window.fixtureFinalizeStaleAction(hex); }; });
  let calls = 0; await page.route('**/api/v1/broadcast/tx*', async route => { calls++; await route.abort(); });
  await page.getByRole('dialog').getByRole('button', { name: 'Continue to wallet' }).click();
  await expect(page.locator('.status-text')).toContainText('Prepared funding changed');
  expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(1);
  expect(calls).toBe(0);
});

for (const [ticker, id, surface] of [['POWB', POWB_TOKEN_ID, 'infinity'], ['INCB', INCB_TOKEN_ID, 'inception']]) {
  for (const computer of [false, true]) for (const viewport of [
    { width: 320, height: 180 }, { width: 768, height: 512 },
    { width: 1280, height: 720 },
  ]) {
    test(`Action review: ${computer ? 'Computer' : 'standalone'} ${ticker} transfer opens before signing at ${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await installWallet(page); await installApiFixtures(page);
      const token = { ...workTokenDefinition(), ticker, tokenId: id, txid: id, decimals: 0, uncapped: true, maxSupply: null, mintAmount: '1', registryAddress: RECIPIENT };
      const state = { ...authoritativeWorkState(), tokens: [token], holders: [{ address: SENDER, ticker, tokenId: id, balance: '100', pendingDelta: '0' }], hasMore: false, collectionHasMore: { tokens: false }, totalCounts: { tokens: 1 } };
      await page.route('**/api/v1/token?**', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify(state) }));
      await page.route('**/api/v1/token-summary?**', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify(state) }));
      await page.goto(computer ? `/?folder=${surface}` : `/?${surface}=1`);
      const connect = page.getByRole('button', { name: /Connect (UniSat|wallet)/ }).first();
      if (await connect.isVisible({ timeout: 1000 }).catch(() => false)) await connect.click();
      await expect(page.locator('.topbar-wallet-button')).toContainText('1BPVvi1G');
      const form = page.locator('#wallet-send');
      await form.getByLabel('Amount', { exact: true }).fill('2');
      await form.getByLabel('Recipient address', { exact: true }).fill(RECIPIENT);
      const submit = form.locator('button[type=submit]').first();
      await submit.click();
      const bounds = await submit.boundingBox();
      expect(bounds.height).toBeGreaterThanOrEqual(44);
      expect(bounds.width).toBeGreaterThanOrEqual(44);
      await expect(page.getByRole('dialog')).toContainText('2 ' + ticker);
      await page.getByRole('dialog').getByRole('button', { name: 'Back to task' }).click();
      await submit.focus();
      await page.keyboard.press('Enter');
      await expect(page.getByRole('dialog')).toContainText('2 ' + ticker);
      await page.getByRole('dialog').getByRole('button', { name: 'Back to task' }).click();
      expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
    });
  }
}

const MARKET_PUBLIC_KEY = '02777b8fd3dc524694c52f2b505d14eacf289430f42b5785c48b7cb4948db8499b';
async function installMarketPublicKey(page) {
  await page.addInitScript(key => { window.unisat.getPublicKey = async () => key; }, MARKET_PUBLIC_KEY);
}
for (const computer of [false, true]) for (const dns of [false, true]) {
  test(`Marketplace review: ${computer ? 'Computer' : 'standalone AMO'} ${dns ? 'DNS' : 'ID'} listing cancels and retains rejected terms`, async ({ page }) => {
    test.setTimeout(25000);
    await installWallet(page); await installMarketPublicKey(page);
    const record = {id:'ownedfixture', ownerAddress:SENDER, receiveAddress:SENDER, confirmed:true, network:'livenet', txid:HASH, amountSats:1000, createdAt:NOW};
    const state = {...registryState(), records:[record], record, coverage:{complete:true}, indexedThroughBlock:960220, checkpointHash:HASH};
    await installApiFixtures(page, {marketRegistryState:state,remoteV8MarketListings:true});
    for (const path of ['**/api/v1/registry*', '**/api/v1/ids/*', '**/api/v1/dns*','**/api/v1/dns/**']) await page.route(path, route => route.fulfill({contentType:'application/json', body:JSON.stringify(state)}));
    await page.goto(computer ? '/?folder=marketplace' : '/?marketplace=1');
    const connect = page.getByRole('button',{name:/Connect (UniSat|wallet)/}).first();
    if (await connect.isVisible({timeout:1000}).catch(()=>false)) await connect.click();
    await expect(page.locator('.topbar-wallet-button')).toContainText('1BPVvi1G');
    await page.getByLabel('AMO asset tabs').getByRole('button',{name:dns ? /^DNS/ : /^IDs/}).click();
    await page.getByLabel('Seller price proofs',{exact:true}).fill('12345');
    await page.getByRole('button',{name:'Publish On-Chain',exact:true}).click();
    const review = page.getByRole('dialog');
    await expect(review).toContainText('12345 proofs'); await expect(review).toContainText('Seller-controlled ticket locked');
    await expect(review).toContainText('546 proofs');
    expect(await page.evaluate(()=>window.__mailComposeFixture.signCalls)).toBe(0);
    await review.getByRole('button',{name:'Back to task'}).click();
    await expect(page.getByLabel('Seller price proofs',{exact:true})).toHaveValue('12345');
    await page.evaluate(()=>{window.unisat.signPsbt=async()=>{window.__mailComposeFixture.signCalls++;throw new Error('User rejected marketplace signing');};});
    await page.getByRole('button',{name:'Publish On-Chain',exact:true}).click();
    await review.getByRole('button',{name:'Continue to wallet'}).click();
    await expect(page.getByText('User rejected marketplace signing',{exact:true}).first()).toBeVisible();
    await expect(page.getByLabel('Seller price proofs',{exact:true})).toHaveValue('12345');
    expect(await page.evaluate(()=>window.__mailComposeFixture.signCalls)).toBe(1);
  });
}
for(const viewport of [{width:320,height:180},{width:768,height:512}]) {
  test(`Marketplace review: WORK intent is estimated and keyboard reachable at ${viewport.width}×${viewport.height}`,async({page})=>{
    await page.setViewportSize(viewport); await installWallet(page); await installMarketPublicKey(page); await installApiFixtures(page,{pendingV8Listing:true});
    await openConnectedWallet(page);
    await (await openWalletList(page)).getByRole('button',{name:'Create 25,000 proofs AMO intent'}).click();
    const review=page.getByRole('dialog'); await expect(review).toContainText('Derived and frozen only at confirmation');
    await expect(review).toContainText('25000 proofs'); await expect(review).toContainText('Seller-controlled ticket locked');
    expect(await page.evaluate(()=>window.__mailComposeFixture.signCalls)).toBe(0);
    for (let i=0;i<6;i++) await page.keyboard.press('Tab');
    expect(await review.evaluate(el=>el.contains(document.activeElement))).toBe(true);
    await page.screenshot({path:`/tmp/pow-batch4b-work-${viewport.width}x${viewport.height}.png`});
    await page.keyboard.press('Escape'); await expect(review).toHaveCount(0);
  });
}

async function openMarketWorkTicket(page, {computer=false, sealed=false, seller=SENDER, market=false}={}) {
  await installWallet(page); await installApiFixtures(page,{repairedV8Listing:true});
  const sellerPublicKey = seller === SENDER ? MARKET_PUBLIC_KEY : "0279be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798";
  if (seller !== SENDER) seller = bitcoin.payments.p2pkh({pubkey:Buffer.from(sellerPublicKey,"hex")}).address;
  const tx=new bitcoin.Transaction(); tx.addInput(Buffer.alloc(32,7),0);
  tx.addOutput(bitcoin.address.toOutputScript(WORK_REGISTRY),546n);
  tx.addOutput(bitcoin.payments.embed({data:[Buffer.from('fixture listing')]}).output,0n);
  tx.addOutput(bitcoin.address.toOutputScript(seller),546n);
  const listing=v8AmoListing({listingId:tx.getId(),sealed,sellerAddress:seller});
  listing.saleAuthorization.sellerPublicKey=sellerPublicKey;
  listing.saleAuthorization.anchorScriptPubKey=Buffer.from(bitcoin.address.toOutputScript(seller)).toString('hex');
  if(sealed) listing.saleAuthorization.anchorSignature=Buffer.from(bitcoin.script.signature.encode(Buffer.alloc(64,1),131)).toString('hex');
  listing.displayEvidence.fullDetailPath=`/api/v1/token-history?kind=listings&projection=full&q=${listing.listingId}&listingId=${listing.listingId}`;
  const state=authoritativeWorkState({repairedV8Listing:true}); state.listings=[listing];state.invalidEvents=[];
  Object.assign(state,{indexedAt:NOW,snapshotId:LISTING_SNAPSHOT_ID,totalCounts:{listings:1}});
  state.canonicalWorkCapacities[0].reservations=[{amountSubatoms:listing.amountSubatoms,listingId:listing.listingId}];
  for(const path of ['**/api/v1/token?**','**/api/v1/token-summary?**']) await page.route(path,route=>route.fulfill({contentType:'application/json',body:JSON.stringify(state)}));
  await page.route(`**/api/v1/tx/${listing.listingId}/hex*`,route=>route.fulfill({contentType:'application/json',body:JSON.stringify({hex:tx.toHex()})}));
  await page.route(`**/api/v1/tx/${listing.listingId}/outspend/2*`,route=>route.fulfill({contentType:'application/json',body:'{"spent":false}'}));
  await page.route('**/api/v1/marketplace-summary**',route=>route.fulfill({contentType:'application/json',body:JSON.stringify({indexedAt:NOW,network:'livenet',registry:registryState(),summaryOnly:true,token:state,workFloor:workFloor()})}));
  const browse = createAmoBrowseFixture({ indexedAt: NOW, network: 'livenet', registry: registryState(),
    summaryOnly: true, token: state, workFloor: workFloor() });
  await page.route('**/api/v1/marketplace-browse**', async route =>
    route.fulfill({ json: await browse(new URL(route.request().url())) }));
  await page.route('**/api/v1/token-history?**',async route=>{
    const url=new URL(route.request().url());
    if(url.searchParams.get('kind')!=='listings') return route.fallback();
    await route.fulfill({contentType:'application/json',body:JSON.stringify(completeListingHistoryPage({allListings:[listing]}))});
  });
  if(market){await page.goto(computer?'/?folder=marketplace':'/?marketplace=1');const connect=page.getByRole('button',{name:/Connect (UniSat|wallet)/}).first();if(await connect.isVisible({timeout:1000}).catch(()=>false))await connect.click();await page.getByLabel('AMO asset tabs').getByRole('button',{name:/^Credits/}).click();}
  else if(computer){await page.goto('/');await page.locator('.onboarding-pane').getByRole('button',{name:'Connect UniSat'}).click();await page.locator('.sidebar').getByRole('button',{name:/^Wallet/}).click();}
  else await openConnectedWallet(page);
  return {listing,state};
}
for(const computer of [false,true]){
  test(`Marketplace review: ${computer?'Computer':'standalone Wallet'} seller seal explains reusable signature and cancels before wallet`,async({page})=>{
    await openMarketWorkTicket(page,{computer});
    const row=page.locator('.token-list-item').filter({hasText:'25,000 proofs AMO unit'});
    await row.getByRole('button',{name:'Seal',exact:true}).click();
    const review=page.getByRole('dialog');await expect(review).toContainText('0.0000000752009741 WORK');
    await expect(review).toContainText('25546 proofs');await expect(review).toContainText('ANYONECANPAY');
    await expect(review).toContainText('does not broadcast');expect(await page.evaluate(()=>window.__mailComposeFixture.signCalls)).toBe(0);
    await review.getByRole('button',{name:'Back to task'}).click();
    await page.evaluate(()=>{window.unisat.signPsbt=async()=>{window.__mailComposeFixture.signCalls++;throw new Error('User rejected seller seal');};});
    await row.getByRole('button',{name:'Seal',exact:true}).click();await review.getByRole('button',{name:'Continue to wallet'}).click();
    await expect(page.locator('.status-text')).toContainText('User rejected seller seal');
    expect(await page.evaluate(()=>window.__mailComposeFixture.signCalls)).toBe(1);
  });
}
test('Marketplace review: changed ticket evidence blocks a reviewed seller signature',async({page})=>{
  const {listing}=await openMarketWorkTicket(page);
  await page.locator('.token-list-item').getByRole('button',{name:'Seal',exact:true}).click();
  const review=page.getByRole('dialog');await expect(review).toBeVisible();
  await page.route(`**/api/v1/tx/${listing.listingId}/outspend/2*`,route=>route.fulfill({contentType:'application/json',body:'{"spent":true}'}));
  await review.getByRole('button',{name:'Continue to wallet'}).click();
  await expect(page.locator('.status-text')).toContainText('already been spent');expect(await page.evaluate(()=>window.__mailComposeFixture.signCalls)).toBe(0);
});
test('Marketplace review: delisting returns the ticket and rechecks exact funding',async({page})=>{
  await openMarketWorkTicket(page);
  await page.locator('.token-list-item').getByRole('button',{name:'Delist',exact:true}).click();
  const review=page.getByRole('dialog');await expect(review).toContainText('Ticket value returned to seller');
  await expect(review).toContainText('0.0000000752009741 WORK');expect(await page.evaluate(()=>window.__mailComposeFixture.signCalls)).toBe(0);
  await page.route(`**/api/v1/address/${SENDER}/utxo*`,route=>route.fulfill({contentType:'application/json',body:'[]'}));
  await review.getByRole('button',{name:'Continue to wallet'}).click();await expect(page.locator('.status-text')).toContainText('Prepared funding changed');
  expect(await page.evaluate(()=>window.__mailComposeFixture.signCalls)).toBe(0);
});

const FEE_RULE = "Choose a miner fee of at least 0.1 proofs/vB with up to 8 decimal places.";

test("Marketplace review: a purchase waits for a miner fee that can be read", async ({ page }) => {
  await openMarketWorkTicket(page, { market: true, sealed: true, seller: RECIPIENT });
  const fee = page.locator(".fee-control").getByLabel("Fee proofs/vB", { exact: true }).first();
  const buy = page.getByRole("button", { name: "Buy", exact: true });
  for (const typed of ["", "1 5"]) {
    await fee.fill(typed);
    await buy.click();
    await expect(page.locator(".status-text")).toContainText(FEE_RULE);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  await fee.fill("1,5");
  await buy.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
});

for(const computer of [false,true]) test(`Marketplace review: ${computer?'Computer AMO':'standalone AMO'} purchase separates buyer funding and frozen ticket terms`,async({page})=>{
  await openMarketWorkTicket(page,{computer,market:true,sealed:true,seller:RECIPIENT});
  await page.getByRole('button',{name:'Buy',exact:true}).click();
  const review=page.getByRole('dialog');await expect(review).toContainText('0.0000000752009741 WORK');await expect(review).toContainText('Seller price plus returned ticket value');
  await expect(review).toContainText('25546 proofs');await expect(review).toContainText('Frozen WORK terms never reprice');
  const fields=await review.locator('.review-total').innerText();
  const minerFee = BigInt((await review.locator('dt').filter({hasText:/^Miner fee$/}).locator('..').locator('dd code').innerText()).replace(' proofs',''));
  expect(fields).toContain(`${25000n + 546n + minerFee} proofs`);
  expect(await page.evaluate(()=>window.__mailComposeFixture.signCalls)).toBe(0);
  await review.getByRole('button',{name:'Back to task'}).click();
  await expect(page.getByRole('button',{name:'Buy',exact:true})).toBeEnabled();
});

test('Marketplace review: a live quote says that the 2,500,000-proof book is still closed', async ({page}) => {
  await openMarketWorkTicket(page, {market:true,sealed:true,seller:RECIPIENT});
  const book = page.locator('#credit-market-book');
  const tabs = book.getByRole('tablist',{name:'WORK AMO unit size'}).getByRole('tab');
  const admission = page.locator('.work-amo-quote-control');
  const waiting = book.getByText('New 2,500,000-proof listings are waiting for verified declaration, index and live admission.');
  await page.getByRole('button',{name:'Market',exact:true}).click();
  await tabs.nth(2).click();
  await expect(admission).toContainText('2,500,000-proof listing admission');
  await expect(admission).toContainText('Checked when a listing is signed');
  await expect(waiting).toHaveCount(0);
  await tabs.first().click();
  await page.getByRole('button',{name:'Buy',exact:true}).click();
  await page.getByRole('dialog').getByRole('button',{name:'Back to task'}).click();
  await expect(admission).toContainText('Ready');
  await tabs.nth(2).click();
  await expect(admission).toContainText('Temporarily unavailable');
  await expect(waiting).toBeVisible();
});

test('Marketplace review: a browsed ticket still requires fresh unspent evidence before purchase', async ({page}) => {
  const {listing} = await openMarketWorkTicket(page, {market:true,sealed:true,seller:RECIPIENT});
  await expect(page.locator('.marketplace-summary-read-state').first()).toHaveAttribute('data-state','last-verified');
  const buy = page.getByRole('button',{name:'Buy',exact:true});
  await expect(buy).toBeEnabled();
  await page.route(`**/api/v1/tx/${listing.listingId}/outspend/2*`, route => route.fulfill({json:{spent:true}}));
  await buy.click();
  await expect(page.locator('.status-text')).toContainText('already been spent');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await page.evaluate(()=>window.__mailComposeFixture.signCalls)).toBe(0);
});


test('Marketplace review: unavailable ticket spend evidence stops signing', async ({page}) => {
  const {listing} = await openMarketWorkTicket(page);
  await page.locator('#wallet-list').getByRole('button',{name:'Delist',exact:true}).click();
  const review = page.getByRole('dialog'); await expect(review).toBeVisible();
  await page.route(`**/api/v1/tx/${listing.listingId}/outspend/2*`,route=>route.fulfill({contentType:'application/json',body:'{}'}));
  await review.getByRole('button',{name:'Continue to wallet'}).click();
  await expect(page.getByText('Sale ticket availability cannot be confirmed. Refresh and review again.',{exact:true}).first()).toBeVisible();
  expect(await page.evaluate(()=>window.__mailComposeFixture.signCalls)).toBe(0);
});

test('Marketplace review: unknown WORK intent broadcast retains recovery after reload', async ({page}) => {
  await installWallet(page); await installMarketPublicKey(page); await installApiFixtures(page,{pendingV8Listing:true});
  await openConnectedWallet(page);
  await page.exposeFunction('fixtureFinalizeMarket', hex => {
    const psbt=bitcoin.Psbt.fromHex(hex);
    for(let index=0; index<psbt.inputCount; index++) psbt.updateInput(index,{finalScriptSig:bitcoin.script.compile([Buffer.alloc(72,1),Buffer.alloc(33,2)])});
    return psbt.toHex(); // Structurally finalized fixture; no real broadcast.
  });
  await page.evaluate(()=>{window.unisat.signPsbt=async hex=>{window.__mailComposeFixture.signCalls++;return window.fixtureFinalizeMarket(hex);};});
  let calls=0;
  await page.route('**/api/v1/broadcast/tx*',route=>{calls++;return route.fulfill({status:400,contentType:'application/json',body:'{"error":"fixture unavailable"}'});});
  const create=(await openWalletList(page)).getByRole('button',{name:'Create 25,000 proofs AMO intent'});
  await create.click();await page.getByRole('dialog').getByRole('button',{name:'Continue to wallet'}).click();
  await expect(page.getByRole('region',{name:'Transaction recovery'})).toContainText('Broadcast outcome unknown');
  await create.click();await expect(page.locator('.status-text')).toContainText('earlier transaction');expect(calls).toBe(1);
  const retainedTxid = (await savedActionRecovery(page))[0].txid;
  await page.route(`**/api/v1/tx/${retainedTxid}/status*`, route => route.fulfill({ contentType: 'application/json', body: '{"status":"unknown"}' }));
  await page.reload();await expect(page.getByRole('region',{name:'Transaction recovery'})).toContainText('WORK');
  await revealActionRecovery(page);
  await expect(page.getByRole('region',{name:'Transaction recovery'}).getByRole('link',{name:'the appropriate workspace'})).toHaveAttribute('href', /marketplace|amo/);
  expect(calls).toBe(1);
});

test('Marketplace review: seller authorization leads to a separate seal publication review', async ({page}) => {
  await openMarketWorkTicket(page);
  await page.exposeFunction('fixtureAuthorizeMarket', hex => {
    const psbt=bitcoin.Psbt.fromHex(hex);
    psbt.updateInput(0,{partialSig:[{pubkey:Buffer.from(MARKET_PUBLIC_KEY,'hex'),signature:bitcoin.script.signature.encode(Buffer.alloc(64,1),131)}]});
    return psbt.toHex(); // Structural signature fixture; never broadcast.
  });
  await page.evaluate(()=>{window.unisat.signPsbt=async hex=>{window.__mailComposeFixture.signCalls++;return window.fixtureAuthorizeMarket(hex);};});
  let broadcasts=0;
  await page.route('**/api/v1/broadcast/tx*',route=>{broadcasts++;return route.fulfill({status:400,body:'fixture blocked'});});
  await page.locator('#wallet-list').getByRole('button',{name:'Seal',exact:true}).click();
  await page.getByRole('dialog').getByRole('button',{name:'Continue to wallet'}).click();
  const publication=page.getByRole('dialog',{name:'Review marketplace seal publication'});
  await expect(publication).toBeVisible(); await expect(publication).toContainText('Registry payment to publish seal');
  expect(await page.evaluate(()=>window.__mailComposeFixture.signCalls)).toBe(1);
  await publication.getByRole('button',{name:'Back to task'}).click();expect(broadcasts).toBe(0);
});

for (const mailBatchMode of ["ready", "paused", "unavailable"]) {
  test(`Mail bond routing: INCB WORK review survives ordinary batch ${mailBatchMode} without signing`, async ({ page }) => {
    await installWallet(page);
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: {
        writeText: async text => { window.__mailBondReviewEvidence = JSON.parse(text); },
      } });
    });
    await installApiFixtures(page, { mailBatchMode, walletBalanceSubatoms: "18000000000000000000000" });
    const broadcasts = await forbidBatchBroadcasts(page);
    await openConnectedCompose(page);
    await page.getByRole("combobox", { name: "To", exact: true }).fill(SENDER);
    await page.getByLabel("Message").fill("incb");
    await page.getByLabel("WORK each").fill("1800000");
    await expect(page.locator(".mail-send-button")).toBeEnabled();
    await page.locator(".mail-send-button").click();
    const review = page.getByRole("dialog", { name: "Review mail transaction" });
    await expect(review).toBeVisible();
    await expect(review).toContainText("Bond WORK attachment: 546 proofs per recipient");
    await review.getByText("Inspect message and transaction evidence", { exact: true }).click();
    await review.getByRole("button", { name: "Copy review evidence" }).click();
    const evidence = await page.evaluate(() => window.__mailBondReviewEvidence);
    expect(evidence.message).toBe("incb");
    expect(evidence.registry.proofs).toBe("546");
    expect(evidence.evidence.records).toContain("pwm1:m:incb");
    expect(evidence.evidence.records).toContain(`pwt1:send3:${WORK_TOKEN_ID}:18000000000000000000000:${SENDER}`);
    expect(evidence.evidence.records.some(record => record.startsWith("pwt1:mailbatch1:"))).toBe(false);
    expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
    await review.getByRole("button", { name: "Back to compose" }).click();
    await expect(page.getByLabel("Message")).toHaveValue("incb");
    await expect(page.getByLabel("WORK each")).toHaveValue("1800000");
    expect(broadcasts).toEqual([]);
    if (mailBatchMode !== "ready") {
      await page.getByLabel("Message").fill("ordinary mail");
      await expect(page.locator(".mail-send-button")).toBeDisabled();
    }
  });
}

// Many QR codes hold an address in capital letters. Records name an address by its exact text, so every
// form has to show and sign the small letters that wallets and the chain use.
const SMALL_LETTERS = batchFixtureAddresses(2);
const CAPITALS = SMALL_LETTERS.map(address => address.toUpperCase());

async function fillCapitals(field, index = 0) {
  await field.fill(CAPITALS[index]);
  await expect(field).toHaveValue(SMALL_LETTERS[index]);
}

async function expectSignedInSmallLetters(page, addresses = SMALL_LETTERS.slice(0, 1)) {
  await expect.poll(() => page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(1);
  const records = opReturnPayloads(await page.evaluate(() => window.__mailComposeFixture.psbtHexes[0]))
    .flatMap(record => [record, ...record.split(":").map(part => Buffer.from(part, "base64url").toString("utf8"))]).join("\n");
  for (const address of addresses) expect(records).toContain(address);
  for (const address of CAPITALS) expect(records).not.toContain(address);
}

async function serveRegistry(page, state) {
  await installWallet(page);
  await installMarketPublicKey(page);
  await installApiFixtures(page, { marketRegistryState: state });
  for (const path of ["**/api/v1/registry*", "**/api/v1/ids/*", "**/api/v1/dns*", "**/api/v1/dns/**"]) {
    await page.route(path, route => route.fulfill({ json: state }));
  }
}

async function openConnected(page, route) {
  await page.goto(route);
  // The fixture wallet connects by itself. A cold development server can take a while to serve the app.
  await expect(page.locator(".topbar-wallet-button")).toContainText("1BPVvi1G", { timeout: 40_000 });
}

function openComputerApp(page, name) {
  return page.getByRole("navigation", { name: "Computer apps", exact: true }).getByRole("button", { name, exact: true }).click();
}

const ownedRecord = { id: "ownedfixture", ownerAddress: SENDER, receiveAddress: SENDER, confirmed: true,
  network: "livenet", txid: HASH, amountSats: 1000, createdAt: NOW };
const ownedRegistry = { ...registryState(), network: "livenet", source: "fixture", indexedAt: NOW,
  registryAddress: "bc1qfwytlzyr3ym3enz2eutwtjsf9kkf6uqkjydk3e", records: [ownedRecord], record: ownedRecord,
  stats: { total: 1, confirmed: 1, pendingRecords: 0, pendingChanges: 0 }, coverage: { complete: true },
  indexedThroughBlock: LISTING_CHECKPOINT_HEIGHT, indexedThroughBlockHash: HASH, checkpointHash: HASH };

const WHOLE_PRICE = "A price is a whole number of proofs, at least 1. Write 12345, not 12.345.";

async function expectWholePrices(price, list) {
  await expect(list).toBeEnabled();
  await expect(price).toHaveAttribute("inputmode", "numeric");
  for (const typed of ["12.345", "12,5", "0.5", "0", ""]) {
    await price.press("ControlOrMeta+a");
    await price.press("Delete");
    await price.pressSequentially(typed);
    await expect(price).toHaveValue(typed);
    await expect(price).toHaveAccessibleDescription(WHOLE_PRICE);
    await expect(list).toBeDisabled();
    await expect(list).toHaveAccessibleDescription(WHOLE_PRICE);
  }
  await price.fill("12345");
  await expect(list).toBeEnabled();
  await expect(list).toHaveAccessibleDescription("");
}

async function selectLockedListing(page, dns, locks) {
  const listingId = "5".repeat(64);
  const saleAuthorization = { version: dns ? "pwdns-sale-v1" : "pwid-sale-v4", network: "livenet", id: "ownedfixture",
    sellerAddress: RECIPIENT, sellerPublicKey: MARKET_PUBLIC_KEY, priceSats: 12345, nonce: "fixture",
    ...locks, anchorType: "sale-ticket-v1", anchorValueSats: 546, anchorVout: 2,
    anchorSigHashType: 131, anchorScriptPubKey: Buffer.from(bitcoin.address.toOutputScript(RECIPIENT)).toString("hex"),
    anchorSignature: V8_ANCHOR_SIGNATURE, anchorTxid: listingId };
  await serveRegistry(page, { ...ownedRegistry, listings: [{ id: "ownedfixture", network: "livenet", confirmed: true, createdAt: NOW,
    listingId, txid: listingId, listingVersion: "list5", amountSats: 546, priceSats: 12345, sellerAddress: RECIPIENT,
    ...locks, sealTxid: V8_SEAL_TXID, saleAuthorization }] });
  await openConnected(page, "/?marketplace=1");
  await page.getByLabel("AMO asset tabs").getByRole("button", { name: dns ? /^DNS/u : /^IDs/u }).click();
  await page.getByRole("button", { name: "Select Listing", exact: true }).click();
}

for (const dns of [false, true]) {
  test(`Address in capitals: ${dns ? ".pow" : "ID"} registration signs small letters`, async ({ page }) => {
    const form = await openActionRegistration(page, dns, CAPITALS[0]);
    await expect(form.getByLabel(dns ? "Resolves to" : "Receive address", { exact: true })).toHaveValue(SMALL_LETTERS[0]);
    const review = page.getByRole("dialog");
    await expect(review).toContainText(SMALL_LETTERS[0]);
    await review.getByRole("button", { name: "Continue to wallet" }).click();
    await expectSignedInSmallLetters(page);
  });

  test(`Address in capitals: ${dns ? ".pow" : "ID"} listing locks small letters`, async ({ page }) => {
    await serveRegistry(page, ownedRegistry);
    await openConnected(page, "/?marketplace=1");
    await page.getByLabel("AMO asset tabs").getByRole("button", { name: dns ? /^DNS/u : /^IDs/u }).click();
    await page.getByLabel("Seller price proofs", { exact: true }).fill("12345");
    await fillCapitals(page.getByLabel("Specific buyer optional", { exact: true }));
    await fillCapitals(page.getByLabel("Locked receive address optional", { exact: true }), 1);
    await page.getByRole("button", { name: "Publish On-Chain", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Continue to wallet" }).click();
    await expectSignedInSmallLetters(page, SMALL_LETTERS);
  });

  test(`${dns ? "A .pow" : "An ID"} listing takes only a whole price of at least 1 proof`, async ({ page }) => {
    await serveRegistry(page, ownedRegistry);
    await openConnected(page, "/?marketplace=1");
    const openTab = names => page.getByLabel("AMO asset tabs").getByRole("button", { name: names ? /^DNS/u : /^IDs/u }).click();
    await openTab(dns);
    const price = page.getByLabel("Seller price proofs", { exact: true });
    const publish = page.getByRole("button", { name: "Publish On-Chain", exact: true });
    await expectWholePrices(price, publish);
    // The other tab lists at its own price, and shows that one.
    await price.fill("12.345");
    await openTab(!dns);
    await expect(price).toHaveValue("1000");
    await openTab(dns);
    await price.fill("12345");
    await publish.click();
    await expect(page.getByRole("dialog")).toContainText("12345 proofs");
  });

  test(`Address in capitals: ${dns ? ".pow" : "ID"} purchase keeps the address its listing locked`, async ({ page }) => {
    // The purchase record has to repeat a locked address exactly.
    await selectLockedListing(page, dns, { receiveAddress: CAPITALS[0] });
    const receiver = page.getByLabel("New receive optional", { exact: true });
    const buy = page.getByRole("button", { name: "Buy Listing On-Chain", exact: true });
    await expect(receiver).toHaveValue(CAPITALS[0]);
    if (dns) await fillCapitals(page.getByLabel("New owner", { exact: true }));
    await expect(buy).toBeEnabled();
    await fillCapitals(receiver, 1);
    await expect(buy).toBeDisabled();
    await receiver.fill(CAPITALS[0]);
    await expect(receiver).toHaveValue(CAPITALS[0]);
    await expect(buy).toBeEnabled();
  });

  test(`${dns ? "A .pow" : "An ID"} listing reserved for another buyer says so`, async ({ page }) => {
    const other = SMALL_LETTERS[1], reason = `This listing is reserved for ${other}.`;
    await selectLockedListing(page, dns, { buyerAddress: other });
    const buy = page.getByRole("button", { name: "Buy Listing On-Chain", exact: true });
    const reserved = page.getByText(/^This listing is reserved for/u);
    await expect(reserved).toHaveText(reason);
    await expect(buy).toBeDisabled();
    await expect(buy).toHaveAccessibleDescription(reason);
    // The full address wraps on a phone. It does not run out of the form.
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 640 });
      expect(await reserved.evaluate(note => note.getBoundingClientRect().right <= note.closest("form").getBoundingClientRect().right)).toBe(true);
    }
    // A .pow name can be bought for the reserved buyer. An ID goes to the wallet that pays.
    if (dns) await page.getByLabel("New owner", { exact: true }).fill(other);
    else await selectLockedListing(page, dns, { buyerAddress: SENDER });
    await expect(reserved).toHaveCount(0);
    await expect(buy).toBeEnabled();
  });
}

// A sealed listing of someone else or an unsealed one of the wallet's own, with the transaction that holds its sale ticket.
async function serveNameForSale(page, dns, terms = {}, own = false) {
  const sellerPublicKey = own ? MARKET_PUBLIC_KEY : "0279be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798";
  const sellerAddress = own ? SENDER : bitcoin.payments.p2pkh({ pubkey: Buffer.from(sellerPublicKey, "hex") }).address;
  const sellerScript = bitcoin.address.toOutputScript(sellerAddress);
  const listing = new bitcoin.Transaction();
  listing.addInput(Buffer.alloc(32, 7), 0);
  listing.addOutput(bitcoin.address.toOutputScript(WORK_REGISTRY), 546n);
  listing.addOutput(bitcoin.payments.embed({ data: [Buffer.from("fixture listing")] }).output, 0n);
  listing.addOutput(sellerScript, 546n);
  const listingId = listing.getId(), sold = { ...ownedRecord, ownerAddress: sellerAddress, receiveAddress: sellerAddress };
  const saleAuthorization = { version: dns ? "pwdns-sale-v1" : "pwid-sale-v4", network: "livenet", id: "ownedfixture", sellerAddress,
    sellerPublicKey, priceSats: 12345, nonce: "fixture", ...terms, anchorType: "sale-ticket-v1", anchorValueSats: 546, anchorVout: 2,
    anchorSigHashType: 131, anchorScriptPubKey: Buffer.from(sellerScript).toString("hex"), ...(own ? {} : { anchorTxid: listingId,
      anchorSignature: Buffer.from(bitcoin.script.signature.encode(Buffer.alloc(64, 1), 131)).toString("hex") }) };
  await serveRegistry(page, { ...ownedRegistry, records: [sold], record: sold, listings: [{ id: "ownedfixture", network: "livenet",
    confirmed: true, createdAt: NOW, listingId, txid: listingId, listingVersion: "list5", amountSats: 546, priceSats: 12345,
    sellerAddress, ...terms, ...(own ? {} : { sealTxid: V8_SEAL_TXID }), saleAuthorization }] });
  await page.route(`**/api/v1/tx/${listingId}/hex*`, route => route.fulfill({ json: { hex: listing.toHex() } }));
  await page.route(`**/api/v1/tx/${listingId}/outspend/2*`, route => route.fulfill({ json: { spent: false } }));
  return listingId;
}

for (const computer of [false, true]) {
  test(`An ID is bought for the wallet that pays: ${computer ? "Computer" : "standalone AMO"}`, async ({ page }) => {
    const listingId = await serveNameForSale(page, false);
    await openConnected(page, computer ? "/?folder=marketplace" : "/?marketplace=1");
    const tabs = page.getByLabel("AMO asset tabs");
    await tabs.getByRole("button", { name: /^DNS/u }).click();
    await expect(page.getByLabel("New owner", { exact: true })).toBeEditable();
    await tabs.getByRole("button", { name: /^IDs/u }).click();
    await page.getByRole("button", { name: "Select Listing", exact: true }).click();
    const owner = page.getByLabel("New owner", { exact: true });
    await expect(owner).toHaveValue(SENDER);
    await expect(owner).not.toBeEditable();
    await expect(owner).toHaveAccessibleDescription("The wallet that pays becomes the owner. To give the ID to someone else, transfer it afterwards.");
    await page.getByRole("button", { name: "Buy Listing On-Chain", exact: true }).click();
    const review = page.getByRole("dialog");
    await expect(review.locator("dt").filter({ hasText: /^New owner$/u }).locator("..")).toContainText(SENDER);
    await review.getByRole("button", { name: "Continue to wallet" }).click();
    await expect.poll(() => page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(1);
    expect(opReturnPayloads(await page.evaluate(() => window.__mailComposeFixture.psbtHexes[0])))
      .toEqual([`pwid1:buy5:${listingId}:${SENDER}`]);
  });
}

const HOUR = 60 * 60 * 1000;
const hoursFromNow = hours => new Date(Date.now() + hours * HOUR).toISOString();

for (const dns of [false, true]) {
  const name = dns ? "A .pow" : "An ID";
  const openBook = async page => {
    await openConnected(page, "/?marketplace=1");
    await page.getByLabel("AMO asset tabs").getByRole("button", { name: dns ? /^DNS/u : /^IDs/u }).click();
  };

  for (const [when, hours, reason] of [["that has ended", -24, /^This listing has ended\.$/u], ["that ends within a day", 23, /^This listing ends .+\. Buying stops a day before that\.$/u]]) {
    test(`${name} listing ${when} is closed to buyers`, async ({ page }) => {
      await serveNameForSale(page, dns, { expiresAt: hoursFromNow(hours) });
      await openBook(page);
      const closed = page.getByRole("button", { name: "Closed", exact: true });
      await expect(closed).toBeDisabled();
      await expect(closed).toHaveAccessibleDescription(reason);
      await expect(page.getByRole("button", { name: "Select Listing", exact: true })).toHaveCount(0);
    });
  }

  test(`${name} listing in its last day can be delisted, and not sealed`, async ({ page }) => {
    await serveNameForSale(page, dns, { expiresAt: hoursFromNow(23) }, true);
    await openBook(page);
    const row = page.locator(".marketplace-listing-list .id-record"), review = page.getByRole("dialog");
    await row.getByRole("button", { name: "Seal", exact: true }).click();
    await expect(page.locator(".marketplace-action-status")).toContainText("Buying stops a day before that");
    await expect(review).toHaveCount(0);
    await row.getByRole("button", { name: "Delist", exact: true }).click();
    await expect(review).toContainText("Ticket value returned to seller");
    expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
  });

  test(`${name} listing is sealed and delisted only with a miner fee that can be read`, async ({ page }) => {
    await serveNameForSale(page, dns, {}, true);
    await openBook(page);
    const row = page.locator(".marketplace-listing-list .id-record"), review = page.getByRole("dialog");
    const fee = page.locator(".marketplace-listings-card").getByLabel("Fee proofs/vB", { exact: true });
    for (const action of ["Seal", "Delist"]) {
      const button = row.getByRole("button", { name: action, exact: true });
      await fee.fill("1 5");
      await button.click();
      await expect(page.locator(".marketplace-action-status")).toContainText(FEE_RULE);
      await expect(review).toHaveCount(0);
      await fee.fill("1,5");
      await button.click();
      await expect(review).toBeVisible();
      await review.getByRole("button", { name: "Back to task" }).click();
    }
    expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
  });

  test(`${name} listing that closes during the seal's review is not sealed`, async ({ page }) => {
    await page.clock.install();
    await serveNameForSale(page, dns, { expiresAt: hoursFromNow(24.1) }, true);
    await openBook(page);
    const row = page.locator(".marketplace-listing-list .id-record"), review = page.getByRole("dialog");
    await row.getByRole("button", { name: "Seal", exact: true }).click();
    await expect(review).toContainText("Review seller seal authorization");
    await page.clock.setSystemTime(Date.now() + HOUR);
    await review.getByRole("button", { name: "Continue to wallet" }).click();
    await expect(page.locator(".marketplace-action-status")).toContainText("Buying stops a day before that");
    await expect(row.getByRole("button", { name: "Delist", exact: true })).toBeEnabled();
    expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
  });

  test(`${name} listing's end is shown before a purchase is signed`, async ({ page }) => {
    const expiresAt = hoursFromNow(72), listingId = await serveNameForSale(page, dns, { expiresAt });
    await openBook(page);
    await page.getByRole("button", { name: "Select Listing", exact: true }).click();
    await page.getByRole("button", { name: "Buy Listing On-Chain", exact: true }).click();
    const review = page.getByRole("dialog");
    const end = await page.evaluate(value => new Date(value).toLocaleString(), expiresAt);
    await expect(review.locator("dt").filter({ hasText: /^Listing end$/u }).locator("..")).toContainText(`${end}. Choose a miner fee that confirms by then.`);
    await review.getByRole("button", { name: "Continue to wallet" }).click();
    await expect.poll(() => page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(1);
    expect(opReturnPayloads(await page.evaluate(() => window.__mailComposeFixture.psbtHexes[0])))
      .toEqual([`${dns ? "pwdns1" : "pwid1"}:buy5:${listingId}:${SENDER}`]);
  });

  test(`${name} listing that closes during the review is not signed`, async ({ page }) => {
    await page.clock.install();
    await serveNameForSale(page, dns, { expiresAt: hoursFromNow(24.1) });
    await openBook(page);
    await page.getByRole("button", { name: "Select Listing", exact: true }).click();
    const buy = page.getByRole("button", { name: "Buy Listing On-Chain", exact: true });
    await buy.click();
    const review = page.getByRole("dialog");
    await expect(review).toBeVisible();
    await page.clock.setSystemTime(Date.now() + HOUR);
    await review.getByRole("button", { name: "Continue to wallet" }).click();
    await expect(page.locator(".marketplace-action-status")).toContainText("Buying stops a day before that");
    await expect(buy).toBeDisabled();
    await expect(buy).toHaveAccessibleDescription(/^This listing ends /u);
    expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
  });
}

for (const transfer of [false, true]) {
  test(`Address in capitals: ID ${transfer ? "transfer" : "receiver update"} signs small letters`, async ({ page }) => {
    await serveRegistry(page, ownedRegistry);
    await openConnected(page, "/?folder=ids");
    if (transfer) {
      await fillCapitals(page.getByLabel("New owner address or ID", { exact: true }));
      await fillCapitals(page.getByLabel("New receive address or ID optional", { exact: true }), 1);
    } else await fillCapitals(page.getByLabel("New receive address or ID", { exact: true }));
    await page.getByRole("button", { name: transfer ? "Transfer ID" : "Update Receiver", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Continue to wallet" }).click();
    await expectSignedInSmallLetters(page, SMALL_LETTERS.slice(0, transfer ? 2 : 1));
  });
}

test("Address in capitals: a credit send and the recipients of a batch use small letters", async ({ page }) => {
  await installWallet(page); await installApiFixtures(page);
  await page.route("**/api/v1/work-batch-status**", route => route.fulfill({ json: batchStatusFixture() }));
  await openConnectedWallet(page);
  await page.getByText("Send WORK to many", { exact: true }).click();
  const batch = page.locator(".work-batch-panel").getByRole("textbox", { name: "Recipients", exact: true });
  await batch.fill(CAPITALS.join("\n"));
  await expect(batch).toHaveValue(SMALL_LETTERS.join("\n"));
  const form = page.locator("#wallet-send");
  await form.getByRole("button", { name: "Check WORK readiness", exact: true }).click();
  await form.getByLabel("Amount", { exact: true }).fill("1");
  await fillCapitals(form.getByLabel("Recipient address", { exact: true }));
  await form.getByRole("button", { name: "Transfer credit", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Continue to wallet" }).click();
  await expectSignedInSmallLetters(page);
});

test("Address in capitals: a WORK listing reserves its lot for small letters", async ({ page }) => {
  await installWallet(page); await installMarketPublicKey(page); await installApiFixtures(page, { pendingV8Listing: true });
  await openConnectedWallet(page);
  const form = await openWalletList(page);
  await fillCapitals(form.getByLabel("Buyer lock optional", { exact: true }));
  await form.getByRole("button", { name: "Create 25,000 proofs AMO intent" }).click();
  const review = page.getByRole("dialog");
  await expect(review).toContainText(SMALL_LETTERS[0]);
  await review.getByRole("button", { name: "Continue to wallet" }).click();
  await expectSignedInSmallLetters(page);
});

for (const byId of [false, true]) {
  test(`Address in capitals: a bond with WORK pays small letters to ${byId ? "an ID that receives in capitals" : "a typed address"}`, async ({ page }) => {
    await serveRegistry(page, { ...ownedRegistry, records: [{ ...ownedRecord, receiveAddress: CAPITALS[0] }],
      record: { ...ownedRecord, receiveAddress: CAPITALS[0] } });
    await openConnected(page, "/?folder=wallet");
    await page.locator("#wallet-send").getByRole("button", { name: "Check WORK readiness", exact: true }).click();
    await openComputerApp(page, "Inception");
    const form = page.locator("#bond-create");
    await form.getByLabel("Proofs", { exact: true }).fill("546");
    if (byId) await form.getByLabel("Recipient", { exact: true }).fill("ownedfixture@proofofwork.me");
    else await fillCapitals(form.getByLabel("Recipient", { exact: true }));
    await form.getByLabel(/^Attach WORK/u).fill("0.0000000000000001");
    await form.locator("button[type=submit]").click();
    await expectSignedInSmallLetters(page);
  });
}

test("Address in capitals: an ID transfer to an ID that stores capitals signs small letters", async ({ page }) => {
  const stored = { ...ownedRecord, id: "capitalsfixture", ownerAddress: CAPITALS[0], receiveAddress: CAPITALS[1] };
  await serveRegistry(page, { ...ownedRegistry, records: [ownedRecord, stored] });
  await openConnected(page, "/?folder=ids");
  await page.getByLabel("New owner address or ID", { exact: true }).fill("capitalsfixture@proofofwork.me");
  await page.getByRole("button", { name: "Transfer ID", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Continue to wallet" }).click();
  await expectSignedInSmallLetters(page, SMALL_LETTERS);
});

test("Address in capitals: a new credit names its registry in small letters", async ({ page }) => {
  await installWallet(page); await installApiFixtures(page);
  await openConnected(page, "/?token=1");
  const form = page.locator("#credit-create");
  await form.getByLabel("Ticker", { exact: true }).fill("FIXTURE");
  await form.getByLabel("Max supply", { exact: true }).fill("1000");
  await form.getByLabel("Mint amount", { exact: true }).fill("10");
  await form.getByLabel("Mint price proofs", { exact: true }).fill("1000");
  const registry = form.getByLabel(/^Credit registry/u);
  await fillCapitals(registry);
  await form.locator("button[type=submit]").click();
  await expectSignedInSmallLetters(page);
});

test("Address in capitals: Mail, Contacts and Desktop use small letters", async ({ page }) => {
  await installWallet(page);
  const { requests } = await installApiFixtures(page);
  await openConnectedCompose(page);
  await fillCapitals(page.getByRole("combobox", { name: "To", exact: true }));
  await fillCapitals(page.getByRole("combobox", { name: "CC", exact: true }), 1);
  await openComputerApp(page, "Contacts");
  await fillCapitals(page.getByLabel("Address or ID", { exact: true }));
  await page.goto("/?desktop=1");
  await fillCapitals(page.getByPlaceholder("address or user@proofofwork.me"));
  await page.getByRole("button", { name: "Open", exact: true }).click();
  await expect.poll(() => requests.some(request => request.includes(`/address/${SMALL_LETTERS[0]}/mail`))).toBe(true);
});

test("Address in capitals: the cursor stays behind an address pasted into a list", async ({ page }) => {
  await installWallet(page); await installApiFixtures(page);
  await openConnectedCompose(page);
  const to = page.getByRole("combobox", { name: "To", exact: true });
  await to.fill("alice@proofofwork.me, , bob@proofofwork.me");
  await to.evaluate(field => field.setSelectionRange(22, 22));
  await page.keyboard.insertText(CAPITALS[0]);
  await page.keyboard.insertText("!");
  await expect(to).toHaveValue(`alice@proofofwork.me, ${SMALL_LETTERS[0]}!, bob@proofofwork.me`);
});

async function openSavedContacts(page, saved) {
  await installWallet(page); await installApiFixtures(page);
  await page.addInitScript(rows => {
    if (!localStorage.getItem("proofofwork.contacts.v1")) localStorage.setItem("proofofwork.contacts.v1", JSON.stringify(
      rows.map(([address, name, updatedAt]) => ({ address, createdAt: updatedAt, name, network: "livenet", source: "manual", updatedAt }))));
  }, saved);
  await page.goto("/?folder=contacts");
  return page.locator(".contact-record");
}

test("Address in capitals: a contact saved earlier in capitals gets the new name", async ({ page }) => {
  const contacts = await openSavedContacts(page, [[SMALL_LETTERS[0], "Second name", "2026-10-02T00:00:00Z"], [CAPITALS[0], "First name", "2026-10-01T00:00:00Z"]]);
  await expect(contacts).toHaveCount(1);
  await expect(contacts).toContainText("Second name");
  await page.getByLabel("Name optional", { exact: true }).fill("New name");
  await fillCapitals(page.getByLabel("Address or ID", { exact: true }));
  await page.getByRole("button", { name: "Save Contact", exact: true }).click();
  await expect(contacts).toContainText("New name");
  await expect(contacts).toHaveCount(1);
  await expect(contacts).toContainText(SMALL_LETTERS[0]);
});

test("Address in capitals: a contact saved twice keeps the name somebody gave it", async ({ page }) => {
  const unnamed = address => `${address.slice(0, 8)}...${address.slice(-8)}`;
  const contacts = await openSavedContacts(page, [
    [CAPITALS[0], "Alice", "2026-10-01T00:00:00Z"], [SMALL_LETTERS[0], unnamed(SMALL_LETTERS[0]), "2026-10-02T00:00:00Z"],
    [SMALL_LETTERS[1], "Bob", "2026-10-01T00:00:00Z"], [CAPITALS[1], unnamed(CAPITALS[1]), "2026-10-02T00:00:00Z"],
  ]);
  await expect(contacts).toHaveCount(2);
  await expect(contacts.filter({ hasText: SMALL_LETTERS[0] })).toContainText("Alice");
  await expect(contacts.filter({ hasText: SMALL_LETTERS[1] })).toContainText("Bob");
});

test("Address in capitals: a contact of an ID that stores capitals is saved in small letters, once", async ({ page }) => {
  const id = (name, address) => ({ ...ownedRecord, id: name, ownerAddress: address, receiveAddress: address });
  await serveRegistry(page, { ...ownedRegistry, records: [ownedRecord, id("savedearlier", CAPITALS[0]), id("savednow", CAPITALS[1])] });
  const date = "2026-10-01T12:00:00.000Z";
  await page.addInitScript(contact => localStorage.setItem("proofofwork.contacts.v1", JSON.stringify([contact])), { address: CAPITALS[0],
    createdAt: date, name: "Capitals", network: "livenet", powId: "savedearlier", source: "registry", updatedAt: date });
  const storage = () => page.evaluate(() => JSON.parse(localStorage.getItem("proofofwork.contacts.v1")));
  await page.goto("/?folder=contacts");
  const contacts = page.locator(".contact-record");
  await expect(contacts).toContainText(SMALL_LETTERS[0].slice(0, 8));
  await openComputerApp(page, "IDs");
  const record = page.locator(".id-record").filter({ hasText: "savednow" }).first();
  await record.getByRole("button", { name: "Add Contact", exact: true }).click();
  await expect(record.getByRole("button", { name: "Saved", exact: true })).toBeVisible();
  const saved = await storage();
  expect(saved.find(contact => contact.powId === "savedearlier").updatedAt).toBe(date);
  expect(saved.find(contact => contact.powId === "savednow").address).toBe(SMALL_LETTERS[1]);
  // Another visit finds nothing to change.
  await openComputerApp(page, "Contacts");
  await expect(contacts).toHaveCount(2);
  await openComputerApp(page, "IDs");
  await expect(record.getByRole("button", { name: "Saved", exact: true })).toBeVisible();
  expect(await storage()).toEqual(saved);
});

test("Address in capitals: lookups show small letters", async ({ page }) => {
  await installWallet(page); await installApiFixtures(page);
  await page.goto("/?log=1");
  await fillCapitals(page.getByPlaceholder("address, user@proofofwork.me, or txid"));
  await page.goto("/?search-app=1");
  await fillCapitals(page.getByLabel("Search the Computer", { exact: true }));
  await page.goto("/?boost=1");
  await fillCapitals(page.getByLabel("Profile", { exact: true }));
  await page.goto("/?folder=inbox");
  await page.getByRole("button", { name: /^Notifications/u }).first().click();
  const inspect = page.getByText("Inspect an address or ID", { exact: true });
  const field = page.getByLabel("Address or confirmed ProofOfWork ID", { exact: true });
  await expect(inspect).toBeVisible();
  if (!await field.isVisible()) await inspect.click();
  await fillCapitals(field);
});

const bondForm = page => page.locator("#bond-create");
const bondWork = page => bondForm(page).getByLabel(/^Attach WORK/u);
const bondStatus = page => bondForm(page).locator("#bond-work-status");
const createBond = page => bondForm(page).getByRole("button", { name: "Create bond", exact: true });
async function openBondWithWork(page, route, amount, options) {
  await installWallet(page);
  const fixture = await installApiFixtures(page, options);
  await openConnected(page, route);
  await bondForm(page).getByLabel("Proofs", { exact: true }).fill("546");
  await expect(createBond(page)).toBeEnabled();
  await expect(bondStatus(page)).toHaveCount(0);
  expect(fixture.requests.filter(request => request.includes("/api/v1/work-floor"))).toEqual([]);
  await bondWork(page).fill(amount);
  return fixture;
}

async function expectSignedBond(page, memo, subatoms) {
  await createBond(page).click();
  await expect.poll(() => page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(1);
  const records = opReturnPayloads(await page.evaluate(() => window.__mailComposeFixture.psbtHexes[0]));
  expect(records).toContain(`pwm1:m:${memo}`);
  expect(records.filter(record => record.startsWith("pwt1:"))).toEqual(subatoms ? [`pwt1:send3:${WORK_TOKEN_ID}:${subatoms}:${SENDER}`] : []);
}

// The page repeats its reads by itself, and once more when its window gets the focus back.
async function breakReads(page, matches) {
  const reads = { mode: "good" };
  let release;
  const held = new Promise(resolve => { release = resolve; });
  await page.route("**/api/v1/**", async route => {
    if (reads.mode === "good" || !matches(new URL(route.request().url()))) return route.fallback();
    if (reads.mode === "held") { reads.waiting = true; await held; }
    return route.fulfill({ status: 503, json: { error: "The canonical ProofOfWork index is catching up." } });
  });
  reads.release = release;
  reads.again = async mode => {
    reads.mode = mode;
    await page.waitForTimeout(1_100);
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  };
  return reads;
}
const breakWalletReads = page => breakReads(page, url => url.pathname.startsWith("/api/v1/token") && url.searchParams.get("wallet") === "1");

for (const [route, memo] of [["/?inception=1", "incb"], ["/?folder=inception", "incb"], ["/?infinity=1", "powb"]]) {
  test(`Bond with WORK: ${route} loads the WORK state itself and signs the attachment`, async ({ page }) => {
    const fixture = await openBondWithWork(page, route, "0.0000000000000001", { holdInitialFloor: true });
    await expect(bondStatus(page)).toHaveText("Checking the current WORK transfer protocol before enabling Create bond.");
    await expect(createBond(page)).toBeDisabled();
    fixture.releaseInitialFloor();
    await expect(createBond(page)).toBeEnabled();
    await expect(bondStatus(page)).toHaveCount(0);
    await expectSignedBond(page, memo, "1");
  });
}

for (const [state, options, reason] of [
  ["unreadable", { floorFailure: true }, "The WORK transfer state cannot be read right now. This page tries again by itself."],
  ["paused", { mode: "paused" }, "WORK transfers are paused (work-amo-v8-writes-paused)"],
]) {
  test(`Bond with WORK: ${state} WORK transfers say why the bond is locked`, async ({ page }) => {
    await openBondWithWork(page, "/?inception=1", "1", options);
    await expect(bondStatus(page)).toContainText(reason);
    await expect(createBond(page)).toBeDisabled();
    await expect(createBond(page)).toHaveAccessibleDescription(new RegExp(reason.slice(0, 20), "u"));
    await bondWork(page).fill("0");
    await expect(createBond(page)).toBeEnabled();
    await expect(bondStatus(page)).toHaveCount(0);
  });
}

for (const [route, memo] of [["/?inception=1", "incb"], ["/?infinity=1", "powb"]]) {
  test(`Bond with WORK: ${route} keeps the typed amount while the balance cannot be read`, async ({ page }) => {
    await openBondWithWork(page, route, "5");
    await expect(createBond(page)).toBeEnabled();
    const reads = await breakWalletReads(page);
    await reads.again("bad");
    await expect(bondStatus(page)).toHaveText("Your spendable WORK cannot be read right now. This page tries again by itself.");
    await expect(bondWork(page)).toHaveValue("5");
    await expect(createBond(page)).toBeDisabled();
    // The field stays under the cursor while its text passes through "0".
    await bondWork(page).press("ControlOrMeta+a");
    await bondWork(page).pressSequentially("0.5");
    await expect(bondWork(page)).toHaveValue("0.5");
    await expect(createBond(page)).toBeDisabled();
    await bondWork(page).fill("0");
    await expect(createBond(page)).toBeEnabled();
    await reads.again("good");
    await bondWork(page).fill("5");
    await expect(createBond(page)).toBeEnabled();
    await reads.again("bad");
    await expect(createBond(page)).toBeDisabled();
    await reads.again("good");
    await expect(createBond(page)).toBeEnabled();
    await expect(bondWork(page)).toHaveValue("5");
    await expectSignedBond(page, memo, "50000000000000000");
  });
}

test("Bond with WORK: a balance that is still loading says so", async ({ page }) => {
  await installWallet(page);
  const fixture = await installApiFixtures(page, { holdWalletBalanceReads: true });
  await openConnected(page, "/?infinity=1");
  await bondForm(page).getByLabel("Proofs", { exact: true }).fill("546");
  await bondWork(page).fill("5");
  await expect(bondStatus(page)).toHaveText("Checking verified spendable WORK before enabling Create bond.");
  await expect(createBond(page)).toBeDisabled();
  fixture.releaseWalletBalanceReads();
  await expect(createBond(page)).toBeEnabled();
});

async function openBondWithWaitingBatch(page, answer) {
  const batch = actionRecoveryReceipt("c".repeat(64), { key: "credit-transfer:batch", title: "Review WORK batch",
    fields: [["Transfer mode", "WORK batch v1"], ["Credit", "WORK"], ["Exact quantity", "2 WORK"]] });
  await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [ACTION_RECOVERY_STORAGE_KEY, JSON.stringify([batch])]);
  await installWallet(page);
  await installApiFixtures(page);
  await page.route(`**/api/v1/tx/${batch.txid}/status*`, route => route.fulfill({ json: { status: answer.status, confirmed: answer.status === "confirmed" } }));
  await openConnected(page, "/?infinity=1");
  await bondForm(page).getByLabel("Proofs", { exact: true }).fill("546");
  await bondWork(page).fill("5");
  await expect(bondStatus(page)).toHaveText("An earlier WORK batch is unknown or pending. Check Transaction recovery before spending more WORK. The full batch remains protected. Enter 0 for a bond without WORK.");
  await expect(createBond(page)).toBeDisabled();
}

test("Bond with WORK: an earlier WORK batch that still waits is the named reason, until it is confirmed", async ({ page }) => {
  const answer = { status: "pending" };
  await openBondWithWaitingBatch(page, answer);
  answer.status = "confirmed";
  await revealActionRecovery(page);
  await page.getByRole("button", { name: "Check transaction status" }).click();
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key))[0].status, ACTION_RECOVERY_STORAGE_KEY)).toBe("confirmed");
  // The next wallet read opens the form.
  await expect.poll(async () => {
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    return bondStatus(page).count();
  }, { intervals: [1_100] }).toBe(0);
  await expectSignedBond(page, "powb", "50000000000000000");
});

test("Bond with WORK: an earlier WORK batch that still waits leaves a bond without WORK open", async ({ page }) => {
  await openBondWithWaitingBatch(page, { status: "pending" });
  await bondWork(page).fill("0");
  await expectSignedBond(page, "powb");
});

test("Bond with WORK: the warning of a failed WORK state read ends when no WORK is attached", async ({ page }) => {
  await openBondWithWork(page, "/?inception=1", "5");
  await expect(createBond(page)).toBeEnabled();
  const warning = page.getByText(/Exact-tip actions remain unavailable/u);
  const reads = await breakReads(page, url => url.pathname === "/api/v1/work-floor");
  await reads.again("bad");
  await expect(warning.first()).toBeVisible();
  await bondWork(page).fill("0");
  await expect(warning).toHaveCount(0);
  // A read that is still on its way when the amount goes must not bring the warning back.
  reads.mode = "good";
  await bondWork(page).fill("5");
  await expect(createBond(page)).toBeEnabled();
  await reads.again("held");
  await expect.poll(() => reads.waiting).toBe(true);
  await bondWork(page).fill("0");
  const answer = page.waitForResponse(response => response.url().includes("/api/v1/work-floor") && response.status() === 503);
  reads.release();
  await answer;
  await page.waitForTimeout(500);
  await expect(warning).toHaveCount(0);
});

test("Bond with WORK: the warning of a failed WORK state read stays when an amount is typed again meanwhile", async ({ page }) => {
  await openBondWithWork(page, "/?inception=1", "5");
  await expect(createBond(page)).toBeEnabled();
  const reads = await breakReads(page, url => url.pathname === "/api/v1/work-floor");
  await reads.again("held");
  await expect.poll(() => reads.waiting).toBe(true);
  await bondWork(page).fill("");
  await bondWork(page).fill("6");
  // Only this read fails. No later one can show the warning in its place.
  reads.mode = "good";
  reads.release();
  await expect(page.getByText(/Exact-tip actions remain unavailable/u).first()).toBeVisible();
});

// Only approved senders attach WORK to an Infinity Bond. This wallet is an ordinary one.
const ORDINARY = SMALL_LETTERS[0];
async function openInceptionAsOrdinaryWallet(page) {
  await installWallet(page);
  await page.addInitScript(address => {
    window.unisat.getAccounts = window.unisat.requestAccounts = async () => window.__accounts ?? [address];
  }, ORDINARY);
  await installApiFixtures(page);
  await page.route("**/api/v1/token**", route => {
    const wallet = new URL(route.request().url());
    if (wallet.searchParams.get("wallet") !== "1" || !wallet.href.includes(ORDINARY)) return route.fallback();
    return route.fulfill({ json: JSON.parse(JSON.stringify(authoritativeWorkState()).replaceAll(SENDER, ORDINARY)) });
  });
  await page.goto("/?folder=inception");
  await expect(page.locator(".topbar-wallet-button")).toContainText(ORDINARY.slice(0, 8), { timeout: 40_000 });
  await bondForm(page).getByLabel("Proofs", { exact: true }).fill("546");
  await bondWork(page).fill("5");
  await expect(createBond(page)).toBeEnabled();
}

test("Bond with WORK: a wallet whose WORK is gone is told that it needs some", async ({ page }) => {
  await openInceptionAsOrdinaryWallet(page);
  let gone = true;
  await page.route("**/api/v1/token**", route => {
    if (!gone || new URL(route.request().url()).searchParams.get("wallet") !== "1") return route.fallback();
    // The API lists no holder row for this wallet, only its transfers, and a receipt that says 0.
    const state = JSON.parse(JSON.stringify(authoritativeWorkState()));
    Object.assign(state.canonicalWorkCapacities[0], { address: ORDINARY, confirmedBalanceSubatoms: "0", transferableBalanceSubatoms: "0" });
    const move = (txid, senderAddress, recipientAddress) => ({ txid, senderAddress, recipientAddress, amountSubatoms: "1000000000000000000",
      amountStorageModel: WORK_STORAGE_MODEL, amountVersion: "send3", blockHeight: 960_000, blockIndex: 1, confirmed: true, createdAt: NOW,
      network: "livenet", paidSats: 546, registryAddress: WORK_REGISTRY, ticker: "WORK", tokenId: WORK_TOKEN_ID });
    return route.fulfill({ json: { ...state, holders: [], transfers: [move("a".repeat(64), SENDER, ORDINARY), move("b".repeat(64), ORDINARY, SENDER)] } });
  });
  const readAgain = async () => { await page.waitForTimeout(1_100); await page.evaluate(() => window.dispatchEvent(new Event("focus"))); };
  await readAgain();
  await expect(bondStatus(page)).toHaveText("A confirmed WORK balance is required to attach WORK to an Inception Bond.");
  await expect(bondForm(page).locator("#bond-work-balance-note")).toContainText("0.0000000000000000 spendable WORK.");
  await expect(createBond(page)).toBeDisabled();
  await bondWork(page).fill("0");
  await expect(createBond(page)).toBeEnabled();
  await bondWork(page).fill("5");
  gone = false;
  await readAgain();
  await expect(bondStatus(page)).toHaveCount(0);
  await expect(createBond(page)).toBeEnabled();
});

test("Bond with WORK: sending a bond ends only the amount it carried", async ({ page }) => {
  await openInceptionAsOrdinaryWallet(page);
  const funding = new bitcoin.Transaction();
  funding.addInput(Buffer.alloc(32, 7), 0);
  funding.addOutput(bitcoin.address.toOutputScript(ORDINARY), 100_000n);
  await page.route(`**/api/v1/address/${ORDINARY}/utxo*`, route => route.fulfill({ json: [{ txid: funding.getId(), vout: 0, value: 100_000,
    status: { block_hash: HASH, block_height: 960_000, confirmed: true } }] }));
  await page.route(`**/api/v1/tx/${funding.getId()}/hex*`, route => route.fulfill({ json: { hex: funding.toHex() } }));
  await page.route("**/api/v1/broadcast/tx*", route => route.fulfill({ json: { source: "node",
    txid: bitcoin.Transaction.fromHex(route.request().postDataJSON().txHex).getId() } }));
  await page.exposeFunction("fixtureFinishBond", hex => {
    const psbt = bitcoin.Psbt.fromHex(hex);
    for (let index = 0; index < psbt.inputCount; index++) psbt.updateInput(index, { finalScriptWitness:
      Buffer.concat([Buffer.from([2, 72]), Buffer.alloc(72, 1), Buffer.from([33]), Buffer.alloc(33, 2)]) });
    return psbt.toHex();
  });
  await page.evaluate(() => { window.unisat.signPsbt = async hex => {
    await new Promise(resolve => { window.__sign = resolve; });
    window.__sign = undefined;
    return window.fixtureFinishBond(hex);
  }; });
  const send = async (words, whileTheWalletAsks = async () => {}) => {
    await createBond(page).click();
    await expect.poll(() => page.evaluate(() => Boolean(window.__sign))).toBe(true);
    await whileTheWalletAsks();
    await page.evaluate(() => window.__sign());
    await expect(page.locator(".status-text").first()).toContainText(words);
  };
  await openComputerApp(page, "Infinity");
  await expect(bondForm(page)).toContainText("POWB credit");
  await send("546 proof Infinity Bond broadcast");
  await openComputerApp(page, "Inception");
  await expect(bondWork(page)).toHaveValue("5");
  await send("with 5.0000000000000000 WORK broadcast", () => bondWork(page).fill("7"));
  await expect(bondWork(page)).toHaveValue("7");
  await send("with 7.0000000000000000 WORK broadcast");
  await expect(bondWork(page)).toHaveValue("0");
});

test("Bond with WORK: an amount typed for Inception stays out of Infinity, and belongs to one wallet", async ({ page }) => {
  await openInceptionAsOrdinaryWallet(page);
  await openComputerApp(page, "Infinity");
  await expect(bondForm(page)).toContainText("POWB credit");
  await expect(bondWork(page)).toHaveCount(0);
  await expect(bondForm(page)).not.toContainText("WORK attached");
  await expect(createBond(page)).toBeEnabled();
  await openComputerApp(page, "Inception");
  await expect(bondWork(page)).toHaveValue("5");
  await expect(bondForm(page)).toContainText("WORK attached");
  const switchAccount = accounts => page.evaluate(next => { window.__accounts = next; window.__mailComposeFixture.emit("accountsChanged"); }, accounts);
  // A locked wallet names no account. The same one finds its amount again.
  await switchAccount([]);
  await expect(bondWork(page)).toHaveCount(0);
  await expect(bondStatus(page)).toHaveCount(0);
  await expect(createBond(page)).toBeDisabled();
  await switchAccount([ORDINARY]);
  await expect(bondWork(page)).toHaveValue("5");
  await expect(createBond(page)).toBeEnabled();
  await switchAccount([SENDER]);
  await expect(page.locator(".topbar-wallet-button")).toContainText("1BPVvi1G");
  await expect(bondWork(page)).toHaveValue("0");
});

test("Bond with WORK: a mistyped or too large amount never creates a bond without WORK", async ({ page }) => {
  await openBondWithWork(page, "/?inception=1", "1,5");
  const work = bondWork(page);
  for (const amount of ["1,5", "0.00000000000000001", "-1", "abc"]) {
    await work.fill(amount);
    await expect(bondStatus(page)).toContainText("Enter a WORK amount using up to 16 decimal places");
    await expect(createBond(page)).toBeDisabled();
  }
  await work.fill("101");
  await expect(bondStatus(page)).toHaveText("WORK attachment 101.0000000000000000 exceeds 100.0000000000000000 spendable WORK.");
  await expect(createBond(page)).toBeDisabled();
  await work.fill("");
  await expect(createBond(page)).toBeEnabled();
  expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
});

const mailWork = page => page.locator("form.compose-pane").getByLabel("WORK each", { exact: true });
const mailSend = page => page.locator(".mail-send-button");
const mailStatus = page => page.locator("#compose-send-status");
const mailRecords = async page => opReturnPayloads(await capturedPsbt(page)).filter(record => record.startsWith("pwt1:"));
const UNREADABLE_BALANCE = "Your spendable WORK cannot be read right now. This page tries again by itself. Enter 0 to send without WORK.";

async function openMailWithWork(page, amount) {
  await installWallet(page); await installApiFixtures(page); await openConnectedCompose(page);
  await fillReadyMail(page, amount);
}

test("Mail with WORK: the typed amount stays while the balance cannot be read, and goes out with the letter", async ({ page }) => {
  await openMailWithWork(page, "0.5");
  await expect(mailSend(page)).toBeEnabled();
  const reads = await breakWalletReads(page);
  await reads.again("bad");
  await expect(mailStatus(page)).toHaveText(UNREADABLE_BALANCE);
  await expect(mailWork(page)).toHaveValue("0.5");
  await expect(mailWork(page)).toHaveAccessibleDescription(UNREADABLE_BALANCE);
  await expect(mailSend(page)).toBeDisabled();
  // The field stays under the cursor while its text passes through "0".
  await mailWork(page).press("ControlOrMeta+a");
  await mailWork(page).pressSequentially("0.25");
  await expect(mailWork(page)).toHaveValue("0.25");
  await expect(mailSend(page)).toBeDisabled();
  await mailWork(page).fill("0");
  await expect(mailSend(page)).toBeEnabled();
  await mailWork(page).fill("0.5");
  await expect(mailSend(page)).toBeDisabled();
  await reads.again("good");
  await expect(mailSend(page)).toBeEnabled();
  await mailSend(page).click();
  expect(await mailRecords(page)).toEqual([`pwt1:send3:${WORK_TOKEN_ID}:5000000000000000:${RECIPIENT}`]);
});

test("Mail with WORK: a failed balance read leaves an open review alone", async ({ page }) => {
  await openMailWithWork(page, "0.5");
  await mailSend(page).click();
  const review = page.getByRole("dialog", { name: "Review mail transaction" });
  await expect(review.locator(".review-work")).toContainText("0.5 WORK");
  const reads = await breakWalletReads(page);
  await reads.again("bad");
  await expect(mailStatus(page)).toHaveText(UNREADABLE_BALANCE);
  await expect(review).toBeVisible();
  reads.mode = "good";
  expect(await mailRecords(page)).toEqual([`pwt1:send3:${WORK_TOKEN_ID}:5000000000000000:${RECIPIENT}`]);
});

test("Mail with WORK: an earlier WORK batch that still waits is the named reason", async ({ page }) => {
  await openMailWithWork(page, "0.5");
  await expect(mailSend(page)).toBeEnabled();
  const batch = actionRecoveryReceipt("c".repeat(64), { key: "credit-transfer:batch", title: "Review WORK batch",
    fields: [["Transfer mode", "WORK batch v1"], ["Credit", "WORK"], ["Exact quantity", "1 WORK"]] });
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [ACTION_RECOVERY_STORAGE_KEY, JSON.stringify([batch])]);
  await (await breakWalletReads(page)).again("good");
  await expect(mailStatus(page)).toHaveText(/^An earlier WORK batch is unknown or pending\. .+ Enter 0 to send without WORK\.$/u);
  await expect(mailWork(page)).toHaveValue("0.5");
  await expect(mailSend(page)).toBeDisabled();
});

test("Mail with WORK: another network keeps the typed amount and says why Send is closed", async ({ page }) => {
  await openMailWithWork(page, "0.5");
  await expect(mailSend(page)).toBeEnabled();
  const chooseNetwork = async (from, to) => {
    await page.getByRole("button", { name: `Open network menu. Current network: ${from}`, exact: true }).click();
    await page.getByRole("menuitem", { name: new RegExp(`^${to}`, "u") }).click();
    await expect(page.getByRole("button", { name: `Open network menu. Current network: ${to}`, exact: true })).toBeVisible();
  };
  await chooseNetwork("Mainnet", "Testnet4");
  await expect(mailStatus(page)).toContainText("WORK can be attached on mainnet only. Enter 0 to send without WORK.");
  await expect(mailWork(page)).toHaveValue("0.5");
  await expect(mailSend(page)).toBeDisabled();
  await chooseNetwork("Testnet4", "Mainnet");
  await expect(mailWork(page)).toHaveValue("0.5");
  await expect(mailSend(page)).toBeEnabled();
});

for (const amount of ["0.5", "1,5"]) test(`Mail with WORK: a typed amount of ${amount} belongs to one wallet, which finds it again in Drafts`, async ({ page }) => {
  await openMailWithWork(page, amount);
  const switchAccount = accounts => page.evaluate(next => {
    window.unisat.getAccounts = window.unisat.requestAccounts = async () => next;
    window.__mailComposeFixture.emit("accountsChanged");
  }, accounts);
  await switchAccount([RECIPIENT]);
  await expect(page.locator(".topbar-wallet-button")).toContainText("1F1p9UEH");
  await page.locator(".compose-button:visible").first().click();
  await expect(page.getByLabel("From")).toHaveValue(RECIPIENT);
  await expect(mailWork(page)).toHaveCount(0);
  await switchAccount([]);
  await expect(page.locator(".topbar-wallet-button")).not.toContainText("1F1p9UEH");
  await switchAccount([SENDER]);
  await expect(page.locator(".topbar-wallet-button")).toContainText("1BPVvi1G");
  await page.locator(".sidebar").getByRole("button", { name: /^Drafts/u }).click();
  await expect(mailWork(page)).toHaveValue(amount);
  await expect(mailSend(page)).toBeEnabled({ enabled: amount === "0.5" });
});

test("Mail with WORK: a wallet whose WORK is gone keeps the typed amount and says why Send is closed", async ({ page }) => {
  await openMailWithWork(page, "0.5");
  await expect(mailSend(page)).toBeEnabled();
  await page.route("**/api/v1/token**", route => {
    if (new URL(route.request().url()).searchParams.get("wallet") !== "1") return route.fallback();
    const state = JSON.parse(JSON.stringify(authoritativeWorkState()));
    Object.assign(state.canonicalWorkCapacities[0], { confirmedBalanceSubatoms: "0", transferableBalanceSubatoms: "0" });
    return route.fulfill({ json: { ...state, holders: [] } });
  });
  await page.waitForTimeout(1_100);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(mailStatus(page)).toContainText("exceeds 0.0000000000000000 spendable WORK");
  await expect(mailWork(page)).toHaveValue("0.5");
  await expect(mailSend(page)).toBeDisabled();
});

for (const amount of ["1,5", "0.5"]) {
  test(`Mail with WORK: a letter with ${amount} comes back with it from another app, from Publish and after a reload`, async ({ page }) => {
    await openMailWithWork(page, amount);
    const expectLetter = async () => {
      await expect(mailWork(page)).toHaveValue(amount);
      if (amount === "0.5") return expect(mailSend(page)).toBeEnabled();
      await expect(mailStatus(page)).toContainText("Enter a WORK amount using up to 16 decimal places");
      await expect(mailSend(page)).toBeDisabled();
    };
    await expectLetter();
    await openComputerApp(page, "IDs");
    await expect(page.locator("form.compose-pane")).toHaveCount(0);
    await openComputerApp(page, "Mail");
    await expectLetter();
    await page.getByLabel("Compose type").selectOption("publish");
    await page.getByRole("button", { name: "Back to Mail", exact: true }).click();
    await expectLetter();
    await page.goto("/");
    await page.locator(".onboarding-pane").getByRole("button", { name: "Connect UniSat" }).click();
    await expect(page.locator(".topbar-wallet-button")).toContainText("1BPVvi1G");
    await page.locator(".sidebar").getByRole("button", { name: /^Drafts/u }).click();
    await expectLetter();
  });
}

async function checkWholeEntries(page, field, submit, values) {
  for (const text of values) {
    await field.fill(text);
    await expect(field).toHaveValue(text);
    await expect(submit).toBeDisabled();
    expect(await field.evaluate(input => input.checkValidity())).toBe(false);
  }
  await field.evaluate(input => input.form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
}

for (const route of ["/?token=1", "/?folder=token"]) {
  test(`Whole credit amounts use the entered supply, mint and proof price on ${route}`, async ({ page }) => {
    await installWallet(page);
    await installApiFixtures(page);
    await openConnected(page, route);
    const form = page.locator("#credit-create");
    const submit = form.locator("button[type=submit]");
    await form.getByRole("button", { name: "Use 21M template" }).click();
    await form.getByLabel("Ticker", { exact: true }).fill("FIXTURE");
    await form.getByLabel(/^Credit registry/u).fill(RECIPIENT);
    for (const [label, good, example] of [["Max supply", "21000000", "21.000.000"], ["Mint amount", "1000", "1.000"], ["Mint price proofs", "1000", "1,000"]]) {
      const field = form.getByLabel(label, { exact: true });
      await expect(submit).toBeEnabled();
      await checkWholeEntries(page, field, submit, [example, "1e3", "", "0", "-1", "9007199254740993", "1000.000"]);
      await field.fill(good);
    }
    await submit.click();
    await expect.poll(() => page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(1);
    for (const label of ["Max supply", "Mint amount", "Mint price proofs"]) {
      await expect(form.getByLabel(label, { exact: true })).toBeDisabled();
    }
    await expect(form.getByRole("button", { name: "Use 21M template" })).toBeDisabled();
    const hex = await page.evaluate(() => window.__mailComposeFixture.psbtHexes[0]);
    expect(opReturnPayloads(hex)).toContain(`pwt1:create:FIXTURE:21000000:1000:1000:${RECIPIENT}`);
  });
}

for (const route of ["/?infinity=1", "/?inception=1", "/?folder=infinity", "/?folder=inception"]) {
  test(`Whole bond proofs are kept separate from decimal WORK on ${route}`, async ({ page }) => {
    await openBondWithWork(page, route, "0");
    const field = bondForm(page).getByLabel("Proofs", { exact: true });
    await checkWholeEntries(page, field, createBond(page), ["1.000.000", "1e3", "1,000", "", "9007199254740993", "1.000"]);
    await field.fill("1234");
    await expect(createBond(page)).toBeEnabled();
    await expectSignedBond(page, route.includes("infinity") ? "powb" : "incb");
    await expect(field).toBeDisabled();
    const hex = await page.evaluate(() => window.__mailComposeFixture.psbtHexes[0]);
    const tx = bitcoin.Psbt.fromHex(hex);
    expect(tx.txOutputs.some(output => Number(output.value) === 1234)).toBe(true);
  });
}

test("Whole proofs each remain editable across Mail, Drafts and a reload", async ({ page }) => {
  await openMailWithWork(page, "0.5");
  const field = page.getByLabel("Proofs each", { exact: true });
  await expect(mailSend(page)).toBeEnabled();
  await checkWholeEntries(page, field, mailSend(page), ["546,000", "1e3", "", "9007199254740993", "546.000"]);
  await page.goto("/");
  await page.locator(".onboarding-pane").getByRole("button", { name: "Connect UniSat" }).click();
  await expect(page.locator(".topbar-wallet-button")).toContainText("1BPVvi1G");
  await page.locator(".sidebar").getByRole("button", { name: /^Drafts/u }).click();
  await expect(field).toHaveValue("546.000");
  await expect(mailWork(page)).toHaveValue("0.5");
  await expect(mailSend(page)).toBeDisabled();
  await field.fill("765");
  await mailSend(page).click();
  const review = page.getByRole("dialog", { name: "Review mail transaction" });
  await expect(review).toContainText("765 proofs");
  await expect(review.locator(".review-work")).toContainText("0.5 WORK");
  expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
});

test.describe("Mail draft recovery", () => {
  const txid = "8".repeat(64);
  const addresses = [RECIPIENT, ...SMALL_LETTERS];
  const payments = addresses.map(address => ({ address, display: address, amountSats: 1000 }));
  const credits = addresses.map(recipientAddress => ({ recipientAddress, amount: 1e-16,
    amountSubatoms: "1", tokenId: WORK_TOKEN_ID, ticker: "WORK", registryAddress: WORK_REGISTRY, paidSats: 0 }));
  const saved = { txid, from: SENDER, to: RECIPIENT + " +1", network: "livenet", createdAt: NOW,
    status: "dropped", amountSats: 3000, feeRate: 1.5, memo: "A letter for three", subject: "Shared letter",
    recipients: payments, toRecipients: payments.slice(0, 2), ccRecipients: payments.slice(2),
    attachedCredits: credits };
  const draft = page => page.evaluate(sender =>
    JSON.parse(localStorage.getItem("proofofwork.draft.v1:livenet:" + sender) ?? "null"), SENDER);

  async function openRecord(page, changes = {}, receipt = false, outbox = false) {
    await page.setViewportSize({ width: 1440, height: 980 });
    await installWallet(page);
    await installApiFixtures(page, { mailBatchMode: "ready" });
    await page.route("**/api/v1/tx/" + txid + "/status*", route => route.fulfill({ json: { status: "dropped" } }));
    await page.addInitScript(record => localStorage.setItem("proofofwork.sent.v5", JSON.stringify([record])),
      { ...saved, ...changes });
    if (receipt) {
      await seedActionRecovery(page, [actionRecoveryReceipt(txid, {
        key: "mail-work-batch:" + txid, title: "Mail WORK attachment", status: "dropped",
        fields: [["Transfer mode", "Mail WORK batch v1"], ["Mail To", addresses.slice(0, 2).join(", ")],
          ["Mail CC", addresses[2]], ["WORK each", "0.0000000000000001"], ["Total WORK", "0.0000000000000003"],
          ["Recipients", JSON.stringify(addresses.map((address, i) => ({ address, label: address, role: i === 2 ? "CC" : "To" })))],
          ["WORK registry payment", "546 proofs"]],
      })]);
    }
    await openConnectedCompose(page);
    if (receipt && !outbox) {
      await page.getByLabel("Proofs each", { exact: true }).fill("7777");
      const panel = page.locator(".action-recovery-panel");
      await panel.locator(".action-recovery-disclosure > summary").click();
      await panel.locator(".action-recovery-history > summary").click();
      return panel.getByRole("button", { name: "Restore task fields" });
    }
    await page.locator("nav.folders").getByRole("button", { name: /^Outbox/u }).click();
    await page.locator(".message-row").filter({ hasText: saved.subject }).click();
    return page.locator(".reader").getByRole("button", { name: "Rebuild Draft" });
  }

  for (const receipt of [false, true]) {
    test((receipt ? "Retained Mail task" : "Outbox") + " restores To, CC and exact amounts through review", async ({ page }) => {
      const button = await openRecord(page, receipt ? { recipients: undefined } : {}, receipt);
      await button.click();
      await expect(page.getByRole("combobox", { name: "To", exact: true })).toHaveValue(addresses.slice(0, 2).join(", "));
      await expect(page.getByRole("combobox", { name: "CC", exact: true })).toHaveValue(addresses[2]);
      await expect(page.getByLabel("Proofs each", { exact: true })).toHaveValue("1000");
      await expect(mailWork(page)).toHaveValue("0.0000000000000001");
      await expect.poll(() => draft(page)).toMatchObject({ amountSats: 1000, feeRate: 1.5,
        workAmount: "0.0000000000000001", subject: saved.subject, memo: saved.memo });
      await mailSend(page).click();
      const review = page.getByRole("dialog", { name: "Review mail transaction" });
      await expect(review.locator(".review-value-row code")).toHaveText(Array(3).fill("1000 proofs"));
      await expect(review.locator(".review-work code")).toHaveText(Array(3).fill("0.0000000000000001 WORK"));
      await expect(review.locator(".review-fields")).toContainText("0.0000000000000003 WORK");
      expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
      await review.getByRole("button", { name: "Continue to wallet" }).click();
      await expect.poll(() => page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(1);
      const hex = await page.evaluate(() => window.__mailComposeFixture.psbtHexes[0]);
      const tx = bitcoin.Psbt.fromHex(hex);
      expect(tx.txOutputs.slice(0, addresses.length).map(output => [output.address, output.value]))
        .toEqual(addresses.map(address => [address, 1000n]));
      const batch = parseWorkMailBatchPayload(opReturnPayloads(hex).find(item => item.startsWith("pwt1:mailbatch1:")));
      expect(batch.recipients.map(row => row.recipientAddress)).toEqual(addresses);
      expect(batch.totalAmountSubatoms).toBe("3");
      expect(tx.txOutputs.filter(output => output.address === WORK_REGISTRY && output.value === 546n)).toHaveLength(1);
    });
  }

  test("Single-address history retains its payment and legacy WORK precision", async ({ page }) => {
    const button = await openRecord(page, { to: RECIPIENT, recipients: undefined, toRecipients: undefined,
      ccRecipients: undefined, amountSats: 1234, attachedCredits: [{ ...credits[0],
        amountSubatoms: undefined, amountAtoms: "12345678", amount: 0.12345678 }] });
    await button.click();
    await expect(page.getByLabel("Proofs each", { exact: true })).toHaveValue("1234");
    await expect(mailWork(page)).toHaveValue("0.12345678");
    await expect(page.getByRole("combobox", { name: "To", exact: true })).toHaveValue(RECIPIENT);
  });

  test("Outbox uses matching retained WORK for a letter with saved recipients", async ({ page }) => {
    const button = await openRecord(page, { attachedCredits: undefined }, true, true);
    await button.click();
    await expect(mailWork(page)).toHaveValue("0.0000000000000001");
    await expect(page.getByLabel("Proofs each", { exact: true })).toHaveValue("1000");
    expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
  });

  for (const [name, changes, receipt, outbox] of [
    ["inconsistent recipient labels", { toRecipients: [payments[0], { ...payments[1], display: RECIPIENT }] }],
    ["a different message type", { socialMode: true }],
    ["a different order in the receipt", { toRecipients: payments.slice(0, 2).reverse() }, true, true],
    ["different payments", { recipients: [{ ...payments[0], amountSats: 998 }, { ...payments[1], amountSats: 1002 }, payments[2]] }],
    ["partial WORK", { attachedCredits: credits.slice(0, 2) }],
    ["incomplete payment history", { recipients: undefined, toRecipients: undefined, ccRecipients: undefined }, true],
    ["different WORK amounts", { attachedCredits: [{ ...credits[0], amountSubatoms: "2" }, ...credits.slice(1)] }, true],
  ]) {
    test("Mail retains the existing draft for " + name, async ({ page }) => {
      const button = await openRecord(page, changes, receipt, outbox);
      const before = await draft(page);
      await button.click();
      await expect(page.getByText(/Mail could not restore each recipient’s payment/u).first()).toBeVisible();
      expect(await draft(page)).toEqual(before);
      expect(await page.evaluate(() => window.__mailComposeFixture.signCalls)).toBe(0);
    });
  }
});
