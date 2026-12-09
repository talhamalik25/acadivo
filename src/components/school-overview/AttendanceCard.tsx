"use client";
import Link from "next/link";
import { ChevronRight, ClipboardCheck } from "lucide-react";
import { FINANCE_TOKENS } from "@/components/finance-overview/tokens";
import { EmptyState } from "./EmptyState";

export function AttendanceCard({
  title,
  subtitle,
  reportHref,
  emptyTitle,
  emptyCtaLabel,
  present,
  absent,
  late,
  totalRecorded,
  percent,
}: {
  title: string;
  subtitle: string;
  reportHref: string;
  emptyTitle: string;
  emptyCtaLabel: string;
  present: number;
  absent: number;
  late?: number;
  totalRecorded: number;
  percent: number;
}) {
  const hasData = totalRecorded > 0;
  const clampedPct = Math.min(100, Math.max(0, Number(percent || 0)));

  return (
    <article className={`${FINANCE_TOKENS.card} flex flex-col p-5`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-neutral-900 dark:text-neutral-50">
            {title}
          </h2>
          <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">{subtitle}</p>
        </div>
        <Link
          href={reportHref}
          className={`inline-flex items-center gap-0.5 text-xs font-medium text-neutral-600 hover:text-red-600 dark:text-neutral-400 dark:hover:text-red-400 ${FINANCE_TOKENS.focusRing}`}
        >
          <span>Report</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {!hasData ? (
        <div className="mt-4 flex flex-1">
          <EmptyState
            icon={ClipboardCheck}
            title={emptyTitle}
            ctaLabel={emptyCtaLabel}
            ctaHref={reportHref}
          />
        </div>
      ) : (
        <div className="mt-5 flex flex-1 items-center gap-5">
          <div className="relative h-24 w-24 shrink-0">
            <svg
              viewBox="0 0 100 100"
              className="h-full w-full"
              role="img"
              aria-label={`${title}: ${clampedPct}% present`}
            >
              <circle cx="50" cy="50" r="40" fill="none" stroke="#f5f5f5" strokeWidth="10" />
              <circle
                cx="50"
                cy="50"
                r="40"
                pathLength="100"
                fill="none"
                stroke="#10b981"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={`${clampedPct} ${100 - clampedPct}`}
                transform="rotate(-90 50 50)"
              />
              <text x="50" y="54" textAnchor="middle" fill="#171717" fontSize="17" fontWeight="700">
                {clampedPct}%
              </text>
            </svg>
          </div>

          <div className="flex-1 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-neutral-600 dark:text-neutral-300">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Present
              </span>
              <strong className="font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                {present}
              </strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-neutral-600 dark:text-neutral-300">
                <span className="h-2 w-2 rounded-full bg-red-500" />
                Absent
              </span>
              <strong className="font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                {absent}
              </strong>
            </div>
            {late !== undefined ? (
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-neutral-600 dark:text-neutral-300">
                  <span className="h-2 w-2 rounded-full bg-amber-500" />
                  Late
                </span>
                <strong className="font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                  {late}
                </strong>
              </div>
            ) : (
              <div className="flex items-center justify-between border-t border-neutral-100 pt-1.5 dark:border-neutral-800">
                <span className="text-neutral-500 dark:text-neutral-400">Recorded</span>
                <strong className="font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                  {totalRecorded}
                </strong>
              </div>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
