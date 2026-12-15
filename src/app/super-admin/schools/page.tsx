"use client";
import {TableScroll} from "@/components/TableScroll";
import OrganizationAccountControl from "@/components/OrganizationAccountControl";
import { apiFetch } from "@/lib/api";
import {
  Badge, Card, CardHeader, EmptyState, Modal, Pagination, Stat,
  btnDanger, btnGhost, btnPrimary, inputCls, labelCls, fmtDate, fmtMoney,
} from "@/components/super-admin/ui";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { PageHeading, LoadingOverview } from "@/components/ProductUI";
import { Building2, Plus, Search, RefreshCw } from "lucide-react";
import { superAdminApi } from "@/lib/superAdminApi";

const STATUSES = ["", "TRIAL", "ACTIVE", "PENDING_APPROVAL", "SUSPENDED", "EXPIRED", "TRIAL_EXPIRED", "PAST_DUE", "CANCELLED"];
const PLANS = ["", "FREE_TRIAL", "STARTER", "PROFESSIONAL", "ENTERPRISE"];
const emptyCreate = {
  schoolName: "", schoolEmail: "", schoolPhone: "", schoolAddress: "",
  studentCountRange: "201-500", teacherCount: 0,
  adminName: "", adminEmail: "", adminPhone: "", password: "",
  plan: "STARTER", status: "ACTIVE", billingCycle: "monthly", trialDays: 14,
  currentPeriodEnd: "", price: "", adminNotes: "",
};
const emptyEdit = { name: "", email: "", phone: "", address: "", studentCountRange: "", teacherCount: "", adminNotes: "", logoUrl: "", dateFormat: "" };

export default function SuperAdminSchoolsPage() {
  const [schools, setSchools] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [planFilter, setPlanFilter] = useState("");
  const [sort, setSort] = useState("createdAt");
  const [order, setOrder] = useState("desc");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const [modal, setModal] = useState<"create" | "edit" | "subscription" | "delete" | null>(null);
  const [selected, setSelected] = useState<any | null>(null);
  const [createForm, setCreateForm] = useState<any>({ ...emptyCreate });
  const [editForm, setEditForm] = useState({ ...emptyEdit });
  const [subForm, setSubForm] = useState<Record<string, any>>({});
  const [credentials, setCredentials] = useState<{ email: string; temporaryPassword: string } | null>(null);

  useEffect(() => {
    const t = setTimeout(() => { setDebounced(search); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const fetchSchools = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const res = await superAdminApi.getAllSchools({
        search: debounced || undefined, status: statusFilter || undefined, plan: planFilter || undefined,
        sort, order, page, limit: 15,
      });
      const d = res.data || {};
      setSchools(d.items || []); setTotal(d.total || 0); setPages(d.pages || 1);
    } catch (e: any) { setError(e.message || "Unable to load schools."); }
    finally { setLoading(false); }
  }, [debounced, statusFilter, planFilter, sort, order, page]);

  useEffect(() => { void fetchSchools(); }, [fetchSchools]);

  function openCreate() { setCreateForm({ ...emptyCreate }); setModal("create"); setCredentials(null); }
  function openEdit(s: any) {
    setSelected(s);
    setEditForm({
      name: s.name || "", email: s.email || "", phone: s.phone || "", address: s.address || "",
      studentCountRange: s.studentCountRange || "", teacherCount: s.teacherCount ?? "",
      adminNotes: s.adminNotes || "", logoUrl: s.logoUrl || "", dateFormat: s.dateFormat || "",
    });
    setModal("edit");
  }
  function openSubscription(s: any) {
    setSelected(s);
    setSubForm({ plan: s.plan || "STARTER", status: s.status || "ACTIVE", billingCycle: "monthly", currentPeriodEnd: "", price: "", extendDays: "", paymentStatus: "" });
    setModal("subscription");
  }

  async function submitCreate(e: React.FormEvent) {
    e.preventDefault(); if (busy) return;
    setBusy(true); setError("");
    try {
      const payload: any = { ...createForm };
      payload.teacherCount = Number(payload.teacherCount) || 0;
      if (payload.price === "") delete payload.price; else payload.price = Number(payload.price);
      if (payload.currentPeriodEnd === "") delete payload.currentPeriodEnd;
      else payload.currentPeriodEnd = new Date(payload.currentPeriodEnd).toISOString();
      if (payload.trialDays === "") delete payload.trialDays;
      if (!payload.password) delete payload.password;
      const res = await superAdminApi.createSchool(payload);
      setCredentials(res.data?.credentials || null);
      setNotice(res.message || "School created.");
      if (!credentials) { setModal(null); }
      await fetchSchools();
    } catch (err: any) { setError(err.message || "Could not create the school."); }
    finally { setBusy(false); }
  }

  async function submitEdit(e: React.FormEvent) {
    e.preventDefault(); if (!selected || busy) return;
    setBusy(true); setError("");
    try {
      const payload: any = {};
      for (const [k, v] of Object.entries(editForm)) if (v !== "" && v !== undefined) payload[k] = k === "teacherCount" ? Number(v) : v;
      const res = await superAdminApi.updateSchool(selected._id, payload);
      setNotice(res.message || "School updated."); setModal(null); await fetchSchools();
    } catch (err: any) { setError(err.message || "Could not update the school."); }
    finally { setBusy(false); }
  }

  async function submitSubscription(e: React.FormEvent) {
    e.preventDefault(); if (!selected || busy) return;
    setBusy(true); setError("");
    try {
      const payload: any = {};
      if (subForm.plan) payload.plan = subForm.plan;
      if (subForm.status) payload.status = subForm.status;
      if (subForm.billingCycle) payload.billingCycle = subForm.billingCycle;
      if (subForm.currentPeriodEnd) payload.currentPeriodEnd = new Date(subForm.currentPeriodEnd).toISOString();
      if (subForm.price !== "" && subForm.price !== undefined) payload.price = Number(subForm.price);
      if (subForm.extendDays !== "" && subForm.extendDays !== undefined) payload.extendDays = Number(subForm.extendDays);
      if (subForm.paymentStatus) payload.paymentStatus = subForm.paymentStatus;
      const res = await superAdminApi.manageSubscription(selected._id, payload);
      setNotice(res.message || "Subscription updated."); setModal(null); await fetchSchools();
    } catch (err: any) { setError(err.message || "Could not update the subscription."); }
    finally { setBusy(false); }
  }

  async function submitDelete(e: React.FormEvent) {
    e.preventDefault(); if (!selected || busy) return;
    setBusy(true); setError("");
    try {
      const res = await superAdminApi.deleteSchool(selected._id);
      setNotice(res.message || "Application deleted."); setModal(null); await fetchSchools();
    } catch (err: any) { setError(err.message || "Could not delete the application."); }
    finally { setBusy(false); }
  }

  const counts = schools.reduce((acc: any, s) => { acc[s.status] = (acc[s.status] || 0) + 1; return acc; }, {});

  return <div className="space-y-6 pb-12">
    <PageHeading eyebrow="Tenants" title="School Management" description="Create, edit, subscribe and control every school account on the platform."
      actions={<button onClick={openCreate} className={btnPrimary + " inline-flex items-center gap-2"}><Plus size={15}/>New School</button>}/>

    {error && <p role="alert" className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-800">{error}</p>}
    {notice && <p role="status" className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-800 flex justify-between items-center">{notice}<button onClick={() => setNotice("")} className="text-xs font-bold">Dismiss</button></p>}

    <section className="grid gap-4 grid-cols-2 md:grid-cols-4">
      <Stat label="Schools (page)" value={total} hint="matching current filters" />
      <Stat label="Active" value={counts.ACTIVE || 0} tone="good" />
      <Stat label="Pending" value={counts.PENDING_APPROVAL || 0} tone="warn" />
      <Stat label="Suspended" value={(counts.SUSPENDED || 0) + (counts.EXPIRED || 0)} tone="bad" />
    </section>

    <Card>
      <CardHeader title="Directory" subtitle={`${total.toLocaleString()} schools`} actions={
        <button onClick={fetchSchools} className="p-2 bg-zinc-50 border border-zinc-200 rounded-lg hover:bg-zinc-100"><RefreshCw size={15} className={loading ? "animate-spin" : ""}/></button>
      }/>
      <div className="flex flex-col lg:flex-row gap-3 border-b border-zinc-100 p-4">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2"/>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, email or code…" className={inputCls + " pl-9"}/>
        </div>
        <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }} className={inputCls + " lg:w-48"}>
          {STATUSES.map(s => <option key={s} value={s}>{s ? s.replace(/_/g, " ") : "All statuses"}</option>)}
        </select>
        <select value={planFilter} onChange={e => { setPlanFilter(e.target.value); setPage(1); }} className={inputCls + " lg:w-44"}>
          {PLANS.map(p => <option key={p} value={p}>{p ? p.replace(/_/g, " ") : "All plans"}</option>)}
        </select>
        <select value={`${sort}:${order}`} onChange={e => { const [s, o] = e.target.value.split(":"); setSort(s); setOrder(o); }} className={inputCls + " lg:w-44"}>
          <option value="createdAt:desc">Newest first</option>
          <option value="createdAt:asc">Oldest first</option>
          <option value="name:asc">Name A–Z</option>
          <option value="name:desc">Name Z–A</option>
          <option value="status:asc">Status</option>
        </select>
      </div>

      {loading ? <LoadingOverview label="Loading schools"/> : (
        <div className="overflow-x-auto">
          <TableScroll><table className="w-full min-w-[960px] text-left text-sm">
            <thead className="bg-zinc-50 text-[10px] uppercase tracking-wider text-zinc-500">
              <tr>{["School","Contact","Plan","Status","Account","Subscription","Actions"].map(h => <th key={h} className="px-4 py-3">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {schools.length === 0 && <tr><td colSpan={7}><EmptyState title="No schools found" hint="Adjust filters or create a new school account."/></td></tr>}
              {schools.map(s => (
                <tr key={s._id} className="hover:bg-zinc-50/60">
                  <td className="px-4 py-3">
                    <Link href={`/super-admin/schools/${s._id}`} className="font-bold text-zinc-900 hover:text-red-700">{s.name}</Link>
                    <p className="text-[11px] font-mono text-zinc-400">{s.code}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-zinc-600">{s.email}<p className="text-zinc-400">{s.phone}</p></td>
                  <td className="px-4 py-3"><Badge value={s.plan}/></td>
                  <td className="px-4 py-3"><Badge value={s.status}/></td>
                  <td className="px-4 py-3"><Badge value={s.accountStatus || "ACTIVE"}/></td>
                  <td className="px-4 py-3 text-xs text-zinc-500">{fmtDate(s.trialEndsAt)}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Link href={`/super-admin/schools/${s._id}`} className="px-2 py-1 text-[11px] font-semibold text-zinc-600 hover:text-zinc-950 bg-zinc-100 hover:bg-zinc-200 rounded-lg">View</Link>
                      <button onClick={() => openEdit(s)} className="px-2 py-1 text-[11px] font-semibold text-zinc-600 hover:text-zinc-950 bg-zinc-100 hover:bg-zinc-200 rounded-lg">Edit</button>
                      <button onClick={() => openSubscription(s)} className="px-2 py-1 text-[11px] font-semibold text-zinc-700 hover:text-zinc-950 bg-zinc-100 hover:bg-zinc-200 rounded-lg">Subscription</button>
                      <OrganizationAccountControl school={s} onChanged={fetchSchools}/>
                      {s.status === "PENDING_APPROVAL" && (
                        <button onClick={() => { setSelected(s); setModal("delete"); }} className="px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50 bg-red-50/60 border border-red-100 rounded-lg">Delete</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></TableScroll>
        </div>
      )}
      <Pagination page={page} pages={pages} total={total} onPage={setPage} noun="schools"/>
    </Card>

    {/* CREATE MODAL */}
    <Modal open={modal === "create"} onClose={() => setModal(null)} title="Create School Account" subtitle="Manual onboarding — no registration request needed" wide>
      {credentials ? (
        <div className="space-y-4">
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-900">
            <p className="font-bold">School created successfully.</p>
            <p className="mt-1 text-xs">Share these credentials with the school owner through a secure channel. The temporary password is shown only once.</p>
          </div>
          <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-4 text-xs space-y-1 font-mono">
            <p>Admin email: {credentials.email}</p>
            <p>Temporary password: <span className="font-bold">{credentials.temporaryPassword}</span></p>
          </div>
          <div className="flex justify-end gap-3"><button onClick={() => { setModal(null); setCredentials(null); }} className={btnPrimary}>Done</button></div>
        </div>
      ) : (
        <form onSubmit={submitCreate} className="space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2"><label className={labelCls}>School Name *</label><input required className={inputCls} value={createForm.schoolName} onChange={e => setCreateForm({ ...createForm, schoolName: e.target.value })}/></div>
            <div><label className={labelCls}>School Email *</label><input required type="email" className={inputCls} value={createForm.schoolEmail} onChange={e => setCreateForm({ ...createForm, schoolEmail: e.target.value })}/></div>
            <div><label className={labelCls}>School Phone *</label><input required className={inputCls} value={createForm.schoolPhone} onChange={e => setCreateForm({ ...createForm, schoolPhone: e.target.value })}/></div>
            <div className="sm:col-span-2"><label className={labelCls}>Address *</label><input required className={inputCls} value={createForm.schoolAddress} onChange={e => setCreateForm({ ...createForm, schoolAddress: e.target.value })}/></div>
            <div><label className={labelCls}>Est. Students</label>
              <select className={inputCls} value={createForm.studentCountRange} onChange={e => setCreateForm({ ...createForm, studentCountRange: e.target.value })}>
                {["1-200","201-500","501-1000","1000+"].map(v => <option key={v}>{v}</option>)}
              </select>
            </div>
            <div><label className={labelCls}>Teachers</label><input type="number" min={0} className={inputCls} value={createForm.teacherCount} onChange={e => setCreateForm({ ...createForm, teacherCount: e.target.value })}/></div>
          </div>
          <div className="border-t border-zinc-100 pt-4">
            <p className="text-xs font-bold text-zinc-700 mb-3">School Owner / Admin</p>
            <div className="grid sm:grid-cols-2 gap-4">
              <div><label className={labelCls}>Full Name *</label><input required className={inputCls} value={createForm.adminName} onChange={e => setCreateForm({ ...createForm, adminName: e.target.value })}/></div>
              <div><label className={labelCls}>Email *</label><input required type="email" className={inputCls} value={createForm.adminEmail} onChange={e => setCreateForm({ ...createForm, adminEmail: e.target.value })}/></div>
              <div><label className={labelCls}>Phone</label><input className={inputCls} value={createForm.adminPhone} onChange={e => setCreateForm({ ...createForm, adminPhone: e.target.value })}/></div>
              <div><label className={labelCls}>Password (min 12 — blank = auto-generate)</label><input type="text" className={inputCls} value={createForm.password} onChange={e => setCreateForm({ ...createForm, password: e.target.value })} placeholder="Leave blank to generate"/></div>
            </div>
          </div>
          <div className="border-t border-zinc-100 pt-4">
            <p className="text-xs font-bold text-zinc-700 mb-3">Subscription</p>
            <div className="grid sm:grid-cols-3 gap-4">
              <div><label className={labelCls}>Plan</label>
                <select className={inputCls} value={createForm.plan} onChange={e => setCreateForm({ ...createForm, plan: e.target.value })}>
                  {["STARTER","PROFESSIONAL","ENTERPRISE"].map(p => <option key={p}>{p}</option>)}
                </select>
              </div>
              <div><label className={labelCls}>Status</label>
                <select className={inputCls} value={createForm.status} onChange={e => setCreateForm({ ...createForm, status: e.target.value })}>
                  {["ACTIVE","TRIAL","SUSPENDED","EXPIRED","PENDING_APPROVAL"].map(s => <option key={s} value={s}>{s.replace(/_/g," ")}</option>)}
                </select>
              </div>
              <div><label className={labelCls}>Billing</label>
                <select className={inputCls} value={createForm.billingCycle} onChange={e => setCreateForm({ ...createForm, billingCycle: e.target.value })}>
                  <option value="monthly">Monthly</option><option value="annual">Annual</option>
                </select>
              </div>
              {createForm.status === "TRIAL" && <div><label className={labelCls}>Trial days</label><input type="number" min={1} max={365} className={inputCls} value={createForm.trialDays} onChange={e => setCreateForm({ ...createForm, trialDays: e.target.value })}/></div>}
              {createForm.status !== "TRIAL" && createForm.status !== "PENDING_APPROVAL" && <div><label className={labelCls}>Expiry date (optional)</label><input type="date" className={inputCls} value={createForm.currentPeriodEnd} onChange={e => setCreateForm({ ...createForm, currentPeriodEnd: e.target.value })}/></div>}
              <div><label className={labelCls}>Custom price/mo (optional)</label><input type="number" min={0} className={inputCls} value={createForm.price} onChange={e => setCreateForm({ ...createForm, price: e.target.value })} placeholder="Plan default"/></div>
            </div>
          </div>
          <div><label className={labelCls}>Internal notes</label><textarea rows={2} className={inputCls} value={createForm.adminNotes} onChange={e => setCreateForm({ ...createForm, adminNotes: e.target.value })} placeholder="Visible only to superadmins"/></div>
          <div className="flex justify-end gap-3 pt-2 border-t border-zinc-100">
            <button type="button" onClick={() => setModal(null)} className={btnGhost}>Cancel</button>
            <button type="submit" disabled={busy} className={btnPrimary}>{busy ? "Creating…" : "Create School"}</button>
          </div>
        </form>
      )}
    </Modal>

    {/* EDIT MODAL */}
    <Modal open={modal === "edit" && !!selected} onClose={() => setModal(null)} title={`Edit ${selected?.name || "School"}`} subtitle="Profile and contact details">
      <form onSubmit={submitEdit} className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2"><label className={labelCls}>School Name</label><input className={inputCls} value={editForm.name} onChange={e => setEditForm({ ...editForm, name: e.target.value })}/></div>
          <div><label className={labelCls}>Email</label><input type="email" className={inputCls} value={editForm.email} onChange={e => setEditForm({ ...editForm, email: e.target.value })}/></div>
          <div><label className={labelCls}>Phone</label><input className={inputCls} value={editForm.phone} onChange={e => setEditForm({ ...editForm, phone: e.target.value })}/></div>
          <div className="sm:col-span-2"><label className={labelCls}>Address</label><input className={inputCls} value={editForm.address} onChange={e => setEditForm({ ...editForm, address: e.target.value })}/></div>
          <div><label className={labelCls}>Student range</label>
            <select className={inputCls} value={editForm.studentCountRange} onChange={e => setEditForm({ ...editForm, studentCountRange: e.target.value })}>
              <option value="">—</option>{["1-200","201-500","501-1000","1000+"].map(v => <option key={v}>{v}</option>)}
            </select>
          </div>
          <div><label className={labelCls}>Teachers</label><input type="number" min={0} className={inputCls} value={editForm.teacherCount} onChange={e => setEditForm({ ...editForm, teacherCount: e.target.value })}/></div>
          <div className="sm:col-span-2"><label className={labelCls}>Logo URL</label><input className={inputCls} value={editForm.logoUrl} onChange={e => setEditForm({ ...editForm, logoUrl: e.target.value })}/></div>
        </div>
        <div><label className={labelCls}>Internal notes</label><textarea rows={2} className={inputCls} value={editForm.adminNotes} onChange={e => setEditForm({ ...editForm, adminNotes: e.target.value })}/></div>
        <div className="flex justify-end gap-3 pt-2 border-t border-zinc-100">
          <button type="button" onClick={() => setModal(null)} className={btnGhost}>Cancel</button>
          <button type="submit" disabled={busy} className={btnPrimary}>{busy ? "Saving…" : "Save Changes"}</button>
        </div>
      </form>
    </Modal>

    {/* SUBSCRIPTION MODAL */}
    <Modal open={modal === "subscription" && !!selected} onClose={() => setModal(null)} title={`Subscription — ${selected?.name || ""}`} subtitle="Plan, status, billing and expiry. Changes apply immediately and are audit-logged." wide>
      <form onSubmit={submitSubscription} className="space-y-4">
        <div className="grid sm:grid-cols-3 gap-4">
          <div><label className={labelCls}>Plan</label>
            <select className={inputCls} value={subForm.plan} onChange={e => setSubForm({ ...subForm, plan: e.target.value })}>
              {PLANS.filter(Boolean).map(p => <option key={p} value={p}>{p.replace(/_/g," ")}</option>)}
            </select>
          </div>
          <div><label className={labelCls}>Status</label>
            <select className={inputCls} value={subForm.status} onChange={e => setSubForm({ ...subForm, status: e.target.value })}>
              {STATUSES.filter(Boolean).map(s => <option key={s} value={s}>{s.replace(/_/g," ")}</option>)}
            </select>
          </div>
          <div><label className={labelCls}>Billing cycle</label>
            <select className={inputCls} value={subForm.billingCycle} onChange={e => setSubForm({ ...subForm, billingCycle: e.target.value })}>
              <option value="monthly">Monthly</option><option value="annual">Annual</option>
            </select>
          </div>
          <div><label className={labelCls}>Custom price / mo</label><input type="number" min={0} className={inputCls} value={subForm.price} onChange={e => setSubForm({ ...subForm, price: e.target.value })} placeholder="Plan default"/></div>
          <div><label className={labelCls}>Extend by days</label><input type="number" min={1} max={3650} className={inputCls} value={subForm.extendDays} onChange={e => setSubForm({ ...subForm, extendDays: e.target.value })} placeholder="e.g. 30"/></div>
          <div><label className={labelCls}>Payment status</label>
            <select className={inputCls} value={subForm.paymentStatus} onChange={e => setSubForm({ ...subForm, paymentStatus: e.target.value })}>
              <option value="">— keep —</option><option value="PAID">Paid</option><option value="UNPAID">Unpaid</option><option value="FAILED">Failed</option>
            </select>
          </div>
          <div className="sm:col-span-3"><label className={labelCls}>Custom expiry date (leave blank to keep current)</label><input type="date" className={inputCls} value={subForm.currentPeriodEnd} onChange={e => setSubForm({ ...subForm, currentPeriodEnd: e.target.value })}/></div>
        </div>
        <p className="text-[11px] text-zinc-400">Plan changes update feature access and capacity limits immediately. School data is never touched.</p>
        <div className="flex justify-end gap-3 pt-2 border-t border-zinc-100">
          <button type="button" onClick={() => setModal(null)} className={btnGhost}>Cancel</button>
          <button type="submit" disabled={busy} className={btnPrimary}>{busy ? "Applying…" : "Apply Changes"}</button>
        </div>
      </form>
    </Modal>

    {/* DELETE MODAL */}
    <Modal open={modal === "delete" && !!selected} onClose={() => setModal(null)} title="Delete Pending Application" subtitle="This permanently removes the application">
      <form onSubmit={submitDelete} className="space-y-4">
        <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-xs text-red-900 space-y-1">
          <p className="font-bold">{selected?.name}</p>
          <p>This deletes the school record, its admin user and subscription. Only unapproved (PENDING) applications can be deleted — reviewed schools can only be deactivated.</p>
        </div>
        <div className="flex justify-end gap-3">
          <button type="button" onClick={() => setModal(null)} className={btnGhost}>Cancel</button>
          <button type="submit" disabled={busy} className={btnDanger}>{busy ? "Deleting…" : "Delete Application"}</button>
        </div>
      </form>
    </Modal>
  </div>;
}
