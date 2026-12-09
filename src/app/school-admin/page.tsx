"use client";
import { useRecordRefresh } from "@/lib/use-record-refresh";
import OrganizationWorkspace from "@/components/OrganizationWorkspace";
import WorkspaceAnalytics from "@/components/WorkspaceAnalytics";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  ChevronRight,
  GraduationCap,
  RefreshCw,
  RotateCcw,
  TriangleAlert,
  UserCheck,
  Users,
} from "lucide-react";
import { schoolAdminApi } from "@/lib/schoolAdminApi";
import { useAuth } from "@/lib/auth-context";

type DashboardData = {
  school: { name: string; status: string; plan: string };
  metrics: Record<string, any>;
};

const card =
  "flex flex-col rounded-2xl border border-neutral-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)]";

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
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshCount, setRefreshCount] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await schoolAdminApi.getDashboardMetrics();
      setData(response.data);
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
  const maxClassCount = Math.max(
    1,
    ...distribution.map((row) => Number(row.count || 0)),
  );
  const totalDistributedStudents = distribution.reduce(
    (sum, row) => sum + Number(row.count || 0),
    0,
  );

  const studentAttendanceTotal =
    Number(m?.studentsPresentToday || 0) +
    Number(m?.studentsAbsentToday || 0) +
    Number(m?.studentsLateToday || 0);
  const hasStudentAttendance = studentAttendanceTotal > 0;
  const studentPct = Math.min(100, Math.max(0, Number(m?.todayAttendancePercent || 0)));

  const teacherRecorded = Number(m?.teachersWithAttendanceToday || 0);
  const teacherPresent = Number(m?.teachersPresentToday || 0);
  const teacherAbsent = Number(m?.teachersAbsentToday || 0);
  const hasTeacherAttendance = teacherRecorded > 0;
  const teacherPresentPct = hasTeacherAttendance
    ? Math.round((teacherPresent / teacherRecorded) * 100)
    : 0;

  const primaryCards = [
    {
      label: "Total students",
      value: m?.totalStudents ?? 0,
      icon: Users,
      path: "students",
      iconClass: "bg-red-50 text-red-600",
      support:
        Number(m?.graduatedStudents || 0) > 0
          ? `${m?.graduatedStudents} graduated`
          : "Active enrollment",
    },
    {
      label: "Total teachers",
      value: m?.totalTeachers ?? 0,
      icon: GraduationCap,
      path: "teachers",
      iconClass: "bg-neutral-100 text-neutral-700",
      support: "Active faculty",
    },
    {
      label: "Total staff",
      value: m?.totalStaff ?? 0,
      icon: UserCheck,
      path: "staff",
      iconClass: "bg-neutral-100 text-neutral-700",
      support: "Finance, exam & desk",
    },
    {
      label: "Total classes",
      value: m?.totalClasses ?? 0,
      icon: BookOpen,
      path: "academics/classes",
      iconClass: "bg-neutral-100 text-neutral-700",
      support:
        Number(m?.totalSections || 0) > 0
          ? `${m?.totalSections} sections`
          : "Academic classes",
    },
  ];

  const visibleCards = primaryCards.filter(
    (item) =>
      item.path !== "staff" || user?.features?.includes("STAFF_ROLES"),
  );

  return (
    <div className="ui-dashboard ui-dashboard--school-admin w-full space-y-6 pb-12 font-sans text-neutral-900">
      {/* Clean SaaS Header */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-neutral-200/80 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-red-600">
            <span className="h-1.5 w-1.5 rounded-full bg-red-600" aria-hidden="true" />
            <span>{data?.school?.name || user?.school?.name || "Your school"}</span>
          </div>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-neutral-900 sm:text-[26px]">
            School overview
          </h1>
          <p className="mt-1 text-sm text-neutral-500">
            Today’s attendance, student enrollment, financial summary, and academic setup.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href={`${portalBase}/academics/sessions`}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 text-xs font-medium text-neutral-700 shadow-2xs transition-colors hover:border-neutral-300 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none"
          >
            <CalendarDays size={14} className="text-neutral-400" aria-hidden="true" />
            <span>{m?.currentSessionName || "No active session"}</span>
          </Link>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={loading}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-neutral-300 bg-white px-3.5 text-sm font-medium text-neutral-700 shadow-2xs transition-colors hover:border-neutral-400 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 disabled:opacity-60 motion-reduce:transition-none"
          >
            <RefreshCw
              size={14}
              className={loading ? "animate-spin motion-reduce:animate-none" : ""}
              aria-hidden="true"
            />
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <div className="flex items-center gap-2">
            <TriangleAlert size={16} className="shrink-0 text-red-600" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none"
          >
            <RotateCcw size={13} aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {loading && !data ? (
        <div className="space-y-6" role="status" aria-label="Loading school overview">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {visibleCards.map((item) => (
              <div
                key={item.label}
                className="h-32 animate-pulse rounded-2xl border border-neutral-200 bg-white p-5"
              />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="h-48 animate-pulse rounded-2xl border border-neutral-200 bg-white p-5" />
            <div className="h-48 animate-pulse rounded-2xl border border-neutral-200 bg-white p-5" />
            <div className="h-48 animate-pulse rounded-2xl border border-neutral-200 bg-white p-5" />
          </div>
        </div>
      ) : (
        <>
          {/* Key Performance Indicators */}
          <section
            aria-label="Key performance indicators"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            {visibleCards.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.label}
                  href={`${portalBase}/${item.path}`}
                  className="group flex flex-col justify-between rounded-2xl border border-neutral-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)] transition-all hover:border-neutral-300 hover:shadow-[0_4px_12px_rgba(0,0,0,0.05)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-xs font-medium text-neutral-500">{item.label}</span>
                    <span
                      aria-hidden="true"
                      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${item.iconClass}`}
                    >
                      <Icon size={16} strokeWidth={1.8} />
                    </span>
                  </div>
                  <p className="mt-3 text-3xl font-semibold tracking-tight tabular-nums text-neutral-900">
                    {Number(item.value).toLocaleString()}
                  </p>
                  <div className="mt-3 flex items-center justify-between border-t border-neutral-100 pt-2.5 text-xs text-neutral-500">
                    <span>{item.support}</span>
                    <ArrowUpRight
                      size={14}
                      className="text-neutral-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-neutral-700 motion-reduce:transition-none"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              );
            })}
          </section>

          {m &&
          !m.totalStudents &&
          !m.totalTeachers &&
          !m.totalClasses &&
          !m.totalSubjects ? (
            <section className="rounded-2xl border border-neutral-200 bg-white p-8 shadow-xs">
              <h2 className="text-lg font-semibold text-neutral-900">
                Your school isn’t configured yet
              </h2>
              <p className="mt-1 text-sm text-neutral-500">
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
                    className="inline-flex h-9 items-center rounded-lg bg-red-600 px-3.5 text-sm font-semibold text-white transition-colors hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/30 motion-reduce:transition-none"
                  >
                    {label}
                  </Link>
                ))}
              </div>
            </section>
          ) : (
            <>
              {/* Attendance + Academic Setup Bento Row */}
              <section aria-label="Attendance and academic setup" className="grid gap-4 lg:grid-cols-3">
                {/* Student Attendance */}
                <article className={card}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-semibold tracking-tight text-neutral-900">
                        Student attendance today
                      </h2>
                      <p className="mt-0.5 text-xs text-neutral-500">
                        From submitted class registers
                      </p>
                    </div>
                    <Link
                      href={`${portalBase}/attendance/students`}
                      className="inline-flex items-center gap-0.5 text-xs font-medium text-neutral-600 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20"
                    >
                      Report
                      <ChevronRight size={14} aria-hidden="true" />
                    </Link>
                  </div>

                  {hasStudentAttendance ? (
                    <div className="mt-5 flex flex-1 items-center gap-5">
                      <div className="relative h-24 w-24 shrink-0">
                        <svg viewBox="0 0 100 100" className="h-full w-full" role="img" aria-label={`Student attendance ${studentPct}%`}>
                          <circle cx="50" cy="50" r="40" fill="none" stroke="#f5f5f5" strokeWidth="10" />
                          <circle
                            cx="50"
                            cy="50"
                            r="40"
                            pathLength="100"
                            fill="none"
                            stroke="#E0000B"
                            strokeWidth="10"
                            strokeLinecap="round"
                            strokeDasharray={`${studentPct} ${100 - studentPct}`}
                            transform="rotate(-90 50 50)"
                          />
                          <text x="50" y="53" textAnchor="middle" fill="#171717" fontSize="18" fontWeight="700">
                            {studentPct}%
                          </text>
                        </svg>
                      </div>
                      <div className="flex-1 space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-2 text-neutral-600">
                            <span className="h-2 w-2 rounded-full bg-emerald-500" />
                            Present
                          </span>
                          <strong className="font-semibold tabular-nums text-neutral-900">
                            {m?.studentsPresentToday || 0}
                          </strong>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-2 text-neutral-600">
                            <span className="h-2 w-2 rounded-full bg-red-500" />
                            Absent
                          </span>
                          <strong className="font-semibold tabular-nums text-neutral-900">
                            {m?.studentsAbsentToday || 0}
                          </strong>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-2 text-neutral-600">
                            <span className="h-2 w-2 rounded-full bg-amber-500" />
                            Late
                          </span>
                          <strong className="font-semibold tabular-nums text-neutral-900">
                            {m?.studentsLateToday || 0}
                          </strong>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-5 flex flex-1 items-center justify-center rounded-xl border border-neutral-100 bg-neutral-50/70 px-4 py-6 text-center text-xs font-medium text-neutral-500">
                      No student attendance registers submitted today.
                    </div>
                  )}
                </article>

                {/* Teacher Attendance */}
                <article className={card}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-semibold tracking-tight text-neutral-900">
                        Teacher attendance today
                      </h2>
                      <p className="mt-0.5 text-xs text-neutral-500">
                        Actual teacher attendance records
                      </p>
                    </div>
                    <Link
                      href={`${portalBase}/attendance/teachers`}
                      className="inline-flex items-center gap-0.5 text-xs font-medium text-neutral-600 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20"
                    >
                      Report
                      <ChevronRight size={14} aria-hidden="true" />
                    </Link>
                  </div>

                  {hasTeacherAttendance ? (
                    <div className="mt-5 flex flex-1 flex-col justify-between gap-4">
                      <div>
                        <div className="flex items-baseline justify-between">
                          <span className="text-3xl font-semibold tracking-tight tabular-nums text-neutral-900">
                            {teacherPresentPct}%
                          </span>
                          <span className="text-xs text-neutral-500 tabular-nums">
                            {teacherRecorded} total recorded
                          </span>
                        </div>
                        <div className="mt-2.5 flex h-2 overflow-hidden rounded-full bg-neutral-100">
                          <div
                            className="bg-emerald-500 transition-all motion-reduce:transition-none"
                            style={{ width: `${teacherPresentPct}%` }}
                          />
                          <div
                            className="bg-red-500 transition-all motion-reduce:transition-none"
                            style={{ width: `${Math.max(0, 100 - teacherPresentPct)}%` }}
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div className="rounded-xl border border-neutral-100 bg-neutral-50/80 px-3 py-2">
                          <p className="text-[11px] font-medium text-neutral-500">Present</p>
                          <p className="mt-0.5 text-lg font-semibold tabular-nums text-emerald-700">
                            {teacherPresent}
                          </p>
                        </div>
                        <div className="rounded-xl border border-neutral-100 bg-neutral-50/80 px-3 py-2">
                          <p className="text-[11px] font-medium text-neutral-500">Absent</p>
                          <p className="mt-0.5 text-lg font-semibold tabular-nums text-red-600">
                            {teacherAbsent}
                          </p>
                        </div>
                        <div className="rounded-xl border border-neutral-100 bg-neutral-50/80 px-3 py-2">
                          <p className="text-[11px] font-medium text-neutral-500">Recorded</p>
                          <p className="mt-0.5 text-lg font-semibold tabular-nums text-neutral-900">
                            {teacherRecorded}
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-5 flex flex-1 items-center justify-center rounded-xl border border-neutral-100 bg-neutral-50/70 px-4 py-6 text-center text-xs font-medium text-neutral-500">
                      No teacher attendance records available for today.
                    </div>
                  )}
                </article>

                {/* Academic Setup */}
                <article className={card}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-semibold tracking-tight text-neutral-900">
                        Academic setup
                      </h2>
                      <p className="mt-0.5 text-xs text-neutral-500">
                        Current school configuration
                      </p>
                    </div>
                    <span
                      aria-hidden="true"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-100 text-neutral-600"
                    >
                      <BookOpen size={15} />
                    </span>
                  </div>
                  <dl className="mt-4 flex-1 divide-y divide-neutral-100">
                    {[
                      ["Active session", m?.currentSessionName || "Not set"],
                      ["Classes", Number(m?.totalClasses || 0).toLocaleString()],
                      ["Sections", Number(m?.totalSections || 0).toLocaleString()],
                      ["Subjects", Number(m?.totalSubjects || 0).toLocaleString()],
                      ["Timetable entries", Number(m?.timetableSlots || 0).toLocaleString()],
                    ].map(([label, value]) => (
                      <div
                        key={String(label)}
                        className="flex items-center justify-between py-2 text-xs"
                      >
                        <dt className="text-neutral-500">{label}</dt>
                        <dd className="font-semibold tabular-nums text-neutral-900">
                          {value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </article>
              </section>

              {/* Students by Class */}
              <section aria-label="Student distribution" className={card}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold tracking-tight text-neutral-900">
                      Students by class
                    </h2>
                    <p className="mt-0.5 text-xs text-neutral-500">
                      Active enrollment distribution across classes
                    </p>
                  </div>
                  <Link
                    href={`${portalBase}/students`}
                    className="inline-flex items-center gap-0.5 text-xs font-medium text-neutral-600 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20"
                  >
                    Directory
                    <ChevronRight size={14} aria-hidden="true" />
                  </Link>
                </div>
                {distribution.length ? (
                  <div className="mt-4 grid max-h-72 gap-x-8 gap-y-3 overflow-y-auto pr-1 md:grid-cols-2">
                    {distribution.map((row) => {
                      const count = Number(row.count || 0);
                      const share =
                        totalDistributedStudents > 0
                          ? Math.round((count / totalDistributedStudents) * 100)
                          : 0;
                      return (
                        <div key={row.className || "unassigned"} className="space-y-1.5 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="truncate font-medium text-neutral-700"
                              title={row.className || "Unassigned class"}
                            >
                              {row.className || "Unassigned class"}
                            </span>
                            <span className="shrink-0 tabular-nums text-neutral-500">
                              <strong className="font-semibold text-neutral-900">
                                {count.toLocaleString()}
                              </strong>{" "}
                              ({share}%)
                            </span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-neutral-100">
                            <div
                              className="h-full rounded-full bg-red-600 transition-all motion-reduce:transition-none"
                              style={{
                                width: `${Math.max(2, (count / maxClassCount) * 100)}%`,
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="mt-4 rounded-xl border border-neutral-100 bg-neutral-50/70 px-4 py-6 text-center text-xs font-medium text-neutral-500">
                    No student enrollment records available yet.
                  </div>
                )}
              </section>
            </>
          )}
        </>
      )}

      <WorkspaceAnalytics
        refreshKey={refreshCount}
        excludeTitles={["Students by class"]}
      />

      <p className="text-xs text-neutral-400">
        Dashboard figures are calculated from records stored for this school.
      </p>
    </div>
  );
}
