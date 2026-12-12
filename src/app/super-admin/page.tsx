"use client";
import {TableScroll} from "@/components/TableScroll";
import {PageHeading, LoadingOverview} from "@/components/ProductUI";
import {Card, CardHeader, Stat, Badge, EmptyState, fmtMoney, fmtDate, fmtDateTime, btnPrimary} from "@/components/super-admin/ui";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw, Building2, TrendingUp, Clock, AlertTriangle } from "lucide-react";
import { superAdminApi } from "@/lib/superAdminApi";

const ACTION_LABELS: Record<string, string> = {
  SCHOOL_CREATED_MANUALLY: "School created",
  SCHOOL_UPDATED: "School updated",
  SCHOOL_DELETED: "Application deleted",
  SCHOOL_APPROVED: "Application approved",
  SCHOOL_REJECTED: "Application rejected",
  ORGANIZATION_ACTIVE: "Organization activated",
  ORGANIZATION_DEACTIVATED: "Organization deactivated",
  SUBSCRIPTION_MANAGED: "Subscription changed",
  SUBSCRIPTION_STATUS_UPDATED: "Subscription status changed",
  PLAN_UPDATED: "Plan updated",
  TRIAL_EXTENDED: "Trial extended",
  PASSWORD_RESET_BY_ADMIN: "Password reset",
};

export default function SuperAdminDashboard() {
  const [period, setPeriod] = useState("month");
  const [analytics, setAnalytics] = useState<any>(null);
  const [applications, setApplications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [metrics, pending] = await Promise.all([superAdminApi.getAnalytics(period), superAdminApi.getPendingSchools()]);
      setAnalytics(metrics.data); setApplications(pending.data || []);
    } catch (e: any) { setAnalytics(null); setApplications([]); setError(e.message); }
    finally { setLoading(false); }
  }, [period]);
  useEffect(() => { void load(); }, [load]);

  async function approve(id: string) {
    if (busy) return;
    setBusy(true); setError("");
    try { const result = await superAdminApi.approveSchool(id); setNotice(result.message); await load(); }
    catch (e: any) { setError(e.message); } finally { setBusy(false); }
  }

  const planCounts = analytics?.schoolsByPlan || [];
  const maxPlan = Math.max(1, ...planCounts.map((p: any) => p.count));

  return <div className="ui-dashboard ui-dashboard--super-admin space-y-6 pb-12">
    <PageHeading eyebrow="Platform management" title="Control Center" description="Schools, subscriptions, revenue and platform activity — all live data."
      actions={<div className="flex flex-wrap items-center gap-3">
        <label className="text-xs font-semibold text-zinc-600">Period
          <select value={period} onChange={e => setPeriod(e.target.value)} className="ml-2 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold">
            {[["today","Today"],["week","This Week"],["month","This Month"],["year","This Year"]].map(([v,l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <button aria-label="Refresh metrics" disabled={loading} onClick={() => void load()} className="rounded-lg border border-zinc-200 bg-white p-2 hover:bg-zinc-50"><RefreshCw size={16} className={loading ? "animate-spin" : ""}/></button>
      </div>}/>

    {error && <p role="alert" className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-800">{error}</p>}
    {notice && <p role="status" className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-800 flex justify-between items-center">{notice}<button onClick={() => setNotice("")} className="text-xs font-bold">Dismiss</button></p>}

    {loading ? <LoadingOverview label="Loading platform metrics"/> : analytics && <>
      <section className="grid gap-4 grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Total Schools" value={analytics.totalSchools} hint={`${analytics.registeredThisMonth || 0} this month`} />
        <Stat label="Active" value={analytics.activeSchools} tone="good" />
        <Stat label="Trials" value={analytics.trialSchools} tone="warn" />
        <Stat label="Suspended / Expired" value={(analytics.suspendedSchools || 0) + (analytics.expiredSchools || 0)} tone="bad" />
        <Stat label="MRR" value={fmtMoney(analytics.mrrPKR)} hint="Active subscriptions" />
        <Stat label="Revenue · Period" value={fmtMoney(analytics.revenuePKR)} hint={`${analytics.approvedPayments || 0} payments`} />
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader title="Schools by Plan" subtitle="Current distribution across tenants" />
          <div className="p-5 space-y-3">
            {planCounts.length === 0 && <EmptyState title="No schools yet" />}
            {planCounts.map((row: any) => (
              <div key={row.plan} className="space-y-1">
                <div className="flex justify-between text-xs font-semibold"><span className="text-zinc-600">{row.plan}</span><span>{row.count}</span></div>
                <div className="h-2 rounded-full bg-zinc-100"><div className="h-2 rounded-full bg-red-600" style={{ width: `${(row.count / maxPlan) * 100}%` }}/></div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="lg:col-span-1">
          <CardHeader title="Recent Registrations" subtitle="Latest school accounts" actions={<Link href="/super-admin/schools" className="text-xs font-semibold text-red-600">View all</Link>} />
          <div className="divide-y divide-zinc-100">
            {(analytics.recentSchools || []).length === 0 && <EmptyState title="No schools registered yet" />}
            {(analytics.recentSchools || []).map((s: any) => (
              <Link key={s._id} href={`/super-admin/schools/${s._id}`} className="flex items-center justify-between px-5 py-3 hover:bg-zinc-50">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-zinc-900 truncate">{s.name}</p>
                  <p className="text-[11px] text-zinc-400">{s.code}</p>
                </div>
                <div className="text-right shrink-0"><Badge value={s.status}/><p className="text-[10px] text-zinc-400 mt-1">{fmtDate(s.createdAt)}</p></div>
              </Link>
            ))}
          </div>
        </Card>

        <Card className="lg:col-span-1">
          <CardHeader title="Recent Admin Activity" subtitle="Latest superadmin actions" actions={<Link href="/super-admin/audit-logs" className="text-xs font-semibold text-red-600">Audit log</Link>} />
          <div className="divide-y divide-zinc-100">
            {(analytics.recentActivity || []).length === 0 && <EmptyState title="No administrative activity yet" />}
            {(analytics.recentActivity || []).map((l: any, i: number) => (
              <div key={i} className="px-5 py-3">
                <p className="text-xs font-semibold text-zinc-800">{ACTION_LABELS[l.action] || l.action.replace(/_/g, " ")}</p>
                <p className="text-[11px] text-zinc-400 truncate">{l.schoolName || l.resource} · {l.actorEmail} · {fmtDateTime(l.createdAt)}</p>
              </div>
            ))}
          </div>
        </Card>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5">
          <div className="flex items-center gap-2 text-sm font-bold"><TrendingUp size={16} className="text-red-600"/>Revenue · {analytics.period}</div>
          <p className="mt-2 text-3xl font-black">{fmtMoney(analytics.revenuePKR)}</p>
          <p className="text-xs text-zinc-500 mt-1">{analytics.approvedPayments} approved payments</p>
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-2 text-sm font-bold"><Clock size={16} className="text-amber-600"/>Renewals Due</div>
          <p className="mt-2 text-3xl font-black">{analytics.renewalsDueSoon || 0}</p>
          <p className="text-xs text-zinc-500 mt-1">Subscriptions expiring within 30 days</p>
          <Link href="/super-admin/subscriptions" className="text-xs font-semibold text-red-600 mt-2 inline-block">Manage subscriptions</Link>
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-2 text-sm font-bold"><AlertTriangle size={16} className="text-sky-600"/>Pending Applications</div>
          <p className="mt-2 text-3xl font-black">{analytics.pendingSchools || 0}</p>
          <p className="text-xs text-zinc-500 mt-1">Awaiting review</p>
          <Link href="/super-admin/applications" className="text-xs font-semibold text-red-600 mt-2 inline-block">Review applications</Link>
        </Card>
      </section>
    </>}

    <Card>
      <CardHeader title="Pending School Applications" subtitle="Free-trial registrations awaiting approval" actions={<Link href="/super-admin/applications" className="text-xs font-semibold text-red-600">View all</Link>} />
      <div className="overflow-x-auto">
        <TableScroll><table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-zinc-50 text-[10px] uppercase tracking-wider text-zinc-500"><tr>{["School","Contact","Plan","Submitted","Action"].map(l => <th key={l} className="px-4 py-3">{l}</th>)}</tr></thead>
          <tbody className="divide-y divide-zinc-100">
            {applications.length === 0 && <tr><td colSpan={5}><EmptyState title="No pending applications" hint="New registration requests will appear here."/></td></tr>}
            {applications.map(item => (
              <tr key={item._id} className="hover:bg-zinc-50/60">
                <td className="px-4 py-3"><p className="font-bold text-zinc-900">{item.name}</p><p className="text-[11px] font-mono text-zinc-400">{item.code}</p></td>
                <td className="px-4 py-3 text-xs text-zinc-600">{item.adminEmail || item.email}</td>
                <td className="px-4 py-3 text-xs font-semibold">{item.registrationType === "paid" ? item.plan : "Free Trial"}</td>
                <td className="px-4 py-3 text-xs text-zinc-500">{fmtDate(item.createdAt)}</td>
                <td className="px-4 py-3">{item.registrationType === "paid"
                  ? <Link href="/super-admin/payments" className="text-xs font-semibold text-red-600">Review Payment</Link>
                  : <button disabled={busy} onClick={() => void approve(item._id)} className={btnPrimary}>Approve</button>}</td>
              </tr>
            ))}
          </tbody>
        </table></TableScroll>
      </div>
    </Card>
  </div>;
}
