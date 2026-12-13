"use client";
import { useCallback, useEffect, useState } from "react";
import { apiFetch, privateFile } from "@/lib/api";
import { schoolAdminApi } from "@/lib/schoolAdminApi";
import { financeApi } from "@/lib/financeApi";
import { useAuth } from "@/lib/auth-context";
import { ChevronDown, RotateCcw, TriangleAlert, UsersRound } from "lucide-react";
import { DefaultersHeader } from "@/components/fee-defaulters/DefaultersHeader";
import { SeverityHero } from "@/components/fee-defaulters/SeverityHero";
import { FilterToolbar } from "@/components/fee-defaulters/FilterToolbar";
import { AdvancedFiltersDrawer } from "@/components/fee-defaulters/AdvancedFiltersDrawer";
import { PaymentStatusBadge } from "@/components/fee-defaulters/SeverityBadge";
import { FINANCE_TOKENS } from "@/components/finance-overview/tokens";

const pkr = (v: number) =>
  Number(v || 0).toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const todayPK = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
const control =
  "h-10 w-full min-w-0 rounded-lg border border-neutral-300 bg-white px-3 font-sans text-sm font-normal text-neutral-900 placeholder:text-neutral-400 transition-colors hover:border-neutral-400 focus-visible:border-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 disabled:bg-neutral-50 disabled:text-neutral-500 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 motion-reduce:transition-none";
const textareaControl =
  "w-full min-w-0 rounded-lg border border-neutral-300 bg-white px-3 py-2 font-sans text-sm font-normal text-neutral-900 placeholder:text-neutral-400 transition-colors hover:border-neutral-400 focus-visible:border-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 motion-reduce:transition-none";

type Defaulter = any;

export default function FeeDefaultersWorkspace({
  categoryGrouped = false,
}: {
  categoryGrouped?: boolean;
}) {
  const { user } = useAuth();
  const collectBasePath = user?.school?.slug
    ? `/${user.school.slug}/finance/collection`
    : "/finance/collection";
  const generateBasePath = user?.school?.slug
    ? `/${user.school.slug}/${user.userType === "SCHOOL_ADMIN" ? "admin" : "finance"}`
    : user?.userType === "SCHOOL_ADMIN"
      ? "/school-admin"
      : "/finance";
  const generateHref = user?.permissions?.includes("fees.update")
    ? `${generateBasePath}${user.userType === "SCHOOL_ADMIN" ? "/finance" : ""}/generate`
    : undefined;
  const [filters, setFilters] = useState<any>({
    asOf: todayPK(),
    status: "ALL",
    page: 1,
    limit: 25,
    sort: "HIGHEST",
  });
  const [data, setData] = useState<any>(null);
  const [printRows, setPrintRows] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [selected, setSelected] = useState<Defaulter | null>(null);
  const [ledger, setLedger] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [followUp, setFollowUp] = useState({
    note: "",
    status: "CONTACTED",
    nextFollowUpDate: "",
  });
  const [advancedOpen, setAdvancedOpen] = useState(false);

  useEffect(() => {
    void Promise.allSettled([
      financeApi.getClasses().then((r) => setClasses(r.data || [])),
      schoolAdminApi.getAcademicSessions().then((r) => setSessions(r.data || [])),
      schoolAdminApi
        .getClassCategories({ status: "ACTIVE" })
        .then((r) => setCategories(r.data || [])),
      user?.permissions?.includes("organization.manage")
        ? apiFetch("/organization/branches").then((r) => setBranches(r.data || []))
        : Promise.resolve(),
    ]);
  }, [user?.id, user?.permissions]);

  useEffect(() => {
    if (!filters.classId) {
      setSections([]);
      return;
    }
    schoolAdminApi
      .getSections(filters.classId)
      .then((r) => setSections(r.data || []))
      .catch(() => setSections([]));
  }, [filters.classId]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== "" && value !== "ALL")
          params.set(key, String(value));
      });
      const response = await apiFetch(`/finance/defaulters?${params.toString()}`);
      setData(response.data);
      setSelected((prev: Defaulter | null) =>
        prev
          ? (response.data.rows || []).find((r: any) => r.studentId === prev.studentId) || prev
          : null,
      );
    } catch (e: any) {
      setError(e.message || "Unable to load fee defaulters.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    void load();
  }, [load]);

  const set = (key: string, value: any) => {
    setPrintRows([]);
    setFilters((v: any) => ({ ...v, [key]: value, page: 1 }));
  };

  const resetAllFilters = () => {
    setPrintRows([]);
    setFilters({
      asOf: todayPK(),
      status: "ALL",
      page: 1,
      limit: filters.limit || 25,
      sort: "HIGHEST",
    });
  };

  const openStudent = async (row: Defaulter) => {
    setSelected(row);
    setLedger(null);
    try {
      const response = await financeApi.getStudentLedger(row.studentId);
      setLedger(response.data);
    } catch {
      setLedger(null);
    }
  };

  const download = async (format: "pdf" | "xlsx", studentId?: string) => {
    try {
      const params = new URLSearchParams();
      Object.entries({
        ...filters,
        page: undefined,
        limit: undefined,
        ...(studentId ? { studentId } : {}),
      }).forEach(([k, v]) => {
        if (v !== undefined && v !== "" && v !== "ALL") params.set(k, String(v));
      });
      const blob = await privateFile(
        `/finance/defaulters/export?${params.toString()}&format=${format}`,
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `fee-defaulters-${filters.asOf}${studentId ? "-student" : ""}.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      setError(e.message || "Unable to export fee defaulters.");
    }
  };

  const printReport = async () => {
    setError("");
    setLoading(true);
    try {
      const query = new URLSearchParams();
      Object.entries({ ...filters, page: 1, limit: 100 }).forEach(([k, v]) => {
        if (v !== undefined && v !== "" && v !== "ALL") query.set(k, String(v));
      });
      const first = (await apiFetch(`/finance/defaulters?${query}`)).data;
      if (first.pagination.total > 5000)
        throw new Error("Print supports up to 5,000 students. Narrow the filters first.");
      const rows = [...first.rows];
      for (let page = 2; page <= first.pagination.pages; page++) {
        query.set("page", String(page));
        rows.push(...(await apiFetch(`/finance/defaulters?${query}`)).data.rows);
      }
      if (!rows.length) throw new Error("There are no matching defaulter records to print.");
      setPrintRows(rows);
      requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
    } catch (e: any) {
      setError(e.message || "Unable to prepare the print report.");
    } finally {
      setLoading(false);
    }
  };

  const saveFollowUp = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected || !followUp.note.trim() || saving) return;
    setSaving(true);
    setError("");
    try {
      await apiFetch(`/finance/defaulters/${selected.studentId}/follow-ups`, {
        method: "POST",
        body: JSON.stringify({
          ...followUp,
          contactDate: new Date().toISOString(),
          nextFollowUpDate: followUp.nextFollowUpDate || undefined,
        }),
      });
      setFollowUp({ note: "", status: "CONTACTED", nextFollowUpDate: "" });
      setNotice("Follow-up recorded.");
      await load();
      const refreshed = await apiFetch(
        `/finance/defaulters?${new URLSearchParams({
          ...filters,
          studentId: selected.studentId,
          page: "1",
          limit: "1",
        } as any)}`,
      );
      if (refreshed.data.rows?.[0]) setSelected(refreshed.data.rows[0]);
    } catch (e: any) {
      setError(e.message || "Unable to save follow-up.");
    } finally {
      setSaving(false);
    }
  };

  const summary = data?.summary || {};
  const presets: Array<[string, string]> = [
    ["All outstanding", "ALL"],
    ["Overdue only", "OVERDUE"],
    ["1 month overdue", "1_MONTH"],
    ["2+ months overdue", "2_PLUS"],
    ["3+ months overdue", "3_PLUS"],
    ["Partially paid", "PARTIAL"],
    ["Highest outstanding", "HIGHEST"],
  ];

  const advancedCount = [
    Boolean(filters.month),
    Boolean(filters.from),
    Boolean(filters.to),
    Boolean(filters.pendingMonths && filters.pendingMonths !== "ALL"),
    Boolean(filters.minOverdueDays),
    filters.minAmount !== undefined && filters.minAmount !== "",
    filters.maxAmount !== undefined && filters.maxAmount !== "",
    Boolean(filters.sort && filters.sort !== "HIGHEST"),
  ].filter(Boolean).length;

  const hasActiveFilters =
    Boolean(filters.search) ||
    filters.status !== "ALL" ||
    Boolean(filters.branchId) ||
    Boolean(filters.academicSession) ||
    Boolean(filters.classCategory) ||
    Boolean(filters.classId) ||
    Boolean(filters.sectionId) ||
    advancedCount > 0;

  return (
    <div
      id="fee-defaulters-workspace"
      className={`w-full space-y-5 pb-12 font-sans text-neutral-900 dark:text-neutral-100 ${
        categoryGrouped ? "category-grouped" : ""
      }`}
    >
      <DefaultersHeader
        asOf={filters.asOf}
        generateHref={generateHref}
        onDownload={(format) => void download(format)}
        onPrint={() => void printReport()}
      />

      {error && (
        <div
          role="alert"
          className="print:hidden flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
        >
          <div className="flex items-center gap-2.5">
            <TriangleAlert className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-800 dark:bg-neutral-900 dark:text-red-300 ${FINANCE_TOKENS.focusRing}`}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {notice && (
        <p
          role="status"
          className="print:hidden rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          {notice}
        </p>
      )}

      {loading && !data ? (
        <div className="space-y-4" role="status" aria-label="Calculating outstanding balances">
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="h-36 animate-pulse rounded-2xl border border-neutral-200 bg-white lg:col-span-5 dark:border-neutral-800 dark:bg-neutral-900" />
            <div className="grid gap-4 sm:grid-cols-3 lg:col-span-7">
              <div className="h-36 animate-pulse rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900" />
              <div className="h-36 animate-pulse rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900" />
              <div className="h-36 animate-pulse rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900" />
            </div>
          </div>
          <div className="h-28 animate-pulse rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900" />
          <div className="h-72 animate-pulse rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900" />
        </div>
      ) : (
        <>
          <SeverityHero summary={summary} />

          <FilterToolbar
            filters={filters}
            onSet={set}
            onReset={resetAllFilters}
            todayValue={todayPK()}
            presets={presets}
            branches={branches}
            sessions={sessions}
            categories={categories}
            classes={classes}
            sections={sections}
            advancedCount={advancedCount}
            onOpenAdvanced={() => setAdvancedOpen(true)}
          />

          {categoryGrouped ? (
            <GroupedFeeDefaultersList
              rows={data?.rows || []}
              onDetails={openStudent}
              summary={summary}
            />
          ) : data?.rows?.length ? (
            <div className="rounded-xl border border-neutral-200 bg-white shadow-xs dark:border-neutral-800 dark:bg-neutral-900">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1450px] border-collapse text-left font-sans text-sm">
                  <thead className="border-b border-neutral-200 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-900">
                    <tr>
                      {["Student", "Student ID", "Category", "Class / Section", "Roll", "Guardian", "Session", "Last payment", "Months", "Oldest due"].map((v) => (
                        <th key={v} className="whitespace-nowrap px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                          {v}
                        </th>
                      ))}
                      {["Days overdue", "Original outstanding", "Late fine", "Total outstanding"].map((v) => (
                        <th key={v} className="whitespace-nowrap px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                          {v}
                        </th>
                      ))}
                      <th className="whitespace-nowrap px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                        Status
                      </th>
                      <th className="whitespace-nowrap px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                    {data.rows.map((r: Defaulter) => (
                      <tr key={r.studentId} className="bg-white transition-colors hover:bg-neutral-50 dark:bg-neutral-900 dark:hover:bg-neutral-800/50 motion-reduce:transition-none">
                        <td className="whitespace-nowrap px-3 py-3 font-semibold text-neutral-900 dark:text-neutral-100">{r.studentName}</td>
                        <td className="whitespace-nowrap px-3 py-3 text-neutral-700 dark:text-neutral-300">{r.permanentStudentId || r.admissionNumber || "—"}</td>
                        <td className="whitespace-nowrap px-3 py-3 text-neutral-700 dark:text-neutral-300">{r.classCategoryName || "—"}</td>
                        <td className="whitespace-nowrap px-3 py-3">
                          <span className="inline-flex rounded bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                            {r.className}{r.sectionName ? ` · ${r.sectionName}` : ""}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-neutral-700 dark:text-neutral-300">{r.rollNumber || "—"}</td>
                        <td className="px-3 py-3 text-neutral-700 dark:text-neutral-300">
                          <div className="whitespace-nowrap">{r.guardianName || "—"}</div>
                          {r.guardianContact && <span className="block whitespace-nowrap text-xs text-neutral-500">{r.guardianContact}</span>}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-neutral-700 dark:text-neutral-300">{r.academicSession || "—"}</td>
                        <td className="whitespace-nowrap px-3 py-3 tabular-nums text-neutral-600 dark:text-neutral-400">{r.lastPaymentDate ? new Date(r.lastPaymentDate).toLocaleDateString() : "—"}</td>
                        <td className="whitespace-nowrap px-3 py-3 text-neutral-700 dark:text-neutral-300">{r.pendingMonths} pending / {r.overdueMonths} overdue</td>
                        <td className="whitespace-nowrap px-3 py-3 tabular-nums text-neutral-600 dark:text-neutral-400">{r.oldestDueDate ? new Date(r.oldestDueDate).toLocaleDateString() : "—"}</td>
                        <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-neutral-700 dark:text-neutral-300">{r.daysOverdue}</td>
                        <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-neutral-800 dark:text-neutral-200">PKR {pkr(r.originalOutstanding)}</td>
                        <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-amber-700 dark:text-amber-400">PKR {pkr(r.applicableLateFine)}</td>
                        <td className="whitespace-nowrap px-3 py-3 text-right font-semibold tabular-nums text-red-600 dark:text-red-400">PKR {pkr(r.totalOutstanding)}</td>
                        <td className="whitespace-nowrap px-3 py-3">
                          <PaymentStatusBadge status={r.paymentStatus} />
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => void openStudent(r)}
                            className="inline-flex h-8 items-center justify-center rounded-lg border border-neutral-300 bg-white px-2.5 text-xs font-medium text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 motion-reduce:transition-none"
                          >
                            Details
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 px-4 py-3 text-sm text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
                <span className="text-xs text-neutral-500">
                  {data.pagination.total} students · Page {data.pagination.page} of {Math.max(1, data.pagination.pages)}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={filters.page <= 1}
                    onClick={() => setFilters((v: any) => ({ ...v, page: filters.page - 1 }))}
                    className="inline-flex h-8 items-center justify-center rounded-lg border border-neutral-300 bg-white px-3 text-xs font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-40 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={filters.page >= data.pagination.pages}
                    onClick={() => setFilters((v: any) => ({ ...v, page: filters.page + 1 }))}
                    className="inline-flex h-8 items-center justify-center rounded-lg border border-neutral-300 bg-white px-3 text-xs font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-40 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200"
                  >
                    Next
                  </button>
                </div>
              </footer>
            </div>
          ) : (
            <div className="rounded-xl border border-neutral-200 bg-white p-10 text-center shadow-xs dark:border-neutral-800 dark:bg-neutral-900">
              <div className="mx-auto flex max-w-sm flex-col items-center gap-2">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-neutral-100 text-neutral-400 dark:bg-neutral-800">
                  <UsersRound className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                  No students have outstanding fees
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Zero-balance and fully paid challans are excluded.
                </p>
              </div>
            </div>
          )}
        </>
      )}

      <AdvancedFiltersDrawer
        open={advancedOpen}
        filters={filters}
        onSet={set}
        onReset={resetAllFilters}
        onClose={() => setAdvancedOpen(false)}
      />

      {/* Detail Drawer */}
      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${selected.studentName} outstanding statement`}
          className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSelected(null);
          }}
        >
          <aside className="h-full w-full max-w-2xl overflow-y-auto rounded-l-2xl bg-white p-5 shadow-2xl dark:bg-neutral-900">
            <header className="flex items-start justify-between gap-3 border-b border-neutral-200 pb-4 dark:border-neutral-800">
              <div>
                <h2 className="text-xl font-semibold text-neutral-900 dark:text-neutral-50">
                  {selected.studentName}
                </h2>
                <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                  {selected.className}
                  {selected.sectionName ? ` · ${selected.sectionName}` : ""} · {selected.rollNumber}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close details"
                onClick={() => setSelected(null)}
                className={`inline-flex h-9 items-center justify-center rounded-lg border border-neutral-300 bg-white px-3 text-sm font-medium text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 ${FINANCE_TOKENS.focusRing}`}
              >
                Close
              </button>
            </header>

            <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-sm dark:border-neutral-800 dark:bg-neutral-800/50">
              <span className="text-neutral-600 dark:text-neutral-400">Current structure</span>
              <strong className="font-semibold text-neutral-900 dark:text-neutral-100">
                {selected.feeStructureTitle || "Student assignment"}
              </strong>
              <span className="text-neutral-600 dark:text-neutral-400">Total outstanding</span>
              <strong className="font-semibold tabular-nums text-red-600 dark:text-red-400">
                PKR {pkr(selected.totalOutstanding)}
              </strong>
              <span className="text-neutral-600 dark:text-neutral-400">Original balance</span>
              <strong className="font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                PKR {pkr(selected.originalOutstanding)}
              </strong>
              <span className="text-neutral-600 dark:text-neutral-400">Applicable late fines</span>
              <strong className="font-semibold tabular-nums text-amber-700 dark:text-amber-400">
                PKR {pkr(selected.applicableLateFine)}
              </strong>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <a
                href={`${collectBasePath}?studentId=${selected.studentId}`}
                className={`inline-flex h-9 items-center justify-center rounded-lg bg-red-600 px-3.5 text-sm font-semibold text-white hover:bg-red-700 ${FINANCE_TOKENS.focusRing}`}
              >
                Open fee collection
              </a>
              <button
                type="button"
                onClick={() => void download("pdf", selected.studentId)}
                className={`inline-flex h-9 items-center justify-center rounded-lg border border-neutral-300 bg-white px-3.5 text-sm font-medium text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 ${FINANCE_TOKENS.focusRing}`}
              >
                Print outstanding statement
              </button>
            </div>

            <h3 className="mt-6 text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              Month-wise challans
            </h3>
            <div className="mt-2 space-y-2">
              {selected.challans.map((c: any) => (
                <article
                  key={c._id}
                  className="rounded-xl border border-neutral-200 p-3 text-sm dark:border-neutral-800"
                >
                  <div className="flex justify-between gap-2">
                    <strong className="font-semibold text-neutral-900 dark:text-neutral-100">
                      {c.month} · {c.challanNumber}
                    </strong>
                    <span className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
                      {c.isOverdue ? `${c.daysOverdue} days overdue` : "Not yet due"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                    Due {new Date(c.dueDate).toLocaleDateString()} · {c.status}
                    {c.lateFineWaived || c.lateFineWaivedAt ? " · Fine waived" : ""}
                  </p>
                  <div className="mt-2 grid grid-cols-3 gap-2 text-xs tabular-nums text-neutral-700 dark:text-neutral-300">
                    <span>Outstanding PKR {pkr(c.remainingAmountPKR)}</span>
                    <span>Fine PKR {pkr(c.lateFinePKR)}</span>
                    <span>Payable PKR {pkr(c.currentPayablePKR)}</span>
                  </div>
                  <p className="mt-1 text-xs tabular-nums text-neutral-500 dark:text-neutral-400">
                    Paid PKR {pkr(c.paidAmountPKR)} · Discount/concession PKR{" "}
                    {pkr(c.feeBreakdown?.discount)}
                  </p>
                </article>
              ))}
            </div>

            <h3 className="mt-6 text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              Payment history
            </h3>
            {ledger?.payments?.length ? (
              <div className="mt-2 space-y-2">
                {ledger.payments.map((p: any) => (
                  <p
                    key={p._id}
                    className="rounded-xl border border-neutral-200 p-2.5 text-sm tabular-nums text-neutral-700 dark:border-neutral-800 dark:text-neutral-300"
                  >
                    {new Date(p.paidAt).toLocaleDateString()} · PKR {pkr(p.amountPKR)} ·{" "}
                    {p.paymentMethod} · {p.receiptNumber}
                  </p>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
                No recorded payments for these challans.
              </p>
            )}

            <h3 className="mt-6 text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              Follow-up history
            </h3>
            {selected.followUps?.length ? (
              selected.followUps.map((f: any) => (
                <article
                  key={f._id}
                  className="mt-2 rounded-xl border border-neutral-200 p-3 text-sm dark:border-neutral-800"
                >
                  <p className="text-neutral-800 dark:text-neutral-200">
                    {new Date(f.contactDate).toLocaleString()} ·{" "}
                    <strong className="font-semibold">{f.status}</strong> · {f.createdByName}
                  </p>
                  <p className="mt-1 text-neutral-700 dark:text-neutral-300">{f.note}</p>
                  {f.nextFollowUpDate && (
                    <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                      Next follow-up: {new Date(f.nextFollowUpDate).toLocaleDateString()}
                    </p>
                  )}
                </article>
              ))
            ) : (
              <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
                No follow-ups recorded.
              </p>
            )}

            <form
              onSubmit={saveFollowUp}
              className="mt-5 space-y-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-800/40"
            >
              <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                Record a follow-up
              </h3>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
                  Status
                </span>
                <div className="relative">
                  <select
                    className={`${control} appearance-none pr-8`}
                    value={followUp.status}
                    onChange={(e) => setFollowUp({ ...followUp, status: e.target.value })}
                  >
                    {["CONTACTED", "PROMISED", "FOLLOW_UP", "OPEN", "RESOLVED"].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
                    aria-hidden="true"
                  />
                </div>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
                  Note
                </span>
                <textarea
                  required
                  maxLength={2000}
                  className={textareaControl}
                  rows={3}
                  value={followUp.note}
                  onChange={(e) => setFollowUp({ ...followUp, note: e.target.value })}
                  placeholder="Record the contact outcome or next agreed action"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
                  Next follow-up date
                </span>
                <input
                  type="date"
                  className={control}
                  value={followUp.nextFollowUpDate}
                  onChange={(e) =>
                    setFollowUp({ ...followUp, nextFollowUpDate: e.target.value })
                  }
                />
              </label>
              <button
                type="submit"
                disabled={saving}
                className={`inline-flex h-9 items-center justify-center rounded-lg bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50 ${FINANCE_TOKENS.focusRing}`}
              >
                {saving ? "Saving…" : "Save follow-up"}
              </button>
            </form>
          </aside>
        </div>
      )}

      {/* Print Views (preserved verbatim) */}
      {printRows.length > 0 && (
        <div id="fee-defaulters-print" className="hidden print:block">
          <h1>Acadivo · Fee Defaulters Report</h1>
          <p>
            As of {filters.asOf} · Asia/Karachi · Outstanding is unpaid balance; overdue is past
            due date.
          </p>
          <p>
            Students: {printRows.length} · Total outstanding: PKR{" "}
            {pkr(printRows.reduce((n, r) => n + Number(r.totalOutstanding || 0), 0))}
          </p>
          <table>
            <thead>
              <tr>
                {[
                  "Student Name",
                  "Student ID",
                  "Class Category",
                  "Class",
                  "Section",
                  "Roll Number",
                  "Guardian Name",
                  "Pending Fee Months",
                  "Oldest Due Date",
                  "Days Overdue",
                  "Original Outstanding (PKR)",
                  "Applicable Late Fines (PKR)",
                  "Total Outstanding (PKR)",
                  "Last Payment Date",
                  "Payment Status",
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {printRows.map((r: any) => (
                <tr key={r.studentId}>
                  <td>{r.studentName}</td>
                  <td>{r.permanentStudentId || ""}</td>
                  <td>{r.classCategoryName}</td>
                  <td>{r.className}</td>
                  <td>{r.sectionName}</td>
                  <td>{r.rollNumber}</td>
                  <td>{r.guardianName}</td>
                  <td>{r.pendingMonths}</td>
                  <td>{r.oldestDueDate ? new Date(r.oldestDueDate).toLocaleDateString() : ""}</td>
                  <td>{r.daysOverdue}</td>
                  <td>{pkr(r.originalOutstanding)}</td>
                  <td>{pkr(r.applicableLateFine)}</td>
                  <td>{pkr(r.totalOutstanding)}</td>
                  <td>
                    {r.lastPaymentDate ? new Date(r.lastPaymentDate).toLocaleDateString() : ""}
                  </td>
                  <td>{r.paymentStatus}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {categoryGrouped && printRows.length > 0 && (
        <DefaulterPrintGroups rows={printRows} asOf={filters.asOf} />
      )}
      <style jsx global>{`@media print { body * { visibility: hidden !important; } #fee-defaulters-print, #fee-defaulters-print * { visibility: visible !important; } #fee-defaulters-workspace.category-grouped #fee-defaulters-print { display: none !important; visibility: hidden !important; } #fee-defaulters-print { display: block !important; position: absolute; inset: 0; padding: 10mm; color: #111; background: #fff; font: 8pt Arial, sans-serif; } #fee-defaulters-print h1 { font-size: 16pt; margin-bottom: 4mm; } #fee-defaulters-print p { margin: 2mm 0; } #fee-defaulters-print table { width: 100%; border-collapse: collapse; } #fee-defaulters-print th, #fee-defaulters-print td { border: 1px solid #555; padding: 3px; overflow-wrap: anywhere; } #fee-defaulters-print thead { display: table-header-group; } #fee-defaulters-print tr { break-inside: avoid; } #fee-defaulters-grouped-print, #fee-defaulters-grouped-print * { visibility: visible !important; } #fee-defaulters-grouped-print { display: block !important; position: absolute; inset: 0; padding: 10mm; color: #111; background: #fff; font: 8pt Arial, sans-serif; } #fee-defaulters-grouped-print h2 { font-size: 16pt; } #fee-defaulters-grouped-print h3 { margin-top: 5mm; font-size: 11pt; break-after: avoid; } #fee-defaulters-grouped-print table { width: 100%; border-collapse: collapse; } #fee-defaulters-grouped-print th, #fee-defaulters-grouped-print td { border: 1px solid #555; padding: 3px; overflow-wrap: anywhere; } #fee-defaulters-grouped-print thead { display: table-header-group; } #fee-defaulters-grouped-print tr { break-inside: avoid; } @page { size: A4 landscape; margin: 8mm; } }`}</style>
    </div>
  );
}

function GroupedFeeDefaultersList({
  rows,
  onDetails,
  summary,
}: {
  rows: any[];
  onDetails: (row: any) => void;
  summary: any;
}) {
  const groups = [
    ...new Set(rows.map((row) => row.classCategoryName || "Uncategorized")),
  ]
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
        total: categoryRows.reduce(
          (sum, row) => sum + Number(row.totalOutstanding || 0),
          0,
        ),
      };
    });

  if (!rows.length) {
    return (
      <div className="rounded-xl border border-neutral-200 bg-white p-10 text-center shadow-xs dark:border-neutral-800 dark:bg-neutral-900">
        <div className="mx-auto flex max-w-sm flex-col items-center gap-2">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-neutral-100 text-neutral-400 dark:bg-neutral-800">
            <UsersRound className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            No students have outstanding fees
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Zero-balance and fully paid challans are excluded.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-4">
      <div className="rounded-xl border border-neutral-200 bg-white px-4 py-3 text-xs text-neutral-600 shadow-xs dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-400">
        Grouped by the student&apos;s recorded class category. Rows and category subtotals reflect
        this page; the grand outstanding total reflects all filtered pages.
      </div>
      {groups.map((group) => (
        <section
          key={group.category}
          className="min-w-0 rounded-xl border border-neutral-200 bg-white shadow-xs dark:border-neutral-800 dark:bg-neutral-900"
        >
          <h2 className="border-b border-neutral-200 bg-neutral-50 px-4 py-3 text-sm font-semibold text-neutral-900 dark:border-neutral-800 dark:bg-neutral-800/50 dark:text-neutral-100">
            {group.category} — FEE DEFAULTERS{" "}
            <span className="font-normal text-neutral-500">
              ({group.rows.length} on this page)
            </span>
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1400px] border-collapse text-left font-sans text-sm">
              <thead className="border-b border-neutral-200 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-900">
                <tr>
                  {[
                    "Student",
                    "Student ID",
                    "Class",
                    "Section",
                    "Roll",
                    "Guardian",
                    "Session",
                    "Last payment",
                    "Months pending / overdue",
                    "Oldest due",
                  ].map((name) => (
                    <th
                      key={name}
                      className="whitespace-nowrap px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500"
                    >
                      {name}
                    </th>
                  ))}
                  {[
                    "Days overdue",
                    "Original outstanding",
                    "Late fines",
                    "Total outstanding",
                  ].map((name) => (
                    <th
                      key={name}
                      className="whitespace-nowrap px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-neutral-500"
                    >
                      {name}
                    </th>
                  ))}
                  <th className="whitespace-nowrap px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                    Payment status
                  </th>
                  <th className="whitespace-nowrap px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {group.rows.map((r: any) => (
                  <tr
                    key={r.studentId}
                    className="bg-white transition-colors hover:bg-neutral-50 dark:bg-neutral-900 dark:hover:bg-neutral-800/50 motion-reduce:transition-none"
                  >
                    <td className="whitespace-nowrap px-3 py-3 font-semibold text-neutral-900 dark:text-neutral-100">
                      {r.studentName}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-neutral-700 dark:text-neutral-300">
                      {r.permanentStudentId || r.admissionNumber || "—"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-neutral-700 dark:text-neutral-300">
                      {r.className || "—"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-neutral-700 dark:text-neutral-300">
                      {r.sectionName || "—"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-neutral-700 dark:text-neutral-300">
                      {r.rollNumber || "—"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-neutral-700 dark:text-neutral-300">
                      {r.guardianName || "—"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-neutral-700 dark:text-neutral-300">
                      {r.academicSession || "—"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 tabular-nums text-neutral-600 dark:text-neutral-400">
                      {r.lastPaymentDate
                        ? new Date(r.lastPaymentDate).toLocaleDateString()
                        : "—"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-neutral-700 dark:text-neutral-300">
                      {r.pendingMonths} / {r.overdueMonths}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 tabular-nums text-neutral-600 dark:text-neutral-400">
                      {r.oldestDueDate
                        ? new Date(r.oldestDueDate).toLocaleDateString()
                        : "—"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-neutral-700 dark:text-neutral-300">
                      {r.daysOverdue}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-neutral-800 dark:text-neutral-200">
                      PKR {pkr(r.originalOutstanding)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-amber-700 dark:text-amber-400">
                      PKR {pkr(r.applicableLateFine)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right font-semibold tabular-nums text-red-600 dark:text-red-400">
                      PKR {pkr(r.totalOutstanding)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <PaymentStatusBadge status={r.paymentStatus} />
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onDetails(r)}
                        className="inline-flex h-8 items-center justify-center rounded-lg border border-neutral-300 bg-white px-2.5 text-xs font-medium text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 motion-reduce:transition-none"
                      >
                        Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-neutral-200 bg-neutral-50 font-semibold text-neutral-900 dark:border-neutral-800 dark:bg-neutral-800/50 dark:text-neutral-100">
                <tr>
                  <td
                    colSpan={13}
                    className="px-3 py-3 text-right text-xs uppercase tracking-wider text-neutral-600 dark:text-neutral-400"
                  >
                    {group.category} page subtotal
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-red-600 dark:text-red-400">
                    PKR {pkr(group.total)}
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      ))}
      <p className="rounded-xl border border-neutral-200 bg-white px-4 py-3 text-right text-sm font-semibold tabular-nums text-neutral-900 shadow-xs dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100">
        Grand outstanding total: PKR {pkr(summary.totalOutstanding)}
      </p>
    </div>
  );
}

function DefaulterPrintGroups({ rows, asOf }: { rows: any[]; asOf: string }) {
  const groups = [
    ...new Set(rows.map((row) => row.classCategoryName || "Uncategorized")),
  ].sort((a, b) =>
    a === "Uncategorized" ? 1 : b === "Uncategorized" ? -1 : a.localeCompare(b),
  );
  return (
    <div id="fee-defaulters-grouped-print" className="hidden print:block">
      <h2>Acadivo · Fee Defaulters Report</h2>
      <p>
        As of {asOf || "selected as-of date"} · Outstanding is unpaid balance; overdue is past the
        applicable due date.
      </p>
      <p>
        Students: {rows.length} · Grand outstanding total: PKR{" "}
        {pkr(rows.reduce((sum, row) => sum + Number(row.totalOutstanding || 0), 0))}
      </p>
      {groups.map((category) => {
        const categoryRows = rows.filter(
          (r) => (r.classCategoryName || "Uncategorized") === category,
        );
        const total = categoryRows.reduce(
          (sum, row) => sum + Number(row.totalOutstanding || 0),
          0,
        );
        return (
          <section key={category}>
            <h3>
              {category} — FEE DEFAULTERS · {categoryRows.length} students
            </h3>
            <table>
              <thead>
                <tr>
                  {[
                    "Student Name",
                    "Student ID",
                    "Class",
                    "Section",
                    "Roll Number",
                    "Guardian Name",
                    "Academic Session",
                    "Last Payment Date",
                    "Pending Fee Months",
                    "Oldest Due Date",
                    "Days Overdue",
                    "Original Outstanding (PKR)",
                    "Applicable Late Fines (PKR)",
                    "Total Outstanding (PKR)",
                    "Payment Status",
                  ].map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {categoryRows.map((r: any) => (
                  <tr key={r.studentId}>
                    <td>{r.studentName}</td>
                    <td>{r.permanentStudentId || ""}</td>
                    <td>{r.className || ""}</td>
                    <td>{r.sectionName || ""}</td>
                    <td>{r.rollNumber || ""}</td>
                    <td>{r.guardianName || ""}</td>
                    <td>{r.academicSession || ""}</td>
                    <td>
                      {r.lastPaymentDate ? new Date(r.lastPaymentDate).toLocaleDateString() : ""}
                    </td>
                    <td>{r.pendingMonths}</td>
                    <td>{r.oldestDueDate ? new Date(r.oldestDueDate).toLocaleDateString() : ""}</td>
                    <td>{r.daysOverdue}</td>
                    <td>{pkr(r.originalOutstanding)}</td>
                    <td>{pkr(r.applicableLateFine)}</td>
                    <td>{pkr(r.totalOutstanding)}</td>
                    <td>{r.paymentStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>
              {category} outstanding subtotal: PKR {pkr(total)}
            </p>
          </section>
        );
      })}
    </div>
  );
}
