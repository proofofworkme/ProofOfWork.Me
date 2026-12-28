// Read-only release check. Verify a real historical page, then exercise the
// deployed reader with synthetic responses intercepted inside disposable tabs.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { chromium, expect } from "@playwright/test";
import { opcodes, script } from "bitcoinjs-lib";

const WELCOME = "8c2fd17b10a6550896035b9f725054d3c6e10c314911808d8f7aaa2955c3015b";
const PAGE = "a1".repeat(32);
const TARGET = "b2".repeat(32);
const LINKER = "c3".repeat(32);
const BLOCK = "d4".repeat(32);
const EXTERNAL = "https://example.invalid/browser-reference";
const IMAGE = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==", "base64");
const fileHash = createHash("sha256").update(IMAGE).digest("hex");
const fixtureHtml = `<!doctype html><html><title>Reference fixture</title><body>
  <h1>Reference fixture</h1>
  <a href="pow://${TARGET}">Next fixture page</a>
  <a href="pow://${WELCOME}">Historical welcome page</a>
  <a href="${EXTERNAL}">External fixture link</a>
  <img alt="Verified fixture image" src="pow://${LINKER}?sha256=${fileHash}">
  <img alt="External fixture image" src="${EXTERNAL}.png">
  <script>
    function storageIsolated(name) {
      try { return window[name] === undefined; }
      catch (error) { return error.name === "SecurityError"; }
    }
    document.body.dataset.runnerCheck = JSON.stringify({
      origin: self.origin,
      wallet: typeof window.unisat,
      localStorageIsolated: storageIsolated("localStorage"),
      sessionStorageIsolated: storageIsolated("sessionStorage"),
    });
  </script>
</body></html>`;

function transaction(txid) {
  const html = txid === PAGE ? fixtureHtml : "<!doctype html><html><body><h1>Linked fixture page</h1></body></html>";
  const memo = Buffer.from(`pwm1:m:${html}`);
  const output = Buffer.from(script.compile([opcodes.OP_RETURN, memo]));
  return { tx: {
    txid,
    vin: [],
    vout: [{ scriptpubkey_type: "op_return", value: 0, scriptpubkey: output.toString("hex"),
      scriptpubkey_asm: `OP_RETURN OP_PUSHDATA2 ${memo.toString("hex")}` }],
    status: { confirmed: true, block_height: 974000, block_hash: BLOCK, block_time: 1791388800 },
  } };
}

async function browserRoute(context, host, route) {
  const page = await context.newPage();
  const origin = `https://${host}.proofofwork.me`;
  const open = async txid => {
    const response = await page.goto(`${origin}/${route(txid)}`, { waitUntil: "domcontentloaded" });
    assert.ok(response?.ok(), `${host} Browser is unavailable`);
  };
  const browser = page.getByRole("region", { name: "ProofOfWork Browser", exact: true });
  const preview = browser.locator(".browser-preview-card iframe");
  const frame = browser.frameLocator(".browser-preview-card iframe");
  const assertStatic = async () => {
    await expect(preview).toHaveAttribute("sandbox", "");
    await expect(frame.locator("body")).toHaveAttribute("inert", "");
  };
  try {
    await open(WELCOME);
    await expect(page.getByText("Verified confirmed HTML page.", { exact: true }).first()).toBeVisible({ timeout: 60_000 });
    await expect(browser.getByLabel("Transaction ID or .pow name")).toHaveValue(WELCOME);
    await assertStatic();

    const externalRequests = [];
    const fileReads = [];
    const txPaths = new Map([PAGE, TARGET].map(txid => [`/api/v1/tx/${txid}`, txid]));
    const linkerPath = `/api/v1/powcat/${LINKER}`;
    await page.route(url => url.origin === origin && (txPaths.has(url.pathname) || url.pathname === linkerPath), async routeRequest => {
      const request = routeRequest.request();
      const url = new URL(request.url());
      if (request.method() !== "GET") return routeRequest.fallback();
      assert.equal(url.searchParams.get("network"), "livenet");
      const txid = txPaths.get(url.pathname);
      if (txid) return routeRequest.fulfill({ json: transaction(txid) });
      const download = url.searchParams.get("download") === "1";
      fileReads.push(download ? "bytes" : "metadata");
      if (download) return routeRequest.fulfill({ contentType: "application/octet-stream", body: IMAGE });
      assert.equal(url.searchParams.get("fresh"), "1");
      return routeRequest.fulfill({ json: { network: "livenet", confirmed: true, txid: LINKER, fileHash,
        size: IMAGE.length, mime: "image/png", name: "fixture.png", partTxids: ["e5".repeat(32)],
        blockHeight: 974000, blockHash: BLOCK } });
    });
    await page.route("https://example.invalid/**", routeRequest => {
      externalRequests.push(routeRequest.request().url());
      return routeRequest.abort();
    });

    await open(PAGE);
    await expect(frame.locator("h1")).toHaveText("Reference fixture");
    await assertStatic();
    await browser.getByText("Page links", { exact: true }).click();
    const loadImages = browser.getByRole("button", { name: "Load referenced images", exact: true });
    await expect(loadImages).toBeEnabled();
    const linkedImage = frame.locator('img[alt="Verified fixture image"]');
    await expect(linkedImage).not.toHaveAttribute("src", /./u);
    assert.deepEqual(fileReads, []);
    await loadImages.click();
    await expect(linkedImage).toHaveJSProperty("naturalWidth", 1);
    await expect(frame.locator('img[alt="External fixture image"]')).not.toHaveAttribute("src", /./u);
    const external = browser.getByRole("link", { name: /External fixture link/u });
    await expect(external).toHaveAttribute("href", EXTERNAL);
    await expect(external).toHaveAttribute("target", "_blank");
    await expect(frame.locator("body")).not.toHaveAttribute("data-runner-check", /./u);

    const [runnerResponse] = await Promise.all([
      page.waitForResponse(response => {
        const url = new URL(response.url());
        return url.origin === origin && url.pathname === "/pages-runner-v2.html" &&
          response.request().isNavigationRequest();
      }),
      browser.getByRole("button", { name: "Run app", exact: true }).click(),
    ]);
    assert.ok(runnerResponse.ok(), `${host} app runner is unavailable`);
    const runnerPolicy = new Set((await runnerResponse.headerValue("content-security-policy") ?? "")
      .split(";").map(directive => directive.trim()));
    for (const directive of ["sandbox allow-scripts", "connect-src 'none'", "frame-src 'none'", "form-action 'none'"]) {
      assert.ok(runnerPolicy.has(directive), `${host} app runner is missing CSP directive: ${directive}`);
    }
    await expect(preview).toHaveAttribute("sandbox", "allow-scripts");
    // The app runs in the runner's nested frame, out of reach of wallet extensions.
    await expect(frame.frameLocator("iframe").locator("body")).toHaveAttribute("data-runner-check", JSON.stringify({
      origin: "null", wallet: "undefined", localStorageIsolated: true, sessionStorageIsolated: true,
    }));
    await browser.getByRole("button", { name: "Stop app", exact: true }).click();
    await assertStatic();
    await expect(frame.locator("body")).not.toHaveAttribute("data-runner-check", /./u);

    await browser.getByText("Next fixture page", { exact: true }).click();
    await expect(frame.locator("h1")).toHaveText("Linked fixture page");
    await assertStatic();

    await browser.getByRole("button", { name: "Back", exact: true }).click();
    await expect(frame.locator("h1")).toHaveText("Reference fixture");
    await browser.getByText("Page links", { exact: true }).click();
    const [welcomeResponse] = await Promise.all([
      page.waitForResponse(response => {
        const url = new URL(response.url());
        return url.origin === origin && url.pathname === `/api/v1/tx/${WELCOME}` &&
          url.searchParams.get("network") === "livenet" && response.request().method() === "GET";
      }),
      browser.getByText("Historical welcome page", { exact: true }).click(),
    ]);
    assert.ok(welcomeResponse.ok(), `${host} linked welcome transaction is unavailable`);
    const { tx: welcome } = await welcomeResponse.json();
    assert.equal(welcome.txid, WELCOME);
    assert.equal(welcome.status?.confirmed, true);
    await expect(browser.getByLabel("Transaction ID or .pow name")).toHaveValue(WELCOME);
    await expect(preview).toHaveAttribute("title", new RegExp(` rendered from ${WELCOME}$`, "u"));
    await assertStatic();

    assert.deepEqual(fileReads, ["metadata", "bytes"]);
    assert.deepEqual(externalRequests, []);
    console.log(JSON.stringify({ host, historicalTxid: WELCOME, deployedFixture: "txid-link-and-pinned-image", passed: true }));
  } finally {
    await page.close();
  }
}

const browser = await chromium.launch({ channel: process.env.POW_PLAYWRIGHT_CHANNEL || "chrome", headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 900 }, serviceWorkers: "block" });
  const writes = [];
  await context.route("**/api/v1/**", route => {
    const request = route.request();
    if (request.method() === "GET" || request.method() === "HEAD") return route.continue();
    writes.push(new URL(request.url()).pathname);
    return route.abort();
  });
  const page = await context.newPage();
  for (const host of ["www", "growth"]) {
    const response = await page.goto(`https://${host}.proofofwork.me/`, { waitUntil: "domcontentloaded" });
    assert.ok(response?.ok(), `${host} is unavailable`);
    if (host === "www") {
      await expect(page.locator(".landing-app-card").getByText("Browser", { exact: true })).toBeVisible({ timeout: 60_000 });
    } else {
      await expect(page.getByLabel("Growth headline stats")).toBeVisible({ timeout: 60_000 });
    }
  }
  await page.close();
  await browserRoute(context, "browser", txid => `tx/${txid}`);
  await browserRoute(context, "computer", txid => `?folder=browser&txid=${txid}`);
  assert.deepEqual(writes, []);
  await context.close();
} finally {
  await browser.close();
}
