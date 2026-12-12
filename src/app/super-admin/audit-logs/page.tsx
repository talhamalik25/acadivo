"use client";
import {TableScroll} from "@/components/TableScroll";
import { Card, CardHeader, EmptyState, Pagination, inputCls } from "@/components/super-admin/ui";
import { PageHeading, LoadingOverview } from "@/components/ProductUI";
import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Search } from "lucide-react";
import { superAdminApi } from "@/lib/superAdminApi";

const ACTIONS = ["", "SCHOOL_CREATED_MANUALLY", "SCHOOL_UPDATED", "SCHOOL_DELETED", "SCHOOL_APPROVED", "SCHOOL_REJECTED", "ORGANIZATION_ACTIVE", "ORGANIZATION_DEACTIVATED", "SUBSCRIPTION_MANAGED", "SUBSCRIPTION_STATUS_UPDATED", "PLAN_UPDATED", "TRIAL_EXTENDED", "PASSWORD_RESET_BY_ADMIN"];

function prettyAction(a: string) { return a.replace(/_/g, " "); }

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const t = setTimeout(() => { setDebounced(search); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const res = await superAdminApi.getAuditLogs({
        search: debounced || undefined, action: actionFilter || undefined, page, limit: 25,
      });
      const d = res.data || {};
      setLogs(d.items || []); setTotal(d.total || 0); setPages(d.pages || 1);
    } catch (e: any) { setError(e.message || "Unable to load audit logs."); setLogs([]); }
    finally { setLoading(false); }
  }, [debounced, actionFilter, page]);

  useEffect(() => { void load(); }, [load]);

  return <div className="space-y-6 pb-12">
    <PageHeading eyebrow="Security" title="Audit Log" description="Immutable record of every administrative action — who, what, when, and what changed."
      actions={<button onClick={load} className="p-2.5 bg-white border border-zinc-200 rounded-xl hover:bg-zinc-50"><RefreshCw size={16} className={loading ? "animate-spin" : ""}/></button>}/>

    {error && <p role="alert" className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-800">{error}</p>}

    <Card>
      <CardHeader title="Platform Activity" subtitle={`${total.toLocaleString()} entries`} />
      <div className="flex flex-col sm:flex-row gap-3 border-b border-zinc-100 p-4">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2"/>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search action, actor, school or resource…" className={inputCls + " pl-9"}/>
        </div>
        <select value={actionFilter} onChange={e => { setActionFilter(e.target.value); setPage(1); }} className={inputCls + " sm:w-64"}>
          {ACTIONS.map(a => <option key={a} value={a}>{a ? prettyAction(a) : "All actions"}</option>)}
        </select>
      </div>

      {loading ? <LoadingOverview label="Loading audit logs"/> : (
        <div className="overflow-x-auto">
          <TableScroll><table className="w-full min-w-[860px] text-left text-sm">
            <thead className="bg-zinc-50 text-[10px] uppercase tracking-wider text-zinc-500">
              <tr>{["When","Action","Actor","School","Details"].map(h => <th key={h} className="px-4 py-3">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {logs.length === 0 && <tr><td colSpan={5}><EmptyState title="No audit entries" hint="Administrative actions will appear here."/></td></tr>}
              {logs.map((l: any) => (
                <tr key={l._id} className="hover:bg-zinc-50/60 align-top">
                  <td className="px-4 py-3 text-xs text-zinc-500 whitespace-nowrap">{l.createdAt ? new Date(l.createdAt).toLocaleString() : "—"}</td>
                  <td className="px-4 py-3"><span className="text-xs font-bold text-zinc-800">{prettyAction(l.action)}</span></td>
                  <td className="px-4 py-3 text-xs text-zinc-600">{l.actorName}<p className="text-[10px] text-zinc-400">{l.actorEmail}</p></td>
                  <td className="px-4 py-3 text-xs text-zinc-600">{l.schoolName || <span className="text-zinc-400">—</span>}</td>
                  <td className="px-4 py-3 text-[11px] text-zinc-500 max-w-xs truncate" title={l.details}>{l.details || l.resource}</td>
                </tr>
              ))}
            </tbody>
          </table></TableScroll>
        </div>
      )}
      <Pagination page={page} pages={pages} total={total} onPage={setPage} noun="entries"/>
    </Card>
  </div>;
}
