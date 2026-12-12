import assert from "node:assert/strict";
import http from "node:http";
import { test } from "node:test";
import { jsonResponse, writeJsonBody, errorResponse } from "./responses.mjs";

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
