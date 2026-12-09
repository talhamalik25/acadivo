"use client";
import { useId, useState } from "react";
import { BarChart3, Info, Table2 } from "lucide-react";
import { FINANCE_TOKENS } from "@/components/finance-overview/tokens";

export type ChartDataRow = { label: string; value: number };

export function ChartCard({
  title,
  subtitle,
  infoTooltip,
  rows,
  formatValue,
  headerRight,
  children,
}: {
  title: string;
  subtitle?: string;
  infoTooltip?: string;
  rows: ChartDataRow[];
  formatValue: (v: number) => string;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
}) {
  const id = useId();
  const [mode, setMode] = useState<"chart" | "table">("chart");
  const [showInfo, setShowInfo] = useState(false);
  const hasData = rows.some((r) => r.value > 0);

  return (
    <section
      aria-labelledby={id}
      className={`${FINANCE_TOKENS.card} flex min-w-0 flex-col p-5`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h3
              id={id}
              className="truncate text-sm font-semibold tracking-tight text-neutral-900 dark:text-neutral-50"
            >
              {title}
            </h3>
            {infoTooltip && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowInfo((v) => !v)}
                  aria-label={`About ${title}`}
                  className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-neutral-800 ${FINANCE_TOKENS.focusRing}`}
                >
                  <Info className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                {showInfo && (
                  <div className="absolute left-0 top-full z-20 mt-1.5 w-64 rounded-xl border border-neutral-200 bg-white p-2.5 text-[11px] leading-relaxed text-neutral-600 shadow-lg dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300">
                    {infoTooltip}
                  </div>
                )}
              </div>
            )}
          </div>
          {subtitle && (
            <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">{subtitle}</p>
          )}
        </div>

        <div className="flex items-center gap-2">
          {headerRight}
          {hasData && (
            <div
              role="group"
              aria-label={`View mode for ${title}`}
              className="inline-flex items-center rounded-lg border border-neutral-200 bg-neutral-100/80 p-0.5 dark:border-neutral-700 dark:bg-neutral-800"
            >
              <button
                type="button"
                aria-pressed={mode === "chart"}
                onClick={() => setMode("chart")}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                  mode === "chart"
                    ? "bg-white text-neutral-900 shadow-2xs dark:bg-neutral-900 dark:text-neutral-100"
                    : "text-neutral-500 hover:text-neutral-900 dark:text-neutral-400"
                }`}
              >
                <BarChart3 className="h-3 w-3" aria-hidden="true" />
                <span>Chart</span>
              </button>
              <button
                type="button"
                aria-pressed={mode === "table"}
                onClick={() => setMode("table")}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                  mode === "table"
                    ? "bg-white text-neutral-900 shadow-2xs dark:bg-neutral-900 dark:text-neutral-100"
                    : "text-neutral-500 hover:text-neutral-900 dark:text-neutral-400"
                }`}
              >
                <Table2 className="h-3 w-3" aria-hidden="true" />
                <span>Data</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {mode === "table" && hasData ? (
        <div className="mt-4 max-h-64 flex-1 overflow-y-auto rounded-xl border border-neutral-100 dark:border-neutral-800">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 border-b border-neutral-200 bg-neutral-50 text-neutral-500 dark:border-neutral-800 dark:bg-neutral-900">
              <tr>
                <th className="px-3 py-2 font-medium">Record</th>
                <th className="px-3 py-2 text-right font-medium">Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {rows.map((row, index) => (
                <tr key={index} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/40">
                  <td className="px-3 py-2 text-neutral-700 dark:text-neutral-300">{row.label}</td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                    {formatValue(row.value)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-4 flex flex-1 flex-col">{children}</div>
      )}
    </section>
  );
}
