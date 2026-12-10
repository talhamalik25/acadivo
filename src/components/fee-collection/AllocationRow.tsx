"use client";

import { useState } from "react";
import { ChevronDown, Layers, Percent, TriangleAlert } from "lucide-react";
import {
  formatMoney,
  lineMaxPayable,
  shortChallan,
  type ObligationRow,
  type ObligationSelection,
} from "@/lib/fee-collection-dialog";
import { Chip, MoneyInput, StatusBadge, type BadgeTone } from "./ui";
import { cn } from "@/lib/utils";

const TONE_BY_STATUS: Record<string, BadgeTone> = {
  OVERDUE: "overdue",
  PAID: "paid",
  PARTIAL: "partial",
  PARTIALLY_PAID: "partial",
  PENDING: "due",
  UNPAID: "due",
};

const LABEL_BY_STATUS: Record<string, string> = {
  OVERDUE: "Overdue",
  PAID: "Paid",
  PARTIAL: "Partially paid",
  PARTIALLY_PAID: "Partially paid",
  PENDING: "Due",
  UNPAID: "Unpaid",
};

function statusLabel(status?: string) {
  const key = String(status || "").toUpperCase();
  return LABEL_BY_STATUS[key] || (status ? status.replace(/_/g, " ") : "Due");
}

/**
 * One selectable fee obligation. Keeps the existing rules intact: the amount is
 * capped at the post-discount / post-waiver balance, discounts and fine
 * adjustments require the fees.update permission plus a reason.
 */
export function AllocationRow({
  row,
  selection,
  checked,
  canAdjustFees,
  fieldErrors,
  monthLabel,
  autoFocus = false,
  onToggle,
  onChange,
}: {
  row: ObligationRow;
  selection: ObligationSelection;
  checked: boolean;
  canAdjustFees: boolean;
  fieldErrors: Record<string, string>;
  monthLabel: string;
  autoFocus?: boolean;
  onToggle: (checked: boolean) => void;
  onChange: (patch: Partial<ObligationSelection>) => void;
}) {
  const id = String(row._id);
  const fineLimit = Number(row.fineAdjustmentLimitPKR || 0);
  const principalLimit = Math.max(
    0,
    Number(row.principalOutstandingPKR ?? Number(row.payableAmountPKR || 0) - fineLimit),
  );
  const [discountOpen, setDiscountOpen] = useState(() => Number(selection.discountPKR || 0) > 0);
  const components = row.components || [];
  const componentMode = selection.useComponents && components.length > 0;
  const maxPayable = lineMaxPayable(row, selection);
  const amountError = fieldErrors[`amount:${id}`];
  const discountError = fieldErrors[`discount:${id}`];
  const fineError = fieldErrors[`fine:${id}`];
  const statusTone = TONE_BY_STATUS[String(row.status || "").toUpperCase()] || "due";

  const componentTotal = Object.values(selection.components || {}).reduce(
    (sum, value) => sum + Number(value || 0),
    0,
  );

  const setComponentAmount = (key: string, value: number) => {
    onChange({ components: { ...(selection.components || {}), [key]: value } });
  };

  const componentMax = (key: string) => {
    const component = components.find((item) => item.key === key);
    const available = Number(
      component?.availableAmountPKR ?? component?.originalAmountPKR ?? 0,
    );
    const othersTotal = Object.entries(selection.components || {})
      .filter(([otherKey]) => otherKey !== key)
      .reduce((sum, entry) => sum + Number(entry[1] || 0), 0);
    const adjustedBalance =
      Number(row.payableAmountPKR || 0) -
      (fineLimit - Number(selection.fineAdjustmentPKR ?? fineLimit)) -
      Number(selection.discountPKR || 0);
    const cap = key === "lateFine" ? Math.min(Number(selection.fineAdjustmentPKR ?? fineLimit), available) : available;
    return Math.max(0, Math.min(cap, adjustedBalance - othersTotal));
  };

  return (
    <div
      className={cn(
        "rounded-xl border p-3 transition-colors motion-reduce:transition-none",
        checked
          ? "border-neutral-300 bg-white dark:border-neutral-700 dark:bg-neutral-900"
          : "border-neutral-200 bg-neutral-50/60 dark:border-neutral-800 dark:bg-neutral-900/40",
      )}
    >
      <div className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onToggle(event.target.checked)}
          aria-label={`Select obligation ${row.challanNumber || monthLabel}`}
          className="mt-0.5 h-4 w-4 shrink-0 accent-red-600"
        />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-50">
              {monthLabel}
            </span>
            <StatusBadge tone={statusTone}>{statusLabel(row.status)}</StatusBadge>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-500 dark:text-neutral-400">
            <Chip title={row.challanNumber}>{shortChallan(row.challanNumber)}</Chip>
            <span>
              Remaining{" "}
              <span className="font-mono tabular-nums text-neutral-700 dark:text-neutral-300">
                {formatMoney(row.payableAmountPKR)}
              </span>
            </span>
            {Number(row.previouslyPaidPKR || 0) > 0 ? (
              <span>
                Paid so far{" "}
                <span className="font-mono tabular-nums text-neutral-700 dark:text-neutral-300">
                  {formatMoney(Number(row.previouslyPaidPKR))}
                </span>
              </span>
            ) : null}
          </div>

          {checked ? (
            <div className="mt-2.5 space-y-2.5">
              {fineLimit > 0 ? (
                <div className="rounded-lg border border-amber-200/70 bg-amber-50/50 p-2 dark:border-amber-900/40 dark:bg-amber-950/20">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-800 dark:text-amber-300">
                      <TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" />
                      Late fine {formatMoney(fineLimit)}
                    </span>
                    <span className="text-xs text-neutral-400">charge</span>
                    <MoneyInput
                      value={Number(selection.fineAdjustmentPKR ?? fineLimit)}
                      max={fineLimit}
                      disabled={!canAdjustFees}
                      ariaLabel={`Adjusted late fine for ${row.challanNumber || monthLabel}`}
                      className="w-32"
                      onChange={(value) => onChange({ fineAdjustmentPKR: value })}
                    />
                  </div>
                  {Number(selection.fineAdjustmentPKR ?? fineLimit) < fineLimit - 0.001 ? (
                    <input
                      value={selection.fineReason}
                      maxLength={500}
                      onChange={(event) => onChange({ fineReason: event.target.value })}
                      placeholder="Reason for waiving the late fine (required)"
                      aria-label={`Late fine adjustment reason for ${row.challanNumber || monthLabel}`}
                      className="mt-2 h-9 w-full rounded-lg border border-neutral-300 bg-white px-2.5 text-xs outline-none focus-visible:border-red-500 focus-visible:ring-2 focus-visible:ring-red-500/20 dark:border-neutral-700 dark:bg-neutral-900"
                    />
                  ) : null}
                  {!canAdjustFees ? (
                    <p className="mt-1 text-[11px] text-neutral-500">
                      fees.update permission is required to change a late fine.
                    </p>
                  ) : null}
                  {fineError ? (
                    <p className="mt-1 text-[11px] font-medium text-red-600">{fineError}</p>
                  ) : null}
                </div>
              ) : null}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDiscountOpen((open) => !open)}
                  disabled={!canAdjustFees && Number(selection.discountPKR || 0) === 0}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 disabled:text-neutral-400 dark:text-blue-300"
                >
                  <Percent className="h-3.5 w-3.5" aria-hidden="true" />
                  {discountOpen ? "Hide discount" : "Add discount"}
                  <ChevronDown
                    className={cn("h-3.5 w-3.5 transition-transform", discountOpen ? "rotate-180" : "")}
                    aria-hidden="true"
                  />
                </button>
                {!canAdjustFees ? (
                  <span className="text-[11px] text-neutral-500">
                    fees.update permission required
                  </span>
                ) : null}
              </div>

              {discountOpen ? (
                <div className="rounded-lg border border-emerald-200/70 bg-emerald-50/40 p-2 dark:border-emerald-900/40 dark:bg-emerald-950/20">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-emerald-800 dark:text-emerald-300">
                      Discount
                    </span>
                    <MoneyInput
                      value={Number(selection.discountPKR || 0)}
                      max={principalLimit}
                      disabled={!canAdjustFees}
                      invalid={Boolean(discountError)}
                      ariaLabel={`Discount for ${row.challanNumber || monthLabel}`}
                      className="w-32"
                      onChange={(value) => onChange({ discountPKR: value })}
                    />
                    <span className="text-[11px] text-neutral-500">
                      up to {formatMoney(principalLimit)} of principal
                    </span>
                  </div>
                  {Number(selection.discountPKR || 0) > 0 ? (
                    <input
                      value={selection.discountReason}
                      maxLength={500}
                      onChange={(event) => onChange({ discountReason: event.target.value })}
                      placeholder="Reason for the discount (required)"
                      aria-label={`Discount reason for ${row.challanNumber || monthLabel}`}
                      className="mt-2 h-9 w-full rounded-lg border border-neutral-300 bg-white px-2.5 text-xs outline-none focus-visible:border-red-500 focus-visible:ring-2 focus-visible:ring-red-500/20 dark:border-neutral-700 dark:bg-neutral-900"
                    />
                  ) : null}
                  {discountError ? (
                    <p className="mt-1 text-[11px] font-medium text-red-600">{discountError}</p>
                  ) : null}
                </div>
              ) : null}

              {components.length > 0 ? (
                <div>
                  <button
                    type="button"
                    onClick={() => onChange({ useComponents: !componentMode })}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 dark:text-blue-300"
                  >
                    <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                    {componentMode ? "Use a single amount" : "Allocate by fee type"}
                  </button>
                  {componentMode ? (
                    <div className="mt-2 space-y-1.5 rounded-lg border border-neutral-200 bg-neutral-50/70 p-2 dark:border-neutral-800 dark:bg-neutral-900/50">
                      {components.map((component) => (
                        <div
                          key={component.key}
                          className="flex items-center justify-between gap-2"
                        >
                          <span className="min-w-0 truncate text-xs text-neutral-600 dark:text-neutral-300">
                            {component.label}
                          </span>
                          <MoneyInput
                            value={Number(selection.components?.[component.key] || 0)}
                            max={componentMax(component.key)}
                            ariaLabel={`${component.label} payment for ${row.challanNumber || monthLabel}`}
                            className="w-28"
                            onChange={(value) => setComponentAmount(component.key, value)}
                          />
                        </div>
                      ))}
                      <div className="flex items-center justify-between border-t border-neutral-200 pt-1.5 dark:border-neutral-800">
                        <span className="text-xs font-medium text-neutral-600 dark:text-neutral-300">
                          Fee type total
                        </span>
                        <span className="font-mono text-sm font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                          {formatMoney(componentTotal)}
                        </span>
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="w-32 shrink-0 text-right">
          {componentMode ? (
            <div className="pt-1">
              <p className="text-[10px] uppercase tracking-wide text-neutral-400">Receiving</p>
              <p className="font-mono text-sm font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                {formatMoney(componentTotal)}
              </p>
            </div>
          ) : (
            <MoneyInput
              value={Number(selection.amountPKR || 0)}
              disabled={!checked}
              invalid={Boolean(amountError)}
              autoFocus={autoFocus}
              ariaLabel={`Payment amount for ${row.challanNumber || monthLabel}`}
              onChange={(value) => onChange({ amountPKR: value })}
            />
          )}
          {checked && !componentMode ? (
            <button
              type="button"
              onClick={() => onChange({ amountPKR: maxPayable })}
              className="mt-1 text-[11px] font-medium text-blue-700 hover:text-blue-800 dark:text-blue-300"
            >
              Pay full {formatMoney(maxPayable)}
            </button>
          ) : null}
          {amountError ? (
            <p className="mt-1 text-[11px] font-medium text-red-600">{amountError}</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
