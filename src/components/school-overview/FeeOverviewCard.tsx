"use client";
import { useId, useState } from "react";
import Link from "next/link";
import { ChevronRight, Wallet } from "lucide-react";
import { FINANCE_TOKENS, formatPKRCard } from "@/components/finance-overview/tokens";
import { ChartCard } from "./ChartCard";
import { EmptyState } from "./EmptyState";

export type AnalyticsChart = {
  title: string;
  kind?: "bar" | "line" | "donut";
  unit?: string;
  data: Array<{ label: string; value: number }>;
  description?: string;
};

export function FeeOverviewCard({
  trendChart,
  balanceChart,
  financeHref,
}: {
  trendChart?: AnalyticsChart;
  balanceChart?: AnalyticsChart;
  financeHref: string;
}) {
  const gradId = useId();
  const [hoveredTrend, setHoveredTrend] = useState<number | null>(null);
  const [hoveredDonut, setHoveredDonut] = useState<number | null>(null);

  const paid = Number(
    balanceChart?.data.find((d) => d.label.toLowerCase() === "paid")?.value || 0,
  );
  const outstanding = Number(
    balanceChart?.data.find((d) => d.label.toLowerCase() === "outstanding")?.value || 0,
  );
  const totalBilled = paid + outstanding;
  const rate = totalBilled > 0 ? Math.round((paid / totalBilled) * 1000) / 10 : 0;

  const trendRows = (trendChart?.data || []).filter((r) => Number.isFinite(r.value));
  const trendMax = Math.max(1, ...trendRows.map((r) => r.value));
  const width = 520;
  const height = 175;
  const padLeft = 44;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 24;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const step = trendRows.length > 1 ? plotW / (trendRows.length - 1) : 0;
  const coords = trendRows.map((r, i) => [
    trendRows.length === 1 ? padLeft + plotW / 2 : padLeft + i * step,
    padTop + plotH - (Math.max(0, r.value) / trendMax) * plotH,
  ]);
  const areaPath =
    coords.length > 1
      ? `M ${coords[0][0]},${padTop + plotH} ` +
        coords.map((c) => `L ${c[0]},${c[1]}`).join(" ") +
        ` L ${coords[coords.length - 1][0]},${padTop + plotH} Z`
      : "";

  const donutSegments = [
    { label: "Collected", value: paid, color: "#10b981" },
    { label: "Outstanding", value: outstanding, color: "#f59e0b" },
  ].filter((s) => s.value > 0);
  let offset = 0;

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {/* Wide Trend + Headline Figures Card */}
      <div className="lg:col-span-2">
        <ChartCard
          title="Fee collection overview"
          subtitle="Student fee payments grouped by month (not subscription revenue)"
          rows={trendRows}
          formatValue={(v) => formatPKRCard(v).full}
          headerRight={
            <Link
              href={financeHref}
              className={`inline-flex items-center gap-0.5 text-xs font-medium text-neutral-600 hover:text-red-600 dark:text-neutral-400 dark:hover:text-red-400 ${FINANCE_TOKENS.focusRing}`}
            >
              <span>Finance overview</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          }
        >
          {/* Headline Summary Strip */}
          <div className="mb-4 grid grid-cols-3 gap-3 rounded-xl border border-neutral-100 bg-neutral-50/80 p-3 dark:border-neutral-800 dark:bg-neutral-800/40">
            <div>
              <p className="text-[11px] font-medium text-neutral-500">Collected</p>
              <strong
                title={formatPKRCard(paid).full}
                className="text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-400 sm:text-base"
              >
                {formatPKRCard(paid).display}
              </strong>
            </div>
            <div>
              <p className="text-[11px] font-medium text-neutral-500">Outstanding</p>
              <strong
                title={formatPKRCard(outstanding).full}
                className="text-sm font-semibold tabular-nums text-amber-700 dark:text-amber-400 sm:text-base"
              >
                {formatPKRCard(outstanding).display}
              </strong>
            </div>
            <div>
              <p className="text-[11px] font-medium text-neutral-500">Collection rate</p>
              <strong className="text-sm font-semibold tabular-nums text-neutral-900 dark:text-neutral-100 sm:text-base">
                {rate}%
              </strong>
            </div>
          </div>

          {!trendRows.length ? (
            <EmptyState
              icon={Wallet}
              title="No fee collection trend yet"
              description="Monthly payment trends appear here as payments are recorded."
              ctaLabel="Open finance"
              ctaHref={financeHref}
            />
          ) : (
            <div className="relative">
              {hoveredTrend !== null && trendRows[hoveredTrend] && (
                <div className="pointer-events-none absolute right-2 top-0 z-10 rounded-lg border border-neutral-200 bg-neutral-900 px-2.5 py-1 text-[11px] font-medium text-white shadow-sm">
                  <span className="text-neutral-300">{trendRows[hoveredTrend].label}: </span>
                  <span className="font-semibold tabular-nums">
                    {formatPKRCard(trendRows[hoveredTrend].value).full}
                  </span>
                </div>
              )}
              <svg
                role="img"
                aria-label="Fee collection trend"
                viewBox={`0 0 ${width} ${height}`}
                className="w-full overflow-visible"
              >
                <defs>
                  <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity="0.18" />
                    <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                {[0, 0.5, 1].map((fraction) => {
                  const y = padTop + plotH - fraction * plotH;
                  const tick = trendMax * fraction;
                  return (
                    <g key={fraction}>
                      <line
                        x1={padLeft}
                        x2={width - padRight}
                        y1={y}
                        y2={y}
                        stroke="#e5e5e5"
                        strokeDasharray={fraction === 0 ? undefined : "3 3"}
                      />
                      <text x={padLeft - 6} y={y + 3} textAnchor="end" fontSize="9.5" fill="#737373">
                        {tick >= 1000 ? `${Math.round(tick / 1000)}k` : Math.round(tick)}
                      </text>
                    </g>
                  );
                })}
                {areaPath && <path d={areaPath} fill={`url(#${gradId})`} />}
                {coords.length > 1 && (
                  <polyline
                    points={coords.map((c) => c.join(",")).join(" ")}
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="2.25"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                )}
                {coords.map((c, index) => {
                  const active = hoveredTrend === index;
                  return (
                    <g
                      key={index}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredTrend(index)}
                      onMouseLeave={() => setHoveredTrend(null)}
                    >
                      <circle cx={c[0]} cy={c[1]} r="12" fill="transparent" />
                      <circle
                        cx={c[0]}
                        cy={c[1]}
                        r={active ? "5" : "3.5"}
                        fill="#ffffff"
                        stroke="#10b981"
                        strokeWidth={active ? "2.5" : "2"}
                      >
                        <title>{`${trendRows[index].label}: ${formatPKRCard(trendRows[index].value).full}`}</title>
                      </circle>
                    </g>
                  );
                })}
              </svg>
              <div className="mt-1 flex justify-between pl-10 pr-2 text-[11px] text-neutral-500">
                <span>{trendRows[0]?.label}</span>
                {trendRows.length > 2 && <span>{trendRows[Math.floor(trendRows.length / 2)]?.label}</span>}
                <span>{trendRows.at(-1)?.label}</span>
              </div>
              {trendRows.length <= 2 && (
                <p className="mt-2 text-[11px] text-neutral-500">
                  More data will appear as months pass.
                </p>
              )}
            </div>
          )}
        </ChartCard>
      </div>

      {/* Collected vs Outstanding Semantic Donut */}
      <ChartCard
        title="Collected & outstanding fees"
        subtitle="Non-voided challan balance split"
        rows={[
          { label: "Collected", value: paid },
          { label: "Outstanding", value: outstanding },
        ]}
        formatValue={(v) => formatPKRCard(v).full}
      >
        {!totalBilled ? (
          <EmptyState
            icon={Wallet}
            title="No fee challans billed yet"
            description="Paid and outstanding totals appear once challans are generated."
          />
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-5">
            <svg role="img" aria-label="Collected and outstanding fees" viewBox="0 0 120 120" className="h-36 w-36">
              <circle cx="60" cy="60" r="45" fill="none" stroke="#f5f5f5" strokeWidth="12" />
              {donutSegments.map((seg, index) => {
                const length = (seg.value / totalBilled) * 100;
                const previous = offset;
                offset += length;
                const active = hoveredDonut === index;
                return (
                  <circle
                    key={seg.label}
                    cx="60"
                    cy="60"
                    r="45"
                    pathLength="100"
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={active ? "14.5" : "12"}
                    strokeDasharray={`${length} ${100 - length}`}
                    strokeDashoffset={-previous}
                    transform="rotate(-90 60 60)"
                    className="cursor-pointer transition-all duration-150 motion-reduce:transition-none"
                    onMouseEnter={() => setHoveredDonut(index)}
                    onMouseLeave={() => setHoveredDonut(null)}
                  >
                    <title>{`${seg.label}: ${formatPKRCard(seg.value).full}`}</title>
                  </circle>
                );
              })}
              <text x="60" y="57" textAnchor="middle" fill="#171717" fontSize="14" fontWeight="700">
                {hoveredDonut !== null
                  ? formatPKRCard(donutSegments[hoveredDonut].value).display.replace("PKR ", "")
                  : `${rate}%`}
              </text>
              <text x="60" y="72" textAnchor="middle" fill="#737373" fontSize="9">
                {hoveredDonut !== null ? donutSegments[hoveredDonut].label : "collected"}
              </text>
            </svg>

            <ul className="w-full space-y-2 text-xs">
              {donutSegments.map((seg) => {
                const pct = totalBilled > 0 ? Math.round((seg.value / totalBilled) * 100) : 0;
                return (
                  <li key={seg.label} className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: seg.color }} />
                    <span className="flex-1 text-neutral-600 dark:text-neutral-300">{seg.label}</span>
                    <span className="tabular-nums text-neutral-400">{pct}%</span>
                    <strong className="font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                      {formatPKRCard(seg.value).display}
                    </strong>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </ChartCard>
    </div>
  );
}
