"use client";
import { useCallback, useEffect, useState } from "react";
import { apiFetch, privateFile } from "@/lib/api";
import { schoolAdminApi } from "@/lib/schoolAdminApi";
import { financeApi } from "@/lib/financeApi";
import { useAuth } from "@/lib/auth-context";
import {
  Banknote,
  CalendarClock,
  CalendarRange,
  ChevronDown,
  CircleDollarSign,
  Clock3,
  Download,
  FileSpreadsheet,
  Printer,
  RotateCcw,
  Search,
  TriangleAlert,
  UsersRound,
} from "lucide-react";

const pkr = (v: number) => Number(v || 0).toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const todayPK = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const control =
  "h-10 w-full min-w-0 rounded-lg border border-neutral-300 bg-white px-3 font-sans text-sm font-normal text-neutral-900 placeholder:text-neutral-400 transition-colors hover:border-neutral-400 focus-visible:border-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 disabled:bg-neutral-50 disabled:text-neutral-500 motion-reduce:transition-none";
const textareaControl =
  "w-full min-w-0 rounded-lg border border-neutral-300 bg-white px-3 py-2 font-sans text-sm font-normal text-neutral-900 placeholder:text-neutral-400 transition-colors hover:border-neutral-400 focus-visible:border-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 disabled:bg-neutral-50 disabled:text-neutral-500 motion-reduce:transition-none";
const formatDefaulterStatus = (status: string) => {
  const s = String(status || "").trim();
  if (!s) return "—";
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase().replaceAll("_", " ");
};
const defaulterStatusClass = (status: string) => {
  const s = String(status || "").toUpperCase();
  if (s === "OVERDUE") return "bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/20";
  if (s === "PARTIAL" || s === "PARTIALLY_PAID") return "bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-600/20";
  if (s === "PAID") return "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20";
  if (s === "NOT_YET_DUE" || s === "UNPAID" || s === "PENDING") return "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20";
  return "bg-neutral-100 text-neutral-700 ring-1 ring-inset ring-neutral-500/20";
};
type Defaulter = any;

export default function FeeDefaultersWorkspace({ categoryGrouped = false }: { categoryGrouped?: boolean }) {
  const { user } = useAuth();
  const [filters, setFilters] = useState<any>({ asOf: todayPK(), status: "ALL", page: 1, limit: 25, sort: "HIGHEST" });
  const [data, setData] = useState<any>(null), [printRows, setPrintRows] = useState<any[]>([]), [classes, setClasses] = useState<any[]>([]), [sections, setSections] = useState<any[]>([]), [sessions, setSessions] = useState<any[]>([]), [categories, setCategories] = useState<any[]>([]), [branches, setBranches] = useState<any[]>([]);
  const [selected, setSelected] = useState<Defaulter | null>(null), [ledger, setLedger] = useState<any>(null), [loading, setLoading] = useState(true), [saving, setSaving] = useState(false), [error, setError] = useState(""), [notice, setNotice] = useState("");
  const [followUp, setFollowUp] = useState({ note: "", status: "CONTACTED", nextFollowUpDate: "" });
  const [showAdvanced, setShowAdvanced] = useState(false);

  useEffect(() => {
    void Promise.allSettled([
      financeApi.getClasses().then(r => setClasses(r.data || [])),
      schoolAdminApi.getAcademicSessions().then(r => setSessions(r.data || [])),
      schoolAdminApi.getClassCategories({ status: "ACTIVE" }).then(r => setCategories(r.data || [])),
      user?.permissions?.includes("organization.manage") ? apiFetch("/organization/branches").then(r => setBranches(r.data || [])) : Promise.resolve(),
    ]);
  }, [user?.id]);
  useEffect(() => { if (!filters.classId) { setSections([]); return; } schoolAdminApi.getSections(filters.classId).then(r => setSections(r.data || [])).catch(() => setSections([])); }, [filters.classId]);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => { if (value !== undefined && value !== "" && value !== "ALL") params.set(key, String(value)); });
      const response = await apiFetch(`/finance/defaulters?${params.toString()}`);
      setData(response.data);
      if (selected) setSelected((response.data.rows || []).find((r: any) => r.studentId === selected.studentId) || selected);
    } catch (e: any) { setError(e.message || "Unable to load fee defaulters."); setData(null); }
    finally { setLoading(false); }
  }, [filters, selected?.studentId]);
  useEffect(() => { void load(); }, [load]);
  const set = (key: string, value: any) => { setPrintRows([]); setFilters((v: any) => ({ ...v, [key]: value, page: 1 })); };
  const openStudent = async (row: Defaulter) => {
    setSelected(row); setLedger(null);
    try { const response = await financeApi.getStudentLedger(row.studentId); setLedger(response.data); } catch { setLedger(null); }
  };
  const download = async (format: "pdf" | "xlsx", studentId?: string) => {
    try {
      const params = new URLSearchParams();
      Object.entries({ ...filters, page: undefined, limit: undefined, ...(studentId ? { studentId } : {}) }).forEach(([k,v]) => { if (v !== undefined && v !== "" && v !== "ALL") params.set(k, String(v)); });
      const blob = await privateFile(`/finance/defaulters/export?${params.toString()}&format=${format}`);
      const url = URL.createObjectURL(blob), a = document.createElement("a"); a.href = url; a.download = `fee-defaulters-${filters.asOf}${studentId ? "-student" : ""}.${format}`; a.click(); URL.revokeObjectURL(url);
    } catch (e: any) { setError(e.message || "Unable to export fee defaulters."); }
  };
  const printReport = async () => {
    setError(""); setLoading(true);
    try {
      const query = new URLSearchParams();
      Object.entries({ ...filters, page: 1, limit: 100 }).forEach(([k, v]) => { if (v !== undefined && v !== "" && v !== "ALL") query.set(k, String(v)); });
      const first = (await apiFetch(`/finance/defaulters?${query}`)).data;
      if (first.pagination.total > 5000) throw new Error("Print supports up to 5,000 students. Narrow the filters first.");
      const rows = [...first.rows];
      for (let page = 2; page <= first.pagination.pages; page++) {
        query.set("page", String(page));
        rows.push(...(await apiFetch(`/finance/defaulters?${query}`)).data.rows);
      }
      if (!rows.length) throw new Error("There are no matching defaulter records to print.");
      setPrintRows(rows);
      requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
    } catch (e: any) { setError(e.message || "Unable to prepare the print report."); }
    finally { setLoading(false); }
  };
  const saveFollowUp = async (event: React.FormEvent) => {
    event.preventDefault(); if (!selected || !followUp.note.trim() || saving) return;
    setSaving(true); setError("");
    try {
      await apiFetch(`/finance/defaulters/${selected.studentId}/follow-ups`, { method: "POST", body: JSON.stringify({ ...followUp, contactDate: new Date().toISOString(), nextFollowUpDate: followUp.nextFollowUpDate || undefined }) });
      setFollowUp({ note: "", status: "CONTACTED", nextFollowUpDate: "" }); setNotice("Follow-up recorded."); await load();
      const refreshed = await apiFetch(`/finance/defaulters?${new URLSearchParams({ ...filters, studentId: selected.studentId, page: "1", limit: "1" } as any)}`); if (refreshed.data.rows?.[0]) setSelected(refreshed.data.rows[0]);
    } catch (e: any) { setError(e.message || "Unable to save follow-up."); }
    finally { setSaving(false); }
  };
  const summary = data?.summary || {};
  const cards: Array<{ label: string; value: string; icon: any; chipClass: string }> = [
    { label: "Students with outstanding fees", value: String(summary.studentsWithOutstanding || 0), icon: UsersRound, chipClass: "bg-neutral-100 text-neutral-600" },
    { label: "Total outstanding", value: `PKR ${pkr(summary.totalOutstanding)}`, icon: Banknote, chipClass: "bg-amber-50 text-amber-600" },
    { label: "Overdue amount", value: `PKR ${pkr(summary.totalOverdue)}`, icon: TriangleAlert, chipClass: "bg-red-50 text-red-600" },
    { label: "One overdue month", value: String(summary.oneOverdueMonth || 0), icon: CalendarClock, chipClass: "bg-neutral-100 text-neutral-600" },
    { label: "Multiple overdue months", value: String(summary.multipleOverdueMonths || 0), icon: CalendarRange, chipClass: "bg-amber-50 text-amber-600" },
    { label: "Partially paid", value: String(summary.partiallyPaidStudents || 0), icon: Clock3, chipClass: "bg-blue-50 text-blue-600" },
    { label: "Over 90 days overdue", value: String(summary.longOverdueStudents || 0), icon: TriangleAlert, chipClass: "bg-red-50 text-red-600" },
    { label: "Collected today", value: `PKR ${pkr(summary.collectionsToday)}`, icon: CircleDollarSign, chipClass: "bg-emerald-50 text-emerald-600" },
  ];
  const presets: Array<[string,string]> = [["All outstanding","ALL"],["Overdue only","OVERDUE"],["1 month overdue","1_MONTH"],["2+ months overdue","2_PLUS"],["3+ months overdue","3_PLUS"],["Partially paid","PARTIAL"],["Highest outstanding","HIGHEST"]];
  const advancedFilterCount = [
    Boolean(filters.month),
    Boolean(filters.from),
    Boolean(filters.to),
    Boolean(filters.pendingMonths && filters.pendingMonths !== "ALL"),
    Boolean(filters.minOverdueDays),
    filters.minAmount !== undefined && filters.minAmount !== "",
    filters.maxAmount !== undefined && filters.maxAmount !== "",
    Boolean(filters.sort && filters.sort !== "HIGHEST"),
  ].filter(Boolean).length;

  return <div id="fee-defaulters-workspace" className={`w-full space-y-5 pb-12 font-sans ${categoryGrouped ? "category-grouped" : ""}`}>
    {/* Header */}
    <header className="relative flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-xl border border-neutral-200 bg-white px-5 py-4 shadow-sm">
      <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-red-600" />
      <div className="pl-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-red-600">
          FINANCE · FEE RECORDS
        </p>
        <h1 className="mt-1 text-2xl font-semibold text-neutral-900">Fee defaulters</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Outstanding balances come from saved challans, evaluated as of the selected school-local date. Current dues are separate from overdue balances.
        </p>
      </div>
      <div className="print:hidden flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void printReport()}
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-neutral-300 bg-white px-3.5 text-sm font-medium text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none"
        >
          <Printer className="h-4 w-4 text-neutral-500" aria-hidden="true" />
          Print Report
        </button>
        <button
          type="button"
          onClick={() => void download("xlsx")}
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-neutral-300 bg-white px-3.5 text-sm font-medium text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none"
        >
          <FileSpreadsheet className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          Export Excel
        </button>
        <button
          type="button"
          onClick={() => void download("pdf")}
          className="inline-flex h-9 items-center gap-2 rounded-lg bg-red-600 px-3.5 text-sm font-semibold text-white transition-colors hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/30 motion-reduce:transition-none"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          Download PDF
        </button>
      </div>
    </header>

    {error && (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
      >
        <div className="flex items-center gap-2.5">
          <TriangleAlert className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          <span>{error}</span>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Retry
        </button>
      </div>
    )}
    {notice && (
      <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
        {notice}
      </p>
    )}

    {/* KPI Cards */}
    <section aria-label="Defaulter summary metrics" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <article
            key={card.label}
            className="flex items-start justify-between gap-3 rounded-xl border border-neutral-200 bg-white p-3.5 shadow-xs"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-neutral-500" title={card.label}>
                {card.label}
              </p>
              {loading ? (
                <span
                  aria-label="Loading"
                  className="mt-1.5 block h-7 w-24 animate-pulse rounded-md bg-neutral-200"
                />
              ) : (
                <strong className="mt-1 block truncate text-xl font-semibold tabular-nums text-neutral-900">
                  {card.value}
                </strong>
              )}
            </div>
            <span
              aria-hidden="true"
              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${card.chipClass}`}
            >
              <Icon className="h-4 w-4" strokeWidth={1.8} />
            </span>
          </article>
        );
      })}
    </section>

    {/* Filters Card */}
    <section
      aria-label="Defaulter filters"
      className="print:hidden space-y-4 rounded-xl border border-neutral-200 bg-white p-4 shadow-xs sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
          Search &amp; filters
        </span>
        <button
          type="button"
          onClick={() => setFilters({ asOf: todayPK(), status: "ALL", page: 1, limit: 25, sort: "HIGHEST" })}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset filters
        </button>
      </div>

      {/* Row 1: Quick filter chips */}
      <div
        role="tablist"
        aria-label="Quick defaulter filters"
        className="flex flex-nowrap items-center gap-2 overflow-x-auto pb-1"
      >
        {presets.map(([label, value]) => {
          const active = filters.status === value;
          return (
            <button
              key={label}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => set("status", value)}
              className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none ${
                active
                  ? "bg-red-600 text-white shadow-xs"
                  : "border border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300 hover:bg-neutral-50"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Row 2: Search + primary selects */}
      <div className="space-y-3">
        <label className="block w-full">
          <span className="mb-1 block text-xs font-medium text-neutral-600">Search</span>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
              aria-hidden="true"
            />
            <input
              type="search"
              className={`${control} pl-9`}
              value={filters.search || ""}
              onChange={(e) => set("search", e.target.value)}
              placeholder="Search by student, ID or guardian"
            />
          </div>
        </label>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <label className="block min-w-0">
            <span className="mb-1 block truncate text-xs font-medium text-neutral-600">As of date</span>
            <input
              type="date"
              className={control}
              value={filters.asOf}
              onChange={(e) => set("asOf", e.target.value)}
            />
          </label>
          {branches.length > 0 && (
            <label className="block min-w-0">
              <span className="mb-1 block truncate text-xs font-medium text-neutral-600">Branch</span>
              <div className="relative">
                <select
                  className={`${control} appearance-none truncate pr-8`}
                  value={filters.branchId || ""}
                  onChange={(e) => set("branchId", e.target.value)}
                >
                  <option value="">All accessible branches</option>
                  {branches.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
              </div>
            </label>
          )}
          <label className="block min-w-0">
            <span className="mb-1 block truncate text-xs font-medium text-neutral-600">Academic session</span>
            <div className="relative">
              <select
                className={`${control} appearance-none truncate pr-8`}
                value={filters.academicSession || ""}
                onChange={(e) => set("academicSession", e.target.value)}
              >
                <option value="">All sessions</option>
                {sessions.map((s) => (
                  <option key={s._id} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
            </div>
          </label>
          <label className="block min-w-0">
            <span className="mb-1 block truncate text-xs font-medium text-neutral-600">Class category</span>
            <div className="relative">
              <select
                className={`${control} appearance-none truncate pr-8`}
                value={filters.classCategory || ""}
                onChange={(e) => set("classCategory", e.target.value)}
              >
                <option value="">All categories</option>
                {categories.map((c) => (
                  <option key={c._id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
            </div>
          </label>
          <label className="block min-w-0">
            <span className="mb-1 block truncate text-xs font-medium text-neutral-600">Class</span>
            <div className="relative">
              <select
                className={`${control} appearance-none truncate pr-8`}
                value={filters.classId || ""}
                onChange={(e) => {
                  set("classId", e.target.value);
                  set("sectionId", "");
                }}
              >
                <option value="">All classes</option>
                {classes.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
            </div>
          </label>
          <label className="block min-w-0">
            <span className="mb-1 block truncate text-xs font-medium text-neutral-600">Section</span>
            <div className="relative">
              <select
                disabled={!filters.classId}
                className={`${control} appearance-none truncate pr-8`}
                value={filters.sectionId || ""}
                onChange={(e) => set("sectionId", e.target.value)}
              >
                <option value="">All sections</option>
                {sections.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
            </div>
          </label>
        </div>
      </div>

      {/* Advanced filters (collapsed by default) */}
      <div className="rounded-lg border border-neutral-200 bg-neutral-50/60">
        <button
          type="button"
          aria-expanded={showAdvanced}
          onClick={() => setShowAdvanced((v) => !v)}
          className="flex w-full items-center justify-between gap-2 rounded-lg px-3.5 py-2.5 text-left text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-100/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none"
        >
          <span className="flex flex-wrap items-center gap-2">
            <span>Advanced filters</span>
            <span className="text-xs font-normal text-neutral-500">
              Month, due date, balance, and sorting
            </span>
            {advancedFilterCount > 0 && (
              <span className="inline-flex items-center rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                {advancedFilterCount} active
              </span>
            )}
          </span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-neutral-500 transition-transform motion-reduce:transition-none ${showAdvanced ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
        </button>

        {showAdvanced && (
          <div className="grid grid-cols-2 gap-3 border-t border-neutral-200 p-3.5 md:grid-cols-3 xl:grid-cols-6">
            <label className="block min-w-0">
              <span className="mb-1 block truncate text-xs font-medium text-neutral-600">Fee month</span>
              <input
                type="month"
                className={control}
                value={filters.month || ""}
                onChange={(e) => set("month", e.target.value)}
              />
            </label>
            <label className="block min-w-0">
              <span className="mb-1 block truncate text-xs font-medium text-neutral-600">Due from</span>
              <input
                type="date"
                className={control}
                value={filters.from || ""}
                onChange={(e) => set("from", e.target.value)}
              />
            </label>
            <label className="block min-w-0">
              <span className="mb-1 block truncate text-xs font-medium text-neutral-600">Due to</span>
              <input
                type="date"
                className={control}
                value={filters.to || ""}
                onChange={(e) => set("to", e.target.value)}
              />
            </label>
            <label className="block min-w-0">
              <span className="mb-1 block truncate text-xs font-medium text-neutral-600">Payment status</span>
              <div className="relative">
                <select
                  className={`${control} appearance-none truncate pr-8`}
                  value={filters.status || "ALL"}
                  onChange={(e) => set("status", e.target.value)}
                >
                  <option value="ALL">All outstanding</option>
                  <option value="OVERDUE">Overdue</option>
                  <option value="NOT_YET_DUE">Not yet due</option>
                  <option value="PARTIAL">Partially paid</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
              </div>
            </label>
            <label className="block min-w-0">
              <span className="mb-1 block truncate text-xs font-medium text-neutral-600">Pending months</span>
              <div className="relative">
                <select
                  className={`${control} appearance-none truncate pr-8`}
                  value={filters.pendingMonths || "ALL"}
                  onChange={(e) => set("pendingMonths", e.target.value)}
                >
                  <option value="ALL">Any number</option>
                  <option value="1">1 month</option>
                  <option value="2">2 months</option>
                  <option value="2+">2+ months</option>
                  <option value="3+">3+ months</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
              </div>
            </label>
            <label className="block min-w-0">
              <span className="mb-1 block truncate text-xs font-medium text-neutral-600">Minimum overdue days</span>
              <input
                type="number"
                min="0"
                className={control}
                value={filters.minOverdueDays || ""}
                onChange={(e) => set("minOverdueDays", e.target.value)}
                placeholder="Any"
              />
            </label>
            <label className="block min-w-0">
              <span className="mb-1 block truncate text-xs font-medium text-neutral-600">Minimum outstanding (PKR)</span>
              <input
                type="number"
                min="0"
                step="0.01"
                className={control}
                value={filters.minAmount ?? ""}
                onChange={(e) => set("minAmount", e.target.value)}
              />
            </label>
            <label className="block min-w-0">
              <span className="mb-1 block truncate text-xs font-medium text-neutral-600">Maximum outstanding (PKR)</span>
              <input
                type="number"
                min="0"
                step="0.01"
                className={control}
                value={filters.maxAmount ?? ""}
                onChange={(e) => set("maxAmount", e.target.value)}
              />
            </label>
            <label className="block min-w-0">
              <span className="mb-1 block truncate text-xs font-medium text-neutral-600">Sort by</span>
              <div className="relative">
                <select
                  className={`${control} appearance-none truncate pr-8`}
                  value={filters.sort || "HIGHEST"}
                  onChange={(e) => set("sort", e.target.value)}
                >
                  <option value="HIGHEST">Highest outstanding</option>
                  <option value="OLDEST">Oldest due date</option>
                  <option value="NAME">Student name</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
              </div>
            </label>
          </div>
        )}
      </div>
    </section>

    {/* Results Area */}
    {categoryGrouped && !loading ? (
      <GroupedFeeDefaultersList rows={data?.rows || []} onDetails={openStudent} summary={summary} />
    ) : loading ? (
      <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white shadow-xs" role="status" aria-label="Calculating outstanding balances">
        <table className="w-full border-collapse text-left font-sans text-sm">
          <thead className="border-b border-neutral-200 bg-neutral-50">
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
              <th className="whitespace-nowrap px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">Status</th>
              <th className="whitespace-nowrap px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-neutral-500">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {Array.from({ length: 6 }).map((_, idx) => (
              <tr key={idx} className="bg-white">
                {Array.from({ length: 16 }).map((__, cellIdx) => (
                  <td key={cellIdx} className="px-3 py-3.5">
                    <span className="block h-4 w-20 animate-pulse rounded bg-neutral-200" />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ) : data?.rows?.length ? (
      <div className="rounded-xl border border-neutral-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left font-sans text-sm">
            <thead className="border-b border-neutral-200 bg-neutral-50">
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
            <tbody className="divide-y divide-neutral-200">
              {data.rows.map((r: Defaulter) => (
                <tr key={r.studentId} className="bg-white transition-colors hover:bg-neutral-50 motion-reduce:transition-none">
                  <td className="whitespace-nowrap px-3 py-3 font-semibold text-neutral-900">{r.studentName}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-neutral-700">{r.permanentStudentId || r.admissionNumber || "—"}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-neutral-700">{r.classCategoryName || "—"}</td>
                  <td className="whitespace-nowrap px-3 py-3">
                    <span className="inline-flex rounded bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-700">
                      {r.className}{r.sectionName ? ` · ${r.sectionName}` : ""}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-neutral-700">{r.rollNumber || "—"}</td>
                  <td className="px-3 py-3 text-neutral-700">
                    <div className="whitespace-nowrap">{r.guardianName || "—"}</div>
                    {r.guardianContact && <span className="block whitespace-nowrap text-xs text-neutral-500">{r.guardianContact}</span>}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-neutral-700">{r.academicSession || "—"}</td>
                  <td className="whitespace-nowrap px-3 py-3 tabular-nums text-neutral-600">{r.lastPaymentDate ? new Date(r.lastPaymentDate).toLocaleDateString() : "—"}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-neutral-700">{r.pendingMonths} pending / {r.overdueMonths} overdue</td>
                  <td className="whitespace-nowrap px-3 py-3 tabular-nums text-neutral-600">{r.oldestDueDate ? new Date(r.oldestDueDate).toLocaleDateString() : "—"}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-neutral-700">{r.daysOverdue}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-neutral-800">PKR {pkr(r.originalOutstanding)}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-amber-700">PKR {pkr(r.applicableLateFine)}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-right font-semibold tabular-nums text-red-600">PKR {pkr(r.totalOutstanding)}</td>
                  <td className="whitespace-nowrap px-3 py-3">
                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${defaulterStatusClass(r.paymentStatus)}`}>
                      {formatDefaulterStatus(r.paymentStatus)}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => void openStudent(r)}
                      className="inline-flex h-8 items-center justify-center rounded-lg border border-neutral-300 bg-white px-2.5 text-xs font-medium text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none"
                    >
                      Details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 px-4 py-3 text-sm text-neutral-600">
          <span className="text-xs text-neutral-500">
            {data.pagination.total} students · Page {data.pagination.page} of {Math.max(1, data.pagination.pages)}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={filters.page <= 1}
              onClick={() => set("page", filters.page - 1)}
              className="inline-flex h-8 items-center justify-center rounded-lg border border-neutral-300 bg-white px-3 text-xs font-medium text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 disabled:opacity-40 motion-reduce:transition-none"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={filters.page >= data.pagination.pages}
              onClick={() => set("page", filters.page + 1)}
              className="inline-flex h-8 items-center justify-center rounded-lg border border-neutral-300 bg-white px-3 text-xs font-medium text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 disabled:opacity-40 motion-reduce:transition-none"
            >
              Next
            </button>
          </div>
        </footer>
      </div>
    ) : (
      <div className="rounded-xl border border-neutral-200 bg-white p-10 text-center shadow-xs">
        <div className="mx-auto flex max-w-sm flex-col items-center gap-2">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-neutral-100 text-neutral-400">
            <UsersRound className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="text-sm font-semibold text-neutral-900">No students have outstanding fees</h2>
          <p className="text-xs text-neutral-500">Zero-balance and fully paid challans are excluded.</p>
        </div>
      </div>
    )}

    {/* Detail Drawer */}
    {selected && (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${selected.studentName} outstanding statement`}
        className="fixed inset-0 z-50 flex justify-end bg-black/40"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) setSelected(null);
        }}
      >
        <aside className="h-full w-full max-w-2xl overflow-y-auto rounded-l-2xl bg-white p-5 shadow-xl">
          <header className="flex items-start justify-between gap-3 border-b border-neutral-200 pb-4">
            <div>
              <h2 className="text-xl font-semibold text-neutral-900">{selected.studentName}</h2>
              <p className="mt-1 text-sm text-neutral-500">
                {selected.className}{selected.sectionName ? ` · ${selected.sectionName}` : ""} · {selected.rollNumber}
              </p>
            </div>
            <button
              type="button"
              aria-label="Close details"
              onClick={() => setSelected(null)}
              className="inline-flex h-9 items-center justify-center rounded-lg border border-neutral-300 bg-white px-3 text-sm font-medium text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none"
            >
              Close
            </button>
          </header>
          <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-sm">
            <span className="text-neutral-600">Current structure</span>
            <strong className="font-semibold text-neutral-900">{selected.feeStructureTitle || "Student assignment"}</strong>
            <span className="text-neutral-600">Total outstanding</span>
            <strong className="font-semibold tabular-nums text-red-600">PKR {pkr(selected.totalOutstanding)}</strong>
            <span className="text-neutral-600">Original balance</span>
            <strong className="font-semibold tabular-nums text-neutral-900">PKR {pkr(selected.originalOutstanding)}</strong>
            <span className="text-neutral-600">Applicable late fines</span>
            <strong className="font-semibold tabular-nums text-amber-700">PKR {pkr(selected.applicableLateFine)}</strong>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href={`/finance/collection?studentId=${selected.studentId}`}
              className="inline-flex h-9 items-center justify-center rounded-lg bg-red-600 px-3.5 text-sm font-semibold text-white transition-colors hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/30 motion-reduce:transition-none"
            >
              Open fee collection
            </a>
            <button
              type="button"
              onClick={() => void download("pdf", selected.studentId)}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-neutral-300 bg-white px-3.5 text-sm font-medium text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none"
            >
              Print outstanding statement
            </button>
          </div>
          <h3 className="mt-6 text-sm font-semibold text-neutral-900">Month-wise challans</h3>
          <div className="mt-2 space-y-2">
            {selected.challans.map((c: any) => (
              <article key={c._id} className="rounded-xl border border-neutral-200 p-3 text-sm">
                <div className="flex justify-between gap-2">
                  <strong className="font-semibold text-neutral-900">{c.month} · {c.challanNumber}</strong>
                  <span className="text-xs font-medium text-neutral-600">{c.isOverdue ? `${c.daysOverdue} days overdue` : "Not yet due"}</span>
                </div>
                <p className="mt-1 text-xs text-neutral-500">
                  Due {new Date(c.dueDate).toLocaleDateString()} · {c.status}{c.lateFineWaived || c.lateFineWaivedAt ? " · Fine waived" : ""}
                </p>
                <div className="mt-2 grid grid-cols-3 gap-2 text-xs tabular-nums text-neutral-700">
                  <span>Outstanding PKR {pkr(c.remainingAmountPKR)}</span>
                  <span>Fine PKR {pkr(c.lateFinePKR)}</span>
                  <span>Payable PKR {pkr(c.currentPayablePKR)}</span>
                </div>
                <p className="mt-1 text-xs tabular-nums text-neutral-500">
                  Paid PKR {pkr(c.paidAmountPKR)} · Discount/concession PKR {pkr(c.feeBreakdown?.discount)}
                </p>
              </article>
            ))}
          </div>
          <h3 className="mt-6 text-sm font-semibold text-neutral-900">Payment history</h3>
          {ledger?.payments?.length ? (
            <div className="mt-2 space-y-2">
              {ledger.payments.map((p: any) => (
                <p key={p._id} className="rounded-xl border border-neutral-200 p-2.5 text-sm tabular-nums text-neutral-700">
                  {new Date(p.paidAt).toLocaleDateString()} · PKR {pkr(p.amountPKR)} · {p.paymentMethod} · {p.receiptNumber}
                </p>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-sm text-neutral-500">No recorded payments for these challans.</p>
          )}
          <h3 className="mt-6 text-sm font-semibold text-neutral-900">Follow-up history</h3>
          {selected.followUps?.length ? (
            selected.followUps.map((f: any) => (
              <article key={f._id} className="mt-2 rounded-xl border border-neutral-200 p-3 text-sm">
                <p className="text-neutral-800">
                  {new Date(f.contactDate).toLocaleString()} · <strong className="font-semibold">{f.status}</strong> · {f.createdByName}
                </p>
                <p className="mt-1 text-neutral-700">{f.note}</p>
                {f.nextFollowUpDate && (
                  <p className="mt-1 text-xs text-neutral-500">Next follow-up: {new Date(f.nextFollowUpDate).toLocaleDateString()}</p>
                )}
              </article>
            ))
          ) : (
            <p className="mt-2 text-sm text-neutral-500">No follow-ups recorded.</p>
          )}
          <form onSubmit={saveFollowUp} className="mt-5 space-y-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
            <h3 className="text-sm font-semibold text-neutral-900">Record a follow-up</h3>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-neutral-600">Status</span>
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
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
              </div>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-neutral-600">Note</span>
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
              <span className="mb-1 block text-xs font-medium text-neutral-600">Next follow-up date</span>
              <input
                type="date"
                className={control}
                value={followUp.nextFollowUpDate}
                onChange={(e) => setFollowUp({ ...followUp, nextFollowUpDate: e.target.value })}
              />
            </label>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-9 items-center justify-center rounded-lg bg-red-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/30 disabled:opacity-50 motion-reduce:transition-none"
            >
              {saving ? "Saving…" : "Save follow-up"}
            </button>
          </form>
        </aside>
      </div>
    )}
    {printRows.length > 0 && <div id="fee-defaulters-print" className="hidden print:block"><h1>Acadivo · Fee Defaulters Report</h1><p>As of {filters.asOf} · Asia/Karachi · Outstanding is unpaid balance; overdue is past due date.</p><p>Students: {printRows.length} · Total outstanding: PKR {pkr(printRows.reduce((n,r)=>n+Number(r.totalOutstanding||0),0))}</p><table><thead><tr>{["Student Name","Student ID","Class Category","Class","Section","Roll Number","Guardian Name","Pending Fee Months","Oldest Due Date","Days Overdue","Original Outstanding (PKR)","Applicable Late Fines (PKR)","Total Outstanding (PKR)","Last Payment Date","Payment Status"].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{printRows.map((r:any)=><tr key={r.studentId}><td>{r.studentName}</td><td>{r.permanentStudentId||""}</td><td>{r.classCategoryName}</td><td>{r.className}</td><td>{r.sectionName}</td><td>{r.rollNumber}</td><td>{r.guardianName}</td><td>{r.pendingMonths}</td><td>{r.oldestDueDate?new Date(r.oldestDueDate).toLocaleDateString():""}</td><td>{r.daysOverdue}</td><td>{pkr(r.originalOutstanding)}</td><td>{pkr(r.applicableLateFine)}</td><td>{pkr(r.totalOutstanding)}</td><td>{r.lastPaymentDate?new Date(r.lastPaymentDate).toLocaleDateString():""}</td><td>{r.paymentStatus}</td></tr>)}</tbody></table></div>}
    {categoryGrouped && printRows.length > 0 && <DefaulterPrintGroups rows={printRows} asOf={filters.asOf} />}
    <style jsx global>{`@media print { body * { visibility: hidden !important; } #fee-defaulters-print, #fee-defaulters-print * { visibility: visible !important; } #fee-defaulters-workspace.category-grouped #fee-defaulters-print { display: none !important; visibility: hidden !important; } #fee-defaulters-print { display: block !important; position: absolute; inset: 0; padding: 10mm; color: #111; background: #fff; font: 8pt Arial, sans-serif; } #fee-defaulters-print h1 { font-size: 16pt; margin-bottom: 4mm; } #fee-defaulters-print p { margin: 2mm 0; } #fee-defaulters-print table { width: 100%; border-collapse: collapse; } #fee-defaulters-print th, #fee-defaulters-print td { border: 1px solid #555; padding: 3px; overflow-wrap: anywhere; } #fee-defaulters-print thead { display: table-header-group; } #fee-defaulters-print tr { break-inside: avoid; } #fee-defaulters-grouped-print, #fee-defaulters-grouped-print * { visibility: visible !important; } #fee-defaulters-grouped-print { display: block !important; position: absolute; inset: 0; padding: 10mm; color: #111; background: #fff; font: 8pt Arial, sans-serif; } #fee-defaulters-grouped-print h2 { font-size: 16pt; } #fee-defaulters-grouped-print h3 { margin-top: 5mm; font-size: 11pt; break-after: avoid; } #fee-defaulters-grouped-print table { width: 100%; border-collapse: collapse; } #fee-defaulters-grouped-print th, #fee-defaulters-grouped-print td { border: 1px solid #555; padding: 3px; overflow-wrap: anywhere; } #fee-defaulters-grouped-print thead { display: table-header-group; } #fee-defaulters-grouped-print tr { break-inside: avoid; } @page { size: A4 landscape; margin: 8mm; } }`}</style>
  </div>;
}
function GroupedFeeDefaultersList({ rows, onDetails, summary }: { rows: any[]; onDetails: (row: any) => void; summary: any }) {
  const groups = [...new Set(rows.map((row) => row.classCategoryName || "Uncategorized"))].sort((a, b) => a === "Uncategorized" ? 1 : b === "Uncategorized" ? -1 : a.localeCompare(b)).map((category) => {
    const categoryRows = rows.filter((row) => (row.classCategoryName || "Uncategorized") === category);
    return { category, rows: categoryRows, total: categoryRows.reduce((sum, row) => sum + Number(row.totalOutstanding || 0), 0) };
  });
  if (!rows.length) {
    return (
      <div className="rounded-xl border border-neutral-200 bg-white p-10 text-center shadow-xs">
        <div className="mx-auto flex max-w-sm flex-col items-center gap-2">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-neutral-100 text-neutral-400">
            <UsersRound className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="text-sm font-semibold text-neutral-900">No students have outstanding fees</h2>
          <p className="text-xs text-neutral-500">Zero-balance and fully paid challans are excluded.</p>
        </div>
      </div>
    );
  }
  return (
    <div className="min-w-0 space-y-4">
      <div className="rounded-xl border border-neutral-200 bg-white px-4 py-3 text-xs text-neutral-600 shadow-xs">
        Grouped by the student&apos;s recorded class category. Rows and category subtotals reflect this page; the grand outstanding total reflects all filtered pages.
      </div>
      {groups.map((group) => (
        <section key={group.category} className="min-w-0 rounded-xl border border-neutral-200 bg-white shadow-xs">
          <h2 className="border-b border-neutral-200 bg-neutral-50 px-4 py-3 text-sm font-semibold text-neutral-900">
            {group.category} — FEE DEFAULTERS <span className="font-normal text-neutral-500">({group.rows.length} on this page)</span>
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left font-sans text-sm">
              <thead className="border-b border-neutral-200 bg-neutral-50">
                <tr>
                  {["Student", "Student ID", "Class", "Section", "Roll", "Guardian", "Session", "Last payment", "Months pending / overdue", "Oldest due"].map((name) => (
                    <th key={name} className="whitespace-nowrap px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                      {name}
                    </th>
                  ))}
                  {["Days overdue", "Original outstanding", "Late fines", "Total outstanding"].map((name) => (
                    <th key={name} className="whitespace-nowrap px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                      {name}
                    </th>
                  ))}
                  <th className="whitespace-nowrap px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">Payment status</th>
                  <th className="whitespace-nowrap px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-neutral-500">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {group.rows.map((r: any) => (
                  <tr key={r.studentId} className="bg-white transition-colors hover:bg-neutral-50 motion-reduce:transition-none">
                    <td className="whitespace-nowrap px-3 py-3 font-semibold text-neutral-900">{r.studentName}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-neutral-700">{r.permanentStudentId || r.admissionNumber || "—"}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-neutral-700">{r.className || "—"}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-neutral-700">{r.sectionName || "—"}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-neutral-700">{r.rollNumber || "—"}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-neutral-700">{r.guardianName || "—"}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-neutral-700">{r.academicSession || "—"}</td>
                    <td className="whitespace-nowrap px-3 py-3 tabular-nums text-neutral-600">{r.lastPaymentDate ? new Date(r.lastPaymentDate).toLocaleDateString() : "—"}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-neutral-700">{r.pendingMonths} / {r.overdueMonths}</td>
                    <td className="whitespace-nowrap px-3 py-3 tabular-nums text-neutral-600">{r.oldestDueDate ? new Date(r.oldestDueDate).toLocaleDateString() : "—"}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-neutral-700">{r.daysOverdue}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-neutral-800">PKR {pkr(r.originalOutstanding)}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-amber-700">PKR {pkr(r.applicableLateFine)}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-right font-semibold tabular-nums text-red-600">PKR {pkr(r.totalOutstanding)}</td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${defaulterStatusClass(r.paymentStatus)}`}>
                        {formatDefaulterStatus(r.paymentStatus)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onDetails(r)}
                        className="inline-flex h-8 items-center justify-center rounded-lg border border-neutral-300 bg-white px-2.5 text-xs font-medium text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none"
                      >
                        Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-neutral-200 bg-neutral-50 font-semibold text-neutral-900">
                <tr>
                  <td colSpan={13} className="px-3 py-3 text-right text-xs uppercase tracking-wider text-neutral-600">
                    {group.category} page subtotal
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-red-600">PKR {pkr(group.total)}</td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      ))}
      <p className="rounded-xl border border-neutral-200 bg-white px-4 py-3 text-right text-sm font-semibold tabular-nums text-neutral-900 shadow-xs">
        Grand outstanding total: PKR {pkr(summary.totalOutstanding)}
      </p>
    </div>
  );
}
function DefaulterPrintGroups({ rows, asOf }: { rows: any[]; asOf: string }) {
  return <GroupedDefaulterPrint rows={rows} asOf={asOf} />;
}
function GroupedDefaulterPrint({ rows, asOf }: { rows: any[]; asOf: string }) {
  const groups = [...new Set(rows.map((row) => row.classCategoryName || "Uncategorized"))].sort((a, b) => a === "Uncategorized" ? 1 : b === "Uncategorized" ? -1 : a.localeCompare(b));
  return <div id="fee-defaulters-grouped-print" className="hidden print:block">
    <h2>Acadivo · Fee Defaulters Report</h2>
    <p>As of {asOf || "selected as-of date"} · Outstanding is unpaid balance; overdue is past the applicable due date.</p>
    <p>Students: {rows.length} · Grand outstanding total: PKR {pkr(rows.reduce((sum, row) => sum + Number(row.totalOutstanding || 0), 0))}</p>
    {groups.map((category) => {
      const categoryRows = rows.filter((r) => (r.classCategoryName || "Uncategorized") === category);
      const total = categoryRows.reduce((sum, row) => sum + Number(row.totalOutstanding || 0), 0);
      return <section key={category}>
        <h3>{category} — FEE DEFAULTERS · {categoryRows.length} students</h3>
        <table><thead><tr>{["Student Name","Student ID","Class","Section","Roll Number","Guardian Name","Academic Session","Last Payment Date","Pending Fee Months","Oldest Due Date","Days Overdue","Original Outstanding (PKR)","Applicable Late Fines (PKR)","Total Outstanding (PKR)","Payment Status"].map((x)=><th key={x}>{x}</th>)}</tr></thead>
          <tbody>{categoryRows.map((r:any)=><tr key={r.studentId}><td>{r.studentName}</td><td>{r.permanentStudentId||""}</td><td>{r.className||""}</td><td>{r.sectionName||""}</td><td>{r.rollNumber||""}</td><td>{r.guardianName||""}</td><td>{r.academicSession||""}</td><td>{r.lastPaymentDate?new Date(r.lastPaymentDate).toLocaleDateString():""}</td><td>{r.pendingMonths}</td><td>{r.oldestDueDate?new Date(r.oldestDueDate).toLocaleDateString():""}</td><td>{r.daysOverdue}</td><td>{pkr(r.originalOutstanding)}</td><td>{pkr(r.applicableLateFine)}</td><td>{pkr(r.totalOutstanding)}</td><td>{r.paymentStatus}</td></tr>)}</tbody>
        </table>
        <p>{category} outstanding subtotal: PKR {pkr(total)}</p>
      </section>;
    })}
  </div>;
}
