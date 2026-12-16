"use client";
import { RecordFilters, matchesRecordSearch } from "./RecordFilters";
import { challanPrintGroups } from "@/lib/fee-math";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import SessionStartVouchers from "./SessionStartVouchers";
import { apiFetch } from "@/lib/api";
import { financeApi } from "@/lib/financeApi";
import { useAuth } from "@/lib/auth-context";
import { confirmAction } from "./ConfirmationHost";
import { StudentAvatar } from "./StudentAvatar";
import { PhotoRecordPicker } from "./PhotoRecordPicker";
import { BulkImportModal } from "./BulkImportModal";
import { ChevronDown, Download, Eye, FileSpreadsheet, Printer, ReceiptText, Search } from "lucide-react";
import { filterOptionsByParent } from "@/lib/record-filter-options";
import {
  ChallanCopiesChoice,
  buildChallanCopiesTemplate,
  challanGeometry,
  packChallanCopies,
} from "@/lib/challan-template";

const formatFeeMonthDisplay = (value: string) => {
  const match = /^(\d{4})-(\d{2})$/.exec(String(value || "").trim());
  if (!match) return value || "—";
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1));
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(date);
};

const CHALLAN_STATUS_LABELS: Record<string, string> = {
  PAID: "Paid",
  UNPAID: "Unpaid",
  PARTIALLY_PAID: "Partially paid",
  PARTIAL: "Partially paid",
  OVERDUE: "Overdue",
  FREE_ZERO_PAYABLE: "Free / zero payable",
  ZERO_BALANCE: "Zero balance",
  CANCELLED: "Cancelled",
};

const formatChallanStatusLabel = (status: string) =>
  CHALLAN_STATUS_LABELS[status] ||
  status.charAt(0).toUpperCase() + status.slice(1).toLowerCase().replaceAll("_", " ");

const challanStatusBadgeClass = (status: string) => {
  if (status === "PAID") return "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20";
  if (status === "UNPAID") return "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20";
  if (status === "PARTIAL" || status === "PARTIALLY_PAID") return "bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-600/20";
  if (status === "OVERDUE") return "bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/20";
  return "bg-neutral-100 text-neutral-700 ring-1 ring-inset ring-neutral-500/20";
};
export default function ChallanWorkspace({ initialTab = "generated" }: { initialTab?: "generated" | "generate" | "session-start" }) {
  const pathname = usePathname();
  const router = useRouter();
  const [pdfUrl, setPdfUrl] = useState("");
  const [pdfReady, setPdfReady] = useState(false);
  useEffect(() => () => { if (pdfUrl) URL.revokeObjectURL(pdfUrl); }, [pdfUrl]);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [activeTab,setActiveTab]=useState<"generated"|"generate"|"session-start">(initialTab);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("tab") === "session-start") setActiveTab("session-start");
  }, []);
  const [directoryOptionsReady,setDirectoryOptionsReady]=useState(false);
  const [directoryFilters,setDirectoryFilters]=useState({academicSession:"ALL",month:"ALL",classCategoryId:"ALL",classId:"ALL",sectionId:"ALL",status:"ALL",search:""});
  const [directoryRows,setDirectoryRows]=useState<any[]>([]);
  const [directoryTotal,setDirectoryTotal]=useState(0);
  const [directoryPage,setDirectoryPage]=useState(0);
  const [directoryLoading,setDirectoryLoading]=useState(false);
  const [selectedGenerated,setSelectedGenerated]=useState<string[]>([]);
  const [printAfterLoad,setPrintAfterLoad]=useState(false);
  const [renderFailures, setRenderFailures] = useState<any[]>([]);
  const [generatedViewAction,setGeneratedViewAction]=useState(false);
  const [copyLabels, setCopyLabels] = useState<string[]>([]);
  const [lastPrintBatch, setLastPrintBatch] = useState<any[]>([]);
  const { user } = useAuth();
  const copiesStorageKey = `acadivo_challan_copies:${user?.school?._id || user?.branchId || user?.id || "default"}`;
  const [copiesPerPage, setCopiesPerPage] = useState<ChallanCopiesChoice>(2);
  const [activeTemplate, setActiveTemplate] = useState<unknown>(null);
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(copiesStorageKey);
      if (saved === "2" || saved === "3") setCopiesPerPage(Number(saved) as ChallanCopiesChoice);
    } catch {
      // Ignore storage access errors
    }
  }, [copiesStorageKey]);
  const updateCopiesPerPage = useCallback(
    (next: ChallanCopiesChoice) => {
      setCopiesPerPage(next);
      try {
        window.localStorage.setItem(copiesStorageKey, String(next));
      } catch {
        // Ignore storage access errors
      }
    },
    [copiesStorageKey],
  );
  useEffect(() => {
    let live = true;
    apiFetch("/school-documents/fee-settings")
      .then((r) => {
        if (live && r?.data?.challanTemplate) setActiveTemplate(r.data.challanTemplate);
      })
      .catch(() => {
        // Fall back to defaultChallanTemplate inside buildChallanCopiesTemplate
      });
    return () => {
      live = false;
    };
  }, [user?.branchId]);
  const getPrintTemplate = useCallback(
    (copies: ChallanCopiesChoice = copiesPerPage) => {
      const tpl = buildChallanCopiesTemplate(activeTemplate, copies);
      challanGeometry(tpl);
      return tpl;
    },
    [activeTemplate, copiesPerPage],
  );
  const [search,setSearch]=useState("");
  const [options, setOptions] = useState<any>({
      classes: [],
      sessions: [],
      sections: [],
    }),
    [form, setForm] = useState({
      classId: "",
      academicSessionId: "",
      sectionId: "",
      month: new Date()
        .toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" })
        .slice(0, 7),
    }),
    [rows, setRows] = useState<any[]>([]),
    [bills, setBills] = useState<any[]>([]),
    [checked, setChecked] = useState<string[]>([]),
    [student, setStudent] = useState(""),
    [documents, setDocuments] = useState<any[]>([]),
    [busy, setBusy] = useState(false),
    [progress, setProgress] = useState(""),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const challanPreviewRoot = useRef<HTMLIFrameElement>(null);
  const visibleRows=rows.filter(s=>matchesRecordSearch([s.name,s.admissionNumber,s.studentId,s.rollNumber,s.className,s.sectionName],search));
  const canGenerate = user?.permissions?.includes("fees.update");
  useEffect(() => {
    let live = true;
    apiFetch("/finance/ledger-print/options")
      .then((r) => {
        if (live) {
          setOptions(r.data);
          setForm((f) => ({
            ...f,
            academicSessionId:
              r.data.sessions.find((s: any) => s.isCurrent)?._id || "",
          }));
          setDirectoryOptionsReady(true);
        }
      })
      .catch((e) => {
        if (live) { setError(e.message); setDirectoryOptionsReady(true); }
      });
    return () => {
      live = false;
    };
  }, [user?.branchId]);

  const loadGenerated = useCallback(async () => {
    setDirectoryLoading(true);setError("");
    try {
      const response=await financeApi.getChallanDirectory({...directoryFilters,limit:50,skip:directoryPage*50});
      setDirectoryRows(response.data?.items||[]);setDirectoryTotal(Number(response.data?.total||0));
      if(directoryPage===0)setSelectedGenerated([]);
    } catch(error:any){setError(error?.message||"Unable to retrieve saved invoices.");setDirectoryRows([]);setDirectoryTotal(0);}
    finally{setDirectoryLoading(false);}
  },[directoryFilters,directoryPage,user?.branchId]);
  useEffect(()=>{if(!directoryOptionsReady||activeTab!=="generated")return;const timeout=setTimeout(()=>void loadGenerated(),250);return()=>clearTimeout(timeout);},[directoryOptionsReady,activeTab,loadGenerated]);
  function changeDirectoryFilter(key:string,value:string){setDirectoryFilters(current=>({...current,[key]:value}));setDirectoryPage(0);setSelectedGenerated([]);}
  function change(k: string, v: string) {
    setForm({ ...form, [k]: v, ...(k === "classId" ? { sectionId: "" } : {}) });
    setRows([]);
    setBills([]);
    setChecked([]);
    setStudent("");
    setDocuments([]);
    setNotice("");
  }
  async function load() {
    setBusy(true);
    setError("");
    setDocuments([]);
    setPdfUrl("");
    try {
      const targets = form.classId === "ALL" ? options.classes : options.classes.filter((item: any) => String(item._id) === form.classId);
      if (!targets.length) throw new Error("Choose a class or select the entire school.");
      let all: any[] = [], saved: any[] = [];
      for (const target of targets) {
        let after = "";
        do {
          const q = new URLSearchParams({ academicSessionId: form.academicSessionId, classId: String(target._id), month: form.month });
          if (form.classId !== "ALL" && form.sectionId) q.set("sectionId", form.sectionId);
          if (after) q.set("after", after);
          const r = await apiFetch("/finance/challan-candidates?" + q);
          all.push(...r.data.students.map((student: any) => ({ ...student, classId: String(student.classId || target._id) })));
          saved.push(...r.data.challans);
          after = r.data.next || "";
          setProgress(`Loaded ${all.length} students across ${targets.length} class(es)…`);
        } while (after);
      }
      setRows(all);
      setBills(saved);
      setDocuments([]);
      setChecked(all.map((s) => s._id));
      if (!all.length)
        setNotice("No eligible active students match these filters.");
      return { students: all, challans: saved };
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
      setProgress("");
    }
  }
  async function generate(individual = false) {
    const ids = individual ? [student] : checked;
    if (busy || !ids.length) return;
    const existingSelected = selectedBills(ids);
    if (existingSelected.length === ids.length) {
      setNotice("Invoices already exist for all selected students. Existing invoices and payments were preserved.");
      return;
    }
    const selectedRows = ids.map((id) => rows.find((item) => String(item._id) === id)).filter(Boolean);
    const grouped = new Map<string, any[]>();
    for (const row of selectedRows) grouped.set(String(row.classId), [...(grouped.get(String(row.classId)) || []), row]);
    const previewSummaries:any[]=[];
    setBusy(true); setError("");
    try {
      for(const [classId,classRows] of grouped){
        for(let offset=0;offset<classRows.length;offset+=5000){
          const classInfo=options.classes.find((item:any)=>String(item._id)===classId);
          setProgress(`Calculating fee preview for ${classInfo?.name||"class"}…`);
          const result=await financeApi.previewBulkChallans({academicSessionId:form.academicSessionId,classId,month:form.month,sectionId:form.classId==="ALL"?undefined:form.sectionId||undefined,studentIds:classRows.slice(offset,offset+5000).map((item:any)=>String(item._id))});
          previewSummaries.push(result.data);
        }
      }
    } catch(e:any) { setError(e.message||"Unable to calculate the invoice preview."); return; }
    finally { setBusy(false); setProgress(""); }
    const preview={eligible:previewSummaries.reduce((n,x)=>n+Number(x.totalEligibleStudents||0),0),create:previewSummaries.reduce((n,x)=>n+Number(x.challansToBeGenerated||0),0),existing:previewSummaries.reduce((n,x)=>n+Number(x.existingDuplicateChallans||0),0),zero:previewSummaries.reduce((n,x)=>n+Number(x.freeOrZeroFeeStudents||0),0),payable:previewSummaries.reduce((n,x)=>n+Number(x.expectedPayablePKR||0),0),missing:previewSummaries.flatMap(x=>x.missingFeeStructures||[])};
    const missingText=preview.missing.length?` Missing fee structures (${preview.missing.length}): ${preview.missing.slice(0,5).map((x:any)=>x.name).join(", ")}${preview.missing.length>5?", …":""}.`:"";
    const missingIds=new Set(preview.missing.map((x:any)=>String(x.studentId)));
    for(const [classId,classRows] of grouped) grouped.set(classId,classRows.filter((item:any)=>!missingIds.has(String(item._id))));
    const generationIds=ids.filter(id=>!missingIds.has(id));
    if(!generationIds.length){setNotice(`No invoices were generated because all selected students need eligible fee structures.${missingText}`);return;}
    if (!(await confirmAction(`Pre-generation preview: ${preview.eligible} eligible student(s), ${preview.create} new invoice(s), ${preview.existing} existing duplicate(s), ${preview.zero} free / zero-fee student(s), expected current-period payable PKR ${preview.payable.toLocaleString("en-PK",{minimumFractionDigits:2})}.${missingText} Existing invoices and payments are preserved.`,{title:"Review fee generation",confirmLabel:"Generate invoices"}))) return;
    setBusy(true);
    try {
      const summaries: any[] = []; const failures: string[] = [];
      for (const [classId, classRows] of grouped) {
        const classInfo = options.classes.find((item: any) => String(item._id) === classId);
        for (let offset = 0; offset < classRows.length; offset += 5000) {
          const studentIds = classRows.slice(offset, offset + 5000).map((item) => String(item._id));
          setProgress(`Generating ${studentIds.length} invoices for ${classInfo?.name || "class"}…`);
          try {
            const result = await financeApi.generateBulkChallans({ academicSessionId: form.academicSessionId, classId, month: form.month, sectionId: form.classId === "ALL" ? undefined : form.sectionId || undefined, studentIds });
            summaries.push(result.data);
          } catch (cause: any) { failures.push(`${classInfo?.name || classId}: ${cause?.message || "generation failed"}`); }
        }
      }
      const refreshed = await load();
      const created = summaries.reduce((sum, item) => sum + Number(item.createdCount || 0), 0);
      const duplicates = summaries.reduce((sum, item) => sum + Number(item.existingCount || 0), 0);
      const skippedText = preview.missing.length
        ? ` Skipped ${preview.missing.length} student(s) with no eligible fee structure (${preview.missing.slice(0, 5).map((x: any) => x.name).join(", ")}${preview.missing.length > 5 ? ", …" : ""}).`
        : "";
      const zeroText = preview.zero ? ` ${preview.zero} free / zero-fee student(s) need no collection.` : "";
      setNotice(`Generated ${created} invoice(s); ${duplicates} already existed.${zeroText}${skippedText} Printing uses saved invoices and creates no payments.${failures.length ? ` ${failures.length} class batch(es) need retry.` : ""}`);
      setGeneratedViewAction(created>0);
      if (failures.length) setError(failures.join(" · "));
      const printable = generationIds.map((id) => refreshed?.challans.find((item: any) => String(item.studentId) === id)).filter(Boolean);
      if (printable.length) await createPrintPreview(printable);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
      setProgress("");
    }
  }
  const selectedBills = (ids: string[]) =>
    ids
      .map((id) => bills.find((b) => String(b.studentId) === id))
      .filter(Boolean);
  async function createPrintPreview(chosen: any[], template?: any, copiesOverride?: ChallanCopiesChoice) {
    // Archive bulk selection can contain IDs only. The server performs the
    // authoritative duplicate check against stored student/session/month data.
    if (chosen.every((item) => item.studentId)) challanPrintGroups(chosen);
    const activeCopies = copiesOverride ?? copiesPerPage;
    const effectiveTemplate = template ?? getPrintTemplate(activeCopies);
    if (!template) packChallanCopies(chosen, effectiveTemplate, { onePerPage: activeCopies === 2 });
    setLastPrintBatch(chosen);
    const response = await financeApi.downloadBulkChallansPdf({
      challanIds: chosen.map((item) => item._id),
      template: effectiveTemplate,
    });
    const nextUrl = URL.createObjectURL(new Blob([Uint8Array.from(atob(response.data.file), (char) => char.charCodeAt(0))], { type: "application/pdf" }));
    setPdfReady(false);
    setPdfUrl((current) => { if (current) URL.revokeObjectURL(current); return nextUrl; });
    const failures = response.data.failures || [];
    const rendered = new Set((response.data.renderedChallanIds || chosen.map((item:any)=>String(item._id))).map(String));
    setDocuments(chosen.filter((item:any)=>rendered.has(String(item._id))));
    if(!rendered.size)setPrintAfterLoad(false);
    setRenderFailures(failures);
    setCopyLabels(response.data.copyLabels || effectiveTemplate.copyLabels || []);
    if (failures.length) {
      setNotice(
        (copiesOverride ?? copiesPerPage) === 3 && !template
          ? "Some invoices do not fit in 3 copies. Switch to 2 copies for these."
          : `${chosen.length - failures.length} invoice(s) rendered. ${failures.length} could not fit this layout; their records and retry layouts are shown below and in the PDF.`,
      );
    } else setNotice("");
  }
  async function retryAllWithTwoCopies() {
    if (!lastPrintBatch.length || busy) return;
    updateCopiesPerPage(2);
    setBusy(true);
    setError("");
    try {
      await createPrintPreview(lastPrintBatch, undefined, 2);
    } catch (cause: any) {
      setError(cause?.message || "Could not retry with 2 copies.");
    } finally {
      setBusy(false);
    }
  }
  async function retryWithSuggestedLayout(failure: any) {
    const challan = lastPrintBatch.find(item => String(item._id) === String(failure.challanId));
    if (!challan) return setError("That invoice is no longer in the current print selection. Refresh the list and retry.");
    setBusy(true); setError("");
    try { await createPrintPreview([challan], failure.suggestedTemplate); }
    catch (cause:any) { setError(cause?.message || "Could not retry the selected invoice."); }
    finally { setBusy(false); }
  }
  async function prepare(individual = false) {
    setError("");
    const ids = individual ? [student] : checked;
    const chosen = selectedBills(ids);
    if (!ids.length || chosen.length !== ids.length) {
      setError(
        "Some selected students have no saved invoice for this month/session. Generate missing invoices before printing.",
      );
      return;
    }
    setBusy(true);
    setPdfUrl("");
    try {
      await createPrintPreview(chosen);
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  }
  async function print() {
    if (busy || !pdfUrl || !pdfReady) return;
    setError("");
    try {
      const frame = challanPreviewRoot.current;
      if (!frame?.contentWindow) throw new Error("The PDF preview is still loading. Wait a moment and try again.");
      frame.contentWindow.focus();
      frame.contentWindow.print();
    } catch (e: any) {
      setError(e.message);
    }
  }
  async function downloadGeneratedChallan(row:any){
    setError("");setBusy(true);
    try{const response=await financeApi.downloadBulkChallansPdf({challanIds:[String(row._id)],template:getPrintTemplate()});const bytes=Uint8Array.from(atob(response.data.file),(char)=>char.charCodeAt(0));const url=URL.createObjectURL(new Blob([bytes],{type:"application/pdf"}));const anchor=document.createElement("a");anchor.href=url;anchor.download=`challan-${row.challanNumber||row._id}.pdf`;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
    catch(error:any){setError(error?.message||"Unable to download this invoice.");}finally{setBusy(false);}
  }
  async function downloadGeneratedSelection(){
    if(!selectedGenerated.length||busy)return;
    setBusy(true);setError("");
    try{const response=await financeApi.downloadBulkChallansPdf({challanIds:selectedGenerated,template:getPrintTemplate()});const bytes=Uint8Array.from(atob(response.data.file),(char)=>char.charCodeAt(0));const url=URL.createObjectURL(new Blob([bytes],{type:"application/pdf"}));const anchor=document.createElement("a");anchor.href=url;anchor.download="selected-fee-challans.pdf";anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);const failures=response.data.failures||[];setLastPrintBatch(selectedGenerated.map(_id=>directoryRows.find(row=>String(row._id)===_id)||({_id})));setRenderFailures(failures);if(failures.length)setNotice(copiesPerPage===3?"Some invoices do not fit in 3 copies. Switch to 2 copies for these.":`${failures.length} challan(s) could not fit the selected print layout; retry options are listed below.`);}
    catch(error:any){setError(error?.message||"Unable to download selected invoices.");}finally{setBusy(false);}
  }
  async function selectAllMatchingGenerated(){
    setDirectoryLoading(true);setError("");
    try{const response=await financeApi.getChallanDirectoryIds(directoryFilters);setSelectedGenerated((response.data||[]).map(String));}
    catch(error:any){setError(error?.message||"Unable to select all invoices matching these filters.");}finally{setDirectoryLoading(false);}
  }
  async function viewGeneratedRow(row:any){setPrintAfterLoad(false);setActiveTab("generated");setError("");setDocuments([]);setPdfUrl("");setPdfReady(false);setBusy(true);try{await createPrintPreview([row]);setTimeout(()=>challanPreviewRoot.current?.scrollIntoView({behavior:"smooth",block:"start"}),100);}catch(error:any){setError(error?.message||"Unable to preview this challan.");}finally{setBusy(false);}}
  async function printGeneratedRow(row:any){setPrintAfterLoad(true);setActiveTab("generated");setError("");setDocuments([]);setPdfUrl("");setPdfReady(false);setBusy(true);try{await createPrintPreview([row]);}catch(error:any){setPrintAfterLoad(false);setError(error?.message||"Unable to print this invoice.");}finally{setBusy(false);}}
  async function printGeneratedSelection(){if(!selectedGenerated.length||busy)return;setPrintAfterLoad(true);setActiveTab("generated");setDocuments([]);setPdfUrl("");setPdfReady(false);setBusy(true);setError("");try{await createPrintPreview(selectedGenerated.map(_id=>directoryRows.find(row=>String(row._id)===_id)||({_id})));}catch(error:any){setPrintAfterLoad(false);setError(error?.message||"Unable to print selected invoices.");}finally{setBusy(false);}}
  const categoryOptions: Array<{id:string;name:string}>=Array.from(new Map<string,{id:string;name:string}>((options.classes||[]).filter((item:any)=>item.classCategoryId||item.classCategoryName).map((item:any)=>[String(item.classCategoryId||item.classCategoryName),{id:String(item.classCategoryId||"ALL"),name:item.classCategoryName||item.categoryName||"Category"}])).values());
  const categoryNameCounts=new Map<string,number>();for(const item of categoryOptions)categoryNameCounts.set(item.name,(categoryNameCounts.get(item.name)||0)+1);
  const filteredClasses=(options.classes||[]).filter((item:any)=>directoryFilters.classCategoryId==="ALL"||String(item.classCategoryId)===directoryFilters.classCategoryId);
  const classNameCounts=new Map<string,number>();for(const item of filteredClasses)classNameCounts.set(String(item.name),(classNameCounts.get(String(item.name))||0)+1);
  const generatedClassOptions=filteredClasses.map((item:any)=>({id:String(item._id),name:classNameCounts.get(String(item.name))!>1?`${item.name} · ${item.classCategoryName||String(item._id).slice(-4)}`:item.name}));
  const filteredDirectorySections=filterOptionsByParent(options.sections||[],directoryFilters.classId==="ALL"?"":directoryFilters.classId).filter((item:any)=>directoryFilters.classCategoryId==="ALL"||filteredClasses.some((klass:any)=>String(klass._id)===String(item.classId)));
  const duplicateDirectorySections=new Map<string,number>();for(const item of filteredDirectorySections){const key=`${item.classId}:${item.name}`;duplicateDirectorySections.set(key,(duplicateDirectorySections.get(key)||0)+1);}
  const sectionOptions=filteredDirectorySections.map((item:any)=>{const klass=(options.classes||[]).find((row:any)=>String(row._id)===String(item.classId));const repeated=duplicateDirectorySections.get(`${item.classId}:${item.name}`)!>1;const label=directoryFilters.classId==="ALL"?`${klass?.name||"Class"} · ${item.name}`:item.name;return{value:String(item._id),label:repeated?`${label} · ${String(item._id).slice(-4)}`:label};});
  function viewNewlyGenerated(){const session=options.sessions.find((item:any)=>String(item._id)===form.academicSessionId)?.name||"ALL";setDirectoryFilters(current=>({...current,academicSession:session,month:form.month||"ALL",classId:form.classId==="ALL"?"ALL":form.classId,sectionId:form.sectionId||"ALL"}));setDirectoryPage(0);setSelectedGenerated([]);setGeneratedViewAction(false);setActiveTab("generated");}
  function viewInCollectFees(){
    const sessionName=options.sessions?.find((item:any)=>String(item._id)===form.academicSessionId)?.name||"";
    const params=new URLSearchParams({view:"pending",status:"OUTSTANDING"});
    if(form.month)params.set("month",form.month);
    if(form.classId&&form.classId!=="ALL")params.set("classId",form.classId);
    if(form.classId&&form.classId!=="ALL"&&form.sectionId)params.set("sectionId",form.sectionId);
    if(sessionName)params.set("session",sessionName);
    const base=(pathname||"").replace(/\/(generate|challans)\/?$/,"/collection")||"/finance/collection";
    router.push(`${base}?${params.toString()}`);
  }
  const controlClass =
    "h-10 w-full min-w-0 rounded-lg border border-neutral-300 bg-white px-3 font-sans text-sm font-normal text-neutral-900 transition-colors hover:border-neutral-400 focus-visible:border-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 disabled:bg-neutral-50 disabled:text-neutral-500 motion-reduce:transition-none";

  return (
    <main className="space-y-5 font-sans">
      {bulkOpen && (
        <BulkImportModal
          entity="feeChallans"
          onClose={() => setBulkOpen(false)}
          onImported={() => {}}
        />
      )}
      <header className="relative flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-xl border border-neutral-200 bg-white px-5 py-4 shadow-sm">
        <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-red-600" />
        <div className="pl-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-red-600">
            Finance · Fee collection
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-neutral-900">Fee invoices</h1>
          <p className="mt-1 text-sm text-neutral-500">
            Generate monthly fee invoices and print them for students
          </p>
        </div>
        <button
          type="button"
          onClick={() => setBulkOpen(true)}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-neutral-300 bg-white px-3.5 text-sm font-medium text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none"
        >
          <FileSpreadsheet size={16} className="text-emerald-600" aria-hidden="true" />
          Bulk upload invoices
        </button>
      </header>

      <div
        role="tablist"
        aria-label="Fee challan workspaces"
        className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-neutral-100 p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "generated"}
          onClick={() => setActiveTab("generated")}
          className={`rounded-md px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none ${
            activeTab === "generated"
              ? "bg-red-600 text-white shadow-xs"
              : "text-neutral-600 hover:bg-white/60 hover:text-neutral-900"
          }`}
        >
          Fee invoices
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "generate"}
          onClick={() => setActiveTab("generate")}
          className={`rounded-md px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none ${
            activeTab === "generate"
              ? "bg-red-600 text-white shadow-xs"
              : "text-neutral-600 hover:bg-white/60 hover:text-neutral-900"
          }`}
        >
          Generate monthly fees
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "session-start"}
          onClick={() => setActiveTab("session-start")}
          className={`rounded-md px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none ${
            activeTab === "session-start"
              ? "bg-red-600 text-white shadow-xs"
              : "text-neutral-600 hover:bg-white/60 hover:text-neutral-900"
          }`}
        >
          Session-start vouchers
        </button>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          {error}
        </p>
      )}
      {notice && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900"
        >
          <span>{notice}</span>
          {generatedViewAction && (
            <span className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={viewNewlyGenerated}
                className="rounded-lg border border-emerald-700 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-900 transition-colors hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600/20 motion-reduce:transition-none"
              >
                View Fee invoices
              </button>
              <button
                type="button"
                onClick={viewInCollectFees}
                className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600/30 motion-reduce:transition-none"
              >
                View in Collect fees
              </button>
            </span>
          )}
        </div>
      )}

      {activeTab === "session-start" && <SessionStartVouchers />}

      {activeTab === "generated" && (
        <div className="space-y-4">
          {/* Filters Card */}
          <section
            aria-label="Search and filters"
            className="space-y-4 rounded-xl border border-neutral-200 bg-white p-4 shadow-xs sm:p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-neutral-900">Saved invoices</h2>
                <p className="mt-0.5 text-xs text-neutral-500">
                  Historical records are loaded from your school’s database. Reprinting does not generate new financial obligations.
                </p>
              </div>
              <span className="text-xs text-neutral-500">
                {directoryTotal.toLocaleString()} records
              </span>
            </div>

            <div className="space-y-3">
              <label className="block w-full">
                <span className="mb-1 block text-xs font-medium text-neutral-600">
                  Search invoices
                </span>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={directoryFilters.search}
                    onChange={(e) => changeDirectoryFilter("search", e.target.value)}
                    placeholder="Search by roll number, student name, student ID, father name, or invoice number"
                    className={`${controlClass} pl-9`}
                  />
                </div>
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
                <label className="block min-w-0">
                  <span className="mb-1 block truncate text-xs font-medium text-neutral-600">
                    Academic session
                  </span>
                  <div className="relative">
                    <select
                      value={directoryFilters.academicSession}
                      onChange={(e) => changeDirectoryFilter("academicSession", e.target.value)}
                      className={`${controlClass} appearance-none truncate pr-8`}
                    >
                      <option value="ALL">All sessions</option>
                      {(options.sessions || []).map((item: any) => (
                        <option value={item.name} key={item._id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
                      aria-hidden="true"
                    />
                  </div>
                </label>

                <div className="min-w-0">
                  <label className="block">
                    <span className="mb-1 block truncate text-xs font-medium text-neutral-600">
                      Fee month
                    </span>
                    <div className="flex min-w-0 items-center gap-1.5">
                      <input
                        type="month"
                        value={directoryFilters.month === "ALL" ? "" : directoryFilters.month}
                        onChange={(e) => changeDirectoryFilter("month", e.target.value || "ALL")}
                        className={`${controlClass} flex-1 px-2.5`}
                      />
                      <button
                        type="button"
                        onClick={() => changeDirectoryFilter("month", "ALL")}
                        className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg border border-neutral-300 bg-white px-2.5 text-xs font-medium text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none"
                      >
                        All Months
                      </button>
                    </div>
                  </label>
                </div>

                <label className="block min-w-0">
                  <span className="mb-1 block truncate text-xs font-medium text-neutral-600">
                    Class category
                  </span>
                  <div className="relative">
                    <select
                      value={directoryFilters.classCategoryId}
                      onChange={(e) => {
                        setDirectoryFilters((current) => ({
                          ...current,
                          classCategoryId: e.target.value,
                          classId: "ALL",
                          sectionId: "ALL",
                        }));
                        setDirectoryPage(0);
                        setSelectedGenerated([]);
                      }}
                      className={`${controlClass} appearance-none truncate pr-8`}
                    >
                      <option value="ALL">All categories</option>
                      {categoryOptions
                        .filter((item: any) => item.id !== "ALL")
                        .map((item: any) => (
                          <option key={item.id} value={item.id}>
                            {categoryNameCounts.get(item.name)! > 1
                              ? `${item.name} · ${item.id.slice(-4)}`
                              : item.name}
                          </option>
                        ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
                      aria-hidden="true"
                    />
                  </div>
                </label>

                <label className="block min-w-0">
                  <span className="mb-1 block truncate text-xs font-medium text-neutral-600">
                    Class
                  </span>
                  <div className="relative">
                    <select
                      value={directoryFilters.classId}
                      onChange={(e) => {
                        setDirectoryFilters((current) => ({
                          ...current,
                          classId: e.target.value,
                          sectionId: "ALL",
                        }));
                        setDirectoryPage(0);
                        setSelectedGenerated([]);
                      }}
                      className={`${controlClass} appearance-none truncate pr-8`}
                    >
                      <option value="ALL">All classes</option>
                      {generatedClassOptions.map((item: any) => (
                        <option value={item.id} key={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
                      aria-hidden="true"
                    />
                  </div>
                </label>

                <label className="block min-w-0">
                  <span className="mb-1 block truncate text-xs font-medium text-neutral-600">
                    Section
                  </span>
                  <div className="relative">
                    <select
                      value={directoryFilters.sectionId}
                      onChange={(e) => changeDirectoryFilter("sectionId", e.target.value)}
                      className={`${controlClass} appearance-none truncate pr-8`}
                    >
                      <option value="ALL">All sections</option>
                      {sectionOptions.map((item: any) => (
                        <option value={item.value} key={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
                      aria-hidden="true"
                    />
                  </div>
                </label>

                <label className="block min-w-0">
                  <span className="mb-1 block truncate text-xs font-medium text-neutral-600">
                    Payment status
                  </span>
                  <div className="relative">
                    <select
                      value={directoryFilters.status}
                      onChange={(e) => changeDirectoryFilter("status", e.target.value)}
                      className={`${controlClass} appearance-none truncate pr-8`}
                    >
                      {[
                        ["ALL", "All statuses"],
                        ["PAID", "Paid"],
                        ["UNPAID", "Unpaid"],
                        ["PARTIALLY_PAID", "Partially paid"],
                        ["OVERDUE", "Overdue"],
                        ["FREE_ZERO_PAYABLE", "Free / zero payable"],
                        ["CANCELLED", "Cancelled"],
                      ].map(([value, label]) => (
                        <option value={value} key={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
                      aria-hidden="true"
                    />
                  </div>
                </label>
              </div>
            </div>

            {/* Action Toolbar */}
            <div className="flex flex-wrap items-center gap-2 border-t border-neutral-200 pt-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={directoryLoading || !directoryRows.length}
                  onClick={() =>
                    setSelectedGenerated((current) =>
                      Array.from(new Set([...current, ...directoryRows.map((row) => String(row._id))])),
                    )
                  }
                  className="inline-flex h-9 items-center justify-center rounded-lg border border-neutral-300 bg-white px-3 text-sm font-medium text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 disabled:opacity-50 motion-reduce:transition-none"
                >
                  Select this page
                </button>
                <button
                  type="button"
                  disabled={directoryLoading || !directoryTotal}
                  onClick={() => void selectAllMatchingGenerated()}
                  className="inline-flex h-9 items-center justify-center rounded-lg border border-neutral-300 bg-white px-3 text-sm font-medium text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 disabled:opacity-50 motion-reduce:transition-none"
                >
                  Select all matching filters ({directoryTotal})
                </button>
                <button
                  type="button"
                  disabled={directoryLoading || !selectedGenerated.length}
                  onClick={() => setSelectedGenerated([])}
                  className="inline-flex h-9 items-center justify-center rounded-lg px-3 text-sm font-medium text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 disabled:opacity-50 motion-reduce:transition-none"
                >
                  Clear selection
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label="Copies per page"
                  className="inline-flex items-center rounded-lg border border-neutral-200 bg-neutral-100 p-0.5"
                >
                  <button
                    type="button"
                    aria-pressed={copiesPerPage === 2}
                    onClick={() => updateCopiesPerPage(2)}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none ${
                      copiesPerPage === 2
                        ? "bg-red-600 text-white shadow-xs"
                        : "text-neutral-600 hover:text-neutral-900"
                    }`}
                  >
                    2 copies (School + Student)
                  </button>
                  <button
                    type="button"
                    aria-pressed={copiesPerPage === 3}
                    onClick={() => updateCopiesPerPage(3)}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none ${
                      copiesPerPage === 3
                        ? "bg-red-600 text-white shadow-xs"
                        : "text-neutral-600 hover:text-neutral-900"
                    }`}
                  >
                    3 copies (School + Student + Bank)
                  </button>
                </div>
                <button
                  type="button"
                  disabled={busy || !selectedGenerated.length}
                  onClick={() => void printGeneratedSelection()}
                  className="inline-flex h-9 items-center gap-2 rounded-lg bg-red-600 px-3.5 text-sm font-semibold text-white transition-colors hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/30 disabled:opacity-50 motion-reduce:transition-none"
                >
                  <Printer size={15} aria-hidden="true" />
                  Print {selectedGenerated.length} selected
                </button>
                <button
                  type="button"
                  disabled={busy || !selectedGenerated.length}
                  onClick={() => void downloadGeneratedSelection()}
                  className="inline-flex h-9 items-center gap-2 rounded-lg border border-neutral-300 bg-white px-3.5 text-sm font-medium text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 disabled:opacity-50 motion-reduce:transition-none"
                >
                  <Download size={15} aria-hidden="true" />
                  Download selected PDF
                </button>
              </div>

              <span className="ml-auto text-xs font-medium text-neutral-500">
                Selected: {selectedGenerated.length}
              </span>
            </div>
          </section>

          {/* Challans Table */}
          <div className="rounded-xl border border-neutral-200 bg-white shadow-xs print:border-0 print:shadow-none">
            <div
              role="region"
              aria-label="Generated fee challans"
              tabIndex={0}
              className="overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 print:overflow-visible"
            >
              <table className="w-full border-collapse text-left font-sans text-sm">
                <thead className="border-b border-neutral-200 bg-neutral-50">
                  <tr>
                    <th className="w-10 px-3 py-3 align-middle">
                      <input
                        className="h-4 w-4 rounded border-neutral-300 accent-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20"
                        aria-label="Select all invoices on this page"
                        type="checkbox"
                        checked={
                          directoryRows.length > 0 &&
                          directoryRows.every((row) => selectedGenerated.includes(String(row._id)))
                        }
                        onChange={(e) =>
                          setSelectedGenerated((current) =>
                            e.target.checked
                              ? Array.from(
                                  new Set([...current, ...directoryRows.map((row) => String(row._id))]),
                                )
                              : current.filter(
                                  (id) => !directoryRows.some((row) => String(row._id) === id),
                                ),
                          )
                        }
                      />
                    </th>
                    <th className="whitespace-nowrap px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                      Challan number
                    </th>
                    <th className="whitespace-nowrap px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                      Roll number
                    </th>
                    <th className="whitespace-nowrap px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                      Student
                    </th>
                    <th className="whitespace-nowrap px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                      Class / section
                    </th>
                    <th className="whitespace-nowrap px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                      Fee month
                    </th>
                    <th className="whitespace-nowrap px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                      Payable PKR
                    </th>
                    <th className="whitespace-nowrap px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                      Paid PKR
                    </th>
                    <th className="whitespace-nowrap px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                      Remaining PKR
                    </th>
                    <th className="whitespace-nowrap px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                      Status
                    </th>
                    <th className="whitespace-nowrap px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200">
                  {directoryLoading ? (
                    Array.from({ length: 6 }).map((_, index) => (
                      <tr key={index} className="bg-white">
                        <td className="px-3 py-3.5">
                          <span className="block h-4 w-4 animate-pulse rounded bg-neutral-200" />
                        </td>
                        <td className="px-3 py-3.5">
                          <span className="block h-4 w-28 animate-pulse rounded bg-neutral-200" />
                        </td>
                        <td className="px-3 py-3.5">
                          <span className="block h-4 w-12 animate-pulse rounded bg-neutral-200" />
                        </td>
                        <td className="px-3 py-3.5">
                          <div className="space-y-1.5">
                            <span className="block h-4 w-32 animate-pulse rounded bg-neutral-200" />
                            <span className="block h-3 w-40 animate-pulse rounded bg-neutral-100" />
                          </div>
                        </td>
                        <td className="px-3 py-3.5">
                          <div className="space-y-1.5">
                            <span className="block h-5 w-16 animate-pulse rounded bg-neutral-200" />
                            <span className="block h-3 w-20 animate-pulse rounded bg-neutral-100" />
                          </div>
                        </td>
                        {Array.from({ length: 5 }).map((__, cellIndex) => (
                          <td key={cellIndex} className="px-3 py-3.5">
                            <span className="ml-auto block h-4 w-20 animate-pulse rounded bg-neutral-200" />
                          </td>
                        ))}
                        <td className="px-3 py-3.5">
                          <span className="ml-auto block h-8 w-44 animate-pulse rounded-lg bg-neutral-200" />
                        </td>
                      </tr>
                    ))
                  ) : directoryRows.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="px-6 py-12 text-center">
                        <div className="mx-auto flex max-w-sm flex-col items-center gap-2">
                          <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-neutral-100 text-neutral-400">
                            <ReceiptText className="h-5 w-5" aria-hidden="true" />
                          </span>
                          <p className="text-sm font-medium text-neutral-900">
                            No invoices match these filters.
                          </p>
                          <p className="text-xs text-neutral-500">
                            Try adjusting the search term, fee month, or academic filters above.
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    directoryRows.map((row) => {
                      const rawStatus = String(row.directoryStatus || row.status || "");
                      const studentMeta = `${row.studentIdLabel || row.admissionNumber || "—"} · Father: ${row.fatherName || "—"}`;
                      return (
                        <tr
                          key={row._id}
                          className="bg-white transition-colors hover:bg-neutral-50 motion-reduce:transition-none"
                        >
                          <td className="px-3 py-3 align-middle">
                            <input
                              className="h-4 w-4 rounded border-neutral-300 accent-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20"
                              aria-label={`Select challan ${row.challanNumber}`}
                              type="checkbox"
                              checked={selectedGenerated.includes(String(row._id))}
                              onChange={(e) =>
                                setSelectedGenerated((current) =>
                                  e.target.checked
                                    ? [...current, String(row._id)]
                                    : current.filter((id) => id !== String(row._id)),
                                )
                              }
                            />
                          </td>
                          <td className="max-w-[180px] px-3 py-3 align-middle">
                            <span
                              className="block truncate font-mono text-xs font-medium text-neutral-800"
                              title={row.challanNumber}
                            >
                              {row.challanNumber}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 align-middle text-sm text-neutral-700">
                            {row.rollNumber || "—"}
                          </td>
                          <td className="max-w-[260px] px-3 py-3 align-middle">
                            <div
                              className="truncate text-sm font-semibold text-neutral-900"
                              title={row.studentName}
                            >
                              {row.studentName}
                            </div>
                            <div
                              className="mt-0.5 truncate text-xs text-neutral-500"
                              title={studentMeta}
                            >
                              {studentMeta}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 align-middle">
                            <span className="inline-flex rounded bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-700">
                              {row.className}
                              {row.sectionName ? ` · ${row.sectionName}` : ""}
                            </span>
                            <div className="mt-1 text-xs text-neutral-500">
                              {row.academicSession || "—"}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 align-middle text-sm text-neutral-700">
                            {formatFeeMonthDisplay(row.month)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 text-right align-middle text-sm font-medium tabular-nums text-neutral-800">
                            PKR {Number(row.payableAmountPKR || 0).toLocaleString("en-PK", { minimumFractionDigits: 2 })}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 text-right align-middle text-sm font-semibold tabular-nums text-emerald-700">
                            PKR {Number(row.paidAmountPKR || 0).toLocaleString("en-PK", { minimumFractionDigits: 2 })}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 text-right align-middle text-sm font-semibold tabular-nums text-red-600">
                            PKR {Number(row.remainingAmountPKR || 0).toLocaleString("en-PK", { minimumFractionDigits: 2 })}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 align-middle">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${challanStatusBadgeClass(rawStatus)}`}
                            >
                              {formatChallanStatusLabel(rawStatus)}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 text-right align-middle">
                            <div className="inline-flex flex-nowrap items-center justify-end gap-1.5">
                              <button
                                type="button"
                                title="View invoice"
                                aria-label={`View challan ${row.challanNumber}`}
                                disabled={busy}
                                onClick={() => void viewGeneratedRow(row)}
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-neutral-300 bg-white px-2.5 text-xs font-medium text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 disabled:opacity-50 motion-reduce:transition-none"
                              >
                                <Eye size={14} aria-hidden="true" />
                                View
                              </button>
                              <button
                                type="button"
                                title="Print invoice"
                                aria-label={`Print challan ${row.challanNumber}`}
                                disabled={busy}
                                onClick={() => void printGeneratedRow(row)}
                                className="inline-flex h-8 items-center gap-1 rounded-lg bg-red-600 px-2.5 text-xs font-semibold text-white transition-colors hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/30 disabled:opacity-50 motion-reduce:transition-none"
                              >
                                <Printer size={14} aria-hidden="true" />
                                Print
                              </button>
                              <button
                                type="button"
                                title="Download invoice PDF"
                                aria-label={`Download challan ${row.challanNumber}`}
                                disabled={busy}
                                onClick={() => void downloadGeneratedChallan(row)}
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-neutral-300 bg-white px-2.5 text-xs font-medium text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 disabled:opacity-50 motion-reduce:transition-none"
                              >
                                <Download size={14} aria-hidden="true" />
                                Download
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-neutral-500">
              Page {directoryPage + 1} of {Math.max(1, Math.ceil(directoryTotal / 50))}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={directoryPage === 0 || directoryLoading}
                onClick={() => setDirectoryPage((page) => Math.max(0, page - 1))}
                className="inline-flex h-9 items-center justify-center rounded-lg border border-neutral-300 bg-white px-3 text-sm font-medium text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 disabled:opacity-40 motion-reduce:transition-none"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={(directoryPage + 1) * 50 >= directoryTotal || directoryLoading}
                onClick={() => setDirectoryPage((page) => page + 1)}
                className="inline-flex h-9 items-center justify-center rounded-lg border border-neutral-300 bg-white px-3 text-sm font-medium text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 disabled:opacity-40 motion-reduce:transition-none"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {renderFailures.length > 0 && (
        <section
          aria-label="Challans needing another layout"
          className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">
              {copiesPerPage === 3
                ? "Some invoices do not fit in 3 copies. Switch to 2 copies for these."
                : "Some invoices need a larger print cell"}
            </h2>
            {copiesPerPage === 3 && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void retryAllWithTwoCopies()}
                className="inline-flex h-8 items-center justify-center rounded-lg bg-red-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/30 disabled:opacity-50 motion-reduce:transition-none"
              >
                Switch to 2 copies &amp; retry
              </button>
            )}
          </div>
          <p>
            The valid records remain available in the PDF. Retry an affected challan using one copy per A4 page; this is a preview-only layout and does not change saved templates.
          </p>
          {renderFailures.map((failure: any) => (
            <div
              key={failure.challanId}
              className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-200 pt-2"
            >
              <span>
                {failure.challanNumber} · {failure.field}
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={() => void retryWithSuggestedLayout(failure)}
                className="rounded-lg border border-amber-700 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 transition-colors hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600/20 disabled:opacity-50 motion-reduce:transition-none"
              >
                Retry on one copy per page
              </button>
            </div>
          ))}
        </section>
      )}

      {activeTab === "generate" && (
        <section className="space-y-5 rounded-xl border border-neutral-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="border-b border-neutral-200 pb-4">
            <h2 className="text-base font-semibold text-neutral-900">
              1 · Who should get fees this month?
            </h2>
            <p className="mt-1 text-sm text-neutral-500">
              Pick the class (or the whole school) and month, then choose which students to bill.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              ["academicSessionId", "Academic session", options.sessions],
              ["classId", "Class", options.classes],
              [
                "sectionId",
                "Section",
                options.sections.filter((s: any) => s.classId === form.classId),
              ],
            ].map(([k, label, list]: any) => (
              <label key={k} className="block min-w-0">
                <span className="mb-1 block text-xs font-medium text-neutral-600">{label}</span>
                <div className="relative">
                  <select
                    disabled={busy || (k === "sectionId" && form.classId === "ALL")}
                    value={(form as any)[k]}
                    onChange={(e) => change(k, e.target.value)}
                    className={`${controlClass} appearance-none truncate pr-8`}
                  >
                    <option value="">
                      {k === "sectionId" ? "All sections" : "Choose " + label}
                    </option>
                    {k === "classId" && <option value="ALL">Entire school · all classes</option>}
                    {list.map((r: any) => (
                      <option key={r._id} value={r._id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
                    aria-hidden="true"
                  />
                </div>
              </label>
            ))}
            <label className="block min-w-0">
              <span className="mb-1 block text-xs font-medium text-neutral-600">Fee month</span>
              <input
                type="month"
                disabled={busy}
                value={form.month}
                onChange={(e) => change("month", e.target.value)}
                className={controlClass}
              />
            </label>
          </div>
          <button
            type="button"
            disabled={busy || !form.classId || !form.academicSessionId}
            onClick={() => void load()}
            className="inline-flex h-10 items-center justify-center rounded-lg border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 disabled:opacity-50 motion-reduce:transition-none"
          >
            Load students
          </button>
        {progress && (
          <p role="status" className="text-sm">
            {progress}
          </p>
        )}
        {!!rows.length && (
          <>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <PhotoRecordPicker
                records={rows}
                value={student}
                onChange={setStudent}
              />
              <p className="self-center text-xs text-zinc-600 sm:col-span-2 xl:col-span-3">
                Due dates, discounts, concessions, and late fine rules are taken from each student’s assigned fee structure for the selected fee month.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              {canGenerate && (
                <button
                  disabled={busy || !student}
                  onClick={() => void generate(true)}
                  className="rounded border px-3 py-2 text-sm disabled:opacity-50"
                >
                  Generate for this student
                </button>
              )}
              <button
                disabled={busy || !student}
                onClick={() => prepare(true)}
                className="rounded border px-3 py-2 text-sm disabled:opacity-50"
              >
                Preview individual challan
              </button>
              <button
                disabled={busy}
                onClick={() => setChecked(v=>Array.from(new Set([...v,...visibleRows.map(s=>s._id)])))}
                className="text-sm underline"
              >
                Select visible
              </button>
              <button
                disabled={busy}
                onClick={() => setChecked([])}
                className="text-sm underline"
              >
                Clear selection
              </button>
            </div>
            <RecordFilters search={search} onSearch={setSearch} placeholder="Search student, admission or roll number" count={visibleRows.length} total={rows.length} onReset={()=>setSearch("")}/>
            <div className="max-h-80 overflow-auto rounded-lg border">
              {visibleRows.map((s) => (
                <label
                  key={s._id}
                  className="flex items-center gap-3 border-b p-3 text-sm"
                >
                  <input
                    type="checkbox"
                    disabled={busy}
                    checked={checked.includes(s._id)}
                    onChange={(e) =>
                      setChecked((v) =>
                        e.target.checked
                          ? [...v, s._id]
                          : v.filter((id) => id !== s._id),
                      )
                    }
                  />
                  <StudentAvatar student={s} />
                  <span className="flex-1">
                    {s.name}
                    <small className="block text-zinc-500">
                      {s.admissionNumber || s.studentId} · {s.className} /{" "}
                      {s.sectionName}
                    </small>
                  </span>
                  <span className="text-xs">
                    {bills.some((b) => String(b.studentId) === s._id)
                      ? "Invoice ready"
                      : "Not billed"}
                  </span>
                </label>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {canGenerate && (
                <button
                  disabled={busy || !checked.length}
                  onClick={() => void generate()}
                  className="inline-flex h-9 items-center justify-center rounded-lg border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 disabled:opacity-50 motion-reduce:transition-none"
                >
                  Generate fees for selected ({checked.length})
                </button>
              )}
              <div
                role="group"
                aria-label="Copies per page"
                className="inline-flex items-center rounded-lg border border-neutral-200 bg-neutral-100 p-0.5"
              >
                <button
                  type="button"
                  aria-pressed={copiesPerPage === 2}
                  onClick={() => updateCopiesPerPage(2)}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none ${
                    copiesPerPage === 2
                      ? "bg-red-600 text-white shadow-xs"
                      : "text-neutral-600 hover:text-neutral-900"
                  }`}
                >
                  2 copies (School + Student)
                </button>
                <button
                  type="button"
                  aria-pressed={copiesPerPage === 3}
                  onClick={() => updateCopiesPerPage(3)}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none ${
                    copiesPerPage === 3
                      ? "bg-red-600 text-white shadow-xs"
                      : "text-neutral-600 hover:text-neutral-900"
                  }`}
                >
                  3 copies (School + Student + Bank)
                </button>
              </div>
              <button
                disabled={busy || !checked.length}
                onClick={() => prepare()}
                className="inline-flex h-9 items-center justify-center rounded-lg bg-red-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/30 disabled:opacity-50 motion-reduce:transition-none"
              >
                Print invoices ({checked.length} students)
              </button>
            </div>
          </>
        )}
      </section>
      )}
      {!!documents.length && (
        <section className="space-y-3 rounded-xl border border-neutral-200 bg-white p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 pb-3">
            <strong className="text-sm font-semibold text-neutral-900">
              {documents.length} challan record(s) rendered{copyLabels.length ? ` · ${documents.length * copyLabels.length} selected copies` : ""}
            </strong>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy || !pdfReady}
                onClick={() => void print()}
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-red-600 px-3.5 text-sm font-semibold text-white transition-colors hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/30 disabled:opacity-50 motion-reduce:transition-none"
              >
                <Printer size={15} aria-hidden="true" />
                {pdfReady ? "Print invoices" : "Loading PDF…"}
              </button>
              {pdfUrl && (
                <a
                  className="inline-flex h-9 items-center gap-2 rounded-lg border border-neutral-300 bg-white px-3.5 text-sm font-medium text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none"
                  href={pdfUrl}
                  download="fee-invoices.pdf"
                >
                  <Download size={15} aria-hidden="true" />
                  Download PDF
                </a>
              )}
            </div>
          </div>
          <iframe
            ref={challanPreviewRoot}
            title="Fee invoice PDF preview"
            src={pdfUrl}
            onLoad={() => {
              setPdfReady(true);
              if (printAfterLoad) {
                setPrintAfterLoad(false);
                setTimeout(() => {
                  challanPreviewRoot.current?.contentWindow?.focus();
                  challanPreviewRoot.current?.contentWindow?.print();
                }, 250);
              }
            }}
            className="h-[75vh] w-full rounded-lg border border-neutral-200 bg-neutral-100"
          />
        </section>
      )}
    </main>
  );
}
