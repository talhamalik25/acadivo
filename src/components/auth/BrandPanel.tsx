"use client";

import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import PublicLogo from "@/components/PublicLogo";
import { ProductPreview } from "./ProductPreview";

export interface BrandPanelProps {
  schoolSlug?: string | null;
}

export function BrandPanel({ schoolSlug }: BrandPanelProps) {
  return (
    <aside className="relative flex flex-col justify-between overflow-hidden bg-[#0b0d12] px-6 py-4 text-white lg:min-h-screen lg:px-12 lg:py-8">
      {/* Ambient depth: soft red radial glow + subtle grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(60% 50% at 18% 12%, rgba(224, 0, 11, 0.22), transparent 70%), radial-gradient(45% 45% at 88% 82%, rgba(239, 68, 68, 0.12), transparent 70%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.18]"
        style={{
          backgroundSize: "36px 36px",
          backgroundImage:
            "linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)",
        }}
      />

      {/* Top-left logo over the dark panel (no white box) */}
      <div className="relative z-10 flex items-center justify-between gap-4 pr-36 lg:pr-0">
        <Link
          href="/"
          aria-label="Acadivo home"
          className="inline-flex items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0d12]"
        >
          <PublicLogo className="w-32 brightness-0 invert sm:w-36 lg:w-40" />
        </Link>
        {schoolSlug && (
          <span className="hidden items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-zinc-200 sm:inline-flex lg:hidden">
            <span className="h-1.5 w-1.5 rounded-full bg-[#ff5c65]" />
            {schoolSlug.replace(/-/g, " ")}
          </span>
        )}
      </div>

      {/* Main story + ProductPreview (hidden on compact mobile header) */}
      <div className="relative z-10 my-auto hidden py-6 lg:flex lg:flex-col lg:gap-7">
        <div className="max-w-[500px]">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#ff9da2]">
            One school. Connected.
          </p>
          <h2 className="ac-brand-headline mt-3 text-[clamp(44px,3.6vw,54px)] font-semibold leading-[1.08] tracking-tight">
            Less administration.
            <span className="mt-1 block bg-gradient-to-r from-[#ff4d57] via-[#ff6b73] to-[#ff9ca1] bg-clip-text text-transparent">
              More possibility.
            </span>
          </h2>
          <p className="mt-4 max-w-[430px] text-[15px] leading-relaxed text-zinc-300">
            A focused workspace for the people who keep your school moving. Pick
            up right where you left off.
          </p>
        </div>

        <div>
          <ProductPreview />
        </div>
      </div>

      {/* Bottom trust & security note */}
      <div className="relative z-10 hidden border-t border-white/10 pt-5 lg:block">
        <p className="text-xs font-medium uppercase tracking-[0.12em] text-zinc-300">
          Trusted by modern schools across Pakistan
        </p>
        <div className="mt-2.5 flex items-start gap-3">
          <ShieldCheck
            size={18}
            className="mt-0.5 shrink-0 text-[#ff8a90]"
            aria-hidden="true"
          />
          <div className="text-[13px] leading-relaxed text-zinc-200">
            <p className="font-medium text-white">
              The right access for every role.
            </p>
            <p className="mt-0.5 text-zinc-300">
              Your school’s permissions determine the records you can view.
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}
