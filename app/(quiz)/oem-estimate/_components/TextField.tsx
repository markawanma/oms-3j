"use client";

import type { InputHTMLAttributes } from "react";
import { ERROR, INPUT, LABEL } from "./styles";

export function TextField({
  id,
  label,
  error,
  describedBy,
  onValue,
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "id"> & {
  id: string;
  label: string;
  error?: string;
  describedBy?: string;
  onValue: (v: string) => void;
}) {
  const described = [describedBy, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;
  return (
    <div>
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      <input
        id={id}
        type="text"
        {...rest}
        onChange={(e) => onValue(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={described}
        className={`${INPUT} mt-1.5`}
      />
      {error && (
        <p id={`${id}-error`} className={ERROR}>
          {error}
        </p>
      )}
    </div>
  );
}
