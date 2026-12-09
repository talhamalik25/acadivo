"use client";
import { useRecordRefresh } from "@/lib/use-record-refresh";
import OrganizationWorkspace from "@/components/OrganizationWorkspace";
import WorkspaceAnalytics from "@/components/WorkspaceAnalytics";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  GraduationCap,
  RotateCcw,
  TriangleAlert,
  UserCheck,
  Users,
} from "lucide-react";
import { schoolAdminApi } from "@/lib/schoolAdminApi";
import { useAuth } from "@/lib/auth-context";
import { DashboardHeader } from "@/components/school-overview/DashboardHeader";
import { KpiCard } from "@/components/school-overview/KpiCard";
import { AttendanceCard } from "@/components/school-overview/AttendanceCard";
import { SetupChecklist } from "@/components/school-overview/SetupChecklist";
import { ClassDistributionChart } from "@/components/school-overview/ClassDistributionChart";
import { FINANCE_TOKENS } from "@/components/finance-overview/tokens";

type DashboardData = {
  school: { name: string; status: string; plan: string };
  metrics: Record<string, any>;
};

export default function SchoolAdminDashboard() {
  const { user } = useAuth();
  return user?.isOrganizationOwner ? (
    <OrganizationWorkspace />
  ) : (
    <SingleSchoolDashboard />
  );
}

function SingleSchoolDashboard() {
  const { user } = useAuth();
  const portalBase = user?.school?.slug
    ? `/${user.school.slug}/admin`
    : "/school-admin";
  const [data, setData] = useState<DashboardData | null>(null);
  const [sessions, setSessions] = useState<Array<{ _id: string; name: string; isCurrent?: boolean }>>([]);
  const [selectedSessionId, setSelectedSessionId] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [refreshCount, setRefreshCount] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [dashRes, sessRes] = await Promise.all([
        schoolAdminApi.getDashboardMetrics(),
        schoolAdminApi.getAcademicSessions().catch(() => ({ data: [] })),
      ]);
      setData(dashRes.data);
      const sessList = Array.isArray(sessRes?.data) ? sessRes.data : [];
      setSessions(sessList);
      const active = sessList.find((s: any) => s.isCurrent) || sessList[0];
      if (active?._id) setSelectedSessionId(String(active._id));
      setLastUpdated(new Date());
      setError("");
    } catch (e: any) {
      setError(e.message || "Could not load school dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  const handleRefresh = useCallback(() => {
    void load();
    setRefreshCount((c) => c + 1);
  }, [load]);

  useEffect(() => {
    void load();
  }, [load]);

  useRecordRefresh(load, [
    "school-admin",
    "finance",
    "exams",
    "workforce",
    "receptionist",
  ]);

  const m = data?.metrics;
  const distribution: Array<{ className?: string; count: number }> =
    m?.studentDistribution || [];

  const studentAttendanceTotal =
    Number(m?.studentsPresentToday || 0) +
    Number(m?.studentsAbsentToday || 0) +
    Number(m?.studentsLateToday || 0);

  const teacherRecorded = Number(m?.teachersWithAttendanceToday || 0);
  const teacherPresent = Number(m?.teachersPresentToday || 0);
  const teacherAbsent = Number(m?.teachersAbsentToday || 0);
  const teacherPct = teacherRecorded > 0 ? Math.round((teacherPresent / teacherRecorded) * 100) : 0;

  const perms = user?.permissions || [];
  const features = user?.features || [];
  const quickActions = [
    ...(perms.includes("students.view")
      ? [{ label: "Add student", href: `${portalBase}/students`, icon: "student" as const }]
      : []),
    ...(perms.includes("attendance.view")
      ? [{ label: "Mark attendance", href: `${portalBase}/attendance/students`, icon: "attendance" as const }]
      : []),
    ...(perms.includes("fees.collect") && features.includes("FINANCE")
      ? [{ label: "Collect payment", href: `${portalBase}/finance/collection`, icon: "payment" as const, primary: true }]
      : []),
    ...(perms.includes("exams.view") && features.includes("EXAMINATIONS")
      ? [{ label: "Create exam", href: `${portalBase}/examinations/exams`, icon: "exam" as const }]
      : []),
  ];

  const kpiCards = [
    {
      label: "Total students",
      value: Number(m?.totalStudents ?? 0),
      icon: Users,
      href: `${portalBase}/students`,
      iconClass: "bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400",
      context:
        Number(m?.graduatedStudents || 0) > 0
          ? `${m?.graduatedStudents} graduated`
          : "Active enrollment",
      zeroCta: "Add students",
    },
    {
      label: "Total teachers",
      value: Number(m?.totalTeachers ?? 0),
      icon: GraduationCap,
      href: `${portalBase}/teachers`,
      iconClass: "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400",
      context: "Active faculty",
      zeroCta: "Add teachers",
    },
    ...(features.includes("STAFF_ROLES")
      ? [
          {
            label: "Total staff",
            value: Number(m?.totalStaff ?? 0),
            icon: UserCheck,
            href: `${portalBase}/staff`,
            iconClass: "bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300",
            context: "Finance, exam & desk",
            zeroCta: "Add staff",
          },
        ]
      : []),
    {
      label: "Total classes",
      value: Number(m?.totalClasses ?? 0),
      icon: BookOpen,
      href: `${portalBase}/academics/classes`,
      iconClass: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400",
      context:
        Number(m?.totalSections || 0) > 0
          ? `${m?.totalSections} sections`
          : "Academic classes",
      zeroCta: "Create classes",
    },
  ];

  const setupSteps = [
    {
      label: "Active session",
      value: m?.currentSessionName || "Not set",
      done: Boolean(m?.currentSessionName),
      setupHref: `${portalBase}/academics/sessions`,
    },
    {
      label: "Classes",
      value: Number(m?.totalClasses || 0).toLocaleString(),
      done: Number(m?.totalClasses || 0) > 0,
      setupHref: `${portalBase}/academics/classes`,
    },
    {
      label: "Sections",
      value: Number(m?.totalSections || 0).toLocaleString(),
      done: Number(m?.totalSections || 0) > 0,
      setupHref: `${portalBase}/academics/sections`,
    },
    {
      label: "Subjects",
      value: Number(m?.totalSubjects || 0).toLocaleString(),
      done: Number(m?.totalSubjects || 0) > 0,
      setupHref: `${portalBase}/academics/subjects`,
    },
    {
      label: "Timetable entries",
      value: Number(m?.timetableSlots || 0).toLocaleString(),
      done: Number(m?.timetableSlots || 0) > 0,
      setupHref: `${portalBase}/academics/timetable`,
    },
  ];

  return (
    <div className="ui-dashboard ui-dashboard--school-admin mx-auto w-full max-w-[1440px] space-y-6 pb-12 font-sans text-neutral-900 dark:text-neutral-100">
      <DashboardHeader
        schoolName={data?.school?.name || user?.school?.name || "Your school"}
        userName={user?.name}
        currentSessionName={m?.currentSessionName || ""}
        sessions={sessions}
        selectedSessionId={selectedSessionId}
        onSelectSession={setSelectedSessionId}
        lastUpdated={lastUpdated}
        loading={loading}
        onRefresh={handleRefresh}
        quickActions={quickActions}
      />

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
        >
          <div className="flex items-center gap-2">
            <TriangleAlert className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 text-xs font-semibold text-red-700 hover:bg-red-100 ${FINANCE_TOKENS.focusRing}`}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {loading && !data ? (
        <div className="space-y-6" role="status" aria-label="Loading school overview">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {kpiCards.map((c) => (
              <div
                key={c.label}
                className="h-32 animate-pulse rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900"
              />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="h-52 animate-pulse rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900" />
            <div className="h-52 animate-pulse rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900" />
            <div className="h-52 animate-pulse rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900" />
          </div>
        </div>
      ) : (
        <>
          {/* Key Performance Indicators */}
          <section
            aria-label="Key performance indicators"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            {kpiCards.map((item) => (
              <KpiCard key={item.label} {...item} />
            ))}
          </section>

          {m &&
          !m.totalStudents &&
          !m.totalTeachers &&
          !m.totalClasses &&
          !m.totalSubjects ? (
            <section className={`${FINANCE_TOKENS.card} p-8`}>
              <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-50">
                Your school isn’t configured yet
              </h2>
              <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                Start with a session and class, then add teachers and students.
                Dashboard totals will update as records are created.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                {[
                  ["Create academic session", "academics/sessions"],
                  ["Create class", "academics/classes"],
                  ["Add teacher", "teachers"],
                  ["Add student", "students"],
                ].map(([label, path]) => (
                  <Link
                    key={path}
                    href={`${portalBase}/${path}`}
                    className={`inline-flex h-9 items-center rounded-lg bg-red-600 px-3.5 text-sm font-semibold text-white transition-colors hover:bg-red-700 ${FINANCE_TOKENS.focusRing}`}
                  >
                    {label}
                  </Link>
                ))}
              </div>
            </section>
          ) : (
            <>
              {/* Today Block: Student Attendance, Teacher Attendance, Setup Checklist */}
              <section
                id="section-today"
                aria-label="Today attendance and academic setup"
                className="grid gap-4 lg:grid-cols-3"
              >
                <AttendanceCard
                  title="Student attendance today"
                  subtitle="From submitted class registers"
                  reportHref={`${portalBase}/attendance/students`}
                  emptyTitle="No student registers submitted today"
                  emptyCtaLabel="Mark today's attendance"
                  present={Number(m?.studentsPresentToday || 0)}
                  absent={Number(m?.studentsAbsentToday || 0)}
                  late={Number(m?.studentsLateToday || 0)}
                  totalRecorded={studentAttendanceTotal}
                  percent={Number(m?.todayAttendancePercent || 0)}
                />

                <AttendanceCard
                  title="Teacher attendance today"
                  subtitle="Actual teacher attendance records"
                  reportHref={`${portalBase}/attendance/teachers`}
                  emptyTitle="No teacher attendance recorded today"
                  emptyCtaLabel="Mark teacher attendance"
                  present={teacherPresent}
                  absent={teacherAbsent}
                  totalRecorded={teacherRecorded}
                  percent={teacherPct}
                />

                <SetupChecklist steps={setupSteps} />
              </section>

              {/* Students by Class (Natural Order) */}
              <section id="section-enrollment">
                <ClassDistributionChart
                  distribution={distribution}
                  directoryHref={`${portalBase}/students`}
                />
              </section>
            </>
          )}
        </>
      )}

      <WorkspaceAnalytics refreshKey={refreshCount} portalBase={portalBase} />

      <p className="text-xs text-neutral-400">
        Dashboard figures are calculated from records stored for this school.
      </p>
    </div>
  );
}
