"use client";
import { AlertTriangle, Clock, ShieldAlert } from "lucide-react";

export function SeverityBadge({ daysOverdue }: { daysOverdue: number }) {
  const days = Number(daysOverdue || 0);
  let label = "Current";
  let classes =
    "bg-neutral-100 text-neutral-600 ring-neutral-500/20 dark:bg-neutral-800 dark:text-neutral-300";
  let barColor = "bg-neutral-300 dark:bg-neutral-600";
  let Icon = Clock;

  if (days > 90) {
    label = `${days}d overdue`;
    classes =
      "bg-red-100 text-red-900 ring-red-700/30 dark:bg-red-950/80 dark:text-red-200";
    barColor = "bg-red-800";
    Icon = ShieldAlert;
  } else if (days >= 61) {
    label = `${days}d overdue`;
    classes =
      "bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-950/60 dark:text-red-300";
    barColor = "bg-red-600";
    Icon = AlertTriangle;
  } else if (days >= 31) {
    label = `${days}d overdue`;
    classes =
      "bg-orange-50 text-orange-700 ring-orange-600/20 dark:bg-orange-950/60 dark:text-orange-300";
    barColor = "bg-orange-500";
    Icon = AlertTriangle;
  } else if (days > 0) {
    label = `${days}d overdue`;
    classes =
      "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-950/60 dark:text-amber-300";
    barColor = "bg-amber-500";
    Icon = Clock;
  }

  const agingPct = days > 0 ? Math.min(100, Math.max(12, Math.round((days / 120) * 100))) : 0;

  return (
    <div className="inline-flex flex-col gap-1">
      <span
        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${classes}`}
      >
        <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span className="tabular-nums">{label}</span>
      </span>
      {days > 0 && (
        <span className="block h-1 w-full overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
          <span className={`block h-full rounded-full ${barColor}`} style={{ width: `${agingPct}%` }} />
        </span>
      )}
    </div>
  );
}

export function PaymentStatusBadge({ status }: { status: string }) {
  const s = String(status || "").toUpperCase();
  const label = s ? s.charAt(0) + s.slice(1).toLowerCase().replaceAll("_", " ") : "—";
  let classes =
    "bg-neutral-100 text-neutral-700 ring-neutral-500/20 dark:bg-neutral-800 dark:text-neutral-300";
  if (s === "OVERDUE") {
    classes = "bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-950/60 dark:text-red-300";
  } else if (s === "PARTIAL" || s === "PARTIALLY_PAID") {
    classes = "bg-blue-50 text-blue-700 ring-blue-600/20 dark:bg-blue-950/60 dark:text-blue-300";
  } else if (s === "PAID") {
    classes =
      "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300";
  } else if (s === "NOT_YET_DUE" || s === "UNPAID" || s === "PENDING") {
    classes =
      "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-950/60 dark:text-amber-300";
  }
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${classes}`}
    >
      {label}
    </span>
  );
}
