"use client";
import {TableScroll} from "@/components/TableScroll";
import { Card, CardHeader, EmptyState, Modal, Pagination, Badge, btnGhost, btnPrimary, inputCls, labelCls } from "@/components/super-admin/ui";
import { PageHeading, LoadingOverview } from "@/components/ProductUI";
import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Search, Key } from "lucide-react";
import { superAdminApi } from "@/lib/superAdminApi";

const ROLES = ["", "SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER", "FINANCE", "EXAM_STAFF", "RECEPTIONIST", "PARENT"];
const STATUSES = ["", "ACTIVE", "PENDING_APPROVAL", "DEACTIVATED", "SUSPENDED"];

export default function UsersPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [emailTarget, setEmailTarget] = useState<any | null>(null);
  const [newEmail, setNewEmail] = useState("");
  const [emailBusy, setEmailBusy] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => { setDebounced(search); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const res = await superAdminApi.getAllUsers({
        search: debounced || undefined, role: roleFilter || undefined,
        status: statusFilter || undefined, page, limit: 25,
      });
      const d = res.data || {};
      setUsers(d.items || []); setTotal(d.total || 0); setPages(d.pages || 1);
    } catch (e: any) { setError(e.message || "Unable to load users."); setUsers([]); }
    finally { setLoading(false); }
  }, [debounced, roleFilter, statusFilter, page]);

  useEffect(() => { void load(); }, [load]);

  const handleResetPassword = async (userId: string, email: string) => {
    try {
      const res = await superAdminApi.resetAdminPassword(userId);
      setNotice(`Password reset for ${email}. Temporary password: ${res.data?.tempPassword || "generated"}`);
      setError("");
    } catch (err: any) {
      setError(err.message || `Could not reset the password for ${email}.`);
    }
  };

  const submitEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailTarget || emailBusy) return;
    setEmailBusy(true); setError("");
    try {
      const res = await superAdminApi.updateUserEmail(emailTarget._id, newEmail);
      setNotice(res.message || "Email updated.");
      setEmailTarget(null); setNewEmail("");
      await load();
    } catch (err: any) { setError(err.message || "Could not update the email."); }
    finally { setEmailBusy(false); }
  };

  return <div className="space-y-6 pb-12">
    <PageHeading eyebrow="Tenants" title="Platform Users" description="Every user account across all schools — search, filter and manage access."
      actions={<button onClick={load} className="p-2.5 bg-white border border-zinc-200 rounded-xl hover:bg-zinc-50"><RefreshCw size={16} className={loading ? "animate-spin" : ""}/></button>}/>

    {error && <p role="alert" className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-800">{error}</p>}
    {notice && <p role="status" className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-800 flex justify-between items-center">{notice}<button onClick={() => setNotice(null)} className="text-xs font-bold">Dismiss</button></p>}

    <Card>
      <CardHeader title="User Directory" subtitle={`${total.toLocaleString()} users`} />
      <div className="flex flex-col lg:flex-row gap-3 border-b border-zinc-100 p-4">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2"/>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name or email…" className={inputCls + " pl-9"}/>
        </div>
        <select value={roleFilter} onChange={e => { setRoleFilter(e.target.value); setPage(1); }} className={inputCls + " lg:w-48"}>
          {ROLES.map(r => <option key={r} value={r}>{r ? r.replace(/_/g, " ") : "All roles"}</option>)}
        </select>
        <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }} className={inputCls + " lg:w-44"}>
          {STATUSES.map(s => <option key={s} value={s}>{s ? s.replace(/_/g, " ") : "All statuses"}</option>)}
        </select>
      </div>

      {loading ? <LoadingOverview label="Loading users"/> : (
        <div className="overflow-x-auto">
          <TableScroll><table className="w-full min-w-[800px] text-left text-sm">
            <thead className="bg-zinc-50 text-[10px] uppercase tracking-wider text-zinc-500">
              <tr>{["User","Role","School","Status","Joined","Actions"].map(h => <th key={h} className="px-4 py-3">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {users.length === 0 && <tr><td colSpan={6}><EmptyState title="No users found"/></td></tr>}
              {users.map((u: any) => (
                <tr key={u._id} className="hover:bg-zinc-50/60">
                  <td className="px-4 py-3">
                    <p className="font-bold text-zinc-900">{u.name}</p>
                    <p className="text-[11px] font-mono text-zinc-400">{u.email}</p>
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold">{u.userType?.replace(/_/g," ")}</td>
                  <td className="px-4 py-3 text-xs text-zinc-600">{u.schoolId?.name || <span className="text-zinc-400">Platform</span>}</td>
                  <td className="px-4 py-3"><Badge value={u.status}/></td>
                  <td className="px-4 py-3 text-xs text-zinc-500">{u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "—"}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      {u.userType !== "SUPER_ADMIN" && (
                        <button onClick={() => void handleResetPassword(u._id, u.email)} className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-red-600 bg-red-50 hover:bg-red-100 border border-red-100 rounded-lg">
                          <Key size={12}/>Reset password
                        </button>
                      )}
                      <button onClick={() => { setEmailTarget(u); setNewEmail(""); }} className="px-2.5 py-1 text-[11px] font-semibold text-zinc-600 bg-zinc-100 hover:bg-zinc-200 rounded-lg">Edit email</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></TableScroll>
        </div>
      )}
      <Pagination page={page} pages={pages} total={total} onPage={setPage} noun="users"/>
    </Card>

    <Modal open={!!emailTarget} onClose={() => setEmailTarget(null)} title="Change user email" subtitle={emailTarget ? `${emailTarget.name} · currently ${emailTarget.email}` : ""}>
      <form onSubmit={submitEmail} className="space-y-4">
        <div><label className={labelCls}>New email address</label><input required type="email" className={inputCls} value={newEmail} onChange={e => setNewEmail(e.target.value)} placeholder="user@example.com"/></div>
        <p className="text-[11px] text-zinc-400">The user signs in with the new email from their next login. Existing sessions stay valid. This action is audit-logged.</p>
        <div className="flex justify-end gap-3 pt-2 border-t border-zinc-100">
          <button type="button" onClick={() => setEmailTarget(null)} className={btnGhost}>Cancel</button>
          <button type="submit" disabled={emailBusy} className={btnPrimary}>{emailBusy ? "Saving…" : "Update Email"}</button>
        </div>
      </form>
    </Modal>
  </div>;
}
