import assert from "node:assert/strict";
import http from "node:http";
import { test } from "node:test";
import { jsonResponse, writeJsonBody, errorResponse, setRetryAfter } from "./responses.mjs";

test("actual ServerResponse retains exact UTF-8 byte length for observation", () => {
  const payload = { text: "Proofs 🦾", amount: "9007199254740993" };
  const response = new http.ServerResponse({ method: "GET" });
  jsonResponse(response, 200, payload);
  assert.equal(response.getHeader("content-length"), Buffer.byteLength(JSON.stringify(payload)));
  assert.equal(response.statusCode, 200);
});
test("cached bodies and errors expose their declared byte lengths", () => {
  const response = new http.ServerResponse({ method: "GET" });
  writeJsonBody(response, 200, '{"n":"é"}', "no-store", "hit");
  assert.equal(response.getHeader("content-length"), 10);
  const error = new http.ServerResponse({ method: "GET" });
  errorResponse(error, 503, "Unavailable.");
  assert.equal(error.getHeader("content-length"), Buffer.byteLength(JSON.stringify({ error: "Unavailable.", ok: false })));
});
test("an error after a client leaves mid-stream logs once and never sets headers after send", async () => {
  const { once } = await import("node:events");
  const { writeCanonicalSummaryStream } = await import("../canonical-summary-stream.mjs");
  const bundle = {
    network: "livenet", snapshotId: "1234567890abcdef12345678",
    indexedThroughBlock: 1, indexedThroughBlockHash: "a".repeat(64),
    summaryPayloads: { workSummary: { workTransferValueProjection: {
      amountStorageModel: "work-subatoms-v2", items: [], model: "canonical-work-transfer-value-projection-v1",
      batchModel: "canonical-work-batch-transfer-value-projection-v1", transferBatches: [],
    } } },
  };
  const logged = [];
  const originalError = console.error;
  console.error = (line) => logged.push(line);
  let outcome;
  let release;
  const clientGone = new Promise((resolve) => { release = resolve; });
  const server = http.createServer((request, response) => {
    const setAfterSend = [];
    const setHeader = response.setHeader.bind(response);
    response.setHeader = (name, value) => {
      if (response.headersSent) setAfterSend.push(name);
      return setHeader(name, value);
    };
    // Same shape as handleRequest: the stream fails, the catch writes an error.
    outcome = (async () => {
      await clientGone;
      let streamError;
      try {
        await writeCanonicalSummaryStream(response, bundle, 64 * 1024 * 1024);
      } catch (error) {
        streamError = error;
        errorResponse(response, 500, error.message);
      }
      return { streamError, setAfterSend, headersSent: response.headersSent, destroyed: response.destroyed };
    })();
  });
  try {
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const request = http.get({ host: "127.0.0.1", port: server.address().port, path: "/api/v1/internal/canonical-summary?x=1" });
    request.on("error", () => {});
    await once(server, "request");
    request.destroy();
    await new Promise((resolve) => setTimeout(resolve, 50));
    release();
    const result = await outcome;
    assert.ok(result.streamError, "the pipe to the departed client fails");
    assert.equal(result.headersSent, true);
    assert.equal(result.destroyed, true);
    assert.deepEqual(result.setAfterSend, []);
    assert.equal(logged.length, 1);
    const line = JSON.parse(logged[0]);
    assert.deepEqual(line, {
      event: "http-response-already-started-observation", route: "/api/v1/internal/canonical-summary",
      status: 500, headersSent: true, writableEnded: false, destroyed: true,
    });
  } finally {
    console.error = originalError;
    server.close();
  }
});
test("a body already ended is left as sent and an unfinished one is aborted", () => {
  const originalError = console.error;
  const logged = [];
  console.error = (line) => logged.push(line);
  try {
    const ended = new http.ServerResponse({ method: "GET" });
    jsonResponse(ended, 200, { ok: true });
    let destroyed = 0;
    ended.destroy = () => { destroyed += 1; };
    errorResponse(ended, 500, "late");
    assert.equal(ended.statusCode, 200);
    assert.equal(destroyed, 0);
    const started = new http.ServerResponse({ method: "GET" });
    started.writeHead(200);
    started.destroy = () => { destroyed += 1; };
    assert.doesNotThrow(() => errorResponse(started, 500, "late"));
    assert.equal(destroyed, 1);
    assert.equal(logged.length, 2);
  } finally {
    console.error = originalError;
  }
});
test("a 429 after the response started neither throws nor sets Retry-After, and a fresh 429 keeps it", async () => {
  const { once } = await import("node:events");
  const logged = [];
  const originalError = console.error;
  console.error = (line) => logged.push(line);
  const outcomes = [];
  const server = http.createServer((request, response) => {
    const setAfterSend = [];
    const setHeader = response.setHeader.bind(response);
    response.setHeader = (name, value) => {
      if (response.headersSent) setAfterSend.push(name);
      return setHeader(name, value);
    };
    if (request.url.startsWith("/started")) response.writeHead(200, { "Content-Type": "text/plain" });
    if (request.url.startsWith("/started")) response.write("partial");
    // Same shape as the handleRequest catch: Retry-After on a 429, then the error reply.
    let thrown = null;
    try {
      setRetryAfter(response, 60);
      errorResponse(response, 429, "Busy.");
    } catch (error) {
      thrown = error;
      response.destroy();
    }
    outcomes.push({ path: request.url, thrown, setAfterSend });
  });
  const get = (path) => new Promise((resolve) => {
    const request = http.get({ host: "127.0.0.1", port: server.address().port, path }, (reply) => {
      reply.resume();
      reply.on("end", () => resolve({ status: reply.statusCode, retryAfter: reply.headers["retry-after"] }));
      reply.on("error", () => resolve({ status: reply.statusCode, retryAfter: reply.headers["retry-after"], aborted: true }));
      reply.on("aborted", () => resolve({ status: reply.statusCode, retryAfter: reply.headers["retry-after"], aborted: true }));
    });
    request.on("error", () => resolve({ error: true }));
  });
  try {
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const fresh = await get("/fresh");
    assert.deepEqual(fresh, { status: 429, retryAfter: "60" });
    // The unfinished reply is aborted, so the client sees the 200 cut off or a
    // reset socket, never a 429 or a Retry-After header.
    const started = await get("/started?x=1");
    assert.ok(started.error === true || (started.status === 200 && started.aborted === true), JSON.stringify(started));
    assert.equal(started.retryAfter, undefined);
    assert.equal(outcomes.length, 2);
    for (const outcome of outcomes) {
      assert.equal(outcome.thrown, null, outcome.path);
      assert.deepEqual(outcome.setAfterSend, [], outcome.path);
    }
    assert.equal(logged.length, 1);
    assert.deepEqual(JSON.parse(logged[0]), {
      event: "http-response-already-started-observation", route: "/started",
      // Logged just before the unfinished reply is aborted.
      status: 429, headersSent: true, writableEnded: false, destroyed: false,
    });
  } finally {
    console.error = originalError;
    server.close();
  }
});
test("proof-api sets Retry-After only through the guarded helper", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../proof-api.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(source, /setHeader\(\s*["']Retry-After["']/);
  assert.match(source, /\n  setRetryAfter,\n  writeJsonBody,\n\} from "\.\/http\/responses\.mjs";/);
  assert.match(source, /if \(FULL_TOKEN_READ\.active\) \{\n    setRetryAfter\(response, 30\);/);
  assert.match(source, /if \(statusCode === 429\) \{\n      setRetryAfter\(\n        response,\n        Math\.max\(1, Math\.ceil\(BROADCAST_RATE_WINDOW_MS \/ 1000\)\),\n      \);\n    \}\n[\s\S]{0,400}?errorResponse\(\n      response,\n      statusCode,/);
});
