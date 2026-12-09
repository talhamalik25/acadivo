"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth, type SessionUser } from "@/lib/auth-context";
import { routeFeature } from "@/lib/plan-features";

export const schoolReportTabs = [
  { label: "Overview", path: "/reports/basic" },
  { label: "Reports & Export", path: "/reports" },
  { label: "Intelligence", path: "/intelligence" },
] as const;

export function accessibleSchoolReportTabs(user: SessionUser | null) {
  if (user?.userType !== "SCHOOL_ADMIN" || !user.permissions?.includes("reports.view")) return [];
  return schoolReportTabs.filter((tab) => {
    const feature = routeFeature("/school-admin" + tab.path);
    return !feature || !!user.features?.includes(feature);
  });
}

export default function ReportsTabs() {
  const { user } = useAuth();
  const pathname = usePathname();
  const tabs = accessibleSchoolReportTabs(user);
  if (tabs.length < 2) return null;

  const base = pathname.replace(/\/(?:reports\/basic|reports|intelligence)$/, "");
  return (
    <nav aria-label="Reports" className="border-b border-zinc-200">
      <div className="flex gap-5" role="tablist">
        {tabs.map((tab) => {
          const active = pathname === base + tab.path;
          return (
            <Link
              key={tab.path}
              href={base + tab.path}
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
