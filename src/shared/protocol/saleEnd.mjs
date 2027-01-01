// AMO closes a sale to buyers one day before its signed end.
const CLOSING_MS = 24 * 60 * 60 * 1000;
const SIGNED_END = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u;

/** "open", "closing" in the last day before the end, or "ended". An end that the index cannot read counts as ended. */
export function saleEndState(expiresAt, now = Date.now()) {
  const text = String(expiresAt ?? "").trim();
  if (!text) return "open";
  const end = SIGNED_END.test(text) ? Date.parse(text) : NaN;
  if (!(end >= now) || new Date(end).toISOString() !== text) return "ended";
  return end - now > CLOSING_MS ? "open" : "closing";
}
