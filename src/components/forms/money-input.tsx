"use client";

import { toMinor } from "@/core/money/format";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Paisa → what the owner types ("520", "520.50"). */
export function minorToInput(minor: number | null | undefined): string {
  if (minor === null || minor === undefined) return "";
  return minor % 100 === 0 ? String(minor / 100) : (minor / 100).toFixed(2);
}

/** "520.5" → 52050; "" → null; invalid → NaN (so validation can complain). */
export function inputToMinor(value: string): number | null {
  const v = value.trim().replace(/,/g, "");
  if (v === "") return null;
  if (!/^\d+(\.\d{1,2})?$/.test(v)) return Number.NaN;
  return toMinor(Number(v));
}

/** Taka amount input with a ৳ prefix. Keeps the raw text so typing "12." works. */
export function MoneyInput({
  value,
  onChange,
  className,
  ...props
}: Omit<React.ComponentProps<typeof Input>, "value" | "onChange" | "type"> & {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className={cn("relative", className)}>
      <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm text-muted-foreground">
        ৳
      </span>
      <Input
        {...props}
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="pl-6 tabular-nums"
      />
    </div>
  );
}
