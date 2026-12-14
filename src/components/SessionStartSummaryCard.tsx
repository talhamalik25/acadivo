"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { sessionStartApi } from "@/lib/sessionStartApi";
import { useAuth } from "@/lib/auth-context";
import { portalNavigation, type PortalRole } from "@/lib/portal-navigation";

const pkr = (n: number) => `PKR ${Number(n || 0).toLocaleString("en-PK", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

export default function SessionStartSummaryCard() {
  const { user } = useAuth();
  const [summary, setSummary] = useState<any>(null);
  const role = user?.userType as PortalRole | undefined;
  const root = role === "FINANCE" ? "/finance" : "/school-admin/finance";

  useEffect(() => {
    let live = true;
    sessionStartApi.getSettings()
      .then(async (r) => {
        if (!live || r?.data?.settings?.feeHeadsV2Enabled !== true) return;
        const s = await sessionStartApi.summary();
        if (live) setSummary(s.data);
      })
      .catch(() => {});
    return () => { live = false; };
  }, [user?.branchId]);

  if (!summary) return null;
  return (
    <Link
      href={`${root}/generate?tab=session-start`}
      className="block rounded-xl border border-neutral-200 bg-white p-4 shadow-xs transition-colors hover:border-red-300"
    >
      <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Session-start vouchers</p>
      <p className="mt-1 text-lg font-bold tabular-nums text-neutral-900">
        {summary.generated} generated
      </p>
      <p className="mt-0.5 text-xs text-neutral-500">
        {summary.pendingCount} pending · {pkr(summary.pendingPKR)} due · {pkr(summary.collectedPKR)} collected
      </p>
    </Link>
  );
}
