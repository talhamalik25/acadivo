"use client";

import { Building2, ChevronDown } from "lucide-react";

export interface SchoolCodeFieldProps {
  schoolSlug: string | null;
  schoolCode: string;
  onSchoolCodeChange: (value: string) => void;
  expanded: boolean;
  onToggleExpanded: () => void;
  onChangeSchool?: () => void;
  disabled?: boolean;
}

export function SchoolCodeField({
  schoolSlug,
  schoolCode,
  onSchoolCodeChange,
  expanded,
  onToggleExpanded,
  onChangeSchool,
  disabled = false,
}: SchoolCodeFieldProps) {
  if (schoolSlug) {
    const schoolDisplay = schoolSlug.replace(/-/g, " ");
    return (
      <div className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-[13px] text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
        <span className="flex min-w-0 items-center gap-2">
          <Building2
            size={15}
            className="shrink-0 text-brand-600 dark:text-red-400"
            aria-hidden="true"
          />
          <span className="truncate">
            Signing in to{" "}
            <strong className="font-semibold capitalize text-zinc-950 dark:text-white">
              {schoolDisplay}
            </strong>
          </span>
        </span>
        {onChangeSchool && (
          <button
            type="button"
            disabled={disabled}
            onClick={onChangeSchool}
            className="shrink-0 text-[13px] font-medium text-brand-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/30 rounded dark:text-red-400"
          >
            Change
          </button>
        )}
      </div>
    );
  }

  return (
    <div>
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls="school-code-panel"
        disabled={disabled}
        onClick={onToggleExpanded}
        className="group inline-flex items-center gap-1.5 rounded text-[13px] font-medium text-zinc-600 transition-colors hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/30 dark:text-zinc-400 dark:hover:text-zinc-100 motion-reduce:transition-none"
      >
        <span>Using your school&apos;s own portal address? Enter school code</span>
        <ChevronDown
          size={15}
          aria-hidden="true"
          className={`transition-transform duration-200 motion-reduce:transition-none ${
            expanded ? "rotate-180" : ""
          }`}
        />
      </button>

      <div
        id="school-code-panel"
        className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none ${
          expanded ? "mt-2.5 grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="overflow-hidden">
          <label
            htmlFor="school-code"
            className="block text-sm font-semibold text-[#1F2430] dark:text-zinc-200"
          >
            School code{" "}
            <span className="font-normal text-[#5B6270] dark:text-zinc-400">
              (optional)
            </span>
          </label>
          <div className="relative mt-1.5">
            <Building2
              size={17}
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#737A89]"
            />
            <input
              id="school-code"
              name="schoolCode"
              autoComplete="organization"
              type="text"
              disabled={disabled || !expanded}
              value={schoolCode}
              onChange={(event) => onSchoolCodeChange(event.target.value)}
              placeholder="e.g. greenfield"
              aria-describedby="school-code-hint"
              className="h-12 w-full rounded-[11px] border border-zinc-300 bg-white pl-10 pr-4 text-base text-[#0F1115] placeholder:text-[#737A89] transition-colors hover:border-zinc-400 focus:border-brand-600 focus:outline-none focus:ring-4 focus:ring-red-600/10 disabled:cursor-not-allowed disabled:opacity-60 [&:-webkit-autofill]:shadow-[0_0_0_1000px_#ffffff_inset] [&:-webkit-autofill]:[-webkit-text-fill-color:#0f1115] dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50 dark:placeholder:text-zinc-400 dark:hover:border-zinc-600 dark:focus:border-red-500 dark:[&:-webkit-autofill]:shadow-[0_0_0_1000px_#18181b_inset] dark:[&:-webkit-autofill]:[-webkit-text-fill-color:#fafafa] motion-reduce:transition-none"
            />
          </div>
          <p
            id="school-code-hint"
            className="mt-1.5 text-xs leading-5 text-zinc-500 dark:text-zinc-400"
          >
            Only needed if your school uses its own portal address — otherwise
            leave this empty.
          </p>
        </div>
      </div>
    </div>
  );
}
