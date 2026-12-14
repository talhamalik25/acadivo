"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/api";
import { sessionStartApi } from "@/lib/sessionStartApi";
import { useAuth } from "@/lib/auth-context";
import { FINANCE_TOKENS, formatPKRFull } from "@/components/finance-overview/tokens";
import { ChevronDown, ChevronRight, FilePlus2, GraduationCap, Printer, RefreshCw, Search, Users, Wallet, X } from "lucide-react";
import FeeVoucher from "./FeeVoucher";

const controlClass =
  "h-10 w-full rounded-lg border border-neutral-300 bg-white px-3 text-sm text-neutral-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/30 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100";

const originBadge: Record<string, string> = {
  PROMOTED: "bg-blue-50 text-blue-700 ring-blue-600/20",
  NEW_ADMISSION: "bg-violet-50 text-violet-700 ring-violet-600/20",
  EXISTING: "bg-neutral-100 text-neutral-600 ring-neutral-500/20",
};
const originLabel: Record<string, string> = { PROMOTED: "Promoted", NEW_ADMISSION: "New admission", EXISTING: "Continuing" };

const statusBadge: Record<string, string> = {
  PAID: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  PENDING: "bg-amber-50 text-amber-700 ring-amber-600/20",
  PARTIAL: "bg-blue-50 text-blue-700 ring-blue-600/20",
  OVERDUE: "bg-red-50 text-red-700 ring-red-600/20",
  ZERO_BALANCE: "bg-neutral-100 text-neutral-600 ring-neutral-500/20",
};
const statusLabel: Record<string, string> = { PAID: "Paid", PENDING: "Pending", PARTIAL: "Partial", OVERDUE: "Overdue", ZERO_BALANCE: "Zero balance" };

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
}

export default function SessionStartVouchers() {
  const { user } = useAuth();
  const canUpdate = !!user?.permissions?.includes("fees.update");
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [options, setOptions] = useState<any>({ classes: [], sessions: [], sections: [] });
  const [filters, setFilters] = useState({ academicSessionId: "", classId: "", sectionId: "", origin: "ALL", search: "" });
  const [page, setPage] = useState(1);
  const [data, setData] = useState<any>(null);
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [job, setJob] = useState<any>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [preview, setPreview] = useState<any>(null);
  const [voucherPrint, setVoucherPrint] = useState<any>(null);
  const [issued, setIssued] = useState<any[]>([]);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    let live = true;
    sessionStartApi.getSettings()
      .then((r) => { if (live) setEnabled(r?.data?.settings?.feeHeadsV2Enabled === true); })
      .catch(() => { if (live) setEnabled(false); });
    apiFetch("/finance/ledger-print/options")
      .then((r) => {
        if (!live) return;
        setOptions(r.data || { classes: [], sessions: [], sections: [] });
        const current = (r.data?.sessions || []).find((s: any) => s.isCurrent);
        setFilters((f) => ({ ...f, academicSessionId: f.academicSessionId || current?._id || "" }));
      })
      .catch(() => {});
    return () => { live = false; };
  }, []);

  const stopPolling = useCallback(() => {
    if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
  }, []);
  useEffect(() => stopPolling, [stopPolling]);

  const refreshIssued = useCallback(() => {
    sessionStartApi.listChallans({ limit: 20 })
      .then((r) => setIssued(r.data?.items || []))
      .catch(() => setIssued([]));
    sessionStartApi.summary().then((r) => setSummary(r.data)).catch(() => setSummary(null));
  }, []);

  useEffect(() => { if (enabled === true) refreshIssued(); }, [enabled, refreshIssued, job?.status]);

  const load = useCallback(async () => {
    if (!enabled) return;
    setLoading(true); setError("");
    try {
      const r = await sessionStartApi.getWorklist({
        academicSessionId: filters.academicSessionId || undefined,
        classId: filters.classId || undefined,
        sectionId: filters.sectionId || undefined,
        origin: filters.origin,
        search: filters.search || undefined,
        page, limit: 25,
      });
      setData(r.data);
    } catch (e: any) {
      setError(e?.message || "Unable to load the session-start worklist.");
      setData(null);
    } finally { setLoading(false); }
  }, [enabled, filters, page]);

  useEffect(() => { const t = setTimeout(() => void load(), 250); return () => clearTimeout(t); }, [load]);

  const openPreview = async (studentId: string) => {
    if (expanded === studentId) { setExpanded(null); setPreview(null); return; }
    setExpanded(studentId); setPreview(null);
    try {
      const r = await sessionStartApi.preview({
        academicSessionId: filters.academicSessionId || undefined,
        studentIds: [studentId],
      });
      setPreview(r.data?.items?.[0] || null);
    } catch (e: any) { setError(e?.message || "Preview failed."); }
  };

  const startJob = async () => {
    setError(""); setNotice("");
    try {
      const r = await sessionStartApi.generate({
        academicSessionId: filters.academicSessionId || undefined,
        classId: filters.classId || undefined,
        sectionId: filters.sectionId || undefined,
        origin: filters.origin === "ALL" ? undefined : filters.origin,
      });
      const jobId = r.data.jobId;
      setNotice("Voucher generation started. Progress updates automatically.");
      stopPolling();
      pollRef.current = setInterval(async () => {
        try {
          const s = await sessionStartApi.jobStatus(jobId);
          setJob(s.data);
          if (["COMPLETED", "FAILED", "CANCELLED"].includes(s.data?.status)) {
            stopPolling();
            setNotice(`Generation ${String(s.data.status).toLowerCase()}: ${s.data.created} created, ${s.data.skipped} skipped, ${s.data.failed?.length || 0} failed.`);
            void load(); refreshIssued();
          }
        } catch { stopPolling(); }
      }, 1500);
    } catch (e: any) { setError(e?.message || "Unable to start generation."); }
  };

  const printVoucher = async (challanId: string) => {
    setError("");
    try {
      const r = await sessionStartApi.voucherPrintData(challanId);
      setVoucherPrint(r.data);
    } catch (e: any) { setError(e?.message || "Unable to load voucher."); }
  };

  const sections = (options.sections || []).filter((s: any) => !filters.classId || String(s.classId) === filters.classId);
  const jobRunning = !!job && !["COMPLETED", "FAILED", "CANCELLED"].includes(job.status);

  if (enabled === null) {
    return (
      <div className="space-y-4">
        {[0, 1].map((i) => <div key={i} className={`h-40 animate-pulse rounded-2xl border border-neutral-200 bg-white ${FINANCE_TOKENS.card}`} />)}
      </div>
    );
  }
  if (enabled === false) {
    return (
      <section className={`${FINANCE_TOKENS.card} p-8 text-center`}>
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-400">
          <GraduationCap className="h-6 w-6" aria-hidden="true" />
        </span>
        <h2 className="mt-3 text-base font-bold text-neutral-900">Session-start vouchers are off</h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-neutral-500">
          A school administrator can enable them under Finance → Fee setup → Voucher settings.
          When enabled, promoted and newly admitted students get Course/Books, Copies Set and other one-time charges.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      {/* Hero */}
      <section className={`${FINANCE_TOKENS.card} p-5 sm:p-6`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-600/10 text-red-600">
              <GraduationCap className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-neutral-900">Session-start vouchers</h2>
              <p className="mt-0.5 max-w-2xl text-sm text-neutral-500">
                One-time session charges — Course/Books, Copies Set, admission and other heads — for students promoted or newly admitted.
              </p>
            </div>
          </div>
          {canUpdate && (
            <button
              type="button"
              onClick={() => void startJob()}
              disabled={loading || jobRunning}
              className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-all hover:bg-red-700 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/40 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FilePlus2 className="h-4 w-4" aria-hidden="true" />
              {jobRunning ? "Generating…" : "Generate vouchers"}
            </button>
          )}
        </div>

        {summary && (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              { label: "Vouchers generated", value: String(summary.generated), icon: FilePlus2, cls: FINANCE_TOKENS.tones.neutral.chip },
              { label: "Pending collection", value: formatPKRFull(summary.pendingPKR), icon: Wallet, cls: FINANCE_TOKENS.tones.pending.chip },
              { label: "Collected", value: formatPKRFull(summary.collectedPKR), icon: Wallet, cls: FINANCE_TOKENS.tones.collected.chip },
            ].map((m) => (
              <div key={m.label} className="flex items-center gap-3 rounded-xl border border-neutral-200/90 bg-neutral-50/60 px-4 py-3">
                <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${m.cls}`}><m.icon className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" /></span>
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-medium uppercase tracking-wide text-neutral-500">{m.label}</p>
                  <p className="truncate text-base font-bold tabular-nums text-neutral-900">{m.value}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Filters */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-neutral-600">Session</span>
            <select className={controlClass} value={filters.academicSessionId} onChange={(e) => { setFilters({ ...filters, academicSessionId: e.target.value }); setPage(1); }}>
              <option value="">Current session</option>
              {(options.sessions || []).map((s: any) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-neutral-600">Class</span>
            <select className={controlClass} value={filters.classId} onChange={(e) => { setFilters({ ...filters, classId: e.target.value, sectionId: "" }); setPage(1); }}>
              <option value="">All classes</option>
              {(options.classes || []).map((c: any) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-neutral-600">Section</span>
            <select className={controlClass} value={filters.sectionId} onChange={(e) => { setFilters({ ...filters, sectionId: e.target.value }); setPage(1); }}>
              <option value="">All sections</option>
              {sections.map((s: any) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-neutral-600">Origin</span>
            <select className={controlClass} value={filters.origin} onChange={(e) => { setFilters({ ...filters, origin: e.target.value }); setPage(1); }}>
              <option value="ALL">All</option>
              <option value="PROMOTED">Promoted</option>
              <option value="NEW_ADMISSION">New admission</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-neutral-600">Search</span>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
              <input className={`${controlClass} pl-9`} value={filters.search} onChange={(e) => { setFilters({ ...filters, search: e.target.value }); setPage(1); }} placeholder="Name, admission or roll no." />
            </div>
          </label>
        </div>

        {jobRunning && (
          <div className="mt-4 overflow-hidden rounded-xl border border-blue-200 bg-blue-50" role="status">
            <div className="flex items-center justify-between px-4 py-2.5 text-sm text-blue-900">
              <span className="font-semibold">Generating vouchers…</span>
              <span className="tabular-nums">{job.processedStudents}/{job.totalStudents}</span>
            </div>
            <div className="h-1.5 bg-blue-100">
              <div className="h-full bg-blue-600 transition-all" style={{ width: `${job.totalStudents ? Math.round((job.processedStudents / job.totalStudents) * 100) : 0}%` }} />
            </div>
            <p className="px-4 py-2 text-xs text-blue-800">{job.created} created · {job.skipped} skipped · {job.failed?.length || 0} failed</p>
          </div>
        )}
        {error && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800">{error}</p>}
        {notice && <p role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">{notice}</p>}
      </section>

      {/* Worklist */}
      <section className={FINANCE_TOKENS.card}>
        <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Users className="h-4 w-4 text-neutral-400" aria-hidden="true" />
            <h3 className="text-sm font-bold text-neutral-900">Students needing a voucher</h3>
          </div>
          <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-bold tabular-nums text-neutral-600">{data ? data.total : "—"}</span>
        </div>

        {loading && !data ? (
          <div className="space-y-3 p-5">{[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-neutral-100" />)}</div>
        ) : !data?.items?.length ? (
          <div className="px-5 py-12 text-center">
            <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="mt-3 text-sm font-semibold text-neutral-800">All caught up</p>
            <p className="mt-1 text-xs text-neutral-500">No students in this selection need a session-start voucher.</p>
          </div>
        ) : (
          <ul className="divide-y divide-neutral-100">
            {data.items.map((item: any) => {
              const isOpen = expanded === item.studentId;
              return (
                <li key={item.studentId}>
                  <button
                    type="button"
                    onClick={() => void openPreview(item.studentId)}
                    aria-expanded={isOpen}
                    className="group flex w-full items-center gap-3.5 px-5 py-3.5 text-left transition-colors hover:bg-neutral-50/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-red-500/30"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-red-600/15 to-red-600/5 text-xs font-bold text-red-700 ring-1 ring-red-600/15">
                      {initials(item.studentName)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-bold text-neutral-900">{item.studentName}</span>
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ring-inset ${originBadge[item.origin] || originBadge.EXISTING}`}>
                          {originLabel[item.origin] || item.origin}
                        </span>
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-neutral-500">
                        {item.admissionNumber} · {item.className}{item.sectionName ? ` · ${item.sectionName}` : ""}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-sm font-bold tabular-nums text-neutral-900">{formatPKRFull(item.totalPKR)}</span>
                      {!!item.warnings?.length && <span className="mt-0.5 block text-[10px] font-semibold text-amber-600">{item.warnings.length} warning{item.warnings.length > 1 ? "s" : ""}</span>}
                    </span>
                    {isOpen ? <ChevronDown className="h-4 w-4 shrink-0 text-neutral-400" aria-hidden="true" /> : <ChevronRight className="h-4 w-4 shrink-0 text-neutral-300 transition-colors group-hover:text-neutral-500" aria-hidden="true" />}
                  </button>
                  {isOpen && (
                    <div className="border-t border-neutral-100 bg-neutral-50/60 px-5 py-4">
                      {preview === null ? (
                        <p className="text-sm text-neutral-500">Loading preview…</p>
                      ) : (
                        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
                          <div className="space-y-1.5">
                            {preview.lines?.length ? (
                              <ul className="divide-y divide-neutral-200/70 rounded-xl border border-neutral-200 bg-white">
                                {preview.lines.map((l: any) => (
                                  <li key={l.headKey} className="flex items-center justify-between px-3.5 py-2 text-sm">
                                    <span className="text-neutral-700">
                                      {l.label}
                                      {l.optional && <span className="ml-1.5 rounded bg-neutral-100 px-1.5 py-0.5 text-[10px] font-semibold text-neutral-500">optional</span>}
                                      {l.waived && <span className="ml-1.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">waived</span>}
                                    </span>
                                    <span className="font-semibold tabular-nums text-neutral-900">{formatPKRFull(l.amountPKR - (l.discountPKR || 0))}</span>
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <p className="rounded-xl border border-dashed border-neutral-300 bg-white px-4 py-3 text-sm text-neutral-500">No chargeable lines for this student.</p>
                            )}
                            {!!preview.arrearsPKR && (
                              <p className="text-xs font-medium text-amber-700">Previous balance {formatPKRFull(preview.arrearsPKR)} — collected via existing challans, shown for information.</p>
                            )}
                            {!!preview.warnings?.length && (
                              <ul className="list-inside list-disc space-y-0.5 text-xs text-amber-700">
                                {preview.warnings.map((w: string, i: number) => <li key={i}>{w}</li>)}
                              </ul>
                            )}
                          </div>
                          <div className="flex shrink-0 flex-col items-end justify-between rounded-xl border border-neutral-200 bg-white px-4 py-3 sm:min-w-44">
                            <span className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500">Total payable</span>
                            <span className="text-xl font-black tabular-nums text-neutral-900">{formatPKRFull(preview.totalPKR)}</span>
                            {!!preview.discountPKR && <span className="text-xs text-emerald-700">− {formatPKRFull(preview.discountPKR)} discount</span>}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {data && data.total > data.limit && (
          <div className="flex items-center justify-between border-t border-neutral-100 px-5 py-3">
            <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-lg border border-neutral-300 px-3.5 py-2 text-xs font-bold text-neutral-700 transition-colors hover:bg-neutral-50 disabled:opacity-40">Previous</button>
            <span className="text-xs font-medium text-neutral-500">Page {data.page} of {Math.ceil(data.total / data.limit)}</span>
            <button type="button" disabled={page * data.limit >= data.total} onClick={() => setPage(page + 1)} className="rounded-lg border border-neutral-300 px-3.5 py-2 text-xs font-bold text-neutral-700 transition-colors hover:bg-neutral-50 disabled:opacity-40">Next</button>
          </div>
        )}
      </section>

      {/* Issued vouchers */}
      {issued.length > 0 && (
        <section className={FINANCE_TOKENS.card}>
          <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-4">
            <h3 className="text-sm font-bold text-neutral-900">Recently issued vouchers</h3>
            <button type="button" onClick={refreshIssued} className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600 transition-colors hover:text-neutral-900">
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Refresh
            </button>
          </div>
          <ul className="divide-y divide-neutral-100">
            {issued.map((c: any) => (
              <li key={c._id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-neutral-900">{c.studentName}</span>
                  <span className="block truncate text-xs text-neutral-500">
                    <span className="font-mono">{c.challanNumber}</span> · {c.className}{c.sectionName ? ` · ${c.sectionName}` : ""} · {c.academicSession}
                  </span>
                </span>
                <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ring-inset ${statusBadge[c.status] || statusBadge.PENDING}`}>
                  {statusLabel[c.status] || c.status}
                </span>
                <span className="text-sm font-bold tabular-nums text-neutral-900">{formatPKRFull(c.totalAmountPKR)}</span>
                <button
                  type="button"
                  onClick={() => void printVoucher(String(c._id))}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-bold text-neutral-700 shadow-sm transition-colors hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/30"
                  aria-label={`Print voucher for ${c.studentName}`}
                >
                  <Printer className="h-3.5 w-3.5" aria-hidden="true" /> Print
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Voucher print dialog */}
      {voucherPrint && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-neutral-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={`Session-start voucher ${voucherPrint.challanNumber}`}
          onKeyDown={(e) => { if (e.key === "Escape") setVoucherPrint(null); }}
        >
          <div className="flex max-h-[95dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl ring-1 ring-black/10 sm:rounded-3xl">
            <header className="flex shrink-0 items-center justify-between gap-3 border-b border-neutral-100 bg-neutral-50/80 px-5 py-4">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-600/10 text-red-600">
                  <GraduationCap className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-bold text-neutral-900">
                    {voucherPrint.studentName}
                    <span className="ml-2 font-mono text-xs font-semibold text-neutral-500">{voucherPrint.challanNumber}</span>
                  </h3>
                  <p className="truncate text-xs text-neutral-500">
                    {[voucherPrint.className, voucherPrint.sectionName, voucherPrint.academicSession].filter(Boolean).join(" · ")}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/40"
                >
                  <Printer className="h-3.5 w-3.5" aria-hidden="true" /> Print voucher
                </button>
                <button
                  type="button"
                  onClick={() => setVoucherPrint(null)}
                  aria-label="Close voucher preview"
                  className="rounded-lg p-2 text-neutral-500 transition-colors hover:bg-neutral-200/70 hover:text-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/30"
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
            </header>
            <div className="voucher-print-root flex-1 overflow-y-auto bg-neutral-200/60 p-4 sm:p-6">
              <div className="mx-auto max-w-[210mm] rounded-sm bg-white shadow-[0_2px_12px_rgba(0,0,0,0.12)]">
                <FeeVoucher data={voucherPrint} />
              </div>
            </div>
            <footer className="flex shrink-0 items-center justify-between border-t border-neutral-100 bg-neutral-50/80 px-5 py-3">
              <p className="text-[11px] text-neutral-500">
                {voucherPrint.copies || 3} copies per sheet · A4 portrait · use your browser print dialog and choose &ldquo;Save as PDF&rdquo; to keep a copy
              </p>
              <button
                type="button"
                onClick={() => setVoucherPrint(null)}
                className="rounded-lg border border-neutral-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-neutral-700 transition-colors hover:bg-neutral-100"
              >
                Close
              </button>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
}
