export const FEE_RATE_RULE = "Choose a miner fee of at least 0.1 proofs/vB with up to 8 decimal places.";

/** Whether a miner fee in proofs/vB can be used. */
export function usableFeeRate(rate: number) {
  return Number.isFinite(rate) && rate >= 0.1 && Number(rate.toFixed(8)) === rate;
}

export function assertUsableFeeRate(rate: number) {
  if (!usableFeeRate(rate)) throw new Error(FEE_RATE_RULE);
}

/** The rate a fee field's text stands for, or 0 when it is not a plain decimal number. */
export function feeRateFromText(text: string) {
  const rate = /^\s*(?:\d+\.?\d*|\.\d+)\s*$/u.test(text) ? Number(text) : 0;
  return Number.isFinite(rate) ? rate : 0;
}

/**
 * The text a fee field shows for what was just typed or pasted into it. Many
 * keyboards write the decimal point as a comma. A number field drops that
 * comma, and 1,5 became 15. Everything else stays as typed: a text that is not
 * a number is refused, never read as another one.
 */
export function typedFeeRate(field: HTMLInputElement) {
  const text = field.value.replace(/,/gu, ".");
  if (text !== field.value) {
    // React would write the changed text itself, and that moves the cursor to the end of the field.
    const cursor = field.selectionStart;
    field.value = text;
    field.setSelectionRange(cursor, cursor);
  }
  return text;
}
