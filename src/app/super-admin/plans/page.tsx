"use client";
import { Card, CardHeader, Modal, btnGhost, btnPrimary, inputCls, labelCls, Badge } from "@/components/super-admin/ui";
import { PageHeading, LoadingOverview } from "@/components/ProductUI";
import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Edit3 } from "lucide-react";
import { superAdminApi } from "@/lib/superAdminApi";

export default function PlansPage() {
  const [plans, setPlans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState<any | null>(null);
  const [form, setForm] = useState<Record<string, any>>({});
  const [featureText, setFeatureText] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const res = await superAdminApi.getPlans();
      setPlans(res.data || []);
    } catch (e: any) { setError(e.message || "Unable to load plans."); setPlans([]); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  function openEdit(plan: any) {
    setEditing(plan);
    setForm({
      name: plan.name || "", priceMonthlyPKR: plan.priceMonthlyPKR ?? "", priceAnnualPKR: plan.priceAnnualPKR ?? "",
      description: plan.description || "", isActive: plan.isActive !== false,
    });
    setFeatureText((plan.features || []).join("\n"));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (!editing || busy) return;
    setBusy(true); setError("");
    try {
      const features = featureText.split("\n").map((f) => f.trim()).filter(Boolean);
      const res = await superAdminApi.upsertPlan({
        code: editing.code,
        name: form.name,
        priceMonthlyPKR: Number(form.priceMonthlyPKR) || 0,
        priceAnnualPKR: Number(form.priceAnnualPKR) || 0,
        description: form.description || "",
        features,
        isActive: !!form.isActive,
      });
      setNotice(res.message || "Plan saved."); setEditing(null); await load();
    } catch (err: any) { setError(err.message || "Could not save the plan."); }
    finally { setBusy(false); }
  }

  return <div className="space-y-8 pb-12">
    <PageHeading eyebrow="Billing" title="Subscription Plans" description="Pricing tiers and marketing features shown across the platform."
      actions={<button onClick={load} className="p-2.5 bg-white border border-zinc-200 rounded-xl hover:bg-zinc-50"><RefreshCw size={16} className={loading ? "animate-spin" : ""}/></button>}/>

    {error && <p role="alert" className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-800">{error}</p>}
    {notice && <p role="status" className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-800 flex justify-between items-center">{notice}<button onClick={() => setNotice("")} className="text-xs font-bold">Dismiss</button></p>}

    {loading ? <LoadingOverview label="Loading plans"/> : (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {plans.map((plan) => (
          <Card key={plan.code} className="flex flex-col">
            <CardHeader title={<span className="flex items-center gap-2">{plan.name}<Badge value={plan.isActive === false ? "SUSPENDED" : "ACTIVE"}/></span>}
              subtitle={plan.code}
              actions={<button onClick={() => openEdit(plan)} className="p-2 bg-zinc-50 border border-zinc-200 rounded-lg hover:bg-zinc-100" title="Edit plan"><Edit3 size={15}/></button>}/>
            <div className="p-5 space-y-4 flex-1">
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-black">PKR {Number(plan.priceMonthlyPKR || 0).toLocaleString()}</span>
                <span className="text-xs text-zinc-500">/month</span>
              </div>
              <p className="text-xs text-zinc-500">{plan.description}</p>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wide text-zinc-400 mb-2">Features ({(plan.features || []).length})</p>
                <ul className="space-y-1.5">
                  {(plan.features || []).slice(0, 12).map((f: string, i: number) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-zinc-600"><span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-red-500 shrink-0"/>{f}</li>
                  ))}
                  {(plan.features || []).length > 12 && <li className="text-[11px] text-zinc-400">+{plan.features.length - 12} more</li>}
                </ul>
              </div>
              <p className="text-[10px] text-zinc-400 pt-2 border-t border-zinc-100">Annual: PKR {Number(plan.priceAnnualPKR || 0).toLocaleString()}/mo billed annually</p>
            </div>
          </Card>
        ))}
      </div>
    )}

    <Modal open={!!editing} onClose={() => setEditing(null)} title={`Edit ${editing?.name || "Plan"}`} subtitle="Changes apply to new checkouts; existing subscriptions keep their recorded price.">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <div><label className={labelCls}>Plan name</label><input required className={inputCls} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}/></div>
          <div><label className={labelCls}>Status</label>
            <select className={inputCls} value={form.isActive ? "1" : "0"} onChange={e => setForm({ ...form, isActive: e.target.value === "1" })}>
              <option value="1">Active (selectable)</option><option value="0">Inactive (hidden)</option>
            </select>
          </div>
          <div><label className={labelCls}>Monthly price (PKR)</label><input required type="number" min={0} className={inputCls} value={form.priceMonthlyPKR} onChange={e => setForm({ ...form, priceMonthlyPKR: e.target.value })}/></div>
          <div><label className={labelCls}>Annual monthly-equiv (PKR)</label><input required type="number" min={0} className={inputCls} value={form.priceAnnualPKR} onChange={e => setForm({ ...form, priceAnnualPKR: e.target.value })}/></div>
        </div>
        <div><label className={labelCls}>Description</label><input className={inputCls} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })}/></div>
        <div><label className={labelCls}>Feature list — one per line (display text)</label><textarea rows={8} className={inputCls + " font-mono text-xs"} value={featureText} onChange={e => setFeatureText(e.target.value)}/></div>
        <p className="text-[11px] text-zinc-400">Note: feature <em>entitlements</em> (what schools can actually use) are defined by plan tier in code, not this text list. Editing here changes name, pricing, visibility and marketing copy.</p>
        <div className="flex justify-end gap-3 pt-2 border-t border-zinc-100">
          <button type="button" onClick={() => setEditing(null)} className={btnGhost}>Cancel</button>
          <button type="submit" disabled={busy} className={btnPrimary}>{busy ? "Saving…" : "Save Plan"}</button>
        </div>
      </form>
    </Modal>
  </div>;
}
