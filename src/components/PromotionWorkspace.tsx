"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { sessionStartApi } from "@/lib/sessionStartApi";
import { ArrowRight, GraduationCap } from "lucide-react";

const pkr = (n: number) => `PKR ${Number(n || 0).toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const controlClass =
  "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/30";

type Decision = { action: "PROMOTE" | "REPEAT" | "LEFT"; toClassId: string; toSectionId: string };

export default function PromotionWorkspace() {
  const [options, setOptions] = useState<any>({ classes: [], sessions: [], sections: [] });
  const [fromSessionId, setFromSessionId] = useState("");
  const [toSessionId, setToSessionId] = useState("");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [reason, setReason] = useState("");
  const [voidVouchers, setVoidVouchers] = useState(false);
  const [items, setItems] = useState<any[]>([]);
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [result, setResult] = useState<any>(null);

  useEffect(() => {
    apiFetch("/finance/ledger-print/options")
      .then((r) => {
        setOptions(r.data || { classes: [], sessions: [], sections: [] });
        const sessions = r.data?.sessions || [];
        const current = sessions.find((s: any) => s.isCurrent);
        const previous = sessions.filter((s: any) => !s.isCurrent).sort((a: any, b: any) => String(b.name).localeCompare(String(a.name)))[0];
        setToSessionId(current?._id || "");
        setFromSessionId(previous?._id || "");
      })
      .catch((e) => setError(e?.message || "Unable to load sessions and classes."));
  }, []);

  const sectionsFor = useCallback((cid: string) =>
    (options.sections || []).filter((s: any) => !cid || String(s.classId) === cid), [options.sections]);

  const loadPreview = async () => {
    setError(""); setNotice(""); setResult(null);
    if (!fromSessionId || !toSessionId) { setError("Choose both the current and target academic sessions."); return; }
    setLoading(true);
    try {
      const r = await sessionStartApi.promotionPreview({ fromSessionId, toSessionId, classId: classId || undefined, sectionId: sectionId || undefined });
      setItems(r.data.items || []);
      const map: Record<string, Decision> = {};
      for (const item of r.data.items || []) {
        map[item.studentId] = { action: "PROMOTE", toClassId: item.classId, toSectionId: item.sectionId || "" };
      }
      setDecisions(map);
      if (!r.data.items?.length) setNotice("No active students in this scope for the selected session.");
    } catch (e: any) { setError(e?.message || "Preview failed."); setItems([]); }
    finally { setLoading(false); }
  };

  const setDecision = (studentId: string, patch: Partial<Decision>) => {
    setDecisions((d) => ({ ...d, [studentId]: { ...d[studentId], ...patch } }));
  };

  const confirm = async () => {
    setError(""); setNotice("");
    if (!reason.trim()) { setError("Enter a reason for the session rollover (audit requirement)."); return; }
    const payload = items.map((item) => {
      const d = decisions[item.studentId] || { action: "PROMOTE", toClassId: item.classId, toSectionId: item.sectionId || "" };
      return {
        studentId: item.studentId,
        action: d.action,
        ...(d.action !== "REPEAT" && d.toClassId && d.toClassId !== item.classId ? { toClassId: d.toClassId } : {}),
        ...(d.toSectionId ? { toSectionId: d.toSectionId } : {}),
      };
    });
    setBusy(true);
    try {
      const r = await sessionStartApi.promotionConfirm({
        toSessionId, reason: reason.trim(), voidUnpaidSessionVouchers: voidVouchers, decisions: payload,
      });
      setResult(r.data);
      setNotice(`Promotion applied: ${r.data.applied} updated, ${r.data.skipped} skipped, ${r.data.failed} failed.`);
    } catch (e: any) { setError(e?.message || "Promotion failed."); }
    finally { setBusy(false); }
  };

  const sessions = options.sessions || [];
  const classes = options.classes || [];

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-neutral-200 bg-white p-4 shadow-xs sm:p-5">
        <h2 className="flex items-center gap-2 text-base font-semibold text-neutral-900">
          <GraduationCap className="h-4 w-4 text-red-600" aria-hidden="true" />
          Session promotion
        </h2>
        <p className="mt-0.5 text-xs text-neutral-500">
          Move students into the new academic session. Placement history is preserved; vouchers are generated separately in Finance.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-neutral-600">From session</span>
            <select className={controlClass} value={fromSessionId} onChange={(e) => setFromSessionId(e.target.value)}>
              <option value="">Select…</option>
              {sessions.map((s: any) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-neutral-600">To session</span>
            <select className={controlClass} value={toSessionId} onChange={(e) => setToSessionId(e.target.value)}>
              <option value="">Select…</option>
              {sessions.map((s: any) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-neutral-600">Class scope</span>
            <select className={controlClass} value={classId} onChange={(e) => { setClassId(e.target.value); setSectionId(""); }}>
              <option value="">Whole school</option>
              {classes.map((c: any) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-neutral-600">Section</span>
            <select className={controlClass} value={sectionId} onChange={(e) => setSectionId(e.target.value)} disabled={!classId}>
              <option value="">All sections</option>
              {sectionsFor(classId).map((s: any) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </select>
          </label>
        </div>

        <div className="mt-3 flex flex-wrap items-end gap-3">
          <label className="block min-w-64 flex-1">
            <span className="mb-1 block text-xs font-medium text-neutral-600">Reason (required, audit-logged)</span>
            <input className={controlClass} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Annual promotion 2026-2027" maxLength={500} />
          </label>
          <label className="flex items-center gap-2 text-sm text-neutral-700">
            <input type="checkbox" checked={voidVouchers} onChange={(e) => setVoidVouchers(e.target.checked)} className="h-4 w-4 rounded border-neutral-300" />
            Void unpaid session-start vouchers of students marked Left
          </label>
          <button
            type="button"
            onClick={() => void loadPreview()}
            disabled={loading}
            className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-semibold text-neutral-800 hover:bg-neutral-50 disabled:opacity-50"
          >
            {loading ? "Loading…" : "Preview students"}
          </button>
        </div>

        {error && <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        {notice && <p role="status" className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
      </section>

      {items.length > 0 && (
        <section className="rounded-xl border border-neutral-200 bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-4 py-3">
            <h3 className="text-sm font-semibold text-neutral-900">{items.length} student(s) — set each outcome, then confirm</h3>
            <button
              type="button"
              onClick={() => void confirm()}
              disabled={busy || !reason.trim()}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
            >
              {busy ? "Applying…" : "Confirm promotion"}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-neutral-100 text-xs uppercase tracking-wide text-neutral-500">
                  <th className="px-4 py-2 font-medium">Student</th>
                  <th className="px-4 py-2 font-medium">GR / Roll</th>
                  <th className="px-4 py-2 font-medium">Current class</th>
                  <th className="px-4 py-2 font-medium">Outcome</th>
                  <th className="px-4 py-2 font-medium">New class</th>
                  <th className="px-4 py-2 font-medium">Section</th>
                  <th className="px-4 py-2 text-right font-medium">Arrears</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {items.map((item) => {
                  const d = decisions[item.studentId] || { action: "PROMOTE", toClassId: item.classId, toSectionId: item.sectionId || "" };
                  const targetClassId = d.action === "REPEAT" ? item.classId : d.toClassId;
                  return (
                    <tr key={item.studentId}>
                      <td className="px-4 py-2.5">
                        <span className="block font-medium text-neutral-900">{item.name}</span>
                        <span className="block text-xs text-neutral-500">{item.admissionNumber}</span>
                      </td>
                      <td className="px-4 py-2.5 text-neutral-600">{item.rollNumber || "—"}</td>
                      <td className="px-4 py-2.5 text-neutral-600">{item.className}{item.sectionName ? ` · ${item.sectionName}` : ""}</td>
                      <td className="px-4 py-2.5">
                        <select
                          className="rounded-lg border border-neutral-300 px-2 py-1.5 text-sm"
                          value={d.action}
                          onChange={(e) => setDecision(item.studentId, { action: e.target.value as Decision["action"] })}
                          aria-label={`Outcome for ${item.name}`}
                        >
                          <option value="PROMOTE">Promote</option>
                          <option value="REPEAT">Repeat (detained)</option>
                          <option value="LEFT">Left</option>
                        </select>
                      </td>
                      <td className="px-4 py-2.5">
                        {d.action === "LEFT" ? <span className="text-xs text-neutral-400">—</span> : (
                          <select
                            className="rounded-lg border border-neutral-300 px-2 py-1.5 text-sm"
                            value={d.action === "REPEAT" ? item.classId : d.toClassId}
                            disabled={d.action === "REPEAT"}
                            onChange={(e) => {
                              const cid = e.target.value;
                              const secs = sectionsFor(cid);
                              setDecision(item.studentId, { toClassId: cid, toSectionId: secs.some((s: any) => String(s._id) === d.toSectionId) ? d.toSectionId : "" });
                            }}
                            aria-label={`New class for ${item.name}`}
                          >
                            {classes.map((c: any) => <option key={c._id} value={c._id}>{c.name}</option>)}
                          </select>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        {d.action === "LEFT" || d.action === "REPEAT" ? <span className="text-xs text-neutral-400">{d.action === "REPEAT" ? (item.sectionName || "—") : "—"}</span> : (
                          <select
                            className="rounded-lg border border-neutral-300 px-2 py-1.5 text-sm"
                            value={d.toSectionId}
                            onChange={(e) => setDecision(item.studentId, { toSectionId: e.target.value })}
                            aria-label={`New section for ${item.name}`}
                          >
                            <option value="">Choose…</option>
                            {sectionsFor(targetClassId).map((s: any) => <option key={s._id} value={s._id}>{s.name}</option>)}
                          </select>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-neutral-700">{pkr(item.arrearsPKR)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {result && (
        <section className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <p className="font-semibold">Promotion complete for {result.toSession?.name}.</p>
          <p className="mt-1">
            {result.applied} student(s) moved, {result.skipped} skipped, {result.failed} failed.
            Vouchers are not generated automatically.
          </p>
          <Link
            href="/school-admin/finance/generate?tab=session-start"
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            Generate session-start vouchers <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </section>
      )}
    </div>
  );
}
