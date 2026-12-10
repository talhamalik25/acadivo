"use client";

import { matchesRecordSearch } from "@/components/RecordFilters";
import { useRecordRefresh } from "@/lib/use-record-refresh";
import { invoiceTotals } from "@/lib/fee-math";
import { StudentAvatar } from "@/components/StudentAvatar";

import { Presence } from "@/components/Motion";
import { confirmAction, requestReason } from "@/components/ConfirmationHost";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BadgeDollarSign,
  CheckCircle2,
  ChevronDown,
  CircleDollarSign,
  Clock3,
  Coins,
  ListChecks,
  Printer,
  ReceiptText,
  Search,
  TriangleAlert,
  X,
} from "lucide-react";
import { financeApi } from "@/lib/financeApi";
import { schoolAdminApi } from "@/lib/schoolAdminApi";
import { feeMonthFromRecord, feeMonthLabel } from "@/lib/fee-math";
import FinancialDocumentPreview from "@/components/FinancialDocumentPreview";
import ReceiptSlipDialog from "@/components/ReceiptSlipDialog";
import {
  shouldPrintReceiptSlip,
  ReceiptSlipSettings,
} from "@/lib/challan-template";
import { useAuth } from "@/lib/auth-context";
import { allocateOldestFirst, calculateFeeAllocation } from "@/lib/fee-collection-math";
import { filterOptionsByParent, normalizeFilterOptions, validFilterValue } from "@/lib/record-filter-options";

interface ChallanRecord {
  id: string;
  challanNo: string;
  studentName: string;
  studentId: string;
  rollNo: string;
  admissionNo: string;
  fatherName?: string;
  className: string;
  feeStructureTitle?: string;
  classCategoryName?: string;
  classId?: string;
  classCategoryId?: string;
  sectionId?: string;
  academicSessionId?: string;
  sectionName?: string;
  academicSession?: string;
  month: string;
  monthKey?: string;
  dueDate: string;
  previousBalance: number;
  currentCharges: number;
  discount: number;
  lateFee: number;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  status: "PAID" | "PENDING" | "PARTIAL" | "PARTIALLY_PAID" | "UNPAID" | "OVERDUE" | "ZERO_BALANCE" | "VOIDED" | "NO_FEE_GENERATED" | "FREE_ZERO_PAYABLE";
}
const formatPKR = (value: number) => Number(value || 0).toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const STATUS_CHIP_LABELS: Record<string, string> = {
  ALL: "All",
  PAID: "Paid",
  UNPAID: "Unpaid",
  PARTIALLY_PAID: "Partially paid",
  OVERDUE: "Overdue",
  NO_FEE_GENERATED: "No fee generated",
  FREE_ZERO_PAYABLE: "Free / zero payable",
};

const formatStatusChipLabel = (status: string) =>
  STATUS_CHIP_LABELS[status] ||
  status.charAt(0).toUpperCase() + status.slice(1).toLowerCase().replace(/_/g, " ");

export function FinanceCollectionWorkspace() {
  const { user } = useAuth();
  const canAdjustFees = Boolean(user?.permissions?.includes("fees.update"));
  const requestId = useRef("");
  const [search, setSearch] = useState("");
  const [filterClass,setFilterClass]=useState(""),[filterMonth,setFilterMonth]=useState(()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Karachi"}).format(new Date()).slice(0,7)),[filterSection,setFilterSection]=useState(""),[filterCategory,setFilterCategory]=useState(""),[filterSession,setFilterSession]=useState("");
  const [filterOptions,setFilterOptions]=useState<any>({classes:[],sections:[],categories:[],sessions:[]});
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [notice, setNotice] = useState<string | null>(null);
  const [challans, setChallans] = useState<ChallanRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [receipt, setReceipt] = useState<any>(null);
  const [openingReceipt, setOpeningReceipt] = useState(false);
  const [slipSettings, setSlipSettings] = useState<ReceiptSlipSettings | null>(null);
  const [printSlip, setPrintSlip] = useState(true);
  const [successReceipt, setSuccessReceipt] = useState<any>(null);
  const [successAutoPrint, setSuccessAutoPrint] = useState(true);
  const [ledger, setLedger] = useState<any>(null);
  const [openingLedger, setOpeningLedger] = useState(false);

  const loadChallans = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const selectedSession:any = filterOptions.sessions.find((row:any)=>String(row._id)===filterSession) || filterOptions.sessions.find((row:any)=>row.isCurrent || row.isActive || row.status==="ACTIVE");
      if(selectedSession?._id){
        const allStudents:any[]=[]; let skip=0;
        while(true){const response=await financeApi.getCollectionDirectory({month:filterMonth,academicSessionId:String(selectedSession._id),...(filterCategory?{classCategoryId:filterCategory}:{}),...(filterClass?{classId:filterClass}:{}),...(filterSection?{sectionId:filterSection}:{}),...(statusFilter!=="ALL"?{status:statusFilter}:{}),...(search.trim()?{search:search.trim()}:{}),skip,limit:200}); const page=response.data?.students||[];allStudents.push(...page);if(!response.data?.next)break;skip=response.data.next;}
        setChallans(allStudents.map((item:any)=>{const classId=String(item.classId?._id||item.classId||"");const klass=filterOptions.classes.find((row:any)=>String(row._id)===classId);return{id:String(item.challanIds?.[0]||item._id),studentId:String(item._id),challanNo:item.challanNumber||"—",studentName:item.name,fatherName:item.fatherName||"",rollNo:item.rollNumber||"",admissionNo:item.admissionNumber||item.studentId||"",className:item.className||"",classId,classCategoryName:item.classCategoryName||klass?.classCategoryName,classCategoryId:String(item.classCategoryId?._id||item.classCategoryId||klass?.classCategoryId||""),sectionName:item.sectionName,sectionId:String(item.sectionId?._id||item.sectionId||""),academicSession:item.academicSession,academicSessionId:String(item.academicSessionId?._id||item.academicSessionId||""),month:feeMonthLabel(item.month),monthKey:item.month,dueDate:item.dueDate||"",previousBalance:Number(item.previousBalance||0),currentCharges:Number(item.currentCharges||0),discount:Number(item.discount||0),lateFee:Number(item.lateFee||0),totalAmount:Number(item.totalPayablePKR||0),paidAmount:Number(item.paidAmountPKR||0),remainingAmount:Number(item.remainingAmountPKR||0),status:item.paymentStatus} as ChallanRecord;}));
        return;
      }
      const allRows: any[] = [];
      let skip = 0;
      while (true) {
        const response = await financeApi.getChallans({ limit: 1000, skip });
        const page = response.data || [];
        allRows.push(...page);
        if (page.length < 1000) break;
        skip += page.length;
      }
      setChallans(
        allRows.map((item: any) => ({
          id: String(item._id),
          studentId: String(item.studentId?._id || item.studentId),
          challanNo: item.challanNumber,
          studentName: item.studentName,
          rollNo: item.rollNumber,
          admissionNo: item.admissionNumber || "",
          className: item.className,
          classId: String(item.classId?._id || item.classId || ""),
          feeStructureTitle: item.feeStructureTitle,
          classCategoryName: item.classCategoryName || filterOptions.classes.find((row:any)=>String(row._id)===String(item.classId?._id||item.classId))?.classCategoryName,
          classCategoryId: String(item.classCategoryId?._id || item.classCategoryId || filterOptions.classes.find((row:any)=>String(row._id)===String(item.classId?._id||item.classId))?.classCategoryId || ""),
          sectionName: item.sectionName,
          sectionId: String(item.sectionId?._id || item.sectionId || ""),
          academicSession: item.academicSession,
          month: feeMonthFromRecord(item.month, item.dueDate) ? feeMonthLabel(feeMonthFromRecord(item.month, item.dueDate)!) : typeof item.month === "string" && /^[A-Za-z]+$/.test(item.month.trim()) ? `${item.month.trim()} (year unavailable)` : "Unrecognized billing month",
          monthKey: feeMonthFromRecord(item.month, item.dueDate),
          dueDate: item.dueDate,
          previousBalance: item.previousBalance || 0,
          currentCharges: ["admissionFee", "tuitionFee", "examFee", "transportFee", "libraryFee", "computerFee", "otherCharges"].reduce((sum: number, key) => sum + Number(item.feeBreakdown?.[key] || 0), 0) + (Array.isArray(item.feeBreakdown?.customCharges) ? item.feeBreakdown.customCharges.reduce((sum: number, charge: any) => sum + Number(charge.amount || 0), 0) : 0),
          discount:
            Number(item.feeBreakdown?.discount || 0) +
            Number(item.feeBreakdown?.scholarship || 0),
          lateFee: item.feeBreakdown?.lateFeeFine || 0,
          totalAmount: item.totalAmountPKR,
          paidAmount: item.paidAmountPKR,
          remainingAmount: item.currentPayablePKR ?? item.remainingAmountPKR,
          status: ["PAID", "VOIDED"].includes(item.status) ? item.status : (item.currentPayablePKR ?? item.remainingAmountPKR) <= 0 ? "ZERO_BALANCE" : item.paidAmountPKR > 0 ? "PARTIAL" : new Date(item.dueDate).getTime() < new Date(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date()) + "T00:00:00").getTime() ? "OVERDUE" : item.status,
        })),
      );
    } catch (error: any) {
      setLoadError(error?.message || "Unable to load fee challans.");
      setChallans([]);
    } finally {
      setLoading(false);
    }
  }, [filterMonth,filterSession,filterCategory,filterClass,filterSection,filterOptions,search,statusFilter]);
  useEffect(() => {
    void loadChallans();
  }, [loadChallans]);

  useEffect(() => {
    let live = true;
    Promise.allSettled([
      schoolAdminApi.getClasses(), schoolAdminApi.getClassCategories({ status: "ACTIVE" }), schoolAdminApi.getAcademicSessions(), schoolAdminApi.getSections(),
    ]).then(([classes, categories, sessions, sections]) => {
      if (!live) return;
      setFilterOptions({
        classes: classes.status === "fulfilled" ? classes.value.data || [] : [],
        categories: categories.status === "fulfilled" ? categories.value.data || [] : [],
        sessions: sessions.status === "fulfilled" ? sessions.value.data || [] : [],
        sections: sections.status === "fulfilled" ? sections.value.data || [] : [],
      });
      const availableSessions=sessions.status === "fulfilled" ? sessions.value.data || [] : [];
      const defaultSession=availableSessions.find((row:any)=>row.isCurrent||row.isActive||row.status==="ACTIVE")||availableSessions[0];
      if(defaultSession) setFilterSession((current:string)=>current||String(defaultSession._id));
    });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    let live = true;
    financeApi
      .getReceiptSlipSettings()
      .then((response) => {
        if (!live) return;
        const settings = response?.data?.settings;
        if (!settings) return;
        setSlipSettings(settings);
        setPrintSlip(settings.behavior !== "NEVER");
      })
      .catch(() => {
        /* fall back to the built-in default (ask, print) if settings cannot load */
      });
    return () => {
      live = false;
    };
  }, []);

  const eligibleSectionOptions = useMemo(() => filterOptionsByParent(filterOptions.sections, filterClass).filter((section:any) => {
    if (filterCategory) {
      const categoryClasses = filterOptions.classes.filter((item:any) => String(item.classCategoryId) === filterCategory).map((item:any) => String(item._id));
      if (!categoryClasses.includes(String(section.classId))) return false;
    }
    return true;
  }), [filterOptions.sections, filterOptions.classes, filterClass, filterCategory]);
  useEffect(() => {
    if (filterSection && !eligibleSectionOptions.some((section:any) => String(section._id) === filterSection)) setFilterSection("");
  }, [filterSection, eligibleSectionOptions]);

  useRecordRefresh(loadChallans, ["finance"]);
  // Modal Collect State
  const [selectedChallan, setSelectedChallan] = useState<ChallanRecord | null>(
    null,
  );
  const [collectionObligations, setCollectionObligations] = useState<any[]>([]);
  const [selectedObligationIds, setSelectedObligationIds] = useState<string[]>([]);
  const [obligationAmounts, setObligationAmounts] = useState<Record<string, number>>({});
  const [discountAdjustments, setDiscountAdjustments] = useState<Record<string, number>>({});
  const [discountReasons, setDiscountReasons] = useState<Record<string, string>>({});
  const [allocationMode, setAllocationMode] = useState<"MANUAL" | "OLDEST_FIRST">("MANUAL");
  const [autoReceivedAmount, setAutoReceivedAmount] = useState("");
  const [fineAdjustments, setFineAdjustments] = useState<Record<string, number>>({});
  const [fineReasons, setFineReasons] = useState<Record<string, string>>({});
  const [componentModeIds, setComponentModeIds] = useState<string[]>([]);
  const [componentAmounts, setComponentAmounts] = useState<Record<string,Record<string,number>>>({});
  const [loadingObligations, setLoadingObligations] = useState(false);
  const [payMethod, setPayMethod] = useState<
    "Cash" | "Bank Transfer" | "Online" | "Cheque" | "Other"
  >("Cash");
  const [paymentDate, setPaymentDate] = useState(() => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date()));
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentRemarks, setPaymentRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleOpenCollect = async (c: ChallanRecord) => {
    requestId.current = "";
    setSelectedChallan(c);
    setCollectionObligations([]); setSelectedObligationIds([]); setObligationAmounts({}); setDiscountAdjustments({}); setDiscountReasons({}); setAllocationMode("MANUAL"); setAutoReceivedAmount(""); setFineAdjustments({}); setFineReasons({}); setComponentModeIds([]); setComponentAmounts({}); setLoadingObligations(true);
    setPaymentDate(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date()));
    setPaymentReference("");
    setPaymentRemarks("");
    try {
      const response = await financeApi.getCollectionObligations(c.studentId);
      const rows = (response.data?.obligations || []).filter((row:any) => Number(row.payableAmountPKR) > 0);
      setCollectionObligations(rows);
      const currentMonthRows=rows.filter((row:any)=>row.monthKey===filterMonth);
      setSelectedObligationIds(currentMonthRows.map((row:any) => String(row._id)));
      setObligationAmounts(Object.fromEntries(rows.map((row:any) => [String(row._id), Number(row.payableAmountPKR)])));
      setFineAdjustments(Object.fromEntries(rows.map((row:any) => [String(row._id), Number(row.fineAdjustmentLimitPKR||0)])));
    } catch (error:any) { setLoadError(error?.message || "Unable to load outstanding fee obligations."); }
    finally { setLoadingObligations(false); }
  };

  const handleCollectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const allocations = collectionObligations.filter(row => selectedObligationIds.includes(String(row._id))).map(row => { const id=String(row._id); const components=componentModeIds.includes(id)?(row.components||[]).filter((item:any)=>Number(componentAmounts[id]?.[item.key]||0)>0).map((item:any)=>({key:item.key,label:item.label,amountPKR:Number(componentAmounts[id]?.[item.key]||0),feeComponentId:item.feeComponentId,componentType:item.componentType,billingFrequency:item.billingFrequency})):undefined; const fine=Number(fineAdjustments[id] ?? row.fineAdjustmentLimitPKR ?? 0), fineLimit=Number(row.fineAdjustmentLimitPKR||0), discount=Number(discountAdjustments[id]||0); return { challanId:id, amountPKR:components?.length?components.reduce((sum:number,item:any)=>sum+item.amountPKR,0):componentModeIds.includes(id)?0:Number(obligationAmounts[id]||0), ...(components?.length?{components}:{}), ...(fine<fineLimit?{adjustedLateFinePKR:fine,fineAdjustmentReason:fineReasons[id]||""}:{}), ...(discount>0?{discountPKR:discount,discountReason:discountReasons[id]||""}:{}) }; });
    const totalAmount = allocations.reduce((sum,row) => sum + row.amountPKR, 0);
    if (!selectedChallan || !allocations.length || totalAmount <= 0 || allocations.some(row => { const obligation=collectionObligations.find(item=>String(item._id)===row.challanId); const adjustedFine=Number(fineAdjustments[row.challanId]??obligation?.fineAdjustmentLimitPKR??0); const discount=Number(discountAdjustments[row.challanId]||0); const maximum=Number(obligation?.payableAmountPKR||0)-(Number(obligation?.fineAdjustmentLimitPKR||0)-adjustedFine)-discount; return row.amountPKR < 0 || row.amountPKR > maximum+0.01 || (discount>0 && (!canAdjustFees || !discountReasons[row.challanId]?.trim())) || (adjustedFine<Number(obligation?.fineAdjustmentLimitPKR||0) && (!canAdjustFees || !fineReasons[row.challanId]?.trim())); }) || submitting || loadingObligations) return;

    // Confirmation dialog check
    const confirmChoice = await confirmAction(
      `Confirm collecting PKR ${totalAmount.toLocaleString()} across ${allocations.length} fee obligation(s) via ${payMethod} for ${selectedChallan.studentName}?`,
    );
    if (!confirmChoice) return;

    setSubmitting(true);
    try {
      requestId.current ||= crypto.randomUUID();
      const response = await financeApi.collectMultiplePayments({
        requestId: requestId.current,
        studentId: selectedChallan.studentId,
        allocations,
        paymentMethod: payMethod,
        paymentDate,
        transactionReference: paymentReference.trim() || undefined,
        remarks: paymentRemarks.trim() || undefined,
      });
      await loadChallans();
      const firstChallanId = allocations.find(row => row.amountPKR > 0)?.challanId || allocations[0].challanId;
      const behavior = slipSettings?.behavior || "ASK";
      const willPrint = shouldPrintReceiptSlip(behavior, printSlip);
      setSelectedChallan(null);
      requestId.current = "";
      try {
        const receiptResponse = await financeApi.getReceipt(firstChallanId);
        setSuccessAutoPrint(willPrint);
        setSuccessReceipt(receiptResponse.data);
      } catch {
        await openReceipt(firstChallanId);
      }
      setNotice(
        willPrint
          ? `Payment of PKR ${formatPKR(totalAmount)} collected. Receipt ${response.data?.receiptNumber || ""} recorded and slip ready to print.`
          : `Payment of PKR ${formatPKR(totalAmount)} collected. Receipt ${response.data?.receiptNumber || ""} recorded. No slip was printed; reprint any time from the Receipts page.`,
      );
      setTimeout(() => setNotice(null), 4000);
    } catch (e: any) {
      setLoadError(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVoidChallan = async (c: ChallanRecord) => {
    const reason = await requestReason(
      `Enter the reason for voiding challan ${c.challanNo}.`,
      "Void fee challan",
    );
    if (!reason) return;

    try {
      await financeApi.voidChallan(c.id, reason);
    } catch {
      return;
    }

    await loadChallans();
    setNotice(`Challan ${c.challanNo} voided and audit log recorded.`);
    setTimeout(() => setNotice(null), 3500);
  };

  const openReceipt = async (challanId: string) => {
    if (openingReceipt) return;
    setOpeningReceipt(true);
    setLoadError("");
    try {
      const response = await financeApi.getReceipt(challanId);
      setReceipt(response.data);
    } catch (error: any) {
      setLoadError(error?.message || "Unable to load the payment receipt.");
    } finally {
      setOpeningReceipt(false);
    }
  };

  const openReceiptByPayment = async (paymentId:string) => {
    if (openingReceipt) return;
    setOpeningReceipt(true); setLoadError("");
    try { const response=await financeApi.getReceiptById(paymentId); setReceipt(response.data); }
    catch(error:any){setLoadError(error?.message||"Unable to load the selected payment receipt.");}
    finally{setOpeningReceipt(false);}
  };

  const openLedger = async (studentId: string) => {
    if (openingLedger) return;
    setOpeningLedger(true);
    setLoadError("");
    try {
      const response = await financeApi.getStudentLedger(studentId);
      setLedger(response.data);
    } catch (error: any) {
      setLoadError(error?.message || "Unable to load the student ledger.");
    } finally {
      setOpeningLedger(false);
    }
  };

  const filtered = challans.filter((c) => {
    const matchesSearch = matchesRecordSearch([c.studentName,c.fatherName,c.rollNo,c.admissionNo,c.challanNo,c.className,c.month,c.status],search);
    const matchesStatus = statusFilter === "ALL" || c.status === statusFilter;
    const selectedSession=filterOptions.sessions.find((session:any)=>String(session._id)===filterSession);
    return matchesSearch && matchesStatus && (!filterClass||c.classId===filterClass) && (!filterMonth||c.monthKey===filterMonth) && (!filterSection||c.sectionId===filterSection) && (!filterCategory||c.classCategoryId===filterCategory) && (!selectedSession||c.academicSession===selectedSession.name);
  });

  const totals = invoiceTotals(
    filtered.map((c) => ({
      totalAmountPKR: c.totalAmount,
      paidAmountPKR: c.paidAmount,
      remainingAmountPKR: c.remainingAmount,
      status: c.status,
    })),
  );
  const countStatus = (...statuses: string[]) => new Set(filtered.filter((item) => statuses.includes(String(item.status).toUpperCase())).map((item) => String(item.studentId))).size;
  const monthOptions = Array.from({length:49},(_,index)=>{const date=new Date();date.setDate(1);date.setMonth(date.getMonth()+12-index);const value=`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}`;return {value,label:feeMonthLabel(value)};});
  const collectionClassRows=filterOptions.classes.filter((row:any)=>!filterCategory||String(row.classCategoryId)===filterCategory);
  const collectionClassNameCounts=new Map<string,number>(); for(const row of collectionClassRows) collectionClassNameCounts.set(String(row.name||""),(collectionClassNameCounts.get(String(row.name||""))||0)+1);
  const collectionClassOptions=collectionClassRows.map((row:any)=>({value:String(row._id),label:collectionClassNameCounts.get(String(row.name||""))!>1?`${row.name} · ${row.classCategoryName||String(row._id).slice(-4)}`:row.name}));
  const collectionSectionNameCounts=new Map<string,number>(); for(const row of eligibleSectionOptions) {const key=`${row.classId}:${row.name}`;collectionSectionNameCounts.set(key,(collectionSectionNameCounts.get(key)||0)+1);}
  const collectionSectionOptions=eligibleSectionOptions.map((row:any)=>{const klass=filterOptions.classes.find((item:any)=>String(item._id)===String(row.classId));const repeated=collectionSectionNameCounts.get(`${row.classId}:${row.name}`)!>1;const label=filterClass?row.name:`${klass?.name||"Class"} · ${row.name}`;return{value:String(row._id),label:repeated?`${label} · ${String(row._id).slice(-4)}`:label};});
  const selectedCollectionTotals = collectionObligations.filter(row=>selectedObligationIds.includes(String(row._id))).reduce((totals,row)=>{
    const id=String(row._id), outstanding=Number(row.payableAmountPKR||0), fine=Number(row.fineAdjustmentLimitPKR||0), principal=Math.max(0,Number(row.principalOutstandingPKR??(outstanding-fine))), waiver=Math.max(0,fine-Number(fineAdjustments[id]??fine)), discount=Math.min(principal,Math.max(0,Number(discountAdjustments[id]||0)));
    const received=componentModeIds.includes(id)?Object.values(componentAmounts[id]||{}).reduce((sum,value)=>sum+Number(value||0),0):Math.max(0,Number(obligationAmounts[id]||0));
    try { const allocation=calculateFeeAllocation({outstandingPKR:outstanding,outstandingPrincipalPKR:principal,outstandingFinePKR:fine,discountPKR:discount,fineWaiverPKR:waiver,receivedPKR:Math.min(received,Math.max(0,outstanding-discount-waiver))}); return {outstandingPKR:totals.outstandingPKR+outstanding,discountPKR:totals.discountPKR+discount,fineWaiverPKR:totals.fineWaiverPKR+waiver,collectiblePKR:totals.collectiblePKR+allocation.totalCollectiblePKR,receivedPKR:totals.receivedPKR+Math.min(received,allocation.totalCollectiblePKR),remainingPKR:totals.remainingPKR+Math.max(0,allocation.totalCollectiblePKR-received)}; } catch { return {...totals,outstandingPKR:totals.outstandingPKR+outstanding}; }
  },{outstandingPKR:0,discountPKR:0,fineWaiverPKR:0,collectiblePKR:0,receivedPKR:0,remainingPKR:0});
  const controlClass =
    "h-10 w-full min-w-0 rounded-lg border border-neutral-300 bg-white px-3 font-sans text-sm text-neutral-900 transition-colors hover:border-neutral-400 focus-visible:border-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none";

  const kpiCards = [
    {
      label: "Total payable",
      value: `PKR ${Number(totals.charged).toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      icon: Coins,
      chipClass: "bg-neutral-100 text-neutral-600",
    },
    {
      label: "Collected",
      value: `PKR ${Number(totals.paid).toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      icon: CircleDollarSign,
      chipClass: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Outstanding",
      value: `PKR ${Number(totals.pending).toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      icon: BadgeDollarSign,
      chipClass: "bg-amber-50 text-amber-600",
    },
    {
      label: "Paid students",
      value: String(countStatus("PAID")),
      icon: ListChecks,
      chipClass: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Unpaid students",
      value: String(countStatus("UNPAID")),
      icon: ReceiptText,
      chipClass: "bg-neutral-100 text-neutral-600",
    },
    {
      label: "Partially paid",
      value: String(countStatus("PARTIAL", "PARTIALLY_PAID")),
      icon: Clock3,
      chipClass: "bg-amber-50 text-amber-600",
    },
    {
      label: "Overdue fees",
      value: String(countStatus("OVERDUE")),
      icon: TriangleAlert,
      chipClass: "bg-red-50 text-red-600",
    },
  ];

  const selectFilters = [
    {
      label: "Academic session",
      value: filterSession,
      onChange: setFilterSession,
      options: filterOptions.sessions.map((row: any) => ({ value: String(row._id), label: row.name })),
    },
    {
      label: "Class category",
      value: filterCategory,
      onChange: (value: string) => {
        setFilterCategory(value);
        setFilterClass("");
        setFilterSection("");
      },
      options: filterOptions.categories.map((row: any) => ({ value: String(row._id), label: row.name })),
    },
    {
      label: "Class",
      value: filterClass,
      onChange: (value: string) => {
        setFilterClass(value);
        setFilterSection("");
      },
      options: collectionClassOptions,
    },
    {
      label: "Section",
      value: filterSection,
      onChange: setFilterSection,
      options: collectionSectionOptions,
    },
    {
      label: "Month",
      value: filterMonth,
      onChange: setFilterMonth,
      options: monthOptions,
    },
  ];

  return (
    <div className="space-y-5 pb-12 font-sans">
      {/* Header */}
      <header className="relative flex flex-wrap items-end justify-between gap-4 overflow-hidden rounded-xl border border-neutral-200 bg-white px-5 py-4 shadow-sm">
        <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-red-600" />
        <div className="pl-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-red-600">
            Finance
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-neutral-900">Fee collection</h1>
          <p className="mt-1 text-sm text-neutral-500">
            Collect payments, generate instant receipts, manage student fee accounts and void records
          </p>
        </div>
      </header>

      {loadError && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          {loadError}
        </p>
      )}
      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{notice}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="space-y-2">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {kpiCards.map((card) => {
            const Icon = card.icon;
            return (
              <article
                key={card.label}
                className="flex items-start justify-between gap-3 rounded-xl border border-neutral-200 bg-white p-3 shadow-xs"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-neutral-500">{card.label}</p>
                  {loading ? (
                    <span
                      aria-label="Loading"
                      className="mt-1.5 block h-7 w-24 animate-pulse rounded-md bg-neutral-200"
                    />
                  ) : (
                    <strong className="mt-1 block truncate text-xl font-semibold tabular-nums text-neutral-900">
                      {card.value}
                    </strong>
                  )}
                </div>
                <span
                  aria-hidden="true"
                  className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${card.chipClass}`}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.8} />
                </span>
              </article>
            );
          })}
        </div>
        <p className="text-xs text-neutral-500">
          Totals follow the search and status filters; voided invoices are excluded.
        </p>
      </div>

      {/* Search & Filters Card */}
      <section
        aria-label="Search and filters"
        className="print:hidden space-y-3 rounded-xl border border-neutral-200 bg-white p-4 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
            Search &amp; filters
          </span>
          <p role="status" className="text-xs text-neutral-500">
            Showing {filtered.length} of {challans.length} loaded records
            {filtered.length === 0 ? " · No matches. Try changing your search or filters." : ""}
          </p>
        </div>

        <div className="flex flex-col gap-3 xl:flex-row xl:items-end">
          <label className="block w-full xl:min-w-[260px] xl:flex-[2]">
            <span className="mb-1 block text-xs font-medium text-neutral-600">Search</span>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by name, admission no. or roll no."
                className={`${controlClass} pl-9`}
              />
            </div>
          </label>

          <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-3 xl:flex xl:flex-[3] xl:items-end">
            {selectFilters.map((filter) => {
              const options = normalizeFilterOptions(filter.options);
              const value = validFilterValue(filter.value, options);
              const isMonth = filter.label === "Month";
              return (
                <label
                  key={filter.label}
                  className={`block min-w-0 xl:flex-1 ${isMonth ? "min-w-[150px] xl:min-w-[155px]" : "xl:min-w-[115px]"}`}
                >
                  <span className="mb-1 block truncate text-xs font-medium text-neutral-600">
                    {filter.label}
                  </span>
                  <div className="relative">
                    <select
                      value={value}
                      onChange={(event) => filter.onChange(event.target.value)}
                      className={`${controlClass} appearance-none truncate pr-8`}
                    >
                      <option value="">
                        All{" "}
                        {filter.label.toLowerCase() === "class"
                          ? "classes"
                          : filter.label.toLowerCase() === "class category"
                            ? "categories"
                            : filter.label.toLowerCase() + "s"}
                      </option>
                      {options.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
                      aria-hidden="true"
                    />
                  </div>
                </label>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              setSearch("");
              setStatusFilter("ALL");
              setFilterSession("");
              setFilterCategory("");
              setFilterClass("");
              setFilterSection("");
              setFilterMonth("");
            }}
            className="inline-flex h-10 shrink-0 items-center justify-center self-start rounded-lg px-3 text-xs font-medium text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 lg:self-end motion-reduce:transition-none"
          >
            Clear filters
          </button>
        </div>
      </section>

      {/* Status Pill Tabs */}
      <div
        role="tablist"
        aria-label="Filter by fee status"
        className="print:hidden flex flex-nowrap items-center gap-2 overflow-x-auto pb-1"
      >
        {["ALL", "PAID", "UNPAID", "PARTIALLY_PAID", "OVERDUE", "NO_FEE_GENERATED", "FREE_ZERO_PAYABLE"].map(
          (st) => {
            const active = statusFilter === st;
            return (
              <button
                key={st}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(st)}
                className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none ${
                  active
                    ? "bg-red-600 text-white shadow-xs"
                    : "border border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300 hover:bg-neutral-50"
                }`}
              >
                {formatStatusChipLabel(st)}
              </button>
            );
          },
        )}
      </div>

      {/* Ledger Table */}
      <div className="rounded-xl border border-neutral-200 bg-white shadow-xs print:border-0 print:shadow-none">
        <div
          role="region"
          aria-label="Fee challans table"
          tabIndex={0}
          className="overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 print:overflow-visible"
        >
          <table className="w-full border-collapse text-left font-sans text-sm">
            <thead className="border-b border-neutral-200 bg-neutral-50">
              <tr>
                <th className="whitespace-nowrap px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  Challan No
                </th>
                <th className="whitespace-nowrap px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  Student Info
                </th>
                <th className="whitespace-nowrap px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  Month
                </th>
                <th className="whitespace-nowrap px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  Due date
                </th>
                <th className="whitespace-nowrap px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  Prev. Bal
                </th>
                <th className="whitespace-nowrap px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  Charges
                </th>
                <th className="whitespace-nowrap px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  Discount
                </th>
                <th className="whitespace-nowrap px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  Late fine
                </th>
                <th className="whitespace-nowrap px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  Total Dues
                </th>
                <th className="whitespace-nowrap px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  Paid
                </th>
                <th className="whitespace-nowrap px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  Remaining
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
              {loading ? (
                Array.from({ length: 6 }).map((_, index) => (
                  <tr key={index} className="bg-white">
                    <td className="px-3 py-3">
                      <span className="block h-4 w-24 animate-pulse rounded bg-neutral-200" />
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="h-8 w-8 shrink-0 animate-pulse rounded-full bg-neutral-200" />
                        <div className="flex-1 space-y-1.5">
                          <span className="block h-3.5 w-28 animate-pulse rounded bg-neutral-200" />
                          <span className="block h-3 w-36 animate-pulse rounded bg-neutral-100" />
                        </div>
                      </div>
                    </td>
                    {Array.from({ length: 10 }).map((__, cellIndex) => (
                      <td key={cellIndex} className="px-3 py-3">
                        <span className="ml-auto block h-4 w-16 animate-pulse rounded bg-neutral-200" />
                      </td>
                    ))}
                    <td className="px-3 py-3">
                      <span className="ml-auto block h-7 w-24 animate-pulse rounded-lg bg-neutral-200" />
                    </td>
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={13} className="px-6 py-12 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center gap-2">
                      <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-neutral-100 text-neutral-400">
                        <ReceiptText className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <p className="text-sm font-medium text-neutral-900">
                        No fee challans match your current filters.
                      </p>
                      <p className="text-xs text-neutral-500">
                        Try adjusting the search term, status tab, or academic filters above.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr
                    key={c.id}
                    className="bg-white transition-colors hover:bg-neutral-50 motion-reduce:transition-none"
                  >
                    <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs font-medium text-neutral-800">
                      <span title={c.challanNo}>{c.challanNo}</span>
                    </td>
                    <td className="min-w-[220px] px-3 py-2.5">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <StudentAvatar
                          student={{ _id: c.studentId, name: c.studentName }}
                          size={34}
                        />
                        <div className="min-w-0 flex-1">
                          <div
                            className="truncate text-sm font-semibold text-neutral-900"
                            title={c.studentName}
                          >
                            {c.studentName}
                          </div>
                          <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-neutral-500">
                            <span className="shrink-0 rounded bg-neutral-100 px-1.5 py-0.5 text-[11px] font-medium text-neutral-700">
                              {c.className}
                              {c.sectionName ? ` · ${c.sectionName}` : ""}
                            </span>
                            <span className="shrink-0">Roll {c.rollNo}</span>
                            <span
                              className="min-w-0 truncate text-xs text-neutral-500"
                              title={`Father: ${c.fatherName || "—"}${c.feeStructureTitle ? ` · ${c.feeStructureTitle}` : ""}`}
                            >
                              · {c.fatherName || "—"}
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-sm text-neutral-700">
                      {c.month}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-sm tabular-nums text-neutral-600">
                      {new Date(c.dueDate).toLocaleDateString("en-GB", { timeZone: "Asia/Karachi" })}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right text-sm tabular-nums text-neutral-600">
                      PKR {formatPKR(c.previousBalance)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right text-sm font-medium tabular-nums text-neutral-800">
                      PKR {formatPKR(c.currentCharges)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right text-sm font-medium tabular-nums">
                      {Number(c.discount || 0) === 0 ? (
                        <span className="text-neutral-400">—</span>
                      ) : (
                        <span className="text-emerald-700">-PKR {formatPKR(c.discount)}</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right text-sm font-medium tabular-nums text-amber-700">
                      PKR {formatPKR(c.lateFee)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right text-sm font-semibold tabular-nums text-neutral-900">
                      PKR {formatPKR(c.totalAmount)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right text-sm font-semibold tabular-nums text-emerald-700">
                      PKR {formatPKR(c.paidAmount)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right text-sm font-semibold tabular-nums text-red-600">
                      PKR {formatPKR(c.remainingAmount)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      {c.status === "PAID" ? (
                        <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
                          Paid
                        </span>
                      ) : c.status === "PARTIAL" || c.status === "PARTIALLY_PAID" ? (
                        <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700 ring-1 ring-inset ring-blue-600/20">
                          Partially paid
                        </span>
                      ) : c.status === "VOIDED" ? (
                        <span className="inline-flex items-center rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs font-medium text-neutral-600 ring-1 ring-inset ring-neutral-500/20">
                          Voided
                        </span>
                      ) : c.status === "ZERO_BALANCE" || c.status === "FREE_ZERO_PAYABLE" ? (
                        <span className="inline-flex items-center rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-medium text-sky-700 ring-1 ring-inset ring-sky-600/20">
                          Zero balance
                        </span>
                      ) : c.status === "NO_FEE_GENERATED" ? (
                        <span className="inline-flex items-center rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs font-medium text-neutral-700 ring-1 ring-inset ring-neutral-500/20">
                          No fee generated
                        </span>
                      ) : c.status === "OVERDUE" ? (
                        <span className="inline-flex items-center rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700 ring-1 ring-inset ring-red-600/20">
                          Overdue
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-inset ring-amber-600/20">
                          Unpaid
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={openingLedger}
                          onClick={() => void openLedger(c.studentId)}
                          title="View student fee ledger"
                          className="inline-flex h-8 items-center justify-center rounded-lg border border-neutral-300 bg-white px-2.5 text-xs font-medium text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 disabled:opacity-60 motion-reduce:transition-none"
                        >
                          Ledger
                        </button>
                        {c.status !== "PAID" && c.status !== "ZERO_BALANCE" && c.status !== "VOIDED" && c.status !== "NO_FEE_GENERATED" && c.status !== "FREE_ZERO_PAYABLE" && (
                          <button
                            type="button"
                            onClick={() => handleOpenCollect(c)}
                            title="Collect payment"
                            className="inline-flex h-8 items-center justify-center rounded-lg bg-red-600 px-2.5 text-xs font-semibold text-white transition-colors hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/30 motion-reduce:transition-none"
                          >
                            Collect
                          </button>
                        )}
                        {c.paidAmount > 0 && (
                          <button
                            type="button"
                            disabled={openingReceipt}
                            onClick={() => void openReceipt(c.id)}
                            title="View or print receipt"
                            className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-neutral-300 bg-white px-2.5 text-xs font-medium text-neutral-700 transition-colors hover:border-neutral-400 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 disabled:opacity-60 motion-reduce:transition-none"
                          >
                            <Printer className="h-3.5 w-3.5 text-neutral-500" aria-hidden="true" />
                            <span>Receipt</span>
                          </button>
                        )}
                        {c.id !== c.studentId && c.status !== "VOIDED" && (
                          <button
                            type="button"
                            onClick={() => handleVoidChallan(c)}
                            title="Void Challan"
                            className="inline-flex h-8 items-center justify-center rounded-lg border border-red-200 bg-white px-2 text-xs font-medium text-red-600 transition-colors hover:border-red-300 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/20 motion-reduce:transition-none"
                          >
                            Void
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Collect Payment Modal */}
      <Presence show={Boolean(selectedChallan)} kind="modal">
        {selectedChallan && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-h-[92vh] max-w-5xl w-full overflow-y-auto p-5 shadow-xl space-y-4">
              <div className="flex justify-between items-center border-b border-zinc-200 pb-3">
                <h3 className="text-lg font-bold text-zinc-950">
                  Collect Fee Payment
                </h3>
                <button
                  onClick={() => setSelectedChallan(null)}
                  className="text-zinc-400 hover:text-zinc-600"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="bg-zinc-50 border border-zinc-200 p-3 rounded-xl text-xs space-y-1">
                <div>
                  Student:{" "}
                  <strong className="text-zinc-950">
                    {selectedChallan.studentName}
                  </strong>{" "}
                  (Roll {selectedChallan.rollNo})
                </div>
                <div>
                  Challan #:{" "}
                  <span className="font-mono text-zinc-700">
                    {selectedChallan.challanNo}
                  </span>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1">Outstanding obligations: <strong>{collectionObligations.length}</strong><span>Selected outstanding: <strong className="font-mono">PKR {formatPKR(selectedCollectionTotals.outstandingPKR)}</strong></span><span>Approved discounts: <strong className="font-mono">PKR {formatPKR(selectedCollectionTotals.discountPKR)}</strong></span><span>Fine waivers: <strong className="font-mono">PKR {formatPKR(selectedCollectionTotals.fineWaiverPKR)}</strong></span><span>Adjusted payable: <strong className="font-mono">PKR {formatPKR(selectedCollectionTotals.collectiblePKR)}</strong></span><span>Received: <strong className="font-mono text-red-600">PKR {formatPKR(selectedCollectionTotals.receivedPKR)}</strong></span><span>Pending after payment: <strong className="font-mono">PKR {formatPKR(selectedCollectionTotals.remainingPKR)}</strong></span></div>
              </div>

              <div className="grid gap-3 rounded-xl border border-blue-100 bg-blue-50/70 p-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
                <div><label className="mb-1 block font-semibold text-zinc-700">Allocation mode</label><select value={allocationMode} onChange={event=>setAllocationMode(event.target.value as "MANUAL"|"OLDEST_FIRST")} className="w-full rounded-lg border bg-white p-2"><option value="MANUAL">Manual month-wise amounts</option><option value="OLDEST_FIRST">Auto allocate oldest first</option></select></div>
                {allocationMode==="OLDEST_FIRST"&&<><div><label className="mb-1 block font-semibold text-zinc-700">Total received (PKR)</label><input type="number" min="0.01" step="0.01" value={autoReceivedAmount} onChange={event=>setAutoReceivedAmount(event.target.value)} className="w-full rounded-lg border bg-white p-2 text-right font-mono" /></div><button type="button" onClick={()=>{try{const selected=collectionObligations.filter(row=>selectedObligationIds.includes(String(row._id))).slice().sort((a,b)=>new Date(a.dueDate).getTime()-new Date(b.dueDate).getTime()).map(row=>{const id=String(row._id),fine=Number(fineAdjustments[id]??row.fineAdjustmentLimitPKR??0),fineOriginal=Number(row.fineAdjustmentLimitPKR||0),discount=Number(discountAdjustments[id]||0);return{id,outstandingPKR:Number(row.payableAmountPKR||0),outstandingPrincipalPKR:Math.max(0,Number(row.payableAmountPKR||0)-fineOriginal),outstandingFinePKR:fineOriginal,discountPKR:discount,fineWaiverPKR:fineOriginal-fine};});const distributed=allocateOldestFirst(selected,Number(autoReceivedAmount||0));setObligationAmounts(current=>({...current,...Object.fromEntries(distributed.map(item=>[item.id,item.receivedPKR]))}));setComponentModeIds([]);setAllocationMode("MANUAL");}catch(error:any){setLoadError(error.message||"Unable to allocate payment.");}}} className="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white">Apply allocation</button></>}
              </div>

              <div className="max-h-52 overflow-y-auto rounded-xl border border-zinc-200 divide-y divide-zinc-100">
                {loadingObligations && <p className="p-3 text-sm text-zinc-500">Loading authorized outstanding fee records…</p>}
                {!loadingObligations && !collectionObligations.length && <p className="p-3 text-sm text-zinc-500">No outstanding fee obligations were found for this student.</p>}
                {collectionObligations.map((row:any) => { const id=String(row._id), checked=selectedObligationIds.includes(id); return <div key={id} className="flex items-center gap-3 p-3 text-xs">
                  <input aria-label={`Select ${row.challanNumber}`} type="checkbox" checked={checked} onChange={event=>setSelectedObligationIds(current=>event.target.checked?[...current,id]:current.filter(value=>value!==id))} />
                  <div className="min-w-0 flex-1"><p className="font-bold text-zinc-900">{feeMonthLabel(row.monthKey)} · {row.challanNumber}</p><p className="text-zinc-500">{row.status} · Remaining PKR {formatPKR(row.payableAmountPKR)} · {row.components?.map((item:any)=>item.label).join(", ")}</p>
                    {checked&&Number(row.fineAdjustmentLimitPKR)>0&&<div className="mt-2 flex flex-wrap items-center gap-2"><label className="text-amber-800">Late fine PKR {formatPKR(row.fineAdjustmentLimitPKR)} →</label><input aria-label={`Adjusted fine for ${row.challanNumber}`} disabled={!canAdjustFees} type="number" min="0" max={row.fineAdjustmentLimitPKR} step="0.01" value={fineAdjustments[id] ?? row.fineAdjustmentLimitPKR} onChange={event=>{const amount=Math.min(Number(row.fineAdjustmentLimitPKR),Math.max(0,Number(event.target.value)));const waived=Number(row.fineAdjustmentLimitPKR)-amount;setFineAdjustments(current=>({...current,[id]:amount}));setObligationAmounts(current=>({...current,[id]:Math.min(Number(current[id]||row.payableAmountPKR),Math.max(0,Number(row.payableAmountPKR)-waived-Number(discountAdjustments[id]||0)))}));}} className="w-24 rounded border p-1 text-right font-mono disabled:opacity-50" />{Number(fineAdjustments[id]??row.fineAdjustmentLimitPKR)<Number(row.fineAdjustmentLimitPKR)&&<input aria-label={`Fine adjustment reason for ${row.challanNumber}`} required maxLength={500} value={fineReasons[id]||""} onChange={event=>setFineReasons(current=>({...current,[id]:event.target.value}))} placeholder="Reason required" className="min-w-36 rounded border p-1" />}{!canAdjustFees&&<small className="text-zinc-500">fees.update permission required to adjust</small>}</div>}
                    {checked&&<div className="mt-2 flex flex-wrap items-center gap-2"><label className="text-emerald-800">Discount PKR</label><input aria-label={`Discount for ${row.challanNumber}`} disabled={!canAdjustFees} type="number" min="0" max={Math.max(0,Number(row.principalOutstandingPKR||0))} step="0.01" value={discountAdjustments[id]||""} onChange={event=>{const discount=Math.min(Number(row.principalOutstandingPKR||0),Math.max(0,Number(event.target.value)));setDiscountAdjustments(current=>({...current,[id]:discount}));const fineWaiver=Number(row.fineAdjustmentLimitPKR||0)-Number(fineAdjustments[id]??row.fineAdjustmentLimitPKR??0);setObligationAmounts(current=>({...current,[id]:Math.min(Number(current[id]||row.payableAmountPKR),Math.max(0,Number(row.payableAmountPKR)-fineWaiver-discount))}));}} className="w-28 rounded border p-1 text-right font-mono disabled:opacity-50" />{Number(discountAdjustments[id]||0)>0&&<input aria-label={`Discount reason for ${row.challanNumber}`} required maxLength={500} value={discountReasons[id]||""} onChange={event=>setDiscountReasons(current=>({...current,[id]:event.target.value}))} placeholder="Discount reason required" className="min-w-40 rounded border p-1" />}{!canAdjustFees&&<small className="text-zinc-500">fees.update permission required to adjust</small>}</div>}
                  </div>
                  <div className="w-36 shrink-0 text-right">
                    {checked&&row.componentAllocationAvailable!==false&&<button type="button" className="mb-1 text-[10px] font-semibold text-blue-700 underline" onClick={()=>setComponentModeIds(current=>current.includes(id)?current.filter(value=>value!==id):[...current,id])}>{componentModeIds.includes(id)?"Use single amount":"Allocate by fee type"}</button>}{checked&&row.componentAllocationAvailable===false&&<p className="mb-1 text-[10px] text-zinc-500">Prior fee type split is unavailable</p>}
                    {!componentModeIds.includes(id)?<input aria-label={`Payment for ${row.challanNumber}`} type="number" min="0" max={Math.max(0,Number(row.payableAmountPKR)-(Number(row.fineAdjustmentLimitPKR||0)-Number(fineAdjustments[id] ?? Number(row.fineAdjustmentLimitPKR||0)))-Number(discountAdjustments[id]||0))} step="0.01" disabled={!checked} value={obligationAmounts[id] ?? row.payableAmountPKR} onChange={event=>setObligationAmounts(current=>({...current,[id]:Number(event.target.value)}))} className="w-full rounded border p-2 text-right font-mono disabled:opacity-40" />:<div className="space-y-1 text-left">{(row.components||[]).map((component:any)=>{const value=Number(componentAmounts[id]?.[component.key]||0);const otherTotal=Object.entries(componentAmounts[id]||{}).filter(([key])=>key!==component.key).reduce((sum,entry)=>sum+Number(entry[1]||0),0);const fineLimit=Number(row.fineAdjustmentLimitPKR||0),fineAdjusted=Number(fineAdjustments[id]??fineLimit),adjustedBalance=Number(row.payableAmountPKR)-(fineLimit-fineAdjusted)-Number(discountAdjustments[id]||0);const componentAvailable=component.key==="lateFine"?Math.min(fineAdjusted,Number(component.availableAmountPKR??component.originalAmountPKR??0)):Number(component.availableAmountPKR??component.originalAmountPKR??0);const max=Math.max(0,Math.min(componentAvailable,adjustedBalance-otherTotal));return <label key={component.key} className="flex items-center justify-between gap-1"><span className="truncate text-[10px]">{component.label}</span><input aria-label={`${component.label} payment for ${row.challanNumber}`} type="number" min="0" max={max} step="0.01" value={value||""} onChange={event=>{const amount=Math.min(max,Math.max(0,Number(event.target.value)));setComponentAmounts(current=>({...current,[id]:{...(current[id]||{}),[component.key]:amount}}));}} className="w-20 rounded border p-1 text-right font-mono" /></label>})}<p className="text-right text-[10px] font-bold">PKR {formatPKR(Object.values(componentAmounts[id]||{}).reduce((sum,value)=>sum+Number(value||0),0))}</p></div>}
                  </div>
                </div>; })}
              </div>

              <form
                onSubmit={handleCollectSubmit}
                className="space-y-4 text-xs"
              >
                <div>
                  <label className="block font-bold text-zinc-700 uppercase mb-1">Payment Date</label>
                  <input type="date" required value={paymentDate} max={new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date())} onChange={e => setPaymentDate(e.target.value)} className="w-full border border-zinc-300 rounded-lg p-2.5 bg-zinc-50" />
                </div>
                <div>
                  <label className="block font-bold text-zinc-700 uppercase mb-1">
                    Payment Method
                  </label>
                  <select
                    value={payMethod}
                    onChange={(e: any) => setPayMethod(e.target.value)}
                    className="w-full border border-zinc-300 rounded-lg p-2.5 bg-zinc-50 focus:outline-none font-bold text-zinc-900"
                  >
                    <option value="Cash">Cash Counter Collection</option>
                    <option value="Bank Transfer">Bank Online Transfer</option>
                    <option value="Online">Credit/Debit Card Online</option>
                    <option value="Cheque">Bank Cheque / Pay Order</option>
                    <option value="Other">Other Gateway</option>
                  </select>
                </div>

                {payMethod !== "Cash" && <div><label className="block font-bold text-zinc-700 uppercase mb-1">Payment Reference (optional)</label><input maxLength={160} value={paymentReference} onChange={e=>setPaymentReference(e.target.value)} className="w-full border border-zinc-300 rounded-lg p-2.5 bg-zinc-50" placeholder="Bank / cheque / transaction reference" /></div>}
                <div><label className="block font-bold text-zinc-700 uppercase mb-1">Remarks (optional)</label><textarea maxLength={500} value={paymentRemarks} onChange={e=>setPaymentRemarks(e.target.value)} className="w-full border border-zinc-300 rounded-lg p-2.5 bg-zinc-50" rows={2} /></div>

                <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
                  <label className="flex items-center gap-2 font-bold text-zinc-800">
                    <input
                      type="checkbox"
                      checked={slipSettings?.behavior === "ALWAYS" ? true : slipSettings?.behavior === "NEVER" ? false : printSlip}
                      disabled={Boolean(slipSettings && slipSettings.behavior !== "ASK")}
                      onChange={(e) => setPrintSlip(e.target.checked)}
                      className="h-4 w-4 accent-school-primary disabled:opacity-60"
                    />
                    Print receipt slip
                  </label>
                  <p className="mt-1 text-[11px] text-zinc-500">
                    {slipSettings?.behavior === "ALWAYS"
                      ? "This school always prints a slip after payment. Change this in Finance settings."
                      : slipSettings?.behavior === "NEVER"
                        ? "This school records receipts without printing slips. Change this in Finance settings."
                        : "The receipt is always recorded for accounting. Untick to skip printing this slip; you can reprint later from the Receipts page."}
                  </p>
                </div>


                <div className="flex justify-end gap-2 pt-2 border-t border-zinc-200">
                  <button
                    type="button"
                    onClick={() => setSelectedChallan(null)}
                    className="px-4 py-2 font-semibold bg-zinc-100 hover:bg-zinc-200 text-zinc-800 rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || loadingObligations || !selectedObligationIds.length || collectionObligations.length===0}
                    className="px-4 py-2 font-bold bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors shadow-xs"
                  >
                    {submitting ? "Processing..." : "Confirm & Collect Payment"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </Presence>
      {receipt && <FinancialDocumentPreview challan={receipt.challanId} payment={receipt} onClose={() => setReceipt(null)} />}
      {successReceipt && (
        <ReceiptSlipDialog
          payment={successReceipt}
          mode="success"
          initialPrint={successAutoPrint}
          onClose={() => {
            setSuccessReceipt(null);
            setReceipt(null);
          }}
        />
      )}
      <Presence show={Boolean(ledger)} kind="modal">
        {ledger && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"><section role="dialog" aria-modal="true" aria-label="Student fee ledger" className="max-h-[90vh] w-full max-w-5xl overflow-auto rounded-2xl bg-white p-5 shadow-xl"><div className="flex items-start justify-between gap-3 border-b pb-3"><div><h2 className="text-lg font-bold">Student fee ledger</h2><p className="text-sm text-zinc-500">{ledger.student?.name} · {ledger.student?.className} · Roll {ledger.student?.rollNumber}</p></div><button onClick={()=>setLedger(null)} className="rounded-lg border px-3 py-2 text-sm">Close</button></div><div className="my-4 grid gap-3 sm:grid-cols-3">{[["Charged",ledger.summary?.totalCharged],["Paid",ledger.summary?.totalPaid],["Outstanding",ledger.summary?.remainingBalance],["Current month",ledger.summary?.currentMonthPayable],["Previous months",ledger.summary?.previousMonthsOutstanding],["Late fines",ledger.summary?.outstandingLateFines],["Payments received",ledger.summary?.totalPaymentsReceived]].map(([label,value])=><div key={String(label)} className="rounded-lg border p-3"><p className="text-xs text-zinc-500">{label}</p><strong>PKR {formatPKR(Number(value||0))}</strong></div>)}</div><h3 className="mb-2 font-semibold">Month-wise fee history</h3><div className="mb-5 overflow-x-auto"><table className="w-full min-w-[900px] text-left text-xs"><thead className="bg-zinc-50"><tr>{["Month / type","Original","Concession","Fine","Net payable","Paid","Remaining","Due date","Payment date","Status","Receipt"].map(x=><th className="p-2" key={x}>{x}</th>)}</tr></thead><tbody>{(ledger.challans||[]).map((row:any)=><tr className="border-t" key={row._id}><td className="p-2">{feeMonthLabel(row.monthKey)} · {row.feeStructureTitle||row.feeBreakdown?.feeType||"Fee"}<small className="block text-zinc-500">{row.academicSession}</small></td><td className="p-2">{formatPKR(row.originalFeeAmountPKR)}</td><td className="p-2">{formatPKR(row.concessionsPKR)}</td><td className="p-2">{formatPKR(row.fineAmountPKR)}</td><td className="p-2">{formatPKR(row.netPayablePKR)}</td><td className="p-2">{formatPKR(row.amountPaidPKR)}</td><td className="p-2 font-semibold">{formatPKR(row.outstandingPKR)}</td><td className="p-2">{row.dueDate?new Date(row.dueDate).toLocaleDateString():"—"}</td><td className="p-2">{row.lastPaymentDate?new Date(row.lastPaymentDate).toLocaleDateString():"—"}</td><td className="p-2">{row.paymentStatus}</td><td className="p-2">{row.amountPaidPKR>0&&<button onClick={()=>void openReceipt(String(row._id))} className="underline">View receipt</button>}</td></tr>)}</tbody></table></div><h3 className="mb-2 font-semibold">Payment transaction history</h3><div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm"><thead className="bg-zinc-50"><tr>{["Date","Receipt","Challan","Method / reference","Amount PKR","Collected by",""].map((x,index)=><th className="p-2" key={`${x}-${index}`}>{x}</th>)}</tr></thead><tbody>{(ledger.payments||[]).map((payment:any)=><tr className="border-t" key={payment._id}><td className="p-2">{new Date(payment.paidAt).toLocaleDateString()}</td><td className="p-2 font-mono">{payment.collectionReceiptNumber||payment.receiptNumber}</td><td className="p-2 font-mono">{ledger.challans?.find((row:any)=>String(row._id)===String(payment.challanId))?.challanNumber}</td><td className="p-2">{payment.paymentMethod}{payment.transactionReference?` · ${payment.transactionReference}`:""}</td><td className="p-2 font-semibold">PKR {formatPKR(payment.amountPKR)}</td><td className="p-2">{payment.collectedByUserName||"—"}</td><td className="p-2"><button disabled={openingReceipt} onClick={()=>void openReceiptByPayment(String(payment._id))} className="underline disabled:opacity-50">Receipt</button></td></tr>)}</tbody></table></div>{!(ledger.payments||[]).length&&<p className="py-5 text-sm text-zinc-500">No payments recorded for this student yet.</p>}</section></div>}
      </Presence>
    </div>
  );
}

