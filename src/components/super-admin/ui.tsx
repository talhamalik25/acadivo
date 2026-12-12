"use client";
import { Presence } from "@/components/Motion";
import { X } from "lucide-react";
import type { ReactNode } from "react";

export const inputCls =
  "w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-red-600/20 focus:border-red-600";
export const labelCls = "block text-xs font-semibold text-zinc-600 mb-1.5";
export const btnPrimary =
  "px-4 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-xs transition-colors";
export const btnGhost =
  "px-4 py-2 bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-semibold rounded-xl transition-colors";
export const btnDanger =
  "px-4 py-2 bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-semibold rounded-xl transition-colors";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`bg-white border border-zinc-200 rounded-2xl shadow-xs ${className}`}>{children}</section>;
}

export function CardHeader({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-100 px-5 py-4">
      <div>
        <h2 className="font-bold text-zinc-950 text-sm">{title}</h2>
        {subtitle && <p className="text-xs text-zinc-500 mt-0.5">{subtitle}</p>}
      </div>
      {actions}
    </div>
  );
}

export function Stat({ label, value, hint, tone = "default" }: { label: string; value: ReactNode; hint?: string; tone?: "default" | "good" | "warn" | "bad" }) {
  const tones = { default: "text-zinc-950", good: "text-emerald-600", warn: "text-amber-600", bad: "text-red-600" };
  return (
    <Card className="p-5">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">{label}</p>
      <p className={`mt-2 text-2xl font-black tracking-tight ${tones[tone]}`}>{value}</p>
      {hint && <p className="mt-1 text-[11px] text-zinc-400">{hint}</p>}
    </Card>
  );
}

const statusTones: Record<string, string> = {
  ACTIVE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  TRIAL: "bg-amber-50 text-amber-700 border-amber-200",
  TRIAL_EXPIRED: "bg-orange-50 text-orange-700 border-orange-200",
  PENDING_APPROVAL: "bg-sky-50 text-sky-700 border-sky-200",
  SUSPENDED: "bg-red-50 text-red-700 border-red-200",
  EXPIRED: "bg-zinc-100 text-zinc-600 border-zinc-200",
  CANCELLED: "bg-zinc-100 text-zinc-500 border-zinc-200",
  PAST_DUE: "bg-orange-50 text-orange-700 border-orange-200",
  PAID: "bg-emerald-50 text-emerald-700 border-emerald-200",
  UNPAID: "bg-amber-50 text-amber-700 border-amber-200",
  FAILED: "bg-red-50 text-red-700 border-red-200",
  DEACTIVATED: "bg-red-50 text-red-700 border-red-200",
};

export function Badge({ value, className = "" }: { value?: string | null; className?: string }) {
  const v = (value || "—").replace(/_/g, " ");
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wide border ${statusTones[value || ""] || "bg-zinc-50 text-zinc-600 border-zinc-200"} ${className}`}>
      {v}
    </span>
  );
}

export function Modal({ open, onClose, title, subtitle, children, wide = false }: { open: boolean; onClose: () => void; title: ReactNode; subtitle?: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <Presence show={open} kind="modal">
      {open && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={onClose}>
          <div className={`bg-white rounded-2xl w-full ${wide ? "max-w-3xl" : "max-w-lg"} max-h-[90vh] overflow-y-auto shadow-2xl border border-zinc-200`} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4 border-b border-zinc-100 px-6 py-4 sticky top-0 bg-white rounded-t-2xl">
              <div>
                <h3 className="text-base font-bold text-zinc-950">{title}</h3>
                {subtitle && <p className="text-xs text-zinc-500 mt-0.5">{subtitle}</p>}
              </div>
              <button onClick={onClose} className="p-1.5 text-zinc-400 hover:text-zinc-950 rounded-lg hover:bg-zinc-100" aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-6 py-5">{children}</div>
          </div>
        </div>
      )}
    </Presence>
  );
}

export function Pagination({ page, pages, total, onPage, noun = "records" }: { page: number; pages: number; total: number; onPage: (p: number) => void; noun?: string }) {
  if (pages <= 1) return <p className="px-5 py-3 text-[11px] text-zinc-400 border-t border-zinc-100">{total.toLocaleString()} {noun}</p>;
  return (
    <div className="flex items-center justify-between gap-3 border-t border-zinc-100 px-5 py-3">
      <p className="text-[11px] text-zinc-400">{total.toLocaleString()} {noun} · page {page} of {pages}</p>
      <div className="flex gap-2">
        <button disabled={page <= 1} onClick={() => onPage(page - 1)} className="px-3 py-1.5 text-xs font-semibold bg-zinc-100 hover:bg-zinc-200 disabled:opacity-40 rounded-lg">Previous</button>
        <button disabled={page >= pages} onClick={() => onPage(page + 1)} className="px-3 py-1.5 text-xs font-semibold bg-zinc-100 hover:bg-zinc-200 disabled:opacity-40 rounded-lg">Next</button>
      </div>
    </div>
  );
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="p-10 text-center">
      <p className="text-sm font-semibold text-zinc-500">{title}</p>
      {hint && <p className="text-xs text-zinc-400 mt-1">{hint}</p>}
    </div>
  );
}

export function fmtMoney(amount?: number | null) {
  return `PKR ${Number(amount || 0).toLocaleString()}`;
}

export function fmtDate(value?: string | Date | null) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export function fmtDateTime(value?: string | Date | null) {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}
