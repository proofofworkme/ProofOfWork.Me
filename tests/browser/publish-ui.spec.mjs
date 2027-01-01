import { expect, test } from "@playwright/test";
import { createHash } from "node:crypto";
import * as bitcoin from "bitcoinjs-lib";
import { reservationResponse } from "../fixtures/walletReservations.mjs";
import * as ecc from "@bitcoinerlab/secp256k1";
import { socialIdentityIntentMessage } from "../../src/features/identity/socialIdentityCore.mjs";
import { composerAppearance, composerViewports, expectAlignedFields, expectComposerContained, expectFeePresetsContained } from "../fixtures/composerGeometry.mjs";

bitcoin.initEccLib(ecc);
// Public disposable fixture identity, never a user wallet.
const fixtureKey = Buffer.alloc(32, 1);
const address = bitcoin.payments.p2pkh({ pubkey: ecc.pointFromScalar(fixtureKey, true) }).address;
const identityFields = { address, id: "alice", network: "livenet", createdAt: new Date(Date.now() - 60_000).toISOString() };
const identityMessage = socialIdentityIntentMessage(identityFields);
const identityBytes = Buffer.from(identityMessage);
const identityHash = bitcoin.crypto.hash256(Buffer.concat([Buffer.from("\u0018Bitcoin Signed Message:\n"), Buffer.from([identityBytes.length]), identityBytes]));
const identitySignature = ecc.signRecoverable(identityHash, fixtureKey);
const signedIdentity = { ...identityFields, message: identityMessage, signature: Buffer.concat([Buffer.from([31 + identitySignature.recoveryId]), identitySignature.signature]).toString("base64") };
const txid = "a".repeat(64);
const body = `${"A story with proofs, café, and 🧭.\n\n".repeat(30)}Exact trailing whitespace.  \n`;
const article = { v: 1, title: "A long story on ProofOfWork", source: "same-tx-pwm1-message",
  size: Buffer.byteLength(body), sha256: createHash("sha256").update(body).digest("hex") };
const post = { authorAddress: address, authorId: "writer", confirmed: true,
  createdAt: "2026-10-03T12:00:00Z", kind: "boost-post", txid, text: article.title,
  article, articleVerification: "canonical-same-tx-pwm1-message-v1",
  proofSignalQ8: "54600000000", totalSignalQ8: "54600000000", likeCount: 3, replyCount: 2, reboostCount: 1 };
const funding = new bitcoin.Transaction();
funding.addInput(Buffer.alloc(32, 1), 0);
funding.addOutput(bitcoin.address.toOutputScript(address), 2_000_000n);
const fundingUtxo = { txid: funding.getId(), vout: 0, value: 2_000_000, status: { confirmed: true } };

async function storedPublishDraft(page, address) {
  return page.evaluate(async address => {
    const db = await new Promise((resolve, reject) => { const request = indexedDB.open("proofofwork-publish-drafts", 1);
      request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    try { const raw = await new Promise((resolve, reject) => { const request = db.transaction("drafts").objectStore("drafts").get(`proofofwork.publish.draft.v1:livenet:${address}`);
      request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); }); return raw ? JSON.parse(raw) : null; }
    finally { db.close(); }
  }, address);
}

async function fixture(page, { wallet = false, alteredBody = false, recovery = false, selectedIdentity = false, emptyWalletDraft = false, availabilityUnavailable = false,
  articleBody = body, articleTitle = article.title, network = "livenet", recoveryFields } = {}) {
  const identityRead = { ownership: "owned", requests: [] };
  const fixtureArticle = { ...article, title: articleTitle, size: Buffer.byteLength(articleBody), sha256: createHash("sha256").update(articleBody).digest("hex") };
  const fixturePost = { ...post, article: fixtureArticle, text: articleTitle };
  if (wallet) await page.addInitScript(({ address, utxo, recovery, identity, emptyWalletDraft, recoveryFields }) => {
    if (window !== window.top) return;
    window.publishSignatureCalls = 0;
    window.unisat = { getAccounts: async () => [address], requestAccounts: async () => [address],
      getNetwork: async () => "livenet", getBitcoinUtxos: async () => [utxo], on() {}, removeListener() {},
      signPsbt: async () => { window.publishSignatureCalls++; throw new Error("Rejected by test wallet"); } };
    if (recovery) localStorage.setItem("proofofwork-action-receipts-v1", JSON.stringify([{ txid: "d".repeat(64), address, network: "livenet", title: "Publish article", key: "publish:unknown", createdAt: "2026-10-03T12:00:00Z", status: recovery === "dropped" ? "dropped" : "unknown", fields: recoveryFields ?? [["Title", "Retained article"], ["Body", "Retained work"]] }]));
    if (identity) localStorage.setItem("proofofwork.boost.profileIntent.v1", JSON.stringify({ [`livenet:${address}`]: identity }));
    if (emptyWalletDraft) localStorage.setItem(`proofofwork.publish.draft.v1:livenet:${address}`, JSON.stringify({ title: "", body: "", signal: 546, feeRate: 1 }));
  }, { address, utxo: fundingUtxo, recovery, identity: selectedIdentity ? signedIdentity : null, emptyWalletDraft, recoveryFields });
  await page.route("**/api/v1/**", async route => {
    const url = new URL(route.request().url());
    url.pathname = url.pathname.replace(/^\/test-api(?=\/api\/)/u, "");
    if (route.request().method() !== "GET") return route.abort("blockedbyclient");
    if (url.pathname.endsWith("/utxo")) return route.fulfill({ json: [fundingUtxo] });
    if (url.pathname.endsWith("/hex")) return route.fulfill({ json: { hex: funding.toHex() } });
    if (url.pathname.endsWith("/status")) return route.fulfill({ json: { status: url.pathname.includes("d".repeat(64)) ? "unavailable" : "confirmed" } });
    if (url.pathname === "/api/v1/ids/alice") {
      identityRead.requests.push({ current: url.searchParams.get("current"), fresh: url.searchParams.get("fresh"), ownership: identityRead.ownership });
      if (availabilityUnavailable && url.searchParams.get("current") === "1") return route.fulfill({ status: 503, json: {
        error: "ProofOfWork ID availability cannot be proven until the confirmed index reaches the node tip.",
        details: { code: "ID_AVAILABILITY_UNPROVEN", indexedThroughBlock: 971475, tipHeight: 971475 },
      } });
      if (identityRead.ownership === "unavailable") return route.fulfill({ status: 503, json: {
        error: "Confirmed ID ownership is temporarily unavailable.", details: { code: "CANONICAL_INDEX_UNAVAILABLE" },
      } });
      return route.fulfill({ json: { network: "livenet", record: { id: "alice", confirmed: true, network: "livenet",
        ownerAddress: identityRead.ownership === "owned" ? address : "1BoatSLRHtKNngkdXEeobR76b53LETtpyT" } } });
    }
    if (url.pathname === "/api/v1/token") return route.fulfill({ json: reservationResponse(url.pathname) });
    if (url.pathname !== "/api/v1/boost") return route.fulfill({ json: { records: selectedIdentity ? [{ id: "alice", ownerAddress: address, confirmed: true, network: "livenet" }] : [], listings: [] } });
    if (url.searchParams.has("detail")) return route.fulfill({ json: { complete: true, snapshotId: "article-detail", mode: "detail", post: { ...fixturePost, articleBody: alteredBody ? articleBody.slice(0, -2) : articleBody }, items: [], totalCount: 0, hasMore: false, start: 0 } });
    const items = url.searchParams.has("listings") ? [] : [fixturePost];
    return route.fulfill({ json: { complete: true, snapshotId: "articles", items, totalCount: items.length, hasMore: false, start: 0, network, indexedAt: post.createdAt } });
  });
  // These fixtures exercise the independently verified client reader. The
  // server renderer has its own exact-document fixtures in publish-server-render.
  await page.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (route.request().isNavigationRequest() && ["localhost", "127.0.0.1"].includes(url.hostname) &&
        url.searchParams.get("publish") === "1" && url.searchParams.has("article")) {
      const response = await route.fetch({ url: `${url.origin}/app.html?publish=1` });
      return route.fulfill({ response });
    }
    return route.fallback();
  });
  return identityRead;
}

for (const embedded of [false, true]) {
  test(`${embedded ? "Computer" : "standalone Publish"} linkifies only DNS names in verified article bodies`, async ({ page }) => {
    const network = embedded ? "testnet4" : "livenet";
    const exactBody = "Visit armyofyouth.pow and App.ArmyOfYouth.POW! $WORK #proof @alice\nhttps://armyofyouth.pow person@armyofyouth.pow `code.pow`\n```\nfenced.pow\n```\ndeep.app.armyofyouth.pow\nExact café 🧭 bytes.  \n";
    const title = "armyofyouth.pow is a literal article title";
    await fixture(page, { articleBody: exactBody, articleTitle: title, network });
    const dnsReads = [], profileReads = [];
    page.on("request", request => {
      const url = new URL(request.url());
      url.pathname = url.pathname.replace(/^\/test-api(?=\/api\/)/u, "");
      if (url.pathname.startsWith("/api/v1/dns/")) dnsReads.push(url.href);
      if (url.pathname === "/api/v1/boost" && url.searchParams.has("profile") && url.searchParams.get("limit") === "1") profileReads.push(url.href);
    });
    await page.context().route("**/*", route => {
      const url = new URL(route.request().url());
      return route.request().isNavigationRequest() && (url.hostname === "browser.proofofwork.me" || url.searchParams.get("browser") === "1")
        ? route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Browser link fixture</title>" })
        : route.fallback();
    });
    await page.goto(`/?${embedded ? "folder=publish" : "publish=1"}&network=${network}`);
    const card = page.locator(".publish-article-card");
    await expect(card).toContainText(title);
    await expect(card.locator("a")).toHaveCount(0); // Do not create nested card/title links.
    await card.click();
    const sourceUrl = page.url(), reader = page.locator(".publish-article-body");
    expect(await reader.textContent()).toBe(exactBody);
    expect(createHash("sha256").update(await reader.textContent()).digest("hex")).toBe(createHash("sha256").update(exactBody).digest("hex"));
    await expect(reader.locator("a")).toHaveText(["armyofyouth.pow", "App.ArmyOfYouth.POW"]);
    await expect(page.locator(".publish-reading h1 a")).toHaveCount(0);
    const link = reader.getByRole("link", { name: "armyofyouth.pow (open in Browser, new tab)", exact: true });
    const href = new URL(await link.getAttribute("href"), sourceUrl), source = new URL(sourceUrl);
    const local = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(source.hostname) || source.hostname.endsWith(".localhost");
    expect(href.origin).toBe(local ? source.origin : "https://browser.proofofwork.me");
    expect(href.searchParams.get("browser")).toBe(local ? "1" : null);
    expect(href.searchParams.get("name")).toBe("armyofyouth.pow");
    expect(href.searchParams.get("network")).toBe(network);
    expect(href.searchParams.has("folder")).toBe(false);
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
    await link.focus();
    await expect(link).toBeFocused();
    await link.hover();
    await page.waitForTimeout(400);
    expect(dnsReads).toHaveLength(0);
    expect(profileReads).toHaveLength(0);
    await expect(page.getByTestId("boost-mention-preview")).toHaveCount(0);
    const popupReady = page.waitForEvent("popup");
    await link.press("Enter");
    const popup = await popupReady;
    await popup.waitForURL(href.href, { waitUntil: "domcontentloaded" });
    expect(popup.url()).toBe(href.href);
    expect(page.url()).toBe(sourceUrl);
    expect(await reader.textContent()).toBe(exactBody);
    await popup.close();
  });
}

test("Computer Publish restores the selected ID and draft when mounted and reopened with an already connected wallet", async ({ page }) => {
  const identityRead = await fixture(page, { wallet: true, selectedIdentity: true, availabilityUnavailable: true });
  await page.goto("/?folder=contacts");
  await page.getByRole("button", { name: "Connect UniSat", exact: true }).first().click();
  await expect(page.getByRole("button", { name: "Disconnect UniSat", exact: true }).first()).toBeEnabled();
  const openApp = async name => {
    await page.getByRole("button", { name: "Find an app", exact: true }).click();
    const launcher = page.getByRole("dialog", { name: "Computer apps", exact: true });
    await launcher.getByLabel("Find an app", { exact: true }).fill(name);
    await launcher.getByRole("button", { name, exact: true }).click();
    await expect(launcher).toHaveCount(0);
  };
  await openApp("Publish");
  await page.getByRole("button", { name: "Write your next article" }).click();
  await expect(page.locator(".publish-editor-toolbar")).toContainText("alice@proofofwork.me");
  await page.getByRole("textbox", { name: "Article title", exact: true }).fill(article.title);
  await page.getByRole("textbox", { name: "Article text", exact: true }).fill(body);
  await page.getByRole("button", { name: "Save draft and back", exact: true }).click();
  await expect(page).not.toHaveURL(/write=1/);
  await expect(page.getByRole("textbox", { name: "Article text", exact: true })).toHaveCount(0);
  await openApp("Mail");
  await expect(page.getByRole("region", { name: "Publish workspace", exact: true })).toHaveCount(0);
  await openApp("Publish");
  await page.getByRole("button", { name: "Write your next article" }).click();
  await expect(page.locator(".publish-editor-toolbar")).toContainText("alice@proofofwork.me");
  await expectPreservedUnsignedArticle(page);
  await page.getByRole("button", { name: "Review publication", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Publish article", exact: true })).toBeVisible();
  expect(identityRead.requests.every(request => request.fresh === "1" && request.current === null)).toBe(true);
  expect(await page.evaluate(() => window.publishSignatureCalls)).toBe(0);
});

test("Publish does not expose DNS links when the article body commitment fails", async ({ page }) => {
  await fixture(page, { alteredBody: true, articleBody: "armyofyouth.pow  \n" });
  await page.goto(`/?publish=1&article=${txid}`);
  await expect(page.getByRole("heading", { name: "Article text unavailable" })).toBeVisible();
  await expect(page.locator(".publish-article-body, .boost-dns-link")).toHaveCount(0);
});

for (const { width, embedded } of [
  { width: 390, embedded: false },
  { width: 768, embedded: false },
  { width: 960, embedded: false },
  { width: 1440, embedded: false },
  { width: 1280, embedded: true },
]) {
  test(`Publish shares Boost navigation geometry at ${width}px${embedded ? " in Computer" : ""}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await fixture(page);
    const layouts = [];
    for (const surface of ["boost", "publish"]) {
      await page.goto(`/?${embedded ? `folder=${surface}` : `${surface}=1`}`);
      await expect(page.locator(".boost-feed-panel")).toBeVisible();
      layouts.push(await page.evaluate(() => {
        const shell = document.querySelector(".boost-shell-instrument");
        const feed = document.querySelector(".boost-feed-panel").getBoundingClientRect();
        const nav = document.querySelector(".boost-compact-nav");
        const navBox = nav.getBoundingClientRect();
        return { display: getComputedStyle(shell).display,
          columns: getComputedStyle(shell).gridTemplateColumns,
          feedLeft: feed.left, feedWidth: feed.width,
          navWidth: navBox.width, navPosition: getComputedStyle(nav).position,
          documentWidth: document.documentElement.scrollWidth };
      }));
    }
    expect(layouts[1]).toEqual(layouts[0]);
    expect(layouts[1].documentWidth).toBeLessThanOrEqual(width + 1);
  });
}

for (const width of [390, 1440]) {
  test(`articles share Boost engagement and fit ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await fixture(page);
    const read = page.waitForRequest(request => request.url().includes("/api/v1/boost?") && new URL(request.url()).searchParams.get("format") === "article");
    await page.goto("/?publish=1");
    await read;
    await expect(page.getByRole("heading", { name: article.title })).toBeVisible();
    await page.getByRole("tab", { name: "Following", exact: true }).click();
    await page.locator(".publish-article-card").click();
    await expect(page.locator(".publish-article-body")).toHaveText(body);
    await expect(page).toHaveTitle(`${article.title} | ProofOfWork Publish`);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", `${article.title} | ProofOfWork Publish`);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `https://publish.proofofwork.me/?article=${txid}`);
    await expect(page.locator('script[data-proof-seo="structured-data"]')).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    expect(Array.from(await page.locator('meta[name="description"]').getAttribute("content")).length).toBeLessThanOrEqual(160);
    await expect(page.locator(".publish-article-body")).toHaveCSS("font-family", /Inter Variable/);
    await expect(page.locator(".publish-byline")).toHaveCSS("font-size", "14px");
    await page.locator(".publish-article-body").click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Like, 3 likes", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Reboost, 1 reboosts", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Reply, 2 replies", exact: true }).click();
    const reply = page.getByRole("dialog", { name: "Replying to Boost" });
    await expect(reply).toBeVisible();
    await expect(reply.getByPlaceholder("Reply with a proof-backed thought")).toHaveAttribute("maxlength", "140");
    await page.keyboard.press("Escape");
    const layout = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, overflow: [...document.querySelectorAll("body *")].filter(element => element.getBoundingClientRect().right > window.innerWidth + 1).map(element => ({ tag: element.tagName, class: element.className, right: element.getBoundingClientRect().right })).slice(0, 16) }));
    expect(layout.width, JSON.stringify(layout.overflow)).toBeLessThanOrEqual(width + 1);
  });
}

for (const embedded of [false, true]) for (const theme of ["light", "dark"]) {
  for (const viewport of composerViewports) {
    test(`composer alignment: Publish ${embedded ? "Computer" : "standalone"} ${theme} ${viewport.width}x${viewport.height}`, async ({ page }, testInfo) => {
      await page.setViewportSize(viewport);
      await composerAppearance(page, theme);
      await fixture(page, { wallet: true });
      await page.goto(`/?${embedded ? "folder=publish" : "publish=1"}&write=1`);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      const form = page.locator(".publish-composer");
      await expect(form.getByLabel("Article text", { exact: true })).toBeVisible();
      await form.getByLabel("Article title", { exact: true }).fill("A draft with aligned publication controls");
      await form.getByLabel("Article text", { exact: true }).fill("Draft text remains private.  \n");
      const proofs = form.getByLabel("Article proof signal", { exact: true });
      const fee = form.getByLabel("Fee proofs/vB", { exact: true });
      await proofs.fill("123456789");
      await expectAlignedFields(proofs, fee, { equalWidths: true });
      await expectFeePresetsContained(form);
      await expectComposerContained(page, form, viewport);
      await form.getByRole("button", { name: "0.5 proofs/vB", exact: true }).click();
      await expect(fee).toHaveValue("0.5");
      await expect(proofs).toHaveValue("123456789");
      await expect(form.getByLabel("Article text", { exact: true })).toHaveValue("Draft text remains private.  \n");
      await form.locator(".publish-publishing-options").scrollIntoViewIfNeeded();
      await page.screenshot({ path: testInfo.outputPath("publish-fields.png") });
      await form.getByRole("button", { name: "Save draft and back", exact: true }).scrollIntoViewIfNeeded();
      await expect(form.getByRole("button", { name: "Save draft and back", exact: true })).toBeInViewport();
      await page.screenshot({ path: testInfo.outputPath("publish-composer.png") });
      expect(await page.evaluate(() => window.publishSignatureCalls)).toBe(0);
    });
  }
}

test("full text drafts autosave, preview, and enforce the complete carrier budget", async ({ page }) => {
  await fixture(page);
  await page.goto("/?publish=1");
  await page.getByRole("button", { name: "Write your next article" }).click();
  await page.getByRole("textbox", { name: "Article title", exact: true }).fill(article.title);
  await page.getByRole("textbox", { name: "Article text", exact: true }).fill(body);
  await expect(page.getByRole("textbox", { name: "Article text", exact: true })).not.toHaveAttribute("maxlength");
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await expect(page.locator(".publish-article-body")).toHaveText(body);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("textbox", { name: "Article text", exact: true }).fill("x".repeat(100_000));
  await expect(page.locator(".publish-budget")).toHaveClass(/is-over/);
  await page.getByRole("button", { name: "Save draft and back" }).click();
  await page.getByRole("button", { name: "Write your next article" }).click();
  expect((await page.getByRole("textbox", { name: "Article text", exact: true }).inputValue()).length).toBeLessThanOrEqual(16384);
  await expect(page.getByText(/Editing one page:/)).toBeVisible();
  await expect.poll(async()=> (await storedPublishDraft(page,"disconnected"))?.body).toBe("x".repeat(100_000));
});

for (const width of [390, 1440]) {
  test(`writer is a normal page with draft-preserving history at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await fixture(page);
    await page.goto("/?publish=1");
    await page.getByRole("button", { name: "Write your next article" }).click();
    await expect(page).toHaveURL(/publish=1.*write=1/);
    await expect(page.getByRole("heading", { name: "New article", exact: true })).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.locator(".boost-modal-backdrop")).toHaveCount(0);
    await expect(page.locator(".boost-feed-panel")).toHaveCount(0);
    await expect(page.getByRole("textbox", { name: "Article text", exact: true })).toHaveCSS("font-family", /Inter Variable/);
    await page.getByRole("textbox", { name: "Article title", exact: true }).fill(article.title);
    await page.getByRole("textbox", { name: "Article text", exact: true }).fill(body);
    await page.getByRole("button", { name: "Preview", exact: true }).click();
    await expect(page.locator(".publish-article-body")).toHaveText(body);
    await expect(page).toHaveTitle("Write an article | ProofOfWork Publish");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
    await expect(page.locator('meta[name="description"]')).not.toHaveAttribute("content", /A story with proofs/);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("heading", { name: "Preview your article", exact: true })).toBeVisible();
    const layout = await page.evaluate(() => ({ width: document.documentElement.scrollWidth,
      bodyOverflow: getComputedStyle(document.body).overflow, scrollHeight: document.documentElement.scrollHeight }));
    expect(layout.width).toBeLessThanOrEqual(width + 1);
    expect(layout.bodyOverflow).not.toBe("hidden");
    expect(layout.scrollHeight).toBeGreaterThan(800);
    await page.goBack();
    await expect(page.getByRole("button", { name: "Write your next article" })).toBeVisible();
    await page.getByRole("button", { name: "Reply, 2 replies", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "Replying to Boost" })).toBeVisible();
    await page.goForward();
    await expect(page.getByRole("textbox", { name: "Article text", exact: true })).toHaveValue(body);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(await page.evaluate(() => document.body.style.overflow)).not.toBe("hidden");
    await page.reload();
    await expect(page.getByRole("textbox", { name: "Article text", exact: true })).toHaveValue(body);
    await page.getByRole("button", { name: "Back to Articles", exact: true }).click();
    await expect(page.getByRole("button", { name: "Write your next article" })).toBeVisible();
  });
}

test("direct writer path restores the scoped draft and has a safe Articles fallback", async ({ page }) => {
  await fixture(page);
  await page.goto(`/write?publish=1&network=livenet&profile=writer&article=${txid}&q=story`);
  await expect(page.getByRole("textbox", { name: "Article title", exact: true })).toBeVisible();
  await page.getByRole("textbox", { name: "Article title", exact: true }).fill(article.title);
  await page.getByRole("textbox", { name: "Article text", exact: true }).fill(body);
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Article text", exact: true })).toHaveValue(body);
  await page.evaluate(() => history.replaceState({ proofOfWorkPublishWriter: { v: 1,
    returnHref: "https://outside.example/", returnLabel: "Mail" } }, ""));
  await page.getByRole("button", { name: "Back to Articles", exact: true }).click();
  await expect(page).toHaveURL(/\/\?publish=1&network=livenet$/);
  await expect(page.getByRole("button", { name: "Write your next article" })).toBeVisible();
});

test("a dropped publication restores into the writer without reviving stale recovery text on Forward", async ({ page }) => {
  await fixture(page, { wallet: true, recovery: "dropped" });
  await page.goto("/?publish=1");
  await page.getByRole("button", { name: "Connect UniSat", exact: true }).click();
  await page.getByText("Transaction recovery · 0 unresolved · 1 resolved", { exact: true }).click();
  await page.getByText("Resolved transaction history (1)", { exact: true }).click();
  await page.getByRole("button", { name: "Restore task fields", exact: true }).click();
  await expect(page).toHaveURL(/write=1/);
  await expect(page.getByRole("textbox", { name: "Article text", exact: true })).toHaveValue("Retained work");
  await page.getByRole("textbox", { name: "Article text", exact: true }).fill("Continued recovered article");
  await page.getByRole("button", { name: "Save draft and back", exact: true }).click();
  // IndexedDB persistence finishes before the asynchronous Back navigation.
  // Wait for the destination before asking Chrome for its forward entry.
  await expect(page).not.toHaveURL(/write=1/);
  await expect(page.getByRole("textbox", { name: "Article text", exact: true })).toHaveCount(0);
  await page.goForward();
  await expect(page.getByRole("textbox", { name: "Article text", exact: true })).toHaveValue("Continued recovered article");
  expect(await page.evaluate(() => window.publishSignatureCalls)).toBe(0);
});

test("storage failure preserves unsaved article text through manual, browser, and workspace Back", async ({ page }) => {
  await fixture(page);
  await page.goto("/?publish=1");
  await page.getByRole("button", { name: "Write your next article" }).click();
  await page.getByRole("textbox", { name: "Article title", exact: true }).fill(article.title);
  await page.evaluate(() => {
    window.publishOriginalPut = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function() { throw new DOMException("Fixture storage full", "QuotaExceededError"); };
  });
  await page.getByRole("textbox", { name: "Article text", exact: true }).fill(body);
  await expect(page.getByRole("alert").filter({ hasText: "autosave is unavailable" })).toBeVisible();
  await page.getByRole("button", { name: "Save draft and back", exact: true }).click();
  await expect(page).toHaveURL(/write=1/);
  await expect(page.getByRole("textbox", { name: "Article text", exact: true })).toHaveValue(body);
  expect(await page.evaluate(() => window.dispatchEvent(new Event("proofofwork:before-publish-writer-leave", { cancelable: true })))).toBe(false);
  await page.goBack();
  await expect(page).toHaveURL(/write=1/);
  await expect(page.getByRole("textbox", { name: "Article text", exact: true })).toHaveValue(body);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.evaluate(() => { IDBObjectStore.prototype.put = window.publishOriginalPut; });
  await page.getByRole("button", { name: "Save draft and back", exact: true }).click();
  await expect(page.getByRole("button", { name: "Write your next article" })).toBeVisible();
  await page.getByRole("button", { name: "Write your next article" }).click();
  await expect(page.getByRole("textbox", { name: "Article text", exact: true })).toHaveValue(body);
  await expect(page.getByRole("alert").filter({ hasText: "autosave is unavailable" })).toHaveCount(0);
});

test("article reader refuses text that does not match its exact on-chain commitment", async ({ page }) => {
  await fixture(page, { alteredBody: true });
  await page.goto(`/?publish=1&article=${txid}`);
  await expect(page.getByRole("heading", { name: "Article text unavailable" })).toBeVisible();
  await expect(page.locator(".publish-article-body")).toHaveCount(0);
  await expect(page).not.toHaveTitle(`${article.title} | ProofOfWork Publish`);
  await expect(page.locator('meta[name="description"]')).not.toHaveAttribute("content", /A story with proofs/);
});

test("publication review contains exact transaction evidence and wallet rejection preserves the draft", async ({ page }) => {
  await fixture(page, { wallet: true });
  await page.goto("/?publish=1");
  await page.getByRole("button", { name: "Connect UniSat", exact: true }).click();
  await page.getByRole("button", { name: "Write your next article" }).click();
  await page.getByRole("textbox", { name: "Article title", exact: true }).fill(article.title);
  await page.getByRole("textbox", { name: "Article text", exact: true }).fill(body);
  await page.getByRole("button", { name: "Review publication", exact: true }).click();
  const review = page.getByRole("dialog", { name: "Publish article", exact: true });
  await expect(review).toBeVisible();
  await expect(review).toContainText(article.sha256);
  expect(await page.evaluate(() => window.publishSignatureCalls)).toBe(0);
  await review.getByText("Inspect exact transaction evidence").click();
  await expect(review.locator("pre").filter({ hasText: "pwm1:m:" })).toHaveText(`pwm1:m:${body}`);
  await review.getByRole("button", { name: "Continue to wallet", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Article text", exact: true })).toHaveValue(body);
  await expect.poll(() => page.evaluate(() => window.publishSignatureCalls)).toBe(1);
});

test("unknown signed publication blocks another article signature", async ({ page }) => {
  await fixture(page, { wallet: true, recovery: true });
  await page.goto("/?publish=1");
  await page.getByRole("button", { name: "Connect UniSat", exact: true }).click();
  await page.getByRole("button", { name: "Write your next article" }).click();
  await page.getByRole("textbox", { name: "Article title", exact: true }).fill(article.title);
  await page.getByRole("textbox", { name: "Article text", exact: true }).fill(body);
  await page.getByRole("button", { name: "Review publication", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "known broadcast outcome" })).toBeVisible();
  expect(await page.evaluate(() => window.publishSignatureCalls)).toBe(0);
});

test("Publish preserves article proof input entered before the title across reload and connection", async ({ page }) => {
  await fixture(page, { wallet: true, emptyWalletDraft: true });
  await page.goto("/?publish=1&write=1");
  const signal = page.getByLabel("Article proof signal", { exact: true });
  await signal.fill("546.000");
  await expect.poll(async () => (await storedPublishDraft(page, "disconnected"))?.signalInput).toBe("546.000");
  await page.reload();
  await expect(signal).toHaveValue("546.000");
  await page.getByRole("button", { name: "Connect to publish", exact: true }).click();
  const prepare = page.getByRole("button", { name: "Review publication", exact: true });
  await expect(prepare).toBeVisible();
  await expect(signal).toHaveValue("546.000");
  await page.getByLabel("Article title", { exact: true }).fill(article.title);
  await page.getByLabel("Article text", { exact: true }).fill(body);
  await expect(prepare).toBeDisabled();
  await expectPreservedUnsignedArticle(page);
});

test("connecting preserves the active guest article over an existing empty wallet draft", async ({ page }) => {
  await fixture(page, { wallet: true, emptyWalletDraft: true });
  await page.goto("/?publish=1");
  await page.getByRole("button", { name: "Write your next article" }).click();
  await page.getByRole("textbox", { name: "Article title", exact: true }).fill(article.title);
  await page.getByRole("textbox", { name: "Article text", exact: true }).fill(body);
  await page.getByRole("button", { name: "Connect to publish", exact: true }).click();
  await expect(page.getByRole("button", { name: "Review publication", exact: true })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Article text", exact: true })).toHaveValue(body);
  await expect.poll(async () => (await storedPublishDraft(page, address))?.body).toBe(body);
});

async function openIdentifiedWriter(page, embedded) {
  await page.goto(embedded ? "/?folder=publish" : "/?publish=1");
  await page.getByRole("button", { name: "Connect UniSat", exact: true }).first().click();
  await expect(page.getByRole("button", { name: "Disconnect UniSat", exact: true }).first()).toBeEnabled();
  await page.getByRole("button", { name: "Write your next article" }).click();
  await expect(page.locator(".publish-editor-toolbar")).toContainText("alice@proofofwork.me");
  await page.getByRole("textbox", { name: "Article title", exact: true }).fill(article.title);
  await page.getByRole("textbox", { name: "Article text", exact: true }).fill(body);
}

async function expectPreservedUnsignedArticle(page) {
  await expect(page.getByRole("dialog", { name: "Publish article", exact: true })).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: "Article title", exact: true })).toHaveValue(article.title);
  await expect(page.getByRole("textbox", { name: "Article text", exact: true })).toHaveValue(body);
  await expect.poll(async () => { const saved = await storedPublishDraft(page, address);
    return { title: saved?.title, body: saved?.body };
  }).toEqual({ title: article.title, body });
  expect(await page.evaluate(() => window.publishSignatureCalls)).toBe(0);
}

for (const embedded of [false, true]) {
  const surface = embedded ? "Computer Publish" : "standalone Publish";

  test(`${surface} preserves article proof input and reviews the exact whole amount`, async ({ page }) => {
    await fixture(page, { wallet: true, selectedIdentity: true });
    await openIdentifiedWriter(page, embedded);
    const signal = page.getByRole("textbox", { name: "Article proof signal", exact: true });
    const prepare = page.getByRole("button", { name: "Review publication", exact: true });
    await expect(signal).toHaveValue("546");
    await expect(prepare).toBeEnabled();
    for (const raw of ["", "545", "546.000", "546,000", "1e6", "9007199254740993", "1.000.000"]) {
      await signal.fill(raw);
      await signal.blur();
      await expect(signal).toHaveValue(raw);
      await expect(signal).toHaveAttribute("aria-invalid", "true");
      await expect(prepare).toBeDisabled();
    }
    await page.getByRole("button", { name: "Save draft and back", exact: true }).click();
    await page.getByRole("button", { name: "Write your next article" }).click();
    await expect(signal).toHaveValue("1.000.000");
    await expect(prepare).toBeDisabled();
    await expectPreservedUnsignedArticle(page);
    await signal.fill("1000000");
    await prepare.click();
    const review = page.getByRole("dialog", { name: "Publish article", exact: true });
    const payment = review.getByRole("listitem").filter({ hasText: "Article proof signal returned to your wallet" });
    await expect(payment.getByText("1000000 proofs", { exact: true })).toBeVisible();
    await review.getByText("Inspect exact transaction evidence").click();
    const record = await review.locator("pre.review-protocol").filter({ hasText: /^pwb1:post:/ }).innerText();
    expect(JSON.parse(Buffer.from(record.slice("pwb1:post:".length), "base64url").toString()).proofSignalSats).toBe(1_000_000);
    expect((await storedPublishDraft(page, address)).signal).toBe(1_000_000);
    await review.getByRole("button", { name: "Back to task", exact: true }).click();
    await expect(signal).toHaveValue("1000000");
    expect(await page.evaluate(() => window.publishSignatureCalls)).toBe(0);
  });

  test(`${surface}: selected confirmed PowID opens exact publication review while new-ID availability is unavailable`, async ({ page }) => {
    const identityRead = await fixture(page, { wallet: true, selectedIdentity: true, availabilityUnavailable: true });
    await openIdentifiedWriter(page, embedded);
    const readsBeforeReview = identityRead.requests.length;
    await page.getByRole("button", { name: "Review publication", exact: true }).click();
    const review = page.getByRole("dialog", { name: "Publish article", exact: true });
    await expect(review).toBeVisible();
    expect(identityRead.requests.length).toBeGreaterThan(readsBeforeReview);
    expect(identityRead.requests.every(request => request.fresh === "1" && request.current === null)).toBe(true);
    await review.getByText("Inspect exact transaction evidence").click();
    const records = await review.locator("pre.review-protocol").allTextContents();
    expect(records).toHaveLength(3);
    const profile = JSON.parse(Buffer.from(records[0].slice("pwb1:profile:".length), "base64url"));
    expect(profile.id).toBe("alice");
    expect(profile.intent.signature).toBe(signedIdentity.signature);
    expect(profile.image).toBeUndefined();
    expect(profile.banner).toBeUndefined();
    expect(records[2]).toBe(`pwm1:m:${body}`);
    const bytes = records.reduce((total, record) => total + bitcoin.payments.embed({ data: [Buffer.from(record)] }).output.length, 0);
    await expect(review).toContainText(`${bytes} / 100000 bytes`);
    expect(await page.evaluate(() => window.publishSignatureCalls)).toBe(0);
  });

  for (const ownership of ["transferred", "unavailable"]) {
    test(`${surface}: ${ownership} confirmed ownership blocks publication review and preserves the draft`, async ({ page }) => {
      const identityRead = await fixture(page, { wallet: true, selectedIdentity: true, availabilityUnavailable: true });
      await openIdentifiedWriter(page, embedded);
      identityRead.ownership = ownership;
      const readsBeforeReview = identityRead.requests.length;
      await page.getByRole("button", { name: "Review publication", exact: true }).click();
      await expect(page.locator(".publish-composer [role=alert]")).toContainText(
        ownership === "transferred" ? /no longer confirmed as owned|not currently owned/u : /ownership.*unavailable/iu,
      );
      expect(identityRead.requests.length).toBeGreaterThan(readsBeforeReview);
      await expectPreservedUnsignedArticle(page);
    });
  }

  test(`${surface}: an ID transfer after publication review prevents wallet signing and preserves the draft`, async ({ page }) => {
    const identityRead = await fixture(page, { wallet: true, selectedIdentity: true, availabilityUnavailable: true });
    await openIdentifiedWriter(page, embedded);
    await page.getByRole("button", { name: "Review publication", exact: true }).click();
    const review = page.getByRole("dialog", { name: "Publish article", exact: true });
    await expect(review).toBeVisible();
    identityRead.ownership = "transferred";
    const readsBeforeApproval = identityRead.requests.length;
    await review.getByRole("button", { name: "Continue to wallet", exact: true }).click();
    await expect(page.locator(".publish-composer [role=alert]")).toContainText(/no longer confirmed as owned|not currently owned/u);
    expect(identityRead.requests.length).toBeGreaterThan(readsBeforeApproval);
    await expectPreservedUnsignedArticle(page);
  });
}


test("Publish waits for the save completion before allowing Back", async ({ page }) => {
  await fixture(page, { wallet: true });
  await page.goto("/?publish=1");
  await page.getByRole("button", { name: "Connect UniSat", exact: true }).click();
  await page.getByRole("button", { name: "Write your next article" }).click();
  await page.getByRole("textbox", { name: "Article title", exact: true }).fill(article.title);
  await page.getByRole("textbox", { name: "Article text", exact: true }).fill(body);
  await expect.poll(async () => (await storedPublishDraft(page,address))?.body).toBe(body);
  await page.evaluate(() => {
    const original=Object.getOwnPropertyDescriptor(IDBTransaction.prototype,"oncomplete");
    Object.defineProperty(IDBTransaction.prototype,"oncomplete",{...original,set(callback){
      if(this.mode!=="readwrite" || window.publishSaveHeld)return original.set.call(this,callback);
      window.publishSaveHeld=true;
      Object.defineProperty(IDBTransaction.prototype,"oncomplete",original);
      original.set.call(this,event=>{window.releasePublishSave=()=>callback.call(this,event);});
    }});
  });
  await page.getByRole("button", { name: "Save draft and back", exact: true }).click();
  await expect.poll(()=>page.evaluate(()=>typeof window.releasePublishSave)).toBe("function");
  await expect(page).toHaveURL(/write=1/);
  await expect(page.getByRole("textbox", { name: "Article text", exact: true })).toHaveValue(body);
  expect(await page.evaluate(()=>window.dispatchEvent(new Event("proofofwork:before-publish-writer-leave",{cancelable:true})))).toBe(false);
  await page.evaluate(()=>window.releasePublishSave());
  await expect(page).not.toHaveURL(/write=1/);
  await expect(page.getByRole("textbox", { name: "Article text", exact: true })).toHaveCount(0);
  await page.goForward();
  await expect(page.getByRole("textbox", { name: "Article text", exact: true })).toHaveValue(body);
  expect(await page.evaluate(()=>window.publishSignatureCalls)).toBe(0);
});

test("Publish blocks exit during a mocked signature and closes with an empty draft after mocked broadcast", async ({ page }) => {
  await fixture(page, { wallet: true });
  // Only the documented disposable fixture key is used. Every broadcast is
  // intercepted here; no request or transaction reaches a node or real wallet.
  await page.exposeFunction("signFixturePublishPsbt",hex=>{
    const psbt=bitcoin.Psbt.fromHex(hex);
    psbt.signAllInputs({publicKey:ecc.pointFromScalar(fixtureKey,true),sign:hash=>ecc.sign(hash,fixtureKey)});
    psbt.finalizeAllInputs();return psbt.toHex();
  });
  let broadcasts=0;
  await page.route(url=>url.pathname === "/api/v1/broadcast/tx",async route=>{
    expect(route.request().method()).toBe("POST");
    const raw=route.request().postDataJSON().txHex;
    broadcasts++;
    return route.fulfill({json:{txid:bitcoin.Transaction.fromHex(raw).getId()}});
  });
  await page.goto("/?publish=1");
  await page.getByRole("button", { name: "Connect UniSat", exact: true }).click();
  await page.evaluate(()=>{
    window.unisat.signPsbt=async hex=>{
      window.publishSignatureCalls++;
      await new Promise(resolve=>{window.releasePublishSignature=resolve;});
      return window.signFixturePublishPsbt(hex);
    };
  });
  await page.getByRole("button", { name: "Write your next article" }).click();
  await page.getByRole("textbox", { name: "Article title", exact: true }).fill(article.title);
  await page.getByRole("textbox", { name: "Article text", exact: true }).fill(body);
  await page.getByRole("button", { name: "Review publication", exact: true }).click();
  await page.getByRole("dialog", { name: "Publish article", exact: true }).getByRole("button", { name: "Continue to wallet", exact: true }).click();
  await expect.poll(()=>page.evaluate(()=>typeof window.releasePublishSignature)).toBe("function");
  expect(await page.evaluate(()=>window.dispatchEvent(new Event("proofofwork:before-publish-writer-leave",{cancelable:true})))).toBe(false);
  await expect(page).toHaveURL(/write=1/);
  expect(broadcasts).toBe(0);
  await page.evaluate(()=>window.releasePublishSignature());
  await expect(page).not.toHaveURL(/write=1/);
  await expect(page.getByRole("textbox", { name: "Article text", exact: true })).toHaveCount(0);
  expect(broadcasts).toBe(1);
  expect(await page.evaluate(()=>window.publishSignatureCalls)).toBe(1);
  await page.goForward();
  await expect(page.getByRole("textbox", { name: "Article title", exact: true })).toHaveValue("");
  await expect(page.getByRole("textbox", { name: "Article text", exact: true })).toHaveValue("");
});


test("Publish failed draft read allows explicit Back without changing saved drafts", async ({ page }) => {
  await fixture(page);
  await page.goto("/?publish=1");
  await page.getByRole("button", { name: "Write your next article" }).click();
  await page.getByRole("textbox", { name: "Article text", exact: true }).fill("Preserved unreadable draft");
  await page.getByRole("button", { name: "Save draft and back", exact: true }).click();
  await expect(page).not.toHaveURL(/write=1/);
  const originalDraft = await storedPublishDraft(page, "disconnected");
  await page.evaluate(() => {
    window.originalDraftGet = IDBObjectStore.prototype.get;
    window.originalDraftPut = IDBObjectStore.prototype.put;
    window.originalDraftDelete = IDBObjectStore.prototype.delete;
    window.draftMutations = 0;
    IDBObjectStore.prototype.get = function() { throw new Error("Fixture draft read failed"); };
    IDBObjectStore.prototype.put = function(...args) { window.draftMutations++; return window.originalDraftPut.apply(this,args); };
    IDBObjectStore.prototype.delete = function(...args) { window.draftMutations++; return window.originalDraftDelete.apply(this,args); };
  });
  await page.getByRole("button", { name: "Write your next article" }).click();
  const escape = page.getByRole("button", {name:"Back without changing saved drafts",exact:true});
  await expect(escape).toBeVisible();
  await expect(page.getByRole("textbox", {name:"Article text",exact:true})).toHaveCount(0);
  expect(await page.evaluate(()=>window.dispatchEvent(new Event("proofofwork:before-publish-writer-leave",{cancelable:true})))).toBe(false);
  await escape.click();
  await expect(page).not.toHaveURL(/write=1/);
  await expect(escape).toHaveCount(0);
  expect(await page.evaluate(()=>window.draftMutations)).toBe(0);
  await page.evaluate(()=>{IDBObjectStore.prototype.get=window.originalDraftGet;});
  expect(await storedPublishDraft(page,"disconnected")).toEqual(originalDraft);
});

test("Publish keeps the proof entry from a restored article available for editing", async ({ page }) => {
  await fixture(page, { wallet: true, recovery: "dropped",
    recoveryFields: [["Title", article.title], ["Body", body], ["Proof signal", "546.000"]] });
  await page.goto("/?publish=1");
  await page.getByRole("button", { name: "Connect UniSat", exact: true }).click();
  await page.getByText("Transaction recovery · 0 unresolved · 1 resolved", { exact: true }).click();
  await page.getByText("Resolved transaction history (1)", { exact: true }).click();
  await page.getByRole("button", { name: "Restore task fields", exact: true }).click();
  const signal = page.getByLabel("Article proof signal", { exact: true });
  await expect(signal).toHaveValue("546.000");
  await expect(page.getByRole("button", { name: "Review publication", exact: true })).toBeDisabled();
  await expectPreservedUnsignedArticle(page);
  await signal.fill("546000");
  await expect(page.getByRole("button", { name: "Review publication", exact: true })).toBeEnabled();
});

test("Publish delayed linked receipt recovery cannot overwrite a newer writer session", async ({ page }) => {
  const linkedId="e".repeat(64), recoveredBody="Late retained linked article";
  const fileHash=createHash("sha256").update(recoveredBody).digest("hex");
  await fixture(page, {wallet:true,recovery:"dropped", recoveryFields:[["Title","Late recovered title"],["Linked article",linkedId],["SHA-256",fileHash],["Body size",String(Buffer.byteLength(recoveredBody))]]});
  await page.addInitScript(()=>{
    const originalFetch=window.fetch;
    window.fetch=async (...args)=>{
      const response=await originalFetch(...args);
      if(String(args[0]).includes("download=1")){
        const getReader=response.body.getReader.bind(response.body);
        response.body.getReader=(...options)=>{
          const reader=getReader(...options), cancel=reader.cancel.bind(reader);
          reader.cancel=(...values)=>cancel(...values).finally(()=>setTimeout(()=>{window.recoveryReadCompleted=true;},0));
          return reader;
        };
      }
      return response;
    };
  });
  let releaseDownload, downloadStarted=false;
  const heldDownload=new Promise(resolve=>{releaseDownload=resolve;});
  await page.route("**/api/v1/powcat/**",async route=>{
    if(new URL(route.request().url()).searchParams.has("download")){
      downloadStarted=true;await heldDownload;
      return route.fulfill({contentType:"text/plain",body:recoveredBody});
    }
    return route.fulfill({json:{network:"livenet",confirmed:true,txid:linkedId,fileHash,
      size:Buffer.byteLength(recoveredBody),name:"article.txt",mime:"text/plain",partTxids:["f".repeat(64)],
      blockHeight:1,blockHash:"1".repeat(64)}});
  });
  await page.goto("/?publish=1");
  await page.getByRole("button", {name:"Connect UniSat",exact:true}).click();
  await page.getByText("Transaction recovery · 0 unresolved · 1 resolved",{exact:true}).click();
  await page.getByText("Resolved transaction history (1)",{exact:true}).click();
  await page.getByRole("button",{name:"Restore task fields",exact:true}).click();
  await expect.poll(()=>downloadStarted).toBe(true);
  await page.getByRole("button",{name:"Write your next article"}).click();
  await page.getByRole("textbox",{name:"Article title",exact:true}).fill("New writer title");
  await page.getByRole("textbox",{name:"Article text",exact:true}).fill("New writer exact body");
  releaseDownload();
  await expect.poll(()=>page.evaluate(()=>window.recoveryReadCompleted)).toBe(true);
  await expect(page.getByRole("textbox",{name:"Article title",exact:true})).toHaveValue("New writer title");
  await expect(page.getByRole("textbox",{name:"Article text",exact:true})).toHaveValue("New writer exact body");
  await expect.poll(async()=>(await storedPublishDraft(page,address))?.body).toBe("New writer exact body");
  expect(await page.evaluate(()=>window.publishSignatureCalls)).toBe(0);
});

// Large-document editing must never put the full body into the native textarea.
async function stored(page) {
 return page.evaluate(async address=>{
  const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('proofofwork-publish-drafts',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  const raw=await new Promise((resolve,reject)=>{const t=db.transaction('drafts','readonly'),r=t.objectStore('drafts').get('proofofwork.publish.draft.v1:livenet:'+address);t.oncomplete=()=>resolve(r.result);t.onerror=()=>reject(t.error);});db.close();
  const body=JSON.parse(raw||'{"body":""}').body,bytes=new TextEncoder().encode(body),hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(x=>x.toString(16).padStart(2,'0')).join('');
  return {hash,bytes:bytes.length,tail:body.slice(-20)};
 },address);
}
async function enter(page) {
 await fixture(page,{wallet:true,selectedIdentity:true});
 await page.addInitScript(()=>{window.qaHeartbeat={maxGapMs:0};let last=performance.now();setInterval(()=>{let now=performance.now();window.qaHeartbeat.maxGapMs=Math.max(window.qaHeartbeat.maxGapMs,now-last);last=now;},50);});
 await page.goto('/?publish=1&write=1');
 await page.getByRole('button',{name:'Connect UniSat',exact:true}).click();
 await expect(page.locator('.publish-body-input')).toBeVisible();
}
async function paste(page,text) {
 await page.locator('.publish-body-input').click();
 await page.evaluate(async text=>navigator.clipboard.writeText(text),text);
 await page.keyboard.press('Control+V');
}
for(const shape of ['single-token','multiline','unicode'])test('Paged editor real paste, suffix, preview and reload: '+shape,async({page},testInfo)=>{
 await enter(page);
 const body=shape==='single-token'?'x'.repeat(3999999):shape==='multiline'?('x'.repeat(79)+'\n').repeat(49999)+'x'.repeat(79):'😀'.repeat(999999)+'abc';
 const began=Date.now();await paste(page,body);
 await expect.poll(()=>stored(page).then(x=>x.bytes),{timeout:15000}).toBe(3999999);
 expect((await page.locator('.publish-body-input').inputValue()).length).toBeLessThanOrEqual(16384);
 await page.keyboard.type('Z');
 const expected=createHash('sha256').update(body+'Z').digest('hex');
 await expect.poll(()=>stored(page).then(x=>x.hash),{timeout:15000}).toBe(expected);
 await expect(page.getByText(/Editing one page:/)).toBeVisible();
 await page.getByRole('button',{name:'Preview',exact:true}).click();
 await expect(page.getByText(/Partial preview:/)).toBeVisible();
 await page.screenshot({path:testInfo.outputPath('paged-'+shape+'-preview.png'),fullPage:true});
 expect((await page.locator('.publish-article-body').innerText()).length).toBeLessThanOrEqual(16384);
 await page.getByRole('button',{name:'Edit',exact:true}).click();
 await page.getByRole('button',{name:'Previous text page',exact:true}).click();
 await expect.poll(()=>stored(page).then(x=>x.hash)).toBe(expected);
 const heartbeat=await page.evaluate(()=>window.qaHeartbeat);
 await page.reload();await expect(page.locator('.publish-body-input')).toBeVisible({timeout:15000});
 await expect.poll(()=>stored(page).then(x=>x.hash)).toBe(expected);
 await testInfo.attach('editor-'+shape,{body:Buffer.from(JSON.stringify({realClipboardPaste:true,bytes:4000000,sha256:expected,elapsedMs:Date.now()-began,heartbeat})),contentType:'application/json'});
});
test('Paged editor nontext clipboard and IME composition preserve draft',async({page},testInfo)=>{
 await enter(page);const input=page.locator('.publish-body-input');
 await input.fill('original');
 await input.evaluate(el=>{el.setSelectionRange(0,8);const d=new DataTransfer();d.setData('text/html','<b>not plain text</b>');el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}));});
 await expect(input).toHaveValue('original');
 await input.dispatchEvent('compositionstart',{data:''});await input.fill('composed');
 await expect(page.getByRole('button',{name:'Save draft and back',exact:true})).toBeDisabled();
 await expect(page.getByRole('button',{name:'Back to Articles',exact:true})).toBeDisabled();
 await expect.poll(()=>stored(page).then(x=>x.tail)).toBe('original');
 await input.dispatchEvent('compositionend',{data:'composed'});
 await input.dispatchEvent('input',{inputType:'insertCompositionText',data:'composed',isComposing:false});
 await expect.poll(()=>stored(page).then(x=>x.tail)).toBe('composed');
 await expect(page.getByRole('button',{name:'Save draft and back',exact:true})).toBeEnabled();
});
test('Paged editor real clipboard CRLF and CR bytes are preserved',async({page},testInfo)=>{
 await enter(page);const body='A\r\nB\rC\n😀';await paste(page,body);
 await expect.poll(()=>stored(page).then(x=>x.hash)).toBe(createHash('sha256').update(body).digest('hex'));
});

test("Paged editor upload scope drift preserves draft, explains cancellation and allows stable retry",async({page})=>{
  await fixture(page,{wallet:true,selectedIdentity:true});
  let releaseIdentity,releaseCapability,requested=false;
  const identityGate=new Promise(resolve=>releaseIdentity=resolve),capabilityGate=new Promise(resolve=>releaseCapability=resolve);
  await page.route(url=>url.pathname.endsWith("/api/v1/ids/alice"),async route=>{await identityGate;return route.fallback();});
  await page.route(url=>url.pathname.endsWith("/api/v1/boost")&&url.searchParams.has("capabilities"),async route=>{
    requested=true;await capabilityGate;return route.fulfill({json:{model:"publish-linked-capability-v2",network:"livenet",enabled:true,readerVersion:2,indexerVersion:2,serverTime:new Date().toISOString(),checkpoint:{height:975624,hash:"a".repeat(64)}}});
  });
  await page.goto("/?publish=1&write=1");
  await page.getByRole("button",{name:"Connect UniSat",exact:true}).click();
  await page.getByLabel("Article title",{exact:true}).fill("Scope guard");
  const body="x".repeat(100001);await paste(page,body);
  const hash=createHash("sha256").update(body).digest("hex");
  await expect.poll(()=>stored(page).then(x=>x.hash)).toBe(hash);
  await page.locator(".publish-linked-upload button").click();
  await expect.poll(()=>requested).toBe(true);releaseIdentity();
  await expect(page.locator(".publish-editor-toolbar")).toContainText("alice@proofofwork.me");
  releaseCapability();
  await expect(page.getByRole("alert")).toContainText("Your article or byline changed while preparing the upload. Your draft is preserved.");
  await expect(page.getByRole("dialog",{name:"Publish linked file"})).toHaveCount(0);
  await expect.poll(()=>stored(page).then(x=>x.hash)).toBe(hash);
  expect(await page.evaluate(()=>window.publishSignatureCalls)).toBe(0);
  await page.locator(".publish-linked-upload button").click();
  await expect(page.getByRole("dialog",{name:"Publish linked file"})).toBeVisible();
  expect(await page.evaluate(()=>window.publishSignatureCalls)).toBe(0);
  await page.getByRole("dialog",{name:"Publish linked file"}).getByRole("button",{name:"Close",exact:true}).click();
  await expect.poll(()=>stored(page).then(x=>x.hash)).toBe(hash);
});

for(const width of [390,1440])for(const shape of ['single-token','multiline','unicode','link-dense'])test('Bounded published reader exact4MB: '+shape+' at '+width,async({page},testInfo)=>{
 await page.setViewportSize({width,height:900});
 const body=shape==='single-token'?'x'.repeat(4000000):shape==='multiline'?('x'.repeat(79)+'\n').repeat(50000):shape==='unicode'?'😀'.repeat(1000000):('PROOFOFWORK.ME abc.pow plain text\n').repeat(130000).slice(0,4000000);
 const hash=createHash('sha256').update(body).digest('hex'),txid='a'.repeat(64);
 await fixture(page);
 await page.addInitScript(()=>{window.qaHeartbeat={maxGapMs:0,ticks:0};let last=performance.now();setInterval(()=>{const n=performance.now();window.qaHeartbeat.maxGapMs=Math.max(window.qaHeartbeat.maxGapMs,n-last);window.qaHeartbeat.ticks++;last=n;},50);});
 const article={v:2,title:'Maximum exact linked article',source:'linked-powcat1',size:4000000,sha256:hash,linkerTxid:'e'.repeat(64)};
 const articlePost={...post,article,articleVerification:'canonical-linked-powcat1-article-v2',text:article.title,articleBody:body};
 await page.route(url=>url.pathname.endsWith('/api/v1/boost'),route=>{
  if(route.request().method()!=='GET')return route.abort();
  const u=new URL(route.request().url()),payload=u.searchParams.has('detail')?{complete:true,snapshotId:'max-reader',mode:'detail',post:articlePost,items:[],totalCount:0,hasMore:false,start:0}:{complete:true,snapshotId:'max-reader',items:[articlePost],totalCount:1,hasMore:false,start:0,network:'livenet'};
  return route.fulfill({json:payload});
 });
 const began=Date.now();await page.goto('/?publish=1&article='+txid);
 await expect(page.locator('.publish-article-body')).toBeVisible({timeout:60000});
 const readyMs=Date.now()-began;
 const visible=page.locator('.publish-article-body');
 const first=await visible.evaluate(el=>({start:Number(el.dataset.sourceStart),end:Number(el.dataset.sourceEnd),text:el.textContent}));
 expect(first.start).toBe(0);expect(first.end).toBeLessThanOrEqual(16384);expect(first.text).toBe(body.slice(first.start,first.end));
 await expect(page.locator('nav[aria-label="Verified article reading pages"]')).toContainText('Partial reading view');
 await page.getByRole('button',{name:'Next reading page',exact:true}).click();
 const second=await visible.evaluate(el=>({start:Number(el.dataset.sourceStart),end:Number(el.dataset.sourceEnd),text:el.textContent}));
 expect(second.start).toBe(first.end);expect(second.text).toBe(body.slice(second.start,second.end));
 await page.getByRole('button',{name:'Previous reading page',exact:true}).click();expect(await visible.textContent()).toBe(first.text);
 const download=page.getByRole('link',{name:'Download full verified text',exact:true});await expect(download).toBeVisible();
 const proof=await download.evaluate(async el=>{const bytes=new Uint8Array(await(await fetch(el.href)).arrayBuffer());return {bytes:bytes.length,sha256:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(x=>x.toString(16).padStart(2,'0')).join('')};});expect(proof).toEqual({bytes:4000000,sha256:hash});
 await page.evaluate(()=>document.addEventListener('click',e=>{if(e.target.closest('a[download]')){window.qaDownloadClick=true;e.preventDefault();}},true));await download.click();expect(await page.evaluate(()=>window.qaDownloadClick)).toBe(true);
 await page.context().grantPermissions(['clipboard-read','clipboard-write']);
 await page.getByRole('button',{name:'Copy full verified text',exact:true}).click();await expect(page.getByText('Full verified text copied.',{exact:true})).toBeVisible();
 const copy=await page.evaluate(async()=>{const bytes=new TextEncoder().encode(await navigator.clipboard.readText());return {bytes:bytes.length,sha256:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(x=>x.toString(16).padStart(2,'0')).join('')};});expect(copy).toEqual(proof);
 await page.mouse.wheel(0,600);await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 const heartbeat=await page.evaluate(()=>window.qaHeartbeat);
 expect(heartbeat.maxGapMs).toBeLessThan(2000);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
 if(shape==='link-dense'){
  const link=page.locator('.publish-article-body a').first();await expect(link).toBeVisible();
  const href=await link.getAttribute('href');
  await page.evaluate(()=>document.addEventListener('click',e=>{const a=e.target.closest('a');if(a?.closest('.publish-article-body')){window.qaClickedHref=a.getAttribute('href');e.preventDefault();}},true));
  await link.click();expect(await page.evaluate(()=>window.qaClickedHref)).toBe(href);
 }
 await page.screenshot({path:testInfo.outputPath('reader-'+shape+'-'+width+'.png')});
 await testInfo.attach('reader-'+shape+'-'+width+'.json',{body:JSON.stringify({syntheticCanonicalApi:true,shape,width,readyMs,elapsedMs:Date.now()-began,heartbeat,...proof}),contentType:'application/json'});
});
