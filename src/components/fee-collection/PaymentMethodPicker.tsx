"use client";

import {
  Banknote,
  CreditCard,
  Landmark,
  MoreHorizontal,
  ScrollText,
  type LucideIcon,
} from "lucide-react";
import { PAYMENT_METHOD_LABEL, type PaymentMethod } from "@/lib/fee-collection-dialog";
import { cn } from "@/lib/utils";

const METHODS: { value: PaymentMethod; icon: LucideIcon }[] = [
  { value: "Cash", icon: Banknote },
  { value: "Bank Transfer", icon: Landmark },
  { value: "Online", icon: CreditCard },
  { value: "Cheque", icon: ScrollText },
  { value: "Other", icon: MoreHorizontal },
];

/** Payment method chips. Keeps the existing five server-accepted methods. */
export function PaymentMethodPicker({
  value,
  onChange,
  disabled = false,
}: {
  value: PaymentMethod;
  onChange: (method: PaymentMethod) => void;
  disabled?: boolean;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Payment method"
      className="flex flex-wrap gap-2"
    >
      {METHODS.map((method) => {
        const Icon = method.icon;
        const active = value === method.value;
        return (
          <button
            key={method.value}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled}
            onClick={() => onChange(method.value)}
            className={cn(
              "inline-flex h-10 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none",
              active
                ? "border-red-600 bg-red-50 text-red-700 dark:border-red-500 dark:bg-red-950/40 dark:text-red-300"
                : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800",
            )}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {PAYMENT_METHOD_LABEL[method.value]}
          </button>
        );
      })}
    </div>
  );
}
