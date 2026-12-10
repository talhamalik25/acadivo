"use client";

import type { CSSProperties } from "react";

/** Layout-matching shimmer placeholder used by the finance workspace loading states. */
export function Skeleton({
  className = "",
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span
      aria-hidden="true"
      style={style}
      className={`block animate-pulse rounded-md bg-neutral-200/70 motion-reduce:animate-none dark:bg-neutral-800 ${className}`}
    />
  );
}
