"use client";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowRight } from "lucide-react";
import { FINANCE_TOKENS } from "@/components/finance-overview/tokens";

export function EmptyState({
  icon: Icon,
  title,
  description,
  ctaLabel,
  ctaHref,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  ctaLabel?: string;
  ctaHref?: string;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-neutral-100 bg-neutral-50/70 px-4 py-6 text-center dark:border-neutral-800 dark:bg-neutral-800/40">
      <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white text-neutral-400 shadow-2xs ring-1 ring-neutral-200/70 dark:bg-neutral-900 dark:ring-neutral-700">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <p className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">{title}</p>
      {description && (
        <p className="max-w-xs text-[11px] leading-relaxed text-neutral-500 dark:text-neutral-400">
          {description}
        </p>
      )}
      {ctaLabel && ctaHref && (
        <Link
          href={ctaHref}
          className={`mt-1 inline-flex items-center gap-1 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 transition-colors hover:border-neutral-300 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 ${FINANCE_TOKENS.focusRing}`}
        >
          <span>{ctaLabel}</span>
          <ArrowRight className="h-3 w-3" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}
