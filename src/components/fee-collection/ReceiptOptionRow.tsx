"use client";

import { Printer } from "lucide-react";
import type { ReceiptSlipBehavior } from "@/lib/challan-template";
import { Switch } from "./ui";

/**
 * "Print receipt slip" toggle. The receipt itself is always recorded server-side;
 * this only decides whether a printable slip is produced for this payment.
 * ALWAYS / NEVER school-wide behaviours lock the toggle.
 */
export function ReceiptOptionRow({
  behavior,
  checked,
  onChange,
}: {
  behavior: ReceiptSlipBehavior;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const locked = behavior !== "ASK";
  const description =
    behavior === "ALWAYS"
      ? "This school always prints a slip after payment."
      : behavior === "NEVER"
        ? "This school records receipts without printing slips."
        : "The receipt is always recorded for accounting. Turn off to skip this slip; reprint any time from Receipts.";
  const hint = locked
    ? "Change this behaviour in Finance settings."
    : undefined;

  return (
    <div className="rounded-xl border border-neutral-200 bg-neutral-50/60 p-3.5 dark:border-neutral-800 dark:bg-neutral-900/40">
      <Switch
        checked={checked}
        disabled={locked}
        onChange={onChange}
        label={
          <span className="inline-flex items-center gap-1.5">
            <Printer className="h-4 w-4 text-neutral-500" aria-hidden="true" />
            Print receipt slip
          </span>
        }
        description={description}
        hint={hint}
      />
    </div>
  );
}
