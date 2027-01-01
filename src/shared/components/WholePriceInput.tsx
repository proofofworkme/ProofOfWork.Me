import { useState } from "react";

/** Why nothing can be listed at this price. A price is never rounded. */
export function salePriceReason(proofs: number) {
  return Number.isSafeInteger(proofs) && proofs >= 1
    ? ""
    : "A price is a whole number of proofs, at least 1. Write 12345, not 12.345.";
}

export function assertSalePrice(proofs: number) {
  const reason = salePriceReason(proofs);
  if (reason) throw new Error(reason);
}

const wholePrice = (text: string) => /^\s*\d+\s*$/u.test(text) ? Number(text) : 0;

/**
 * The price field of a sale form. It takes digits only: a number field reads
 * 25.000 as 25. Any other text stays as typed and counts as 0, which is no price.
 */
export function WholePriceInput({ price, setPrice, describedBy, disabled }: {
  price: number;
  setPrice: (price: number) => void;
  describedBy?: string;
  disabled?: boolean;
}) {
  const [typed, setTyped] = useState<string>();
  return (
    <input
      aria-describedby={describedBy}
      autoComplete="off"
      disabled={disabled}
      inputMode="numeric"
      onChange={(event) => {
        setTyped(event.target.value);
        setPrice(wholePrice(event.target.value));
      }}
      ref={(field) => field?.setCustomValidity(salePriceReason(price))}
      type="text"
      value={typed !== undefined && wholePrice(typed) === price ? typed : String(price)}
    />
  );
}
