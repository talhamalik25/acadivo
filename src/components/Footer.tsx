"use client";

import Link from "next/link";
import { ArrowRight, ArrowUpRight, Mail, MapPin, Phone } from "lucide-react";
import PublicLogo from "@/components/PublicLogo";
import { company } from "@/lib/company";

export interface FooterProps {
  variant?: "full" | "auth";
}

const linkClass =
  "inline-flex min-h-[44px] items-center rounded text-[14px] text-[#C9CCD6] underline-offset-4 transition-colors duration-150 hover:text-white hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#14151A] sm:min-h-0 sm:py-0.5 motion-reduce:transition-none";

export function Footer({ variant = "full" }: FooterProps) {
  const year = new Date().getFullYear();

  if (variant === "auth") {
    const openAskAcadivo = () => {
      window.dispatchEvent(new CustomEvent("acadivo:open-guide"));
    };

    return (
      <footer className="border-t border-zinc-200/80 bg-white px-6 py-3.5 text-xs text-[#5B6270] dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <span className="font-medium text-[#1F2430] dark:text-zinc-300">
              © {year} Acadivo
            </span>
            <nav
              aria-label="Legal and support"
              className="flex flex-wrap items-center gap-x-4 gap-y-1"
            >
              {/* TODO: Link Privacy, Terms, and Status when dedicated routes exist */}
              <span title="Privacy policy coming soon" className="cursor-default">
                Privacy
              </span>
              <span title="Terms of service coming soon" className="cursor-default">
                Terms
              </span>
              <span title="System status page coming soon" className="cursor-default">
                Status
              </span>
              <Link
                href="/contact"
                className="rounded font-medium text-[#1F2430] transition-colors hover:text-[#B80009] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/30 dark:text-zinc-300 dark:hover:text-white"
              >
                Help
              </Link>
              <button
                type="button"
                onClick={openAskAcadivo}
                className="rounded font-medium text-[#1F2430] transition-colors hover:text-[#B80009] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/30 dark:text-zinc-300 dark:hover:text-red-400"
              >
                Ask Acadivo
              </button>
            </nav>
          </div>

          <a
            href={company.website}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded text-[#5B6270] transition-colors hover:text-[#0F1115] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/30 dark:text-zinc-400 dark:hover:text-white"
          >
            <span>A product by {company.name}</span>
            <ArrowUpRight size={13} aria-hidden="true" />
          </a>
        </div>
      </footer>
    );
  }

  const exploreLinks = [
    { label: "Features", href: "/features" },
    { label: "Plans & pricing", href: "/pricing" },
    { label: "Product demo", href: "/demo" },
    { label: "Portal guide & onboarding", href: "/guide" },
    { label: "Request a free trial", href: "/free-trial" },
    { label: "Portal login", href: "/login" },
  ];

  // Only existing routes are linked; FAQ, Status, Privacy, Terms, and Security are omitted until routes exist.
  const resourceLinks = [
    { label: "Help & support", href: "/contact" },
    { label: "Portal guide & onboarding", href: "/guide" },
    { label: "Product demo", href: "/demo" },
  ];

  return (
    <footer className="relative overflow-hidden bg-[#14151A] text-[#C9CCD6]">
      {/* Subtle 1px top gradient border + soft top glow */}
      <div
        aria-hidden="true"
        className="h-px w-full bg-gradient-to-r from-transparent via-brand-600/60 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-[radial-gradient(50%_100%_at_50%_0%,rgba(224,0,11,0.12),transparent_70%)]"
      />

      {/* Pre-footer CTA band (marketing pages only) */}
      <div className="relative border-b border-white/10">
        <div className="mx-auto flex w-[min(1240px,calc(100%-36px))] flex-col items-start justify-between gap-5 py-10 sm:w-[min(1240px,calc(100%-56px))] md:flex-row md:items-center lg:w-[min(1240px,calc(100%-80px))]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#FF8A90]">
              Get started
            </p>
            <h2 className="mt-1.5 text-2xl font-semibold tracking-tight !text-white sm:text-[28px]">
              Run your school as one. Start your 14-day free trial.
            </h2>
          </div>
          <Link
            href="/free-trial"
            className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-lg bg-brand-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#14151A] motion-reduce:transform-none motion-reduce:transition-none"
          >
            <span>Start Free Trial</span>
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Main 12-column footer body + bottom padding so Ask Acadivo pill never overlaps */}
      <div className="relative mx-auto w-[min(1240px,calc(100%-36px))] pb-24 pt-12 sm:w-[min(1240px,calc(100%-56px))] sm:pb-24 lg:w-[min(1240px,calc(100%-80px))] lg:pt-14">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Brand column (4 cols) */}
          <div className="lg:col-span-4">
            <Link
              href="/"
              aria-label="Acadivo home"
              className="inline-flex rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#14151A]"
            >
              <PublicLogo variant="dark" className="w-40" />
            </Link>
            <p className="mt-5 text-lg font-semibold leading-snug text-white">
              The school day.
              <br />
              Better connected.
            </p>
            <p className="mt-3 max-w-[36ch] text-sm leading-[1.6] text-[#A9AFBD]">
              Students, people and daily workflows in one school management
              system.
            </p>
          </div>

          {/* 3 Link columns (8 cols) */}
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-3 lg:col-span-8">
            <div>
              <h3 className="text-[13px] font-semibold uppercase tracking-[0.04em] !text-white">
                Explore Acadivo
              </h3>
              <ul className="mt-4 space-y-1.5 sm:space-y-2.5">
                {exploreLinks.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} className={linkClass}>
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-[13px] font-semibold uppercase tracking-[0.04em] !text-white">
                Resources
              </h3>
              <ul className="mt-4 space-y-1.5 sm:space-y-2.5">
                {resourceLinks.map((item) => (
                  <li key={`${item.href}-${item.label}`}>
                    <Link href={item.href} className={linkClass}>
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-[13px] font-semibold uppercase tracking-[0.04em] !text-white">
                Talk to AKTech
              </h3>
              <ul className="mt-4 space-y-1.5 sm:space-y-2.5">
                <li>
                  <Link href="/about" className={linkClass}>
                    About the product
                  </Link>
                </li>
                <li>
                  <Link href="/contact" className={linkClass}>
                    Contact &amp; support
                  </Link>
                </li>
                <li>
                  <a href={`mailto:${company.email}`} className={`${linkClass} gap-2`}>
                    <Mail size={14} className="shrink-0 text-[#9AA0AE]" aria-hidden="true" />
                    <span className="break-all">{company.email}</span>
                  </a>
                </li>
                <li>
                  <a href={company.phoneHref} className={`${linkClass} gap-2`}>
                    <Phone size={14} className="shrink-0 text-[#9AA0AE]" aria-hidden="true" />
                    <span>{company.phone}</span>
                  </a>
                </li>
                <li className="flex items-center gap-2 pt-1 text-sm text-[#A9AFBD]">
                  <MapPin size={14} className="shrink-0 text-[#9AA0AE]" aria-hidden="true" />
                  <span>{company.location}</span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-white/10 pt-6 text-[13px] text-[#9AA0AE] sm:flex-row sm:items-center">
          <span>© {year} Acadivo</span>
          <a
            href={company.website}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded text-[#C9CCD6] transition-colors duration-150 hover:text-white hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#14151A] motion-reduce:transition-none"
          >
            <span>A product by {company.name}</span>
            <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        </div>
      </div>
    </footer>
  );
}
