const CORS_ORIGIN = process.env.CORS_ORIGIN ?? "*";

export function jsonResponse(
  response,
  statusCode,
  payload,
  cacheControl = "no-store",
) {
  writeJsonBody(response, statusCode, JSON.stringify(payload), cacheControl);
}

export function writeJsonBody(
  response,
  statusCode,
  body,
  cacheControl = "no-store",
  cacheStatus = "",
) {
  // A failure after the response started (for example a client that left
  // mid-stream) can no longer send this body. Setting headers now would throw
  // out of the caller's error path and end the process, so log one line and
  // abort an unfinished body instead.
  if (response.headersSent || response.writableEnded || response.destroyed) {
    console.error(JSON.stringify({
      event: "http-response-already-started-observation",
      route: String(response.req?.url ?? "").split("?")[0] || null,
      status: statusCode,
      headersSent: response.headersSent,
      writableEnded: response.writableEnded,
      destroyed: response.destroyed,
    }));
    if (!response.writableEnded && !response.destroyed) response.destroy();
    return;
  }
  // writeHead-only headers are sent but are not retained by getHeader(). Keep
  // this value available to the response observer, using UTF-8 byte length.
  response.setHeader("Content-Length", Buffer.byteLength(body));
  response.writeHead(statusCode, {
    "Access-Control-Allow-Headers":
      "Accept, Authorization, Cache-Control, Content-Type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Origin": CORS_ORIGIN,
    "Cache-Control": cacheControl,
    "Content-Type": "application/json; charset=utf-8",
    ...(cacheStatus ? { "X-PoW-Cache": cacheStatus } : {}),
  });
  response.end(body);
}

// Retry-After belongs to a reply that has not started. Once headers are sent,
// setHeader throws, so skip it; writeJsonBody then logs the reply it drops.
export function setRetryAfter(response, seconds) {
  if (response.headersSent || response.writableEnded || response.destroyed) return;
  response.setHeader("Retry-After", String(seconds));
}

export function errorResponse(response, statusCode, message, details) {
  jsonResponse(response, statusCode, {
    details,
    error: message,
    ok: false,
  });
}

export function optionsResponse(response) {
  response.writeHead(204, {
    "Access-Control-Allow-Headers":
      "Accept, Authorization, Cache-Control, Content-Type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Origin": CORS_ORIGIN,
  });
  response.end();
}
