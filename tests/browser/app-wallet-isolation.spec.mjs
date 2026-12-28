import { chromium, expect, test } from "@playwright/test";
import { fileURLToPath } from "node:url";

import { PAGE_TXID, fixture } from "../fixtures/pagesFixture.mjs";

const EXTENSION = fileURLToPath(new URL("../fixtures/all-frames-wallet", import.meta.url));
const RUNNER = "/pages-runner-v2.html";
// The delay outlasts the extension's asynchronous provider script.
const APP = `<!doctype html><html><head><title>Wallet probe</title></head><body><h1>Wallet probe</h1><pre id="result"></pre>
<button id="child">Open child frame</button><button id="leave">Navigate app</button>
<script>
const wallet = scope => { try { return typeof scope().allFramesWallet; } catch { return "blocked"; } };
setTimeout(() => { document.querySelector("#result").textContent = JSON.stringify({
  app: wallet(() => window), parent: wallet(() => parent), top: wallet(() => top) }); }, 1000);
document.querySelector("#child").onclick = () => { const frame = document.createElement("iframe"); frame.src = "RUNNER_URL"; document.body.append(frame); };
document.querySelector("#leave").onclick = () => location.assign("RUNNER_URL");
</script></body></html>`;

async function openPages(page, html) {
  await page.goto("/?pages=1");
  await page.getByRole("button", { name: "Source", exact: true }).click();
  await page.getByLabel("HTML source", { exact: true }).fill(html);
  await page.getByRole("button", { name: "Preview", exact: true }).click();
}

async function openBrowser(page) {
  await page.goto(`/?browser=1&txid=${PAGE_TXID}`);
}

for (const [name, open] of [["Pages", openPages], ["Browser", openBrowser]]) {
  test(`${name} keeps a wallet extension that injects into every frame out of a running app`, async ({ baseURL }, testInfo) => {
    // Branded Chrome ignores --load-extension, so this test needs Playwright's Chromium.
    const context = await chromium.launchPersistentContext(testInfo.outputPath("profile"), {
      baseURL, channel: "chromium", headless: true,
      args: [`--disable-extensions-except=${EXTENSION}`, `--load-extension=${EXTENSION}`],
    });
    try {
      const page = await context.newPage();
      const html = APP.replaceAll("RUNNER_URL", `${baseURL}${RUNNER}`);
      const state = await fixture(page);
      state.chainHtml = html;
      await open(page, html);
      await page.getByRole("button", { name: "Run app", exact: true }).click();

      // Positive control: the extension works and does reach the page and the runner.
      const runner = () => page.frames().find(frame => frame.url().startsWith(`${baseURL}${RUNNER}`));
      await expect.poll(() => page.evaluate(() => typeof window.allFramesWallet)).toBe("object");
      await expect.poll(() => runner()?.evaluate(() => typeof window.allFramesWallet)).toBe("object");

      // Find the app in whichever frame runs it, so this measures wallet reach, not frame layout.
      let app;
      await expect.poll(async () => {
        for (const frame of page.frames().slice(1)) {
          const result = frame.locator("#result");
          if (await result.count()) { app = frame; return result.textContent(); }
        }
        return "";
      }).toBe('{"app":"undefined","parent":"blocked","top":"blocked"}');

      // An app cannot reach an injectable http(s) document through a child frame or its own navigation.
      const injectable = () => page.frames().filter(frame => /^https?:/u.test(frame.url())).length;
      await app.getByRole("button", { name: "Open child frame", exact: true }).click();
      await page.waitForTimeout(500);
      expect(injectable()).toBe(2);
      await app.getByRole("button", { name: "Navigate app", exact: true }).click();
      await page.waitForTimeout(500);
      expect(injectable()).toBe(2);
      expect(state.external).toEqual([]);
    } finally {
      await context.close();
    }
  });
}
