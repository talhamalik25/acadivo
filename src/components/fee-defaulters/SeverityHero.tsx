"use client";
import { CircleDollarSign, Clock3, TriangleAlert, UsersRound } from "lucide-react";
import { StatCard } from "@/components/finance-overview/StatCard";
import { FINANCE_TOKENS, formatPKRCard } from "@/components/finance-overview/tokens";

export function SeverityHero({ summary }: { summary: Record<string, any> }) {
  const studentsCount = Number(summary.studentsWithOutstanding || 0);
  const totalOutstanding = Number(summary.totalOutstanding || 0);
  const totalOverdue = Number(summary.totalOverdue || 0);
  const oneMonth = Number(summary.oneOverdueMonth || 0);
  const multiMonth = Number(summary.multipleOverdueMonths || 0);
  const over90 = Number(summary.longOverdueStudents || 0);
  const partiallyPaid = Number(summary.partiallyPaidStudents || 0);
  const collectedToday = Number(summary.collectionsToday || 0);

  const currentNotOverdue = Math.max(0, studentsCount - oneMonth - multiMonth);
  const twoPlusExcluding90 = Math.max(0, multiMonth - over90);
  const segments = [
    { label: "Current dues", count: currentNotOverdue, color: "bg-amber-400" },
    { label: "1 month overdue", count: oneMonth, color: "bg-orange-500" },
    { label: "2+ months overdue", count: twoPlusExcluding90, color: "bg-red-500" },
    { label: "90+ days overdue", count: over90, color: "bg-red-800" },
  ];
  const segmentSum = segments.reduce((sum, s) => sum + s.count, 0);

  const heroFmt = formatPKRCard(totalOutstanding);

  return (
    <section aria-label="Defaulters summary" className="grid gap-4 lg:grid-cols-12">
      {/* Hero Card */}
      <article className={`${FINANCE_TOKENS.card} flex flex-col justify-between p-5 lg:col-span-5`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              Total outstanding
            </p>
            <strong
              title={heroFmt.full}
              className="mt-1.5 block text-3xl font-semibold tracking-tight tabular-nums text-neutral-900 dark:text-neutral-50"
            >
              {heroFmt.display}
            </strong>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-xs font-medium tabular-nums text-neutral-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
            <UsersRound className="h-3.5 w-3.5 text-neutral-400" aria-hidden="true" />
            {studentsCount > 0 ? `${studentsCount} students` : "None"}
          </span>
        </div>

        <div className="mt-5">
          <div
            aria-label="Overdue severity breakdown"
            className="flex h-2.5 w-full overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800"
          >
            {segmentSum > 0 &&
              segments.map((seg) =>
                seg.count > 0 ? (
                  <div
                    key={seg.label}
                    title={`${seg.label}: ${seg.count} students`}
                    className={`${seg.color} transition-all duration-300 motion-reduce:transition-none`}
                    style={{ width: `${(seg.count / segmentSum) * 100}%` }}
                  />
                ) : null,
              )}
          </div>
          <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-neutral-500 dark:text-neutral-400">
            {segments.map((seg) => (
              <span key={seg.label} className="inline-flex items-center gap-1.5">
                <span className={`h-2 w-2 rounded-full ${seg.color}`} />
                <span>{seg.label}:</span>
                <strong className="font-semibold tabular-nums text-neutral-800 dark:text-neutral-200">
                  {seg.count > 0 ? seg.count : "None"}
                </strong>
              </span>
            ))}
          </div>
        </div>
      </article>

      {/* Secondary Compact Metrics */}
      <div className="grid gap-4 sm:grid-cols-3 lg:col-span-7">
        <StatCard
          label="Overdue amount"
          amountPKR={totalOverdue}
          icon={TriangleAlert}
          tone={totalOverdue > 0 ? "overdue" : "neutral"}
          subtext={over90 > 0 ? `${over90} over 90 days` : "Past due date"}
        />

        <article
          className={`${FINANCE_TOKENS.card} ${FINANCE_TOKENS.cardHover} flex h-full flex-col justify-between p-5`}
        >
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              Partially paid
            </p>
            <span
              aria-hidden="true"
              className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                partiallyPaid > 0
                  ? "bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400"
                  : "bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400"
              }`}
            >
              <Clock3 className="h-4 w-4" strokeWidth={1.8} />
            </span>
          </div>
          <div className="mt-3">
            <strong
              className={`block truncate text-2xl font-semibold tracking-tight tabular-nums ${
                partiallyPaid > 0
                  ? "text-neutral-900 dark:text-neutral-50"
                  : "text-neutral-400 dark:text-neutral-500"
              }`}
            >
              {partiallyPaid > 0 ? partiallyPaid.toLocaleString() : "None"}
            </strong>
            <p className="mt-1 truncate text-xs text-neutral-500 dark:text-neutral-400">
              {partiallyPaid > 0 ? "Students with partial payments" : "No partial payments"}
            </p>
          </div>
        </article>

        <StatCard
          label="Collected today"
          amountPKR={collectedToday}
          icon={CircleDollarSign}
          tone={collectedToday > 0 ? "collected" : "neutral"}
          subtext="Payments recorded today"
        />
      </div>
    </section>
  );
}
