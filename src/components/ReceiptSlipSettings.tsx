"use client";
import { useEffect, useState } from "react";
import { financeApi } from "@/lib/financeApi";
import { useAuth } from "@/lib/auth-context";
import {
  ReceiptSlipSettings as SlipSettings,
  defaultReceiptSlipSettings,
  RECEIPT_SLIP_SIZES,
} from "@/lib/challan-template";
import { ReceiptSlip, RECEIPT_SLIP_SIZE_LABELS } from "./ReceiptSlip";
import { workspacePrimary, workspaceSecondary } from "./WorkspaceDialog";
import { Receipt, Save, CheckCircle2 } from "lucide-react";

const BEHAVIORS: { value: SlipSettings["behavior"]; label: string; hint: string }[] = [
  { value: "ASK", label: "Ask every time", hint: "Show a print toggle in the Collect payment flow." },
  { value: "ALWAYS", label: "Always print slip after payment", hint: "The print dialog opens automatically for every payment." },
  { value: "NEVER", label: "Never print automatically", hint: "Receipts are recorded only; print later from the Receipts page." },
];

type BooleanSlipKey = {
  [K in keyof SlipSettings]: SlipSettings[K] extends boolean ? K : never;
}[keyof SlipSettings];

const CONTENT_TOGGLES: { key: BooleanSlipKey; label: string }[] = [
  { key: "showLogo", label: "School logo" },
  { key: "showAddress", label: "School address / phone" },
  { key: "showStudentPhoto", label: "Student photo" },
  { key: "showGuardian", label: "Guardian name" },
  { key: "showClassSectionRoll", label: "Class / section / roll" },
  { key: "showFeeItems", label: "Fee items breakdown" },
  { key: "showPreviousBalance", label: "Previous balance" },
  { key: "showRemainingBalance", label: "Remaining balance" },
  { key: "showPaymentMethod", label: "Payment method" },
  { key: "showCollector", label: "Collected-by name" },
  { key: "showQrCode", label: "QR code for verification" },
  { key: "showSignatureLine", label: "Signature / stamp line (A5 & A4)" },
];

const SAMPLE_PAYMENT = {
  receiptNumber: "REC-2026-000123",
  amountPKR: 12500,
  balanceAfterPKR: 0,
  paidAt: new Date().toISOString(),
  paymentMethod: "Cash",
  collectedByUserName: "Ayesha Khan",
  studentId: {
    name: "Muhammad Abdullah Khan Niazi",
    admissionNumber: "ADM-2481",
    className: "Grade 7",
    sectionName: "A",
    rollNumber: "12",
    parentInfo: { fatherName: "Khan Zaman Niazi" },
    photoUrl: "",
  },
  challanId: {
    month: "2026-12",
    previousBalance: 1500,
    feeBreakdown: { tuitionFee: 10000, examFee: 1000, transportFee: 1500 },
  },
  documentSnapshot: {
    school: {
      name: "Bright Future Public School",
      address: "12-A, Main Boulevard, Gulberg III, Lahore",
      phone: "+92 300 1234567",
      email: "office@brightfuture.edu.pk",
    },
  },
};

export function ReceiptSlipSettings() {
  const { user } = useAuth();
  const canEdit = Boolean(
    user?.permissions?.includes("fees.update") &&
      ["SCHOOL_ADMIN", "FINANCE"].includes(String(user?.userType)),
  );
  const [draft, setDraft] = useState<SlipSettings>(() => defaultReceiptSlipSettings());
  const [revision, setRevision] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await financeApi.getReceiptSlipSettings();
      setDraft(response.data.settings);
      setRevision(response.data.revision);
    } catch (e: any) {
      setError(e?.message || "Unable to load receipt slip settings.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const update = <K extends keyof SlipSettings>(key: K, value: SlipSettings[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || revision === null) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await financeApi.updateReceiptSlipSettings({ revision, settings: draft });
      setRevision(response.data.revision);
      setDraft(response.data.settings);
      setNotice("Receipt & slip settings saved and audit-logged.");
      setTimeout(() => setNotice(""), 4000);
    } catch (e: any) {
      setError(e?.message || "Unable to save receipt slip settings.");
      if (/reload|changed in another session/i.test(e?.message || "")) void load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-5">
      <div className="mb-4 flex items-start gap-2 border-b border-zinc-200 pb-3">
        <Receipt className="mt-0.5 h-5 w-5 text-school-primary" />
        <div>
          <h2 className="text-lg font-black text-zinc-950">Receipt &amp; slip settings</h2>
          <p className="text-xs text-zinc-500">
            A receipt record is always created for accounting. These options only
            control whether a printable slip is produced and how it looks.
          </p>
        </div>
      </div>

      {!canEdit && (
        <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-800">
          Only the school administrator or finance account (fees.update) can change these settings.
        </p>
      )}
      {error && (
        <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-800">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4" /> {notice}
        </p>
      )}

      {loading ? (
        <p role="status" className="text-sm text-zinc-500">Loading receipt slip settings…</p>
      ) : (
        <form onSubmit={handleSave} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-5">
            <fieldset className="space-y-2">
              <legend className="text-xs font-bold uppercase text-zinc-700">Receipt slip behaviour</legend>
              {BEHAVIORS.map((option) => (
                <label key={option.value} className="flex items-start gap-2 text-sm">
                  <input
                    type="radio"
                    name="receipt-slip-behavior"
                    value={option.value}
                    checked={draft.behavior === option.value}
                    disabled={!canEdit}
                    onChange={() => update("behavior", option.value)}
                    className="mt-1 accent-school-primary"
                  />
                  <span>
                    <span className="font-semibold text-zinc-800">{option.label}</span>
                    <span className="block text-xs text-zinc-500">{option.hint}</span>
                  </span>
                </label>
              ))}
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-3">
              <label className="grid gap-1 text-xs font-bold uppercase text-zinc-700">
                Default slip size
                <select
                  value={draft.slipSize}
                  disabled={!canEdit}
                  onChange={(e) => update("slipSize", e.target.value as SlipSettings["slipSize"])}
                  className="min-h-11 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm font-normal normal-case"
                >
                  {RECEIPT_SLIP_SIZES.map((size) => (
                    <option key={size} value={size}>{RECEIPT_SLIP_SIZE_LABELS[size]}</option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-xs font-bold uppercase text-zinc-700">
                Copies
                <select
                  value={draft.copies}
                  disabled={!canEdit}
                  onChange={(e) => update("copies", Number(e.target.value) as 1 | 2)}
                  className="min-h-11 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm font-normal normal-case"
                >
                  <option value={1}>1 copy</option>
                  <option value={2}>2 copies (School + Parent)</option>
                </select>
              </label>
              <label className="grid gap-1 text-xs font-bold uppercase text-zinc-700">
                Language
                <select
                  value={draft.language}
                  disabled={!canEdit}
                  onChange={(e) => update("language", e.target.value as SlipSettings["language"])}
                  className="min-h-11 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm font-normal normal-case"
                >
                  <option value="EN">English</option>
                  <option value="UR">Urdu (RTL)</option>
                  <option value="BILINGUAL">Bilingual</option>
                </select>
              </label>
            </div>

            <fieldset className="space-y-2">
              <legend className="text-xs font-bold uppercase text-zinc-700">Slip content</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {CONTENT_TOGGLES.map((toggle) => (
                  <label key={toggle.key} className="flex items-center gap-2 text-sm text-zinc-700">
                    <input
                      type="checkbox"
                      checked={Boolean(draft[toggle.key])}
                      disabled={!canEdit}
                      onChange={(e) => update(toggle.key, e.target.checked)}
                      className="h-4 w-4 accent-school-primary"
                    />
                    {toggle.label}
                  </label>
                ))}
              </div>
            </fieldset>

            <label className="grid gap-1 text-xs font-bold uppercase text-zinc-700">
              Custom footer text
              <input
                maxLength={300}
                value={draft.footerText}
                disabled={!canEdit}
                onChange={(e) => update("footerText", e.target.value)}
                className="min-h-11 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm font-normal normal-case"
                placeholder="Fee once paid is non-refundable."
              />
            </label>

            {draft.showQrCode && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                TODO: a public receipt verification endpoint is not available yet, so
                the verification QR is reserved and will stay hidden until it is wired up.
              </p>
            )}

            {canEdit && (
              <button type="submit" disabled={busy} className={workspacePrimary}>
                <Save size={16} />
                {busy ? "Saving…" : "Save receipt & slip settings"}
              </button>
            )}
          </div>

          <div className="space-y-2">
            <p className="text-xs font-bold uppercase text-zinc-700">Live preview (sample data)</p>
            <div className="max-h-[560px] overflow-auto rounded-lg border border-zinc-200 bg-zinc-100 p-3">
              <div className="mx-auto w-fit bg-white shadow-sm">
                <ReceiptSlip payment={SAMPLE_PAYMENT} settings={draft} size={draft.slipSize} />
              </div>
            </div>
          </div>
        </form>
      )}
    </section>
  );
}
