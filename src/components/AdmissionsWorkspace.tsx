"use client";
import {TableScroll} from "@/components/TableScroll";
import { exportCsvFile } from "@/lib/export-csv";
import { printSchoolDocument } from "@/lib/print-school-document";
import { useRef } from "react";
import { useAuth } from "@/lib/auth-context";
import { DocumentHeader } from "@/components/SchoolDocuments";
import { useRecordRefresh } from "@/lib/use-record-refresh";
import { OptionalStudentDetails } from "@/components/OptionalStudentDetails";
import { StudentAvatar } from "@/components/StudentAvatar";
import { StudentPhotoField } from "@/components/StudentPhotoField";

import { Presence } from "@/components/Motion";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { ChevronDown, Download, Plus, Printer, UserPlus, FileSpreadsheet } from "lucide-react";
import { BulkImportModal } from "@/components/BulkImportModal";
import { receptionistApi } from "@/lib/receptionistApi";

const statuses = [
  "NEW",
  "CONTACTED",
  "FOLLOW_UP",
  "APPLIED",
  "APPROVED",
  "ADMITTED",
  "REJECTED",
  "CANCELLED",
];
const emptyInquiry = {
  studentName: "",
  guardianName: "",
  guardianPhone: "",
  guardianEmail: "",
  previousSchool: "",
  previousClass: "",
  applyingClassId: "",
  academicSessionId: "",
  admissionSource: "",
  followUpDate: "",
  notes: "",
};

export function AdmissionsWorkspace() {
  const [bulkOpen, setBulkOpen] = useState(false);
  const [items, setItems] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [inquiryCategory, setInquiryCategory] = useState("");
  const [sessions, setSessions] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);
  const [feeSearch, setFeeSearch] = useState("");
  const [feeStructures, setFeeStructures] = useState<any[]>([]);
  const [filters, setFilters] = useState({
    search: "",
    status: "ALL",
    classId: "",
    from: "",
    to: "",
  });
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [form, setForm] = useState(emptyInquiry);
  const [admitting, setAdmitting] = useState<any>(null);
  const [optionalDetails, setOptionalDetails] = useState<
    Record<string, string>
  >({});
  const [photoData, setPhotoData] = useState<string | null | undefined>(
    undefined,
  );
  const [photoBusy, setPhotoBusy] = useState(false);
  const [enrollment, setEnrollment] = useState({
    bFormNumber: "",
    parentPassword: "",
    dob: "",
    gender: "Male",
    sectionId: "",
    feeEffectiveDate: new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" }),
    feeStructureId: "",
    concessionType: "FIXED",
    concessionValue: "0",
    concessionReason: "",
    scholarship: {
      percentage: 0,
      eligibleComponents: ["tuitionFee"],
      reason: "",
      remarks: "",
      effectiveDate: new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" }),
    },
    address: "",
    phone: "",
    fatherCnic: "",
    fatherOccupation: "",
    motherName: "",
    motherPhone: "",
    guardianEmail: "",
    guardianRelation: "Guardian",
    emergencyName: "",
    emergencyPhone: "",
    emergencyRelation: "Guardian",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await receptionistApi.getAdmissions({
        ...filters,
        page,
        limit: 25,
      });
      const data = response.data;
      setItems(data?.items || []);
      setTotal(data?.total || 0);
      setPages(data?.pages || 1);
    } catch (e: any) {
      setError(e.message || "Unable to load the admission register.");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [filters, page]);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    Promise.all([
      receptionistApi.getClasses(),
      receptionistApi.getClassCategories(),
      receptionistApi.getAcademicSessions(),
    ])
      .then(([classResponse, catResponse, sessionResponse]) => {
        setClasses(classResponse.data || []);
        setCategories(catResponse.data || []);
        setSessions(sessionResponse.data || []);
        setForm((current) => ({
          ...current,
          academicSessionId:
            sessionResponse.data?.find((item: any) => item.isCurrent)?._id ||
            "",
        }));
      })
      .catch((e: any) =>
        setError(e.message || "Unable to load school classes and sessions."),
      );
  }, []);

  const classOptions = useMemo(
    () => classes.map((item) => ({ id: String(item._id), name: item.name })),
    [classes],
  );
  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await receptionistApi.createAdmission({
        ...form,
        followUpDate: form.followUpDate || undefined,
      });
      setForm({
        ...emptyInquiry,
        academicSessionId: sessions.find((item) => item.isCurrent)?._id || "",
      });
      setNotice("Admission inquiry saved.");
      setPage(1);
      await load();
    } catch (e: any) {
      setError(e.message || "Unable to save the admission inquiry.");
    } finally {
      setSaving(false);
    }
  };
  const update = async (id: string, data: any) => {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await receptionistApi.updateAdmission(id, data);
      setNotice("Admission record updated.");
      await load();
    } catch (e: any) {
      setError(e.message || "Unable to update admission record.");
    } finally {
      setSaving(false);
    }
  };
  const openAdmit = async (item: any) => {
    setOptionalDetails({});
    setPhotoData(undefined);
    setAdmitting(item);
    setEnrollment((v) => ({
      ...v,
      bFormNumber: "",
      parentPassword: "",
      sectionId: "",
      guardianEmail: item.guardianEmail || "",
      emergencyName: item.guardianName,
      emergencyPhone: item.guardianPhone,
    }));
    try {
      const response = await receptionistApi.getSections(
        String(item.applyingClassId?._id || item.applyingClassId),
      );
      setSections(response.data || []);
      const feeResponse = await receptionistApi.getFeeStructureChoices(String(item.applyingClassId?._id || item.applyingClassId), String(item.academicSessionId?._id || item.academicSessionId));
      setFeeStructures(feeResponse.data || []);
    } catch (e: any) {
      setError(e.message || "Unable to load class sections.");
    }
  };
  const admit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!admitting || saving || photoBusy) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const { scholarship, ...enrollmentData } = enrollment;
      await receptionistApi.admitStudent(admitting._id, {
        ...enrollmentData,
        ...(scholarship.percentage > 0 ? { scholarship } : {}),
        ...optionalDetails,
        photoData,
        parentPassword: enrollment.parentPassword || undefined,
      });
      setAdmitting(null);
      setNotice("Student enrolled and linked to the admission register.");
      await load();
    } catch (e: any) {
      setError(e.message || "Unable to enroll this student.");
    } finally {
      setSaving(false);
    }
  };
  const { user } = useAuth();
  const [printRows, setPrintRows] = useState<any[]>([]);
  const printRoot = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState(false);
  useRecordRefresh(load, ["receptionist", "school-admin"]);
  async function allMatching() {
    let rows: any[] = [],
      page = 1,
      pages = 1;
    do {
      const r = await receptionistApi.getAdmissions({
        ...filters,
        page,
        limit: 100,
      });
      rows.push(...r.data.items);
      pages = r.data.pages;
      page++;
    } while (page <= pages);
    return rows;
  }
  const exportCsv = async () => {
    if (exporting) return;
    setExporting(true);
    setError("");
    try {
      const all = await allMatching();
      exportCsvFile(
        "admission-register.csv",
        [
          "Application No",
          "Student",
          "Guardian",
          "Contact",
          "Class",
          "Session",
          "Inquiry Date",
          "Status",
          "Admission No",
        ],
        all.map((i) => [
          i.applicationNumber,
          i.studentName,
          i.guardianName,
          i.guardianPhone,
          i.applyingClassId?.name || i.applyingClassName,
          i.academicSessionId?.name || i.academicSessionName,
          new Date(i.inquiryDate).toLocaleDateString("en-PK", {
            timeZone: "Asia/Karachi",
          }),
          i.status,
          i.admissionNumber,
        ]),
      );
    } catch (e: any) {
      setError(e.message);
    } finally {
      setExporting(false);
    }
  };
  const preparePrint = async () => {
    setExporting(true);
    setError("");
    try {
      setPrintRows(await allMatching());
    } catch (e: any) {
      setError(e.message);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {!!printRows.length && (
        <section className="space-y-3 rounded border bg-white p-4">
          <button
            disabled={exporting}
            onClick={() =>
              void printSchoolDocument(printRoot.current).catch((e) =>
                setError(e.message),
              )
            }
            className="rounded border px-4 py-2"
          >
            Print complete register ({printRows.length}) / Save PDF
          </button>
          <div className="max-h-96 overflow-auto">
            <div
              ref={printRoot}
              className="school-document"
              data-page-orientation="landscape"
            >
              <DocumentHeader
                school={user?.school}
                title="Admission register"
              />
              <TableScroll><table className="document-table">
                <thead>
                  <tr>
                    {[
                      "Application",
                      "Student",
                      "Guardian",
                      "Contact",
                      "Class",
                      "Session",
                      "Inquiry date",
                      "Status",
                      "Admission",
                    ].map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {printRows.map((r) => (
                    <tr key={r._id}>
                      <td>{r.applicationNumber}</td>
                      <td>{r.studentName}</td>
                      <td>{r.guardianName}</td>
                      <td>{r.guardianPhone}</td>
                      <td>
                        <span className="font-semibold">{r.applyingClassId?.name || r.applyingClassName}</span>
                        {(r.applyingClassCategoryName || r.applyingClassId?.classCategoryName) && (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-50 text-red-700 border border-red-200">
                            {r.applyingClassCategoryName || r.applyingClassId?.classCategoryName}
                          </span>
                        )}
                      </td>
                      <td>
                        {r.academicSessionId?.name || r.academicSessionName}
                      </td>
                      <td>
                        {new Date(r.inquiryDate).toLocaleDateString("en-PK")}
                      </td>
                      <td>{r.status}</td>
                      <td>{r.admissionNumber || "�"}</td>
                    </tr>
                  ))}
                </tbody>
              </table></TableScroll>
            </div>
          </div>
        </section>
      )}
      {bulkOpen && (
        <BulkImportModal
          entity="admissions"
          onClose={() => setBulkOpen(false)}
          onImported={load}
        />
      )}
      <header className="relative flex flex-wrap items-end justify-between gap-4 overflow-hidden rounded-xl border border-neutral-200 bg-white px-5 py-4 shadow-sm">
        <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-brand-600" />
        <div className="pl-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-school-primary">
            Reception
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-neutral-900">Admission Register</h1>
          <p className="mt-1 text-sm text-neutral-500">
            Real inquiries, application decisions, and linked student
            enrollment.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setBulkOpen(true)}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-neutral-300 bg-white px-3 text-sm font-medium text-neutral-700 hover:border-neutral-400 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 disabled:opacity-50"
          >
            <FileSpreadsheet size={16} className="text-emerald-600" />
            Bulk Upload Admissions
          </button>
          <button
            onClick={exportCsv}
            disabled={exporting || !total}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-neutral-300 bg-white px-3 text-sm font-medium text-neutral-700 hover:border-neutral-400 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 disabled:opacity-50"
          >
            <Download size={16} />
            Export CSV
          </button>
          <button
            onClick={() => void preparePrint()}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-neutral-300 bg-white px-3 text-sm font-medium text-neutral-700 hover:border-neutral-400 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20"
          >
            <Printer size={16} />
            Print
          </button>
        </div>
      </header>
      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          {error}
        </p>
      )}
      {notice && (
        <p
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"
        >
          {notice}
        </p>
      )}
      <details className="rounded-xl border border-neutral-200 bg-white shadow-sm" open>
        <summary className="cursor-pointer list-none border-b border-neutral-200 px-5 py-4 font-semibold text-neutral-900">
          <span className="inline-flex items-center gap-2 text-base">
            <Plus size={18} />
            Record an inquiry
          </span>
        </summary>
        <form
          onSubmit={create}
          className="space-y-5 px-5 py-5"
        >
          <section className="space-y-3">
            <h2 className="border-b border-neutral-200 pb-2 text-sm font-semibold text-neutral-900">Student</h2>
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
                <span>Student name <span className="text-red-600">*</span></span>
                <input required minLength={2} value={form.studentName} onChange={(e) => setForm({ ...form, studentName: e.target.value })} placeholder="Full name" className="h-10 rounded-lg border border-neutral-300 bg-white px-3 text-sm text-neutral-900 placeholder:text-neutral-400 hover:border-neutral-400 focus-visible:border-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20" />
              </label>
            </div>
          </section>
          <section className="space-y-3">
            <h2 className="border-b border-neutral-200 pb-2 text-sm font-semibold text-neutral-900">Guardian</h2>
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
                <span>Guardian name <span className="text-red-600">*</span></span>
                <input required value={form.guardianName} onChange={(e) => setForm({ ...form, guardianName: e.target.value })} placeholder="Full name" className="h-10 rounded-lg border border-neutral-300 bg-white px-3 text-sm text-neutral-900 placeholder:text-neutral-400 hover:border-neutral-400 focus-visible:border-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20" />
              </label>
              <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
                <span>Guardian phone <span className="text-red-600">*</span></span>
                <input required minLength={7} value={form.guardianPhone} onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })} placeholder="03XX XXXXXXX" className="h-10 rounded-lg border border-neutral-300 bg-white px-3 text-sm text-neutral-900 placeholder:text-neutral-400 hover:border-neutral-400 focus-visible:border-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20" />
              </label>
              <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
                Guardian email
                <input type="email" value={form.guardianEmail} onChange={(e) => setForm({ ...form, guardianEmail: e.target.value })} placeholder="name@example.com" className="h-10 rounded-lg border border-neutral-300 bg-white px-3 text-sm text-neutral-900 placeholder:text-neutral-400 hover:border-neutral-400 focus-visible:border-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20" />
              </label>
            </div>
          </section>
          <section className="space-y-3">
            <h2 className="border-b border-neutral-200 pb-2 text-sm font-semibold text-neutral-900">Admission details</h2>
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              <label className="grid gap-1.5 text-sm font-medium text-neutral-700">Class category
                <span className="relative"><select value={inquiryCategory} onChange={(e) => { const catId = e.target.value; setInquiryCategory(catId); if (catId) { const availableClasses = classes.filter((c) => (typeof c.classCategoryId === "object" ? c.classCategoryId?._id : c.classCategoryId) === catId); if (!availableClasses.some((c) => String(c._id) === form.applyingClassId)) { setForm({ ...form, applyingClassId: "" }); } } }} className="h-10 w-full appearance-none rounded-lg border border-neutral-300 bg-white px-3 pr-10 text-sm text-neutral-900 hover:border-neutral-400 focus-visible:border-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20"><option value="">All Categories</option>{categories.map((cat) => <option key={cat._id} value={cat._id}>{cat.name}</option>)}</select><ChevronDown size={16} aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500" /></span>
              </label>
              <label className="grid gap-1.5 text-sm font-medium text-neutral-700"><span>Applying class <span className="text-red-600">*</span></span>
                <span className="relative"><select required value={form.applyingClassId} onChange={(e) => { const classId = e.target.value; const selectedClass = classes.find((c) => String(c._id) === classId); const matchedCatId = typeof selectedClass?.classCategoryId === "object" ? selectedClass?.classCategoryId?._id : selectedClass?.classCategoryId; if (matchedCatId && !inquiryCategory) { setInquiryCategory(matchedCatId); } setForm({ ...form, applyingClassId: classId }); }} className="h-10 w-full appearance-none rounded-lg border border-neutral-300 bg-white px-3 pr-10 text-sm text-neutral-900 hover:border-neutral-400 focus-visible:border-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20"><option value="">Select class</option>{classes.filter((c) => { if (!inquiryCategory) return true; const catId = typeof c.classCategoryId === "object" ? c.classCategoryId?._id : c.classCategoryId; return catId === inquiryCategory; }).map((item) => <option key={String(item._id)} value={String(item._id)}>{item.name} {item.classCategoryName ? `(${item.classCategoryName})` : ""}</option>)}</select><ChevronDown size={16} aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500" /></span>
              </label>
              <label className="grid gap-1.5 text-sm font-medium text-neutral-700"><span>Academic session <span className="text-red-600">*</span></span>
                <span className="relative"><select required value={form.academicSessionId} onChange={(e) => setForm({ ...form, academicSessionId: e.target.value })} className="h-10 w-full appearance-none rounded-lg border border-neutral-300 bg-white px-3 pr-10 text-sm text-neutral-900 hover:border-neutral-400 focus-visible:border-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20"><option value="">Select session</option>{sessions.map((item) => <option key={item._id} value={item._id}>{item.name}{item.isCurrent ? " (Current)" : ""}</option>)}</select><ChevronDown size={16} aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500" /></span>
              </label>
            </div>
          </section>
          <section className="space-y-3">
            <h2 className="border-b border-neutral-200 pb-2 text-sm font-semibold text-neutral-900">Previous school</h2>
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              <label className="grid gap-1.5 text-sm font-medium text-neutral-700">Previous school<input value={form.previousSchool} onChange={(e) => setForm({ ...form, previousSchool: e.target.value })} className="h-10 rounded-lg border border-neutral-300 bg-white px-3 text-sm text-neutral-900 placeholder:text-neutral-400 hover:border-neutral-400 focus-visible:border-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20" /></label>
              <label className="grid gap-1.5 text-sm font-medium text-neutral-700">Previous class<input value={form.previousClass} onChange={(e) => setForm({ ...form, previousClass: e.target.value })} className="h-10 rounded-lg border border-neutral-300 bg-white px-3 text-sm text-neutral-900 placeholder:text-neutral-400 hover:border-neutral-400 focus-visible:border-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20" /></label>
            </div>
          </section>
          <section className="space-y-3">
            <h2 className="border-b border-neutral-200 pb-2 text-sm font-semibold text-neutral-900">Follow-up</h2>
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              <label className="grid gap-1.5 text-sm font-medium text-neutral-700">Source<input value={form.admissionSource} onChange={(e) => setForm({ ...form, admissionSource: e.target.value })} placeholder="Walk-in, referral, web" className="h-10 rounded-lg border border-neutral-300 bg-white px-3 text-sm text-neutral-900 placeholder:text-neutral-400 hover:border-neutral-400 focus-visible:border-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20" /></label>
              <label className="grid gap-1.5 text-sm font-medium text-neutral-700">Follow-up date<input type="date" value={form.followUpDate} onChange={(e) => setForm({ ...form, followUpDate: e.target.value })} className="h-10 rounded-lg border border-neutral-300 bg-white px-3 text-sm text-neutral-900 hover:border-neutral-400 focus-visible:border-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20" /></label>
              <label className="grid gap-1.5 text-sm font-medium text-neutral-700 md:col-span-2 lg:col-span-3">Notes<textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="min-h-24 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-400 hover:border-neutral-400 focus-visible:border-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20" rows={2} /></label>
            </div>
          </section>
          <div className="flex justify-end border-t border-neutral-200 pt-4">
            <button disabled={saving || !classes.length || !sessions.length} className="h-10 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/30 disabled:opacity-50">{saving ? "Saving…" : "Save inquiry"}</button>
          </div>
        </form>
      </details>
      <section className="grid gap-3 rounded-2xl border border-zinc-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <label className="grid gap-1 text-xs font-semibold">
          Search
          <input
            value={filters.search}
            onChange={(e) => {
              setPage(1);
              setFilters({ ...filters, search: e.target.value });
            }}
            placeholder="Student, guardian, application"
            className="rounded-lg border px-3 py-2"
          />
        </label>
        <label className="grid gap-1 text-xs font-semibold">
          Status
          <select
            value={filters.status}
            onChange={(e) => {
              setPage(1);
              setFilters({ ...filters, status: e.target.value });
            }}
            className="rounded-lg border px-3 py-2"
          >
            <option>ALL</option>
            {statuses.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-semibold">
          Class
          <select
            value={filters.classId}
            onChange={(e) => {
              setPage(1);
              setFilters({ ...filters, classId: e.target.value });
            }}
            className="rounded-lg border px-3 py-2"
          >
            <option value="">All classes</option>
            {classOptions.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-semibold">
          From
          <input
            type="date"
            value={filters.from}
            onChange={(e) => {
              setPage(1);
              setFilters({ ...filters, from: e.target.value });
            }}
            className="rounded-lg border px-3 py-2"
          />
        </label>
        <label className="grid gap-1 text-xs font-semibold">
          To
          <input
            type="date"
            value={filters.to}
            onChange={(e) => {
              setPage(1);
              setFilters({ ...filters, to: e.target.value });
            }}
            className="rounded-lg border px-3 py-2"
          />
        </label>
      </section>
      <section className="rounded-2xl border border-zinc-200 bg-white">
        <div role="region" aria-label="Admission register" tabIndex={0} className="max-h-[calc(100vh-220px)] overflow-auto overscroll-contain rounded-2xl print:max-h-none print:overflow-visible print:[&_th]:static print:[&_td]:static">
          <table className="w-full min-w-[1040px] border-separate border-spacing-0 text-left text-sm">
          <thead className="text-xs uppercase text-zinc-500">
            <tr>
              <th className="sticky left-0 top-0 z-30 w-40 min-w-40 border-b border-r border-zinc-200 bg-neutral-50 px-3 py-2 font-semibold shadow-[1px_0_0_rgba(228,228,231,1)]">Application</th>
              <th className="sticky left-40 top-0 z-30 hidden w-32 min-w-32 border-b border-r border-zinc-200 bg-neutral-50 px-3 py-2 font-semibold shadow-[1px_0_0_rgba(228,228,231,1)] md:table-cell">Inquiry date</th>
              <th className="sticky top-0 z-20 min-w-56 border-b border-zinc-200 bg-neutral-50 px-3 py-2 font-semibold">Student / Guardian</th>
              <th className="sticky top-0 z-20 min-w-44 border-b border-zinc-200 bg-neutral-50 px-3 py-2 font-semibold">Class / Session</th>
              <th className="sticky top-0 z-20 min-w-32 border-b border-zinc-200 bg-neutral-50 px-3 py-2 font-semibold">Documents</th>
              <th className="sticky top-0 z-20 min-w-32 border-b border-zinc-200 bg-neutral-50 px-3 py-2 font-semibold">Status</th>
              <th className="sticky right-0 top-0 z-30 min-w-40 whitespace-nowrap border-b border-l border-zinc-200 bg-neutral-50 px-3 py-2 font-semibold shadow-[-1px_0_0_rgba(228,228,231,1)]">Enrollment</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-zinc-500">
                  Loading admission records…
                </td>
              </tr>
            ) : !items.length ? (
              <tr>
                <td colSpan={7} className="p-10 text-center text-zinc-500">
                  No admission inquiries found.
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item._id} className="group border-t border-zinc-100 hover:bg-neutral-50">
                  <td className="sticky left-0 z-10 w-40 min-w-40 border-r border-zinc-100 bg-white px-3 py-2 font-mono font-semibold group-hover:bg-neutral-50 md:shadow-[1px_0_0_rgba(228,228,231,1)]">
                    {item.applicationNumber}
                    <div className="text-xs text-zinc-500">
                      {item.admissionNumber || "Not admitted"}
                    </div>
                  </td>
                  <td className="sticky left-40 z-10 hidden w-32 min-w-32 border-r border-zinc-100 bg-white px-3 py-2 whitespace-nowrap group-hover:bg-neutral-50 md:table-cell md:shadow-[1px_0_0_rgba(228,228,231,1)]">
                    {new Date(item.inquiryDate).toLocaleDateString()}
                  </td>
                  <td className="max-w-56 px-3 py-2">
                    <strong className="block truncate" title={item.studentName}>{item.studentName}</strong>
                    <div className="truncate text-xs text-zinc-500" title={`${item.guardianName} · ${item.guardianPhone}`}>
                      {item.guardianName} · {item.guardianPhone}
                    </div>
                  </td>
                  <td className="px-3 py-2">
                    {item.applyingClassName}
                    <div className="text-xs text-zinc-500">
                      {item.academicSessionName}
                    </div>
                  </td>
                  <td className="px-3 py-2">
                    <select
                      disabled={
                        ["ADMITTED", "REJECTED", "CANCELLED"].includes(
                          item.status,
                        ) || saving
                      }
                      value={item.documentsStatus}
                      onChange={(e) =>
                        void update(item._id, {
                          documentsStatus: e.target.value,
                        })
                      }
                      className="rounded border px-2 py-1 text-xs"
                    >
                      {["PENDING", "PARTIAL", "COMPLETE"].map((value) => (
                        <option key={value}>{value}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-2">
                    <select
                      disabled={
                        ["ADMITTED", "REJECTED", "CANCELLED"].includes(
                          item.status,
                        ) || saving
                      }
                      value={item.status}
                      onChange={(e) =>
                        void update(item._id, { status: e.target.value })
                      }
                      className="rounded border px-2 py-1 text-xs"
                    >
                      {statuses.map((value) => (
                        <option key={value}>{value}</option>
                      ))}
                    </select>
                  </td>
                  <td className="sticky right-0 z-10 min-w-40 whitespace-nowrap border-l border-zinc-100 bg-white px-3 py-2 shadow-[-1px_0_0_rgba(228,228,231,1)] group-hover:bg-neutral-50">
                    {item.status === "APPROVED" ? (
                      <button
                        onClick={() => void openAdmit(item)}
                        className="inline-flex items-center gap-1 rounded-lg bg-school-primary px-3 py-2 text-xs font-bold text-white"
                      >
                        <UserPlus size={14} />
                        Enroll
                      </button>
                    ) : item.status === "ADMITTED" && item.studentId ? (
                      <span className="text-xs font-semibold text-emerald-700">
                        Linked to student
                      </span>
                    ) : (
                      <span className="text-xs text-zinc-400">
                        Approve to enroll
                      </span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        </div>
      </section>
      <footer className="flex items-center justify-between text-sm text-zinc-500">
        <span>{total} admission records</span>
        <div className="flex gap-2">
          <button
            disabled={page <= 1 || loading}
            onClick={() => setPage(page - 1)}
            className="rounded border bg-white px-3 py-1.5 disabled:opacity-50"
          >
            Previous
          </button>
          <span className="px-2 py-1.5">
            Page {page} of {Math.max(1, pages)}
          </span>
          <button
            disabled={page >= pages || loading}
            onClick={() => setPage(page + 1)}
            className="rounded border bg-white px-3 py-1.5 disabled:opacity-50"
          >
            Next
          </button>
        </div>
      </footer>
      <Presence show={Boolean(admitting)} kind="modal">
        {admitting && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <form
              onSubmit={admit}
              className="max-h-[90vh] w-full max-w-2xl space-y-5 overflow-y-auto rounded-2xl bg-white p-6 font-sans [&_label]:font-sans [&_label]:text-sm [&_label]:font-medium [&_label]:text-neutral-700 [&_input:not([type=checkbox])]:h-10 [&_input:not([type=checkbox])]:rounded-lg [&_input:not([type=checkbox])]:border [&_input:not([type=checkbox])]:border-neutral-300 [&_input:not([type=checkbox])]:bg-white [&_input:not([type=checkbox])]:px-3 [&_input:not([type=checkbox])]:font-sans [&_input:not([type=checkbox])]:text-sm [&_input:not([type=checkbox])]:text-neutral-900 [&_input:not([type=checkbox])]:placeholder:text-neutral-400 [&_input:not([type=checkbox])]:hover:border-neutral-400 [&_input:not([type=checkbox])]:focus-visible:border-red-500 [&_input:not([type=checkbox])]:focus-visible:outline-none [&_input:not([type=checkbox])]:focus-visible:ring-2 [&_input:not([type=checkbox])]:focus-visible:ring-red-500/20 [&_textarea]:min-h-24 [&_textarea]:rounded-lg [&_textarea]:border [&_textarea]:border-neutral-300 [&_textarea]:bg-white [&_textarea]:px-3 [&_textarea]:py-2 [&_textarea]:font-sans [&_textarea]:text-sm [&_textarea]:text-neutral-900 [&_textarea]:placeholder:text-neutral-400 [&_textarea]:hover:border-neutral-400 [&_textarea]:focus-visible:border-red-500 [&_textarea]:focus-visible:outline-none [&_textarea]:focus-visible:ring-2 [&_textarea]:focus-visible:ring-red-500/20 [&_select]:h-10 [&_select]:w-full [&_select]:appearance-none [&_select]:rounded-lg [&_select]:border [&_select]:border-neutral-300 [&_select]:bg-white [&_select]:px-3 [&_select]:pr-10 [&_select]:font-sans [&_select]:text-sm [&_select]:text-neutral-900 [&_select]:hover:border-neutral-400 [&_select]:focus-visible:border-red-500 [&_select]:focus-visible:outline-none [&_select]:focus-visible:ring-2 [&_select]:focus-visible:ring-red-500/20 [&_option]:font-sans [&_input[type=checkbox]]:h-4 [&_input[type=checkbox]]:w-4 [&_input[type=checkbox]]:accent-red-600 [&_input:disabled]:bg-neutral-50 [&_input:disabled]:text-neutral-500 [&_select:disabled]:bg-neutral-50 [&_select:disabled]:text-neutral-500"
            >
              <div>
                <h2 className="text-xl font-semibold text-neutral-900">
                  Enroll {admitting.studentName}
                </h2>
                <p className="text-sm text-neutral-500">
                  Enrollment creates the student record in this school and links
                  it to this application.
                </p>
              </div>
              <div className="grid gap-5 md:grid-cols-2">
                <fieldset className="space-y-4 rounded-lg border border-neutral-200 bg-neutral-50 p-4 md:col-span-2">
                  <legend className="px-2 text-sm font-semibold text-neutral-800">Scholarship</legend>
                  <label className="flex items-center gap-2 text-sm font-medium text-neutral-700">
                    <input
                      type="checkbox"
                      checked={enrollment.scholarship.percentage > 0}
                      onChange={(event) =>
                        setEnrollment({
                          ...enrollment,
                          scholarship: {
                            ...enrollment.scholarship,
                            percentage: event.target.checked ? 10 : 0,
                          },
                        })
                      }
                    />
                    Apply scholarship
                  </label>
                  <div className="grid gap-4 md:grid-cols-2">
                    <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
                      Scholarship percentage
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        value={enrollment.scholarship.percentage}
                        onChange={(event) =>
                          setEnrollment({
                            ...enrollment,
                            scholarship: {
                              ...enrollment.scholarship,
                              percentage: Math.min(100, Math.max(0, Number(event.target.value))),
                            },
                          })
                        }
                        className="rounded-lg border px-3 py-2"
                      />
                    </label>
                    <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
                      Scholarship reason
                      <input
                        value={enrollment.scholarship.reason}
                        onChange={(event) =>
                          setEnrollment({
                            ...enrollment,
                            scholarship: { ...enrollment.scholarship, reason: event.target.value },
                          })
                        }
                        className="rounded-lg border px-3 py-2"
                      />
                    </label>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(["tuitionFee", "admissionFee", "examFee", "transportFee", "libraryFee", "computerFee", "otherCharges"] as const).map((component) => (
                      <label key={component} className="flex items-center gap-2 text-sm text-neutral-700">
                        <input
                          type="checkbox"
                          checked={enrollment.scholarship.eligibleComponents.includes(component)}
                          onChange={(event) => {
                            const eligibleComponents = event.target.checked
                              ? [...enrollment.scholarship.eligibleComponents, component]
                              : enrollment.scholarship.eligibleComponents.filter((value) => value !== component);
                            if (!eligibleComponents.length) return;
                            setEnrollment({
                              ...enrollment,
                              scholarship: { ...enrollment.scholarship, eligibleComponents },
                            });
                          }}
                        />
                        <span className="capitalize">{component.replace(/([A-Z])/g, " $1")}</span>
                      </label>
                    ))}
                  </div>
                  <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
                    Remarks
                    <input
                      value={enrollment.scholarship.remarks}
                      onChange={(event) =>
                        setEnrollment({
                          ...enrollment,
                          scholarship: { ...enrollment.scholarship, remarks: event.target.value },
                        })
                      }
                      className="rounded-lg border px-3 py-2"
                    />
                  </label>
                </fieldset>
                <label className="grid gap-1 text-xs font-semibold">
                  <span>Date of birth <span className="text-red-600">*</span></span>
                  <input
                    required
                    type="date"
                    value={enrollment.dob}
                    onChange={(e) =>
                      setEnrollment({ ...enrollment, dob: e.target.value })
                    }
                    className="rounded-lg border px-3 py-2"
                  />
                </label>
                <label className="grid gap-1 text-xs font-semibold">
                  Gender
                  <span className="relative"><select
                    value={enrollment.gender}
                    onChange={(e) =>
                      setEnrollment({ ...enrollment, gender: e.target.value })
                    }
                    className="rounded-lg border px-3 py-2"
                  >
                    <option>Male</option>
                    <option>Female</option>
                    <option>Other</option>
                  </select><ChevronDown size={16} aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500" /></span>
                </label>
                <label className="grid gap-1 text-xs font-semibold">
                  <span>Section <span className="text-red-600">*</span></span>
                  <span className="relative"><select
                    required
                    value={enrollment.sectionId}
                    onChange={(e) =>
                      setEnrollment({
                        ...enrollment,
                        sectionId: e.target.value,
                      })
                    }
                    className="rounded-lg border px-3 py-2"
                  >
                    <option value="">Select section</option>
                    {sections.map((section) => (
                      <option key={section._id} value={section._id}>
                        {section.name}
                      </option>
                    ))}
                  </select><ChevronDown size={16} aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500" /></span>
                </label>
                <label className="grid gap-1 text-xs font-semibold">
                  Student Fee Structure
                  <input aria-label="Search fee structures" className="rounded-lg border px-3 py-2" placeholder="Search structures" value={feeSearch} onChange={e => setFeeSearch(e.target.value)} />
                  <span className="relative"><select value={enrollment.feeStructureId} onChange={(e) => setEnrollment({ ...enrollment, feeStructureId: e.target.value })} className="rounded-lg border px-3 py-2">
                    <option value="">No fee structure selected</option>
                    {feeStructures.filter(s => s.title.toLowerCase().includes(feeSearch.toLowerCase()) || s._id === enrollment.feeStructureId).map((structure) => <option key={structure._id} value={structure._id}>{structure.title} · PKR {Number(structure.totalMonthlyFee || 0).toLocaleString()}</option>)}
                  </select><ChevronDown size={16} aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500" /></span>
                </label>
                <label className="grid gap-1 text-xs font-semibold">
                  Individual concession
                  <div className="flex gap-2"><span className="relative shrink-0"><select value={enrollment.concessionType} onChange={(e) => setEnrollment({ ...enrollment, concessionType: e.target.value })} className="rounded-lg border px-2 py-2"><option value="FIXED">PKR</option><option value="PERCENTAGE">%</option></select><ChevronDown size={16} aria-hidden="true" className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-neutral-500" /></span><input type="number" min="0" value={enrollment.concessionValue} onChange={(e) => setEnrollment({ ...enrollment, concessionValue: e.target.value })} className="min-w-0 flex-1 rounded-lg border px-3 py-2" /></div>
                </label>
                <label className="grid gap-1 text-xs font-semibold">Fee effective date<input type="date" value={enrollment.feeEffectiveDate} onChange={e => setEnrollment({ ...enrollment, feeEffectiveDate: e.target.value, scholarship: { ...enrollment.scholarship, effectiveDate: e.target.value } })} className="rounded border p-2" /></label>
                <label className="grid gap-1 text-xs font-semibold">Concession reason (optional)<input value={enrollment.concessionReason} onChange={e => setEnrollment({ ...enrollment, concessionReason: e.target.value })} className="rounded border p-2" /></label>
                <label className="grid gap-1 text-xs font-semibold">
                  Student phone
                  <input
                    value={enrollment.phone}
                    onChange={(e) =>
                      setEnrollment({ ...enrollment, phone: e.target.value })
                    }
                    className="rounded-lg border px-3 py-2"
                  />
                </label>
                <label className="grid gap-1 text-xs font-semibold sm:col-span-2">
                  <span>Address <span className="text-red-600">*</span></span>
                  <textarea
                    required
                    minLength={5}
                    value={enrollment.address}
                    onChange={(e) =>
                      setEnrollment({ ...enrollment, address: e.target.value })
                    }
                    className="rounded-lg border px-3 py-2"
                  />
                </label>
                <div className="sm:col-span-2">
                  <OptionalStudentDetails
                    values={optionalDetails}
                    onChange={setOptionalDetails}
                    presentAddress={enrollment.address}
                    onPresentAddress={(address) =>
                      setEnrollment({ ...enrollment, address })
                    }
                  />
                  <StudentPhotoField
                    value={photoData}
                    onChange={setPhotoData}
                    student={{ name: admitting?.studentName }}
                    onBusy={setPhotoBusy}
                  />
                </div>
                <label className="grid gap-1 text-xs font-semibold">
                  Student B-Form Number (optional)
                  <input
                    type="text"
                    maxLength={32}
                    value={enrollment.bFormNumber}
                    onChange={(e) =>
                      setEnrollment({
                        ...enrollment,
                        bFormNumber: e.target.value,
                      })
                    }
                    placeholder="00123-4567890-1"
                    className="rounded-lg border px-3 py-2"
                  />
                </label>
                <label className="grid gap-1 text-xs font-semibold">
                  Parent portal password
                  <input
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={128}
                    value={enrollment.parentPassword}
                    onChange={(e) =>
                      setEnrollment({
                        ...enrollment,
                        parentPassword: e.target.value,
                      })
                    }
                    placeholder="Required for a new parent; blank for existing"
                    className="rounded-lg border px-3 py-2"
                  />
                </label>
                <label className="grid gap-1 text-xs font-semibold">
                  Mother name
                  <input
                    value={enrollment.motherName}
                    onChange={(e) =>
                      setEnrollment({
                        ...enrollment,
                        motherName: e.target.value,
                      })
                    }
                    className="rounded-lg border px-3 py-2"
                  />
                </label>
                <label className="grid gap-1 text-xs font-semibold">
                  Mother phone
                  <input
                    value={enrollment.motherPhone}
                    onChange={(e) =>
                      setEnrollment({
                        ...enrollment,
                        motherPhone: e.target.value,
                      })
                    }
                    className="rounded-lg border px-3 py-2"
                  />
                </label>
                <label className="grid gap-1 text-xs font-semibold">
                  Emergency contact name
                  <input
                    value={enrollment.emergencyName}
                    onChange={(e) =>
                      setEnrollment({
                        ...enrollment,
                        emergencyName: e.target.value,
                      })
                    }
                    className="rounded-lg border px-3 py-2"
                  />
                </label>
                <label className="grid gap-1 text-xs font-semibold">
                  Emergency contact phone
                  <input
                    value={enrollment.emergencyPhone}
                    onChange={(e) =>
                      setEnrollment({
                        ...enrollment,
                        emergencyPhone: e.target.value,
                      })
                    }
                    className="rounded-lg border px-3 py-2"
                  />
                </label>
                <label className="grid gap-1 text-xs font-semibold">
                  Emergency relation
                  <input
                    value={enrollment.emergencyRelation}
                    onChange={(e) =>
                      setEnrollment({
                        ...enrollment,
                        emergencyRelation: e.target.value,
                      })
                    }
                    className="rounded-lg border px-3 py-2"
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2 border-t pt-4">
                <button
                  type="button"
                  onClick={() => setAdmitting(null)}
                  className="rounded-lg border px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  disabled={saving || photoBusy || !sections.length}
                  className="rounded-lg bg-school-primary px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
                >
                  {saving ? "Enrolling…" : "Create enrollment"}
                </button>
              </div>
            </form>
          </div>
        )}
      </Presence>
    </div>
  );
}
