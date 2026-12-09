"use client";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import DataChart from "./DataChart";
import { RotateCcw, TriangleAlert } from "lucide-react";

type ChartItem = {
  title: string;
  kind?: "bar" | "line" | "donut";
  unit?: string;
  data: { label: string; value: number }[];
  description?: string;
};

const FINANCE_TITLES = new Set(["Fee collection trend", "Collected & outstanding fees"]);
const ADMISSION_TITLES = new Set(["New admissions", "Admission inquiries", "Student status"]);
const ACADEMIC_TITLES = new Set([
  "Attendance this month",
  "Published examination averages",
  "Published result status",
  "Subject performance",
]);

export default function WorkspaceAnalytics({
  refreshKey = 0,
  excludeTitles = [],
}: {
  refreshKey?: number;
  excludeTitles?: string[];
}) {
  const [data, setData] = useState<{ generatedAt: string; charts: ChartItem[] } | null>(null);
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
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
      >
        <div className="flex items-center gap-2">
          <TriangleAlert className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          <span>Analytics unavailable: {error}</span>
        </div>
        <button
          type="button"
          onClick={() => void fetchAnalytics()}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Retry
        </button>
      </div>
    );
  }

  if (loading && !data) {
    return (
      <section aria-label="Loading school analytics" className="space-y-4">
        <div className="h-5 w-44 animate-pulse rounded bg-neutral-200" />
        <div className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-64 animate-pulse rounded-xl border border-neutral-200 bg-white p-5"
            />
          ))}
        </div>
      </section>
    );
  }

  if (!data?.charts?.length) {
    return (
      <p className="rounded-xl border border-neutral-200 bg-white p-5 text-sm text-neutral-500">
        No analytics reports are available for your permissions.
      </p>
    );
  }

  const excluded = new Set(excludeTitles);
  const visibleCharts = data.charts.filter((c) => !excluded.has(c.title));
  const financeCharts = visibleCharts.filter((c) => FINANCE_TITLES.has(c.title));
  const admissionCharts = visibleCharts.filter((c) => ADMISSION_TITLES.has(c.title));
  const academicCharts = visibleCharts.filter((c) => ACADEMIC_TITLES.has(c.title));
  const otherCharts = visibleCharts.filter(
    (c) => !FINANCE_TITLES.has(c.title) && !ADMISSION_TITLES.has(c.title) && !ACADEMIC_TITLES.has(c.title),
  );

  const feeBalanceChart = financeCharts.find((c) => c.title === "Collected & outstanding fees");
  const collectedValue = feeBalanceChart?.data.find((d) => d.label.toLowerCase() === "paid")?.value;
  const outstandingValue = feeBalanceChart?.data.find((d) => d.label.toLowerCase() === "outstanding")?.value;

  const renderGroup = (heading: string, subtitle: string, charts: ChartItem[], extra?: React.ReactNode) => {
    if (!charts.length) return null;
    return (
      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-neutral-900">{heading}</h2>
            <p className="text-xs text-neutral-500">{subtitle}</p>
          </div>
          {extra}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {charts.map((chart) => (
            <DataChart key={chart.title} {...chart} />
          ))}
        </div>
      </section>
    );
  };

  return (
    <div className="ui-analytics space-y-6">
      {renderGroup(
        "Financial overview",
        "Student fee collections and non-voided challan balances (not subscription revenue).",
        financeCharts,
        feeBalanceChart && (collectedValue !== undefined || outstandingValue !== undefined) ? (
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-medium tabular-nums text-emerald-800">
              Collected: PKR {Number(collectedValue || 0).toLocaleString("en-PK", { maximumFractionDigits: 0 })}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 font-medium tabular-nums text-amber-800">
              Outstanding: PKR {Number(outstandingValue || 0).toLocaleString("en-PK", { maximumFractionDigits: 0 })}
            </span>
          </div>
        ) : undefined,
      )}

      {renderGroup(
        "Admissions & enrollment",
        "Recorded student admissions, inquiries, and enrollment status.",
        admissionCharts,
      )}

      {renderGroup(
        "Academic performance & monthly attendance",
        "Published examination results, subject averages, and monthly attendance.",
        academicCharts,
      )}

      {renderGroup("Additional insights", "School records · Asia/Karachi", otherCharts)}

      <p className="text-xs text-neutral-400">
        School records · Asia/Karachi · Updated {new Date(data.generatedAt).toLocaleTimeString()}
      </p>
    </div>
  );
}
