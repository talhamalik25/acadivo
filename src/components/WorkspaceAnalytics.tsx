"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { ChevronRight, RotateCcw, TriangleAlert } from "lucide-react";
import { FeeOverviewCard, type AnalyticsChart } from "./school-overview/FeeOverviewCard";
import { SemanticBarChart, SemanticDonutChart } from "./school-overview/SemanticAnalyticsGrid";
import { FINANCE_TOKENS } from "./finance-overview/tokens";

export default function WorkspaceAnalytics({
  refreshKey = 0,
  portalBase = "/school-admin",
}: {
  refreshKey?: number;
  excludeTitles?: string[];
  portalBase?: string;
}) {
  const [data, setData] = useState<{ generatedAt: string; charts: AnalyticsChart[] } | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiFetch("/workspace/analytics");
      setData(response.data);
    } catch (e: any) {
      setError(e.message || "Unable to load workspace analytics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchAnalytics();
  }, [fetchAnalytics, refreshKey]);

  if (error) {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
      >
        <div className="flex items-center gap-2">
          <TriangleAlert className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          <span>Analytics unavailable: {error}</span>
        </div>
        <button
          type="button"
          onClick={() => void fetchAnalytics()}
          className={`inline-flex h-8 items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 text-xs font-semibold text-red-700 hover:bg-red-100 ${FINANCE_TOKENS.focusRing}`}
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Retry
        </button>
      </div>
    );
  }

  if (loading && !data) {
    return (
      <section aria-label="Loading school analytics" className="space-y-6">
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="h-64 animate-pulse rounded-2xl border border-neutral-200 bg-white lg:col-span-2 dark:border-neutral-800 dark:bg-neutral-900" />
          <div className="h-64 animate-pulse rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900" />
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="h-56 animate-pulse rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900" />
          <div className="h-56 animate-pulse rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900" />
        </div>
      </section>
    );
  }

  if (!data?.charts?.length) {
    return (
      <p className="rounded-2xl border border-neutral-200 bg-white p-5 text-sm text-neutral-500 dark:border-neutral-800 dark:bg-neutral-900">
        No analytics reports are available for your permissions.
      </p>
    );
  }

  const findChart = (title: string) => data.charts.find((c) => c.title === title);

  const feeTrend = findChart("Fee collection trend");
  const feeBalance = findChart("Collected & outstanding fees");
  const studentStatus = findChart("Student status");
  const newAdmissions = findChart("New admissions");
  const admissionInquiries = findChart("Admission inquiries");
  const monthlyAttendance = findChart("Attendance this month");
  const examAverages = findChart("Published examination averages");
  const resultStatus = findChart("Published result status");
  const subjectPerf = findChart("Subject performance");

  const hasFinance = Boolean(feeTrend || feeBalance);
  const hasAdmissions = Boolean(studentStatus || newAdmissions || admissionInquiries);
  const hasAcademic = Boolean(monthlyAttendance || examAverages || resultStatus || subjectPerf);

  return (
    <div className="ui-analytics space-y-6">
      {hasFinance && (
        <section id="section-finance" className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-neutral-900 dark:text-neutral-50">
                Financial overview
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Student fee collections and non-voided challan balances
              </p>
            </div>
            <Link
              href={`${portalBase}/finance`}
              className="inline-flex items-center gap-0.5 text-xs font-medium text-neutral-600 hover:text-red-600 dark:text-neutral-400"
            >
              <span>Open finance</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          <FeeOverviewCard
            trendChart={feeTrend}
            balanceChart={feeBalance}
            financeHref={`${portalBase}/finance`}
          />
        </section>
      )}

      {hasAdmissions && (
        <section id="section-admissions" className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-neutral-900 dark:text-neutral-50">
                Admissions &amp; enrollment
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Student lifecycle status and monthly admissions
              </p>
            </div>
            <Link
              href={`${portalBase}/admissions`}
              className="inline-flex items-center gap-0.5 text-xs font-medium text-neutral-600 hover:text-red-600 dark:text-neutral-400"
            >
              <span>Admissions</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {studentStatus && (
              <SemanticDonutChart
                chart={studentStatus}
                emptyTitle="No student status data"
                emptyDescription="Student lifecycle status counts appear once students are enrolled."
                ctaLabel="Add student"
                ctaHref={`${portalBase}/students`}
              />
            )}
            {newAdmissions && (
              <SemanticBarChart
                chart={newAdmissions}
                emptyTitle="No admissions recorded yet"
                emptyDescription="Monthly new admissions over the last 6 months appear here."
                ctaLabel="Open admissions"
                ctaHref={`${portalBase}/admissions`}
                barColor="bg-blue-500"
              />
            )}
            {admissionInquiries && (
              <SemanticBarChart
                chart={admissionInquiries}
                emptyTitle="No admission inquiries yet"
                emptyDescription="Recorded front-desk inquiries appear here by month."
                ctaLabel="View inquiries"
                ctaHref={`${portalBase}/admissions`}
                barColor="bg-indigo-500"
              />
            )}
          </div>
        </section>
      )}

      {hasAcademic && (
        <section id="section-academic" className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-neutral-900 dark:text-neutral-50">
                Academic performance &amp; monthly attendance
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Published exam results, subject averages, and monthly attendance registers
              </p>
            </div>
            <Link
              href={`${portalBase}/examinations/exams`}
              className="inline-flex items-center gap-0.5 text-xs font-medium text-neutral-600 hover:text-red-600 dark:text-neutral-400"
            >
              <span>Examinations</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {monthlyAttendance && (
              <SemanticDonutChart
                chart={monthlyAttendance}
                emptyTitle="No attendance records this month"
                emptyDescription="Recorded student attendance entries appear here; unmarked registers are excluded."
                ctaLabel="Mark attendance"
                ctaHref={`${portalBase}/attendance/students`}
              />
            )}
            {examAverages && (
              <SemanticBarChart
                chart={examAverages}
                emptyTitle="No published examination averages"
                emptyDescription="Average percentages across published exam results appear here."
                ctaLabel="Schedule an exam"
                ctaHref={`${portalBase}/examinations/exams`}
                barColor="bg-indigo-500"
              />
            )}
            {resultStatus && (
              <SemanticDonutChart
                chart={resultStatus}
                emptyTitle="No published result status"
                emptyDescription="Passed, promoted, and failed counts appear once results are published."
                ctaLabel="View results"
                ctaHref={`${portalBase}/examinations/results`}
              />
            )}
            {subjectPerf && (
              <SemanticBarChart
                chart={subjectPerf}
                emptyTitle="No subject performance data"
                emptyDescription="Average subject scores across published exams appear here."
                ctaLabel="View marks"
                ctaHref={`${portalBase}/examinations/marks`}
                barColor="bg-blue-500"
              />
            )}
          </div>
        </section>
      )}
    </div>
  );
}
