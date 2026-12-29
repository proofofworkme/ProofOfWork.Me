import { BitcoinNetwork } from "../bitcoin/networks";
import { ProofApiRequestError } from "./proofApiReadState";

export {
  clearProofApiReadWarning,
  currentProofApiReadWarning,
  isTransientProofApiReadError,
  ProofApiRequestError,
  proofApiLastGoodReadStatus,
  setProofApiReadWarning,
} from "./proofApiReadState";
export type {
  ProofApiErrorOptions,
  ProofApiLastGoodStatusOptions,
  ProofApiReadWarning,
  ProofApiReadWarningStore,
} from "./proofApiReadState";

export const POW_API_BASE = (import.meta.env.VITE_POW_API_BASE ?? "")
  .trim()
  .replace(/\/+$/u, "");

function objectValue(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function stringValue(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function proofApiResponseError(responseText: string, status: number) {
  let payload: Record<string, unknown> | null = null;
  try {
    payload = objectValue(JSON.parse(responseText));
  } catch {
    // A non-JSON proxy or network response still gets a useful HTTP fallback.
  }
  const details = objectValue(payload?.details);
  const message =
    stringValue(payload?.error) ||
    stringValue(details?.error) ||
    responseText.trim() ||
    `ProofOfWork API returned ${status}.`;
  return new ProofApiRequestError(message, {
    code: stringValue(details?.code) || stringValue(payload?.code),
    details: details ?? {},
    status,
    timedOut: details?.timedOut === true || payload?.timedOut === true,
  });
}

export function proofApiUrl(path: string, network: BitcoinNetwork) {
  const separator = path.includes("?") ? "&" : "?";
  return `${POW_API_BASE}${path}${separator}network=${encodeURIComponent(network)}`;
}

export async function fetchProofApiJson<T>(
  path: string,
  network: BitcoinNetwork,
  options: {
    cache?: RequestCache;
    signal?: AbortSignal;
    timeoutMs?: number;
  } = {},
): Promise<T> {
  const url = proofApiUrl(path, network);
  const isFreshRead = /(?:[?&](?:fresh|refresh|nocache)=)/u.test(url);
  const isAddressMailRead = /^\/api\/v1\/address\/[^/]+\/mail(?:[?&]|$)/u.test(
    path,
  );
  const controller = new AbortController();
  let timedOut = false;
  const abortFromCaller = () => controller.abort(options.signal?.reason);
  if (options.signal?.aborted) {
    abortFromCaller();
  } else {
    options.signal?.addEventListener("abort", abortFromCaller, { once: true });
  }
  const timeout = globalThis.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, options.timeoutMs ?? (isAddressMailRead ? 180_000 : 60_000));

  try {
    const response = await fetch(url, {
      cache: options.cache ?? (isFreshRead ? "no-store" : "default"),
      headers: {
        Accept: "application/json",
      },
      signal: controller.signal,
    });
    if (!response.ok) {
      const responseText = await response.text().catch((error: unknown) => {
        // Keep cancellation and the deadline active while consuming error bodies.
        if (controller.signal.aborted) throw error;
        return "";
      });
      throw proofApiResponseError(responseText, response.status);
    }
    // Await body consumption inside the deadline/caller cancellation lifetime.
    return (await response.json()) as T;
  } catch (error) {
    if (
      timedOut ||
      (error instanceof DOMException && error.name === "AbortError")
    ) {
      if (!timedOut && options.signal?.aborted) {
        throw error;
      }
      throw new Error(
        "ProofOfWork API refresh took too long. Showing the latest indexed data when available; refresh again in a moment.",
      );
    }

    throw error;
  } finally {
    globalThis.clearTimeout(timeout);
    options.signal?.removeEventListener("abort", abortFromCaller);
  }

}
