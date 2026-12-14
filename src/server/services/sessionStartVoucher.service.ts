import { createHash } from "crypto";
import mongoose from "mongoose";
import { School } from "../models/school.model";
import { Student } from "../models/student.model";
import { AcademicSession } from "../models/academicSession.model";
import { FeeChallan, FeeStructure } from "../models/fee.model";
import { SessionStartVoucherJob } from "../models/sessionStartVoucherJob.model";
import { AuditLog } from "../models/auditLog.model";
import { literalSearch } from "../utils/search.util";
import { feeStructureEligible, studentFeeAssignment } from "../../lib/student-fee-assignment";

export const SESSION_START_VOUCHER_KIND = "SESSION_START";
export const DEFAULT_VOUCHER_LABELS = ["Account's Copy", "Teacher's Copy", "Student's Copy"];

export const DEFAULT_FEE_HEADS = [
  { key: "COURSE", label: "Course / Books", type: "ONE_TIME_SESSION_START" as const, optional: false, active: true, displayOrder: 1 },
  { key: "COPIES_SET", label: "Copies / Notebooks Set", type: "ONE_TIME_SESSION_START" as const, optional: false, active: true, displayOrder: 2 },
  { key: "ADMISSION", label: "Admission Fee", type: "ONE_TIME_ADMISSION" as const, optional: false, active: true, displayOrder: 3 },
  { key: "TUITION", label: "Tuition Fee", type: "RECURRING_MONTHLY" as const, optional: false, active: true, displayOrder: 4 },
  { key: "OTHER", label: "Other Charges", type: "CUSTOM" as const, optional: true, active: true, displayOrder: 5 },
];

export interface VoucherSettings {
  feeHeadsV2Enabled: boolean;
  feeHeads: typeof DEFAULT_FEE_HEADS;
  newAdmissionCourseCopies: "OPTIONAL" | "REQUIRED";
  midSessionAdmission: "FULL" | "PRORATED" | "MANUAL";
  voucherCopies: 2 | 3 | 4;
  voucherLabels: string[];
  paymentInstructions: string;
  autoGenerateOnAdmission: boolean;
}

export function normalizeVoucherSettings(school: any): VoucherSettings {
  const raw = school?.voucherSettings || {};
  const heads = Array.isArray(raw.feeHeads) && raw.feeHeads.length
    ? raw.feeHeads.map((h: any) => ({
        key: String(h.key || "").toUpperCase(),
        label: String(h.label || h.key || ""),
        type: h.type || "CUSTOM",
        optional: !!h.optional,
        active: h.active !== false,
        displayOrder: Number(h.displayOrder) || 0,
      })).filter((h: any) => h.key && h.label)
    : DEFAULT_FEE_HEADS.map((h) => ({ ...h }));
  return {
    feeHeadsV2Enabled: raw.feeHeadsV2Enabled === true,
    feeHeads: heads.sort((a: any, b: any) => (a.displayOrder - b.displayOrder) || a.key.localeCompare(b.key)),
    newAdmissionCourseCopies: raw.newAdmissionCourseCopies === "REQUIRED" ? "REQUIRED" : "OPTIONAL",
    midSessionAdmission: ["FULL", "PRORATED", "MANUAL"].includes(raw.midSessionAdmission) ? raw.midSessionAdmission : "FULL",
    voucherCopies: [2, 3, 4].includes(raw.voucherCopies) ? raw.voucherCopies : 3,
    voucherLabels: Array.isArray(raw.voucherLabels) && raw.voucherLabels.length
      ? raw.voucherLabels.slice(0, 4).map((l: any) => String(l).slice(0, 60))
      : [...DEFAULT_VOUCHER_LABELS],
    paymentInstructions: String(raw.paymentInstructions || "").slice(0, 1000),
    autoGenerateOnAdmission: raw.autoGenerateOnAdmission === true,
  };
}

export async function getSchoolVoucherSettings(schoolId: string): Promise<VoucherSettings> {
  const school = await School.findById(schoolId).select("voucherSettings").lean();
  return normalizeVoucherSettings(school);
}

export function assertVoucherEnabled(settings: VoucherSettings) {
  if (!settings.feeHeadsV2Enabled) {
    throw { statusCode: 404, message: "Session-start vouchers are not enabled for this school." };
  }
}

function round2(n: number) { return Math.round(n * 100) / 100; }

function headLabel(heads: VoucherSettings["feeHeads"], key: string, fallback: string) {
  return heads.find((h) => h.key === key)?.label || fallback;
}

interface BuiltLine {
  headKey: string;
  label: string;
  amountPKR: number;
  discountPKR: number;
  waived: boolean;
  optional: boolean;
}

function activeOverridesFor(student: any, session: any) {
  return (student.sessionStartOverrides || []).filter((o: any) =>
    !o.academicSessionId || String(o.academicSessionId) === String(session._id) ||
    (o.academicSession && o.academicSession === session.name),
  );
}

function applyDiscount(amount: number, override: any) {
  if (!override || override.action !== "DISCOUNT") return 0;
  const value = Number(override.discountValue) || 0;
  if (override.discountType === "PERCENTAGE") return round2(Math.min(amount, amount * Math.min(value, 100) / 100));
  return round2(Math.min(amount, value));
}

// Resolve the fee structure whose session-start amounts apply to this student.
// Prefers the student's assigned structure (history-aware), then class/session match.
async function resolveStructure(schoolId: string, student: any, session: any) {
  const assignment = studentFeeAssignment(student, session.name, session.startDate);
  const assignedId = assignment?.feeStructureId;
  if (assignedId) {
    const structure: any = await FeeStructure.findOne({ _id: assignedId, schoolId }).lean();
    if (structure && feeStructureEligible(structure, { ...student, academicSessionName: session.name })) return structure;
  }
  const structures: any[] = await FeeStructure.find({
    schoolId,
    $or: [
      { classId: student.classId, $or: [{ academicSession: { $exists: false } }, { academicSession: session.name }] },
      { classScope: "ALL", $or: [{ academicSession: { $exists: false } }, { academicSession: session.name }] },
    ],
  }).sort({ isDefault: -1, createdAt: -1 }).limit(5).lean();
  return structures.find((st) => feeStructureEligible(st, { ...student, academicSessionName: session.name })) || null;
}

export interface VoucherPreviewResult {
  studentId: string;
  studentName: string;
  admissionNumber?: string;
  className?: string;
  sectionName?: string;
  lines: BuiltLine[];
  warnings: string[];
  totalPKR: number;
  discountPKR: number;
  arrearsPKR: number;
  existingVoucher: boolean;
  origin: "PROMOTED" | "NEW_ADMISSION" | "EXISTING";
  eligible: boolean;
}

async function arrearsFor(schoolId: string, studentId: any) {
  const agg: any[] = await FeeChallan.aggregate([
    { $match: { schoolId: new mongoose.Types.ObjectId(schoolId), studentId, isVoided: { $ne: true }, status: { $ne: "VOIDED" }, voucherKind: { $ne: SESSION_START_VOUCHER_KIND } } },
    { $group: { _id: null, total: { $sum: "$remainingAmountPKR" } } },
  ]);
  return round2(Number(agg[0]?.total) || 0);
}

async function originFor(schoolId: string, student: any, session: any): Promise<VoucherPreviewResult["origin"]> {
  const { StudentLifecycleEvent } = await import("../models/studentLifecycleEvent.model");
  const promoted = await StudentLifecycleEvent.exists({
    schoolId, studentId: student._id, eventType: "PLACEMENT_CHANGED", toSessionId: session._id,
  });
  if (promoted) return "PROMOTED";
  const sessionStart = session.startDate ? new Date(session.startDate).getTime() : 0;
  const sessionEnd = session.endDate ? new Date(session.endDate).getTime() : Date.now();
  const admitted = student.admissionDate && new Date(student.admissionDate).getTime() >= sessionStart && new Date(student.admissionDate).getTime() <= sessionEnd;
  const created = student.createdAt && new Date(student.createdAt).getTime() >= sessionStart && new Date(student.createdAt).getTime() <= sessionEnd;
  if (admitted || created) return "NEW_ADMISSION";
  return "EXISTING";
}

export async function buildVoucherPreview(
  schoolId: string,
  student: any,
  session: any,
  settings: VoucherSettings,
  opts: { isNewAdmission?: boolean; extraExcludedHeads?: string[] } = {},
): Promise<VoucherPreviewResult> {
  const warnings: string[] = [];
  const structure = await resolveStructure(schoolId, student, session);
  if (!structure) {
    return {
      studentId: String(student._id), studentName: student.name, admissionNumber: student.admissionNumber,
      className: student.className, sectionName: student.sectionName,
      lines: [], warnings: ["No eligible fee structure with session-start amounts for this class/session."],
      totalPKR: 0, discountPKR: 0, arrearsPKR: 0, existingVoucher: false,
      origin: "EXISTING", eligible: false,
    };
  }
  const structureCharges = structure.sessionStartCharges || [];
  const overrides = activeOverridesFor(student, session);
  const excluded = new Set([...(opts.extraExcludedHeads || [])]);
  for (const o of overrides) if (o.action === "OPT_OUT" || o.action === "WAIVE") excluded.add(o.headKey);

  const isNewAdmission = opts.isNewAdmission === true;
  const lines: BuiltLine[] = [];
  // Any active head may carry a session-start amount via the structure's
  // sessionStartCharges; admission-only heads (ADMISSION, first TUITION)
  // are restricted to new-admission vouchers.
  const relevantHeads = settings.feeHeads.filter((h) => h.active && (
    h.type !== "ONE_TIME_ADMISSION" && h.type !== "RECURRING_MONTHLY" ||
    (isNewAdmission && (h.type === "ONE_TIME_ADMISSION" || h.key === "TUITION"))
  ));

  // Mid-session admission proration applies to session-start one-time heads and first tuition.
  let proration = 1;
  if (isNewAdmission && settings.midSessionAdmission === "PRORATED" && session.startDate && session.endDate) {
    const totalMonths = Math.max(1, (new Date(session.endDate).getTime() - new Date(session.startDate).getTime()) / (1000 * 60 * 60 * 24 * 30.44));
    const remaining = Math.max(0, (new Date(session.endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24 * 30.44));
    proration = Math.min(1, Math.max(0, remaining / totalMonths));
  }
  if (isNewAdmission && settings.midSessionAdmission === "MANUAL") {
    warnings.push("Mid-session admission is set to Manual pricing — finance must set amounts before issuing.");
  }

  for (const head of relevantHeads) {
    if (excluded.has(head.key)) continue;
    let amount = 0;
    let label = head.label;
    let optional = head.optional;
    if (head.type === "RECURRING_MONTHLY" && head.key === "TUITION") {
      // First tuition month for new admissions comes from the structure's tuitionFee.
      if (!isNewAdmission) continue;
      amount = Number(structure.tuitionFee) || 0;
      label = `${head.label} (first month)`;
    } else {
      let charge = structureCharges.find((c: any) => c.headKey === head.key);
      // The legacy per-structure admissionFee doubles as the ADMISSION head amount.
      if (!charge && head.key === "ADMISSION" && Number(structure.admissionFee) > 0) {
        charge = { headKey: "ADMISSION", label: head.label, amount: Number(structure.admissionFee) };
      }
      if (!charge) {
        if (head.type === "ONE_TIME_SESSION_START" || head.type === "ONE_TIME_ADMISSION" || (isNewAdmission && head.key === "TUITION")) {
          warnings.push(`No amount configured for "${head.label}" on ${structure.title}.`);
        }
        continue;
      }
      amount = Number(charge.amount) || 0;
      label = charge.label || label;
      optional = charge.optional === true || optional;
    }
    if (isNewAdmission && settings.midSessionAdmission === "PRORATED") amount = round2(amount * proration);
    const headOverride = overrides.find((o: any) => o.headKey === head.key || o.headKey === "*");
    if (headOverride?.action === "WAIVE") {
      lines.push({ headKey: head.key, label, amountPKR: amount, discountPKR: amount, waived: true, optional });
      continue;
    }
    const discountPKR = applyDiscount(amount, headOverride);
    lines.push({ headKey: head.key, label, amountPKR: amount, discountPKR, waived: false, optional });
  }

  const totalPKR = round2(lines.reduce((s, l) => s + (l.waived ? 0 : l.amountPKR - l.discountPKR), 0));
  const discountPKR = round2(lines.reduce((s, l) => s + l.discountPKR, 0));
  const arrearsPKR = await arrearsFor(schoolId, student._id);
  if (!student.parentInfo?.fatherName && !student.parentInfo?.guardianName) {
    warnings.push("No guardian name on record.");
  }
  const existingVoucher = !!(await FeeChallan.exists({
    schoolId, studentId: student._id, voucherKind: SESSION_START_VOUCHER_KIND,
    sessionStartKey: new RegExp(`^SS:${session._id}`), isVoided: { $ne: true }, status: { $ne: "VOIDED" },
  }));
  const origin = await originFor(schoolId, student, session);
  return {
    studentId: String(student._id), studentName: student.name, admissionNumber: student.admissionNumber,
    className: student.className, sectionName: student.sectionName,
    lines, warnings, totalPKR, discountPKR, arrearsPKR, existingVoucher, origin,
    eligible: !existingVoucher && totalPKR >= 0,
  };
}

// ---------- Worklist ----------

export async function listWorklist(schoolId: string, query: {
  academicSessionId?: string; classId?: string; sectionId?: string;
  origin?: string; search?: string; page: number; limit: number;
}) {
  const settings = await getSchoolVoucherSettings(schoolId);
  assertVoucherEnabled(settings);
  const session: any = await AcademicSession.findOne({
    schoolId,
    ...(query.academicSessionId ? { _id: query.academicSessionId } : { isCurrent: true }),
  }).select("name _id startDate endDate isCurrent").lean();
  if (!session) throw { statusCode: 400, message: "Select an academic session." };

  const match: any = { schoolId, academicSessionId: session._id, status: "ACTIVE" };
  if (query.classId) match.classId = query.classId;
  if (query.sectionId) match.sectionId = query.sectionId;
  if (query.search) {
    const rx = literalSearch(query.search);
    match.$or = [{ name: { $regex: rx, $options: "i" } }, { admissionNumber: { $regex: rx, $options: "i" } }, { rollNumber: { $regex: rx, $options: "i" } }];
  }
  // Students who already hold an active session-start voucher for this session are excluded.
  const voucherKeys = await FeeChallan.distinct("studentId", {
    schoolId, voucherKind: SESSION_START_VOUCHER_KIND,
    sessionStartKey: new RegExp(`^SS:${session._id}`), isVoided: { $ne: true }, status: { $ne: "VOIDED" },
  });
  if (voucherKeys.length) match._id = { $nin: voucherKeys };

  const [total, students] = await Promise.all([
    Student.countDocuments(match),
    Student.find(match).sort({ className: 1, rollNumber: 1, name: 1 }).skip((query.page - 1) * query.limit).limit(query.limit)
      .select("name admissionNumber rollNumber classId className classCategoryName sectionId sectionName academicSessionId academicSessionName parentInfo.fatherName parentInfo.guardianName feeStructureId feeStructureTitle concessionType concessionValue scholarship feeStructureHistory sessionStartOverrides admissionDate createdAt status")
      .lean(),
  ]);

  const previews: VoucherPreviewResult[] = [];
  for (const s of students) {
    const p = await buildVoucherPreview(schoolId, s, session, settings);
    if (query.origin && query.origin !== "ALL" && p.origin !== query.origin) continue;
    previews.push(p);
  }
  return { session, settings, total, page: query.page, limit: query.limit, items: previews };
}

export async function previewVouchers(schoolId: string, query: {
  academicSessionId?: string; studentIds?: string[]; classId?: string; sectionId?: string; includeExisting?: boolean;
}) {
  const settings = await getSchoolVoucherSettings(schoolId);
  assertVoucherEnabled(settings);
  const session: any = await AcademicSession.findOne({
    schoolId,
    ...(query.academicSessionId ? { _id: query.academicSessionId } : { isCurrent: true }),
  }).select("name _id startDate endDate isCurrent").lean();
  if (!session) throw { statusCode: 400, message: "Select an academic session." };
  const match: any = { schoolId, academicSessionId: session._id, status: "ACTIVE" };
  if (query.studentIds?.length) match._id = { $in: query.studentIds };
  if (query.classId) match.classId = query.classId;
  if (query.sectionId) match.sectionId = query.sectionId;
  const students = await Student.find(match).limit(500)
    .select("name admissionNumber rollNumber classId className classCategoryName sectionId sectionName academicSessionId academicSessionName parentInfo.fatherName parentInfo.guardianName feeStructureId feeStructureTitle concessionType concessionValue scholarship feeStructureHistory sessionStartOverrides admissionDate createdAt status")
    .lean();
  const items: VoucherPreviewResult[] = [];
  for (const s of students) {
    const p = await buildVoucherPreview(schoolId, s, session, settings);
    if (p.existingVoucher && !query.includeExisting) continue;
    items.push(p);
  }
  return { session, settings, items };
}

// ---------- Generation job ----------

async function applyStudentOverrides(schoolId: string, actor: any, session: any, entries: any[] = []) {
  if (!entries.length) return;
  const students = await Student.find({ schoolId, _id: { $in: entries.map((e) => e.studentId) } })
    .select("sessionStartOverrides").lean();
  const byId = new Map(students.map((s: any) => [String(s._id), s]));
  const auditEntries: any[] = [];
  for (const entry of entries) {
    const student = byId.get(String(entry.studentId));
    if (!student) continue;
    const pushes: any[] = [];
    for (const head of entry.excludedHeads || []) {
      pushes.push({ academicSessionId: session._id, academicSession: session.name, headKey: head, action: "OPT_OUT", reason: "Excluded at voucher generation", setByUserId: actor.userId, setByName: actor.email || actor.name, setAt: new Date() });
    }
    for (const o of entry.overrides || []) {
      pushes.push({ academicSessionId: session._id, academicSession: session.name, ...o, setByUserId: actor.userId, setByName: actor.email || actor.name, setAt: new Date() });
    }
    if (!pushes.length) continue;
    await Student.updateOne({ _id: entry.studentId, schoolId }, { $push: { sessionStartOverrides: { $each: pushes } } });
    auditEntries.push({ studentId: entry.studentId, count: pushes.length });
  }
  if (auditEntries.length) {
    await AuditLog.create({
      schoolId, action: "SESSION_VOUCHER_OVERRIDES", resource: "FeeChallan",
      actorUserId: actor.userId, actorName: actor.email || actor.name || "Staff", actorEmail: actor.email || "", actorRole: actor.userType || "STAFF",
      details: `Applied ${auditEntries.reduce((n, e) => n + e.count, 0)} session-start override(s) across ${auditEntries.length} student(s) for session ${session.name}.`,
    });
  }
}

export async function createGenerationJob(schoolId: string, actor: any, input: {
  academicSessionId?: string; classId?: string; sectionId?: string; studentIds?: string[];
  origin?: string; studentOverrides?: any[];
}) {
  const settings = await getSchoolVoucherSettings(schoolId);
  assertVoucherEnabled(settings);
  const session: any = await AcademicSession.findOne({
    schoolId,
    ...(input.academicSessionId ? { _id: input.academicSessionId } : { isCurrent: true }),
  }).select("_id name").lean();
  if (!session) throw { statusCode: 400, message: "Select an academic session." };

  const active = await SessionStartVoucherJob.findOne({ schoolId, status: { $in: ["PENDING", "RUNNING"] } }).select("_id").lean();
  if (active) throw { statusCode: 409, message: "A session-start voucher job is already running for this school. Wait for it to finish or resume it." };

  await applyStudentOverrides(schoolId, actor, session, input.studentOverrides);

  const match: any = { schoolId, academicSessionId: session._id, status: "ACTIVE" };
  if (input.studentIds?.length) match._id = { $in: input.studentIds };
  if (input.classId) match.classId = input.classId;
  if (input.sectionId) match.sectionId = input.sectionId;
  const totalStudents = await Student.countDocuments(match);
  if (!totalStudents) throw { statusCode: 400, message: "No active students match the selected scope." };

  const job: any = await SessionStartVoucherJob.create({
    schoolId, status: "PENDING", kind: input.studentIds?.length ? "MANUAL" : "MANUAL",
    filters: {
      academicSessionId: String(session._id), classId: input.classId, sectionId: input.sectionId,
      studentIds: input.studentIds,
    },
    totalStudents, chunkSize: 100,
    requestedByUserId: actor.userId, requestedByName: actor.email || actor.name,
  });
  // Kick off processing asynchronously; the job is resumable via its cursor.
  setImmediate(() => { void processJobChunk(String(job._id)).catch((e) => console.error("[VOUCHER-JOB]", e?.message || e)); });
  return { jobId: String(job._id), totalStudents };
}

async function voucherKeyFor(studentId: any, sessionId: any, existingKeys: string[]) {
  const base = `SS:${sessionId}`;
  const used = new Set(existingKeys);
  if (!used.has(base)) return base;
  let n = 2;
  while (used.has(`${base}:R${n}`)) n++;
  return `${base}:R${n}`;
}

export async function processJobChunk(jobId: string, maxChunks = 20): Promise<{ done: boolean }> {
  const job: any = await SessionStartVoucherJob.findById(jobId);
  if (!job || !["PENDING", "RUNNING"].includes(job.status)) return { done: true };
  if (job.status === "PENDING") {
    job.status = "RUNNING"; job.startedAt = new Date();
    await job.save();
  }
  const schoolId = String(job.schoolId);
  const settings = await getSchoolVoucherSettings(schoolId);
  const session: any = await AcademicSession.findById(job.filters.academicSessionId).select("name _id startDate endDate").lean();
  if (!session) { job.status = "FAILED"; job.error = "Academic session no longer exists."; job.finishedAt = new Date(); await job.save(); return { done: true }; }

  const match: any = { schoolId: job.schoolId, academicSessionId: session._id, status: "ACTIVE" };
  if (job.filters.studentIds?.length) match._id = { $in: job.filters.studentIds };
  if (job.filters.classId) match.classId = job.filters.classId;
  if (job.filters.sectionId) match.sectionId = job.filters.sectionId;
  if (job.cursor) match._id = { ...(match._id || {}), $gt: job.cursor };

  let processed = 0;
  for (let chunk = 0; chunk < maxChunks; chunk++) {
    const students: any[] = await Student.find(match).sort({ _id: 1 }).limit(job.chunkSize)
      .select("name admissionNumber rollNumber classId className classCategoryName sectionId sectionName academicSessionId academicSessionName parentInfo fatherName feeStructureId feeStructureTitle concessionType concessionValue scholarship feeStructureHistory sessionStartOverrides admissionDate createdAt status")
      .lean();
    if (!students.length) break;
    for (const s of students) {
      try {
        const result = await issueVoucherForStudent(schoolId, s, session, settings, job.requestedByName);
        if (result.created) job.created += 1; else job.skipped += 1;
      } catch (e: any) {
        job.failed.push({ studentId: String(s._id), studentName: s.name, reason: String(e?.message || e).slice(0, 300) });
        if (job.failed.length > 500) job.failed = job.failed.slice(-500);
      }
      job.processedStudents += 1;
      job.cursor = s._id;
      processed++;
    }
    await job.save();
    if (students.length < job.chunkSize) break;
  }
  // Continue asynchronously if work remains.
  const remainingMatch: any = { schoolId: job.schoolId, academicSessionId: session._id, status: "ACTIVE", _id: { $gt: job.cursor } };
  if (job.filters.studentIds?.length) remainingMatch._id.$in = job.filters.studentIds;
  if (job.filters.classId) remainingMatch.classId = job.filters.classId;
  if (job.filters.sectionId) remainingMatch.sectionId = job.filters.sectionId;
  const remaining = await Student.countDocuments(remainingMatch);
  if (remaining > 0) {
    setImmediate(() => { void processJobChunk(String(job._id)).catch((e) => console.error("[VOUCHER-JOB]", e?.message || e)); });
  } else {
    job.status = "COMPLETED"; job.finishedAt = new Date(); await job.save();
    await AuditLog.create({
      schoolId: job.schoolId, action: "SESSION_VOUCHER_JOB_COMPLETED", resource: "FeeChallan",
      actorName: job.requestedByName || "System", actorEmail: "", actorRole: "STAFF",
      details: `Session-start voucher job finished: ${job.created} created, ${job.skipped} skipped, ${job.failed.length} failed of ${job.totalStudents}.`,
    });
  }
  return { done: remaining === 0 };
}

export async function getJob(schoolId: string, jobId: string) {
  const job = await SessionStartVoucherJob.findOne({ _id: jobId, schoolId }).lean();
  if (!job) throw { statusCode: 404, message: "Job not found." };
  return job;
}

async function issueVoucherForStudent(schoolId: string, student: any, session: any, settings: VoucherSettings, issuedByName?: string) {
  const preview = await buildVoucherPreview(schoolId, student, session, settings);
  if (preview.existingVoucher) return { created: false, reason: "exists" };
  if (!preview.lines.length && preview.totalPKR === 0 && preview.warnings.some((w) => w.includes("No eligible fee structure"))) {
    throw new Error("Missing fee structure for class/session.");
  }
  const structure = await resolveStructure(schoolId, student, session);
  const existingKeys: string[] = await FeeChallan.distinct("sessionStartKey", {
    schoolId, studentId: student._id, voucherKind: SESSION_START_VOUCHER_KIND,
    sessionStartKey: new RegExp(`^SS:${session._id}`),
  });
  const sessionStartKey = await voucherKeyFor(student._id, session._id, existingKeys.filter(Boolean) as string[]);
  const docId = createHash("sha256").update([schoolId, student._id, sessionStartKey].join("|")).digest("hex").slice(0, 24);
  const challanNumber = `SS-${createHash("sha256").update([schoolId, student._id, sessionStartKey].join("|")).digest("hex").slice(0, 20).toUpperCase()}`;
  const totalPKR = preview.totalPKR;
  const dueDate = session.startDate ? new Date(session.startDate) : new Date(Date.now() + 30 * 86400000);

  const feeBreakdown: any = {
    customCharges: preview.lines.map((l) => ({ label: l.label, amount: round2(l.amountPKR - l.discountPKR), feeComponentId: undefined })),
    admissionFee: preview.lines.filter((l) => l.headKey === "ADMISSION").reduce((s, l) => s + l.amountPKR - l.discountPKR, 0) || undefined,
    tuitionFee: preview.lines.filter((l) => l.headKey === "TUITION").reduce((s, l) => s + l.amountPKR - l.discountPKR, 0),
    examFee: 0, transportFee: 0, libraryFee: 0, computerFee: 0, otherCharges: 0,
    arrears: preview.arrearsPKR, lateFeeFine: 0,
    discount: preview.discountPKR,
  };
  if (feeBreakdown.admissionFee === undefined) delete feeBreakdown.admissionFee;

  try {
    await FeeChallan.findOneAndUpdate(
      { schoolId, studentId: student._id, sessionStartKey, voucherKind: SESSION_START_VOUCHER_KIND },
      {
        $setOnInsert: {
          _id: docId,
          schoolId,
          challanNumber,
          studentId: student._id,
          studentName: student.name,
          fatherName: student.parentInfo?.fatherName || student.parentInfo?.guardianName || "",
          feeStructureId: structure?._id,
          feeStructureTitle: structure?.title,
          rollNumber: student.rollNumber,
          admissionNumber: student.admissionNumber,
          classId: student.classId,
          className: student.className,
          classCategoryName: student.classCategoryName,
          sectionId: student.sectionId,
          sectionName: student.sectionName,
          academicSession: session.name,
          month: "SESSION_START",
          dueDate,
          previousBalance: preview.arrearsPKR,
          previousBalanceInformational: true,
          feeBreakdown,
          totalAmountPKR: totalPKR,
          paidAmountPKR: 0,
          remainingAmountPKR: totalPKR,
          status: totalPKR === 0 ? "ZERO_BALANCE" : "PENDING",
          voucherKind: SESSION_START_VOUCHER_KIND,
          sessionStartKey,
          feeHeadLines: preview.lines.map((l) => ({
            headKey: l.headKey, label: l.label, amountPKR: l.amountPKR,
            discountPKR: l.discountPKR || undefined, waived: l.waived || undefined, optional: l.optional || undefined,
          })),
          voucherSettingsSnapshot: { feeHeads: settings.feeHeads.map((h) => h.key), voucherCopies: settings.voucherCopies, labels: settings.voucherLabels },
          issuedByName,
          isVoided: false,
        },
      },
      { upsert: true, setDefaultsOnInsert: true },
    );
    return { created: true };
  } catch (e: any) {
    if (e?.code === 11000) return { created: false, reason: "duplicate" };
    throw e;
  }
}

// Single-student issuance used by admission flow (same engine, different trigger).
export async function issueVoucherNow(schoolId: string, studentId: string, actorName?: string) {
  const settings = await getSchoolVoucherSettings(schoolId);
  assertVoucherEnabled(settings);
  const student: any = await Student.findOne({ _id: studentId, schoolId }).lean();
  if (!student) throw { statusCode: 404, message: "Student not found." };
  const session: any = student.academicSessionId
    ? await AcademicSession.findOne({ _id: student.academicSessionId, schoolId }).lean()
    : await AcademicSession.findOne({ schoolId, isCurrent: true }).lean();
  if (!session) throw { statusCode: 400, message: "No academic session for this student." };
  const result = await issueVoucherForStudent(schoolId, student, session, settings, actorName);
  const challan = await FeeChallan.findOne({
    schoolId, studentId, voucherKind: SESSION_START_VOUCHER_KIND,
    sessionStartKey: new RegExp(`^SS:${session._id}`), isVoided: { $ne: true },
  }).sort({ createdAt: -1 }).lean();
  return { ...result, challan };
}

export async function getVoucherPrintData(schoolId: string, challanId: string) {
  const settings = await getSchoolVoucherSettings(schoolId);
  assertVoucherEnabled(settings);
  const challan: any = await FeeChallan.findOne({ _id: challanId, schoolId, voucherKind: SESSION_START_VOUCHER_KIND }).lean();
  if (!challan || challan.isVoided) throw { statusCode: 404, message: "Session-start voucher not found." };
  const { SchoolService } = await import("./school.service");
  const profile: any = await SchoolService.getSchoolProfile(schoolId);
  const snapshot = challan.voucherSettingsSnapshot || {};
  return {
    schoolName: profile?.name || "",
    schoolAddress: profile?.address || "",
    schoolPhone: profile?.phone || "",
    schoolLogoUrl: profile?.logoUrl || "",
    challanNumber: challan.challanNumber,
    issueDate: challan.createdAt,
    dueDate: challan.dueDate,
    studentName: challan.studentName,
    fatherName: challan.fatherName,
    className: challan.className,
    sectionName: challan.sectionName,
    academicSession: challan.academicSession,
    lines: (challan.feeHeadLines || []).map((l: any) => ({ label: l.label, amountPKR: l.amountPKR, discountPKR: l.discountPKR, waived: l.waived, optional: l.optional })),
    previousBalance: challan.previousBalanceInformational ? challan.previousBalance : 0,
    totalPKR: challan.totalAmountPKR,
    discountPKR: challan.feeBreakdown?.discount || 0,
    paymentInstructions: settings.paymentInstructions || profile?.bankDetails?.instructions || "",
    copies: (snapshot.voucherCopies as 2 | 3 | 4) || settings.voucherCopies,
    copyLabels: (snapshot.labels as string[]) || settings.voucherLabels,
  };
}

export async function getVoucherSummary(schoolId: string) {
  const settings = await getSchoolVoucherSettings(schoolId);
  assertVoucherEnabled(settings);
  const rows: any[] = await FeeChallan.aggregate([
    { $match: { schoolId: new mongoose.Types.ObjectId(schoolId), voucherKind: SESSION_START_VOUCHER_KIND, isVoided: { $ne: true } } },
    { $group: {
      _id: null,
      generated: { $sum: 1 },
      collectedPKR: { $sum: "$paidAmountPKR" },
      pendingPKR: { $sum: { $cond: [{ $in: ["$status", ["PENDING", "PARTIAL", "OVERDUE"]] }, "$remainingAmountPKR", 0] } },
      paidCount: { $sum: { $cond: [{ $eq: ["$status", "PAID"] }, 1, 0] } },
      pendingCount: { $sum: { $cond: [{ $in: ["$status", ["PENDING", "PARTIAL", "OVERDUE"]] }, 1, 0] } },
    } },
  ]);
  const r = rows[0] || {};
  return {
    generated: Number(r.generated) || 0,
    collectedCount: Number(r.paidCount) || 0,
    pendingCount: Number(r.pendingCount) || 0,
    collectedPKR: Math.round(Number(r.collectedPKR || 0) * 100) / 100,
    pendingPKR: Math.round(Number(r.pendingPKR || 0) * 100) / 100,
  };
}

export async function listSessionStartChallans(schoolId: string, query: {
  academicSession?: string; classId?: string; sectionId?: string; status?: string;
  page: number; limit: number;
}) {
  const settings = await getSchoolVoucherSettings(schoolId);
  assertVoucherEnabled(settings);
  const match: any = { schoolId, voucherKind: SESSION_START_VOUCHER_KIND, isVoided: { $ne: true } };
  if (query.academicSession) match.academicSession = query.academicSession;
  if (query.classId) match.classId = query.classId;
  if (query.sectionId) {
    const { SectionModel } = await import("../models/classSection.model");
    const section: any = await SectionModel.findOne({ _id: query.sectionId, schoolId }).select("name").lean();
    if (!section) throw { statusCode: 400, message: "Choose a section belonging to this school." };
    match.sectionName = section.name;
  }
  if (query.status) match.status = query.status;
  const [total, items] = await Promise.all([
    FeeChallan.countDocuments(match),
    FeeChallan.find(match).sort({ createdAt: -1 }).skip((query.page - 1) * query.limit).limit(query.limit).lean(),
  ]);
  return { total, page: query.page, limit: query.limit, items };
}
