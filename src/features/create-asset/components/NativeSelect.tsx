import type { ReactNode } from "react";

/** Labelled native select styled like `Input` (keyboard and screen-reader friendly). */
export function NativeSelect({ id, label, value, onChange, children, hint }: { id: string; label: string; value: string; onChange: (value: string) => void; children: ReactNode; hint?: string }) {
  return (
    <label htmlFor={id} className="grid gap-1.5 text-sm">
      <span className="font-primary text-xs font-semibold uppercase text-muted-foreground">{label}</span>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)} className="h-10 w-full border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {children}
      </select>
      {hint ? <span className="text-xs text-muted-foreground">{hint}</span> : null}
    </label>
  );
}
