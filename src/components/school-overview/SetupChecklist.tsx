"use client";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Circle } from "lucide-react";
import { FINANCE_TOKENS } from "@/components/finance-overview/tokens";

export type SetupStep = {
  label: string;
  value: string | number;
  done: boolean;
  setupHref: string;
};

export function SetupChecklist({ steps }: { steps: SetupStep[] }) {
  const completedCount = steps.filter((s) => s.done).length;
  const pct = steps.length ? Math.round((completedCount / steps.length) * 100) : 0;

  return (
    <article className={`${FINANCE_TOKENS.card} flex flex-col p-5`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-neutral-900 dark:text-neutral-50">
            Academic setup
          </h2>
          <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
            {completedCount} of {steps.length} steps configured
          </p>
        </div>
        <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
          {pct}%
        </span>
      </div>

      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
        <div
          className="h-full rounded-full bg-emerald-500 transition-[width] duration-300 motion-reduce:transition-none"
          style={{ width: `${pct}%` }}
        />
      </div>

      <ul className="mt-4 flex-1 divide-y divide-neutral-100 dark:divide-neutral-800">
        {steps.map((step) => (
          <li key={step.label} className="flex items-center justify-between gap-2 py-2 text-xs">
            <div className="flex items-center gap-2">
              {step.done ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
              ) : (
                <Circle className="h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
              )}
              <span
                className={
                  step.done
                    ? "text-neutral-700 dark:text-neutral-300"
                    : "font-medium text-neutral-900 dark:text-neutral-100"
                }
              >
                {step.label}
              </span>
            </div>

            {step.done ? (
              <span className="font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                {step.value}
              </span>
            ) : (
              <Link
                href={step.setupHref}
                className={`inline-flex items-center gap-0.5 font-semibold text-red-600 hover:text-red-700 dark:text-red-400 ${FINANCE_TOKENS.focusRing}`}
              >
                <span>Set up</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            )}
          </li>
        ))}
      </ul>
    </article>
  );
}
