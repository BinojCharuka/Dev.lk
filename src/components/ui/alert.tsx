import React from "react";
import { AlertCircle, CheckCircle2, Info, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/format";

export type AlertTone = "info" | "success" | "warning" | "danger";

const styles: Record<AlertTone, { box: string; icon: React.ComponentType<{ className?: string }> }> = {
  info: {
    box: "bg-[var(--info-bg)] text-[var(--info)] border-[var(--info)]/25",
    icon: Info,
  },
  success: {
    box: "bg-[var(--success-bg)] text-[var(--success)] border-[var(--success)]/25",
    icon: CheckCircle2,
  },
  warning: {
    box: "bg-[var(--warning-bg)] text-[var(--warning)] border-[var(--warning)]/25",
    icon: AlertTriangle,
  },
  danger: {
    box: "bg-[var(--danger-bg)] text-[var(--danger)] border-[var(--danger)]/25",
    icon: AlertCircle,
  },
};

export function Alert({
  tone = "info",
  title,
  children,
  className,
}: {
  tone?: AlertTone;
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const { box, icon: Icon } = styles[tone];
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn("flex gap-3 rounded-md border px-3.5 py-2.5 text-xs", box, className)}
    >
      <Icon className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
      <div className="min-w-0 flex-1 space-y-0.5">
        {title && <p className="font-semibold">{title}</p>}
        <div className="leading-relaxed">{children}</div>
      </div>
    </div>
  );
}
