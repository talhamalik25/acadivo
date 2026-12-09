"use client";
import Link from "next/link";
import { BadgeDollarSign, Download, Eye } from "lucide-react";
import { FINANCE_TOKENS } from "@/components/finance-overview/tokens";

export function RowActionsMenu({
  studentId,
  collectHref,
  onDetails,
  onDownloadStatement,
}: {
  studentId: string;
  collectHref: string;
  onDetails: () => void;
  onDownloadStatement: (studentId: string) => void;
}) {
  return (
    <div className="inline-flex items-center justify-end gap-1">
      <button
        type="button"
        onClick={onDetails}
        title="View details & follow-ups"
        aria-label="View details"
        className={`inline-flex h-7 items-center gap-1 rounded-md border border-neutral-300 bg-white px-2 text-xs font-medium text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800 ${FINANCE_TOKENS.focusRing}`}
      >
        <Eye className="h-3.5 w-3.5 text-neutral-500" aria-hidden="true" />
        <span>Details</span>
      </button>
      <Link
        href={collectHref}
        title="Collect payment"
        aria-label="Collect payment"
        className={`inline-flex h-7 w-7 items-center justify-center rounded-md border border-neutral-200 bg-white text-neutral-600 opacity-0 transition-opacity hover:border-neutral-300 hover:bg-neutral-50 hover:text-neutral-900 group-hover:opacity-100 group-focus-within:opacity-100 max-md:opacity-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 ${FINANCE_TOKENS.focusRing}`}
      >
        <BadgeDollarSign className="h-3.5 w-3.5" aria-hidden="true" />
      </Link>
      <button
        type="button"
        onClick={() => onDownloadStatement(studentId)}
        title="Download statement PDF"
        aria-label="Download statement PDF"
        className={`inline-flex h-7 w-7 items-center justify-center rounded-md border border-neutral-200 bg-white text-neutral-600 opacity-0 transition-opacity hover:border-neutral-300 hover:bg-neutral-50 hover:text-neutral-900 group-hover:opacity-100 group-focus-within:opacity-100 max-md:opacity-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 ${FINANCE_TOKENS.focusRing}`}
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
