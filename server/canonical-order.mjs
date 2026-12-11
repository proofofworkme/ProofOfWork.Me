export const CANONICAL_UNICODE_CASE_MAPPING_VERSION = "17.0";

// UTF-16 code-unit order equals UTF-8 byte order unless a surrogate is present:
// paired surrogates sort below U+E000..U+FFFF, and lone ones encode as U+FFFD.
const SURROGATE = /[\ud800-\udfff]/;

export function compareCanonicalUtf8(left, right) {
  const leftText = String(left ?? "");
  const rightText = String(right ?? "");
  if (leftText === rightText) return 0;
  if (!SURROGATE.test(leftText) && !SURROGATE.test(rightText)) {
    return leftText < rightText ? -1 : 1;
  }
  return Buffer.compare(
    Buffer.from(leftText, "utf8"),
    Buffer.from(rightText, "utf8"),
  );
}

export function canonicalUnicodeCaseMappingCompatible(
  version = process.versions.unicode,
) {
  return String(version ?? "") ===
    CANONICAL_UNICODE_CASE_MAPPING_VERSION;
}

export function assertCanonicalUnicodeCaseMappingVersion() {
  if (canonicalUnicodeCaseMappingCompatible()) {
    return;
  }
  const error = new Error(
    `Canonical PowID case mapping requires Unicode ${CANONICAL_UNICODE_CASE_MAPPING_VERSION}; runtime reports ${String(process.versions.unicode ?? "unknown")}.`,
  );
  error.code = "POWID_UNICODE_CASE_MAPPING_VERSION_MISMATCH";
  throw error;
}
