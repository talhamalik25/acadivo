"use client";

import { CircleSlash2, ListChecks, Wallet } from "lucide-react";
import {
  formatMoney,
  type CollectionSummary,
  type ObligationRow,
  type ObligationSelection,
} from "@/lib/fee-collection-dialog";
import { AllocationRow } from "./AllocationRow";
import { EmptyState, MoneyInput, SegmentedControl } from "./ui";
import { Skeleton } from "@/components/ui/Skeleton";

type Mode = "MANUAL" | "OLDEST_FIRST";

/**
 * Selectable list of outstanding obligations with quick actions, the optional
 * oldest-first auto-allocation panel and the running total.
 */
export function AllocationList({
  rows,
  selections,
  selectedIds,
  loading,
  error,
  allocationMode,
  canAdjustFees,
  fieldErrors,
  autoReceivedAmount,
  summary,
  monthLabel,
  onToggle,
  onSelectAll,
  onClear,
  onPayFullSelected,
  onSelectionChange,
  onModeChange,
  onAutoReceivedChange,
  onApplyAutoAllocation,
  onRetry,
}: {
  rows: ObligationRow[];
  selections: Record<string, ObligationSelection>;
  selectedIds: string[];
  loading: boolean;
  error?: string;
  allocationMode: Mode;
  canAdjustFees: boolean;
  fieldErrors: Record<string, string>;
  autoReceivedAmount: number;
  summary: CollectionSummary;
  monthLabel: (key?: string) => string;
  onToggle: (id: string, checked: boolean) => void;
  onSelectAll: () => void;
  onClear: () => void;
  onPayFullSelected: () => void;
  onSelectionChange: (id: string, patch: Partial<ObligationSelection>) => void;
  onModeChange: (mode: Mode) => void;
  onAutoReceivedChange: (value: number) => void;
  onApplyAutoAllocation: () => void;
  onRetry: () => void;
}) {
  const selectedCount = selectedIds.length;

  return (
    <section aria-label="Fee obligations" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-50">
            Fee obligations
          </h3>
          <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
            {selectedCount} of {rows.length} selected
          </span>
        </div>
        <SegmentedControl<Mode>
          ariaLabel="Allocation mode"
          value={allocationMode}
          onChange={onModeChange}
          options={[
            { value: "MANUAL", label: "Manual" },
            { value: "OLDEST_FIRST", label: "Oldest first" },
          ]}
        />
      </div>

      {allocationMode === "OLDEST_FIRST" && !loading && rows.length > 0 ? (
        <div className="flex flex-wrap items-end gap-3 rounded-xl border border-blue-100 bg-blue-50/60 p-3 dark:border-blue-900/40 dark:bg-blue-950/20">
          <label className="min-w-[180px] flex-1">
            <span className="mb-1 block text-xs font-medium text-blue-900 dark:text-blue-200">
              Total received
            </span>
            <MoneyInput
              value={autoReceivedAmount}
              ariaLabel="Total received to auto-allocate"
              onChange={(value) => onAutoReceivedChange(value)}
              onEnter={onApplyAutoAllocation}
            />
          </label>
          <button
            type="button"
            onClick={onApplyAutoAllocation}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 motion-reduce:transition-none"
          >
            Apply oldest first
          </button>
          <p className="w-full text-[11px] text-blue-900/70 dark:text-blue-200/70">
            Distributes the amount across the selected months, oldest due date first.
          </p>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onSelectAll}
          className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-700 transition-colors hover:border-neutral-300 hover:bg-neutral-50 disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800 motion-reduce:transition-none"
          disabled={loading || rows.length === 0}
        >
          <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
          Select all
        </button>
        <button
          type="button"
          onClick={onPayFullSelected}
          className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-700 transition-colors hover:border-neutral-300 hover:bg-neutral-50 disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800 motion-reduce:transition-none"
          disabled={loading || selectedCount === 0}
        >
          <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
          Pay full
        </button>
        <button
          type="button"
          onClick={onClear}
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-800 disabled:opacity-50 dark:text-neutral-400 dark:hover:bg-neutral-800 motion-reduce:transition-none"
          disabled={loading || selectedCount === 0}
        >
          <CircleSlash2 className="h-3.5 w-3.5" aria-hidden="true" />
          Clear
        </button>
      </div>

      {fieldErrors.selection ? (
        <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
          {fieldErrors.selection}
        </p>
      ) : null}

      <div className="space-y-2">
        {loading ? (
          <>
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </>
        ) : error ? (
          <div className="rounded-xl border border-red-200 bg-red-50/60 dark:border-red-900/40 dark:bg-red-950/20">
            <EmptyState
              icon={CircleSlash2}
              title="Could not load fee obligations"
              description={error}
              action={
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex h-9 items-center rounded-lg border border-red-300 bg-white px-3 text-xs font-semibold text-red-700 hover:bg-red-50"
                >
                  Try again
                </button>
              }
            />
          </div>
        ) : rows.length === 0 ? (
          <div className="rounded-xl border border-neutral-200 bg-neutral-50/60 dark:border-neutral-800 dark:bg-neutral-900/40">
            <EmptyState
              icon={Wallet}
              title="No outstanding balance"
              description="This student has no payable fee obligations for the selected period."
            />
          </div>
        ) : (
          rows.map((row) => {
            const id = String(row._id);
            return (
              <AllocationRow
                key={id}
                row={row}
                selection={selections[id]}
                checked={selectedIds.includes(id)}
                canAdjustFees={canAdjustFees}
                fieldErrors={fieldErrors}
                monthLabel={monthLabel(row.monthKey)}
                autoFocus={id === selectedIds[0]}
                onToggle={(checked) => onToggle(id, checked)}
                onChange={(patch) => onSelectionChange(id, patch)}
              />
            );
          })
        )}
      </div>
    </section>
  );
}
