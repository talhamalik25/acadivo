"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BrandPanel } from "./BrandPanel";

export interface AuthLayoutProps {
  schoolSlug?: string | null;
  children: ReactNode;
}

export function AuthLayout({ schoolSlug, children }: AuthLayoutProps) {
  const openAskAcadivo = () => {
    window.dispatchEvent(new CustomEvent("acadivo:open-guide"));
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-white text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50">
      {/* Top-right secondary "Start free trial" link floating over the page */}
      <div className="pointer-events-none absolute right-5 top-4 z-20 flex items-center lg:right-8 lg:top-7">
        <Link
          href="/free-trial"
          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3.5 py-2 text-[13px] font-medium text-white backdrop-blur-sm transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400/70 lg:border-zinc-200 lg:bg-white/90 lg:text-zinc-700 lg:shadow-xs lg:hover:border-zinc-300 lg:hover:bg-zinc-50 lg:hover:text-zinc-950 lg:dark:border-zinc-800 lg:dark:bg-zinc-900/90 lg:dark:text-zinc-200 lg:dark:hover:bg-zinc-800 motion-reduce:transition-none"
        >
          <span>Start free trial</span>
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </div>

      {/* Full-viewport split layout */}
      <div className="grid min-h-screen grid-cols-1 lg:grid-cols-[1.06fr_1fr]">
        <BrandPanel schoolSlug={schoolSlug} />

        <div className="flex min-h-[calc(100vh-76px)] flex-col justify-between px-6 py-8 sm:px-10 lg:min-h-screen lg:px-12 lg:py-9">
          {/* Spacer on desktop to keep the form vertically balanced */}
          <div className="hidden lg:block lg:h-8" aria-hidden="true" />

          <div className="my-auto flex w-full justify-center py-4">
            {children}
          </div>

          {/* Quiet page footer */}
          <footer className="mx-auto flex w-full max-w-[420px] flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-zinc-100 pt-4 text-xs text-zinc-500 dark:border-zinc-900 dark:text-zinc-400">
            <nav aria-label="Legal and support" className="flex flex-wrap items-center gap-x-4 gap-y-1">
              {/* TODO: Link Privacy, Terms, and Status when dedicated routes exist */}
              <span title="Privacy policy coming soon" className="cursor-default text-zinc-500 dark:text-zinc-400">
                Privacy
              </span>
              <span title="Terms of service coming soon" className="cursor-default text-zinc-500 dark:text-zinc-400">
                Terms
              </span>
              <span title="System status page coming soon" className="cursor-default text-zinc-500 dark:text-zinc-400">
                Status
              </span>
              <Link
                href="/contact"
                className="rounded text-zinc-600 transition-colors hover:text-zinc-950 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/30 dark:text-zinc-300 dark:hover:text-white"
              >
                Help
              </Link>
            </nav>

            <button
              type="button"
              onClick={openAskAcadivo}
              className="rounded text-xs font-medium text-zinc-600 transition-colors hover:text-brand-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/30 dark:text-zinc-300 dark:hover:text-red-400"
            >
              Ask Acadivo
            </button>
          </footer>
        </div>
      </div>
    </div>
  );
}
