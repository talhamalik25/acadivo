"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { StudentAvatar } from "@/components/StudentAvatar";
import { Chip } from "./ui";
import { cn } from "@/lib/utils";

/**
 * Identity block shown at the top of the collect dialog. The challan chip copies
 * its full value on click (long ids stay readable without wrapping the layout).
 */
export function StudentSummaryCard({
  student,
  className,
  sectionName,
  rollNo,
  guardianName,
  admissionNo,
  challanNumber,
}: {
  student: { _id: string; name: string; photoUrl?: string; updatedAt?: string };
  className?: string;
  sectionName?: string;
  rollNo?: string;
  guardianName?: string;
  admissionNo?: string;
  challanNumber?: string;
}) {
  const [copied, setCopied] = useState(false);

  const copyChallan = async () => {
    if (!challanNumber) return;
    try {
      await navigator.clipboard.writeText(challanNumber);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable - the number stays selectable on screen */
    }
  };

  const classLabel = [className, sectionName].filter(Boolean).join(" · ");

  return (
    <section
      aria-label="Student summary"
      className="flex flex-wrap items-start gap-3 rounded-xl border border-neutral-200 bg-neutral-50/70 p-3.5 dark:border-neutral-800 dark:bg-neutral-800/40"
    >
      <StudentAvatar student={student} size={44} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-neutral-900 dark:text-neutral-50">
          {student.name}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          {classLabel ? <Chip>{classLabel}</Chip> : null}
          {rollNo ? <Chip>Roll {rollNo}</Chip> : null}
          {admissionNo ? (
            <Chip title={`Admission no. ${admissionNo}`}>ID {admissionNo}</Chip>
          ) : null}
        </div>
        {guardianName ? (
          <p className="mt-1 truncate text-xs text-neutral-500 dark:text-neutral-400">
            Guardian: {guardianName}
          </p>
        ) : null}
      </div>
      {challanNumber ? (
        <button
          type="button"
          onClick={() => void copyChallan()}
          title={`Copy challan number ${challanNumber}`}
          className={cn(
            "inline-flex max-w-[220px] items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-left transition-colors hover:border-neutral-300 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 dark:border-neutral-700 dark:bg-neutral-900 dark:hover:bg-neutral-800",
          )}
        >
          <span className="min-w-0">
            <span className="block text-[10px] font-medium uppercase tracking-wide text-neutral-400">
              Challan
            </span>
            <span className="block truncate font-mono text-xs font-medium text-neutral-800 dark:text-neutral-200">
              {challanNumber}
            </span>
          </span>
          {copied ? (
            <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
          ) : (
            <Copy className="h-3.5 w-3.5 shrink-0 text-neutral-400" aria-hidden="true" />
          )}
          <span className="sr-only" role="status">
            {copied ? "Challan number copied" : ""}
          </span>
        </button>
      ) : null}
    </section>
  );
}
