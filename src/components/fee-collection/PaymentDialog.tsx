"use client";

import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import {
  CalendarDays,
  Info,
  Loader2,
  TriangleAlert,
} from "lucide-react";
import { financeApi } from "@/lib/financeApi";
import { confirmAction } from "@/components/ConfirmationHost";
import { feeMonthLabel } from "@/lib/fee-math";
import {
  shouldPrintReceiptSlip,
  type ReceiptSlipSettings,
} from "@/lib/challan-template";
import { allocateOldestFirst } from "@/lib/fee-collection-math";
import {
  buildCollectPayload,
  defaultSelection,
  formatMoney,
  initialSelections,
  lineMaxPayable,
  newRequestId,
  PAYMENT_METHOD_LABEL,
  requiresReference,
  summarizeSelection,
  todayKey,
  validateCollection,
  type ObligationRow,
  type ObligationSelection,
  type PaymentMethod,
} from "@/lib/fee-collection-dialog";
import { StudentSummaryCard } from "./StudentSummaryCard";
import { AmountSummaryPanel } from "./AmountSummaryPanel";
import { AllocationList } from "./AllocationList";
import { PaymentMethodPicker } from "./PaymentMethodPicker";
import { ReceiptOptionRow } from "./ReceiptOptionRow";
import {
  DialogFrame,
  Field,
  MoneyInput,
  controlClass,
  primaryButton,
  secondaryButton,
} from "./ui";
import { cn } from "@/lib/utils";

export interface CollectChallanInput {
  id?: string;
  studentId: string;
  studentName: string;
  rollNo?: string;
  className?: string;
  sectionName?: string;
  fatherName?: string;
  admissionNo?: string;
  challanNo?: string;
  monthKey?: string;
}

export interface CollectedResult {
  firstChallanId: string;
  totalAmountPKR: number;
  willPrint: boolean;
  receiptNumber?: string;
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(Number.isFinite(value) ? value : 0, min), max);

const asMonthLabel = (key?: string) => {
  if (!key) return "Fee obligation";
  const label = feeMonthLabel(key);
  return label || "Fee obligation";
};

/**
 * The redesigned collect-payment experience. It owns only presentation state and
 * mirrors server rules via `fee-collection-dialog`; the authoritative record is
 * still created by `POST /finance/collect-multiple` (idempotent `requestId`,
 * tenant-scoped, receipt always recorded).
 */
export function PaymentDialog({
  challan,
  canAdjustFees,
  slipSettings,
  defaultMonthKey,
  onClose,
  onCollected,
}: {
  challan: CollectChallanInput;
  canAdjustFees: boolean;
  slipSettings: ReceiptSlipSettings | null;
  defaultMonthKey?: string;
  onClose: () => void;
  onCollected: (result: CollectedResult) => void | Promise<void>;
}) {
  const formId = useId();
  const requestIdRef = useRef("");
  const behavior = slipSettings?.behavior || "ASK";

  const [rows, setRows] = useState<ObligationRow[]>([]);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState("");
  const [reloadToken, setReloadToken] = useState(0);

  const [selections, setSelections] = useState<Record<string, ObligationSelection>>({});
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [allocationMode, setAllocationMode] = useState<"MANUAL" | "OLDEST_FIRST">("MANUAL");
  const [autoReceivedAmount, setAutoReceivedAmount] = useState(0);

  const [payMethod, setPayMethod] = useState<PaymentMethod>("Cash");
  const [paymentDate, setPaymentDate] = useState(() => todayKey());
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentRemarks, setPaymentRemarks] = useState("");
  const [printSlip, setPrintSlip] = useState(() => behavior !== "NEVER");
  const [tendered, setTendered] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [touched, setTouched] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    let live = true;
    setLoadState("loading");
    setLoadError("");
    financeApi
      .getCollectionObligations(challan.studentId)
      .then((response) => {
        if (!live) return;
        const list: ObligationRow[] = (response.data?.obligations || []).filter(
          (row: ObligationRow) => Number(row.payableAmountPKR) > 0,
        );
        setRows(list);
        setSelections(initialSelections(list));
        const defaults = list
          .filter((row) => row.monthKey === defaultMonthKey)
          .map((row) => String(row._id));
        setSelectedIds(defaults.length ? defaults : list.map((row) => String(row._id)));
        setLoadState("ready");
      })
      .catch((error: unknown) => {
        if (!live) return;
        setLoadError(
          (error as { message?: string })?.message ||
            "Unable to load outstanding fee obligations.",
        );
        setLoadState("error");
      });
    return () => {
      live = false;
    };
  }, [challan.studentId, defaultMonthKey, reloadToken]);

  const summary = useMemo(
    () => summarizeSelection(rows, selections, selectedIds),
    [rows, selections, selectedIds],
  );

  const validation = useMemo(
    () =>
      validateCollection({
        rows,
        selections,
        selectedIds,
        paymentMethod: payMethod,
        transactionReference: paymentReference,
        canAdjustFees,
      }),
    [rows, selections, selectedIds, payMethod, paymentReference, canAdjustFees],
  );

  const showErrors = touched;
  const fieldErrors = showErrors ? validation.fieldErrors : {};

  const markDirty = () => {
    setDirty(true);
    setTouched(true);
  };

  const applyChange = (id: string, patch: Partial<ObligationSelection>) => {
    markDirty();
    setSelections((current) => {
      const row = rows.find((item) => String(item._id) === id);
      const previous = current[id];
      if (!row || !previous) return current;
      const next: ObligationSelection = { ...previous, ...patch };
      if (!("amountPKR" in patch) && !next.useComponents) {
        next.amountPKR = Math.min(Number(next.amountPKR || 0), lineMaxPayable(row, next));
      }
      return { ...current, [id]: next };
    });
  };

  const toggleRow = (id: string, checked: boolean) => {
    markDirty();
    setSelectedIds((current) =>
      checked ? (current.includes(id) ? current : [...current, id]) : current.filter((value) => value !== id),
    );
  };

  const selectAll = () => {
    markDirty();
    setSelectedIds(rows.map((row) => String(row._id)));
  };

  const clearAll = () => {
    markDirty();
    setSelectedIds([]);
  };

  const payFullSelected = () => {
    markDirty();
    setSelections((current) => {
      const next = { ...current };
      for (const id of selectedIds) {
        const row = rows.find((item) => String(item._id) === id);
        const selection = next[id];
        if (!row || !selection || selection.useComponents) continue;
        next[id] = { ...selection, amountPKR: lineMaxPayable(row, selection) };
      }
      return next;
    });
  };

  const applyAutoAllocation = () => {
    markDirty();
    try {
      const selected = rows
        .filter((row) => selectedIds.includes(String(row._id)))
        .slice()
        .sort((a, b) => new Date(a.dueDate || 0).getTime() - new Date(b.dueDate || 0).getTime());
      const distributed = allocateOldestFirst(
        selected.map((row) => {
          const selection = selections[String(row._id)] || defaultSelection(row);
          const fineLimit = Number(row.fineAdjustmentLimitPKR || 0);
          const adjustedFine = clamp(selection.fineAdjustmentPKR ?? fineLimit, 0, fineLimit);
          return {
            id: String(row._id),
            outstandingPKR: Number(row.payableAmountPKR || 0),
            outstandingPrincipalPKR: Math.max(
              0,
              Number(row.principalOutstandingPKR ?? Number(row.payableAmountPKR || 0) - fineLimit),
            ),
            outstandingFinePKR: fineLimit,
            discountPKR: Math.max(0, Number(selection.discountPKR || 0)),
            fineWaiverPKR: Math.max(0, fineLimit - adjustedFine),
          };
        }),
        autoReceivedAmount,
      );
      setSelections((current) => {
        const next = { ...current };
        for (const item of distributed) {
          const row = rows.find((rowItem) => String(rowItem._id) === item.id);
          if (!row) continue;
          next[item.id] = {
            ...(next[item.id] || defaultSelection(row)),
            amountPKR: item.receivedPKR,
            useComponents: false,
          };
        }
        return next;
      });
      setAllocationMode("MANUAL");
    } catch (error: unknown) {
      setSubmitError((error as { message?: string })?.message || "Unable to allocate the payment.");
    }
  };

  const handleSubmit = async (event?: FormEvent) => {
    event?.preventDefault();
    setTouched(true);
    if (submitting || loadState !== "ready") return;
    const current = validateCollection({
      rows,
      selections,
      selectedIds,
      paymentMethod: payMethod,
      transactionReference: paymentReference,
      canAdjustFees,
    });
    if (!current.valid) {
      setSubmitError("Please review the highlighted fields before collecting.");
      return;
    }
    const payload = buildCollectPayload({
      requestId: (requestIdRef.current ||= newRequestId()),
      studentId: challan.studentId,
      paymentDate,
      remarks: paymentRemarks,
      rows,
      selections,
      selectedIds,
      paymentMethod: payMethod,
      transactionReference: paymentReference,
      canAdjustFees,
    });
    if (!payload.allocations.length) return;

    const accepted = await confirmAction(
      `Confirm collecting ${formatMoney(current.receivedPKR)} across ${payload.allocations.length} fee obligation(s) via ${PAYMENT_METHOD_LABEL[payMethod]} for ${challan.studentName}?`,
    );
    if (!accepted) return;

    setSubmitting(true);
    setSubmitError("");
    try {
      const response = await financeApi.collectMultiplePayments(payload);
      const willPrint = shouldPrintReceiptSlip(behavior, printSlip);
      const firstChallanId =
        payload.allocations.find((allocation) => allocation.amountPKR > 0)?.challanId ||
        payload.allocations[0].challanId;
      requestIdRef.current = "";
      setDirty(false);
      await onCollected({
        firstChallanId,
        totalAmountPKR: current.receivedPKR,
        willPrint,
        receiptNumber: response.data?.receiptNumber,
      });
    } catch (error: unknown) {
      setSubmitError(
        (error as { message?: string })?.message ||
          "Unable to record the payment. Nothing was saved - you can safely retry.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const change = Math.max(0, tendered - summary.receivedPKR);
  const canSubmit =
    loadState === "ready" && selectedIds.length > 0 && !submitting && validation.receivedPKR >= 0;
  const collectLabel =
    validation.receivedPKR > 0 ? `Collect ${formatMoney(validation.receivedPKR)}` : "Collect payment";

  return (
    <DialogFrame
      title="Collect fee payment"
      subtitle={
        <span className="inline-flex items-center gap-1.5">
          <span>{challan.studentName}</span>
          <span aria-hidden="true">·</span>
          <span>Roll {challan.rollNo || "—"}</span>
        </span>
      }
      onClose={onClose}
      busy={submitting}
      dirty={dirty}
      footer={
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs text-neutral-500 dark:text-neutral-400">
            <span className="font-medium text-neutral-700 dark:text-neutral-200">
              {selectedIds.length}
            </span>{" "}
            obligation{selectedIds.length === 1 ? "" : "s"} selected · Receiving{" "}
            <span className="font-mono tabular-nums font-semibold text-neutral-800 dark:text-neutral-100">
              {formatMoney(validation.receivedPKR)}
            </span>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button type="button" onClick={onClose} disabled={submitting} className={secondaryButton}>
              Cancel
            </button>
            <button
              type="submit"
              form={formId}
              disabled={!canSubmit}
              className={cn(primaryButton, "min-w-[180px]")}
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Collecting…
                </>
              ) : (
                collectLabel
              )}
            </button>
          </div>
        </div>
      }
    >
      <form
        id={formId}
        onSubmit={handleSubmit}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            void handleSubmit();
          }
        }}
        className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start"
      >
        <div className="order-2 space-y-4 lg:order-1">
          <StudentSummaryCard
            student={{
              _id: challan.studentId,
              name: challan.studentName,
            }}
            className={challan.className}
            sectionName={challan.sectionName}
            rollNo={challan.rollNo}
            guardianName={challan.fatherName}
            admissionNo={challan.admissionNo}
            challanNumber={challan.challanNo}
          />

          <AllocationList
            rows={rows}
            selections={selections}
            selectedIds={selectedIds}
            loading={loadState === "loading"}
            error={loadState === "error" ? loadError : undefined}
            allocationMode={allocationMode}
            canAdjustFees={canAdjustFees}
            fieldErrors={fieldErrors}
            autoReceivedAmount={autoReceivedAmount}
            summary={summary}
            monthLabel={asMonthLabel}
            onToggle={toggleRow}
            onSelectAll={selectAll}
            onClear={clearAll}
            onPayFullSelected={payFullSelected}
            onSelectionChange={applyChange}
            onModeChange={setAllocationMode}
            onAutoReceivedChange={setAutoReceivedAmount}
            onApplyAutoAllocation={applyAutoAllocation}
            onRetry={() => setReloadToken((token) => token + 1)}
          />

          <section
            aria-label="Payment details"
            className="space-y-3 rounded-xl border border-neutral-200 bg-white p-3.5 dark:border-neutral-800 dark:bg-neutral-900"
          >
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-50">
              Payment details
            </h3>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field
                label={
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                    Payment date
                  </span>
                }
                htmlFor={`${formId}-date`}
                hint={new Date(`${paymentDate}T00:00:00`).toLocaleDateString("en-GB", {
                  weekday: "short",
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                })}
              >
                <input
                  id={`${formId}-date`}
                  type="date"
                  required
                  value={paymentDate}
                  max={todayKey()}
                  onChange={(event) => {
                    markDirty();
                    setPaymentDate(event.target.value);
                  }}
                  className={cn(controlClass, "font-mono tabular-nums")}
                />
              </Field>

              <Field
                label="Reference"
                htmlFor={`${formId}-reference`}
                required={requiresReference(payMethod)}
                error={fieldErrors.reference}
                hint={
                  requiresReference(payMethod)
                    ? "Cheque number is required."
                    : payMethod === "Cash"
                      ? "Optional for cash payments."
                      : "Bank / transaction reference (optional)."
                }
              >
                <input
                  id={`${formId}-reference`}
                  maxLength={160}
                  value={paymentReference}
                  onChange={(event) => {
                    markDirty();
                    setPaymentReference(event.target.value);
                  }}
                  placeholder="Bank / cheque / transaction reference"
                  aria-invalid={Boolean(fieldErrors.reference) || undefined}
                  className={cn(
                    controlClass,
                    fieldErrors.reference &&
                      "border-red-400 focus-visible:border-red-500 focus-visible:ring-red-500/20",
                  )}
                />
              </Field>
            </div>

            <Field label="Payment method">
              <PaymentMethodPicker
                value={payMethod}
                onChange={(method) => {
                  markDirty();
                  setPayMethod(method);
                }}
                disabled={submitting}
              />
            </Field>

            {payMethod === "Cash" ? (
              <div className="rounded-xl border border-neutral-200 bg-neutral-50/60 p-3 dark:border-neutral-800 dark:bg-neutral-900/40">
                <div className="flex flex-wrap items-end gap-3">
                  <Field label="Amount tendered" className="w-40">
                    <MoneyInput
                      value={tendered}
                      ariaLabel="Cash amount tendered"
                      onChange={(value) => setTendered(value)}
                    />
                  </Field>
                  <div className="pb-1">
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      Change to return
                    </p>
                    <p className="font-mono text-sm font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                      {formatMoney(change)}
                    </p>
                  </div>
                </div>
                <p className="mt-2 flex items-start gap-1.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  The change helper is a counter aid only. It never changes the amount recorded.
                </p>
              </div>
            ) : null}

            <Field label="Remarks" htmlFor={`${formId}-remarks`}>
              <textarea
                id={`${formId}-remarks`}
                maxLength={500}
                rows={2}
                value={paymentRemarks}
                onChange={(event) => {
                  markDirty();
                  setPaymentRemarks(event.target.value);
                }}
                placeholder="Optional note for this payment"
                className={cn(controlClass, "h-auto min-h-[68px] py-2")}
              />
            </Field>

            <ReceiptOptionRow
              behavior={behavior}
              checked={behavior === "ALWAYS" ? true : behavior === "NEVER" ? false : printSlip}
              onChange={(value) => {
                markDirty();
                setPrintSlip(value);
              }}
            />
          </section>

          {submitError ? (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-800 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300"
            >
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {submitError}
            </p>
          ) : null}
        </div>

        <div className="order-1 lg:order-2 lg:sticky lg:top-0">
          <AmountSummaryPanel summary={summary} />
        </div>
      </form>
    </DialogFrame>
  );
}
