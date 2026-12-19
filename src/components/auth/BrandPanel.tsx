"use client";

import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import PublicLogo from "@/components/PublicLogo";
import { ProductPreview } from "./ProductPreview";

export interface BrandPanelProps {
  schoolSlug?: string | null;
  showLogo?: boolean;
}

export function BrandPanel({ schoolSlug, showLogo = false }: BrandPanelProps) {
  return (
    <aside className="relative flex flex-col justify-between overflow-hidden bg-[#0b0d12] px-6 py-4 text-white lg:h-full lg:px-12 lg:py-8">
      {/* Ambient depth: soft red radial glow + subtle grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_18%_12%,rgba(224,0,11,0.22),transparent_70%),radial-gradient(45%_45%_at_88%_82%,rgba(239,68,68,0.12),transparent_70%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.06)_1px,transparent_1px)] bg-[length:36px_36px] opacity-[0.18]"
      />

      {/* Compact mobile brand header (and optional logo when navbar is hidden) */}
      <div
        className={`relative z-10 flex items-center justify-between gap-4 ${
          showLogo ? "" : "lg:hidden"
        }`}
      >
        {showLogo ? (
          <Link
            href="/"
            aria-label="Acadivo home"
            className="inline-flex items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0d12]"
          >
            <PublicLogo variant="dark" className="w-32 sm:w-36 lg:w-40" />
          </Link>
        ) : (
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#FF8A90]">
              One school. Connected.
            </p>
            <p className="mt-0.5 truncate text-base font-semibold text-[#F2F3F7]">
              Less administration.{" "}
              <span className="bg-gradient-to-r from-[#ff4d57] via-[#ff6b73] to-[#ff9ca1] bg-clip-text text-transparent">
                More possibility.
              </span>
            </p>
          </div>
        )}
        {schoolSlug && (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-[#D5D8E0] lg:hidden">
            <span className="h-1.5 w-1.5 rounded-full bg-[#ff5c65]" />
            {schoolSlug.replace(/-/g, " ")}
          </span>
        )}
      </div>

      {/* Main story + ProductPreview vertically centered */}
      <div className="relative z-10 my-auto hidden py-4 lg:flex lg:flex-col lg:gap-6">
        <div className="max-w-[500px]">
          <p className="text-[12.5px] font-semibold uppercase tracking-[0.12em] text-[#FF8A90]">
            One school. Connected.
          </p>
          <h2 className="mt-2.5 text-[clamp(40px,4vw,54px)] !font-bold leading-[1.08] !tracking-[-0.025em] !text-[#F2F3F7]">
            Less administration.
            <span className="mt-1 block bg-gradient-to-r from-[#ff4d57] via-[#ff6b73] to-[#ff9ca1] bg-clip-text text-transparent">
              More possibility.
            </span>
          </h2>
          <p className="mt-3.5 max-w-[440px] text-[16px] leading-[1.6] text-[#C9CCD6]">
            A focused workspace for the people who keep your school moving. Pick
            up right where you left off.
          </p>
        </div>

        <div>
          <ProductPreview />
        </div>
      </div>

      {/* Bottom trust & security note pinned at bottom */}
      <div className="relative z-10 mt-auto hidden border-t border-white/10 pt-4 lg:block">
        <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#9AA0AE]">
          Trusted by modern schools across Pakistan
        </p>
        <div className="mt-2 flex items-start gap-3">
          <ShieldCheck
            size={18}
            className="mt-0.5 shrink-0 text-[#FF8A90]"
            aria-hidden="true"
          />
          <div className="text-[13px] leading-relaxed text-[#D5D8E0]">
            <p className="font-semibold text-[#F2F3F7]">
              The right access for every role.
            </p>
            <p className="mt-0.5 text-[#C9CCD6]">
              Your school’s permissions determine the records you can view.
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}
