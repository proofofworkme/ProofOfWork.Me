import { expect, test } from "@playwright/test";
import { createHash } from "node:crypto";
import * as bitcoin from "bitcoinjs-lib";
import { createOwnerOutputCommitmentFixture } from "../fixtures/ownerOutputCommitment.mjs";
import { dnsChildPageSnapshot } from "../fixtures/dnsChildPageSnapshot.mjs";
import { readDnsSubdomainPageLinkSnapshot } from "../../src/features/pages/dnsSubdomainPageLinkClient.mjs";

const OWNER = createOwnerOutputCommitmentFixture().ownerAddress;
const OTHER = "1F1p9UEHuH5KTFR7Zsx93Khdrqhj6t5nFv";
const HASH = "a".repeat(64);
const PAGE = "b".repeat(64);
const SECOND = "c".repeat(64);
const LINK = "d".repeat(64);
const IMAGE_TXID = "e".repeat(64);
const PNG_BASE64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2ZfMAAAAASUVORK5CYII=";
const PNG_BYTES = Buffer.from(PNG_BASE64, "base64");
const PNG_HASH = createHash("sha256").update(PNG_BYTES).digest("hex");
const EPOCH = { txid: HASH, protocolVout: 1, recordOrdinal: 0 };
const HEIGHT = 970000;
const ACTIVATION = 969998;
const fixtureStates = new WeakMap();

test.afterEach(async ({ page }) => {
  const state = fixtureStates.get(page);
  if (!state) return;
  expect(state.writes).toEqual([]);
  expect(await page.evaluate(() => window.__browserDnsFixture?.signCalls ?? 0)).toBe(0);
});

function dnsSnapshot(name = "alice.pow", pageTxid = PAGE) {
  const snapshot = { network: "livenet", id: name.slice(0, -4), name, routable: true, status: "confirmed",
    coverage: { complete: true }, indexedThroughBlock: HEIGHT, checkpointHash: HASH,
    record: { id: name.slice(0, -4), network: "livenet", ownerAddress: OWNER, receiveAddress: OTHER,
      confirmed: true, txid: HASH, ownershipEpoch: EPOCH, ownershipEpochBlockHeight: ACTIVATION - 1 },
    pageLink: { name, pageTxid, network: "livenet", confirmed: true, status: "active", active: true,
      valid: true, ownerAddress: OWNER, epoch: EPOCH, ownershipEpoch: EPOCH, txid: LINK,
      blockHeight: HEIGHT - 1, protocolVout: 1, recordOrdinal: 0 },
    pageLinkCoverage: { network: "livenet", complete: true, activationHeight: ACTIVATION,
      indexedThroughBlock: HEIGHT, checkpointHash: HASH, witnessSha256: HASH,
      pageLinkSha256: HASH, blockCount: HEIGHT - ACTIVATION + 1,
      model: "dns-page-link-core-raw-block-coverage-v1" },
    pageLinkAdmission: { network: "livenet", ready: true, activationHeight: ACTIVATION,
      minSelfPaymentSats: 546, indexedThroughBlock: HEIGHT, checkpointHash: HASH,
      protocolPrefix: "pwdns1:page1:" },
    pageLinkEvents: [], pageLinkPendingEvents: [], pageLinkHistoricalRecords: [] };
  snapshot.records = [snapshot.record];
  return snapshot;
}

function pageTransaction(txid, { confirmed = true, html = true, sourceHtml } = {}) {
  const memo = sourceHtml ?? (html ? `<!doctype html><html><body><h1>${txid === PAGE ? "Alice page" : "Updated page"}</h1><script>document.body.dataset.executed="yes"</script></body></html>` : "An ordinary message");
  return { txid, vin: [{ prevout: { scriptpubkey_address: OWNER, value: 1000 } }],
    vout: [{ scriptpubkey_address: OWNER, value: 546 }, {
      scriptpubkey_type: "op_return", value: 0,
      scriptpubkey: Buffer.from(bitcoin.script.compile([bitcoin.opcodes.OP_RETURN, Buffer.from(`pwm1:m:${memo}`)])).toString("hex"),
      scriptpubkey_asm: `OP_RETURN OP_PUSHDATA1 ${Buffer.from(`pwm1:m:${memo}`).toString("hex")}`,
    }], status: { confirmed, block_height: confirmed ? HEIGHT - 2 : undefined,
      block_hash: confirmed ? HASH : undefined, block_time: 1791388800 } };
}

function linkedImage(txid, overrides = {}) {
  return { txid, network: "livenet", confirmed: true, name: "pixel.png", mime: "image/png",
    size: PNG_BYTES.length, fileHash: PNG_HASH, partTxids: [HASH],
    blockHeight: HEIGHT - 2, blockHash: HASH, bytes: PNG_BYTES, ...overrides };
}

async function fixture(page) {
  const state = { dns: dnsSnapshot(), requests: [], writes: [], external: [], pageOptions: {}, gate: null,
    pages: new Map(), assets: new Map(), assetRequests: [] };
  fixtureStates.set(page, state);
  await page.addInitScript(() => {
    if (window !== window.top) return;
    window.__browserDnsFixture = { signCalls: 0 };
    window.unisat = { getAccounts: async () => [], requestAccounts: async () => [], on() {}, removeListener() {},
      signPsbt: async () => { window.__browserDnsFixture.signCalls++; throw new Error("Browser fixture cannot sign"); } };
  });
  await page.route("**/api/v1/**", async route => {
    const url = new URL(route.request().url());
    url.pathname = url.pathname.replace(/^\/test-api(?=\/api\/)/u, "");
    state.requests.push(url);
    if (route.request().method() !== "GET") {
      state.writes.push(`${route.request().method()} ${url.pathname}`);
      return route.fulfill({ status: 405, contentType: "application/json", body: '{"error":"Read-only Browser fixture"}' });
    }
    if (url.pathname.startsWith("/api/v1/dns/")) {
      expect(url.searchParams.get("current")).toBe("1");
      expect(url.searchParams.get("fresh")).toBe("1");
      const response = structuredClone(state.dns);
      if (state.gate?.kind === "dns") await state.gate.promise;
      return route.fulfill({ contentType: "application/json", body: JSON.stringify(response) }).catch(() => {});
    }
    const linker = url.pathname.match(/^\/api\/v1\/powcat\/([a-f0-9]{64})$/u)?.[1];
    if (linker) {
      const download = url.searchParams.has("download");
      state.assetRequests.push({ txid: linker, download, fromBrowser: route.request().frame() === page.mainFrame() });
      const file = state.assets.get(linker);
      if (!file) return route.fulfill({ status: 404, json: { error: "Unknown linked file" } });
      const { bytes, ...metadata } = file;
      if (download) {
        if (state.gate?.kind === "asset" && state.gate.txid === linker) await state.gate.promise;
        return route.fulfill({ contentType: "application/octet-stream", body: bytes }).catch(() => {});
      }
      expect(url.searchParams.get("fresh")).toBe("1");
      return route.fulfill({ json: metadata });
    }
    const txid = url.pathname.match(/^\/api\/v1\/tx\/([a-f0-9]{64})$/u)?.[1];
    if (txid) {
      const response = pageTransaction(txid, state.pages.get(txid) ?? state.pageOptions);
      if (state.gate?.kind === "page" && txid === PAGE) await state.gate.promise;
      return route.fulfill({ contentType: "application/json", body: JSON.stringify({ tx: response }) }).catch(() => {});
    }
    const response = { network: "livenet", records: [], activity: [], pendingEvents: [], listings: [], sales: [],
      coverage: { complete: true }, indexedThroughBlock: HEIGHT, checkpointHash: HASH,
      registryCounts: { model: "proof-registry-counts-v1", complete: true, confirmedCount: 0, pendingCount: 0, totalCount: 0 },
      tokens: [], holders: [], mints: [], transfers: [], invalidEvents: [],
      directory: { model: "proof-token-directory-v1", complete: true, totalCount: 0 } };
    return route.fulfill({ contentType: "application/json", body: JSON.stringify(response) });
  });
  await page.route("https://example.invalid/**", route => { state.external.push(route.request().url()); return route.abort(); });
  {
    await page.route("**/*", async route => {
      if (!route.request().isNavigationRequest() || new URL(route.request().url()).pathname !== "/") return route.fallback();
      const response = await route.fetch();
      return route.fulfill({ response, headers: { ...response.headers(),
        "content-security-policy": `default-src 'self'; base-uri 'self'; object-src 'none'; script-src 'self'${process.env.POW_PLAYWRIGHT_PRODUCTION_BUILD === "1" ? "" : " 'unsafe-inline'"}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; media-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self'; frame-src 'self'; worker-src 'self' blob:`,
        "referrer-policy": "no-referrer" } });
    });
  }
  return state;
}

async function search(page, value) {
  await page.getByLabel("Transaction ID or .pow name", { exact: true }).fill(value);
  await page.getByRole("button", { name: "View Page", exact: true }).click();
}

async function expectStandaloneRoute(page, target = "") {
  const { origin, hostname } = new URL(page.url());
  const local = ["localhost", "127.0.0.1", "::1"].includes(hostname) || hostname.endsWith(".localhost");
  const expected = {
    "alice.pow": ["/?browser=1&name=alice.pow", "/name/alice.pow", "/name/alice.pow?browser=1"],
    "app.alice.pow": ["/?browser=1&name=app.alice.pow", "/name/app.alice.pow", "/name/app.alice.pow?browser=1"],
    [PAGE]: [`/?browser=1&txid=${PAGE}`, `/tx/${PAGE}`, `/tx/${PAGE}?browser=1`],
    "": ["/?browser=1", "/", "/?browser=1"],
  };
  await expect(page).toHaveURL(origin + expected[target][local ? 0 : hostname === "browser.proofofwork.me" ? 1 : 2]);
}

async function expectPage(page, title = "Alice page") {
  await expect(page.locator(".browser-page-grid")).toBeVisible();
  await expect(page.frameLocator(".browser-preview-card iframe").getByRole("heading", { name: title, exact: true })).toBeVisible();
  await expect(page.locator(".browser-preview-card iframe")).toHaveAttribute("sandbox", "");
  const frame = page.frames().find(item => item !== page.mainFrame());
  expect(await frame.evaluate(() => document.body.dataset.executed)).toBeUndefined();
}

for (const route of ["/?browser=1", "/?folder=browser"]) {
  test(`Confirmed .pow links load verified static HTML in ${route}`, async ({ page }) => {
    const state = await fixture(page);
    await page.goto(route);
    await search(page, " ALICE.POW ");
    await expectPage(page);
    await expect(page.getByLabel("Transaction ID or .pow name", { exact: true })).toHaveValue("alice.pow");
    await expect(page.locator(".browser-proof-card")).toContainText("alice.pow");
    await expect(page.locator(".browser-proof-card")).toContainText(PAGE);
    await expect(page.locator(".browser-proof-card")).toContainText(LINK);
    expect(state.requests.some(url => url.pathname === "/api/v1/dns/alice")).toBe(true);
    if (route.includes("browser=1")) {
      await expectStandaloneRoute(page, "alice.pow");
      await page.reload();
      await expectPage(page);
      await page.screenshot({ path: "/tmp/pages-dns-browser-desktop.png", fullPage: true });
    }
  });
}

for (const route of ["/?browser=1", "/?folder=browser"]) {
  test(`Confirmed child .pow links validate their current lifecycle in ${route}`, async ({ page }) => {
    const state = await fixture(page); state.dns = dnsChildPageSnapshot();
    const snapshot = readDnsSubdomainPageLinkSnapshot(state.dns, "app.alice.pow", {
      network: "livenet", validateAddress: address => [OWNER, OTHER].includes(address) });
    expect(snapshot.pageLink.pageTxid).toBe(PAGE);
    await page.goto(route);
    await search(page, " APP.ALICE.POW ");
    await expectPage(page);
    await expect(page.getByLabel("Transaction ID or .pow name", { exact: true })).toHaveValue("app.alice.pow");
    await expect(page.locator(".browser-proof-card")).toContainText("app.alice.pow");
    await expect(page.locator(".browser-proof-card")).toContainText(state.dns.subdomainPageLink.txid);
    expect(state.requests.some(url => url.pathname === "/api/v1/dns/app.alice")).toBe(true);
    expect(state.requests.some(url => url.pathname === "/api/v1/dns/alice")).toBe(false);
    if (route.includes("browser=1")) {
      await expectStandaloneRoute(page, "app.alice.pow");
      await page.reload();
      await expectPage(page);
    }
  });
}

for (const [label, mutate] of [
  ["stale child lifecycle", state => { state.dns.subdomainPageLink.child = { ...EPOCH, txid: SECOND }; }],
  ["incomplete child page-link coverage", state => { state.dns.subdomainPageLinkCoverage.complete = false; }],
  ["missing signed child event", state => { state.dns.subdomainPageLinkEvents = []; }],
  ["forged signed child proof", state => { delete state.dns.subdomainPageLinkEvents[0].transactionEvidence; }],
  ["weak signed child proof", state => {
    const event = state.dns.subdomainPageLinkEvents[0];
    const signed = createOwnerOutputCommitmentFixture({ payload: event.payload, number: 3, hashTypes: [2] });
    Object.assign(event, signed); state.dns.subdomainPageLink.txid = signed.txid;
  }],
]) {
  test(`Browser rejects ${label} before requesting child content`, async ({ page }) => {
    const state = await fixture(page); state.dns = dnsChildPageSnapshot(); mutate(state);
    await page.goto("/?browser=1");
    await search(page, "app.alice.pow");
    await expect(page.getByRole("button", { name: "View Page", exact: true })).toBeEnabled();
    await expect(page.locator(".browser-page-grid")).toHaveCount(0);
    expect(state.requests.some(url => url.pathname === "/api/v1/dns/app.alice")).toBe(true);
    expect(state.requests.some(url => url.pathname === `/api/v1/tx/${PAGE}`)).toBe(false);
  });
}

const invalidSnapshots = [
  ["cleared link", state => { state.dns.pageLink = null; }],
  ["pending link", state => { state.dns.pageLink.confirmed = false; }],
  ["new owner", state => { state.dns.record.ownerAddress = OTHER; }],
  ["new ownership epoch", state => { state.dns.record.ownershipEpoch = { ...EPOCH, txid: SECOND }; }],
  ["incomplete coverage", state => { state.dns.pageLinkCoverage.complete = false; }],
  ["different checkpoint", state => { state.dns.pageLinkCoverage.checkpointHash = SECOND; }],
  ["different network", state => { state.dns.pageLink.network = "testnet4"; }],
  ["unready admission", state => { state.dns.pageLinkAdmission.ready = false; }],
  ["noncanonical name", state => { state.dns.pageLink.name = "bob.pow"; }],
];
for (const [label, mutate] of invalidSnapshots) {
  test(`Browser rejects ${label} before requesting page content`, async ({ page }) => {
    const state = await fixture(page); mutate(state);
    await page.goto("/?browser=1");
    await search(page, "alice.pow");
    await expect(page.getByRole("button", { name: "View Page", exact: true })).toBeEnabled();
    await expect(page.locator(".browser-page-grid")).toHaveCount(0);
    expect(state.requests.some(url => url.pathname === `/api/v1/tx/${PAGE}`)).toBe(false);
  });
}

for (const options of [{ confirmed: false }, { html: false }]) {
  test(`A .pow link cannot open ${options.html === false ? "non-HTML" : "pending"} target content`, async ({ page }) => {
    const state = await fixture(page); state.pageOptions = options;
    await page.goto("/?browser=1");
    await search(page, "alice.pow");
    await expect(page.getByRole("button", { name: "View Page", exact: true })).toBeEnabled();
    await expect(page.locator(".browser-page-grid")).toHaveCount(0);
    expect(state.requests.some(url => url.pathname === `/api/v1/tx/${PAGE}`)).toBe(true);
  });
}

test("Name URL reload and Back resolve the current link rather than a saved target", async ({ page }) => {
  const state = await fixture(page);
  await page.goto("/?browser=1&name=alice.pow");
  await expectPage(page);
  state.dns = dnsSnapshot("alice.pow", SECOND);
  await page.reload();
  await expectPage(page, "Updated page");
  await search(page, PAGE);
  await expectPage(page);
  await page.goBack();
  await expectPage(page, "Updated page");
  await expect(page.getByLabel("Transaction ID or .pow name", { exact: true })).toHaveValue("alice.pow");
});

for (const kind of ["dns", "page"]) {
  test(`Network changes discard stale ${kind} responses`, async ({ page }) => {
    const state = await fixture(page);
    let release;
    state.gate = { kind, promise: new Promise(resolve => { release = resolve; }) };
    await page.goto("/?browser=1");
    await search(page, "alice.pow");
    await expect.poll(() => state.requests.some(url => url.pathname === (kind === "dns" ? "/api/v1/dns/alice" : `/api/v1/tx/${PAGE}`))).toBe(true);
    await page.getByLabel("Browser ProofOfWork network", { exact: true }).selectOption("testnet4");
    release(); state.gate = null;
    await expect(page.getByRole("button", { name: "View Page", exact: true })).toBeEnabled();
    await expect(page.locator(".browser-page-grid")).toHaveCount(0);
    await search(page, SECOND);
    await expectPage(page, "Updated page");
    await expect(page.locator(".browser-proof-card")).toContainText("Testnet4");
    await expect(page.locator(".browser-proof-card")).not.toContainText("alice.pow");
  });
}

test("Direct txids retain pending preview and skip DNS resolution", async ({ page }) => {
  const state = await fixture(page); state.pageOptions = { confirmed: false };
  await page.goto(`/?browser=1&txid=${PAGE}`);
  await expectPage(page);
  await expect(page.locator(".browser-proof-card")).toContainText("Pending");
  await search(page, PAGE);
  await expectStandaloneRoute(page, PAGE);
  await page.reload();
  await expectPage(page);
  await expect(page.locator(".browser-proof-card")).toContainText("Pending");
  expect(state.requests.some(url => url.pathname.startsWith("/api/v1/dns/"))).toBe(false);
});

test("Mobile Browser keeps linked-name evidence readable within the viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fixture(page);
  await page.goto("/?browser=1&name=alice.pow");
  await expectPage(page);
  await expect(page.locator(".browser-proof-card")).toContainText("alice.pow");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  await page.screenshot({ path: "/tmp/pages-dns-browser-mobile.png", fullPage: true });
});

test("Unsupported names and non-Mainnet DNS never request domain content", async ({ page }) => {
  const state = await fixture(page);
  await page.goto("/?browser=1");
  await search(page, "deep.app.alice.pow");
  await expect(page.getByRole("button", { name: "View Page", exact: true })).toBeEnabled();
  expect(state.requests.some(url => url.pathname.startsWith("/api/v1/dns/"))).toBe(false);
  await page.getByLabel("Browser ProofOfWork network", { exact: true }).selectOption("testnet4");
  await search(page, "alice.pow");
  await expect(page.locator(".desktop-route-status")).toContainText("Mainnet only");
  expect(state.requests.some(url => url.pathname.startsWith("/api/v1/dns/"))).toBe(false);
});

async function openPageReferences(page, title = "Page links") {
  const summary = page.locator("summary").filter({ hasText: title });
  const details = page.locator("details").filter({ has: summary });
  if (await details.getAttribute("open") === null) await summary.click();
  return details;
}

for (const route of ["/?browser=1", "/?folder=browser"]) {
  test(`Phase 1 enables verified page links and static images in ${route}`, async ({ page }) => {
    const state = await fixture(page);
    const sourceHtml = `<!doctype html><html><body><h1>Hybrid page</h1>
      <a href="pow://${SECOND}">Open transaction</a>
      <a href="pow://alice.pow">Open .pow page</a>
      <a href="https://example.invalid/reader?ref=page">External reader</a>
      <a href="https://author@example.invalid/reader">Credentialed link</a>
      <img id="verified-image" alt="Verified pixel" src="pow://${IMAGE_TXID}?sha256=${PNG_HASH}">
      <img id="remote-image" alt="Remote pixel" src="https://example.invalid/image.png">
      <script>document.body.dataset.executed = "yes"</script></body></html>`;
    state.pages.set(PAGE, { sourceHtml });
    state.dns = dnsSnapshot("alice.pow", SECOND);
    state.assets.set(IMAGE_TXID, linkedImage(IMAGE_TXID));

    await page.goto(route);
    await search(page, PAGE);
    await expectPage(page, "Hybrid page");
    const frame = page.frameLocator(".browser-preview-card iframe");
    await expect(frame.locator("body")).toHaveAttribute("inert", "");
    await expect(frame.locator('a').filter({ hasText: "Open transaction" })).not.toHaveAttribute("href", /./u);
    const image = frame.locator("#verified-image");
    const links = await openPageReferences(page);
    await expect(image).not.toHaveAttribute("src", /./u);
    expect(state.assetRequests).toEqual([]);
    await links.getByRole("button", { name: "Load referenced images", exact: true }).click();
    await expect(image).toHaveAttribute("src", /^data:image\/png;base64,/u);
    await expect.poll(() => image.evaluate(node => node.naturalWidth)).toBe(1);
    await expect(frame.locator("#remote-image")).not.toHaveAttribute("src", /./u);
    expect(state.assetRequests).toEqual([
      { txid: IMAGE_TXID, download: false, fromBrowser: true },
      { txid: IMAGE_TXID, download: true, fromBrowser: true },
    ]);
    expect(await page.locator(".browser-source-card pre").textContent()).toBe(sourceHtml);
    expect(state.requests.some(url => url.pathname.endsWith(`/tx/${SECOND}`) || url.pathname.endsWith("/dns/alice"))).toBe(false);

    const outbound = links.getByRole("link", { name: /External reader/u });
    await expect(outbound).toHaveAttribute("href", "https://example.invalid/reader?ref=page");
    await expect(outbound).toHaveAttribute("target", "_blank");
    await expect(links.getByText("Credentialed link", { exact: true })).toHaveCount(0);
    await links.getByRole("button", { name: /Open transaction/u }).click();
    await expectPage(page, "Updated page");
    await expect(page.getByLabel("Transaction ID or .pow name", { exact: true })).toHaveValue(SECOND);
    await expect(page.locator(".browser-proof-card")).toContainText(SECOND);

    await page.getByRole("button", { name: "Back", exact: true }).click();
    await expectPage(page, "Hybrid page");
    const restoredLinks = await openPageReferences(page);
    await expect(image).not.toHaveAttribute("src", /./u);
    await expect(restoredLinks.getByRole("button", { name: "Load referenced images", exact: true })).toBeEnabled();
    expect(state.assetRequests).toHaveLength(2);
    await restoredLinks.getByRole("button", { name: /Open \.pow page/u }).click();
    await expectPage(page, "Updated page");
    await expect(page.getByLabel("Transaction ID or .pow name", { exact: true })).toHaveValue("alice.pow");
    await expect(page.locator(".browser-proof-card")).toContainText(LINK);
    expect(state.requests.some(url => url.pathname === "/api/v1/dns/alice")).toBe(true);
    expect(state.external).toEqual([]);
  });
}

test("Phase 1 omits pin-mismatched, corrupted, pending and unsupported linked images", async ({ page }) => {
  const state = await fixture(page);
  const invalid = [
    { txid: "1".repeat(64), digest: HASH, overrides: {} },
    { txid: "2".repeat(64), digest: PNG_HASH, overrides: { bytes: Buffer.alloc(PNG_BYTES.length) } },
    { txid: "3".repeat(64), digest: PNG_HASH, overrides: { confirmed: false } },
    { txid: "4".repeat(64), digest: PNG_HASH, overrides: { mime: "image/svg+xml" } },
  ];
  for (const item of invalid) state.assets.set(item.txid, linkedImage(item.txid, item.overrides));
  const images = invalid.map(({ txid, digest }) => `<img alt="Linked image" src="pow://${txid}?sha256=${digest}">`).join("");
  state.pageOptions = { sourceHtml: `<!doctype html><html><body><h1>Unavailable images</h1>${images}</body></html>` };
  await page.goto(`/?browser=1&txid=${PAGE}`);
  await expectPage(page, "Unavailable images");

  const references = await openPageReferences(page, "Page images");
  expect(state.assetRequests).toEqual([]);
  await references.getByRole("button", { name: "Load referenced images", exact: true }).click();
  await expect(references.locator(".browser-reference-status")).toHaveText("Referenced images unavailable.");
  const frame = page.frameLocator(".browser-preview-card iframe");
  await expect(frame.locator("img[src]")).toHaveCount(0);
  expect(state.assetRequests.filter(request => !request.download).map(request => request.txid).sort()).toEqual(invalid.map(item => item.txid));
  expect(state.assetRequests.filter(request => request.download).map(request => request.txid)).toEqual([invalid[1].txid]);
  expect(state.assetRequests.every(request => request.fromBrowser)).toBe(true);
});

test("Phase 1 opens pending HTML without fetching its linked images", async ({ page }) => {
  const state = await fixture(page);
  state.pageOptions = { confirmed: false, sourceHtml: `<!doctype html><html><body><h1>Pending hybrid page</h1>
    <img alt="Linked image" src="pow://${IMAGE_TXID}?sha256=${PNG_HASH}"></body></html>` };
  state.assets.set(IMAGE_TXID, linkedImage(IMAGE_TXID));
  await page.goto(`/?browser=1&txid=${PAGE}`);
  await expectPage(page, "Pending hybrid page");
  await expect(page.locator(".browser-proof-card")).toContainText("Pending");
  await expect(page.frameLocator(".browser-preview-card iframe").locator("img[src]")).toHaveCount(0);
  await expect(page.getByText("Load referenced images", { exact: true })).toHaveCount(0);
  expect(state.assetRequests).toEqual([]);
});

test("Phase 1 clears verified pages and image authorization when switching networks", async ({ page }) => {
  const state = await fixture(page);
  state.pageOptions = { sourceHtml: `<!doctype html><html><body><h1>Hybrid page</h1>
    <img alt="Linked image" src="pow://${IMAGE_TXID}?sha256=${PNG_HASH}"></body></html>` };
  state.assets.set(IMAGE_TXID, linkedImage(IMAGE_TXID));
  await page.goto(`/?browser=1&txid=${PAGE}`);
  await expectPage(page, "Hybrid page");
  const references = await openPageReferences(page, "Page images");
  await references.getByRole("button", { name: "Load referenced images", exact: true }).click();
  await expect(page.frameLocator(".browser-preview-card iframe").locator("img")).toHaveAttribute("src", /^data:/u);

  const network = page.getByLabel("Browser ProofOfWork network", { exact: true });
  await network.selectOption("testnet4");
  await expect(page.locator(".browser-page-grid")).toHaveCount(0);
  await network.selectOption("livenet");
  await expect(page.locator(".browser-page-grid")).toHaveCount(0);
  expect(state.assetRequests).toHaveLength(2);

  await search(page, PAGE);
  await expectPage(page, "Hybrid page");
  await expect(page.frameLocator(".browser-preview-card iframe").locator("img[src]")).toHaveCount(0);
  expect(state.assetRequests).toHaveLength(2);
});

test("Phase 1 cancels pending image bytes when a native link leaves the page", async ({ page }) => {
  const state = await fixture(page);
  state.pages.set(PAGE, { sourceHtml: `<!doctype html><html><body><h1>Hybrid page</h1>
    <a href="pow://${SECOND}">Open transaction</a>
    <img alt="Linked image" src="pow://${IMAGE_TXID}?sha256=${PNG_HASH}"></body></html>` });
  state.assets.set(IMAGE_TXID, linkedImage(IMAGE_TXID));
  let release;
  state.gate = { kind: "asset", txid: IMAGE_TXID, promise: new Promise(resolve => { release = resolve; }) };
  let canceled = false;
  page.on("requestfailed", request => {
    const url = new URL(request.url());
    if (url.pathname.endsWith(`/powcat/${IMAGE_TXID}`) && url.searchParams.has("download")) canceled = true;
  });
  try {
    await page.goto(`/?folder=browser&txid=${PAGE}`);
    await expectPage(page, "Hybrid page");
    const links = await openPageReferences(page);
    expect(state.assetRequests).toEqual([]);
    await links.getByRole("button", { name: "Load referenced images", exact: true }).click();
    await expect.poll(() => state.assetRequests.some(request => request.download)).toBe(true);
    await links.getByRole("button", { name: /Open transaction/u }).click();
    await expectPage(page, "Updated page");
    await expect.poll(() => canceled).toBe(true);
    await expect(page.frameLocator(".browser-preview-card iframe").locator("img")).toHaveCount(0);
  } finally {
    release();
  }
});

const COUNTER_HTML = `<!doctype html><html><head><title>Proof counter</title></head><body>
<h1>Proof counter</h1><button id="add">Add proof</button><output id="counter">0</output><pre id="scope"></pre>
<img id="embedded" alt="Embedded proof" src="data:image/png;base64,${PNG_BASE64}">
<script>let count=0; document.getElementById('add').onclick=()=>document.getElementById('counter').textContent=String(++count);
const evidence={wallet:typeof window.unisat};
try{parent.document.body.dataset.browserEscape='yes';evidence.parent='exposed'}catch{evidence.parent='blocked'}
try{localStorage.setItem('browser-escape','yes');evidence.storage='exposed'}catch{evidence.storage='blocked'}
document.getElementById('scope').textContent=JSON.stringify(evidence);
fetch('https://example.invalid/browser-runtime/fetch').catch(()=>{});
fetch('/api/v1/browser-runtime/sign',{method:'POST'}).catch(()=>{});
</script><script src="https://example.invalid/browser-runtime/script"></script><img src="https://example.invalid/browser-runtime/image"></body></html>`;

for (const route of ["/?browser=1", "/?folder=browser"]) {
  test(`Published inline apps run explicitly and stay isolated in ${route}`, async ({ page }) => {
    const state = await fixture(page); state.pageOptions = { sourceHtml: COUNTER_HTML };
    await page.goto(route);
    await search(page, PAGE);
    const frame = page.frameLocator(".browser-preview-card iframe");
    await expect(frame.getByRole("heading", { name: "Proof counter", exact: true })).toBeVisible();
    await expect(frame.locator("#counter")).toHaveText("0");
    await expect(frame.locator("#scope")).toBeEmpty();
    await expect(page.locator(".browser-preview-card iframe")).toHaveAttribute("sandbox", "");
    await page.getByRole("button", { name: "Run app", exact: true }).click();
    const app = page.frameLocator('iframe[title="Published Pages app"]');
    await expect(page.locator('iframe[title="Published Pages app"]')).toHaveAttribute("sandbox", "allow-scripts");
    await expect(app.locator("#scope")).toHaveText('{"wallet":"undefined","parent":"blocked","storage":"blocked"}');
    await app.getByRole("button", { name: "Add proof", exact: true }).click();
    await expect(app.locator("#counter")).toHaveText("1");
    await expect.poll(() => app.locator("#embedded").evaluate(image => image.naturalWidth)).toBe(1);
    expect(state.external).toEqual([]);
    expect(await page.evaluate(() => ({ escaped: document.body.dataset.browserEscape, storage: localStorage.getItem("browser-escape") }))).toEqual({ escaped: undefined, storage: null });
    await page.getByRole("button", { name: "Stop app", exact: true }).click();
    await expect(page.locator('iframe[title="Published Pages app"]')).toHaveCount(0);
    await page.getByRole("button", { name: "Run app", exact: true }).click();
    await expect(app.locator("#counter")).toHaveText("0");
    await page.getByRole("button", { name: "Reload page", exact: true }).click();
    await expect(page.locator('iframe[title="Published Pages app"]')).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Run app", exact: true })).toBeVisible();
    expect(state.external).toEqual([]);
  });
}

test("Published app frame cannot navigate outside the Browser's frame policy", async ({ page }) => {
  const state = await fixture(page);
  state.pageOptions = { sourceHtml: '<!doctype html><html><body><button id="navigate">Navigate app</button><script>document.getElementById("navigate").onclick=()=>location.assign("https://example.invalid/browser-runtime/document");</script></body></html>' };
  await page.goto(`/?browser=1&txid=${PAGE}`);
  await page.getByRole("button", { name: "Run app", exact: true }).click();
  await page.frameLocator('iframe[title="Published Pages app"]').getByRole("button", { name: "Navigate app", exact: true }).click();
  await page.waitForTimeout(250);
  expect(state.external).toEqual([]);
  await expect(page).toHaveURL(new RegExp(PAGE, "u"));
});

test("A new Browser tab stays in Browser after a fresh reload", async ({ page }) => {
  await fixture(page);
  await page.goto("/?browser=1");
  await search(page, PAGE);
  await expectPage(page);
  await page.getByRole("button", { name: "New tab", exact: true }).click();
  await expectStandaloneRoute(page);
  await page.reload();
  await expect(page.getByRole("heading", { name: "ProofOfWork Browser", exact: true })).toBeVisible();
  await expect(page.getByLabel("Transaction ID or .pow name", { exact: true })).toBeEmpty();
  await expect(page.locator(".browser-page-grid")).toHaveCount(0);
  await expect(page.getByRole("tab")).toHaveCount(1);
});

test("Browser tabs keep independent Back/Forward history and never restore app execution", async ({ page }) => {
  const state = await fixture(page); state.pageOptions = { sourceHtml: COUNTER_HTML };
  await page.goto("/?browser=1");
  await search(page, PAGE);
  await search(page, SECOND);
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByLabel("Transaction ID or .pow name", { exact: true })).toHaveValue(PAGE);
  await page.getByRole("button", { name: "Forward", exact: true }).click();
  await expect(page.getByLabel("Transaction ID or .pow name", { exact: true })).toHaveValue(SECOND);
  await page.getByRole("button", { name: "Run app", exact: true }).click();
  await expect(page.locator('iframe[title="Published Pages app"]')).toBeVisible();
  await page.getByRole("button", { name: "New tab", exact: true }).click();
  await expect(page.getByRole("tab")).toHaveCount(2);
  await expect(page.getByLabel("Transaction ID or .pow name", { exact: true })).toBeEmpty();
  await expect(page.locator('iframe[title="Published Pages app"]')).toHaveCount(0);
  await search(page, PAGE);
  await page.getByRole("tab").first().click();
  await expect(page.getByLabel("Transaction ID or .pow name", { exact: true })).toHaveValue(SECOND);
  await expect(page.locator('iframe[title="Published Pages app"]')).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Back", exact: true })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Forward", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Close tab", exact: false }).first().click();
  await expect(page.getByRole("tab")).toHaveCount(1);
  await expect(page.getByLabel("Transaction ID or .pow name", { exact: true })).toHaveValue(PAGE);
});

for (const width of [390, 1440]) {
  test(`Browser gives the page the viewport and keeps evidence/source collapsible at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await fixture(page);
    await page.goto(`/?browser=1&txid=${PAGE}`);
    await expectPage(page);
    const viewport = await page.locator(".browser-preview-card iframe").boundingBox();
    expect(viewport.width).toBeGreaterThan(width - 60);
    expect(viewport.height).toBeGreaterThan(600);
    await expect(page.locator(".browser-proof-card")).not.toHaveAttribute("open", "");
    await page.locator(".browser-proof-card > summary").click();
    await expect(page.locator(".browser-proof-card dd").last()).toBeVisible();
    await page.locator(".browser-source-card > summary").click();
    await expect(page.locator(".browser-source-card pre")).toBeVisible();
    await page.getByRole("button", { name: "Expand viewport", exact: true }).click();
    await expect(page.getByRole("button", { name: "Restore viewport", exact: true })).toHaveAttribute("aria-pressed", "true");
    expect((await page.locator(".browser-preview-card iframe").boundingBox()).height).toBeGreaterThan(viewport.height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    await page.screenshot({ path: `/tmp/proof-browser-upgrade-${width}.png`, fullPage: true });
  });
}

async function expectFullscreenPageGeometry(page) {
  await expect(page.getByRole("button", { name: "Exit full screen", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.fullscreenElement?.classList.contains("browser-window"))).toBe(true);
  const frame = page.locator(".browser-preview-card iframe");
  await expect.poll(() => frame.evaluate(element => {
    const root = element.closest(".browser-window").getBoundingClientRect();
    return Math.abs(root.bottom - element.getBoundingClientRect().bottom);
  })).toBeLessThanOrEqual(1);
  const geometry = await frame.evaluate(element => {
    const root = element.closest(".browser-window");
    const rect = node => {
      const { top, right, bottom, left, width, height } = node.getBoundingClientRect();
      return { top, right, bottom, left, width, height };
    };
    const chrome = [...root.querySelectorAll(":scope > .browser-tabs-row, :scope > .browser-toolbar, :scope > .browser-page-toolbar, :scope > .browser-notice, :scope > .browser-run-note")];
    return { root: rect(root), grid: rect(element.closest(".browser-page-grid")), frame: rect(element),
      chromeBottom: Math.max(...chrome.map(node => rect(node).bottom)),
      viewportWidth: innerWidth, viewportHeight: innerHeight,
      scrollHeight: root.scrollHeight, clientHeight: root.clientHeight };
  });
  expect(geometry.root.width).toBeCloseTo(geometry.viewportWidth, 0);
  expect(geometry.root.height).toBeCloseTo(geometry.viewportHeight, 0);
  expect(geometry.frame.top).toBeGreaterThanOrEqual(geometry.chromeBottom - 1);
  expect(geometry.frame.height).toBeGreaterThan(0);
  for (const edge of ["top", "right", "bottom", "left"]) {
    expect(Math.abs(geometry.frame[edge] - geometry.grid[edge]), `iframe fills page grid ${edge}`).toBeLessThanOrEqual(1);
  }
  expect(Math.abs(geometry.frame.height - (geometry.root.bottom - geometry.chromeBottom))).toBeLessThanOrEqual(1);
  expect(geometry.scrollHeight).toBeLessThanOrEqual(geometry.clientHeight + 1);
  if (geometry.viewportHeight >= 1000) expect(geometry.frame.height).toBeGreaterThan(geometry.viewportHeight * .7);
  await expect(page.locator(".browser-inspectors")).toBeHidden();
}

for (const route of ["/?browser=1", "/?folder=browser"]) {
  for (const viewport of [{ width: 1920, height: 1080 }, { width: 390, height: 844 }, { width: 640, height: 360 }]) {
    test(`Browser fullscreen fills its remaining viewport at ${viewport.width}x${viewport.height} in ${route}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      const state = await fixture(page);
      const sourceHtml = '<!doctype html><html><head><title>Alice page</title><style>body{margin:0;min-height:200vh}</style></head><body><button id="counter">Count 0</button><h1>Alice page</h1><script>let count=0;document.querySelector("#counter").addEventListener("click",event=>{event.target.textContent="Count "+(++count)})</script></body></html>';
      state.pageOptions = { sourceHtml };
      await page.goto(route);
      await search(page, PAGE);
      await expectPage(page);
      const iframe = page.locator(".browser-preview-card iframe");
      const source = page.locator(".browser-source-card pre");
      expect(await source.textContent()).toBe(sourceHtml);
      const initialHeight = (await iframe.boundingBox()).height;

      for (const expanded of [false, true]) {
        if (expanded) {
          await page.getByRole("button", { name: "Expand viewport", exact: true }).click();
          expect((await iframe.boundingBox()).height).toBeGreaterThan(initialHeight);
        }
        await page.getByRole("button", { name: "Full screen", exact: true }).click();
        await expectFullscreenPageGeometry(page);
        await expect(iframe).toHaveAttribute("sandbox", "");
        expect(await source.textContent()).toBe(sourceHtml);
        await page.getByRole("button", { name: "Exit full screen", exact: true }).click();
        expect(await page.evaluate(() => document.fullscreenElement === null)).toBe(true);
        await expect(page.getByRole("button", { name: expanded ? "Restore viewport" : "Expand viewport", exact: true }))
          .toHaveAttribute("aria-pressed", String(expanded));
      }

      await page.getByRole("button", { name: "Run app", exact: true }).click();
      const app = page.frameLocator(".browser-preview-card iframe");
      await app.getByRole("button", { name: "Count 0", exact: true }).click();
      await expect(app.getByRole("button", { name: "Count 1", exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Full screen", exact: true }).click();
      await expectFullscreenPageGeometry(page);
      await expect(iframe).toHaveAttribute("sandbox", "allow-scripts");
      await expect(iframe).toHaveAttribute("allow", /fullscreen 'none'/u);
      await page.getByRole("button", { name: "Exit full screen", exact: true }).click();
      await expect(app.getByRole("button", { name: "Count 1", exact: true })).toBeVisible();
      expect(await source.textContent()).toBe(sourceHtml);
      await page.getByRole("button", { name: "Stop app", exact: true }).click();
      await expectPage(page);
      await page.getByRole("button", { name: "Restore viewport", exact: true }).click();
      expect((await iframe.boundingBox()).height).toBeCloseTo(initialHeight, 0);
      expect(await source.textContent()).toBe(sourceHtml);
    });
  }
}
