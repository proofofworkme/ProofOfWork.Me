import { ReactNode, useState } from "react";
import { FEE_RATE_RULE, feeRateFromText, typedFeeRate, usableFeeRate } from "../feeRate";

export const FEE_RATE_PRESETS = [0.1, 0.5, 1, 2] as const;

type FeeRateInputProps = {
  feeRate: number;
  setFeeRate: (value: number) => void;
  disabled?: boolean;
  inputValue?: string;
  setInputValue?: (value: string) => void;
};

export function FeeRateInput({ feeRate, setFeeRate, disabled, inputValue, setInputValue }: FeeRateInputProps) {
  // "1." and "" stay on screen as typed for as long as they stand for the chosen rate.
  const [typed, setTyped] = useState<string>();
  const text = inputValue ??
    (typed !== undefined && feeRateFromText(typed) === feeRate ? typed : String(feeRate));
  return (
    <input
      autoComplete="off"
      disabled={disabled}
      inputMode="decimal"
      onChange={(event) => {
        const next = typedFeeRate(event.currentTarget);
        if (setInputValue) return setInputValue(next);
        setTyped(next);
        setFeeRate(feeRateFromText(next));
      }}
      ref={(field) => {
        // A form with a rate nobody can use is not sent. Forms that keep the text say why themselves.
        if (inputValue === undefined) field?.setCustomValidity(usableFeeRate(feeRate) ? "" : FEE_RATE_RULE);
      }}
      type="text"
      value={text}
    />
  );
}

export function FeeRateControl({
  feeRate,
  setFeeRate,
  sidecar,
  label = "Fee proofs/vB",
  presetsLabel = "Fee presets",
  disabled = false,
  inputValue,
  setInputValue,
}: FeeRateInputProps & {
  sidecar?: ReactNode;
  label?: string;
  presetsLabel?: string;
}) {
  return (
    <div className="fee-control">
      <div className={sidecar ? "fee-control-grid" : undefined}>
        <label>
          {label}
          <FeeRateInput
            disabled={disabled}
            feeRate={feeRate}
            inputValue={inputValue}
            setFeeRate={setFeeRate}
            setInputValue={setInputValue}
          />
        </label>
        {sidecar}
      </div>
      <div className="fee-presets" aria-label={presetsLabel}>
        {FEE_RATE_PRESETS.map((preset) => (
          <button
            aria-pressed={inputValue === undefined ? Math.abs(feeRate - preset) < 0.00000001 : feeRate === preset}
            disabled={disabled}
            key={preset}
            onClick={() => setInputValue ? setInputValue(String(preset)) : setFeeRate(preset)}
            type="button"
          >
            {preset} proofs/vB
          </button>
        ))}
      </div>
    </div>
  );
}
