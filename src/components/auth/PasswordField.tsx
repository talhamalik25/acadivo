"use client";

import { useState, type RefObject } from "react";
import { AlertTriangle, Eye, EyeOff, Lock } from "lucide-react";

export interface PasswordFieldProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  showPassword: boolean;
  onToggleShow: () => void;
  hasError?: boolean;
  describedBy?: string;
  inputRef?: RefObject<HTMLInputElement>;
  disabled?: boolean;
}

export function PasswordField({
  id = "login-password",
  value,
  onChange,
  showPassword,
  onToggleShow,
  hasError = false,
  describedBy,
  inputRef,
  disabled = false,
}: PasswordFieldProps) {
  const [capsLockOn, setCapsLockOn] = useState(false);

  const checkCapsLock = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (typeof event.getModifierState === "function") {
      setCapsLockOn(event.getModifierState("CapsLock"));
    }
  };

  const mergedDescribedBy =
    [describedBy, capsLockOn ? `${id}-caps` : undefined]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <div>
      <label
        htmlFor={id}
        className="block text-sm font-semibold text-[#1F2430] dark:text-zinc-200"
      >
        Password
      </label>
      <div className="relative mt-1.5">
        <Lock
          size={17}
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#737A89]"
        />
        <input
          ref={inputRef}
          id={id}
          name="password"
          type={showPassword ? "text" : "password"}
          autoComplete="current-password"
          required
          disabled={disabled}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyUp={checkCapsLock}
          onKeyDown={checkCapsLock}
          onBlur={() => setCapsLockOn(false)}
          placeholder="Enter your password"
          aria-invalid={hasError}
          aria-describedby={mergedDescribedBy}
          className={`h-12 w-full rounded-[11px] border bg-white pl-10 pr-12 text-base text-[#0F1115] placeholder:text-[#737A89] transition-colors focus:outline-none focus:ring-4 disabled:cursor-not-allowed disabled:opacity-60 [&:-webkit-autofill]:shadow-[0_0_0_1000px_#ffffff_inset] [&:-webkit-autofill]:[-webkit-text-fill-color:#0f1115] dark:bg-zinc-900 dark:text-zinc-50 dark:placeholder:text-zinc-400 dark:[&:-webkit-autofill]:shadow-[0_0_0_1000px_#18181b_inset] dark:[&:-webkit-autofill]:[-webkit-text-fill-color:#fafafa] motion-reduce:transition-none ${
            hasError
              ? "border-red-400 focus:border-brand-600 focus:ring-red-600/15 dark:border-red-500"
              : "border-zinc-300 hover:border-zinc-400 focus:border-brand-600 focus:ring-red-600/10 dark:border-zinc-700 dark:hover:border-zinc-600 dark:focus:border-red-500"
          }`}
        />
        <button
          type="button"
          aria-label={showPassword ? "Hide password" : "Show password"}
          aria-pressed={showPassword}
          disabled={disabled}
          onClick={onToggleShow}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/30 disabled:opacity-50 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 motion-reduce:transition-none"
        >
          {showPassword ? (
            <EyeOff size={18} aria-hidden="true" />
          ) : (
            <Eye size={18} aria-hidden="true" />
          )}
        </button>
      </div>
      {capsLockOn && (
        <p
          id={`${id}-caps`}
          role="status"
          className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400"
        >
          <AlertTriangle size={13} aria-hidden="true" className="shrink-0" />
          Caps Lock is on
        </p>
      )}
    </div>
  );
}
