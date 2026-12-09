"use client";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowUpRight } from "lucide-react";
import { FINANCE_TOKENS } from "./tokens";

export function ActionTile({
  href,
  title,
  description,
  icon: Icon,
  accent = false,
}: {
  href: string;
  title: string;
  description: string;
  icon: LucideIcon;
  accent?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`${FINANCE_TOKENS.card} ${FINANCE_TOKENS.cardHover} ${FINANCE_TOKENS.focusRing} group flex items-start gap-3.5 p-4 hover:-translate-y-0.5`}
    >
      <span
        aria-hidden="true"
        className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors motion-reduce:transition-none ${
          accent
            ? "bg-red-50 text-red-600 group-hover:bg-red-100 dark:bg-red-950/60 dark:text-red-400"
            : "bg-neutral-100 text-neutral-700 group-hover:bg-neutral-200/70 dark:bg-neutral-800 dark:text-neutral-300"
        }`}
      >
        <Icon className="h-4 w-4" strokeWidth={1.8} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            {title}
          </span>
          <ArrowUpRight
            className="h-4 w-4 shrink-0 text-neutral-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-neutral-700 dark:group-hover:text-neutral-200 motion-reduce:transition-none"
            aria-hidden="true"
          />
        </div>
        <p className="mt-0.5 line-clamp-1 text-xs text-neutral-500 dark:text-neutral-400">
          {description}
        </p>
      </div>
    </Link>
  );
}
