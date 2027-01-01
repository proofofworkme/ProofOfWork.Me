import { fetchProofApiJson, ProofApiRequestError } from "../../shared/api/proofApiClient";
import { JOBS_WORK_REGISTRY_ADDRESS } from "../../shared/protocol/jobs.mjs";
import { WORK_BATCH_TOKEN_ID } from "../../shared/protocol/workBatch.mjs";
import type { WorkBookFace } from "../../shared/protocol/workAmoBookFace.mjs";
import { buyBackCandidate, oldestWindowCovered, type BuyBackCandidate } from "./liquidityRanking.mjs";

/** Display reads only. Nothing here establishes signing authority or current buyability. */
export type BookFace = WorkBookFace;
export type BookRead = {
  face: BookFace;
  checkpoint: { height: number; blockHash: string };
  observedAt: string;
  sealedCount: number;
  candidates: BuyBackCandidate[];
};
export type AddressBalance = { confirmedSats: bigint; pendingSats: bigint; outputs: number; height?: number };
export type AddressActivity = { txid: string; confirmed: boolean; blockHeight: number | null; netSats: bigint };

const HASH = /^[0-9a-f]{64}$/u;
const INTEGER = /^(?:0|[1-9]\d*)$/u;
const PAGE_LIMIT = 100;
const MAX_PAGES = 20;

type BrowsePage = {
  contract?: string;
  network?: string;
  version?: string;
  observedAt?: string;
  checkpoint?: { height?: number; blockHash?: string };
  book?: {
    items?: unknown[];
    totalCount?: number;
    hasMore?: boolean;
    nextCursor?: string | null;
    sort?: string;
    status?: string;
    asset?: string;
    unitFaceProofs?: number;
  };
};

function assertBrowsePage(page: BrowsePage, face: BookFace, version?: string) {
  const book = page?.book;
  if (page?.contract !== "proof-amo-browse-v1" || page.network !== "livenet" || !HASH.test(page.version ?? "") ||
      (version !== undefined && page.version !== version) || !Number.isSafeInteger(page.checkpoint?.height) ||
      !HASH.test(page.checkpoint?.blockHash ?? "") || !Number.isFinite(Date.parse(page.observedAt ?? "")) ||
      !book || !Array.isArray(book.items) || book.sort !== "oldest" || book.status !== "sealed" ||
      book.asset !== WORK_BATCH_TOKEN_ID || book.unitFaceProofs !== face ||
      !Number.isSafeInteger(book.totalCount) || typeof book.hasMore !== "boolean" ||
      (book.hasMore && !book.nextCursor)) {
    throw new Error("The AMO book response is incomplete.");
  }
}

async function readBookOnce(face: BookFace, signal: AbortSignal): Promise<BookRead> {
  const items: unknown[] = [];
  let cursor = "";
  let version: string | undefined;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const params = new URLSearchParams({ asset: WORK_BATCH_TOKEN_ID, status: "sealed", q: "", sort: "oldest",
      limit: String(PAGE_LIMIT), includeSummary: "0", unitFaceProofs: String(face) });
    if (cursor) params.set("cursor", cursor);
    if (version) params.set("version", version);
    const response = await fetchProofApiJson<BrowsePage>(`/api/v1/marketplace-browse?${params}`, "livenet",
      { signal, timeoutMs: 15_000 });
    assertBrowsePage(response, face, version);
    const book = response.book!;
    version = response.version;
    items.push(...book.items!);
    if (oldestWindowCovered(items, face, book.hasMore!)) {
      return { face, checkpoint: { height: response.checkpoint!.height!, blockHash: response.checkpoint!.blockHash! },
        observedAt: response.observedAt!, sealedCount: book.totalCount!,
        candidates: items.map((item) => buyBackCandidate(item, face)).filter((item) => item !== null) };
    }
    cursor = book.nextCursor!;
  }
  throw new Error("The oldest listings could not be read completely.");
}

/** The oldest sealed listings of one book, far enough to rank the next buy-back exactly. */
export async function fetchBook(face: BookFace, signal: AbortSignal): Promise<BookRead> {
  try {
    return await readBookOnce(face, signal);
  } catch (error) {
    // A snapshot can rotate between pages; one restart reads a single version.
    if (error instanceof ProofApiRequestError && error.status === 409 && !signal.aborted) return readBookOnce(face, signal);
    // An API from before a size was added refuses it by name.
    if (error instanceof ProofApiRequestError && error.code === "AMO_BROWSE_REQUEST_INVALID") {
      throw new Error("The API does not serve this size yet.");
    }
    throw error;
  }
}

export async function fetchWorkFloorQ8(signal: AbortSignal): Promise<bigint> {
  const quote = await fetchProofApiJson<{ liveFloorQ8?: unknown; floorQ8?: unknown;
    actualValue?: { liveFloorQ8?: unknown; floorQ8?: unknown } }>("/api/v1/work-floor?view=display", "livenet", { signal, timeoutMs: 30_000 });
  // The same precedence AMO uses for its buyer-arb reference.
  const text = quote?.liveFloorQ8 ?? quote?.actualValue?.liveFloorQ8 ?? quote?.floorQ8 ?? quote?.actualValue?.floorQ8;
  if (typeof text !== "string" || !INTEGER.test(text) || BigInt(text) <= 0n) throw new Error("The WORK floor is unavailable.");
  return BigInt(text);
}

type Outpoint = { value?: unknown; status?: { confirmed?: unknown } };

export async function fetchAddressBalance(address: string, signal: AbortSignal): Promise<AddressBalance> {
  const rows = await fetchProofApiJson<Outpoint[]>(`/api/v1/address/${encodeURIComponent(address)}/utxo`, "livenet",
    { signal, timeoutMs: 30_000 });
  if (!Array.isArray(rows)) throw new Error("The address balance is unavailable.");
  let confirmedSats = 0n;
  let pendingSats = 0n;
  for (const row of rows) {
    if (!Number.isSafeInteger(row?.value) || (row.value as number) < 0 || typeof row.status?.confirmed !== "boolean") {
      throw new Error("The address balance is unavailable.");
    }
    if (row.status.confirmed) confirmedSats += BigInt(row.value as number);
    else pendingSats += BigInt(row.value as number);
  }
  return { confirmedSats, pendingSats, outputs: rows.length };
}

/**
 * The WORK registry balance the node shares between visitors. Reading that
 * address live delays every other address read, so there is no live fallback.
 */
export async function fetchWorkRegistryBalance(signal: AbortSignal): Promise<AddressBalance> {
  const row = await fetchProofApiJson<Record<string, unknown>>("/api/v1/work-registry-balance", "livenet",
    { signal, timeoutMs: 30_000 });
  const count = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;
  if (row?.contract !== "proof-registry-balance-v1" || row.network !== "livenet" || row.address !== JOBS_WORK_REGISTRY_ADDRESS ||
      !count(row.confirmedSats) || !count(row.pendingSats) || !count(row.outputs) || !count(row.height) || row.height === 0) {
    throw new Error("The address balance is unavailable.");
  }
  return { confirmedSats: BigInt(row.confirmedSats), pendingSats: BigInt(row.pendingSats), outputs: row.outputs, height: row.height };
}

type Transaction = {
  txid?: string;
  status?: { confirmed?: unknown; block_height?: unknown };
  vin?: { prevout?: { value?: unknown; scriptpubkey_address?: unknown } | null }[];
  vout?: { value?: unknown; scriptpubkey_address?: unknown }[];
};

/** The node's most recent transactions for an address, with the address's own net change. */
export async function fetchAddressActivity(address: string, signal: AbortSignal): Promise<AddressActivity[]> {
  const rows = await fetchProofApiJson<Transaction[]>(`/api/v1/address/${encodeURIComponent(address)}/txs`, "livenet",
    { signal, timeoutMs: 30_000 });
  if (!Array.isArray(rows)) throw new Error("Address activity is unavailable.");
  return rows.map((row) => {
    if (!HASH.test(row?.txid ?? "") || !Array.isArray(row.vin) || !Array.isArray(row.vout) ||
        typeof row.status?.confirmed !== "boolean") throw new Error("Address activity is unavailable.");
    let netSats = 0n;
    for (const output of row.vout) {
      if (output?.scriptpubkey_address !== address) continue;
      if (!Number.isSafeInteger(output.value)) throw new Error("Address activity is unavailable.");
      netSats += BigInt(output.value as number);
    }
    for (const input of row.vin) {
      if (input?.prevout?.scriptpubkey_address !== address) continue;
      if (!Number.isSafeInteger(input.prevout.value)) throw new Error("Address activity is unavailable.");
      netSats -= BigInt(input.prevout.value as number);
    }
    const height = row.status.block_height;
    return { txid: row.txid!, confirmed: row.status.confirmed === true,
      blockHeight: Number.isSafeInteger(height) ? height as number : null, netSats };
  });
}
