"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/api";
import { sessionStartApi } from "@/lib/sessionStartApi";
import { financeApi } from "@/lib/financeApi";
import { useAuth } from "@/lib/auth-context";
import { GraduationCap, Printer, RefreshCw, X } from "lucide-react";
import FeeVoucher from "./FeeVoucher";

const pkr = (n: number) => `PKR ${Number(n || 0).toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const controlClass =
  "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/30";

export default function SessionStartVouchers() {
  const { user } = useAuth();
  const canUpdate = !!user?.permissions?.includes("fees.update");
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [options, setOptions] = useState<any>({ classes: [], sessions: [], sections: [] });
  const [filters, setFilters] = useState({ academicSessionId: "", classId: "", sectionId: "", origin: "ALL", search: "" });
  const [page, setPage] = useState(1);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [job, setJob] = useState<any>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [preview, setPreview] = useState<any>(null);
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
            void load();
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

  const [voucherPrint, setVoucherPrint] = useState<any>(null);
  const [issued, setIssued] = useState<any[]>([]);
  useEffect(() => {
    if (enabled !== true) return;
    sessionStartApi.listChallans({ limit: 20 })
      .then((r) => setIssued(r.data?.items || []))
      .catch(() => setIssued([]));
  }, [enabled, job?.status]);

  if (enabled === null) return <p className="text-sm text-neutral-500">Loading…</p>;
  if (enabled === false) {
    return (
      <section className="rounded-xl border border-neutral-200 bg-white p-6 text-sm text-neutral-600">
        Session-start vouchers are not enabled for this school. A school administrator can enable them under
        Finance → Fee setup → Voucher settings.
      </section>
    );
  }

  const sections = (options.sections || []).filter((s: any) => !filters.classId || String(s.classId) === filters.classId);

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-neutral-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-neutral-900">
              <GraduationCap className="h-4 w-4 text-red-600" aria-hidden="true" />
              Session-start vouchers
            </h2>
            <p className="mt-0.5 text-xs text-neutral-500">
              Students promoted or newly admitted who do not yet have a session-start voucher (Course/Books, Copies Set, admission and other one-time heads).
            </p>
          </div>
          {canUpdate && (
            <button
              type="button"
              onClick={() => void startJob()}
              disabled={loading || !!job && !["COMPLETED", "FAILED", "CANCELLED"].includes(job.status)}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/30 disabled:opacity-50"
            >
              Generate vouchers
            </button>
          )}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-neutral-600">Session</span>
            <select className={controlClass} value={filters.academicSessionId} onChange={(e) => { setFilters({ ...filters, academicSessionId: e.target.value }); setPage(1); }}>
              <option value="">Current session</option>
              {(options.sessions || []).map((s: any) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-neutral-600">Class</span>
            <select className={controlClass} value={filters.classId} onChange={(e) => { setFilters({ ...filters, classId: e.target.value, sectionId: "" }); setPage(1); }}>
              <option value="">All classes</option>
              {(options.classes || []).map((c: any) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-neutral-600">Section</span>
            <select className={controlClass} value={filters.sectionId} onChange={(e) => { setFilters({ ...filters, sectionId: e.target.value }); setPage(1); }}>
              <option value="">All sections</option>
              {sections.map((s: any) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-neutral-600">Origin</span>
            <select className={controlClass} value={filters.origin} onChange={(e) => { setFilters({ ...filters, origin: e.target.value }); setPage(1); }}>
              <option value="ALL">All</option>
              <option value="PROMOTED">Promoted</option>
              <option value="NEW_ADMISSION">New admission</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-neutral-600">Search</span>
            <input className={controlClass} value={filters.search} onChange={(e) => { setFilters({ ...filters, search: e.target.value }); setPage(1); }} placeholder="Name, admission or roll no." />
          </label>
        </div>

        {job && !["COMPLETED", "FAILED", "CANCELLED"].includes(job.status) && (
          <div className="mt-3 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900" role="status">
            Generating… {job.processedStudents}/{job.totalStudents} processed — {job.created} created, {job.skipped} skipped, {job.failed?.length || 0} failed.
          </div>
        )}
        {error && <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        {notice && <p role="status" className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
      </section>

      <section className="rounded-xl border border-neutral-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-neutral-100 px-4 py-3">
          <h3 className="text-sm font-semibold text-neutral-900">Worklist</h3>
          <span className="text-xs text-neutral-500">{data ? `${data.total} student(s)` : ""}</span>
        </div>
        {loading && !data ? (
          <p className="p-6 text-sm text-neutral-500">Loading…</p>
        ) : !data?.items?.length ? (
          <p className="p-6 text-sm text-neutral-500">No students need a session-start voucher for this selection.</p>
        ) : (
          <ul className="divide-y divide-neutral-100">
            {data.items.map((item: any) => (
              <li key={item.studentId}>
                <button
                  type="button"
                  onClick={() => void openPreview(item.studentId)}
                  className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3 text-left hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-red-500/30"
                  aria-expanded={expanded === item.studentId}
                >
                  <span>
                    <span className="block text-sm font-medium text-neutral-900">{item.studentName}</span>
                    <span className="block text-xs text-neutral-500">
                      {item.admissionNumber} · {item.className}{item.sectionName ? ` · ${item.sectionName}` : ""} · {item.origin === "PROMOTED" ? "Promoted" : item.origin === "NEW_ADMISSION" ? "New admission" : "Continuing"}
                    </span>
                  </span>
                  <span className="text-sm font-semibold tabular-nums text-neutral-800">{pkr(item.totalPKR)}</span>
                </button>
                {expanded === item.studentId && (
                  <div className="border-t border-neutral-100 bg-neutral-50 px-4 py-3 text-sm">
                    {preview === null ? <p className="text-neutral-500">Loading preview…</p> : (
                      <div className="space-y-2">
                        {preview.lines?.length ? (
                          <ul className="space-y-1">
                            {preview.lines.map((l: any) => (
                              <li key={l.headKey} className="flex justify-between text-neutral-700">
                                <span>{l.label}{l.optional ? " (optional)" : ""}{l.waived ? " — waived" : ""}</span>
                                <span className="tabular-nums">{pkr(l.amountPKR - (l.discountPKR || 0))}</span>
                              </li>
                            ))}
                          </ul>
                        ) : <p className="text-neutral-500">No chargeable lines.</p>}
                        <div className="flex justify-between border-t border-neutral-200 pt-2 font-semibold text-neutral-900">
                          <span>Total payable</span><span className="tabular-nums">{pkr(preview.totalPKR)}</span>
                        </div>
                        {!!preview.arrearsPKR && <p className="text-xs text-amber-700">Previous balance: {pkr(preview.arrearsPKR)} (informational — collected via existing challans)</p>}
                        {!!preview.warnings?.length && (
                          <ul className="list-inside list-disc text-xs text-amber-700">{preview.warnings.map((w: string, i: number) => <li key={i}>{w}</li>)}</ul>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        {data && data.total > data.limit && (
          <div className="flex items-center justify-between border-t border-neutral-100 px-4 py-3 text-sm">
            <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-lg border border-neutral-300 px-3 py-1.5 disabled:opacity-40">Previous</button>
            <span className="text-xs text-neutral-500">Page {data.page} of {Math.ceil(data.total / data.limit)}</span>
            <button type="button" disabled={page * data.limit >= data.total} onClick={() => setPage(page + 1)} className="rounded-lg border border-neutral-300 px-3 py-1.5 disabled:opacity-40">Next</button>
          </div>
        )}
      </section>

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
                {voucherPrint.copies || 3} copies per sheet · A4 portrait · use your browser print dialog and choose "Save as PDF" to keep a copy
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

      {issued.length > 0 && (
        <section className="rounded-xl border border-neutral-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-neutral-100 px-4 py-3">
            <h3 className="text-sm font-semibold text-neutral-900">Recently issued vouchers</h3>
            <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1 text-xs text-neutral-600 hover:text-neutral-900">
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Refresh
            </button>
          </div>
          <ul className="divide-y divide-neutral-100">
            {issued.map((c: any) => (
              <li key={c._id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <span>
                  <span className="block text-sm font-medium text-neutral-900">{c.studentName}</span>
                  <span className="block text-xs text-neutral-500">{c.challanNumber} · {c.className}{c.sectionName ? ` · ${c.sectionName}` : ""} · {c.academicSession}</span>
                </span>
                <span className="flex items-center gap-3">
                  <span className="text-sm font-semibold tabular-nums text-neutral-800">{pkr(c.totalAmountPKR)}</span>
                  <span className="text-xs text-neutral-500">{c.status}</span>
                  <button type="button" onClick={() => void printVoucher(String(c._id))} className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50" aria-label={`Print voucher for ${c.studentName}`}>
                    <Printer className="h-3.5 w-3.5" aria-hidden="true" /> Print
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
