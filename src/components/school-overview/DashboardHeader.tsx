"use client";
import Link from "next/link";
import {
  BadgeDollarSign,
  CalendarDays,
  ChevronDown,
  ClipboardCheck,
  FileSpreadsheet,
  RefreshCw,
  UserPlus,
} from "lucide-react";
import { FINANCE_TOKENS } from "@/components/finance-overview/tokens";

function getGreeting() {
  const hour = Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Karachi",
      hour: "numeric",
      hour12: false,
    }).format(new Date()),
  );
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function DashboardHeader({
  schoolName,
  userName,
  currentSessionName,
  sessions,
  selectedSessionId,
  onSelectSession,
  lastUpdated,
  loading,
  onRefresh,
  quickActions,
}: {
  schoolName: string;
  userName?: string;
  currentSessionName: string;
  sessions: Array<{ _id: string; name: string; isCurrent?: boolean }>;
  selectedSessionId: string;
  onSelectSession: (id: string) => void;
  lastUpdated: Date | null;
  loading: boolean;
  onRefresh: () => void;
  quickActions: Array<{
    label: string;
    href: string;
    icon: "student" | "attendance" | "payment" | "exam";
    primary?: boolean;
  }>;
}) {
  const firstName = userName?.trim().split(/\s+/)[0];
  const title = firstName ? `${getGreeting()}, ${firstName}` : "School overview";
  const todayLabel = new Date().toLocaleDateString("en-US", {
    timeZone: "Asia/Karachi",
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const iconMap = {
    student: UserPlus,
    attendance: ClipboardCheck,
    payment: BadgeDollarSign,
    exam: FileSpreadsheet,
  };

  return (
    <header className="relative overflow-hidden rounded-2xl border border-neutral-200/90 bg-gradient-to-b from-white to-neutral-50/70 px-5 py-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)] dark:border-neutral-800 dark:from-neutral-900 dark:to-neutral-900/80 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              {schoolName}
            </span>
            <span className="text-neutral-300 dark:text-neutral-700">·</span>
            <span className="text-neutral-500 dark:text-neutral-400">{todayLabel}</span>
          </div>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-50 sm:text-[28px]">
            {title}
          </h1>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            Command center for attendance, enrollment, fee collection, and academic performance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {lastUpdated && (
            <span className="hidden text-xs text-neutral-400 sm:inline">
              Updated{" "}
              {Date.now() - lastUpdated.getTime() < 60_000
                ? "just now"
                : lastUpdated.toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit" })}
            </span>
          )}

          {sessions.length > 0 ? (
            <div className="relative">
              <CalendarDays
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400"
                aria-hidden="true"
              />
              <select
                aria-label="Academic session"
                value={selectedSessionId}
                onChange={(e) => onSelectSession(e.target.value)}
                className={`h-9 appearance-none rounded-lg border border-neutral-200 bg-white pl-8 pr-7 text-xs font-medium text-neutral-700 transition-colors hover:border-neutral-300 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 ${FINANCE_TOKENS.focusRing}`}
              >
                {sessions.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}{s.isCurrent ? " (Active)" : ""}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400"
                aria-hidden="true"
              />
            </div>
          ) : (
            <span className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 text-xs font-medium text-neutral-700 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200">
              <CalendarDays className="h-3.5 w-3.5 text-neutral-400" aria-hidden="true" />
              {currentSessionName || "No active session"}
            </span>
          )}

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className={`inline-flex h-9 items-center gap-2 rounded-lg border border-neutral-300 bg-white px-3.5 text-sm font-medium text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-neutral-50 disabled:opacity-60 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800 ${FINANCE_TOKENS.focusRing}`}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin motion-reduce:animate-none" : ""}`}
              aria-hidden="true"
            />
            <span>{loading ? "Refreshing…" : "Refresh"}</span>
          </button>
        </div>
      </div>

      {quickActions.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-neutral-200/70 pt-3.5 dark:border-neutral-800">
          <span className="mr-1 text-[11px] font-medium uppercase tracking-wider text-neutral-400">
            Quick actions
          </span>
          {quickActions.map((action) => {
            const Icon = iconMap[action.icon];
            return (
              <Link
                key={action.href}
                href={action.href}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors motion-reduce:transition-none ${FINANCE_TOKENS.focusRing} ${
                  action.primary
                    ? "bg-red-600 font-semibold text-white hover:bg-red-700"
                    : "border border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{action.label}</span>
              </Link>
            );
          })}
        </div>
      )}
    </header>
  );
}
