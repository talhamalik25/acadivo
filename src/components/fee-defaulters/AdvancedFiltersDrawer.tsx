"use client";
import { ChevronDown, X } from "lucide-react";
import { FINANCE_TOKENS } from "@/components/finance-overview/tokens";

const CONTROL =
  "h-10 w-full min-w-0 rounded-lg border border-neutral-300 bg-white px-3 font-sans text-sm font-normal text-neutral-900 placeholder:text-neutral-400 transition-colors hover:border-neutral-400 focus-visible:border-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 motion-reduce:transition-none";

export function AdvancedFiltersDrawer({
  open,
  filters,
  onSet,
  onReset,
  onClose,
}: {
  open: boolean;
  filters: Record<string, any>;
  onSet: (key: string, value: any) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Advanced defaulter filters"
      className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl dark:bg-neutral-900">
        <header className="flex items-center justify-between border-b border-neutral-200 px-5 py-4 dark:border-neutral-800">
          <div>
            <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-50">
              Advanced filters
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Month, due date range, balance thresholds, and sorting
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close advanced filters"
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 ${FINANCE_TOKENS.focusRing}`}
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
              Fee month
            </span>
            <input
              type="month"
              className={CONTROL}
              value={filters.month || ""}
              onChange={(e) => onSet("month", e.target.value)}
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
                Due from
              </span>
              <input
                type="date"
                className={CONTROL}
                value={filters.from || ""}
                onChange={(e) => onSet("from", e.target.value)}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
                Due to
              </span>
              <input
                type="date"
                className={CONTROL}
                value={filters.to || ""}
                onChange={(e) => onSet("to", e.target.value)}
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
              Payment status
            </span>
            <div className="relative">
              <select
                className={`${CONTROL} appearance-none pr-8`}
                value={filters.status || "ALL"}
                onChange={(e) => onSet("status", e.target.value)}
              >
                <option value="ALL">All outstanding</option>
                <option value="OVERDUE">Overdue</option>
                <option value="NOT_YET_DUE">Not yet due</option>
                <option value="PARTIAL">Partially paid</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
            </div>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
              Pending months
            </span>
            <div className="relative">
              <select
                className={`${CONTROL} appearance-none pr-8`}
                value={filters.pendingMonths || "ALL"}
                onChange={(e) => onSet("pendingMonths", e.target.value)}
              >
                <option value="ALL">Any number</option>
                <option value="1">1 month</option>
                <option value="2">2 months</option>
                <option value="2+">2+ months</option>
                <option value="3+">3+ months</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
            </div>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
              Minimum overdue days
            </span>
            <input
              type="number"
              min="0"
              className={CONTROL}
              value={filters.minOverdueDays || ""}
              onChange={(e) => onSet("minOverdueDays", e.target.value)}
              placeholder="Any"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
                Min outstanding (PKR)
              </span>
              <input
                type="number"
                min="0"
                step="0.01"
                className={CONTROL}
                value={filters.minAmount ?? ""}
                onChange={(e) => onSet("minAmount", e.target.value)}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
                Max outstanding (PKR)
              </span>
              <input
                type="number"
                min="0"
                step="0.01"
                className={CONTROL}
                value={filters.maxAmount ?? ""}
                onChange={(e) => onSet("maxAmount", e.target.value)}
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
              Sort by
            </span>
            <div className="relative">
              <select
                className={`${CONTROL} appearance-none pr-8`}
                value={filters.sort || "HIGHEST"}
                onChange={(e) => onSet("sort", e.target.value)}
              >
                <option value="HIGHEST">Highest outstanding</option>
                <option value="OLDEST">Oldest due date</option>
                <option value="NAME">Student name</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
            </div>
          </label>
        </div>

        <footer className="flex items-center justify-between gap-3 border-t border-neutral-200 px-5 py-3.5 dark:border-neutral-800">
          <button
            type="button"
            onClick={onReset}
            className={`inline-flex h-9 items-center justify-center rounded-lg px-3 text-xs font-medium text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800 ${FINANCE_TOKENS.focusRing}`}
          >
            Reset all
          </button>
          <button
            type="button"
            onClick={onClose}
            className={`inline-flex h-9 items-center justify-center rounded-lg bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-700 ${FINANCE_TOKENS.focusRing}`}
          >
            Done
          </button>
        </footer>
      </aside>
    </div>
  );
}
