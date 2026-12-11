"use client";

import React from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LineChart,
  Line,
} from "recharts";
import { BarChart3 } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";

export interface AnalyticsSeriesPoint {
  date: string;
  apiRequests: number;
  imageUploads: number;
  videoUploads: number;
}

export interface ProjectComparisonPoint {
  name: string;
  databaseUsedMb: number;
  storageUsedMb: number;
}

export function AnalyticsCharts({
  series,
  comparison,
}: {
  series: AnalyticsSeriesPoint[];
  comparison: ProjectComparisonPoint[];
}) {
  const hasSeries = series.some(
    (s) => s.apiRequests > 0 || s.imageUploads > 0 || s.videoUploads > 0
  );

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          API Requests & Media Uploads (30d)
        </h2>
        <p className="mt-0.5 mb-4 text-xs text-[var(--text-muted)]">
          Recorded from live API gateway logs and verified storage commits.
        </p>
        {!hasSeries ? (
          <EmptyState
            icon={BarChart3}
            title="No time-series events yet"
            description="Daily request and upload counts will populate here as projects handle traffic."
          />
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                  tickFormatter={(v: string) => v.slice(5)}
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
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="apiRequests"
                  name="API Requests"
                  stroke="var(--accent)"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="imageUploads"
                  name="Image Uploads"
                  stroke="var(--info)"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="videoUploads"
                  name="Video Uploads"
                  stroke="var(--warning)"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          Project Resource Comparison (MB)
        </h2>
        <p className="mt-0.5 mb-4 text-xs text-[var(--text-muted)]">
          Database usage vs. file storage usage per project.
        </p>
        {comparison.length === 0 ? (
          <EmptyState
            icon={BarChart3}
            title="No projects to compare"
            description="Create at least one project to compare database and file storage utilization."
          />
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparison} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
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
                  }}
                />
                <Bar
                  dataKey="databaseUsedMb"
                  name="Database (MB)"
                  fill="var(--info)"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="storageUsedMb"
                  name="File Storage (MB)"
                  fill="var(--accent)"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
