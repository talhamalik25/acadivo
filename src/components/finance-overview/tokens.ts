export const FINANCE_TOKENS = {
  card: "rounded-2xl border border-neutral-200/90 bg-white dark:border-neutral-800 dark:bg-neutral-900 shadow-[0_1px_3px_rgba(0,0,0,0.03)] transition-all duration-200 motion-reduce:transition-none",
  cardHover:
    "hover:border-neutral-300 hover:shadow-[0_6px_16px_rgba(0,0,0,0.05)] dark:hover:border-neutral-700",
  focusRing:
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/30 focus-visible:ring-offset-1 dark:focus-visible:ring-offset-neutral-900",
  tones: {
    collected: {
      chip: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400",
      text: "text-emerald-700 dark:text-emerald-400",
      badge: "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300",
    },
    pending: {
      chip: "bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400",
      text: "text-amber-700 dark:text-amber-400",
      badge: "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-950/60 dark:text-amber-300",
    },
    overdue: {
      chip: "bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400",
      text: "text-red-600 dark:text-red-400",
      badge: "bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-950/60 dark:text-red-300",
    },
    neutral: {
      chip: "bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300",
      text: "text-neutral-900 dark:text-neutral-100",
      badge: "bg-neutral-100 text-neutral-700 ring-neutral-500/20 dark:bg-neutral-800 dark:text-neutral-300",
    },
  },
} as const;

export function formatPKRFull(amount: number): string {
  const n = Number(amount || 0);
  const hasDecimals = Math.abs(n % 1) > 0.001;
  return `PKR ${n.toLocaleString("en-PK", {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  })}`;
}

export function formatPKRCard(amount: number): { display: string; full: string } {
  const n = Number(amount || 0);
  const full = `PKR ${Math.round(n).toLocaleString("en-PK")}`;
  if (Math.abs(n) >= 1_000_000) {
    const millions = n / 1_000_000;
    return {
      display: `PKR ${millions.toLocaleString("en-PK", { maximumFractionDigits: 2 })}M`,
      full,
    };
  }
  return { display: full, full };
}

export function formatPKRTable(amount: number): string {
  const n = Number(amount || 0);
  return `PKR ${n.toLocaleString("en-PK", {
    minimumFractionDigits: Math.abs(n % 1) > 0.001 ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export function truncateReceiptId(value: string): string {
  const s = String(value || "").trim();
  if (!s) return "—";
  if (s.length <= 18) return s;
  return `${s.slice(0, 12)}…${s.slice(-4)}`;
}

export function formatFriendlyDate(value: string | Date): { label: string; full: string } {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return { label: "—", full: "Invalid date" };
  const full = d.toLocaleString("en-PK", {
    timeZone: "Asia/Karachi",
    dateStyle: "medium",
    timeStyle: "short",
  });
  const pkFmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" });
  const todayStr = pkFmt.format(new Date());
  const targetStr = pkFmt.format(d);
  if (todayStr === targetStr) return { label: "Today", full };
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (pkFmt.format(yesterday) === targetStr) return { label: "Yesterday", full };
  const short = d.toLocaleDateString("en-US", {
    timeZone: "Asia/Karachi",
    month: "short",
    day: "numeric",
  });
  return { label: short, full };
}
