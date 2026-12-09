"use client";
import { useState } from "react";
import Link from "next/link";
import { ChevronRight, Users } from "lucide-react";
import { FINANCE_TOKENS } from "@/components/finance-overview/tokens";
import { ChartCard } from "./ChartCard";
import { EmptyState } from "./EmptyState";

const ROMAN: Record<string, number> = {
  I: 1,
  II: 2,
  III: 3,
  IV: 4,
  V: 5,
  VI: 6,
  VII: 7,
  VIII: 8,
  IX: 9,
  X: 10,
  XI: 11,
  XII: 12,
};

function classRank(name: string): [number, number, string] {
  const s = String(name || "").trim();
  const upper = s.toUpperCase();
  if (/^(PG|PLAYGROUP|PLAY\s*GROUP)/i.test(upper)) return [0, 0, s];
  if (/^NURSERY/i.test(upper)) return [0, 1, s];
  if (/^(KG|PREP)/i.test(upper)) {
    const num = /(\d+)/.exec(upper)?.[1];
    const rom = /(III|II|I)/.exec(upper)?.[1];
    return [0, 2 + (num ? Number(num) : rom ? ROMAN[rom] : 0), s];
  }
  if (/^MONT/i.test(upper)) {
    const rom = /(III|II|I)\b/.exec(upper)?.[1];
    const num = /(\d+)/.exec(upper)?.[1];
    return [0, 10 + (rom ? ROMAN[rom] : num ? Number(num) : 0), s];
  }
  const pureRoman = ROMAN[upper];
  if (pureRoman) return [1, pureRoman, s];
  const classNum = /(?:CLASS|GRADE|STD)?\s*(\d+)/i.exec(upper)?.[1];
  if (classNum) return [1, Number(classNum), s];
  if (/O[\s-]?LEVEL/i.test(upper)) return [2, 1, s];
  if (/A[\s-]?LEVEL/i.test(upper)) return [2, 2, s];
  return [3, 0, s];
}

export function sortClassDistribution(rows: Array<{ className?: string; count: number }>) {
  return [...rows].sort((a, b) => {
    const [ga, na, sa] = classRank(a.className || "");
    const [gb, nb, sb] = classRank(b.className || "");
    if (ga !== gb) return ga - gb;
    if (na !== nb) return na - nb;
    return sa.localeCompare(sb);
  });
}

export function ClassDistributionChart({
  distribution,
  directoryHref,
}: {
  distribution: Array<{ className?: string; count: number }>;
  directoryHref: string;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const sorted = sortClassDistribution(distribution);
  const total = sorted.reduce((sum, r) => sum + Number(r.count || 0), 0);
  const max = Math.max(1, ...sorted.map((r) => Number(r.count || 0)));

  const chartRows = sorted.map((r) => ({
    label: r.className || "Unassigned class",
    value: Number(r.count || 0),
  }));

  return (
    <ChartCard
      title="Students by class"
      subtitle="Active enrollment sorted in natural class sequence"
      rows={chartRows}
      formatValue={(v) => v.toLocaleString()}
      headerRight={
        <Link
          href={directoryHref}
          className={`inline-flex items-center gap-0.5 text-xs font-medium text-neutral-600 hover:text-red-600 dark:text-neutral-400 dark:hover:text-red-400 ${FINANCE_TOKENS.focusRing}`}
        >
          <span>Directory</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      }
    >
      {!sorted.length ? (
        <EmptyState
          icon={Users}
          title="No student enrollment records yet"
          description="Students will appear here grouped by class once enrolled."
          ctaLabel="Add students"
          ctaHref={directoryHref}
        />
      ) : (
        <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
          {sorted.map((row, index) => {
            const count = Number(row.count || 0);
            const share = total > 0 ? Math.round((count / total) * 100) : 0;
            const pct = Math.max(2, (count / max) * 100);
            const label = row.className || "Unassigned class";
            const active = hovered === index;

            return (
              <div
                key={label}
                onMouseEnter={() => setHovered(index)}
                onMouseLeave={() => setHovered(null)}
                title={`${label}: ${count.toLocaleString()} students (${share}%)`}
                className={`grid grid-cols-[minmax(90px,130px)_1fr_auto] items-center gap-3 rounded-lg px-2 py-1 text-xs transition-colors motion-reduce:transition-none ${
                  active ? "bg-neutral-50 dark:bg-neutral-800/60" : ""
                }`}
              >
                <span className="truncate font-medium text-neutral-700 dark:text-neutral-300">
                  {label}
                </span>
                <div className="h-2.5 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
                  <div
                    className="h-full rounded-full bg-blue-500 transition-all duration-200 motion-reduce:transition-none"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="min-w-[74px] text-right tabular-nums text-neutral-500 dark:text-neutral-400">
                  <strong className="font-semibold text-neutral-900 dark:text-neutral-100">
                    {count.toLocaleString()}
                  </strong>{" "}
                  ({share}%)
                </span>
              </div>
            );
          })}
        </div>
      )}
    </ChartCard>
  );
}
