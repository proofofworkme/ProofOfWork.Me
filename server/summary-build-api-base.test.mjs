import assert from "node:assert/strict";
import test from "node:test";
import {
  SUMMARY_BUILD_PATH,
  SUMMARY_BUILD_ROLE,
  apiRoleFromEnvironment,
  summaryBuildApiBase,
  summaryBuildRoleServes,
  summaryBuildUrl,
} from "./summary-build-api-base.mjs";

const API = "http://127.0.0.1:8081";

test("an unset build address keeps the build on the ordinary API address", () => {
  for (const unset of [undefined, null, "", "   "]) {
    assert.equal(summaryBuildApiBase(unset, API), API);
  }
});

test("a loopback http origin with a port is accepted and normalized", () => {
  assert.equal(summaryBuildApiBase("http://127.0.0.1:8082", API), "http://127.0.0.1:8082");
  assert.equal(summaryBuildApiBase(" http://127.0.0.1:8082/ ", API), "http://127.0.0.1:8082");
  assert.equal(summaryBuildApiBase("http://localhost:8082", API), "http://localhost:8082");
  assert.equal(summaryBuildApiBase("http://[::1]:8082", API), "http://[::1]:8082");
});

test("anything that is not a bare loopback http origin is refused", () => {
  for (const bad of [
    "https://127.0.0.1:8082",
    "http://127.0.0.1",
    "http://10.0.0.5:8082",
    "http://computer.proofofwork.me:8082",
    "http://127.0.0.1.example.com:8082",
    "http://127.0.0.1:8082/api",
    "http://127.0.0.1:8082/?x=1",
    "http://127.0.0.1:8082/#x",
    "http://user:secret@127.0.0.1:8082",
    "127.0.0.1:8082",
    "not a url",
  ]) {
    assert.throws(() => summaryBuildApiBase(bad, API), /loopback http origin/u, bad);
  }
});

test("the build request keeps its path and query on the build address", () => {
  const original = new URL(
    `${API}${SUMMARY_BUILD_PATH}?network=livenet&workProjectionTransport=v1&checkpointHeight=979112`,
  );
  const moved = summaryBuildUrl(original, "http://127.0.0.1:8082");
  assert.equal(moved.origin, "http://127.0.0.1:8082");
  assert.equal(moved.pathname, original.pathname);
  assert.equal(moved.search, original.search);
  assert.equal(summaryBuildUrl(original, API).href, original.href);
});

test("only the empty role and the build role start", () => {
  assert.equal(apiRoleFromEnvironment(undefined), "");
  assert.equal(apiRoleFromEnvironment(""), "");
  assert.equal(apiRoleFromEnvironment(` ${SUMMARY_BUILD_ROLE} `), SUMMARY_BUILD_ROLE);
  for (const bad of ["public", "Summary-Build", "summary-build,public", "1"]) {
    assert.throws(() => apiRoleFromEnvironment(bad), /Unsupported POW_API_ROLE/u, bad);
  }
});

test("the build role serves health and the build route only", () => {
  assert.equal(summaryBuildRoleServes("/health"), true);
  assert.equal(summaryBuildRoleServes(SUMMARY_BUILD_PATH), true);
  for (const path of [
    "/",
    "/health/",
    "/api/v1/work-summary",
    "/api/v1/broadcast",
    "/api/v1/internal/token-verifier",
    "/api/v1/internal/pending-discovery-hints",
    `${SUMMARY_BUILD_PATH}/`,
    "/API/V1/INTERNAL/CANONICAL-SUMMARY",
  ]) {
    assert.equal(summaryBuildRoleServes(path), false, path);
  }
});

test("the worker redirects exactly the live build request", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(
    new URL("../scripts/backfill-proof-indexer.mjs", import.meta.url),
    "utf8",
  );
  assert.equal(source.match(/summaryBuild: true/gu)?.length, 1);
  const liveBuild = source.indexOf('{ workProjectionTransport: "v1" }');
  const marked = source.indexOf("summaryBuild: true");
  assert.ok(liveBuild > 0 && marked > liveBuild && marked - liveBuild < 1500);
  assert.equal(
    source.slice(liveBuild, marked).match(/await readJson\(/gu)?.length,
    1,
  );
  assert.match(
    source,
    /const url = options\.summaryBuild === true\s+\? summaryBuildUrl\(requestedUrl, SUMMARY_BUILD_API_BASE\)\s+: requestedUrl;/u,
  );
  assert.match(
    source,
    /const SUMMARY_BUILD_API_BASE = summaryBuildApiBase\(\s+process\.env\.POW_SUMMARY_BUILD_API_BASE,\s+API_BASE,\s+\);/u,
  );
});

test("the API gates every path on the build role before routing", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(new URL("./proof-api.mjs", import.meta.url), "utf8");
  const handler = source.indexOf("async function handleRequest(request, response) {");
  const gate = source.indexOf(
    "if (SUMMARY_BUILD_ROLE_ACTIVE && !summaryBuildRoleServes(url.pathname)) {",
  );
  const firstRoute = source.indexOf('url.pathname === "/api/v1/broadcast/slipstream"');
  assert.ok(handler > 0 && gate > handler && firstRoute > gate);
  assert.match(
    source,
    /if \(SUMMARY_BUILD_ROLE_ACTIVE\) \{\s+console\.log\("[^"]*"\);\s+return;\s+\}\s+prewarmExpensiveReadCaches\(\);\s+if \(amoBrowseEnabled\(\)\) amoBrowseStore\.start\(\);/u,
  );
});
