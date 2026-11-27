// The native checker uses fetch(URL, {signal}). Keep every request on the unproxied shadow.
const fetchDirect = globalThis.fetch;
globalThis.fetch = function shadowGet(url, options = {}) {
  if (!(url instanceof URL) || url.origin !== "http://127.0.0.1:18081" ||
      url.username || url.password || url.hash || !url.pathname.startsWith("/api/v1/") ||
      Object.keys(options).some(key => key !== "signal")) {
    throw new Error("Unexpected Marketplace shadow request");
  }
  return fetchDirect(url, { ...options, method: "GET", redirect: "error" });
};
