"use client";
import { useEffect, useRef, useState } from "react";
import { Search, UserRound, Loader2 } from "lucide-react";
import { schoolAdminApi } from "@/lib/schoolAdminApi";
import type { CollectChallanInput } from "./PaymentDialog";

const controlClass =
  "h-11 w-full rounded-xl border border-neutral-300 bg-white px-4 font-sans text-sm text-neutral-900 transition-colors placeholder:text-neutral-400 hover:border-neutral-400 focus-visible:border-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none";

/**
 * Search-first fee collection: find a student by name, roll number or
 * admission number, then open the standard collection dialog which already
 * loads every outstanding obligation for that student.
 */
export function QuickCollect({ onSelect }: { onSelect: (target: CollectChallanInput) => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const [searched, setSearched] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) { setResults([]); setSearched(false); setSearching(false); return; }
    setSearching(true);
    const t = setTimeout(async () => {
      try {
        const res = await schoolAdminApi.getStudents(undefined, term);
        const list = (res?.data || []).slice(0, 8);
        setResults(list);
        setSearched(true);
      } catch {
        setResults([]);
        setSearched(true);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const pick = (s: any) => {
    setOpen(false);
    setQuery("");
    setResults([]);
    setSearched(false);
    onSelect({
      studentId: String(s._id),
      studentName: s.name,
      rollNo: s.rollNumber,
      className: s.className,
      sectionName: s.sectionName,
      fatherName: s.parentInfo?.fatherName || s.parentInfo?.guardianName,
      admissionNo: s.admissionNumber,
    });
  };

  return (
    <section aria-label="Quick fee collection" className="rounded-xl border border-red-200 bg-gradient-to-r from-red-50/80 to-white p-4 shadow-xs">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold text-neutral-900">Collect a fee</h2>
          <p className="text-xs text-neutral-500">Search a student by name, roll no. or admission no. — their full dues appear next.</p>
        </div>
        <div ref={boxRef} className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
            onFocus={() => setOpen(true)}
            placeholder="Student name, roll or admission no."
            className={`${controlClass} pl-10`}
            aria-label="Search student to collect fee"
          />
          {searching && <Loader2 className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-neutral-400" aria-hidden="true" />}
          {open && query.trim().length >= 2 && (
            <ul className="absolute left-0 right-0 z-40 mt-1.5 max-h-80 overflow-auto rounded-xl border border-neutral-200 bg-white py-1 shadow-lg">
              {results.length === 0 && !searching && (
                <li className="px-4 py-3 text-xs text-neutral-500">
                  {searched ? "No students match that search." : "Type at least 2 characters."}
                </li>
              )}
              {results.map((s) => (
                <li key={String(s._id)}>
                  <button
                    type="button"
                    onClick={() => pick(s)}
                    className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-red-50 focus-visible:bg-red-50 focus-visible:outline-none"
                  >
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-500">
                      <UserRound className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-neutral-900">{s.name}</span>
                      <span className="block truncate text-xs text-neutral-500">
                        {[s.className, s.sectionName].filter(Boolean).join(" · ") || "—"}
                        {s.rollNumber ? ` · Roll ${s.rollNumber}` : ""}
                        {s.admissionNumber ? ` · Adm ${s.admissionNumber}` : ""}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
