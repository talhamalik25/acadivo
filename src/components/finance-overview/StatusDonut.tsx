"use client";
import { useId, useState } from "react";
import { PieChart } from "lucide-react";
import { FINANCE_TOKENS } from "./tokens";

export type DonutSegment = { label: string; value: number; color: string };

export function StatusDonut({
  title,
  subtitle,
  total,
  segments,
  emptyMessage = "No challans generated yet.",
  centerUnit = "total challans",
}: {
  title: string;
  subtitle: string;
  total: number;
  segments: DonutSegment[];
  emptyMessage?: string;
  centerUnit?: string;
}) {
  const id = useId();
  const [hovered, setHovered] = useState<number | null>(null);
  const visible = segments.filter((s) => s.value > 0);
  const sum = visible.reduce((acc, s) => acc + s.value, 0);
  let offset = 0;

  return (
    <section
      aria-labelledby={id}
      className={`${FINANCE_TOKENS.card} flex min-w-0 flex-col p-5`}
    >
      <div>
        <h2 id={id} className="text-sm font-semibold tracking-tight text-neutral-900 dark:text-neutral-50">
          {title}
        </h2>
        <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">{subtitle}</p>
      </div>

      {!total || !sum ? (
        <div className="mt-4 flex flex-1 min-h-44 flex-col items-center justify-center gap-2 rounded-xl border border-neutral-100 bg-neutral-50/70 px-4 py-6 text-center dark:border-neutral-800 dark:bg-neutral-800/40">
          <PieChart className="h-5 w-5 text-neutral-400" aria-hidden="true" />
          <p className="text-xs font-medium text-neutral-600 dark:text-neutral-300">
            {emptyMessage}
          </p>
        </div>
      ) : (
        <div className="mt-5 flex flex-1 flex-wrap items-center justify-center gap-6">
          <div className="relative h-36 w-36 shrink-0">
            <svg role="img" aria-label={title} viewBox="0 0 120 120" className="h-full w-full">
              <title>{segments.map((s) => `${s.label}: ${s.value}`).join("; ")}</title>
              <circle cx="60" cy="60" r="45" fill="none" stroke="#f5f5f5" strokeWidth="12" />
              {visible.map((seg, index) => {
                const length = (seg.value / sum) * 100;
                const previous = offset;
                offset += length;
                const active = hovered === index;
                return (
                  <circle
                    key={seg.label}
                    cx="60"
                    cy="60"
                    r="45"
                    pathLength="100"
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={active ? "14.5" : "12"}
                    strokeDasharray={`${length} ${100 - length}`}
                    strokeDashoffset={-previous}
                    transform="rotate(-90 60 60)"
                    className="cursor-pointer transition-all duration-150 motion-reduce:transition-none"
                    onMouseEnter={() => setHovered(index)}
                    onMouseLeave={() => setHovered(null)}
                  >
                    <title>{`${seg.label}: ${seg.value}`}</title>
                  </circle>
                );
              })}
              <text x="60" y="57" textAnchor="middle" fill="#171717" fontSize="15" fontWeight="700">
                {hovered !== null ? visible[hovered]?.value.toLocaleString() : total.toLocaleString()}
              </text>
              <text x="60" y="72" textAnchor="middle" fill="#737373" fontSize="9">
                {hovered !== null ? visible[hovered]?.label : centerUnit}
              </text>
            </svg>
          </div>

          <ul className="min-w-44 flex-1 space-y-2 text-xs">
            {segments.map((seg) => {
              const pct = sum > 0 ? Math.round((seg.value / sum) * 100) : 0;
              const visIdx = visible.findIndex((v) => v.label === seg.label);
              const active = visIdx >= 0 && hovered === visIdx;
              return (
                <li
                  key={seg.label}
                  onMouseEnter={() => visIdx >= 0 && setHovered(visIdx)}
                  onMouseLeave={() => setHovered(null)}
                  className={`flex items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors motion-reduce:transition-none ${
                    active ? "bg-neutral-50 dark:bg-neutral-800/70" : ""
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ background: seg.color }}
                  />
                  <span className="flex-1 text-neutral-600 dark:text-neutral-300">{seg.label}</span>
                  <span className="tabular-nums text-neutral-400">{pct}%</span>
                  <strong className="font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                    {seg.value.toLocaleString()}
                  </strong>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
