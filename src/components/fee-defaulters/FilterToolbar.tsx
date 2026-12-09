"use client";
import { useEffect, useRef } from "react";
import {
  ChevronDown,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { FINANCE_TOKENS } from "@/components/finance-overview/tokens";

const CONTROL =
  "h-9 w-full min-w-0 rounded-lg border border-neutral-300 bg-white px-3 font-sans text-xs font-normal text-neutral-900 placeholder:text-neutral-400 transition-colors hover:border-neutral-400 focus-visible:border-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 disabled:bg-neutral-50 disabled:text-neutral-500 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 dark:disabled:bg-neutral-800 motion-reduce:transition-none";

export function FilterToolbar({
  filters,
  onSet,
  onReset,
  todayValue,
  presets,
  branches,
  sessions,
  categories,
  classes,
  sections,
  advancedCount,
  onOpenAdvanced,
}: {
  filters: Record<string, any>;
  onSet: (key: string, value: any) => void;
  onReset: () => void;
  todayValue: string;
  presets: Array<[string, string]>;
  branches: any[];
  sessions: any[];
  categories: any[];
  classes: any[];
  sections: any[];
  advancedCount: number;
  onOpenAdvanced: () => void;
}) {
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const activeChips: Array<{ key: string; label: string; onClear: () => void }> = [];
  if (filters.search) activeChips.push({ key: "search", label: `Search: "${filters.search}"`, onClear: () => onSet("search", "") });
  if (filters.asOf && filters.asOf !== todayValue) activeChips.push({ key: "asOf", label: `As of ${filters.asOf}`, onClear: () => onSet("asOf", todayValue) });
  if (filters.branchId) {
    const b = branches.find((item) => item._id === filters.branchId);
    activeChips.push({ key: "branchId", label: `Branch: ${b?.name || filters.branchId}`, onClear: () => onSet("branchId", "") });
  }
  if (filters.academicSession) activeChips.push({ key: "academicSession", label: `Session: ${filters.academicSession}`, onClear: () => onSet("academicSession", "") });
  if (filters.classCategory) activeChips.push({ key: "classCategory", label: `Category: ${filters.classCategory}`, onClear: () => onSet("classCategory", "") });
  if (filters.classId) {
    const c = classes.find((item) => item._id === filters.classId);
    activeChips.push({ key: "classId", label: `Class: ${c?.name || filters.classId}`, onClear: () => { onSet("classId", ""); onSet("sectionId", ""); } });
  }
  if (filters.sectionId) {
    const s = sections.find((item) => item._id === filters.sectionId);
    activeChips.push({ key: "sectionId", label: `Section: ${s?.name || filters.sectionId}`, onClear: () => onSet("sectionId", "") });
  }
  if (filters.month) activeChips.push({ key: "month", label: `Month: ${filters.month}`, onClear: () => onSet("month", "") });
  if (filters.from) activeChips.push({ key: "from", label: `From: ${filters.from}`, onClear: () => onSet("from", "") });
  if (filters.to) activeChips.push({ key: "to", label: `To: ${filters.to}`, onClear: () => onSet("to", "") });
  if (filters.pendingMonths && filters.pendingMonths !== "ALL") activeChips.push({ key: "pendingMonths", label: `Pending: ${filters.pendingMonths} mo`, onClear: () => onSet("pendingMonths", "ALL") });
  if (filters.minOverdueDays) activeChips.push({ key: "minOverdueDays", label: `Min ${filters.minOverdueDays}d overdue`, onClear: () => onSet("minOverdueDays", "") });
  if (filters.minAmount !== undefined && filters.minAmount !== "") activeChips.push({ key: "minAmount", label: `Min PKR ${filters.minAmount}`, onClear: () => onSet("minAmount", "") });
  if (filters.maxAmount !== undefined && filters.maxAmount !== "") activeChips.push({ key: "maxAmount", label: `Max PKR ${filters.maxAmount}`, onClear: () => onSet("maxAmount", "") });

  return (
    <section
      aria-label="Defaulter filters"
      className={`${FINANCE_TOKENS.card} print:hidden space-y-3 p-4`}
    >
      {/* Top Row: Search + Quick Filter Chips */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
        <div className="relative w-full shrink-0 xl:w-80">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400"
            aria-hidden="true"
          />
          <input
            ref={searchRef}
            type="search"
            value={filters.search || ""}
            onChange={(e) => onSet("search", e.target.value)}
            placeholder="Search by student, ID or guardian"
            aria-label="Search defaulters"
            className={`${CONTROL} pl-8 pr-14`}
          />
          <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-neutral-200 bg-neutral-50 px-1.5 py-0.5 font-sans text-[10px] font-medium text-neutral-400 sm:inline-block dark:border-neutral-700 dark:bg-neutral-800">
            Ctrl K
          </kbd>
        </div>

        <div
          role="tablist"
          aria-label="Quick defaulter filters"
          className="flex flex-1 flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5"
        >
          {presets.map(([label, value]) => {
            const active = filters.status === value;
            return (
              <button
                key={label}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSet("status", value)}
                className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-colors motion-reduce:transition-none ${FINANCE_TOKENS.focusRing} ${
                  active
                    ? "bg-red-600 text-white shadow-2xs"
                    : "border border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Middle Row: Dropdowns + Advanced Drawer Trigger */}
      <div className="flex flex-wrap items-end gap-2.5">
        <div className="grid flex-1 grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          <label className="block min-w-0">
            <span className="mb-1 block truncate text-[11px] font-medium text-neutral-500">As of date</span>
            <input
              type="date"
              className={CONTROL}
              value={filters.asOf}
              onChange={(e) => onSet("asOf", e.target.value)}
            />
          </label>

          {branches.length > 0 && (
            <label className="block min-w-0">
              <span className="mb-1 block truncate text-[11px] font-medium text-neutral-500">Branch</span>
              <div className="relative">
                <select
                  className={`${CONTROL} appearance-none truncate pr-7`}
                  value={filters.branchId || ""}
                  onChange={(e) => onSet("branchId", e.target.value)}
                >
                  <option value="">All branches</option>
                  {branches.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
              </div>
            </label>
          )}

          <label className="block min-w-0">
            <span className="mb-1 block truncate text-[11px] font-medium text-neutral-500">Session</span>
            <div className="relative">
              <select
                className={`${CONTROL} appearance-none truncate pr-7`}
                value={filters.academicSession || ""}
                onChange={(e) => onSet("academicSession", e.target.value)}
              >
                <option value="">All sessions</option>
                {sessions.map((s) => (
                  <option key={s._id} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
            </div>
          </label>

          <label className="block min-w-0">
            <span className="mb-1 block truncate text-[11px] font-medium text-neutral-500">Category</span>
            <div className="relative">
              <select
                className={`${CONTROL} appearance-none truncate pr-7`}
                value={filters.classCategory || ""}
                onChange={(e) => onSet("classCategory", e.target.value)}
              >
                <option value="">All categories</option>
                {categories.map((c) => (
                  <option key={c._id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
            </div>
          </label>

          <label className="block min-w-0">
            <span className="mb-1 block truncate text-[11px] font-medium text-neutral-500">Class</span>
            <div className="relative">
              <select
                className={`${CONTROL} appearance-none truncate pr-7`}
                value={filters.classId || ""}
                onChange={(e) => {
                  onSet("classId", e.target.value);
                  onSet("sectionId", "");
                }}
              >
                <option value="">All classes</option>
                {classes.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
            </div>
          </label>

          <label className="block min-w-0">
            <span className="mb-1 block truncate text-[11px] font-medium text-neutral-500">Section</span>
            <div className="relative">
              <select
                disabled={!filters.classId}
                className={`${CONTROL} appearance-none truncate pr-7`}
                value={filters.sectionId || ""}
                onChange={(e) => onSet("sectionId", e.target.value)}
              >
                <option value="">All sections</option>
                {sections.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
            </div>
          </label>
        </div>

        <button
          type="button"
          onClick={onOpenAdvanced}
          className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-neutral-300 bg-white px-3 text-xs font-medium text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800 ${FINANCE_TOKENS.focusRing}`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-neutral-500" aria-hidden="true" />
          <span>Advanced</span>
          {advancedCount > 0 && (
            <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white">
              {advancedCount}
            </span>
          )}
        </button>
      </div>

      {/* Active Filter Chips + Reset All */}
      {(activeChips.length > 0 || filters.status !== "ALL") && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-neutral-100 pt-2.5 dark:border-neutral-800">
          <span className="text-[11px] font-medium text-neutral-400">Active:</span>
          {activeChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.onClear}
              className={`inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-0.5 text-[11px] font-medium text-neutral-700 transition-colors hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 ${FINANCE_TOKENS.focusRing}`}
            >
              <span>{chip.label}</span>
              <X className="h-3 w-3 text-neutral-400" aria-hidden="true" />
            </button>
          ))}
          <button
            type="button"
            onClick={onReset}
            className={`ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 ${FINANCE_TOKENS.focusRing}`}
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Reset all
          </button>
        </div>
      )}
    </section>
  );
}
