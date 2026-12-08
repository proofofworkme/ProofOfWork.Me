// Presentation only. Never use a formatted approximation for protocol arithmetic.
export function growthMagnitude(value) {
  if (!Number.isFinite(value)) return "Unavailable";
  return new Intl.NumberFormat("en-US", {
    notation: Math.abs(value) >= 1e15 ? "scientific" : "compact",
    maximumSignificantDigits: 4,
  }).format(value);
}

// Log axis for the Growth chart: the top is a whole power of ten above the
// largest value, and ticks are thinned so labels stay short and few.
export function growthLogAxis(values, { floor = 10_000_000, maxTicks = 7 } = {}) {
  const positive = values.filter((value) => Number.isFinite(value) && value > 0);
  const power = (exponent) => Number(`1e${exponent}`);
  const min = Math.max(1, Math.floor((positive.length ? Math.min(...positive) : 1) * 0.72));
  const topExponent = Math.ceil(Math.log10(Math.max(floor, ...positive.map((value) => value * 1.2))) - 1e-9);
  const max = power(topExponent);
  const bottomExponent = Math.ceil(Math.log10(min) - 1e-9);
  const step = Math.max(1, Math.ceil((topExponent - bottomExponent) / Math.max(1, maxTicks - 1)));
  const ticks = [];
  for (let exponent = topExponent; exponent >= bottomExponent; exponent -= step) ticks.unshift(power(exponent));
  return { max, min, ticks };
}
