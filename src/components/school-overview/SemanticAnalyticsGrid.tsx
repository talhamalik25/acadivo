"use client";
import { useState } from "react";
import { Award, CalendarCheck, UserPlus } from "lucide-react";
import { ChartCard } from "./ChartCard";
import { EmptyState } from "./EmptyState";
import type { AnalyticsChart } from "./FeeOverviewCard";

const SEMANTIC_STATUS_COLORS: Record<string, string> = {
  ACTIVE: "#10b981",
  PRESENT: "#10b981",
  PASSED: "#10b981",
  PROMOTED: "#3b82f6",
  LATE: "#f59e0b",
  GRADUATED: "#6366f1",
  INACTIVE: "#64748b",
  LEFT: "#64748b",
  TRANSFERRED: "#94a3b8",
  ABSENT: "#ef4444",
  FAILED: "#ef4444",
};

const FALLBACK_PALETTE = ["#3b82f6", "#10b981", "#f59e0b", "#6366f1", "#64748b"];

function semanticColor(label: string, index: number) {
  const key = String(label || "").trim().toUpperCase().replace(/\s+/g, "_");
  return SEMANTIC_STATUS_COLORS[key] || FALLBACK_PALETTE[index % FALLBACK_PALETTE.length];
}

export function SemanticDonutChart({
  chart,
  emptyTitle,
  emptyDescription,
  ctaLabel,
  ctaHref,
}: {
  chart?: AnalyticsChart;
  emptyTitle: string;
  emptyDescription: string;
  ctaLabel?: string;
  ctaHref?: string;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const rows = (chart?.data || []).filter((r) => Number.isFinite(r.value) && r.value > 0);
  const total = rows.reduce((sum, r) => sum + r.value, 0);
  let offset = 0;

  return (
    <ChartCard
      title={chart?.title || emptyTitle}
      subtitle={chart?.description}
      rows={rows}
      formatValue={(v) => v.toLocaleString()}
    >
      {!total ? (
        <EmptyState
          icon={CalendarCheck}
          title={emptyTitle}
          description={emptyDescription}
          ctaLabel={ctaLabel}
          ctaHref={ctaHref}
        />
      ) : (
        <div className="flex flex-1 flex-wrap items-center justify-center gap-6">
          <svg role="img" aria-label={chart?.title || emptyTitle} viewBox="0 0 120 120" className="h-36 w-36 shrink-0">
            <circle cx="60" cy="60" r="45" fill="none" stroke="#f5f5f5" strokeWidth="12" />
            {rows.map((row, index) => {
              const length = (row.value / total) * 100;
              const previous = offset;
              offset += length;
              const active = hovered === index;
              return (
                <circle
                  key={row.label}
                  cx="60"
                  cy="60"
                  r="45"
                  pathLength="100"
                  fill="none"
                  stroke={semanticColor(row.label, index)}
                  strokeWidth={active ? "14.5" : "12"}
                  strokeDasharray={`${length} ${100 - length}`}
                  strokeDashoffset={-previous}
                  transform="rotate(-90 60 60)"
                  className="cursor-pointer transition-all duration-150 motion-reduce:transition-none"
                  onMouseEnter={() => setHovered(index)}
                  onMouseLeave={() => setHovered(null)}
                >
                  <title>{`${row.label}: ${row.value.toLocaleString()}`}</title>
                </circle>
              );
            })}
            <text x="60" y="57" textAnchor="middle" fill="#171717" fontSize="14" fontWeight="700">
              {hovered !== null ? rows[hovered].value.toLocaleString() : total.toLocaleString()}
            </text>
            <text x="60" y="72" textAnchor="middle" fill="#737373" fontSize="8.5">
              {hovered !== null ? rows[hovered].label.slice(0, 14) : "recorded"}
            </text>
          </svg>
          <ul className="min-w-40 flex-1 space-y-2 text-xs">
            {rows.map((row, index) => {
              const pct = Math.round((row.value / total) * 100);
              return (
                <li
                  key={row.label}
                  onMouseEnter={() => setHovered(index)}
                  onMouseLeave={() => setHovered(null)}
                  className="flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-neutral-50 dark:hover:bg-neutral-800/40"
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ background: semanticColor(row.label, index) }}
                  />
                  <span className="flex-1 capitalize text-neutral-600 dark:text-neutral-300">
                    {row.label.toLowerCase().replaceAll("_", " ")}
                  </span>
                  <span className="tabular-nums text-neutral-400">{pct}%</span>
                  <strong className="font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                    {row.value.toLocaleString()}
                  </strong>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </ChartCard>
  );
}

export function SemanticBarChart({
  chart,
  emptyTitle,
  emptyDescription,
  ctaLabel,
  ctaHref,
  barColor = "bg-indigo-500",
}: {
  chart?: AnalyticsChart;
  emptyTitle: string;
  emptyDescription: string;
  ctaLabel?: string;
  ctaHref?: string;
  barColor?: string;
}) {
  const rows = (chart?.data || []).filter((r) => Number.isFinite(r.value));
  const total = rows.reduce((sum, r) => sum + Math.max(0, r.value), 0);
  const max = Math.max(1, ...rows.map((r) => r.value));
  const unit = chart?.unit || "";
  const format = (v: number) => `${v.toLocaleString()}${unit === "%" ? "%" : ""}`;

  return (
    <ChartCard
      title={chart?.title || emptyTitle}
      subtitle={chart?.description}
      rows={rows}
      formatValue={format}
    >
      {!total ? (
        <EmptyState
          icon={chart?.title?.toLowerCase().includes("admission") ? UserPlus : Award}
          title={emptyTitle}
          description={emptyDescription}
          ctaLabel={ctaLabel}
          ctaHref={ctaHref}
        />
      ) : (
        <div className="space-y-2.5">
          {rows.map((row) => (
            <div key={row.label} className="grid grid-cols-[minmax(80px,130px)_1fr_auto] items-center gap-3 text-xs">
              <span className="truncate font-medium text-neutral-700 dark:text-neutral-300" title={row.label}>
                {row.label}
              </span>
              <div className="h-2.5 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
                <div
                  className={`h-full rounded-full ${barColor} transition-all motion-reduce:transition-none`}
                  style={{ width: `${Math.max(2, (Math.max(0, row.value) / max) * 100)}%` }}
                />
              </div>
              <strong className="min-w-[44px] text-right font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                {format(row.value)}
              </strong>
            </div>
          ))}
          {rows.length <= 2 && (
            <p className="pt-1 text-[11px] text-neutral-500">
              More data will appear as months pass.
            </p>
          )}
        </div>
      )}
    </ChartCard>
  );
}
