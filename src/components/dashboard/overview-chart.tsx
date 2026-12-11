"use client";

import React from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { BarChart3 } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";

export interface DailyMetricPoint {
  date: string;
  apiRequests: number;
  imageUploads: number;
  videoUploads: number;
}

export function OverviewChart({ data }: { data: DailyMetricPoint[] }) {
  const hasAnyActivity = data.some(
    (d) => d.apiRequests > 0 || d.imageUploads > 0 || d.videoUploads > 0
  );

  if (!hasAnyActivity) {
    return (
      <EmptyState
        icon={BarChart3}
        title="No activity recorded yet"
        description="API requests and media uploads across your projects will appear here once websites begin calling the unified ImageHub API."
      />
    );
  }

  return (
    <div className="h-64 w-full" aria-label="14-day API requests and uploads chart">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 11, fill: "var(--text-muted)" }}
            tickFormatter={(val: string) => val.slice(5)}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 11, fill: "var(--text-muted)" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
              borderRadius: "6px",
              fontSize: "12px",
              color: "var(--text-primary)",
            }}
          />
          <Area
            type="monotone"
            dataKey="apiRequests"
            name="API Requests"
            stroke="var(--accent)"
            fill="var(--accent-subtle)"
            strokeWidth={2}
          />
          <Area
            type="monotone"
            dataKey="imageUploads"
            name="Image Uploads"
            stroke="var(--info)"
            fill="var(--info-bg)"
            strokeWidth={1.75}
          />
          <Area
            type="monotone"
            dataKey="videoUploads"
            name="Video Uploads"
            stroke="var(--warning)"
            fill="var(--warning-bg)"
            strokeWidth={1.75}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
