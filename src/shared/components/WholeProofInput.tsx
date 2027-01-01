import { useId, useState, type InputHTMLAttributes } from "react";

/** Read whole units without interpreting punctuation, exponents or rounded values. */
export function wholeProofAmount(raw: string): number {
  const digits = raw.trim();
  if (!/^[0-9]+$/u.test(digits)) return NaN;
  const amount = Number(digits);
  return Number.isSafeInteger(amount) ? amount : NaN;
}

type WholeProofInputProps = Omit<InputHTMLAttributes<HTMLInputElement>,
  "value" | "defaultValue" | "onChange" | "type" | "min" | "max"> & {
  amount: number;
  setAmount: (amount: number, raw: string) => void;
  inputValue?: string;
  min?: number;
  max?: number;
};

export function WholeProofInput({
  amount, setAmount, inputValue, min = 1, max = Number.MAX_SAFE_INTEGER, required = true, ...props
}: WholeProofInputProps) {
  const note = useId();
  const [typed, setTyped] = useState<string>();
  const text = inputValue ?? (typed !== undefined && Object.is(wholeProofAmount(typed), amount)
    ? typed : Number.isFinite(amount) ? String(amount) : "");
  const value = wholeProofAmount(text);
  const reason = !Number.isSafeInteger(value) || value !== amount
    ? "Use whole numbers. Write 1000 without dots or commas."
    : value < min ? "Enter at least " + min + "."
    : value > max ? "Enter at most " + max + "." : "";
  const showReason = Boolean(reason) && (text !== "" || typed !== undefined || (required && inputValue !== undefined));
  return (
    <>
      <input
        {...props}
        aria-describedby={[props["aria-describedby"], showReason && note].filter(Boolean).join(" ") || undefined}
        aria-invalid={showReason || undefined}
        autoComplete="off"
        inputMode="numeric"
        min={min}
        max={max}
        onChange={(event) => {
          const raw = event.currentTarget.value;
          setTyped(raw);
          setAmount(wholeProofAmount(raw), raw);
        }}
        ref={(field) => field?.setCustomValidity(text || required ? reason : "")}
        required={required}
        type="text"
        value={text}
      />
      {showReason && <span className="field-note bad" role="status" id={note}>{reason}</span>}
    </>
  );
}
