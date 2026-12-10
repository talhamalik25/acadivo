/**
 * Pure, dependency-free helpers that power the redesigned Expense management page.
 *
 * Everything here is synchronous and framework-free so it can be unit tested and so the
 * summary, insights and table always agree on the same numbers. No React, no fetch.
 */

export type ExpenseAttachment = {
  filename?: string;
  mime?: string;
  size?: number;
  uploadedAt?: string | Date;
} | null;

export type ExpenseRecord = {
  _id: string;
  title: string;
  category: string;
  amountPKR: number;
  expenseDate: string | Date;
  paymentMethod?: string;
  vendorName?: string;
  receiptRef?: string;
  description?: string;
  isVoided?: boolean;
  status?: string;
  voidReason?: string;
  loggedByName?: string;
  attachment?: ExpenseAttachment;
  createdAt?: string | Date;
  updatedAt?: string | Date;
};

export const EXPENSE_CATEGORIES = [
  "Water",
  "Rent",
  "Electricity",
  "Stationery",
  "Maintenance",
  "Transport",
  "Other",
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const EXPENSE_PAYMENT_METHODS = [
  "Cash",
  "Bank Transfer",
  "Cheque",
  "Online",
  "Other",
] as const;

export type ExpenseRangePreset = "TODAY" | "WEEK" | "MONTH" | "YEAR" | "CUSTOM";

export type ExpenseStatusKey = "ACTIVE" | "VOIDED";

export type ExpenseFilters = {
  search?: string;
  categories?: string[];
  paymentMethod?: string;
  status?: string;
  from?: string;
  to?: string;
};

export const PK_TZ = "Asia/Karachi";

/** School-local (Asia/Karachi) calendar key, `YYYY-MM-DD`. */
export function expenseDateKey(value: string | Date = new Date()): string {
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: PK_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

export function todayKey(now: Date = new Date()): string {
  return expenseDateKey(now);
}

/** Resolve a preset chip into a concrete `{ from, to }` inclusive date range. */
export function resolveRange(
  preset: ExpenseRangePreset,
  customFrom = "",
  customTo = "",
  now: Date = new Date(),
): { from: string; to: string } {
  const today = todayKey(now);
  if (preset === "CUSTOM") {
    const from = customFrom || today;
    const to = customTo || from;
    return from <= to ? { from, to } : { from: to, to: from };
  }
  if (preset === "TODAY") return { from: today, to: today };
  if (preset === "WEEK") {
    const d = new Date(`${today}T12:00:00+05:00`);
    const mondayOffset = (d.getUTCDay() + 6) % 7; // Monday = 0
    d.setUTCDate(d.getUTCDate() - mondayOffset);
    return { from: expenseDateKey(d), to: today };
  }
  if (preset === "MONTH") return { from: `${today.slice(0, 7)}-01`, to: today };
  return { from: `${today.slice(0, 4)}-01-01`, to: today };
}

/** The immediately preceding window of the same length, for period-over-period deltas. */
export function previousRange(from: string, to: string): { from: string; to: string } {
  if (!from || !to) return { from: "", to: "" };
  const start = new Date(`${from}T00:00:00+05:00`);
  const end = new Date(`${to}T00:00:00+05:00`);
  const days = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1);
  const prevEnd = new Date(start.getTime() - 86_400_000);
  const prevStart = new Date(prevEnd.getTime() - (days - 1) * 86_400_000);
  return { from: expenseDateKey(prevStart), to: expenseDateKey(prevEnd) };
}

export function isWithinRange(recordDate: string | Date, from: string, to: string): boolean {
  const key = expenseDateKey(recordDate);
  if (!key) return false;
  if (from && key < from) return false;
  if (to && key > to) return false;
  return true;
}

export function isActive(record: ExpenseRecord): boolean {
  return !record.isVoided && record.status !== "VOIDED";
}

export function sumExpenses(records: ExpenseRecord[]): number {
  return records.reduce((sum, item) => sum + Number(item.amountPKR || 0), 0);
}

export function activeExpenses(records: ExpenseRecord[]): ExpenseRecord[] {
  return records.filter(isActive);
}

export type TrendDirection = "up" | "down" | "flat";

export type ExpenseDelta = {
  /** Percentage change vs the previous period, or null when there is no baseline. */
  pct: number | null;
  direction: TrendDirection;
  previous: number;
  current: number;
};

export function computeDelta(current: number, previous: number): ExpenseDelta {
  if (!Number.isFinite(previous) || previous <= 0) {
    return { pct: null, direction: current > 0 ? "up" : "flat", previous, current };
  }
  const pct = ((current - previous) / previous) * 100;
  const direction: TrendDirection = pct > 0.5 ? "up" : pct < -0.5 ? "down" : "flat";
  return { pct, direction, previous, current };
}

const METHOD_BY_MATCH: Array<[RegExp, string]> = [
  [/bank|transfer|iban/i, "Bank Transfer"],
  [/cheque|check/i, "Cheque"],
  [/online|card|digital/i, "Online"],
  [/cash/i, "Cash"],
];

/** Normalise a free-text payment method to one of the known badges. */
export function normalizePaymentMethod(value?: string): string {
  const raw = String(value || "").trim();
  if (!raw) return "Other";
  const exact = EXPENSE_PAYMENT_METHODS.find((m) => m.toLowerCase() === raw.toLowerCase());
  if (exact) return exact;
  for (const [pattern, label] of METHOD_BY_MATCH) if (pattern.test(raw)) return label;
  return "Other";
}

export function filterExpenses(
  records: ExpenseRecord[],
  filters: ExpenseFilters = {},
): ExpenseRecord[] {
  const query = String(filters.search || "").trim().toLowerCase();
  const categories = filters.categories?.filter(Boolean) || [];
  const method = filters.paymentMethod && filters.paymentMethod !== "ALL" ? filters.paymentMethod : "";
  const status = filters.status && filters.status !== "ALL" ? filters.status : "";
  const { from = "", to = "" } = filters;

  return records.filter((item) => {
    if (categories.length && !categories.includes(item.category)) return false;
    if (method && normalizePaymentMethod(item.paymentMethod) !== method) return false;
    if (status === "ACTIVE" && !isActive(item)) return false;
    if (status === "VOIDED" && isActive(item)) return false;
    if ((from || to) && !isWithinRange(item.expenseDate, from, to)) return false;
    if (query) {
      const haystack = [
        item.title,
        item.vendorName,
        item.receiptRef,
        item.description,
        item.category,
        item.paymentMethod,
        item._id,
      ]
        .map((v) => String(v || "").toLowerCase())
        .join(" ");
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

export type Page<T> = { items: T[]; page: number; pageSize: number; total: number; pages: number };

export function paginate<T>(items: T[], page: number, pageSize: number): Page<T> {
  const size = Math.max(1, Math.floor(pageSize) || 1);
  const total = items.length;
  const pages = Math.max(1, Math.ceil(total / size));
  const safePage = Math.min(Math.max(1, Math.floor(page) || 1), pages);
  const start = (safePage - 1) * size;
  return { items: items.slice(start, start + size), page: safePage, pageSize: size, total, pages };
}

export type Breakdown = { label: string; value: number; color: string; count?: number };

/**
 * Categorical palette: distinguishable, AA-contrast-safe against white, and shared
 * across charts and pills so a category keeps the same colour everywhere.
 */
export const EXPENSE_CATEGORY_COLORS: Record<string, string> = {
  Rent: "#0ea5e9",
  Water: "#06b6d4",
  Electricity: "#f59e0b",
  Stationery: "#8b5cf6",
  Maintenance: "#64748b",
  Transport: "#10b981",
  Other: "#a1a1aa",
};

const FALLBACK_COLORS = ["#0ea5e9", "#8b5cf6", "#f59e0b", "#10b981", "#64748b", "#ef4444"];

export function categoryColor(category: string): string {
  if (EXPENSE_CATEGORY_COLORS[category]) return EXPENSE_CATEGORY_COLORS[category];
  let hash = 0;
  for (let i = 0; i < category.length; i += 1) hash = (hash * 31 + category.charCodeAt(i)) % 997;
  return FALLBACK_COLORS[hash % FALLBACK_COLORS.length];
}

export function categoryBreakdown(records: ExpenseRecord[]): Breakdown[] {
  const totals = new Map<string, { value: number; count: number }>();
  for (const item of records) {
    const key = item.category || "Other";
    const entry = totals.get(key) || { value: 0, count: 0 };
    entry.value += Number(item.amountPKR || 0);
    entry.count += 1;
    totals.set(key, entry);
  }
  return [...totals.entries()]
    .map(([label, { value, count }]) => ({
      label,
      value: Math.round(value * 100) / 100,
      count,
      color: categoryColor(label),
    }))
    .filter((row) => row.value > 0)
    .sort((a, b) => b.value - a.value);
}

export function paymentMethodBreakdown(records: ExpenseRecord[]): Breakdown[] {
  const totals = new Map<string, { value: number; count: number }>();
  for (const item of records) {
    const key = normalizePaymentMethod(item.paymentMethod);
    const entry = totals.get(key) || { value: 0, count: 0 };
    entry.value += Number(item.amountPKR || 0);
    entry.count += 1;
    totals.set(key, entry);
  }
  return [...totals.entries()]
    .map(([label, { value, count }]) => ({ label, value, count, color: categoryColor(label) }))
    .sort((a, b) => b.value - a.value);
}

export type VendorInsight = { name: string; total: number; count: number };

export function topVendors(records: ExpenseRecord[], limit = 5): VendorInsight[] {
  const totals = new Map<string, { total: number; count: number }>();
  for (const item of records) {
    const name = (item.vendorName || "").trim() || "Unspecified payee";
    const entry = totals.get(name) || { total: 0, count: 0 };
    entry.total += Number(item.amountPKR || 0);
    entry.count += 1;
    totals.set(name, entry);
  }
  return [...totals.entries()]
    .map(([name, { total, count }]) => ({ name, total, count }))
    .sort((a, b) => b.total - a.total)
    .slice(0, limit);
}

export type TrendBucket = { label: string; fullDate: string; value: number };

/**
 * Bucket a period into chart points. Short ranges are daily; long ranges collapse to
 * monthly so the chart never renders hundreds of unreadable bars.
 */
export function bucketTrend(records: ExpenseRecord[], from: string, to: string): TrendBucket[] {
  if (!from || !to) return [];
  const start = new Date(`${from}T00:00:00+05:00`);
  const end = new Date(`${to}T00:00:00+05:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return [];
  const days = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;

  const buckets = new Map<string, TrendBucket>();
  const monthly = days > 45;
  const keyOf = (date: Date) => (monthly ? expenseDateKey(date).slice(0, 7) : expenseDateKey(date));

  const cursor = new Date(start.getTime());
  for (let i = 0; i < days; i += 1) {
    const key = keyOf(cursor);
    if (!buckets.has(key)) {
      const label = monthly
        ? cursor.toLocaleDateString("en-US", { timeZone: PK_TZ, month: "short", year: "2-digit" })
        : cursor.toLocaleDateString("en-US", { timeZone: PK_TZ, month: "short", day: "numeric" });
      buckets.set(key, { label, fullDate: monthly ? key : expenseDateKey(cursor), value: 0 });
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  for (const item of records) {
    const raw = typeof item.expenseDate === "string" ? new Date(item.expenseDate) : item.expenseDate;
    if (Number.isNaN(raw.getTime())) continue;
    const key = keyOf(raw);
    const bucket = buckets.get(key);
    if (bucket) bucket.value += Number(item.amountPKR || 0);
  }

  return [...buckets.values()].map((b) => ({ ...b, value: Math.round(b.value * 100) / 100 }));
}

/** Compact, locale-aware money label used for chart tooltips and delta chips. */
export function formatCompactPKR(amount: number): string {
  const n = Math.abs(Number(amount) || 0);
  const sign = Number(amount) < 0 ? "-" : "";
  if (n >= 1_000_000) return `${sign}PKR ${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M`;
  if (n >= 1_000) return `${sign}PKR ${(n / 1_000).toFixed(n >= 100_000 ? 0 : 1)}K`;
  return `${sign}PKR ${Math.round(n)}`;
}
