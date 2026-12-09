"use client";
import { useEffect, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { FINANCE_TOKENS, formatPKRCard } from "./tokens";

export type StatTone = keyof typeof FINANCE_TOKENS.tones;

function useCountUp(target: number, durationMs = 220) {
  const [value, setValue] = useState(target);

  useEffect(() => {
    if (typeof window === "undefined") {
      setValue(target);
      return;
    }
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced || !Number.isFinite(target)) {
      setValue(target);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const initial = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(initial + (target - initial) * eased);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, durationMs]);

  return value;
}

export function StatCard({
  label,
  amountPKR,
  icon: Icon,
  tone = "neutral",
  subtext,
}: {
  label: string;
  amountPKR: number;
  icon: LucideIcon;
  tone?: StatTone;
  subtext?: string;
}) {
  const animated = useCountUp(Number(amountPKR || 0));
  const formatted = formatPKRCard(animated);
  const fullFormatted = formatPKRCard(Number(amountPKR || 0)).full;
  const toneStyles = FINANCE_TOKENS.tones[tone];

  return (
    <article
      className={`${FINANCE_TOKENS.card} ${FINANCE_TOKENS.cardHover} flex h-full flex-col justify-between p-5`}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">{label}</p>
        <span
          aria-hidden="true"
          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${toneStyles.chip}`}
        >
          <Icon className="h-4 w-4" strokeWidth={1.8} />
        </span>
      </div>
      <div className="mt-3">
        <strong
          title={fullFormatted}
          className="block truncate text-2xl font-semibold tracking-tight tabular-nums text-neutral-900 dark:text-neutral-50"
        >
          {formatted.display}
        </strong>
        {subtext && (
          <p className="mt-1 truncate text-xs text-neutral-500 dark:text-neutral-400">{subtext}</p>
        )}
      </div>
    </article>
  );
}
