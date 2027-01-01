import { expect, test } from "@playwright/test";
import * as bitcoin from "bitcoinjs-lib";
import { composerAppearance, composerViewports, expectAlignedFields, expectComposerContained, expectFeePresetsContained } from "../fixtures/composerGeometry.mjs";

const address = "1KNkUBREnfno2BeV7QsBf8XCWZN6YFfxPH";
const txid = "a".repeat(64);
const exact = "4,802,340,515,477.67622546 proofs";
async function fixture(page) {
  await page.route("**/api/v1/**", async (route) => {
    if (route.request().method() !== "GET") return route.abort("blockedbyclient");
    const url = new URL(route.request().url());
    if (url.pathname !== "/api/v1/boost") return route.fulfill({ json: { records: [], listings: [] } });
    const item = { authorAddress: address, authorId: "armyofyouth", confirmed: true,
      createdAt: "2026-09-26T12:00:00Z", kind: "boost-post", txid,
      text: "Building the ProofOfWork Computer. Every post carries a proof you can inspect.",
      proofSignalQ8: "480234051547767622546", totalSignalQ8: "480234051547767622546",
      likeCount: 3, replyCount: 2, reboostCount: 1, followerCount: 22 };
    await route.fulfill({ json: { complete: true, items: [item], totalCount: 1, hasMore: false,
      network: "livenet", indexedAt: "2026-09-26T12:00:00Z", stats: { total: 1, confirmed: 1, pending: 0 },
      signalStats: { totalSignalQ8: item.totalSignalQ8, proofSignalQ8: item.proofSignalQ8, workSignalSubatoms: "0" },
      ...(url.searchParams.has("profile") ? { mode: "profile", profileSubject: { address, id: "armyofyouth", name: "armyofyouth@proofofwork.me", followerCount: 22, followingCount: 6, totalSignalQ8: item.totalSignalQ8 }, profileTabs: { boosts: 1, replies: 0, purchased: 0, likes: 3, "replies-to": 0 } } : {}) } });
  });
}

async function openDraft(page, text) {
  await expect(page.locator(".boost-compose-surface")).toBeVisible();
  const fab = page.getByRole("button", { name: "Create Boost", exact: true });
  if (await fab.isVisible()) {
    await fab.click();
    await page.getByRole("dialog", { name: "What’s happening?" }).getByRole("textbox", { name: "Boost text", exact: true }).fill(text);
  } else {
    await page.getByRole("textbox", { name: "Boost text", exact: true }).fill(text);
    await page.getByRole("button", { name: "Review Boost", exact: true }).click();
  }
}

for (const width of [320, 390, 960, 1440]) {
  test(`social feed keeps evidence accessible and fits ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    await fixture(page);
    await page.goto("/?boost=1");
    const post = page.getByTestId("boost-post");
    await expect(post).toBeVisible();
    const signal = post.locator(".boost-post-head-actions [title]").first();
    await expect(signal).toHaveAttribute("title", exact);
    await expect(signal).toHaveText("4.80T proofs");
    await expect(post.locator(".boost-proof-record")).toBeHidden();
    await post.locator(".boost-proof-details > summary").click();
    await expect(post.locator(".boost-proof-record")).toContainText(txid);
    await expect(post.locator(".boost-signal-row")).toContainText(exact);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await post.locator(".boost-proof-details > summary").press("Enter");
    await expect(post.locator(".boost-proof-record")).toBeHidden();
    await post.getByLabel("More Boost actions").click();
    await expect(post.getByRole("link", { name: "TX", exact: true })).toHaveAttribute("href", new RegExp(txid));
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await post.getByLabel("More Boost actions").click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
    if (width < 1120) await expect(page.locator(".boost-discovery-content")).toBeHidden();
    await page.screenshot({ path: testInfo.outputPath("feed.png"), fullPage: true });
    await openDraft(page, "A draft worth proving.");
    const composer = page.getByRole("dialog", { name: "What’s happening?" });
    await expect(composer.getByRole("textbox", { name: "Boost text" })).toHaveValue("A draft worth proving.");
    await composer.getByText("Preview Boost", { exact: true }).click();
    await expect(composer.locator(".boost-composer-preview p")).toHaveText("A draft worth proving.");
    await expect(composer.getByRole("button", { name: "Post", exact: true })).toBeDisabled();
    await expect(composer.getByRole("button", { name: "Connect to post" })).toBeVisible();
    await page.keyboard.press("Escape");
    await page.goto(`/?boost=1&profile=${address}`);
    await expect(page.locator(".boost-profile-copy h2")).toContainText("armyofyouth");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
    await page.screenshot({ path: testInfo.outputPath("profile.png"), fullPage: true });
  });
}

for (const embedded of [false, true]) for (const theme of ["light", "dark"]) {
  for (const viewport of composerViewports) {
    test(`composer alignment: Boost ${embedded ? "Computer" : "standalone"} ${theme} ${viewport.width}x${viewport.height}`, async ({ page }, testInfo) => {
      await page.setViewportSize(viewport);
      await composerAppearance(page, theme);
      await fixture(page);
      await page.goto(`/?${embedded ? "folder=boost" : "boost=1"}`);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await openDraft(page, "A private draft.");
      for (const quote of [false, true]) {
        const form = page.getByRole("dialog", { name: quote ? "Add a comment" : "What’s happening?", exact: true });
        await expect(form).toBeVisible();
        await form.getByRole("textbox", { name: "Boost text", exact: true }).fill("A private draft.");
        const proofs = form.getByLabel("Proof signal", { exact: true });
        const work = form.getByLabel("WORK signal", { exact: true });
        await proofs.fill("123456789");
        await work.fill("0.1234567890123456");
        await expectAlignedFields(proofs, work, { equalWidths: true });
        const counter = await form.locator(".counter").boundingBox();
        const signals = await form.locator(".boost-composer-signals").boundingBox();
        expect(counter.y + counter.height).toBeLessThanOrEqual(signals.y);
        await expectFeePresetsContained(form);
        await expectComposerContained(page, form, viewport);
        await form.getByRole("button", { name: "0.5 proofs/vB", exact: true }).click();
        await expect(form.getByLabel("Fee proofs/vB", { exact: true })).toHaveValue("0.5");
        await expect(proofs).toHaveValue("123456789");
        await expect(work).toHaveValue("0.1234567890123456");
        await expect(form.getByRole("textbox", { name: "Boost text", exact: true })).toHaveValue("A private draft.");
        if (embedded && theme === "light" && viewport.width === 320 && !quote) {
          const filename = `${"exact-long-attachment-name-".repeat(4)}.txt`;
          await form.locator('input[type="file"]').setInputFiles({ name: filename,
            mimeType: "text/plain", buffer: Buffer.from("Unsent fixture attachment") });
          await expect(form.locator(".boost-post-attachment-selected")).toContainText(filename);
          await expectComposerContained(page, form, viewport);
          const remove = form.getByRole("button", { name: "Remove Boost attachment", exact: true });
          await remove.scrollIntoViewIfNeeded();
          await expect(remove).toBeInViewport();
          await page.screenshot({ path: testInfo.outputPath("boost-long-attachment.png") });
          await remove.click();
          await expect(form.locator(".boost-post-attachment-selected")).toHaveCount(0);
          await expect(form.getByRole("textbox", { name: "Boost text", exact: true })).toHaveValue("A private draft.");
          await expect(proofs).toHaveValue("123456789");
          await expect(work).toHaveValue("0.1234567890123456");
          expect(await page.evaluate(() => typeof window.unisat)).toBe("undefined");
        }
        await proofs.scrollIntoViewIfNeeded();
        await page.screenshot({ path: testInfo.outputPath(quote ? "quote-fields.png" : "boost-fields.png") });
        const connect = form.getByRole("button", { name: "Connect to post", exact: true });
        await connect.scrollIntoViewIfNeeded();
        await expect(connect).toBeInViewport();
        await page.screenshot({ path: testInfo.outputPath(quote ? "quote-composer.png" : "boost-composer.png") });
        await page.keyboard.press("Escape");
        await expect(form).toHaveCount(0);
        if (!quote) {
          const post = page.getByTestId("boost-post");
          await post.getByRole("button", { name: "Reboost, 1 reboosts", exact: true }).focus();
          await page.keyboard.press("Enter");
          await post.getByRole("menuitem", { name: "Quote", exact: true }).focus();
          await page.keyboard.press("Enter");
        }
      }
    });
  }
}

// An ID can store its owner in capital letters. Records name an address by its exact text.
async function openBoostWithCapitalId(page, wallet, route) {
  const small = "bc1qfwytlzyr3ym3enz2eutwtjsf9kkf6uqkjydk3e", capitals = small.toUpperCase();
  const record = (id, ownerAddress) => ({ id, ownerAddress, receiveAddress: ownerAddress, confirmed: true, network: "livenet",
    txid: "b".repeat(64), amountSats: 1000, createdAt: "2026-10-06T12:00:00Z" });
  const funding = new bitcoin.Transaction();
  funding.addInput(Buffer.alloc(32, 1), 0);
  funding.addOutput(bitcoin.address.toOutputScript(wallet), 2_000_000n);
  const utxo = { txid: funding.getId(), vout: 0, value: 2_000_000, status: { confirmed: true } };
  await page.addInitScript(({ wallet, utxo }) => {
    window.offeredToWallet = [];
    window.unisat = { getAccounts: async () => [wallet], requestAccounts: async () => [wallet], getNetwork: async () => "livenet",
      getBitcoinUtxos: async () => [utxo], on() {}, removeListener() {},
      signPsbt: async hex => { window.offeredToWallet.push(hex); throw new Error("UI verification cannot sign"); } };
  }, { wallet, utxo });
  await fixture(page);
  await page.route("**/api/v1/**", async route => {
    const { pathname, searchParams } = new URL(route.request().url());
    if (pathname.endsWith("/utxo")) return route.fulfill({ json: [utxo] });
    if (pathname.endsWith("/hex")) return route.fulfill({ json: { hex: funding.toHex() } });
    if (pathname === "/api/v1/ids/boost") return route.fulfill({ json: { record: record("boost", address) } });
    if (pathname === "/api/v1/registry") return route.fulfill({ json: { network: "livenet", listings: [], records: [record("boost", address), record("alice", capitals)] } });
    if (pathname === "/api/v1/token") return route.fulfill({ json: { network: "livenet", authoritativeWallet: true, walletScoped: true, summaryOnly: true,
      source: "proof-indexer-wallet-token-overlay+proof-indexer-wallet-address-state", records: [], listings: [] } });
    if (pathname !== "/api/v1/boost") return route.fallback();
    const item = { authorAddress: wallet, currentOwnerAddress: wallet, confirmed: true, createdAt: "2026-09-26T12:00:00Z", kind: "boost-post",
      txid, text: "Fixture", proofSignalQ8: "54600000000", totalSignalQ8: "54600000000" };
    await route.fulfill({ json: { complete: true, items: [item], totalCount: 1, hasMore: false, network: "livenet", indexedAt: item.createdAt,
      stats: { total: 1, confirmed: 1, pending: 0 }, ...(searchParams.has("profile") ? { mode: "profile", profileTabs: { boosts: 1 },
        profileSubject: { address: capitals, id: "alice", followerCount: 0, followingCount: 0, viewerFollowsProfile: false, totalSignalQ8: "0" } } : {}) } });
  });
  page.on("dialog", dialog => dialog.accept());
  await page.goto(route);
  await page.getByRole("button", { name: "Connect UniSat", exact: true }).click();
  return { small, records: async () => {
    await expect.poll(() => page.evaluate(() => window.offeredToWallet.length)).toBe(1);
    return bitcoin.Psbt.fromHex(await page.evaluate(() => window.offeredToWallet[0])).txOutputs
      .filter(output => output.script[0] === 0x6a).map(output => Buffer.from(bitcoin.script.decompile(output.script)[1]).toString("utf8"));
  } };
}

async function transferBoostToAlice(page) {
  const post = page.getByTestId("boost-post");
  await post.getByLabel("More Boost actions").click();
  await post.getByRole("button", { name: "Transfer", exact: true }).click();
  const form = page.locator("form").filter({ has: page.getByRole("textbox", { name: "New owner address or ID" }) });
  await form.getByRole("textbox", { name: "New owner address or ID" }).fill("alice@proofofwork.me");
  await form.getByRole("button", { name: "Transfer", exact: true }).click();
}

test("a transfer or a follow by ID signs small letters when the ID stores capitals", async ({ page }) => {
  const { small, records } = await openBoostWithCapitalId(page, "1F1zepCJ8VPcPoeMt6G4BPKuE3CYAxCKNY", "/?boost=1");
  await transferBoostToAlice(page);
  expect(await records()).toEqual([`pwb1:t:${txid}:${small}`]);
  await page.goto("/?boost=1&profile=alice");
  await page.getByRole("button", { name: "Connect UniSat", exact: true }).click();
  await page.locator(".boost-follow-button").first().click();
  const [follow] = await records();
  expect(JSON.parse(Buffer.from(follow.split(":")[2], "base64url").toString("utf8"))).toMatchObject({ targetAddress: small, targetId: "alice" });
});

test("an ID that stores the own wallet in capitals is refused as the new owner", async ({ page }) => {
  await openBoostWithCapitalId(page, "bc1qfwytlzyr3ym3enz2eutwtjsf9kkf6uqkjydk3e", "/?boost=1");
  await transferBoostToAlice(page);
  await expect(page.getByText("Choose a different Boost owner.").first()).toBeVisible();
  expect(await page.evaluate(() => window.offeredToWallet)).toEqual([]);
});

test("a Boost is listed only for a whole price, and on a phone the field says why", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { records } = await openBoostWithCapitalId(page, "1F1zepCJ8VPcPoeMt6G4BPKuE3CYAxCKNY", "/?boost=1");
  const post = page.getByTestId("boost-post");
  await post.getByLabel("More Boost actions").click();
  await post.getByRole("button", { name: "List", exact: true }).click();
  const form = page.locator("form").filter({ has: page.getByRole("textbox", { name: "Price proofs" }) });
  const price = form.getByRole("textbox", { name: "Price proofs" }), list = form.getByRole("button", { name: "List", exact: true });
  for (const typed of ["12.345", "0", ""]) {
    await price.fill(typed);
    await list.click();
    await expect(price).toBeFocused();
    expect(await price.evaluate(field => field.validationMessage)).toBe("A price is a whole number of proofs, at least 1. Write 12345, not 12.345.");
  }
  expect(await page.evaluate(() => window.offeredToWallet)).toEqual([]);
  await price.fill("12345");
  await list.click();
  const [listing] = await records();
  expect(JSON.parse(Buffer.from(listing.split(":")[2], "base64url").toString("utf8"))).toMatchObject({ priceSats: 12345 });
});

const ownerWallet = "1F1zepCJ8VPcPoeMt6G4BPKuE3CYAxCKNY";
async function ownerForm(page, action) {
  const post = page.getByTestId("boost-post");
  // Connection replaces the public feed with the wallet-scoped one.
  await expect(post.getByTitle(action === "List" ? "List this Boost in AMO" : "Transfer this Boost")).toBeAttached();
  await post.getByLabel("More Boost actions").click();
  await post.getByRole("button", { name: action, exact: true }).click();
  return page.locator("form.boost-action-panel").filter({ hasText: action + " Boost" });
}

// Pause a read and the wallet prompt independently. The fixture only inspects
// the proposed transaction and always declines it.
async function pauseOwnerWallet(page) {
  await page.evaluate(() => {
    const check = new Promise(resolve => { window.resumeCheck = resolve; });
    const prompt = new Promise(resolve => { window.declinePrompt = resolve; });
    window.unisat.getNetwork = async () => { await check; return "livenet"; };
    window.unisat.signPsbt = async hex => {
      window.offeredToWallet.push(hex);
      await prompt;
      throw new Error("Wallet review ended.");
    };
  });
}

for (const action of ["List", "Transfer"]) {
  test(`Boost ${action} keeps one set of terms through wallet review`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => localStorage.setItem("proofofwork.social-fee.v1",
      JSON.stringify({ rate: 15, updatedAt: Date.now() })));
    const { records, small } = await openBoostWithCapitalId(page, ownerWallet, "/?boost=1");
    const form = await ownerForm(page, action);
    const input = form.getByLabel(action === "List" ? "Price proofs" : "New owner address or ID");
    const terms = action === "List" ? "12345" : "alice@proofofwork.me";
    await input.fill(terms);
    const submit = form.locator('button[type="submit"]');
    const fee = form.getByLabel("Fee proofs/vB");
    await expect(fee).toHaveValue("15");
    for (const raw of ["", "1,2,3", "0.01"]) {
      await fee.fill(raw);
      await expect(submit).toBeDisabled();
      await expect(form.getByRole("alert")).toContainText("Choose a miner fee");
    }
    await fee.fill("1,5");
    await expect(fee).toHaveValue("1.5");
    await expect(submit).toBeEnabled();
    await expectFeePresetsContained(form);
    await pauseOwnerWallet(page);
    await form.evaluate(node => { node.requestSubmit(); node.requestSubmit(); });
    const frozen = async () => {
      await expect(submit).toBeDisabled();
      await expect(input).toBeDisabled();
      await expect(input).toHaveValue(terms);
      await expect(fee).toBeDisabled();
      await expect(form.getByRole("button", { name: /^Close/u })).toBeDisabled();
      await expect(form.locator(".fee-presets button:enabled")).toHaveCount(0);
    };
    await frozen();
    await page.evaluate(() => window.resumeCheck());
    const [message] = await records();
    await frozen();
    if (action === "List") {
      expect(JSON.parse(Buffer.from(message.split(":")[2], "base64url").toString("utf8")))
        .toMatchObject({ priceSats: 12345, boostTxid: txid, sellerAddress: ownerWallet });
    } else {
      expect(message).toBe(`pwb1:t:${txid}:${small}`);
    }
    const psbt = bitcoin.Psbt.fromHex(await page.evaluate(() => window.offeredToWallet[0]));
    expect(psbt.inputCount).toBe(1);
    const vbytes = 10 + 160 + psbt.txOutputs.reduce((sum, { script }) =>
      sum + 8 + (script.length < 253 ? 1 : 3) + script.length, 0);
    expect(2_000_000 - psbt.txOutputs.reduce((sum, output) => sum + Number(output.value), 0))
      .toBe(Math.ceil(vbytes * 1.5));
    await page.evaluate(() => window.declinePrompt());
    await expect(submit).toBeEnabled();
    await expect(input).toBeEditable();
    await expect(input).toHaveValue(terms);
    await expect(fee).toHaveValue("1.5");
    expect(await page.evaluate(() => window.offeredToWallet.length)).toBe(1);
    // The desktop sidebar can be narrower than the phone drawer.
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(fee).toBeVisible();
    await expectFeePresetsContained(form);
  });
}

test("Boost listing review stays with the connected wallet", async ({ page }) => {
  await openBoostWithCapitalId(page, ownerWallet, "/?boost=1");
  const form = await ownerForm(page, "List");
  await form.getByLabel("Price proofs").fill("12345");
  await pauseOwnerWallet(page);
  const submit = form.locator('button[type="submit"]');
  await submit.click();
  await expect(submit).toBeDisabled();
  await page.evaluate(() => {
    window.unisat = { ...window.unisat };
    window.resumeCheck();
  });
  await expect(submit).toBeEnabled();
  expect(await page.evaluate(() => window.offeredToWallet)).toEqual([]);
});

test("Boost proof signal keeps the whole amount across draft reopen", async ({ page }) => {
  const { records } = await openBoostWithCapitalId(page, ownerWallet, "/?boost=1");
  const open = page.getByRole("button", { name: "Post a Boost", exact: true }).first();
  await open.click();
  const form = page.getByRole("dialog", { name: "What’s happening?", exact: true });
  await form.getByLabel("Boost text").fill("Signal fixture");
  const signal = form.getByRole("textbox", { name: "Proof signal", exact: true });
  const post = form.getByRole("button", { name: "Post", exact: true });
  for (const raw of ["", "1e3", "-1", "9007199254740992", "1,000", "546.000"]) {
    await signal.fill(raw);
    await expect(post).toBeDisabled();
    expect(await signal.evaluate(field => field.checkValidity())).toBe(false);
  }
  await page.keyboard.press("Escape");
  await expect(form).toHaveCount(0);
  await open.click();
  await expect(signal).toHaveValue("546.000");
  await expect(post).toBeDisabled();
  await signal.fill("0");
  expect(await signal.evaluate(field => field.checkValidity())).toBe(true);
  await expect(post).toBeDisabled();
  expect(await page.evaluate(() => window.offeredToWallet)).toEqual([]);
  await signal.fill("12345");
  await post.click();
  await records();
  const psbt = bitcoin.Psbt.fromHex(await page.evaluate(() => window.offeredToWallet[0]));
  expect(psbt.txOutputs[0]).toMatchObject({ address: ownerWallet, value: 12345n });
});

test("owner asset controls still open the tools drawer without signing", async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 1000 });
  await page.addInitScript((walletAddress) => {
    const refuse = async () => { throw new Error("UI verification cannot sign"); };
    window.unisat = { getAccounts: async () => [walletAddress], requestAccounts: async () => [walletAddress],
      getNetwork: async () => "livenet", on() {}, removeListener() {}, signPsbt: refuse, signMessage: refuse, pushTx: refuse };
  }, address);
  await fixture(page);
  await page.goto("/?boost=1");
  await page.getByRole("button", { name: "Connect UniSat", exact: true }).click();
  const post = page.getByTestId("boost-post");
  await post.getByLabel("More Boost actions").click();
  await post.getByRole("button", { name: "List", exact: true }).click();
  const tools = page.getByRole("dialog", { name: "Boost tools" });
  await expect(tools.getByRole("textbox", { name: "Price proofs" })).toBeVisible();
  await tools.getByRole("button", { name: "Close listing" }).click();
  await page.keyboard.press("Escape");
  await post.getByRole("button", { name: "Transfer", exact: true }).click();
  const newOwner = tools.getByRole("textbox", { name: "New owner address or ID" });
  await expect(newOwner).toBeVisible();
  // QR codes often hold an address in capital letters.
  await newOwner.fill("BC1QFWYTLZYR3YM3ENZ2EUTWTJSF9KKF6UQKJYDK3E");
  await expect(newOwner).toHaveValue("bc1qfwytlzyr3ym3enz2eutwtjsf9kkf6uqkjydk3e");
  await expect(tools).toContainText("546 proofs");
  await page.keyboard.press("Escape");
  await expect(tools).toHaveCount(0);
});
