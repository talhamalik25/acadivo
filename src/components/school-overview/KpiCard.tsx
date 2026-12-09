"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { FINANCE_TOKENS } from "@/components/finance-overview/tokens";

function useCountUp(target: number, durationMs = 220) {
  const [val, setVal] = useState(target);
  useEffect(() => {
    if (typeof window === "undefined") {
      setVal(target);
      return;
    }
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced || !Number.isFinite(target)) {
      setVal(target);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      setVal(Math.round(target * eased));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, durationMs]);
  return val;
}

export function KpiCard({
  label,
  value,
  icon: Icon,
  href,
  iconClass,
  context,
  zeroCta,
}: {
  label: string;
  value: number;
  icon: LucideIcon;
  href: string;
  iconClass: string;
  context: string;
  zeroCta?: string;
}) {
  const animated = useCountUp(Number(value || 0));
  const isZero = Number(value || 0) === 0;

  return (
    <Link
      href={href}
      className={`${FINANCE_TOKENS.card} ${FINANCE_TOKENS.cardHover} ${FINANCE_TOKENS.focusRing} group flex flex-col justify-between p-5 hover:-translate-y-0.5`}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">{label}</span>
        <span
          aria-hidden="true"
          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${iconClass}`}
        >
          <Icon className="h-4 w-4" strokeWidth={1.8} />
        </span>
      </div>

      <p
        className={`mt-3 text-3xl font-semibold tracking-tight tabular-nums ${
          isZero
            ? "text-neutral-400 dark:text-neutral-500"
            : "text-neutral-900 dark:text-neutral-50"
        }`}
      >
        {animated.toLocaleString()}
      </p>

      <div className="mt-3 flex items-center justify-between border-t border-neutral-100 pt-2.5 text-xs dark:border-neutral-800">
        {isZero && zeroCta ? (
          <span className="inline-flex items-center gap-1 font-medium text-red-600 dark:text-red-400">
            {zeroCta}
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </span>
        ) : (
          <span className="text-neutral-500 dark:text-neutral-400">{context}</span>
        )}
        <ArrowUpRight
          className="h-3.5 w-3.5 text-neutral-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-neutral-700 dark:group-hover:text-neutral-200 motion-reduce:transition-none"
          aria-hidden="true"
        />
      </div>
    </Link>
  );
}
