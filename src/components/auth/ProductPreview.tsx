"use client";

/**
 * Decorative high-fidelity dashboard preview for the login brand panel.
 * Built purely with Tailwind and inline SVG; contains illustrative placeholder figures only.
 */
export function ProductPreview() {
  const attendancePercent = 94;
  const ringRadius = 20;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - attendancePercent / 100);
  const bars = [44, 62, 54, 76, 68, 88, 82];

  return (
    <div
      aria-hidden="true"
      className="relative mx-auto w-full max-w-[540px] select-none py-1"
    >
      {/* Main tilted workspace frame with subtle float */}
      <div className="animate-login-float relative rounded-2xl border border-white/15 bg-[#131722]/90 p-5 shadow-[0_28px_70px_-15px_rgba(0,0,0,0.75)] backdrop-blur-md transition-transform duration-300 lg:-rotate-1 lg:hover:rotate-0 motion-reduce:animate-none motion-reduce:transform-none motion-reduce:transition-none">
        {/* Window chrome */}
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#ff5a63]" />
            <span className="ml-2 font-mono text-xs text-[#A9AFBD]">
              portal.acadivo.app
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-200">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Live term
          </span>
        </div>

        {/* Stat cards row */}
        <div className="mt-3.5 grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
            <p className="text-xs text-[#A9AFBD]">Students</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-white">
              1,248
            </p>
            <p className="mt-0.5 text-xs text-emerald-300">+3.2% term</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
            <p className="text-xs text-[#A9AFBD]">Collected</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-white">
              91.4%
            </p>
            <p className="mt-0.5 text-xs text-[#A9AFBD]">Monthly cycle</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
            <p className="text-xs text-[#A9AFBD]">Staff active</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-white">
              84
            </p>
            <p className="mt-0.5 text-xs text-[#ff9da2]">All sections</p>
          </div>
        </div>

        {/* Middle widgets: Fee Collection Mini Chart + Attendance Ring */}
        <div className="mt-3 grid grid-cols-[1.35fr_1fr] gap-3">
          {/* Fee collection widget with mini bar chart */}
          <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#D5D8E0]">
                Fee collection
              </span>
              <span className="text-xs font-semibold text-emerald-300">
                +12.4%
              </span>
            </div>
            <div className="mt-3 flex h-14 items-end gap-2">
              {bars.map((height, idx) => (
                <div
                  key={idx}
                  style={{ height: `${height}%` }}
                  className={`flex-1 rounded-t ${
                    idx === bars.length - 1
                      ? "bg-gradient-to-t from-[#E0000B] to-[#ff6b73]"
                      : "bg-white/20"
                  }`}
                />
              ))}
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-[#A9AFBD]">
              <span>Challans synced</span>
              <span className="tabular-nums text-[#D5D8E0]">98.2%</span>
            </div>
          </div>

          {/* Attendance ring widget */}
          <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-white/[0.04] p-3">
            <span className="text-xs font-medium text-[#D5D8E0]">
              Attendance
            </span>
            <div className="my-1.5 flex items-center gap-3">
              <svg
                viewBox="0 0 52 52"
                className="h-12 w-12 shrink-0 -rotate-90"
              >
                <circle
                  cx="26"
                  cy="26"
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.14)"
                  strokeWidth="5"
                />
                <circle
                  cx="26"
                  cy="26"
                  r={ringRadius}
                  fill="none"
                  stroke="#ff5c65"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                />
              </svg>
              <div>
                <p className="text-lg font-semibold tabular-nums text-white">
                  {attendancePercent}%
                </p>
                <p className="text-xs text-[#A9AFBD]">Present today</p>
              </div>
            </div>
            <span className="text-xs text-[#A9AFBD]">Updated 08:30</span>
          </div>
        </div>
      </div>

      {/* Floating glass card */}
      <div className="animate-login-float-delayed mt-3 flex items-center justify-between gap-3 rounded-xl border border-white/15 bg-white/[0.08] px-4 py-2.5 shadow-xl backdrop-blur-md lg:ml-auto lg:-mt-3 lg:mr-3 lg:w-[82%] lg:rotate-1 motion-reduce:animate-none">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#E0000B]/25 text-xs font-semibold text-[#ff9da2]">
            ✓
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-white">
              Role-scoped portals ready
            </p>
            <p className="truncate text-xs text-[#A9AFBD]">
              Admin, Finance, Teacher &amp; Parent
            </p>
          </div>
        </div>
        <span className="shrink-0 rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-medium text-[#F2F3F7]">
          Active
        </span>
      </div>
    </div>
  );
}
