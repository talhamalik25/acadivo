"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  CalendarDays,
  ChevronDown,
  Download,
  FilePlus2,
  FileSpreadsheet,
  Info,
  Printer,
} from "lucide-react";
import { FINANCE_TOKENS } from "@/components/finance-overview/tokens";

export function DefaultersHeader({
  asOf,
  generateHref,
  onDownload,
  onPrint,
}: {
  asOf: string;
  generateHref?: string;
  onDownload: (format: "pdf" | "xlsx") => void;
  onPrint: () => void;
}) {
  const [exportOpen, setExportOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  return (
    <header className="print:hidden flex flex-wrap items-end justify-between gap-4 border-b border-neutral-200/80 pb-5 dark:border-neutral-800">
      <div>
        <div className="flex items-center gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-red-600 dark:text-red-400">
            Finance · Fee records
          </p>
          <span className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-0.5 text-[11px] font-medium text-neutral-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
            <CalendarDays className="h-3 w-3 text-neutral-400" aria-hidden="true" />
            As of {asOf}
          </span>
        </div>
        <div className="mt-1.5 flex items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-50 sm:text-[26px]">
            Fee defaulters
          </h1>
          <div className="relative">
            <button
              type="button"
              onClick={() => setInfoOpen((v) => !v)}
              aria-label="About fee defaulter calculations"
              aria-expanded={infoOpen}
              className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-200 ${FINANCE_TOKENS.focusRing}`}
            >
              <Info className="h-4 w-4" aria-hidden="true" />
            </button>
            {infoOpen && (
              <div
                role="dialog"
                aria-label="Calculation note"
                className="absolute left-0 top-full z-30 mt-2 w-80 rounded-xl border border-neutral-200 bg-white p-3.5 text-xs leading-relaxed text-neutral-600 shadow-lg dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300"
              >
                Outstanding balances are calculated from saved non-voided challans, evaluated as of the selected school-local date (Asia/Karachi). Current dues are tracked separately from overdue balances.
              </div>
            )}
          </div>
        </div>
        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
          Track unpaid balances, overdue aging, and collection follow-ups.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        {generateHref && (
          <Link
            href={generateHref}
            className={`inline-flex h-9 items-center gap-2 rounded-lg bg-red-600 px-4 text-sm font-semibold text-white shadow-2xs transition-colors hover:bg-red-700 ${FINANCE_TOKENS.focusRing}`}
          >
            <FilePlus2 className="h-4 w-4" aria-hidden="true" />
            <span>Generate fees</span>
          </Link>
        )}
        <div ref={exportRef} className="relative">
          <button
            type="button"
            onClick={() => setExportOpen((v) => !v)}
            aria-expanded={exportOpen}
            aria-haspopup="menu"
            className={`inline-flex h-9 items-center gap-2 rounded-lg border border-neutral-300 bg-white px-3.5 text-sm font-medium text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800 ${FINANCE_TOKENS.focusRing}`}
          >
            <span>Export</span>
            <ChevronDown className="h-3.5 w-3.5 text-neutral-400" aria-hidden="true" />
          </button>
          {exportOpen && (
            <div
              role="menu"
              className="absolute right-0 top-full z-30 mt-1.5 w-48 rounded-xl border border-neutral-200 bg-white p-1.5 shadow-lg dark:border-neutral-700 dark:bg-neutral-900"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setExportOpen(false);
                  onPrint();
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-50 dark:text-neutral-200 dark:hover:bg-neutral-800"
              >
                <Printer className="h-3.5 w-3.5 text-neutral-500" aria-hidden="true" />
                Print Report
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setExportOpen(false);
                  onDownload("xlsx");
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-50 dark:text-neutral-200 dark:hover:bg-neutral-800"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                Export Excel (.xlsx)
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setExportOpen(false);
                  onDownload("pdf");
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-50 dark:text-neutral-200 dark:hover:bg-neutral-800"
              >
                <Download className="h-3.5 w-3.5 text-neutral-500" aria-hidden="true" />
                Download PDF
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => onDownload("pdf")}
          className={`inline-flex h-9 items-center gap-2 rounded-lg bg-red-600 px-4 text-sm font-semibold text-white shadow-2xs transition-colors hover:bg-red-700 ${FINANCE_TOKENS.focusRing}`}
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>Download PDF</span>
        </button>
      </div>
    </header>
  );
}
