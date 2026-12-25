import React from "react";
export function Range({
  name,
  value,
  min = 0,
  max = 100,
  step = 1,
  on,
  unit = "",
}: {
  name: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  on: (n: number) => void;
  unit?: string;
}) {
  return (
    <label className="slider">
      <span>{name}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => on(+e.target.value)}
      />
      <input
        type="number"
        aria-label={name + " value"}
        min={min}
        max={max}
        step={step}
        value={+value.toFixed(2)}
        onChange={(e) =>
          on(Math.max(min, Math.min(max, Number(e.target.value))))
        }
      />
    </label>
  );
}
export function Check({
  label,
  value,
  on,
}: {
  label: string;
  value: boolean;
  on: (v: boolean) => void;
}) {
  return (
    <label className="check">
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => on(e.target.checked)}
      />
      {label}
    </label>
  );
}
export function Field({
  name,
  value,
  on,
}: {
  name: string;
  value: string;
  on: (s: string) => void;
}) {
  return (
    <label>
      {name}
      <input type="text" value={value} onChange={(e) => on(e.target.value)} />
    </label>
  );
}
