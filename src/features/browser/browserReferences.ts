import { Buffer } from "buffer";

const MAX_LINKS = 24;
const MAX_IMAGES = 6;
const MAX_IMAGE_PLACEMENTS = 12;
const MAX_LINK_LENGTH = 2048;
const HTML_NAMESPACE = "http://www.w3.org/1999/xhtml";
const IMAGE_MIMES = ["image/png", "image/jpeg", "image/gif", "image/webp", "image/avif"] as const;

export type BrowserReferenceLink =
  | { kind: "pow"; target: string; label: string }
  | { kind: "https"; href: string; label: string };

export type BrowserImageReference = { key: string; txid: string; sha256: string };
export type BrowserImageMime = typeof IMAGE_MIMES[number];
export type BrowserImageDataUrl = `data:${BrowserImageMime};base64,${string}`;

type BrowserReferences = {
  links: BrowserReferenceLink[];
  images: BrowserImageReference[];
  linksLimited: boolean;
  imagesLimited: boolean;
};

function anchorLabel(anchor: Element) {
  return (anchor.getAttribute("aria-label") || anchor.textContent || "")
    .replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu, "")
    .replace(/\s+/gu, " ")
    .trim()
    .slice(0, 120);
}

function browserReferenceLink(anchor: Element, normalizeTarget: (target: string) => string): BrowserReferenceLink | undefined {
  const href = anchor.getAttribute("href")?.trim() ?? "";
  if (href.length > MAX_LINK_LENGTH) return;
  const native = /^pow:\/\/([a-z0-9.-]+)$/i.exec(href);
  if (native) {
    const target = normalizeTarget(native[1]);
    if (target) return { kind: "pow", target, label: anchorLabel(anchor) };
    return;
  }

  const authority = /^https:\/\/([^/?#]+)/iu.exec(href)?.[1];
  if (!authority || authority.includes("@") || /[\s\x00-\x1f\x7f\\]/u.test(href)) return;
  try {
    const url = new URL(href);
    if (url.protocol === "https:" && url.hostname && !url.username && !url.password) {
      return { kind: "https", href: url.href, label: anchorLabel(anchor) };
    }
  } catch {
    // An unparseable destination stays inert in the preview.
  }
}

function browserImageReference(image: Element): BrowserImageReference | undefined {
  const match = /^pow:\/\/([0-9A-Fa-f]{64})\?sha256=([0-9A-Fa-f]{64})$/u.exec(image.getAttribute("src")?.trim() ?? "");
  if (!match) return;
  const txid = match[1].toLowerCase();
  const sha256 = match[2].toLowerCase();
  return { key: `${txid}:${sha256}`, txid, sha256 };
}

export function collectBrowserReferences(
  source: string | DocumentFragment,
  document: Document,
  normalizeTarget: (target: string) => string,
): BrowserReferences {
  let fragment: DocumentFragment;
  if (typeof source === "string") {
    // A template keeps its source inert, including subresources and custom elements.
    const template = document.createElement("template");
    template.innerHTML = source;
    fragment = template.content;
  } else {
    fragment = source;
  }

  const links = new Map<string, BrowserReferenceLink>();
  const images = new Map<string, BrowserImageReference>();
  let linksLimited = false;
  let imagesLimited = false;
  let placements = 0;
  for (const anchor of fragment.querySelectorAll("a[href]")) {
    if (anchor.namespaceURI !== HTML_NAMESPACE) continue;
    const link = browserReferenceLink(anchor, normalizeTarget);
    if (!link) continue;
    const key = link.kind === "pow" ? link.target : link.href;
    if (links.has(key)) continue;
    if (links.size === MAX_LINKS) {
      linksLimited = true;
      break;
    }
    links.set(key, link);
  }
  for (const image of fragment.querySelectorAll("img[src]")) {
    if (image.namespaceURI !== HTML_NAMESPACE) continue;
    const reference = browserImageReference(image);
    if (!reference) continue;
    if (++placements > MAX_IMAGE_PLACEMENTS) {
      imagesLimited = true;
      break;
    }
    if (images.has(reference.key)) continue;
    if (images.size === MAX_IMAGES) {
      imagesLimited = true;
      continue;
    }
    images.set(reference.key, reference);
  }
  return { links: [...links.values()], images: [...images.values()], linksLimited, imagesLimited };
}

export function browserImageMime(mime: string): BrowserImageMime | undefined {
  return IMAGE_MIMES.find((type) => type === mime.toLowerCase());
}

export function browserImageDataUrl(mime: BrowserImageMime, bytes: Uint8Array): BrowserImageDataUrl {
  return `data:${mime};base64,${Buffer.from(bytes).toString("base64")}`;
}

// Apply only caller-verified bytes while the document is still inert. The
// static sanitizer removes every unresolved author URL before serialization.
export function applyBrowserReferenceImages(
  fragment: DocumentFragment,
  verifiedImages: ReadonlyMap<string, BrowserImageDataUrl>,
) {
  if (verifiedImages.size === 0) return;
  // Repeated references still expand the serialized srcdoc.
  let placements = 0;
  for (const image of fragment.querySelectorAll("img[src]")) {
    if (image.namespaceURI !== HTML_NAMESPACE) continue;
    const reference = browserImageReference(image);
    if (!reference) continue;
    if (++placements > MAX_IMAGE_PLACEMENTS) break;
    const verified = verifiedImages.get(reference.key);
    if (verified) image.setAttribute("src", verified);
  }
}
