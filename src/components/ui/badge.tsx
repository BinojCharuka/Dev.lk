import React from "react";
import { CheckCircle2, AlertTriangle, XCircle, Clock, Info } from "lucide-react";
import { cn } from "@/lib/format";

export type BadgeTone = "neutral" | "success" | "warning" | "danger" | "info" | "accent";

const toneClasses: Record<BadgeTone, string> = {
  neutral:
    "bg-[var(--bg-sunken)] text-[var(--text-secondary)] border-[var(--border-subtle)]",
  success:
    "bg-[var(--success-bg)] text-[var(--success)] border-transparent",
  warning:
    "bg-[var(--warning-bg)] text-[var(--warning)] border-transparent",
  danger:
    "bg-[var(--danger-bg)] text-[var(--danger)] border-transparent",
  info:
    "bg-[var(--info-bg)] text-[var(--info)] border-transparent",
  accent:
    "bg-[var(--accent-subtle)] text-[var(--accent-text)] border-transparent",
};

const toneIcons: Record<BadgeTone, React.ComponentType<{ className?: string }> | null> = {
  neutral: null,
  success: CheckCircle2,
  warning: Clock,
  danger: XCircle,
  info: Info,
  accent: null,
};

export function Badge({
  children,
  tone = "neutral",
  withIcon = false,
  className,
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  withIcon?: boolean;
  className?: string;
}) {
  const Icon = withIcon ? toneIcons[tone] : null;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-medium border leading-tight",
        toneClasses[tone],
        className
      )}
    >
      {Icon && <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />}
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const normalized = status.toUpperCase();
  if (normalized === "ACTIVE" || normalized === "READY" || normalized === "COMMITTED") {
    return (
      <Badge tone="success" withIcon>
        {normalized}
      </Badge>
    );
  }
  if (normalized === "PROVISIONING" || normalized === "PENDING") {
    return (
      <Badge tone="warning" withIcon>
        {normalized}
      </Badge>
    );
  }
  if (normalized === "FAILED" || normalized === "REVOKED" || normalized === "DELETING") {
    return (
      <Badge tone="danger" withIcon>
        {normalized}
      </Badge>
    );
  }
  if (normalized === "SUSPENDED" || normalized === "EXPIRED" || normalized === "RELEASED") {
    return (
      <Badge tone="neutral">
        <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
        {normalized}
      </Badge>
    );
  }
  return <Badge tone="neutral">{normalized}</Badge>;
}
