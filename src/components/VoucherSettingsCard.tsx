"use client";

import { useCallback, useEffect, useState } from "react";
import { sessionStartApi } from "@/lib/sessionStartApi";
import { useAuth } from "@/lib/auth-context";
import { Settings2 } from "lucide-react";

const HEAD_TYPES = [
  ["ONE_TIME_SESSION_START", "Session-start (once per session)"],
  ["ONE_TIME_ADMISSION", "Admission (new students)"],
  ["RECURRING_MONTHLY", "Recurring monthly"],
  ["ANNUAL", "Annual"],
  ["CUSTOM", "Custom"],
] as const;

const controlClass =
  "h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm font-normal outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100";

export default function VoucherSettingsCard() {
  const { user } = useAuth();
  const canUpdate = !!user?.permissions?.includes("settings.update");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState<any>({
    feeHeadsV2Enabled: false,
    feeHeads: [],
    newAdmissionCourseCopies: "OPTIONAL",
    midSessionAdmission: "FULL",
    voucherCopies: 3,
    voucherLabels: ["Account's Copy", "Teacher's Copy", "Student's Copy"],
    paymentInstructions: "",
    autoGenerateOnAdmission: false,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await sessionStartApi.getSettings();
      const st = r?.data?.settings || {};
      setForm({
        feeHeadsV2Enabled: st.feeHeadsV2Enabled === true,
        feeHeads: (st.feeHeads || []).map((h: any) => ({ ...h })),
        newAdmissionCourseCopies: st.newAdmissionCourseCopies || "OPTIONAL",
        midSessionAdmission: st.midSessionAdmission || "FULL",
        voucherCopies: st.voucherCopies || 3,
        voucherLabels: st.voucherLabels?.length ? st.voucherLabels : ["Account's Copy", "Teacher's Copy", "Student's Copy"],
        paymentInstructions: st.paymentInstructions || "",
        autoGenerateOnAdmission: st.autoGenerateOnAdmission === true,
      });
    } catch (e: any) { setError(e?.message || "Unable to load voucher settings."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const save = async () => {
    setSaving(true); setError(""); setNotice("");
    try {
      const r = await sessionStartApi.updateSettings(form);
      setForm((f: any) => ({ ...f, ...(r?.data?.settings || {}) }));
      setNotice("Voucher settings saved.");
    } catch (e: any) { setError(e?.message || "Unable to save voucher settings."); }
    finally { setSaving(false); }
  };

  const setHead = (i: number, patch: any) =>
    setForm((f: any) => ({ ...f, feeHeads: f.feeHeads.map((h: any, j: number) => (j === i ? { ...h, ...patch } : h)) }));

  if (loading) return null;

  return (
    <section className="rounded-xl border border-zinc-200 bg-white">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between px-4 py-3 text-left"
      >
        <span className="flex items-center gap-2 text-sm font-bold text-zinc-900">
          <Settings2 size={16} className="text-red-600" aria-hidden="true" />
          Session-start voucher settings
          {form.feeHeadsV2Enabled && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">Enabled</span>}
        </span>
        <span className="text-xs text-zinc-500">{open ? "Hide" : "Show"}</span>
      </button>
      {open && (
        <div className="space-y-5 border-t border-zinc-100 px-4 py-4">
          <label className="flex items-center gap-2 text-sm font-semibold text-zinc-800">
            <input type="checkbox" checked={form.feeHeadsV2Enabled} disabled={!canUpdate}
              onChange={(e) => setForm({ ...form, feeHeadsV2Enabled: e.target.checked })} className="h-4 w-4 rounded border-zinc-300" />
            Enable session-start vouchers (Course/Books, Copies Set) for this school
          </label>

          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold text-zinc-800">Fee heads</legend>
            <p className="text-xs text-zinc-500">Heads marked session-start or admission appear on promotion/admission vouchers. Amounts are set per fee structure.</p>
            {form.feeHeads.map((h: any, i: number) => (
              <div key={i} className="grid grid-cols-1 gap-2 rounded-lg border border-zinc-200 bg-zinc-50/60 p-3 sm:grid-cols-[1fr_1fr_1.4fr_auto_auto]">
                <input className={controlClass + " h-9"} placeholder="KEY" value={h.key} disabled={!canUpdate}
                  onChange={(e) => setHead(i, { key: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, "") })} aria-label="Head key" />
                <input className={controlClass + " h-9"} placeholder="Label" value={h.label} disabled={!canUpdate}
                  onChange={(e) => setHead(i, { label: e.target.value })} aria-label="Head label" />
                <select className={controlClass + " h-9"} value={h.type} disabled={!canUpdate}
                  onChange={(e) => setHead(i, { type: e.target.value })} aria-label="Head type">
                  {HEAD_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
                <label className="flex items-center gap-1.5 text-xs text-zinc-600"><input type="checkbox" checked={h.optional === true} disabled={!canUpdate} onChange={(e) => setHead(i, { optional: e.target.checked })} />Optional</label>
                <label className="flex items-center gap-1.5 text-xs text-zinc-600"><input type="checkbox" checked={h.active !== false} disabled={!canUpdate} onChange={(e) => setHead(i, { active: e.target.checked })} />Active</label>
                {canUpdate && <button type="button" className="text-xs font-semibold text-red-700 hover:underline" onClick={() => setForm((f: any) => ({ ...f, feeHeads: f.feeHeads.filter((_: any, j: number) => j !== i) }))}>Remove</button>}
              </div>
            ))}
            {canUpdate && (
              <button type="button" disabled={form.feeHeads.length >= 50}
                onClick={() => setForm((f: any) => ({ ...f, feeHeads: [...f.feeHeads, { key: "", label: "", type: "CUSTOM", optional: false, active: true, displayOrder: f.feeHeads.length + 1 }] }))}
                className="rounded-md border border-zinc-300 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-50">+ Add fee head</button>
            )}
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1 text-sm font-semibold">Course &amp; Copies for new admissions
              <select className={controlClass} value={form.newAdmissionCourseCopies} disabled={!canUpdate} onChange={(e) => setForm({ ...form, newAdmissionCourseCopies: e.target.value })}>
                <option value="OPTIONAL">Optional (parent&rsquo;s choice)</option>
                <option value="REQUIRED">Required</option>
              </select>
            </label>
            <label className="grid gap-1 text-sm font-semibold">Mid-session admission amount
              <select className={controlClass} value={form.midSessionAdmission} disabled={!canUpdate} onChange={(e) => setForm({ ...form, midSessionAdmission: e.target.value })}>
                <option value="FULL">Full amount</option>
                <option value="PRORATED">Pro-rated by remaining months</option>
                <option value="MANUAL">Manual (finance sets amounts)</option>
              </select>
            </label>
            <label className="grid gap-1 text-sm font-semibold">Voucher copies per page
              <select className={controlClass} value={form.voucherCopies} disabled={!canUpdate} onChange={(e) => setForm({ ...form, voucherCopies: Number(e.target.value) })}>
                <option value={2}>2</option><option value={3}>3</option><option value={4}>4</option>
              </select>
            </label>
            <label className="flex items-center gap-2 self-end pb-2 text-sm text-zinc-700">
              <input type="checkbox" checked={form.autoGenerateOnAdmission} disabled={!canUpdate} onChange={(e) => setForm({ ...form, autoGenerateOnAdmission: e.target.checked })} className="h-4 w-4 rounded border-zinc-300" />
              Generate voucher immediately on admission (otherwise it appears in the worklist)
            </label>
          </div>

          <label className="grid gap-1 text-sm font-semibold">Voucher copy labels (one per copy)
            <input className={controlClass} value={(form.voucherLabels || []).join(" | ")} disabled={!canUpdate}
              onChange={(e) => setForm({ ...form, voucherLabels: e.target.value.split("|").map((l) => l.trim()).filter(Boolean).slice(0, 4) })}
              placeholder="Account's Copy | Teacher's Copy | Student's Copy" />
          </label>
          <label className="grid gap-1 text-sm font-semibold">Payment instructions printed on voucher
            <textarea className="min-h-16 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm font-normal" maxLength={1000} disabled={!canUpdate}
              value={form.paymentInstructions} onChange={(e) => setForm({ ...form, paymentInstructions: e.target.value })} />
          </label>

          {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          {notice && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
          {canUpdate && (
            <button type="button" onClick={() => void save()} disabled={saving}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50">
              {saving ? "Saving…" : "Save voucher settings"}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
