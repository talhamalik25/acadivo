"use client";

import { ReactNode, useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

const WIDTHS = {
  md: "sm:max-w-md",
  lg: "sm:max-w-lg",
  xl: "sm:max-w-2xl",
} as const;

/**
 * Accessible right-hand slide-over. Portals to <body>, traps focus, closes on Escape
 * (unless busy) and restores focus/scroll on unmount. Honours prefers-reduced-motion.
 */
export function SideDrawer({
  title,
  description,
  onClose,
  children,
  footer,
  busy = false,
  width = "lg",
}: {
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  busy?: boolean;
  width?: keyof typeof WIDTHS;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  const busyRef = useRef(busy);
  const titleId = useId();
  const descId = useId();
  close.current = onClose;
  busyRef.current = busy;

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busyRef.current) {
        event.preventDefault();
        close.current();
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
        if (event.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === panel.current)) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", onKeyDown);
      if (previous?.isConnected) previous.focus();
    };
  }, []);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[95] flex justify-end bg-zinc-950/45 print:hidden">
      <button
        type="button"
        aria-label="Close panel"
        tabIndex={-1}
        onClick={() => !busy && onClose()}
        className="absolute inset-0 h-full w-full cursor-default"
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className={`relative flex h-full w-full flex-col overflow-hidden border-l border-neutral-200 bg-white shadow-2xl outline-none motion-reduce:transition-none dark:border-neutral-800 dark:bg-neutral-900 ${WIDTHS[width]} animate-[drawer-in_200ms_ease-out]`}
      >
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-neutral-200 bg-white px-5 py-4 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-semibold tracking-tight text-neutral-900 dark:text-neutral-50">
              {title}
            </h2>
            {description && (
              <p id={descId} className="mt-0.5 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Close panel"
            className="rounded-lg border border-neutral-200 bg-white p-2 text-neutral-500 transition-colors hover:bg-neutral-50 hover:text-neutral-800 disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800"
          >
            <X size={16} />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
        {footer && (
          <footer className="shrink-0 border-t border-neutral-200 bg-neutral-50/80 px-5 py-3.5 dark:border-neutral-800 dark:bg-neutral-900/60">
            {footer}
          </footer>
        )}
      </div>
    </div>,
    document.body,
  );
}
