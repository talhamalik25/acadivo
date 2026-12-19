"use client";

import { useState, type FormEvent, type RefObject } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, Info, Loader2, Mail, X } from "lucide-react";
import { PasswordField } from "./PasswordField";
import { SchoolCodeField } from "./SchoolCodeField";

export interface LoginFormProps {
  schoolSlug: string | null;
  schoolCode: string;
  onSchoolCodeChange: (value: string) => void;
  onClearSchoolSlug: () => void;
  email: string;
  onEmailChange: (value: string) => void;
  password: string;
  onPasswordChange: (value: string) => void;
  showPassword: boolean;
  onToggleShowPassword: () => void;
  isSubmitting: boolean;
  sessionNotice: string | null;
  onDismissSessionNotice: () => void;
  loginMessage: string | null;
  feedbackIsError: boolean;
  shakeKey: number;
  passwordInputRef: RefObject<HTMLInputElement>;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export function LoginForm({
  schoolSlug,
  schoolCode,
  onSchoolCodeChange,
  onClearSchoolSlug,
  email,
  onEmailChange,
  password,
  onPasswordChange,
  showPassword,
  onToggleShowPassword,
  isSubmitting,
  sessionNotice,
  onDismissSessionNotice,
  loginMessage,
  feedbackIsError,
  shakeKey,
  passwordInputRef,
  onSubmit,
}: LoginFormProps) {
  const [schoolCodeExpanded, setSchoolCodeExpanded] = useState(
    Boolean(schoolCode),
  );

  const hasError = Boolean(loginMessage && feedbackIsError);
  const feedbackId = loginMessage ? "login-feedback" : undefined;

  return (
    <div className="w-full max-w-[420px]">
      <div className="animate-login-fade-up-1 motion-reduce:animate-none">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#B80009] dark:text-red-400">
          Welcome back
        </p>
        <h1 className="mt-2.5 text-[clamp(32px,3vw,44px)] !font-bold leading-[1.12] !tracking-[-0.02em] !text-[#0F1115] [text-wrap:balance] dark:!text-white">
          {schoolSlug ? (
            <>School portal sign{"\u00A0"}in</>
          ) : (
            <>Your school day starts{"\u00A0"}here.</>
          )}
        </h1>
        <p className="mt-3.5 max-w-[360px] text-[15px] leading-relaxed text-[#5B6270] [text-wrap:balance] dark:text-zinc-400">
          {schoolSlug
            ? `Use your school account for ${schoolSlug.replace(/-/g, " ")}.`
            : "For school staff, teachers and parents. Use the account your school gave you."}
        </p>
      </div>

      {/* Calm inline session-ended / info notice */}
      {sessionNotice && (
        <div
          role="status"
          aria-live="polite"
          className="mt-5 flex items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-3 text-[13px] leading-5 text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-100"
        >
          <div className="flex items-start gap-2.5">
            <Info
              size={17}
              className="mt-0.5 shrink-0 text-amber-700 dark:text-amber-400"
              aria-hidden="true"
            />
            <span>{sessionNotice}</span>
          </div>
          <button
            type="button"
            aria-label="Dismiss session notice"
            onClick={onDismissSessionNotice}
            className="shrink-0 rounded-md p-1 text-amber-800 transition-colors hover:bg-amber-200/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600/40 dark:text-amber-300 dark:hover:bg-amber-900/60"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      )}

      <form
        key={shakeKey}
        onSubmit={onSubmit}
        className={`animate-login-fade-up-2 mt-6 space-y-4 motion-reduce:animate-none ${
          hasError && shakeKey > 0 ? "animate-login-shake" : ""
        }`}
      >
        {/* 1. Email */}
        <div>
          <label
            htmlFor="login-email"
            className="block text-sm font-semibold text-[#1F2430] dark:text-zinc-200"
          >
            Account email
          </label>
          <div className="relative mt-1.5">
            <Mail
              size={17}
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#737A89]"
            />
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="username"
              autoFocus
              required
              disabled={isSubmitting}
              value={email}
              onChange={(event) => onEmailChange(event.target.value)}
              placeholder="you@school.edu"
              aria-invalid={hasError}
              aria-describedby={feedbackId}
              className={`h-12 w-full rounded-[11px] border bg-white pl-10 pr-4 text-base text-[#0F1115] placeholder:text-[#737A89] transition-colors focus:outline-none focus:ring-4 disabled:cursor-not-allowed disabled:opacity-60 [&:-webkit-autofill]:shadow-[0_0_0_1000px_#ffffff_inset] [&:-webkit-autofill]:[-webkit-text-fill-color:#0f1115] dark:bg-zinc-900 dark:text-zinc-50 dark:placeholder:text-zinc-400 dark:[&:-webkit-autofill]:shadow-[0_0_0_1000px_#18181b_inset] dark:[&:-webkit-autofill]:[-webkit-text-fill-color:#fafafa] motion-reduce:transition-none ${
                hasError
                  ? "border-red-400 focus:border-brand-600 focus:ring-red-600/15 dark:border-red-500"
                  : "border-zinc-300 hover:border-zinc-400 focus:border-brand-600 focus:ring-red-600/10 dark:border-zinc-700 dark:hover:border-zinc-600 dark:focus:border-red-500"
              }`}
            />
          </div>
        </div>

        {/* 2. Password */}
        <PasswordField
          value={password}
          onChange={onPasswordChange}
          showPassword={showPassword}
          onToggleShow={onToggleShowPassword}
          hasError={hasError}
          describedBy={feedbackId}
          inputRef={passwordInputRef}
          disabled={isSubmitting}
        />

        {/* 3. Forgot password (right-aligned) */}
        <div className="flex items-center justify-end pt-0.5">
          <Link
            href="/forgot-password"
            className="rounded text-[13px] font-semibold text-[#B80009] transition-colors hover:text-[#9A0007] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/30 dark:text-red-400 dark:hover:text-red-300 motion-reduce:transition-none"
          >
            Forgot password?
          </Link>
        </div>

        {/* 4. Optional school code expander */}
        <div className="pt-0.5">
          <SchoolCodeField
            schoolSlug={schoolSlug}
            schoolCode={schoolCode}
            onSchoolCodeChange={onSchoolCodeChange}
            expanded={schoolCodeExpanded}
            onToggleExpanded={() => setSchoolCodeExpanded((prev) => !prev)}
            onChangeSchool={() => {
              onClearSchoolSlug();
              setSchoolCodeExpanded(true);
            }}
            disabled={isSubmitting}
          />
        </div>

        {/* Inline error / status alert (wrong password, 429, network, etc.) */}
        {loginMessage && (
          <div
            id="login-feedback"
            role="alert"
            aria-live="assertive"
            className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-[13px] leading-5 ${
              feedbackIsError
                ? "border-red-200 bg-red-50 text-red-900 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
                : "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200"
            }`}
          >
            {feedbackIsError && (
              <AlertCircle
                size={17}
                className="mt-0.5 shrink-0 text-[#B80009] dark:text-red-400"
                aria-hidden="true"
              />
            )}
            <span>{loginMessage}</span>
          </div>
        )}

        {/* 5. Primary Sign in button */}
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-[11px] bg-brand-600 px-5 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:bg-brand-700 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40 focus-visible:ring-offset-2 active:translate-y-0 disabled:translate-y-0 disabled:cursor-wait disabled:opacity-60 dark:focus-visible:ring-offset-zinc-950 motion-reduce:transform-none motion-reduce:transition-none"
        >
          {isSubmitting && (
            <Loader2
              size={17}
              className="animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
          )}
          <span>{isSubmitting ? "Signing in…" : "Sign in"}</span>
          {!isSubmitting && <ArrowRight size={17} aria-hidden="true" />}
        </button>
      </form>

      {/* Quiet footer block below form */}
      <div className="animate-login-fade-up-3 mt-7 space-y-3 border-t border-zinc-200 pt-5 dark:border-zinc-800 motion-reduce:animate-none">
        <p className="text-[13px] text-[#5B6270] dark:text-zinc-400">
          New to Acadivo?{" "}
          <Link
            href="/free-trial"
            className="inline-flex items-center gap-1 rounded font-semibold text-[#B80009] hover:text-[#9A0007] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/30 dark:text-red-400 dark:hover:text-red-300"
          >
            Start your 14-day free trial
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </p>
        <p className="text-[13px] leading-relaxed text-[#5B6270] dark:text-zinc-400">
          Need help? Contact your school administrator or{" "}
          <Link
            href="/contact"
            className="rounded font-medium text-[#1F2430] underline decoration-zinc-400 underline-offset-2 hover:text-[#B80009] hover:decoration-[#B80009] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/30 dark:text-zinc-200 dark:hover:text-red-400"
          >
            AKTech support
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
