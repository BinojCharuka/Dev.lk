import React from "react";
import { cn } from "@/lib/format";

export function ProgressBar({
  value,
  max,
  label,
  sublabel,
}: {
  value: number;
  max: number;
  label?: string;
  sublabel?: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 1000) / 10) : 0;
  const barColor =
    pct >= 90
      ? "bg-[var(--danger)]"
      : pct >= 75
        ? "bg-[var(--warning)]"
        : "bg-[var(--accent)]";

  return (
    <div className="space-y-1.5">
      {(label || sublabel) && (
        <div className="flex items-center justify-between gap-2 text-xs">
          {label && <span className="font-medium text-[var(--text-secondary)]">{label}</span>}
          {sublabel && (
            <span className="font-mono tabular-nums text-[var(--text-muted)]">{sublabel}</span>
          )}
        </div>
      )}
      <div
        className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-sunken)]"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={cn("h-full rounded-full transition-all duration-300", barColor)}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
