import { calculateFeeAllocation } from "./fee-collection-math";

/**
 * Pure helpers for the "Collect Fee Payment" dialog.
 *
 * This module contains no React and no network code so it can be unit-tested
 * directly. It only mirrors (never replaces) the server-side rules in
 * `CollectMultiplePaymentSchema` and `FinanceService.collectMultiplePayments`:
 * the server stays the single source of truth for what is recorded.
 */

export type PaymentMethod = "Cash" | "Bank Transfer" | "Online" | "Cheque" | "Other";

/** Upper bound mirroring the schema guard; anything larger is rejected before submit. */
export const MAX_COLLECTION_AMOUNT = 100_000_000;

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  Cash: "Cash",
  "Bank Transfer": "Bank transfer",
  Online: "Online",
  Cheque: "Cheque",
  Other: "Other",
};

/** Cheque instruments must carry a number in the existing workflow. */
export function requiresReference(method: PaymentMethod): boolean {
  return method === "Cheque";
}

export interface ObligationComponent {
  key: string;
  label: string;
  originalAmountPKR?: number;
  availableAmountPKR?: number;
  feeComponentId?: string;
  componentType?: "LAB_FEE" | "ANNUAL_CHARGE" | "OTHER";
  billingFrequency?: string;
}

export interface ObligationRow {
  _id: string;
  challanNumber?: string;
  monthKey?: string;
  dueDate?: string;
  status?: string;
  feeStructureTitle?: string;
  payableAmountPKR: number;
  principalOutstandingPKR?: number;
  fineAdjustmentLimitPKR?: number;
  previouslyPaidPKR?: number;
  componentAllocationAvailable?: boolean;
  components?: ObligationComponent[];
}

export interface ObligationSelection {
  amountPKR: number;
  discountPKR: number;
  discountReason: string;
  /** Adjusted (post-waiver) late fine; defaults to the outstanding fine limit. */
  fineAdjustmentPKR: number;
  fineReason: string;
  useComponents: boolean;
  components: Record<string, number>;
}

export interface CollectionSummary {
  outstandingPKR: number;
  discountPKR: number;
  fineWaiverPKR: number;
  collectiblePKR: number;
  receivedPKR: number;
  remainingPKR: number;
}

export interface CollectionPayloadAllocation {
  challanId: string;
  amountPKR: number;
  discountPKR?: number;
  discountReason?: string;
  adjustedLateFinePKR?: number;
  fineAdjustmentReason?: string;
  components?: Array<{
    key: string;
    label: string;
    amountPKR: number;
    feeComponentId?: string;
    componentType?: "LAB_FEE" | "ANNUAL_CHARGE" | "OTHER";
    billingFrequency?: string;
  }>;
}

export interface CollectionPayload {
  requestId: string;
  studentId: string;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  transactionReference?: string;
  remarks?: string;
  allocations: CollectionPayloadAllocation[];
}

const round = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(Number.isFinite(value) ? value : 0, min), max);

/** "PKR 3,500" — no decimals for whole amounts, two decimals otherwise. */
export function formatMoney(value: number): string {
  const n = Number(value || 0);
  const hasDecimals = Math.abs(n % 1) > 0.001;
  return `PKR ${n.toLocaleString("en-PK", {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

/** "3,500.00" — used inside amount inputs and tabular figures. */
export function formatMoneyExact(value: number): string {
  return Number(value || 0).toLocaleString("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Live-formats a free-typed amount: keeps digits and a single decimal point,
 * groups the integer part with thousands separators and caps decimals at two.
 * Never returns a negative value.
 */
export function sanitizeAmountInput(raw: string): string {
  const cleaned = String(raw ?? "").replace(/,/g, "").replace(/[^\d.]/g, "");
  const [intPart = "", ...rest] = cleaned.split(".");
  const hasDecimal = rest.length > 0;
  const decimals = rest.join("").slice(0, 2);
  const trimmedInt = intPart.replace(/^0+(?=\d)/, "");
  const grouped = trimmedInt.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  if (!hasDecimal) return grouped;
  return `${grouped || "0"}.${decimals}`;
}

/** Parses a formatted amount string back to a finite number (0 when invalid). */
export function parseAmount(raw: string): number {
  const n = Number(String(raw ?? "").replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : 0;
}

export function initialsFromName(name?: string): string {
  return String(name || "Student")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] || "")
    .join("")
    .toUpperCase();
}

/** Shortens a long challan id for display; full value stays available on hover. */
export function shortChallan(value?: string, max = 16): string {
  const text = String(value || "").trim();
  if (!text) return "—";
  if (text.length <= max) return text;
  return `${text.slice(0, max - 5)}…${text.slice(-4)}`;
}

export function todayKey(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());
}

export function newRequestId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "00000000-0000-4000-8000-000000000000";
}

export function defaultSelection(row: ObligationRow): ObligationSelection {
  return {
    amountPKR: Number(row.payableAmountPKR || 0),
    discountPKR: 0,
    discountReason: "",
    fineAdjustmentPKR: Number(row.fineAdjustmentLimitPKR || 0),
    fineReason: "",
    useComponents: false,
    components: {},
  };
}

export function initialSelections(rows: ObligationRow[]): Record<string, ObligationSelection> {
  return Object.fromEntries(rows.map((row) => [String(row._id), defaultSelection(row)]));
}

/** The value a single obligation line contributes as "received now". */
export function lineReceived(row: ObligationRow, selection?: ObligationSelection): number {
  const selected = selection || defaultSelection(row);
  if (selected.useComponents) {
    return round(Object.values(selected.components || {}).reduce((sum, value) => sum + Number(value || 0), 0));
  }
  return round(Math.max(0, Number(selected.amountPKR || 0)));
}

/** Max amount payable for a line after discounts and fine waivers. */
export function lineMaxPayable(row: ObligationRow, selection?: ObligationSelection): number {
  const selected = selection || defaultSelection(row);
  const outstanding = Number(row.payableAmountPKR || 0);
  const fineLimit = Number(row.fineAdjustmentLimitPKR || 0);
  const adjustedFine = clamp(selected.fineAdjustmentPKR ?? fineLimit, 0, fineLimit);
  const waiver = Math.max(0, fineLimit - adjustedFine);
  const discount = clamp(selected.discountPKR || 0, 0, Math.max(0, Number(row.principalOutstandingPKR || outstanding - fineLimit)));
  return round(Math.max(0, outstanding - waiver - discount));
}

/**
 * Aggregates selected obligations into the summary figures shown in the dialog.
 * Mirrors the workspace's previous inline math exactly (including the
 * "received is capped at collectible" rule) so displayed numbers do not drift.
 */
export function summarizeSelection(
  rows: ObligationRow[],
  selections: Record<string, ObligationSelection>,
  selectedIds: string[],
): CollectionSummary {
  return rows
    .filter((row) => selectedIds.includes(String(row._id)))
    .reduce<CollectionSummary>((totals, row) => {
      const id = String(row._id);
      const selection = selections[id] || defaultSelection(row);
      const outstanding = Number(row.payableAmountPKR || 0);
      const fine = Number(row.fineAdjustmentLimitPKR || 0);
      const principal = Math.max(0, Number(row.principalOutstandingPKR ?? outstanding - fine));
      const adjustedFine = clamp(selection.fineAdjustmentPKR ?? fine, 0, fine);
      const waiver = Math.max(0, fine - adjustedFine);
      const discount = Math.min(principal, Math.max(0, Number(selection.discountPKR || 0)));
      const received = lineReceived(row, selection);
      try {
        const allocation = calculateFeeAllocation({
          outstandingPKR: outstanding,
          outstandingPrincipalPKR: principal,
          outstandingFinePKR: fine,
          discountPKR: discount,
          fineWaiverPKR: waiver,
          receivedPKR: Math.min(received, Math.max(0, outstanding - discount - waiver)),
        });
        return {
          outstandingPKR: round(totals.outstandingPKR + outstanding),
          discountPKR: round(totals.discountPKR + discount),
          fineWaiverPKR: round(totals.fineWaiverPKR + waiver),
          collectiblePKR: round(totals.collectiblePKR + allocation.totalCollectiblePKR),
          receivedPKR: round(totals.receivedPKR + Math.min(received, allocation.totalCollectiblePKR)),
          remainingPKR: round(totals.remainingPKR + Math.max(0, allocation.totalCollectiblePKR - received)),
        };
      } catch {
        return { ...totals, outstandingPKR: round(totals.outstandingPKR + outstanding) };
      }
    }, { outstandingPKR: 0, discountPKR: 0, fineWaiverPKR: 0, collectiblePKR: 0, receivedPKR: 0, remainingPKR: 0 });
}

export interface CollectionValidationInput {
  rows: ObligationRow[];
  selections: Record<string, ObligationSelection>;
  selectedIds: string[];
  paymentMethod: PaymentMethod;
  transactionReference?: string;
  canAdjustFees: boolean;
}

export interface CollectionValidation {
  valid: boolean;
  errors: string[];
  /** Keyed by control id, e.g. `amount:<challanId>`, so the UI can render inline. */
  fieldErrors: Record<string, string>;
  receivedPKR: number;
}

/** Client-side, non-authoritative validation. The server re-checks everything. */
export function validateCollection(input: CollectionValidationInput): CollectionValidation {
  const { rows, selections, selectedIds, paymentMethod, transactionReference, canAdjustFees } = input;
  const fieldErrors: Record<string, string> = {};
  const errors: string[] = [];

  if (selectedIds.length === 0) {
    fieldErrors.selection = "Select at least one fee obligation to collect.";
    errors.push(fieldErrors.selection);
  }

  let receivedPKR = 0;
  let hasAdjustment = false;

  for (const row of rows) {
    const id = String(row._id);
    if (!selectedIds.includes(id)) continue;
    const selection = selections[id] || defaultSelection(row);
    const label = row.challanNumber || id;
    const fineLimit = Number(row.fineAdjustmentLimitPKR || 0);
    const adjustedFine = clamp(selection.fineAdjustmentPKR ?? fineLimit, 0, fineLimit);
    const discount = Math.max(0, Number(selection.discountPKR || 0));
    const received = lineReceived(row, selection);
    receivedPKR = round(receivedPKR + received);

    if (!Number.isFinite(received) || received < 0) {
      fieldErrors[`amount:${id}`] = "Enter a valid non-negative amount.";
      errors.push(fieldErrors[`amount:${id}`]);
    } else if (received > MAX_COLLECTION_AMOUNT) {
      fieldErrors[`amount:${id}`] = "Amount is unrealistically large. Please verify.";
      errors.push(fieldErrors[`amount:${id}`]);
    }

    const discountPrincipal = Math.max(0, Number(row.principalOutstandingPKR ?? Number(row.payableAmountPKR || 0) - fineLimit));
    if (discount > 0) {
      hasAdjustment = true;
      if (!canAdjustFees) {
        fieldErrors[`discount:${id}`] = "A fees.update permission is required to apply a discount.";
        errors.push(fieldErrors[`discount:${id}`]);
      } else if (!selection.discountReason?.trim()) {
        fieldErrors[`discount:${id}`] = "Add a reason for the discount.";
        errors.push(fieldErrors[`discount:${id}`]);
      } else if (discount > discountPrincipal + 0.001) {
        fieldErrors[`discount:${id}`] = `Discount cannot exceed the outstanding principal of ${formatMoney(discountPrincipal)}.`;
        errors.push(fieldErrors[`discount:${id}`]);
      }
    }

    if (adjustedFine < fineLimit - 0.001) {
      hasAdjustment = true;
      if (!canAdjustFees) {
        fieldErrors[`fine:${id}`] = "A fees.update permission is required to adjust a late fine.";
        errors.push(fieldErrors[`fine:${id}`]);
      } else if (!selection.fineReason?.trim()) {
        fieldErrors[`fine:${id}`] = "Add a reason for the late fine adjustment.";
        errors.push(fieldErrors[`fine:${id}`]);
      }
    }

    const allowed = lineMaxPayable(row, selection);
    if (received > allowed + 0.01) {
      fieldErrors[`amount:${id}`] = `Amount for ${label} exceeds the remaining balance of ${formatMoney(allowed)}.`;
      errors.push(fieldErrors[`amount:${id}`]);
    }
  }

  if (selectedIds.length > 0 && receivedPKR <= 0 && !hasAdjustment) {
    fieldErrors.selection = fieldErrors.selection || "Enter the amount received or record an authorised adjustment.";
    errors.push(fieldErrors.selection);
  }

  if (requiresReference(paymentMethod) && !String(transactionReference || "").trim()) {
    fieldErrors.reference = "A cheque number is required for cheque payments.";
    errors.push(fieldErrors.reference);
  }

  return { valid: errors.length === 0, errors, fieldErrors, receivedPKR };
}

export interface BuildCollectionPayloadInput extends CollectionValidationInput {
  requestId: string;
  studentId: string;
  paymentDate: string;
  remarks?: string;
}

/**
 * Builds the exact request body accepted by `CollectMultiplePaymentSchema`.
 * Selected rows with no payment and no adjustment are dropped, matching the
 * existing submit behaviour. The receipt itself is always created server-side,
 * independent of the "Print receipt slip" toggle.
 */
export function buildCollectPayload(input: BuildCollectionPayloadInput): CollectionPayload {
  const { rows, selections, selectedIds, paymentMethod, transactionReference, remarks } = input;
  const allocations: CollectionPayloadAllocation[] = [];

  for (const row of rows) {
    const id = String(row._id);
    if (!selectedIds.includes(id)) continue;
    const selection = selections[id] || defaultSelection(row);
    const fineLimit = Number(row.fineAdjustmentLimitPKR || 0);
    const adjustedFine = clamp(selection.fineAdjustmentPKR ?? fineLimit, 0, fineLimit);
    const discount = Math.max(0, Number(selection.discountPKR || 0));

    const components = selection.useComponents
      ? (row.components || [])
          .map((component) => ({
            key: component.key,
            label: component.label,
            amountPKR: round(Math.max(0, Number(selection.components?.[component.key] || 0))),
            ...(component.feeComponentId ? { feeComponentId: component.feeComponentId } : {}),
            ...(component.componentType ? { componentType: component.componentType } : {}),
            ...(component.billingFrequency ? { billingFrequency: component.billingFrequency } : {}),
          }))
          .filter((component) => component.amountPKR > 0)
      : undefined;

    const amountPKR = components?.length
      ? round(components.reduce((sum, component) => sum + component.amountPKR, 0))
      : selection.useComponents
        ? 0
        : round(Math.max(0, Number(selection.amountPKR || 0)));

    const waivedFine = adjustedFine < fineLimit - 0.001;
    if (amountPKR <= 0 && discount <= 0 && !waivedFine) continue;

    allocations.push({
      challanId: id,
      amountPKR,
      ...(components?.length ? { components } : {}),
      ...(waivedFine ? { adjustedLateFinePKR: adjustedFine, fineAdjustmentReason: selection.fineReason?.trim() || "" } : {}),
      ...(discount > 0 ? { discountPKR: discount, discountReason: selection.discountReason?.trim() || "" } : {}),
    });
  }

  return {
    requestId: input.requestId,
    studentId: input.studentId,
    paymentDate: input.paymentDate,
    paymentMethod,
    ...(String(transactionReference || "").trim() ? { transactionReference: String(transactionReference).trim() } : {}),
    ...(String(remarks || "").trim() ? { remarks: String(remarks).trim() } : {}),
    allocations,
  };
}
