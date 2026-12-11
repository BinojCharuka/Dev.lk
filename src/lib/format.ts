export function formatBytes(bytes: bigint | number | string, decimals = 1): string {
  const num = typeof bytes === "bigint" ? Number(bytes) : Number(bytes);
  if (!Number.isFinite(num) || num <= 0) return "0 B";
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.min(Math.floor(Math.log(num) / Math.log(k)), sizes.length - 1);
  const value = num / Math.pow(k, i);
  return `${value.toFixed(i === 0 ? 0 : dm)} ${sizes[i]}`;
}

export function mbToBytes(mb: number): bigint {
  return BigInt(Math.round(mb * 1024 * 1024));
}

export function bytesToMb(bytes: bigint | number): number {
  const num = typeof bytes === "bigint" ? Number(bytes) : bytes;
  return Math.round((num / (1024 * 1024)) * 100) / 100;
}

export function formatPercent(used: bigint | number, total: bigint | number): number {
  const u = typeof used === "bigint" ? Number(used) : used;
  const t = typeof total === "bigint" ? Number(total) : total;
  if (t <= 0) return 0;
  return Math.min(100, Math.round((u / t) * 1000) / 10);
}

export function formatRelativeDate(dateInput: Date | string): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const diffMs = Date.now() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}h ago`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export function cn(...inputs: Array<string | undefined | null | false>): string {
  return inputs.filter(Boolean).join(" ");
}
