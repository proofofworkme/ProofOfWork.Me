// The after-block canonical summary build re-reads the whole event history and
// token table, so it can run in a second API process and leave the public
// process free to serve reads. These helpers hold the two rules both sides
// share: where the worker sends the build, and what the build process serves.

export const SUMMARY_BUILD_ROLE = "summary-build";
export const SUMMARY_BUILD_PATH = "/api/v1/internal/canonical-summary";

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);
const BUILD_ROLE_PATHS = new Set(["/health", SUMMARY_BUILD_PATH]);

// Unset keeps the build on the worker's ordinary API address. A set value must
// be a bare loopback http origin with an explicit port: the build carries the
// internal verifier token, which must never leave the host.
export function summaryBuildApiBase(configured, apiBase) {
  const value = String(configured ?? "").trim();
  if (!value) return apiBase;
  let url;
  try {
    url = new URL(value);
  } catch {
    url = null;
  }
  if (
    !url ||
    url.protocol !== "http:" ||
    !LOOPBACK_HOSTS.has(url.hostname.toLowerCase()) ||
    !url.port ||
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    url.username ||
    url.password
  ) {
    throw new Error(
      "POW_SUMMARY_BUILD_API_BASE must be a loopback http origin with a port.",
    );
  }
  return url.origin;
}

export function summaryBuildUrl(url, buildBase) {
  return new URL(`${url.pathname}${url.search}`, buildBase);
}

// Empty is the ordinary public API. Any other unknown value refuses to start
// rather than silently serving every route from a process meant for one.
export function apiRoleFromEnvironment(value) {
  const role = String(value ?? "").trim();
  if (role === "" || role === SUMMARY_BUILD_ROLE) return role;
  throw new Error(`Unsupported POW_API_ROLE: ${role}`);
}

export function summaryBuildRoleServes(pathname) {
  return BUILD_ROLE_PATHS.has(pathname);
}
