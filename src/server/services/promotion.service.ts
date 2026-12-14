import mongoose from "mongoose";
import { Student } from "../models/student.model";
import { AcademicSession } from "../models/academicSession.model";
import { ClassModel, SectionModel } from "../models/classSection.model";
import { StudentLifecycleEvent } from "../models/studentLifecycleEvent.model";
import { FeeChallan } from "../models/fee.model";
import { AuditLog } from "../models/auditLog.model";
import { literalSearch } from "../utils/search.util";

export type PromotionAction = "PROMOTE" | "REPEAT" | "LEFT";

async function arrearsForStudents(schoolId: string, studentIds: any[]) {
  const rows: any[] = await FeeChallan.aggregate([
    { $match: { schoolId: new mongoose.Types.ObjectId(schoolId), studentId: { $in: studentIds }, isVoided: { $ne: true }, status: { $ne: "VOIDED" } } },
    { $group: { _id: "$studentId", total: { $sum: "$remainingAmountPKR" } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), Math.round(Number(r.total) * 100) / 100]));
}

export async function previewPromotion(schoolId: string, input: {
  fromSessionId: string; toSessionId: string; classId?: string; sectionId?: string;
  studentIds?: string[]; search?: string;
}) {
  const [fromSession, toSession] = await Promise.all([
    AcademicSession.findOne({ _id: input.fromSessionId, schoolId }).select("name _id").lean(),
    AcademicSession.findOne({ _id: input.toSessionId, schoolId }).select("name _id startDate endDate").lean(),
  ]);
  if (!fromSession || !toSession) throw { statusCode: 400, message: "Select valid from/to academic sessions belonging to this school." };
  if (String(fromSession._id) === String(toSession._id)) throw { statusCode: 400, message: "From and to sessions must be different." };

  const match: any = { schoolId, academicSessionId: fromSession._id, status: "ACTIVE" };
  if (input.classId) match.classId = input.classId;
  if (input.sectionId) match.sectionId = input.sectionId;
  if (input.studentIds?.length) match._id = { $in: input.studentIds };
  if (input.search) {
    const rx = literalSearch(input.search);
    match.$or = [{ name: { $regex: rx, $options: "i" } }, { admissionNumber: { $regex: rx, $options: "i" } }, { rollNumber: { $regex: rx, $options: "i" } }];
  }
  const students = await Student.find(match).sort({ className: 1, sectionName: 1, rollNumber: 1 }).limit(2000)
    .select("name admissionNumber rollNumber classId className classCategoryName sectionId sectionName academicSessionId academicSessionName status")
    .lean();
  const arrears = await arrearsForStudents(schoolId, students.map((s: any) => s._id));
  return {
    fromSession, toSession,
    items: students.map((s: any) => ({
      studentId: String(s._id),
      name: s.name,
      admissionNumber: s.admissionNumber,
      rollNumber: s.rollNumber,
      classId: String(s.classId), className: s.className,
      sectionId: s.sectionId ? String(s.sectionId) : null, sectionName: s.sectionName || null,
      arrearsPKR: arrears.get(String(s._id)) || 0,
      suggestedAction: "PROMOTE" as PromotionAction,
    })),
    total: students.length,
  };
}

export async function confirmPromotion(schoolId: string, actor: any, input: {
  toSessionId: string; reason: string; voidUnpaidSessionVouchers?: boolean;
  decisions: Array<{ studentId: string; action: PromotionAction; toClassId?: string; toSectionId?: string }>;
}) {
  const toSession: any = await AcademicSession.findOne({ _id: input.toSessionId, schoolId }).select("name _id").lean();
  if (!toSession) throw { statusCode: 400, message: "Select a valid target academic session." };

  // Validate all referenced classes/sections belong to this school up front.
  const classIds = [...new Set(input.decisions.map((d) => d.toClassId).filter(Boolean))] as string[];
  const sectionIds = [...new Set(input.decisions.map((d) => d.toSectionId).filter(Boolean))] as string[];
  const [classes, sections] = await Promise.all([
    ClassModel.find({ _id: { $in: classIds }, schoolId }).select("name").lean(),
    SectionModel.find({ _id: { $in: sectionIds }, schoolId }).select("name classId").lean(),
  ]);
  const classMap = new Map(classes.map((c: any) => [String(c._id), c]));
  const sectionMap = new Map(sections.map((s: any) => [String(s._id), s]));

  const results: Array<{ studentId: string; name?: string; status: "APPLIED" | "SKIPPED" | "FAILED"; reason?: string }> = [];
  const appliedStudentIds: string[] = [];
  const now = new Date();

  for (const decision of input.decisions) {
    const student: any = await Student.findOne({ _id: decision.studentId, schoolId }).lean();
    if (!student) { results.push({ studentId: decision.studentId, status: "FAILED", reason: "Student not found in this school." }); continue; }
    if (student.status !== "ACTIVE") { results.push({ studentId: decision.studentId, name: student.name, status: "SKIPPED", reason: `Student status is ${student.status}.` }); continue; }

    try {
      if (decision.action === "LEFT") {
        // Mark left; unpaid session-start vouchers may be voided (audited, never deleted).
        const updated = await Student.findOneAndUpdate(
          { _id: student._id, schoolId, status: "ACTIVE", updatedAt: student.updatedAt },
          { $set: { status: "LEFT" } },
          { new: true },
        );
        if (!updated) { results.push({ studentId: decision.studentId, name: student.name, status: "FAILED", reason: "Student record changed concurrently; retry." }); continue; }
        let voided = 0;
        if (input.voidUnpaidSessionVouchers) {
          const res: any = await FeeChallan.updateMany(
            { schoolId, studentId: student._id, voucherKind: "SESSION_START", isVoided: { $ne: true }, status: { $in: ["PENDING", "PARTIAL", "OVERDUE"] }, remainingAmountPKR: { $gt: 0 } },
            { $set: { isVoided: true, status: "VOIDED", voidReason: `Student left school. ${input.reason}`.slice(0, 500), voidedAt: now } },
          );
          voided = res?.modifiedCount || 0;
        }
        await StudentLifecycleEvent.create({
          schoolId, studentId: student._id, eventType: "STATUS_CHANGED",
          fromStatus: "ACTIVE", toStatus: "LEFT", reason: input.reason, effectiveAt: now,
          performedByUserId: actor.userId, performedByName: actor.email || actor.name || "Staff",
        });
        results.push({ studentId: decision.studentId, name: student.name, status: "APPLIED", reason: voided ? `Left; ${voided} unpaid voucher(s) voided.` : "Left." });
        appliedStudentIds.push(String(student._id));
        continue;
      }

      // PROMOTE / REPEAT — resolve target placement.
      const targetClassId = decision.action === "REPEAT" ? student.classId : (decision.toClassId || student.classId);
      const targetClass: any = classMap.get(String(targetClassId)) ||
        (String(targetClassId) === String(student.classId) ? { _id: student.classId, name: student.className } : null);
      if (!targetClass) { results.push({ studentId: decision.studentId, name: student.name, status: "FAILED", reason: "Target class not found in this school." }); continue; }

      let targetSectionId = decision.toSectionId || student.sectionId || null;
      let targetSectionName = student.sectionName || null;
      if (decision.toSectionId) {
        const sec: any = sectionMap.get(String(decision.toSectionId));
        if (!sec) { results.push({ studentId: decision.studentId, name: student.name, status: "FAILED", reason: "Target section not found in this school." }); continue; }
        if (String(sec.classId) !== String(targetClassId)) { results.push({ studentId: decision.studentId, name: student.name, status: "FAILED", reason: "Target section does not belong to the target class." }); continue; }
        targetSectionName = sec.name;
      } else if (String(targetClassId) !== String(student.classId)) {
        // Class changed without an explicit section — find the student's existing
        // section only if it exists in the new class; otherwise require one.
        const existingSection: any = student.sectionId
          ? await SectionModel.findOne({ _id: student.sectionId, classId: targetClassId, schoolId }).select("name").lean()
          : null;
        if (existingSection) { targetSectionId = existingSection._id; targetSectionName = existingSection.name; }
        else { results.push({ studentId: decision.studentId, name: student.name, status: "FAILED", reason: "Choose a section in the destination class." }); continue; }
      }

      // Idempotent: already at the requested placement → skip.
      const alreadyThere = String(student.academicSessionId) === String(toSession._id) &&
        String(student.classId) === String(targetClassId) &&
        String(student.sectionId || "") === String(targetSectionId || "");
      if (alreadyThere) { results.push({ studentId: decision.studentId, name: student.name, status: "SKIPPED", reason: "Already at the requested placement." }); continue; }

      const $set: any = {
        classId: targetClassId, className: targetClass.name,
        sectionId: targetSectionId, sectionName: targetSectionName,
        academicSessionId: toSession._id, academicSessionName: toSession.name,
      };
      const updated = await Student.findOneAndUpdate(
        { _id: student._id, schoolId, updatedAt: student.updatedAt },
        { $set },
        { new: true },
      );
      if (!updated) { results.push({ studentId: decision.studentId, name: student.name, status: "FAILED", reason: "Student record changed concurrently; retry." }); continue; }

      await StudentLifecycleEvent.create({
        schoolId, studentId: student._id, eventType: "PLACEMENT_CHANGED",
        fromClassId: student.classId, toClassId: targetClassId,
        fromSectionId: student.sectionId, toSectionId: targetSectionId,
        fromSessionId: student.academicSessionId, toSessionId: toSession._id,
        reason: `${decision.action}: ${input.reason}`.slice(0, 500), effectiveAt: now,
        performedByUserId: actor.userId, performedByName: actor.email || actor.name || "Staff",
      });
      results.push({ studentId: decision.studentId, name: student.name, status: "APPLIED" });
      appliedStudentIds.push(String(student._id));
    } catch (e: any) {
      results.push({ studentId: decision.studentId, name: student.name, status: "FAILED", reason: String(e?.message || e).slice(0, 300) });
    }
  }

  await AuditLog.create({
    schoolId, action: "ACADEMIC_PROMOTION", resource: "Student",
    actorUserId: actor.userId, actorName: actor.email || actor.name || "Staff", actorEmail: actor.email || "", actorRole: actor.userType || "STAFF",
    details: `Session rollover to ${toSession.name}: ${results.filter((r) => r.status === "APPLIED").length} applied, ${results.filter((r) => r.status === "SKIPPED").length} skipped, ${results.filter((r) => r.status === "FAILED").length} failed. Reason: ${input.reason}`,
    entityId: toSession._id ? String(toSession._id) : undefined,
    newValue: { appliedStudentIds: appliedStudentIds.slice(0, 500), counts: { applied: results.filter((r) => r.status === "APPLIED").length, skipped: results.filter((r) => r.status === "SKIPPED").length, failed: results.filter((r) => r.status === "FAILED").length } },
  });

  return {
    toSession,
    applied: results.filter((r) => r.status === "APPLIED").length,
    skipped: results.filter((r) => r.status === "SKIPPED").length,
    failed: results.filter((r) => r.status === "FAILED").length,
    results,
  };
}
