"use client";

import {
  ReactNode,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import { createPortal } from "react-dom";
import { X, type LucideIcon } from "lucide-react";
import { confirmAction } from "@/components/ConfirmationHost";
import { cn } from "@/lib/utils";
import { parseAmount, sanitizeAmountInput } from "@/lib/fee-collection-dialog";

/** Shared action + control styling for the fee-collection surfaces. */
export const primaryButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-red-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/30 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none";
export const secondaryButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800 motion-reduce:transition-none";
export const ghostButton =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 disabled:opacity-50 dark:text-neutral-300 dark:hover:bg-neutral-800 motion-reduce:transition-none";
export const controlClass =
  "h-10 w-full min-w-0 rounded-lg border border-neutral-300 bg-white px-3 text-sm text-neutral-900 outline-none transition-colors placeholder:text-neutral-400 hover:border-neutral-400 focus-visible:border-red-500 focus-visible:ring-2 focus-visible:ring-red-500/20 disabled:cursor-not-allowed disabled:bg-neutral-50 disabled:text-neutral-500 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 motion-reduce:transition-none";

/**
 * Centered modal shell: portal + focus trap, sticky header and footer, scrollable
 * body, mobile full-screen sheet. Escape / backdrop close is guarded by an
 * unsaved-changes confirmation when `dirty` is set.
 */
export function DialogFrame({
  title,
  subtitle,
  onClose,
  busy = false,
  dirty = false,
  footer,
  children,
  maxWidth = "sm:max-w-[880px]",
}: {
  title: string;
  subtitle?: ReactNode;
  onClose: () => void;
  busy?: boolean;
  dirty?: boolean;
  footer?: ReactNode;
  children: ReactNode;
  maxWidth?: string;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  const busyRef = useRef(busy);
  const dirtyRef = useRef(dirty);
  const titleId = useId();
  close.current = onClose;
  busyRef.current = busy;
  dirtyRef.current = dirty;

  const attemptClose = useCallback(async () => {
    if (busyRef.current) return;
    if (dirtyRef.current) {
      const accepted = await confirmAction(
        "You have unsaved payment details. Discard this payment and close?",
        { title: "Discard changes", confirmLabel: "Discard", danger: true },
      );
      if (!accepted) return;
    }
    close.current();
  }, []);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusTimer = window.setTimeout(() => {
      if (!panel.current?.contains(document.activeElement)) panel.current?.focus();
    }, 0);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busyRef.current) {
        event.preventDefault();
        void attemptClose();
        return;
      }
      if (event.key === "Tab") {
        const nodes = Array.from(
          panel.current?.querySelectorAll<HTMLElement>(
            'button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href],[tabindex="0"]',
          ) || [],
        ).filter((node) => node.getClientRects().length);
        const first = nodes[0];
        const last = nodes.at(-1);
        if (!first) {
          event.preventDefault();
          return;
        }
        if (
          event.shiftKey &&
          (document.activeElement === first || document.activeElement === panel.current)
        ) {
          event.preventDefault();
          last?.focus();
        } else if (
          !event.shiftKey &&
          (document.activeElement === last || document.activeElement === panel.current)
        ) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", onKeyDown);
      if (previous?.isConnected) previous.focus();
    };
  }, [attemptClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[95] flex items-stretch justify-center bg-zinc-950/50 sm:items-center sm:p-6">
      <button
        type="button"
        aria-label="Close dialog"
        tabIndex={-1}
        onClick={() => void attemptClose()}
        className="absolute inset-0 h-full w-full cursor-default"
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          "relative flex h-full w-full flex-col overflow-hidden bg-white shadow-2xl outline-none dark:bg-neutral-900 sm:h-auto sm:max-h-[92dvh] sm:rounded-2xl sm:border sm:border-neutral-200 dark:sm:border-neutral-800",
          maxWidth,
        )}
      >
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-neutral-200 px-5 py-4 dark:border-neutral-800">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="text-lg font-semibold tracking-tight text-neutral-900 dark:text-neutral-50"
            >
              {title}
            </h2>
            {subtitle ? (
              <div className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                {subtitle}
              </div>
            ) : null}
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void attemptClose()}
            aria-label="Close dialog"
            className="rounded-lg border border-neutral-200 bg-white p-2 text-neutral-500 transition-colors hover:bg-neutral-50 hover:text-neutral-800 disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800"
          >
            <X size={16} />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer ? (
          <footer className="shrink-0 border-t border-neutral-200 bg-neutral-50/80 px-5 py-3.5 dark:border-neutral-800 dark:bg-neutral-900/60">
            {footer}
          </footer>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}

export function Field({
  label,
  hint,
  error,
  required = false,
  htmlFor,
  children,
  className,
}: {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      {label ? (
        <label
          htmlFor={htmlFor}
          className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300"
        >
          {label}
          {required ? <span className="text-red-600"> *</span> : null}
        </label>
      ) : null}
      {children}
      {error ? (
        <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">{hint}</p>
      ) : null}
    </div>
  );
}

/**
 * Currency input: formats as you type ("3,500"), exposes the parsed number.
 * Re-syncs when the parent clamps the value (e.g. after a discount/waiver).
 */
export function MoneyInput({
  id,
  value,
  onChange,
  disabled = false,
  invalid = false,
  ariaLabel,
  ariaDescribedBy,
  max,
  className,
  autoFocus = false,
  placeholder = "0",
  onEnter,
}: {
  id?: string;
  value: number;
  onChange: (value: number, text: string) => void;
  disabled?: boolean;
  invalid?: boolean;
  ariaLabel?: string;
  ariaDescribedBy?: string;
  max?: number;
  className?: string;
  autoFocus?: boolean;
  placeholder?: string;
  onEnter?: () => void;
}) {
  const [text, setText] = useState(() =>
    Math.abs(value) > 0.0001 ? sanitizeAmountInput(String(value)) : "",
  );
  const last = useRef(value);

  useEffect(() => {
    if (value === last.current) return;
    last.current = value;
    if (Math.abs(parseAmount(text) - value) > 0.001) {
      setText(Math.abs(value) > 0.0001 ? sanitizeAmountInput(String(value)) : "");
    }
  }, [value, text]);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const formatted = sanitizeAmountInput(event.target.value);
    setText(formatted);
    let parsed = parseAmount(formatted);
    if (typeof max === "number" && parsed > max) {
      parsed = max;
      setText(sanitizeAmountInput(String(max)));
    }
    last.current = parsed;
    onChange(parsed, formatted);
  };

  return (
    <div className={cn("relative flex items-center", className)}>
      <span className="pointer-events-none absolute left-3 text-xs font-medium text-neutral-400">
        PKR
      </span>
      <input
        id={id}
        inputMode="decimal"
        autoComplete="off"
        autoFocus={autoFocus}
        aria-label={ariaLabel}
        aria-describedby={ariaDescribedBy}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        value={text}
        placeholder={placeholder}
        onChange={handleChange}
        onKeyDown={(event) => {
          if (event.key === "Enter") onEnter?.();
        }}
        className={cn(
          "h-10 w-full rounded-lg border bg-white pl-11 pr-3 text-right font-mono text-sm tabular-nums text-neutral-900 outline-none transition-colors placeholder:text-neutral-400 disabled:cursor-not-allowed disabled:bg-neutral-50 disabled:text-neutral-500 dark:bg-neutral-900 dark:text-neutral-100 motion-reduce:transition-none",
          invalid
            ? "border-red-400 focus-visible:border-red-500 focus-visible:ring-2 focus-visible:ring-red-500/20"
            : "border-neutral-300 hover:border-neutral-400 focus-visible:border-red-500 focus-visible:ring-2 focus-visible:ring-red-500/20 dark:border-neutral-700",
        )}
      />
    </div>
  );
}

const BADGE_TONES = {
  overdue:
    "bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-950/60 dark:text-red-300",
  due: "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-950/60 dark:text-amber-300",
  partial:
    "bg-blue-50 text-blue-700 ring-blue-600/20 dark:bg-blue-950/60 dark:text-blue-300",
  paid: "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300",
  neutral:
    "bg-neutral-100 text-neutral-700 ring-neutral-500/20 dark:bg-neutral-800 dark:text-neutral-300",
} as const;

export type BadgeTone = keyof typeof BADGE_TONES;

export function StatusBadge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset",
        BADGE_TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Chip({
  children,
  className,
  title,
}: {
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center gap-1 rounded-md bg-neutral-100 px-1.5 py-0.5 text-[11px] font-medium text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon?: LucideIcon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
      {Icon ? (
        <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-neutral-100 text-neutral-400 dark:bg-neutral-800 dark:text-neutral-500">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      ) : null}
      <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100">{title}</p>
      {description ? (
        <p className="max-w-sm text-xs text-neutral-500 dark:text-neutral-400">{description}</p>
      ) : null}
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}

export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
}: {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string; icon?: LucideIcon }[];
  ariaLabel?: string;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="inline-flex flex-wrap rounded-lg border border-neutral-200 bg-neutral-100 p-0.5 dark:border-neutral-800 dark:bg-neutral-800"
    >
      {options.map((option) => {
        const Icon = option.icon;
        const active = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors motion-reduce:transition-none",
              active
                ? "bg-white text-neutral-900 shadow-sm dark:bg-neutral-900 dark:text-neutral-50"
                : "text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-200",
            )}
          >
            {Icon ? <Icon className="h-3.5 w-3.5" aria-hidden="true" /> : null}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function Switch({
  checked,
  onChange,
  disabled = false,
  id,
  label,
  description,
  hint,
  busy = false,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
  label: ReactNode;
  description?: ReactNode;
  hint?: ReactNode;
  busy?: boolean;
}) {
  const generatedId = useId();
  const switchId = id || generatedId;
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <label
          htmlFor={switchId}
          className={cn(
            "text-sm font-medium",
            disabled
              ? "text-neutral-500 dark:text-neutral-400"
              : "text-neutral-800 dark:text-neutral-100",
          )}
        >
          {label}
        </label>
        {description ? (
          <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">{description}</p>
        ) : null}
        {hint ? (
          <p className="mt-0.5 text-[11px] text-neutral-400 dark:text-neutral-500">{hint}</p>
        ) : null}
      </div>
      <button
        id={switchId}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled || busy}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/30 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none",
          checked ? "bg-red-600" : "bg-neutral-300 dark:bg-neutral-700",
        )}
      >
        <span
          className={cn(
            "inline-block h-[18px] w-[18px] rounded-full bg-white shadow transition-transform motion-reduce:transition-none",
            checked ? "translate-x-[22px]" : "translate-x-[3px]",
          )}
        />
      </button>
    </div>
  );
}
