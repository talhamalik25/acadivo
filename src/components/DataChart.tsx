"use client";
import { useId, useState } from "react";
import { BarChart3, Table2 } from "lucide-react";

export type ChartSeries = { label: string; value: number }[];

export default function DataChart({
  title,
  data,
  kind = "bar",
  unit = "",
  description = "",
}: {
  title: string;
  data: ChartSeries;
  kind?: "bar" | "line" | "donut";
  unit?: string;
  description?: string;
}) {
  const id = useId();
  const gradId = useId();
  const [hovered, setHovered] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);

  const rows = data.filter((row) => Number.isFinite(row.value));
  const total = rows.reduce((sum, row) => sum + Math.max(0, row.value), 0);
  const max = Math.max(1, ...rows.map((row) => row.value));
  const format = (value: number) =>
    (unit === "PKR" ? "PKR " : "") +
    value.toLocaleString("en-PK", { maximumFractionDigits: 1 }) +
    (unit === "%" ? "%" : "");

  const accent = "var(--acadivo-action,#E0000B)";
  const palette = [accent, "#1e293b", "#64748b", "#94a3b8", "#b91c1c"];
  const width = 560;
  const height = 200;
  const padLeft = 44;
  const padRight = 18;
  const padTop = 20;
  const padBottom = 26;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const step = rows.length > 1 ? plotW / (rows.length - 1) : 0;
  const points = rows.map((row, index) => [
    rows.length === 1 ? padLeft + plotW / 2 : padLeft + index * step,
    padTop + plotH - (Math.max(0, row.value) / max) * plotH,
  ]);

  const areaPath =
    points.length > 1
      ? `M ${points[0][0]},${padTop + plotH} ` +
        points.map((p) => `L ${p[0]},${p[1]}`).join(" ") +
        ` L ${points[points.length - 1][0]},${padTop + plotH} Z`
      : "";

  let offset = 0;

  return (
    <section
      className="ui-chart flex min-w-0 flex-col rounded-2xl border border-neutral-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)] transition-shadow hover:shadow-[0_4px_12px_rgba(0,0,0,0.04)] motion-reduce:transition-none"
      aria-labelledby={id}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id={id} className="text-sm font-semibold tracking-tight text-neutral-900">
            {title}
          </h3>
          {description && (
            <p className="mt-0.5 text-xs leading-relaxed text-neutral-500">{description}</p>
          )}
        </div>
        {total > 0 && (
          <button
            type="button"
            onClick={() => setShowTable((v) => !v)}
            aria-pressed={showTable}
            title={showTable ? "Show chart" : "View data table"}
            className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-neutral-200 bg-neutral-50 px-2 text-[11px] font-medium text-neutral-600 transition-colors hover:border-neutral-300 hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none"
          >
            <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{showTable ? "Chart" : "Data"}</span>
          </button>
        )}
      </div>

      {!total ? (
        <div className="mt-4 flex flex-1 min-h-40 flex-col items-center justify-center gap-2 rounded-xl border border-neutral-100 bg-neutral-50/70 px-4 py-6 text-center">
          <BarChart3 className="h-5 w-5 text-neutral-400" aria-hidden="true" />
          <p className="text-xs font-medium text-neutral-600">
            No recorded data available for this period.
          </p>
        </div>
      ) : showTable ? (
        <div className="mt-4 max-h-64 flex-1 overflow-y-auto rounded-xl border border-neutral-100">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-neutral-50 text-neutral-500">
              <tr className="border-b border-neutral-200">
                <th className="px-3 py-2 font-medium">Record</th>
                <th className="px-3 py-2 text-right font-medium">Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {rows.map((row, index) => (
                <tr key={index} className="hover:bg-neutral-50">
                  <td className="px-3 py-2 text-neutral-700">{row.label}</td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums text-neutral-900">
                    {format(row.value)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : kind === "donut" ? (
        <div className="mt-5 flex flex-1 flex-wrap items-center justify-center gap-6">
          <div className="relative h-36 w-36 shrink-0">
            <svg role="img" aria-label={title} viewBox="0 0 120 120" className="h-full w-full">
              <title>{rows.map((row) => `${row.label}: ${format(row.value)}`).join("; ")}</title>
              <circle cx="60" cy="60" r="45" fill="none" stroke="#f5f5f5" strokeWidth="11" />
              {rows.map((row, index) => {
                const length = (Math.max(0, row.value) / total) * 100;
                const previous = offset;
                offset += length;
                const isActive = hovered === index;
                return (
                  <circle
                    key={index}
                    cx="60"
                    cy="60"
                    r="45"
                    pathLength="100"
                    fill="none"
                    style={{ stroke: palette[index % palette.length] }}
                    strokeWidth={isActive ? "14" : "11"}
                    strokeDasharray={`${length} ${100 - length}`}
                    strokeDashoffset={-previous}
                    transform="rotate(-90 60 60)"
                    className="cursor-pointer transition-all duration-150 motion-reduce:transition-none"
                    onMouseEnter={() => setHovered(index)}
                    onMouseLeave={() => setHovered(null)}
                  >
                    <title>{`${row.label}: ${format(row.value)}`}</title>
                  </circle>
                );
              })}
              <text x="60" y="57" textAnchor="middle" fill="#171717" fontSize="12" fontWeight="700">
                {hovered !== null
                  ? format(rows[hovered].value)
                  : unit === "PKR"
                    ? "Total"
                    : total.toLocaleString()}
              </text>
              <text x="60" y="72" textAnchor="middle" fill="#737373" fontSize="8.5">
                {hovered !== null
                  ? rows[hovered].label.slice(0, 14)
                  : unit === "PKR"
                    ? format(total)
                    : "recorded"}
              </text>
            </svg>
          </div>
          <ul className="min-w-44 flex-1 space-y-2 text-xs">
            {rows.map((row, index) => {
              const pct = total > 0 ? Math.round((Math.max(0, row.value) / total) * 100) : 0;
              const isActive = hovered === index;
              return (
                <li
                  key={index}
                  onMouseEnter={() => setHovered(index)}
                  onMouseLeave={() => setHovered(null)}
                  className={`flex items-center gap-2.5 rounded-lg px-2 py-1 transition-colors motion-reduce:transition-none ${
                    isActive ? "bg-neutral-50" : ""
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ background: palette[index % palette.length] }}
                  />
                  <span className="flex-1 truncate capitalize text-neutral-600">
                    {row.label.toLowerCase().replaceAll("_", " ")}
                  </span>
                  <span className="text-[11px] tabular-nums text-neutral-400">{pct}%</span>
                  <strong className="font-semibold tabular-nums text-neutral-900">
                    {format(row.value)}
                  </strong>
                </li>
              );
            })}
          </ul>
        </div>
      ) : kind === "line" ? (
        <div className="relative mt-4 flex-1">
          {hovered !== null && rows[hovered] && (
            <div className="pointer-events-none absolute right-2 top-0 z-10 rounded-lg border border-neutral-200 bg-neutral-900 px-2.5 py-1 text-[11px] font-medium text-white shadow-sm">
              <span className="text-neutral-300">{rows[hovered].label}: </span>
              <span className="font-semibold tabular-nums">{format(rows[hovered].value)}</span>
            </div>
          )}
          <svg role="img" aria-label={title} viewBox={`0 0 ${width} ${height}`} className="w-full overflow-visible">
            <title>{rows.map((row) => `${row.label}: ${format(row.value)}`).join("; ")}</title>
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopOpacity="0.14" style={{ stopColor: accent }} />
                <stop offset="100%" stopOpacity="0.0" style={{ stopColor: accent }} />
              </linearGradient>
            </defs>
            {[0, 0.5, 1].map((fraction) => {
              const y = padTop + plotH - fraction * plotH;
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
                    {unit === "PKR"
                      ? (max * fraction) >= 1000
                        ? `${Math.round((max * fraction) / 1000)}k`
                        : Math.round(max * fraction)
                      : format(max * fraction)}
                  </text>
                </g>
              );
            })}
            {areaPath && <path d={areaPath} fill={`url(#${gradId})`} />}
            {rows.length > 1 && (
              <polyline
                points={points.map((point) => point.join(",")).join(" ")}
                fill="none"
                style={{ stroke: accent }}
                strokeWidth="2.25"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}
            {points.map((point, index) => {
              const isActive = hovered === index;
              return (
                <g
                  key={index}
                  className="cursor-pointer"
                  onMouseEnter={() => setHovered(index)}
                  onMouseLeave={() => setHovered(null)}
                >
                  {isActive && (
                    <line
                      x1={point[0]}
                      x2={point[0]}
                      y1={padTop}
                      y2={padTop + plotH}
                      style={{ stroke: accent }}
                      strokeOpacity="0.25"
                      strokeDasharray="2 2"
                    />
                  )}
                  <circle cx={point[0]} cy={point[1]} r="12" fill="transparent" />
                  <circle
                    cx={point[0]}
                    cy={point[1]}
                    r={isActive ? "5" : "3.5"}
                    fill="#ffffff"
                    style={{ stroke: accent }}
                    strokeWidth={isActive ? "2.5" : "2"}
                  >
                    <title>{`${rows[index].label}: ${format(rows[index].value)}`}</title>
                  </circle>
                </g>
              );
            })}
          </svg>
          <div className="mt-1 flex justify-between pl-10 pr-2 text-[11px] text-neutral-500">
            <span>{rows[0]?.label}</span>
            {rows.length > 2 && <span>{rows[Math.floor(rows.length / 2)]?.label}</span>}
            <span>{rows.at(-1)?.label}</span>
          </div>
          {rows.length === 1 && (
            <p className="mt-2 text-xs text-neutral-500">
              One recorded period; more data is needed to show a trend.
            </p>
          )}
        </div>
      ) : (
        <div className="mt-4 max-h-72 flex-1 space-y-2.5 overflow-y-auto pr-1">
          {rows.map((row, index) => {
            const pct = Math.max(2, (Math.max(0, row.value) / max) * 100);
            const isActive = hovered === index;
            return (
              <div
                key={index}
                onMouseEnter={() => setHovered(index)}
                onMouseLeave={() => setHovered(null)}
                className={`rounded-lg px-2 py-1.5 transition-colors motion-reduce:transition-none ${
                  isActive ? "bg-neutral-50" : ""
                }`}
              >
                <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-neutral-700" title={row.label}>
                    {row.label}
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums text-neutral-900">
                    {format(row.value)}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-neutral-100">
                  <div
                    className="h-full rounded-full bg-red-600 transition-all duration-150 motion-reduce:transition-none"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
