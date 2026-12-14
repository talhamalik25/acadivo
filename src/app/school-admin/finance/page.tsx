"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BadgeDollarSign,
  CalendarRange,
  Clock3,
  FilePlus2,
  Layers,
  Plus,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  Scale,
  TriangleAlert,
  WalletCards,
} from "lucide-react";
import { schoolAdminApi } from "@/lib/schoolAdminApi";
import { useAuth } from "@/lib/auth-context";
import { ActionTile } from "@/components/finance-overview/ActionTile";
import { CollectionHero } from "@/components/finance-overview/CollectionHero";
import { ReceiptsTable } from "@/components/finance-overview/ReceiptsTable";
import { StatCard } from "@/components/finance-overview/StatCard";
import { StatusDonut } from "@/components/finance-overview/StatusDonut";
import { TrendChart, TrendPoint } from "@/components/finance-overview/TrendChart";
import { FINANCE_TOKENS } from "@/components/finance-overview/tokens";
import SessionStartSummaryCard from "@/components/SessionStartSummaryCard";

type DateRangePreset = "today" | "week" | "month" | "term" | "custom";

const DATE_PRESETS: Array<{ id: DateRangePreset; label: string }> = [
  { id: "today", label: "Today" },
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
  { id: "term", label: "This term" },
  { id: "custom", label: "Custom" },
];

const pkDateKey = (value: string | Date) => {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(d);
};

export default function SchoolFinanceDashboard() {
  const { user } = useAuth();
  const portalBase = user?.school?.slug
    ? `/${user.school.slug}/admin`
    : "/school-admin";

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [range, setRange] = useState<DateRangePreset>("term");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await schoolAdminApi.getFinanceSummary();
      setData(res?.data || null);
      setLastUpdated(new Date());
    } catch (e: any) {
      setError(e?.message || "Unable to load finance summary.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredReceipts = useMemo(() => {
    const receipts: any[] = Array.isArray(data?.receipts) ? data.receipts : [];
    if (range === "term") return receipts;
    const now = new Date();
    const todayStr = pkDateKey(now);

    if (range === "today") {
      return receipts.filter((r) => pkDateKey(r.paidAt) === todayStr);
    }
    if (range === "week") {
      const weekAgo = new Date(now);
      weekAgo.setDate(now.getDate() - 6);
      const minKey = pkDateKey(weekAgo);
      return receipts.filter((r) => {
        const key = pkDateKey(r.paidAt);
        return key >= minKey && key <= todayStr;
      });
    }
    if (range === "month") {
      const monthPrefix = todayStr.slice(0, 7);
      return receipts.filter((r) => pkDateKey(r.paidAt).startsWith(monthPrefix));
    }
    return receipts.filter((r) => {
      const key = pkDateKey(r.paidAt);
      if (!key) return false;
      if (customFrom && key < customFrom) return false;
      if (customTo && key > customTo) return false;
      return true;
    });
  }, [data?.receipts, range, customFrom, customTo]);

  const trendPoints: TrendPoint[] = useMemo(() => {
    const grouped = new Map<string, number>();
    for (const item of filteredReceipts) {
      const key = pkDateKey(item.paidAt);
      if (!key) continue;
      grouped.set(key, (grouped.get(key) || 0) + Number(item.amountPKR || 0));
    }
    return Array.from(grouped.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, value]) => {
        const d = new Date(`${key}T00:00:00Z`);
        const label = Number.isNaN(d.getTime())
          ? key
          : d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
        return { label, fullDate: key, value };
      });
  }, [filteredReceipts]);

  const totalChallans = Number(data?.challans?.total || 0);
  const paidChallans = Number(data?.challans?.paid || 0);
  const pendingChallans = Number(data?.challans?.pending || 0);
  const otherChallans = Math.max(0, totalChallans - paidChallans - pendingChallans);

  const collected = Number(data?.collectedFeesPKR || 0);
  const expenses = Number(data?.totalExpensesPKR || 0);
  const netBalance = collected - expenses;

  return (
    <div className="w-full space-y-6 pb-12 font-sans text-neutral-900 dark:text-neutral-100">
      {/* Page Header */}
      <header className="flex flex-col gap-4 border-b border-neutral-200/80 pb-5 dark:border-neutral-800">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-red-600 dark:text-red-400">
              School finance
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-50 sm:text-[26px]">
              Fees &amp; Finance
            </h1>
            <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
              Live totals from this school’s fee challans, payments, and expenses.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {lastUpdated && (
              <span className="hidden text-xs text-neutral-400 sm:inline">
                Updated {lastUpdated.toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit" })}
              </span>
            )}
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              aria-label="Refresh finance overview"
              className={`inline-flex h-9 items-center gap-2 rounded-lg border border-neutral-300 bg-white px-3.5 text-sm font-medium text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-neutral-50 disabled:opacity-60 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800 ${FINANCE_TOKENS.focusRing}`}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin motion-reduce:animate-none" : ""}`}
                aria-hidden="true"
              />
              <span>{loading ? "Refreshing…" : "Refresh"}</span>
            </button>
            <Link
              href={`${portalBase}/finance/collection`}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg bg-red-600 px-4 text-sm font-semibold text-white shadow-2xs transition-colors hover:bg-red-700 ${FINANCE_TOKENS.focusRing}`}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Collect payment</span>
            </Link>
          </div>
        </div>

        {/* Date-range Selector */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label="Date range for trends and receipts"
            className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-neutral-200 bg-neutral-100/80 p-1 dark:border-neutral-800 dark:bg-neutral-900"
          >
            <CalendarRange className="mx-1.5 h-3.5 w-3.5 text-neutral-400" aria-hidden="true" />
            {DATE_PRESETS.map((preset) => {
              const active = range === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setRange(preset.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors motion-reduce:transition-none ${FINANCE_TOKENS.focusRing} ${
                    active
                      ? "bg-white text-neutral-900 shadow-2xs dark:bg-neutral-800 dark:text-neutral-50"
                      : "text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200"
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {range === "custom" && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <input
                type="date"
                aria-label="From date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className={`h-8 rounded-lg border border-neutral-300 bg-white px-2.5 text-xs text-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 ${FINANCE_TOKENS.focusRing}`}
              />
              <span className="text-neutral-400">to</span>
              <input
                type="date"
                aria-label="To date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className={`h-8 rounded-lg border border-neutral-300 bg-white px-2.5 text-xs text-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 ${FINANCE_TOKENS.focusRing}`}
              />
            </div>
          )}
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
        >
          <div className="flex items-center gap-2">
            <TriangleAlert className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-800 dark:bg-neutral-900 dark:text-red-300 ${FINANCE_TOKENS.focusRing}`}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {loading && !data ? (
        <div className="space-y-6" role="status" aria-label="Loading financial overview">
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="h-36 animate-pulse rounded-2xl border border-neutral-200 bg-white lg:col-span-2 dark:border-neutral-800 dark:bg-neutral-900" />
            <div className="grid gap-3">
              <div className="h-16 animate-pulse rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900" />
              <div className="h-16 animate-pulse rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900" />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-28 animate-pulse rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900"
              />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="h-64 animate-pulse rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900" />
            <div className="h-64 animate-pulse rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900" />
          </div>
        </div>
      ) : (
        <>
          {/* Hero Summary Row */}
          <CollectionHero
            totalFeesPKR={Number(data?.totalFeesPKR || 0)}
            collectedFeesPKR={collected}
            pendingFeesPKR={Number(data?.pendingFeesPKR || 0)}
            overdueFeesPKR={Number(data?.overdueFeesPKR || 0)}
            overdueHref={`${portalBase}/finance/defaulters`}
          />

          {/* 4-Column KPI Grid */}
          <section
            aria-label="Key finance metrics"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            <StatCard
              label="Collected today"
              amountPKR={Number(data?.todayCollectionPKR || 0)}
              icon={WalletCards}
              tone="collected"
              subtext="Payments recorded today"
            />
            <StatCard
              label="Collected this month"
              amountPKR={Number(data?.monthCollectionPKR || 0)}
              icon={Clock3}
              tone="collected"
              subtext="Current calendar month"
            />
            <StatCard
              label="Expenses"
              amountPKR={expenses}
              icon={ReceiptText}
              tone="neutral"
              subtext="Non-voided school expenses"
            />
            <StatCard
              label="Net balance"
              amountPKR={netBalance}
              icon={Scale}
              tone={netBalance >= 0 ? "collected" : "overdue"}
              subtext="Collected minus recorded expenses"
            />
          </section>

          <SessionStartSummaryCard />

          {/* Charts Section */}
          <section aria-label="Collection and challan analytics" className="grid gap-4 lg:grid-cols-2">
            <TrendChart
              title="Collection trend"
              subtitle="Daily recorded fee payments within the selected period"
              points={trendPoints}
            />
            <StatusDonut
              title="Challan status"
              subtitle="Distribution of non-voided student fee challans"
              total={totalChallans}
              segments={[
                { label: "Paid", value: paidChallans, color: "#10b981" },
                { label: "Pending", value: pendingChallans, color: "#f59e0b" },
                ...(otherChallans > 0
                  ? [{ label: "Partial / Other", value: otherChallans, color: "#64748b" }]
                  : []),
              ]}
            />
          </section>

          {/* Quick Actions */}
          <section aria-label="Finance quick actions" className="space-y-3">
            <h2 className="text-sm font-semibold tracking-tight text-neutral-900 dark:text-neutral-50">
              Quick actions
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              <ActionTile
                href={`${portalBase}/finance/structures`}
                title="Fee structures"
                description="Manage class fee heads and schedules"
                icon={Layers}
              />
              {user?.permissions?.includes("fees.update") && (
                <ActionTile
                  href={`${portalBase}/finance/generate`}
                  title="Generate fees"
                  description="Create monthly fee invoices for students"
                  icon={FilePlus2}
                />
              )}
              <ActionTile
                href={`${portalBase}/finance/collection`}
                title="Collect payment"
                description="Record student payments and issue receipts"
                icon={BadgeDollarSign}
                accent
              />
              <ActionTile
                href={`${portalBase}/finance/expenses`}
                title="Expenses"
                description="Track school operational spending"
                icon={ReceiptText}
              />
              <ActionTile
                href={`${portalBase}/finance/receipts`}
                title="Receipts"
                description="Search and reprint payment receipts"
                icon={WalletCards}
              />
            </div>
          </section>

          {/* Recent Payment Receipts */}
          <ReceiptsTable
            receipts={filteredReceipts}
            viewAllHref={`${portalBase}/finance/receipts`}
            collectHref={`${portalBase}/finance/collection`}
          />
        </>
      )}
    </div>
  );
}
