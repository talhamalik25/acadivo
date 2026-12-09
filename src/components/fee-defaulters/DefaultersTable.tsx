"use client";
import { useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Phone,
  RotateCcw,
  UsersRound,
} from "lucide-react";
import { FINANCE_TOKENS, formatPKRCard, formatPKRTable } from "@/components/finance-overview/tokens";
import { PaymentStatusBadge, SeverityBadge } from "./SeverityBadge";
import { RowActionsMenu } from "./RowActionsMenu";

function initials(name: string) {
  return (
    String(name || "?")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || "")
      .join("") || "?"
  );
}

export function DefaultersTable({
  rows,
  categoryGrouped,
  summary,
  pagination,
  limit,
  hasActiveFilters,
  onPageChange,
  onLimitChange,
  onResetFilters,
  onDetails,
  onDownloadStatement,
  collectBasePath,
}: {
  rows: any[];
  categoryGrouped: boolean;
  summary: Record<string, any>;
  pagination: { total: number; page: number; pages: number };
  limit: number;
  hasActiveFilters: boolean;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
  onResetFilters: () => void;
  onDetails: (row: any) => void;
  onDownloadStatement: (studentId: string) => void;
  collectBasePath: string;
}) {
  const [compact, setCompact] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  if (!rows.length) {
    return (
      <div className={`${FINANCE_TOKENS.card} p-10 text-center`}>
        <div className="mx-auto flex max-w-sm flex-col items-center gap-2.5">
          <span
            className={`inline-flex h-12 w-12 items-center justify-center rounded-full ${
              hasActiveFilters
                ? "bg-neutral-100 text-neutral-400 dark:bg-neutral-800"
                : "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
            }`}
          >
            {hasActiveFilters ? (
              <UsersRound className="h-5 w-5" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            )}
          </span>
          <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            {hasActiveFilters ? "No defaulters match these filters" : "All fees are cleared"}
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            {hasActiveFilters
              ? "Try broadening your search, date, or overdue filters."
              : "Zero-balance and fully paid challans are excluded from this report."}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className={`mt-1 inline-flex h-8 items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 text-xs font-medium text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 ${FINANCE_TOKENS.focusRing}`}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset filters
            </button>
          )}
        </div>
      </div>
    );
  }

  const pageSubtotal = rows.reduce((sum, r) => sum + Number(r.totalOutstanding || 0), 0);
  const grandTotal = Number(summary.totalOutstanding || pageSubtotal);
  const cellPad = compact ? "py-2" : "py-3";

  const groups = categoryGrouped
    ? [...new Set(rows.map((row) => row.classCategoryName || "Uncategorized"))]
        .sort((a, b) =>
          a === "Uncategorized" ? 1 : b === "Uncategorized" ? -1 : a.localeCompare(b),
        )
        .map((category) => {
          const categoryRows = rows.filter(
            (row) => (row.classCategoryName || "Uncategorized") === category,
          );
          return {
            category,
            rows: categoryRows,
            total: categoryRows.reduce((sum, row) => sum + Number(row.totalOutstanding || 0), 0),
          };
        })
    : [{ category: "All defaulters", rows, total: pageSubtotal }];

  const renderDesktopTable = (groupRows: any[]) => (
    <div className="hidden overflow-x-auto md:block">
      <table className="w-full min-w-[1180px] border-collapse text-left text-xs">
        <thead className="sticky top-0 z-20 border-b border-neutral-200 bg-neutral-50/95 backdrop-blur dark:border-neutral-800 dark:bg-neutral-900/95">
          <tr>
            <th className="sticky left-0 top-0 z-30 w-[220px] min-w-[220px] whitespace-nowrap bg-neutral-50 px-3.5 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500 shadow-[4px_0_8px_-4px_rgba(0,0,0,0.06)] dark:bg-neutral-900">
              Student
            </th>
            <th className="whitespace-nowrap px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
              Class · Sec · Roll
            </th>
            <th className="whitespace-nowrap px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
              Guardian
            </th>
            <th className="whitespace-nowrap px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
              Session
            </th>
            <th className="whitespace-nowrap px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
              Months
            </th>
            <th className="whitespace-nowrap px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
              Oldest due
            </th>
            <th className="whitespace-nowrap px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
              Aging
            </th>
            <th className="whitespace-nowrap px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
              Original
            </th>
            <th className="whitespace-nowrap px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
              Late fine
            </th>
            <th className="whitespace-nowrap px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
              Status
            </th>
            <th className="sticky right-[136px] top-0 z-30 w-[132px] min-w-[132px] whitespace-nowrap bg-neutral-50 px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-neutral-500 shadow-[-4px_0_8px_-4px_rgba(0,0,0,0.06)] dark:bg-neutral-900">
              Outstanding
            </th>
            <th className="sticky right-0 top-0 z-30 w-[136px] min-w-[136px] whitespace-nowrap bg-neutral-50 px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:bg-neutral-900">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-200/80 dark:divide-neutral-800">
          {groupRows.map((r: any) => {
            const classRoll = [
              r.className || "—",
              r.sectionName || null,
              r.rollNumber ? `#${r.rollNumber}` : null,
            ]
              .filter(Boolean)
              .join(" · ");
            const outFmt = formatPKRCard(Number(r.totalOutstanding || 0));
            return (
              <tr
                key={r.studentId}
                className="group bg-white transition-colors hover:bg-neutral-50/90 dark:bg-neutral-900 dark:hover:bg-neutral-800/60 motion-reduce:transition-none"
              >
                <td
                  className={`sticky left-0 z-10 w-[220px] min-w-[220px] bg-white px-3.5 ${cellPad} shadow-[4px_0_8px_-4px_rgba(0,0,0,0.06)] group-hover:bg-neutral-50/90 dark:bg-neutral-900 dark:group-hover:bg-neutral-800/60`}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-neutral-100 text-[11px] font-semibold text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300"
                    >
                      {initials(r.studentName)}
                    </span>
                    <div className="min-w-0">
                      <div
                        className="truncate text-xs font-semibold text-neutral-900 dark:text-neutral-100"
                        title={r.studentName}
                      >
                        {r.studentName}
                      </div>
                      <div className="truncate text-[11px] text-neutral-500 dark:text-neutral-400">
                        {r.permanentStudentId || r.admissionNumber || "—"}
                      </div>
                    </div>
                  </div>
                </td>
                <td className={`whitespace-nowrap px-3 ${cellPad}`}>
                  <span className="inline-flex rounded-md bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                    {classRoll}
                  </span>
                </td>
                <td className={`px-3 ${cellPad}`}>
                  <div className="max-w-[160px] truncate text-neutral-800 dark:text-neutral-200" title={r.guardianName || ""}>
                    {r.guardianName || "—"}
                  </div>
                  {r.guardianContact && (
                    <a
                      href={`tel:${r.guardianContact}`}
                      className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200"
                    >
                      <Phone className="h-3 w-3" aria-hidden="true" />
                      <span>{r.guardianContact}</span>
                    </a>
                  )}
                </td>
                <td className={`whitespace-nowrap px-3 ${cellPad} text-neutral-600 dark:text-neutral-300`}>
                  {r.academicSession || "—"}
                </td>
                <td className={`whitespace-nowrap px-3 ${cellPad}`}>
                  <div className="inline-flex items-center gap-1">
                    <span className="rounded bg-neutral-100 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                      {r.pendingMonths}p
                    </span>
                    {Number(r.overdueMonths || 0) > 0 && (
                      <span className="rounded bg-red-50 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-red-700 dark:bg-red-950/60 dark:text-red-300">
                        {r.overdueMonths}o
                      </span>
                    )}
                  </div>
                </td>
                <td className={`whitespace-nowrap px-3 ${cellPad} tabular-nums text-neutral-600 dark:text-neutral-300`}>
                  {r.oldestDueDate ? new Date(r.oldestDueDate).toLocaleDateString() : "—"}
                </td>
                <td className={`whitespace-nowrap px-3 ${cellPad}`}>
                  <SeverityBadge daysOverdue={r.daysOverdue} />
                </td>
                <td className={`whitespace-nowrap px-3 ${cellPad} text-right tabular-nums text-neutral-700 dark:text-neutral-300`}>
                  {formatPKRTable(r.originalOutstanding)}
                </td>
                <td className={`whitespace-nowrap px-3 ${cellPad} text-right tabular-nums text-amber-700 dark:text-amber-400`}>
                  {formatPKRTable(r.applicableLateFine)}
                </td>
                <td className={`whitespace-nowrap px-3 ${cellPad}`}>
                  <PaymentStatusBadge status={r.paymentStatus} />
                </td>
                <td
                  title={outFmt.full}
                  className={`sticky right-[136px] z-10 w-[132px] min-w-[132px] whitespace-nowrap bg-white px-3 ${cellPad} text-right text-xs font-semibold tabular-nums text-neutral-900 shadow-[-4px_0_8px_-4px_rgba(0,0,0,0.06)] group-hover:bg-neutral-50/90 dark:bg-neutral-900 dark:text-neutral-50 dark:group-hover:bg-neutral-800/60`}
                >
                  {formatPKRTable(r.totalOutstanding)}
                </td>
                <td
                  className={`sticky right-0 z-10 w-[136px] min-w-[136px] whitespace-nowrap bg-white px-3 ${cellPad} text-right group-hover:bg-neutral-50/90 dark:bg-neutral-900 dark:group-hover:bg-neutral-800/60`}
                >
                  <RowActionsMenu
                    studentId={r.studentId}
                    collectHref={`${collectBasePath}?studentId=${r.studentId}`}
                    onDetails={() => onDetails(r)}
                    onDownloadStatement={onDownloadStatement}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  const renderMobileCards = (groupRows: any[]) => (
    <div className="divide-y divide-neutral-200/80 md:hidden dark:divide-neutral-800">
      {groupRows.map((r: any) => (
        <div key={r.studentId} className="space-y-2.5 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                {r.studentName}
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {r.className}{r.sectionName ? ` · ${r.sectionName}` : ""} · #{r.rollNumber || "—"}
              </p>
            </div>
            <strong className="shrink-0 text-sm font-semibold tabular-nums text-red-600 dark:text-red-400">
              {formatPKRTable(r.totalOutstanding)}
            </strong>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <SeverityBadge daysOverdue={r.daysOverdue} />
              <PaymentStatusBadge status={r.paymentStatus} />
            </div>
            <RowActionsMenu
              studentId={r.studentId}
              collectHref={`${collectBasePath}?studentId=${r.studentId}`}
              onDetails={() => onDetails(r)}
              onDownloadStatement={onDownloadStatement}
            />
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Table Top Meta + Density Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400">
        <span>
          {categoryGrouped
            ? "Grouped by recorded class category · Page subtotals reflect rows on this page."
            : `${pagination.total} matching students`}
        </span>
        <div className="inline-flex items-center rounded-lg border border-neutral-200 bg-neutral-100/80 p-0.5 dark:border-neutral-700 dark:bg-neutral-800">
          <button
            type="button"
            onClick={() => setCompact(false)}
            aria-pressed={!compact}
            className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
              !compact
                ? "bg-white text-neutral-900 shadow-2xs dark:bg-neutral-900 dark:text-neutral-100"
                : "text-neutral-600 dark:text-neutral-400"
            }`}
          >
            Comfortable
          </button>
          <button
            type="button"
            onClick={() => setCompact(true)}
            aria-pressed={compact}
            className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
              compact
                ? "bg-white text-neutral-900 shadow-2xs dark:bg-neutral-900 dark:text-neutral-100"
                : "text-neutral-600 dark:text-neutral-400"
            }`}
          >
            Compact
          </button>
        </div>
      </div>

      {/* Grouped or Flat Sections */}
      {groups.map((group) => {
        const isCollapsed = collapsedGroups[group.category] === true;
        return (
          <section
            key={group.category}
            className={`${FINANCE_TOKENS.card} overflow-hidden`}
          >
            {categoryGrouped && (
              <button
                type="button"
                aria-expanded={!isCollapsed}
                onClick={() =>
                  setCollapsedGroups((prev) => ({
                    ...prev,
                    [group.category]: !prev[group.category],
                  }))
                }
                className="flex w-full items-center justify-between gap-3 border-b border-neutral-200/80 bg-neutral-50/70 px-4 py-3 text-left transition-colors hover:bg-neutral-100/70 dark:border-neutral-800 dark:bg-neutral-800/40 dark:hover:bg-neutral-800"
              >
                <div className="flex items-center gap-2">
                  {isCollapsed ? (
                    <ChevronRight className="h-4 w-4 text-neutral-400" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-neutral-400" aria-hidden="true" />
                  )}
                  <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                    {group.category}
                  </h2>
                  <span className="rounded-full bg-neutral-200/70 px-2 py-0.5 text-[11px] font-medium tabular-nums text-neutral-700 dark:bg-neutral-700 dark:text-neutral-200">
                    {group.rows.length} on this page
                  </span>
                </div>
                <span className="text-xs font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                  Subtotal: {formatPKRTable(group.total)}
                </span>
              </button>
            )}
            {!isCollapsed && (
              <>
                {renderDesktopTable(group.rows)}
                {renderMobileCards(group.rows)}
              </>
            )}
          </section>
        );
      })}

      {/* Pagination + Totals Footer */}
      <footer
        className={`${FINANCE_TOKENS.card} flex flex-wrap items-center justify-between gap-4 px-4 py-3 text-xs`}
      >
        <div className="flex flex-wrap items-center gap-4">
          <span className="text-neutral-500 dark:text-neutral-400">
            This page subtotal:{" "}
            <strong className="font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
              {formatPKRTable(pageSubtotal)}
            </strong>
          </span>
          <span className="text-neutral-500 dark:text-neutral-400">
            Grand total outstanding (all filtered pages):{" "}
            <strong className="font-semibold tabular-nums text-red-600 dark:text-red-400">
              {formatPKRTable(grandTotal)}
            </strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-1.5 text-neutral-500 dark:text-neutral-400">
            <span>Rows:</span>
            <select
              value={limit}
              onChange={(e) => onLimitChange(Number(e.target.value))}
              aria-label="Rows per page"
              className={`h-8 rounded-lg border border-neutral-300 bg-white px-2 text-xs text-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 ${FINANCE_TOKENS.focusRing}`}
            >
              {[25, 50, 100].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>

          <span className="tabular-nums text-neutral-500 dark:text-neutral-400">
            {pagination.total} students · Page {pagination.page} of {Math.max(1, pagination.pages)}
          </span>

          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={pagination.page <= 1}
              onClick={() => onPageChange(pagination.page - 1)}
              className={`inline-flex h-8 items-center justify-center rounded-lg border border-neutral-300 bg-white px-3 text-xs font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-40 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 ${FINANCE_TOKENS.focusRing}`}
            >
              Previous
            </button>
            <button
              type="button"
              disabled={pagination.page >= pagination.pages}
              onClick={() => onPageChange(pagination.page + 1)}
              className={`inline-flex h-8 items-center justify-center rounded-lg border border-neutral-300 bg-white px-3 text-xs font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-40 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 ${FINANCE_TOKENS.focusRing}`}
            >
              Next
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
