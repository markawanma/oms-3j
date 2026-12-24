"use client";

// กลุ่ม native radio หน้าตา chip (>= 44px) — ใช้คีย์บอร์ดลูกศรได้ตามปกติ
import { ERROR, LABEL } from "./styles";

export function Chips<T extends string>({
  id,
  legend,
  options,
  value,
  onChange,
  error,
  columns,
}: {
  id: string;
  legend: string;
  options: readonly { value: T; label: string }[];
  value: T | "";
  onChange: (v: T) => void;
  error?: string;
  columns?: boolean;
}) {
  return (
    <fieldset aria-describedby={error ? `${id}-error` : undefined} className="min-w-0">
      <legend className={LABEL}>{legend}</legend>
      <div className={`mt-1.5 gap-2 ${columns ? "grid grid-cols-2" : "flex flex-wrap"}`}>
        {options.map((o, i) => (
          <label key={o.value || "none"} className="relative flex cursor-pointer">
            <input
              id={i === 0 ? id : undefined}
              type="radio"
              name={id}
              className="peer sr-only"
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              aria-invalid={error ? true : undefined}
            />
            <span className="flex min-h-11 w-full items-center justify-center rounded-full border border-[#8A827C] bg-white px-4 text-center text-[15px] peer-checked:border-[var(--gq-burgundy)] peer-checked:bg-[var(--gq-burgundy)] peer-checked:font-semibold peer-checked:text-white peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--gq-burgundy)] peer-disabled:opacity-60">
              {o.label}
            </span>
          </label>
        ))}
      </div>
      {error && (
        <p id={`${id}-error`} className={ERROR}>
          {error}
        </p>
      )}
    </fieldset>
  );
}
