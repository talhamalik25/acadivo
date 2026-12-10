"use client";

import { CheckCircle2, Wallet } from "lucide-react";
import { formatMoney, type CollectionSummary } from "@/lib/fee-collection-dialog";
import { StatusBadge } from "./ui";
import { cn } from "@/lib/utils";

function Row({
  label,
  value,
  tone = "neutral",
  strong = false,
}: {
  label: string;
  value: string;
  tone?: "neutral" | "discount";
  strong?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1">
      <span className="text-xs text-neutral-500 dark:text-neutral-400">{label}</span>
      <span
        className={cn(
          "font-mono text-sm tabular-nums",
          strong ? "font-semibold" : "font-medium",
          tone === "discount"
            ? "text-emerald-700 dark:text-emerald-400"
            : "text-neutral-800 dark:text-neutral-200",
        )}
      >
        {value}
      </span>
    </div>
  );
}

/**
 * Live money breakdown for the current selection. "Receiving now" is intentionally
 * never red; it is a neutral/informational highlight. "Remaining after payment"
 * turns green with a "Paid in full" badge once the selection clears the balance.
 */
export function AmountSummaryPanel({
  summary,
  className,
}: {
  summary: CollectionSummary;
  className?: string;
}) {
  const paidInFull = summary.remainingPKR <= 0.001;
  const hasSelection = summary.outstandingPKR > 0 || summary.receivedPKR > 0;

  return (
    <section
      aria-label="Payment summary"
      aria-live="polite"
      className={cn(
        "rounded-xl border border-neutral-200 bg-white p-3.5 dark:border-neutral-800 dark:bg-neutral-900",
        className,
      )}
    >
      <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">
        <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
        Payment summary
      </div>
      <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
        <div>
          <Row label="Outstanding (selected)" value={formatMoney(summary.outstandingPKR)} />
          <Row
            label="Approved discounts"
            value={`− ${formatMoney(summary.discountPKR)}`}
            tone="discount"
          />
          <Row
            label="Late fine waivers"
            value={`− ${formatMoney(summary.fineWaiverPKR)}`}
            tone="discount"
          />
          <Row label="Adjusted payable" value={formatMoney(summary.collectiblePKR)} strong />
        </div>
      </div>

      <div className="mt-2.5 rounded-lg border border-blue-100 bg-blue-50/70 px-3 py-2.5 dark:border-blue-900/50 dark:bg-blue-950/30">
        <div className="flex items-baseline justify-between gap-4">
          <span className="text-xs font-medium text-blue-900 dark:text-blue-200">
            Receiving now
          </span>
          <span className="font-mono text-base font-semibold tabular-nums text-blue-900 dark:text-blue-100">
            {formatMoney(summary.receivedPKR)}
          </span>
        </div>
      </div>

      <div
        className={cn(
          "mt-2 flex items-center justify-between gap-4 rounded-lg px-3 py-2.5",
          paidInFull
            ? "bg-emerald-50 dark:bg-emerald-950/30"
            : "bg-amber-50 dark:bg-amber-950/30",
        )}
      >
        <span
          className={cn(
            "text-xs font-medium",
            paidInFull
              ? "text-emerald-800 dark:text-emerald-300"
              : "text-amber-800 dark:text-amber-300",
          )}
        >
          Remaining after payment
        </span>
        <span className="flex items-center gap-2">
          {hasSelection && paidInFull ? (
            <StatusBadge tone="paid">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              Paid in full
            </StatusBadge>
          ) : hasSelection ? (
            <StatusBadge tone="due">Partial</StatusBadge>
          ) : null}
          <span
            className={cn(
              "font-mono text-sm font-semibold tabular-nums",
              paidInFull
                ? "text-emerald-700 dark:text-emerald-400"
                : "text-amber-700 dark:text-amber-400",
            )}
          >
            {formatMoney(summary.remainingPKR)}
          </span>
        </span>
      </div>
    </section>
  );
}
