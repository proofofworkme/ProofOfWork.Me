import type { BitcoinNetwork } from "../../shared/bitcoin/networks";
import { readLinkedFile, readVerifiedPowcatBytes } from "../powcat/PowcatLink";
import {
  browserImageDataUrl,
  browserImageMime,
  type BrowserImageDataUrl,
  type BrowserImageReference,
} from "./browserReferences";

const MAX_IMAGE_BYTES = 256 * 1024;

export async function readBrowserReferenceImages(
  references: readonly BrowserImageReference[],
  network: BitcoinNetwork,
  signal: AbortSignal,
) {
  const verified = new Map<string, BrowserImageDataUrl>();
  if (network !== "livenet") return verified;

  for (const reference of references) {
    if (signal.aborted) break;
    try {
      const file = await readLinkedFile(reference.txid, network, reference.sha256, signal);
      const mime = browserImageMime(file.mime);
      if (!mime || file.size > MAX_IMAGE_BYTES) continue;
      const bytes = await readVerifiedPowcatBytes(file, network, signal);
      verified.set(reference.key, browserImageDataUrl(mime, bytes));
    } catch {
      // A missing or unverifiable image cannot prevent the page or other images from opening.
    }
  }
  return verified;
}
