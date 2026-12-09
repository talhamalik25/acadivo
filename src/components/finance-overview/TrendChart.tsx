"use client";
import { useId, useState } from "react";
import { TrendingUp } from "lucide-react";
import { FINANCE_TOKENS, formatPKRCard } from "./tokens";

export type TrendPoint = { label: string; fullDate: string; value: number };

export function TrendChart({
  title,
  subtitle,
  points,
}: {
  title: string;
  subtitle: string;
  points: TrendPoint[];
}) {
  const id = useId();
  const gradId = useId();
  const [hovered, setHovered] = useState<number | null>(null);

  const total = points.reduce((sum, p) => sum + Math.max(0, p.value), 0);
  const max = Math.max(1, ...points.map((p) => p.value));

  const width = 560;
  const height = 200;
  const padLeft = 46;
  const padRight = 18;
  const padTop = 20;
  const padBottom = 26;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const step = points.length > 1 ? plotW / (points.length - 1) : 0;

  const coords = points.map((p, index) => [
    points.length === 1 ? padLeft + plotW / 2 : padLeft + index * step,
    padTop + plotH - (Math.max(0, p.value) / max) * plotH,
  ]);

  const areaPath =
    coords.length > 1
      ? `M ${coords[0][0]},${padTop + plotH} ` +
        coords.map((c) => `L ${c[0]},${c[1]}`).join(" ") +
        ` L ${coords[coords.length - 1][0]},${padTop + plotH} Z`
      : "";

  return (
    <section
      aria-labelledby={id}
      className={`${FINANCE_TOKENS.card} flex min-w-0 flex-col p-5`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id={id} className="text-sm font-semibold tracking-tight text-neutral-900 dark:text-neutral-50">
            {title}
          </h2>
          <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">{subtitle}</p>
        </div>
        {total > 0 && (
          <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold tabular-nums text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
            {formatPKRCard(total).display}
          </span>
        )}
      </div>

      {!points.length || total === 0 ? (
        <div className="mt-4 flex flex-1 min-h-44 flex-col items-center justify-center gap-2 rounded-xl border border-neutral-100 bg-neutral-50/70 px-4 py-6 text-center dark:border-neutral-800 dark:bg-neutral-800/40">
          <TrendingUp className="h-5 w-5 text-neutral-400" aria-hidden="true" />
          <p className="text-xs font-medium text-neutral-600 dark:text-neutral-300">
            No collection entries in the selected date range.
          </p>
        </div>
      ) : (
        <div className="relative mt-4 flex-1">
          {hovered !== null && points[hovered] && (
            <div className="pointer-events-none absolute right-2 top-0 z-10 rounded-lg border border-neutral-200 bg-neutral-900 px-2.5 py-1 text-[11px] font-medium text-white shadow-sm dark:border-neutral-700 dark:bg-neutral-800">
              <span className="text-neutral-300">{points[hovered].fullDate}: </span>
              <span className="font-semibold tabular-nums">
                {formatPKRCard(points[hovered].value).full}
              </span>
            </div>
          )}
          <svg
            role="img"
            aria-label={title}
            viewBox={`0 0 ${width} ${height}`}
            className="w-full overflow-visible"
          >
            <title>
              {points.map((p) => `${p.fullDate}: ${formatPKRCard(p.value).full}`).join("; ")}
            </title>
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10b981" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
              </linearGradient>
            </defs>
            {[0, 0.5, 1].map((fraction) => {
              const y = padTop + plotH - fraction * plotH;
              const tick = max * fraction;
              return (
                <g key={fraction}>
                  <line
                    x1={padLeft}
                    x2={width - padRight}
                    y1={y}
                    y2={y}
                    stroke="#e5e5e5"
                    strokeDasharray={fraction === 0 ? undefined : "3 3"}
                  />
                  <text
                    x={padLeft - 6}
                    y={y + 3}
                    textAnchor="end"
                    fontSize="9.5"
                    fill="#737373"
                  >
                    {tick >= 1000 ? `${Math.round(tick / 1000)}k` : Math.round(tick)}
                  </text>
                </g>
              );
            })}
            {areaPath && <path d={areaPath} fill={`url(#${gradId})`} />}
            {coords.length > 1 && (
              <polyline
                points={coords.map((c) => c.join(",")).join(" ")}
                fill="none"
                stroke="#10b981"
                strokeWidth="2.25"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}
            {coords.map((c, index) => {
              const active = hovered === index;
              return (
                <g
                  key={index}
                  className="cursor-pointer"
                  onMouseEnter={() => setHovered(index)}
                  onMouseLeave={() => setHovered(null)}
                >
                  {active && (
                    <line
                      x1={c[0]}
                      x2={c[0]}
                      y1={padTop}
                      y2={padTop + plotH}
                      stroke="#10b981"
                      strokeOpacity="0.3"
                      strokeDasharray="2 2"
                    />
                  )}
                  <circle cx={c[0]} cy={c[1]} r="12" fill="transparent" />
                  <circle
                    cx={c[0]}
                    cy={c[1]}
                    r={active ? "5" : "3.5"}
                    fill="#ffffff"
                    stroke="#10b981"
                    strokeWidth={active ? "2.5" : "2"}
                  >
                    <title>{`${points[index].fullDate}: ${formatPKRCard(points[index].value).full}`}</title>
                  </circle>
                </g>
              );
            })}
          </svg>
          <div className="mt-1 flex justify-between pl-11 pr-2 text-[11px] text-neutral-500 dark:text-neutral-400">
            <span>{points[0]?.label}</span>
            {points.length > 2 && <span>{points[Math.floor(points.length / 2)]?.label}</span>}
            <span>{points.at(-1)?.label}</span>
          </div>
          {points.length === 1 && (
            <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
              Single recorded day in this range; select a wider range to see multi-day trends.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
