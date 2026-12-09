"use client";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock3, TriangleAlert } from "lucide-react";
import { FINANCE_TOKENS, formatPKRCard } from "./tokens";

export function CollectionHero({
  totalFeesPKR,
  collectedFeesPKR,
  pendingFeesPKR,
  overdueFeesPKR,
  overdueHref,
}: {
  totalFeesPKR: number;
  collectedFeesPKR: number;
  pendingFeesPKR: number;
  overdueFeesPKR: number;
  overdueHref: string;
}) {
  const total = Math.max(0, Number(totalFeesPKR || 0));
  const collected = Math.max(0, Number(collectedFeesPKR || 0));
  const pending = Math.max(0, Number(pendingFeesPKR || 0));
  const overdue = Math.max(0, Number(overdueFeesPKR || 0));
  const rate = total > 0 ? Math.min(100, Math.round((collected / total) * 1000) / 10) : 0;

  const collectedFmt = formatPKRCard(collected);
  const totalFmt = formatPKRCard(total);
  const pendingFmt = formatPKRCard(pending);
  const overdueFmt = formatPKRCard(overdue);

  return (
    <section
      aria-label="Fee collection health"
      className="grid gap-4 lg:grid-cols-3"
    >
      {/* Primary Collection Health Card */}
      <article className={`${FINANCE_TOKENS.card} flex flex-col justify-between p-5 lg:col-span-2`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Collection health</span>
            </div>
            <div className="mt-2 flex flex-wrap items-baseline gap-2.5">
              <strong
                title={collectedFmt.full}
                className="text-3xl font-semibold tracking-tight tabular-nums text-neutral-900 dark:text-neutral-50"
              >
                {collectedFmt.display}
              </strong>
              <span className="text-sm text-neutral-500 dark:text-neutral-400" title={totalFmt.full}>
                of {totalFmt.display} total billed
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-3 py-1.5 text-right dark:border-emerald-900/60 dark:bg-emerald-950/50">
            <span className="block text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
              Collection rate
            </span>
            <strong className="text-lg font-semibold tabular-nums text-emerald-900 dark:text-emerald-200">
              {rate}%
            </strong>
          </div>
        </div>

        <div className="mt-5">
          <div
            role="progressbar"
            aria-valuenow={Math.round(rate)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Fee collection progress"
            className="h-2.5 w-full overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800"
          >
            <div
              className="h-full rounded-full bg-emerald-500 transition-[width] duration-500 ease-out motion-reduce:transition-none"
              style={{ width: `${Math.min(100, rate)}%` }}
            />
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400">
            <span>Collected from non-voided student fee challans</span>
            <span className="tabular-nums">
              {pending > 0 ? `${pendingFmt.display} remaining` : "All billed fees collected"}
            </span>
          </div>
        </div>
      </article>

      {/* Secondary Pending & Overdue Warning Card */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
        <article className={`${FINANCE_TOKENS.card} flex items-center justify-between gap-3 p-4`}>
          <div className="min-w-0">
            <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              Pending balance
            </p>
            <strong
              title={pendingFmt.full}
              className="mt-1 block truncate text-xl font-semibold tracking-tight tabular-nums text-amber-700 dark:text-amber-400"
            >
              {pendingFmt.display}
            </strong>
          </div>
          <span
            aria-hidden="true"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400"
          >
            <Clock3 className="h-4 w-4" />
          </span>
        </article>

        <article
          className={`rounded-2xl border p-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)] transition-all duration-200 motion-reduce:transition-none ${
            overdue > 0
              ? "border-red-200 bg-red-50/60 dark:border-red-900/60 dark:bg-red-950/30"
              : "border-neutral-200/90 bg-white dark:border-neutral-800 dark:bg-neutral-900"
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-400">
                <TriangleAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Overdue fees</span>
              </p>
              <strong
                title={overdueFmt.full}
                className="mt-1 block truncate text-xl font-semibold tracking-tight tabular-nums text-red-700 dark:text-red-300"
              >
                {overdueFmt.display}
              </strong>
            </div>
            <Link
              href={overdueHref}
              className={`inline-flex shrink-0 items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 dark:border-red-800 dark:bg-neutral-900 dark:text-red-300 dark:hover:bg-red-950/50 ${FINANCE_TOKENS.focusRing}`}
            >
              <span>View overdue</span>
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>
        </article>
      </div>
    </section>
  );
}
