"use client";
import {TableScroll} from "@/components/TableScroll";
import {
  Badge, Card, CardHeader, EmptyState, Modal, Pagination,
  btnGhost, btnPrimary, inputCls, labelCls, fmtDate,
} from "@/components/super-admin/ui";
import { PageHeading, LoadingOverview } from "@/components/ProductUI";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw, Search } from "lucide-react";
import { superAdminApi } from "@/lib/superAdminApi";

const STATUSES = ["", "ACTIVE", "TRIAL", "TRIAL_EXPIRED", "PENDING_APPROVAL", "PAST_DUE", "SUSPENDED", "EXPIRED", "CANCELLED"];
const PLANS = ["", "FREE_TRIAL", "STARTER", "PROFESSIONAL", "ENTERPRISE"];

export default function SubscriptionsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [planFilter, setPlanFilter] = useState("");
  const [expiring, setExpiring] = useState(false);
  const [modal, setModal] = useState<any | null>(null);
  const [form, setForm] = useState<Record<string, any>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 350);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const res = await superAdminApi.getSubscriptions({
        search: debounced || undefined, status: statusFilter || undefined,
        plan: planFilter || undefined, expiringWithinDays: expiring ? 30 : undefined,
      });
      const d = res.data || {};
      setItems(d.items || []); setTotal(d.total || 0);
    } catch (e: any) { setError(e.message || "Unable to load subscriptions."); }
    finally { setLoading(false); }
  }, [debounced, statusFilter, planFilter, expiring]);

  useEffect(() => { void load(); }, [load]);

  function openManage(sub: any) {
    const school: any = sub.schoolId || {};
    setModal(sub);
    setForm({
      plan: sub.plan || school.plan || "STARTER",
      status: sub.status || school.status || "ACTIVE",
      billingCycle: sub.billingCycle || "monthly",
      currentPeriodEnd: sub.currentPeriodEnd ? new Date(sub.currentPeriodEnd).toISOString().slice(0, 10) : "",
      price: "", extendDays: "", paymentStatus: "",
    });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (!modal || busy) return;
    setBusy(true); setError("");
    try {
      const schoolId = modal.schoolId?._id || modal.schoolId;
      const payload: any = {};
      if (form.plan) payload.plan = form.plan;
      if (form.status) payload.status = form.status;
      if (form.billingCycle) payload.billingCycle = form.billingCycle;
      if (form.currentPeriodEnd) payload.currentPeriodEnd = new Date(form.currentPeriodEnd).toISOString();
      if (form.price !== "") payload.price = Number(form.price);
      if (form.extendDays !== "") payload.extendDays = Number(form.extendDays);
      if (form.paymentStatus) payload.paymentStatus = form.paymentStatus;
      const res = await superAdminApi.manageSubscription(schoolId, payload);
      setNotice(res.message || "Subscription updated."); setModal(null); await load();
    } catch (err: any) { setError(err.message || "Could not update the subscription."); }
    finally { setBusy(false); }
  }

  const schoolName = (sub: any) => sub.schoolId?.name || "Unknown school";

  return <div className="space-y-6 pb-12">
    <PageHeading eyebrow="Billing" title="Subscriptions" description="Every school's plan, status, billing cycle and renewal date — all changes are audit-logged."
      actions={<button onClick={load} className="p-2.5 bg-white border border-zinc-200 rounded-xl hover:bg-zinc-50"><RefreshCw size={16} className={loading ? "animate-spin" : ""}/></button>}/>

    {error && <p role="alert" className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-800">{error}</p>}
    {notice && <p role="status" className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-800 flex justify-between items-center">{notice}<button onClick={() => setNotice("")} className="text-xs font-bold">Dismiss</button></p>}

    <Card>
      <CardHeader title="All Subscriptions" subtitle={`${total.toLocaleString()} records`} />
      <div className="flex flex-col lg:flex-row gap-3 border-b border-zinc-100 p-4">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2"/>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search school name, code or email…" className={inputCls + " pl-9"}/>
        </div>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className={inputCls + " lg:w-48"}>
          {STATUSES.map(s => <option key={s} value={s}>{s ? s.replace(/_/g, " ") : "All statuses"}</option>)}
        </select>
        <select value={planFilter} onChange={e => setPlanFilter(e.target.value)} className={inputCls + " lg:w-44"}>
          {PLANS.map(p => <option key={p} value={p}>{p ? p.replace(/_/g, " ") : "All plans"}</option>)}
        </select>
        <label className="flex items-center gap-2 text-xs font-semibold text-zinc-600 px-2">
          <input type="checkbox" checked={expiring} onChange={e => setExpiring(e.target.checked)} className="accent-red-600"/>
          Expiring ≤ 30 days
        </label>
      </div>

      {loading ? <LoadingOverview label="Loading subscriptions"/> : (
        <div className="overflow-x-auto">
          <TableScroll><table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-zinc-50 text-[10px] uppercase tracking-wider text-zinc-500">
              <tr>{["School","Plan","Status","Billing","Price","Period End","Payment","Actions"].map(h => <th key={h} className="px-4 py-3">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {items.length === 0 && <tr><td colSpan={8}><EmptyState title="No subscriptions found"/></td></tr>}
              {items.map((sub: any) => {
                const school: any = sub.schoolId || {};
                const periodEnd = sub.currentPeriodEnd || sub.trialEndsAt;
                const expiringSoon = periodEnd && new Date(periodEnd).getTime() - Date.now() < 30 * 86400000 && new Date(periodEnd).getTime() > Date.now();
                return (
                  <tr key={sub._id} className="hover:bg-zinc-50/60">
                    <td className="px-4 py-3">
                      {school._id ? <Link href={`/super-admin/schools/${school._id}`} className="font-bold text-zinc-900 hover:text-red-700">{schoolName(sub)}</Link> : <span className="font-bold">{schoolName(sub)}</span>}
                      <p className="text-[11px] font-mono text-zinc-400">{school.code || ""}</p>
                    </td>
                    <td className="px-4 py-3"><Badge value={sub.plan}/></td>
                    <td className="px-4 py-3"><Badge value={sub.status}/></td>
                    <td className="px-4 py-3 text-xs text-zinc-600 capitalize">{sub.billingCycle || "monthly"}</td>
                    <td className="px-4 py-3 text-xs font-semibold">PKR {Number(sub.price || 0).toLocaleString()}</td>
                    <td className="px-4 py-3 text-xs">
                      <span className={expiringSoon ? "font-bold text-amber-600" : "text-zinc-600"}>{fmtDate(periodEnd)}</span>
                      {expiringSoon && <span className="ml-1 text-[10px] font-bold text-amber-600">soon</span>}
                    </td>
                    <td className="px-4 py-3"><Badge value={sub.paymentStatus}/></td>
                    <td className="px-4 py-3"><button onClick={() => openManage(sub)} className="px-2.5 py-1 text-[11px] font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg">Manage</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table></TableScroll>
        </div>
      )}
    </Card>

    <Modal open={!!modal} onClose={() => setModal(null)} title={`Manage — ${modal ? schoolName(modal) : ""}`} subtitle="Plan, status, billing and expiry. Audited." wide>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid sm:grid-cols-3 gap-4">
          <div><label className={labelCls}>Plan</label>
            <select className={inputCls} value={form.plan} onChange={e => setForm({ ...form, plan: e.target.value })}>
              {PLANS.filter(Boolean).map(p => <option key={p} value={p}>{p.replace(/_/g," ")}</option>)}
            </select>
          </div>
          <div><label className={labelCls}>Status</label>
            <select className={inputCls} value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>
              {STATUSES.filter(Boolean).map(s => <option key={s} value={s}>{s.replace(/_/g," ")}</option>)}
            </select>
          </div>
          <div><label className={labelCls}>Billing cycle</label>
            <select className={inputCls} value={form.billingCycle} onChange={e => setForm({ ...form, billingCycle: e.target.value })}>
              <option value="monthly">Monthly</option><option value="annual">Annual</option>
            </select>
          </div>
          <div><label className={labelCls}>Custom price / mo</label><input type="number" min={0} className={inputCls} value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} placeholder="Plan default"/></div>
          <div><label className={labelCls}>Extend by days</label><input type="number" min={1} max={3650} className={inputCls} value={form.extendDays} onChange={e => setForm({ ...form, extendDays: e.target.value })} placeholder="Renewal extension"/></div>
          <div><label className={labelCls}>Payment status</label>
            <select className={inputCls} value={form.paymentStatus} onChange={e => setForm({ ...form, paymentStatus: e.target.value })}>
              <option value="">— keep —</option><option value="PAID">Paid</option><option value="UNPAID">Unpaid</option><option value="FAILED">Failed</option>
            </select>
          </div>
          <div className="sm:col-span-3"><label className={labelCls}>Custom expiry date</label><input type="date" className={inputCls} value={form.currentPeriodEnd} onChange={e => setForm({ ...form, currentPeriodEnd: e.target.value })}/></div>
        </div>
        <p className="text-[11px] text-zinc-400">Current: plan {modal?.plan}, status {modal?.status}, {modal?.billingCycle} · PKR {Number(modal?.price || 0).toLocaleString()}/mo · ends {fmtDate(modal?.currentPeriodEnd || modal?.trialEndsAt)}</p>
        <div className="flex justify-end gap-3 pt-2 border-t border-zinc-100">
          <button type="button" onClick={() => setModal(null)} className={btnGhost}>Cancel</button>
          <button type="submit" disabled={busy} className={btnPrimary}>{busy ? "Applying…" : "Apply Changes"}</button>
        </div>
      </form>
    </Modal>
  </div>;
}
