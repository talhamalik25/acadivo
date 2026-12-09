"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Banknote,
  Check,
  Copy,
  CreditCard,
  Globe,
  Landmark,
  ReceiptText,
  Search,
} from "lucide-react";
import {
  FINANCE_TOKENS,
  formatFriendlyDate,
  formatPKRTable,
  truncateReceiptId,
} from "./tokens";

function MethodBadge({ method }: { method: string }) {
  const m = String(method || "Cash").trim();
  const lower = m.toLowerCase();
  let Icon = Banknote;
  let style =
    "bg-neutral-100 text-neutral-700 ring-neutral-500/20 dark:bg-neutral-800 dark:text-neutral-300";
  if (lower.includes("bank") || lower.includes("transfer")) {
    Icon = Landmark;
    style = "bg-blue-50 text-blue-700 ring-blue-600/20 dark:bg-blue-950/60 dark:text-blue-300";
  } else if (lower.includes("online") || lower.includes("jazz") || lower.includes("easy")) {
    Icon = Globe;
    style = "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300";
  } else if (lower.includes("card") || lower.includes("pos")) {
    Icon = CreditCard;
    style = "bg-purple-50 text-purple-700 ring-purple-600/20 dark:bg-purple-950/60 dark:text-purple-300";
  }
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${style}`}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{m}</span>
    </span>
  );
}

function initials(name: string) {
  return String(name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("") || "?";
}

export function ReceiptsTable({
  receipts,
  viewAllHref,
  collectHref,
}: {
  receipts: any[];
  viewAllHref: string;
  collectHref: string;
}) {
  const [query, setQuery] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? receipts.filter((item) =>
          [item.receiptNumber, item.studentName, item.rollNumber, item.className, item.paymentMethod]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
            .includes(q),
        )
      : receipts;
    return list.slice(0, 10);
  }, [receipts, query]);

  const copyReceipt = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1500);
    } catch {
      // Clipboard may be unavailable in non-HTTPS contexts
    }
  };

  return (
    <section className={`${FINANCE_TOKENS.card} overflow-hidden`}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200/80 px-5 py-4 dark:border-neutral-800">
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-neutral-900 dark:text-neutral-50">
            Recent payment receipts
          </h2>
          <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
            Latest verified fee payments recorded in this period
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {receipts.length > 0 && (
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter receipts…"
                aria-label="Filter recent receipts"
                className={`h-8 w-44 rounded-lg border border-neutral-200 bg-neutral-50 pl-8 pr-2.5 text-xs text-neutral-900 placeholder:text-neutral-400 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100 ${FINANCE_TOKENS.focusRing}`}
              />
            </div>
          )}
          <Link
            href={viewAllHref}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40 ${FINANCE_TOKENS.focusRing}`}
          >
            <span>View all receipts</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {!receipts.length ? (
        <div className="flex flex-col items-center justify-center gap-2.5 px-6 py-12 text-center">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-neutral-100 text-neutral-400 dark:bg-neutral-800">
            <ReceiptText className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            No payment receipts in this period
          </p>
          <p className="max-w-sm text-xs text-neutral-500 dark:text-neutral-400">
            Receipts appear automatically after recording a student fee payment.
          </p>
          <Link
            href={collectHref}
            className={`mt-1 inline-flex h-9 items-center gap-1.5 rounded-lg bg-red-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-red-700 ${FINANCE_TOKENS.focusRing}`}
          >
            Collect payment
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      ) : !filtered.length ? (
        <div className="px-6 py-10 text-center text-xs text-neutral-500 dark:text-neutral-400">
          No receipts match &ldquo;{query}&rdquo;.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left text-sm">
            <thead className="sticky top-0 z-10 border-b border-neutral-200 bg-neutral-50/95 backdrop-blur dark:border-neutral-800 dark:bg-neutral-900/95">
              <tr>
                <th className="whitespace-nowrap px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  Receipt
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  Student
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  Class
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  Date
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  Method
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  Amount
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200/80 dark:divide-neutral-800">
              {filtered.map((item) => {
                const dateInfo = formatFriendlyDate(item.paidAt);
                const recNo = String(item.receiptNumber || "");
                const copied = copiedId === String(item._id);
                return (
                  <tr
                    key={item._id}
                    className="transition-colors hover:bg-neutral-50/80 dark:hover:bg-neutral-800/40 motion-reduce:transition-none"
                  >
                    <td className="whitespace-nowrap px-4 py-3">
                      <button
                        type="button"
                        onClick={() => void copyReceipt(String(item._id), recNo)}
                        title={copied ? "Copied!" : `Copy ${recNo}`}
                        aria-label={`Copy receipt number ${recNo}`}
                        className={`inline-flex items-center gap-1.5 rounded-md bg-neutral-100 px-2 py-1 font-mono text-xs font-medium text-neutral-800 transition-colors hover:bg-neutral-200/70 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700 ${FINANCE_TOKENS.focusRing}`}
                      >
                        <span>{truncateReceiptId(recNo)}</span>
                        {copied ? (
                          <Check className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3 w-3 text-neutral-400" aria-hidden="true" />
                        )}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          aria-hidden="true"
                          className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-neutral-100 text-xs font-semibold text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300"
                        >
                          {initials(item.studentName)}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-neutral-900 dark:text-neutral-100">
                            {item.studentName || "—"}
                          </div>
                          {item.rollNumber && (
                            <div className="text-xs text-neutral-500 dark:text-neutral-400">
                              Roll {item.rollNumber}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="inline-flex rounded-md bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                        {item.className || "—"}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-neutral-600 dark:text-neutral-300">
                      <span title={dateInfo.full}>{dateInfo.label}</span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <MethodBadge method={item.paymentMethod} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                      {formatPKRTable(item.amountPKR)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
