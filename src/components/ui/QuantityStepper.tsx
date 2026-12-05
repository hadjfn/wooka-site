"use client";

interface QuantityStepperProps {
  value: number;
  min?: number;
  max?: number;
  onChange: (next: number) => void;
  quantityLabel: string;
  decreaseLabel: string;
  increaseLabel: string;
  disabled?: boolean;
}

/** Sélecteur de quantité réutilisé en PDP et dans le panier drawer. */
export function QuantityStepper({
  value,
  min = 1,
  max = 99,
  onChange,
  quantityLabel,
  decreaseLabel,
  increaseLabel,
  disabled = false,
}: QuantityStepperProps) {
  return (
    <div className="border-border inline-flex items-center border">
      <button
        type="button"
        aria-label={decreaseLabel}
        disabled={disabled || value <= min}
        onClick={() => onChange(Math.min(max, Math.max(min, value - 1)))}
        className="hover:bg-surface-alt flex h-9 w-9 items-center justify-center text-lg disabled:cursor-not-allowed disabled:opacity-40"
      >
        −
      </button>
      <input
        type="number"
        inputMode="numeric"
        aria-label={quantityLabel}
        min={min}
        max={max}
        value={value}
        disabled={disabled}
        onChange={(event) => {
          const parsed = Number.parseInt(event.target.value, 10);
          if (Number.isFinite(parsed)) {
            onChange(Math.min(max, Math.max(min, parsed)));
          }
        }}
        className="h-9 w-10 [appearance:textfield] border-x border-black text-center [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <button
        type="button"
        aria-label={increaseLabel}
        disabled={disabled || value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
        className="hover:bg-surface-alt flex h-9 w-9 items-center justify-center text-lg disabled:cursor-not-allowed disabled:opacity-40"
      >
        +
      </button>
    </div>
  );
}
