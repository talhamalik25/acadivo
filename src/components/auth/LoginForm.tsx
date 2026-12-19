"use client";

import { useState, type FormEvent, type RefObject } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, Loader2, Mail } from "lucide-react";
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
  rememberDevice: boolean;
  onRememberDeviceChange: (checked: boolean) => void;
  isSubmitting: boolean;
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
  rememberDevice,
  onRememberDeviceChange,
  isSubmitting,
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
      <div className="ac-login-stagger-1">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-600 dark:text-red-400">
          Welcome back
        </p>
        <h1 className="mt-2.5 text-[28px] font-semibold leading-[1.15] tracking-tight text-zinc-950 dark:text-white sm:text-[32px] [text-wrap:balance]">
          {schoolSlug ? (
            <>School portal sign{"\u00A0"}in</>
          ) : (
            <>Your school day starts{"\u00A0"}here.</>
          )}
        </h1>
        <p className="mt-2.5 text-[14px] leading-relaxed text-zinc-600 dark:text-zinc-400">
          {schoolSlug
            ? `Use your school account for ${schoolSlug.replace(/-/g, " ")}.`
            : "For school staff, teachers and parents. Use the account your school gave you."}
        </p>
      </div>

      <form
        key={shakeKey}
        onSubmit={onSubmit}
        className={`ac-login-stagger-2 mt-7 space-y-4 ${
          hasError && shakeKey > 0 ? "ac-login-shake" : ""
        }`}
      >
        {/* 1. Email */}
        <div>
          <label
            htmlFor="login-email"
            className="block text-[13px] font-medium text-zinc-800 dark:text-zinc-200"
          >
            Account email
          </label>
          <div className="relative mt-1.5">
            <Mail
              size={17}
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400"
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
              className={`ac-login-input h-12 w-full rounded-[11px] border bg-white pl-10 pr-4 text-sm text-zinc-950 placeholder:text-zinc-400 transition-colors focus:outline-none focus:ring-4 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-zinc-900 dark:text-zinc-50 dark:placeholder:text-zinc-500 motion-reduce:transition-none ${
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

        {/* 3. Remember device + Forgot password */}
        <div className="flex items-center justify-between gap-3 pt-0.5">
          <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-zinc-700 select-none dark:text-zinc-300">
            <input
              type="checkbox"
              checked={rememberDevice}
              disabled={isSubmitting}
              onChange={(event) => onRememberDeviceChange(event.target.checked)}
              className="h-4 w-4 rounded border-zinc-300 text-brand-600 focus:ring-2 focus:ring-brand-600/30 dark:border-zinc-700 dark:bg-zinc-900"
            />
            <span>Remember this device</span>
          </label>
          <Link
            href="/forgot-password"
            className="rounded text-[13px] font-semibold text-brand-600 transition-colors hover:text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/30 dark:text-red-400 dark:hover:text-red-300 motion-reduce:transition-none"
          >
            Forgot password?
          </Link>
        </div>

        {/* 4. Optional school code */}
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

        {/* Inline error / status alert */}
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
                className="mt-0.5 shrink-0 text-brand-600 dark:text-red-400"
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
      <div className="ac-login-stagger-3 mt-7 space-y-3 border-t border-zinc-200 pt-5 dark:border-zinc-800">
        <p className="text-[13px] text-zinc-600 dark:text-zinc-400">
          New to Acadivo?{" "}
          <Link
            href="/free-trial"
            className="inline-flex items-center gap-1 rounded font-semibold text-brand-600 hover:text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/30 dark:text-red-400 dark:hover:text-red-300"
          >
            Start your 14-day free trial
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </p>
        <p className="text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-400">
          Need help? Contact your school administrator or{" "}
          <Link
            href="/contact"
            className="rounded font-medium text-zinc-900 underline decoration-zinc-400 underline-offset-2 hover:text-brand-600 hover:decoration-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/30 dark:text-zinc-200 dark:hover:text-red-400"
          >
            AKTech support
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
