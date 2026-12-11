import React from "react";
import { cn } from "@/lib/format";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-md bg-[var(--bg-sunken)]",
        className
      )}
    />
  );
}
