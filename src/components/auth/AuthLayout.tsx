"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SHOW_AUTH_NAVBAR } from "@/components/AppChrome";
import { BrandPanel } from "./BrandPanel";

export interface AuthLayoutProps {
  schoolSlug?: string | null;
  showNavbar?: boolean;
  children: ReactNode;
}

export function AuthLayout({
  schoolSlug,
  showNavbar = SHOW_AUTH_NAVBAR,
  children,
}: AuthLayoutProps) {
  return (
    <div
      className={`relative overflow-x-hidden bg-white text-[#0F1115] dark:bg-zinc-950 dark:text-zinc-50 ${
        showNavbar ? "min-h-[calc(100dvh-114px)]" : "min-h-[calc(100dvh-48px)]"
      }`}
    >
      {/* Only shown when the shared auth navbar is toggled off */}
      {!showNavbar && (
        <div className="pointer-events-none absolute right-5 top-4 z-20 flex items-center lg:right-8 lg:top-7">
          <Link
            href="/free-trial"
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3.5 py-2 text-[13px] font-medium text-white backdrop-blur-sm transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400/70 lg:border-zinc-200 lg:bg-white/90 lg:text-[#1F2430] lg:shadow-xs lg:hover:border-zinc-300 lg:hover:bg-zinc-50 lg:hover:text-[#0F1115] lg:dark:border-zinc-800 lg:dark:bg-zinc-900/90 lg:dark:text-zinc-200 lg:dark:hover:bg-zinc-800 motion-reduce:transition-none"
          >
            <span>Start free trial</span>
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
      )}

      {/* Split layout sized to fit cleanly with the header + slim auth footer */}
      <div
        className={`grid grid-cols-1 lg:grid-cols-[1.06fr_1fr] ${
          showNavbar
            ? "min-h-[calc(100dvh-114px)] lg:h-[calc(100dvh-114px)]"
            : "min-h-[calc(100dvh-48px)] lg:h-[calc(100dvh-48px)]"
        }`}
      >
        <BrandPanel schoolSlug={schoolSlug} showLogo={!showNavbar} />

        <div className="flex flex-col justify-center px-6 py-6 sm:px-10 lg:overflow-y-auto lg:px-12 lg:py-8">
          <div className="mx-auto flex w-full max-w-[420px] flex-col justify-center">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
