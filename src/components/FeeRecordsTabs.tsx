"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth, type SessionUser } from "@/lib/auth-context";
import { routeFeature } from "@/lib/plan-features";
import { portalNavigation, type PortalRole } from "@/lib/portal-navigation";

const feeRecordLabels = ["Fee Defaulters", "Parent payments", "Challans", "Receipts"] as const;
const tabLabels: Record<(typeof feeRecordLabels)[number], string> = {
  "Fee Defaulters": "Defaulters",
  "Parent payments": "Parent payments",
  Challans: "Challans",
  Receipts: "Receipts",
};

export function accessibleFeeRecordsTabs(user: SessionUser | null) {
  const role = user?.userType as PortalRole | undefined;
  if (!user || (role !== "SCHOOL_ADMIN" && role !== "FINANCE")) return [];
  const portal = portalNavigation[role];
  return portal.groups
    .flatMap((group) => group.items)
    .filter((item) => feeRecordLabels.includes(item.label as (typeof feeRecordLabels)[number]))
    .filter((item) =>
      (!item.permission || user.permissions?.includes(item.permission)) &&
      (!routeFeature(portal.root + item.path) || !!user.features?.includes(routeFeature(portal.root + item.path)!)),
    )
    .map((item) => ({ label: tabLabels[item.label as (typeof feeRecordLabels)[number]], path: item.path }));
}

export default function FeeRecordsTabs() {
  const { user } = useAuth();
  const pathname = usePathname();
  const tabs = accessibleFeeRecordsTabs(user);
  if (tabs.length < 2) return null;

  const base = pathname.replace(/\/(?:defaulters|payment-requests|challans|receipts)$/, "");
  return (
    <nav aria-label="Fee records" className="print:hidden border-b border-zinc-200">
      <div className="flex flex-wrap gap-x-5 gap-y-2" role="tablist">
        {tabs.map((tab) => {
          const path = tab.path.replace(/^\/finance(?=\/)/, "");
          const active = pathname === base + path;
          return (
            <Link
              key={tab.path}
              href={base + path}
              role="tab"
              aria-selected={active}
              className={"border-b-2 px-1 pb-3 text-sm font-semibold transition-colors " + (active ? "border-brand-600 text-brand-600" : "border-transparent text-zinc-500 hover:border-zinc-300 hover:text-zinc-900")}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
