// One-off backfill: assign each student's class fee structure where missing.
// Mirrors the fields written by SchoolAdminService.createStudent (initial assignment).
// LOCAL DATABASE ONLY — refuses remote URIs.
import mongoose, { Types } from "mongoose";
import { isLocalMongoUri } from "../src/server/utils/localMongoUri";

const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27018/acadivo_local?replicaSet=acadivoDemo";
if (!isLocalMongoUri(uri)) throw new Error("Refusing to run against a remote database.");

function eligible(structure: any, student: any, sessionName: string) {
  const scope = structure?.classScope || "SPECIFIC";
  return !!structure &&
    (scope === "ALL" || String(structure.classId) === String(student.classId)) &&
    (!structure.sectionId || String(structure.sectionId) === String(student.sectionId)) &&
    (!structure.academicSession || structure.academicSession === (student.academicSessionName || sessionName));
}

(async () => {
  await mongoose.connect(uri);
  const db = mongoose.connection.db!;
  const schools = await db.collection("schools").find({}, { projection: { name: 1 } }).toArray();
  let assigned = 0, skipped = 0, noStructure = 0;
  const skippedNames: string[] = [];

  for (const school of schools) {
    const schoolId = school._id;
    const structures = await db.collection("feestructures").find({ schoolId }).sort({ createdAt: -1 }).toArray();
    const sessions = await db.collection("academicsessions").find({ schoolId, isCurrent: true }).toArray();
    const sessionName = sessions[0]?.name as string | undefined;
    const students = await db.collection("students").find({
      schoolId,
      $or: [{ feeStructureId: { $exists: false } }, { feeStructureId: null }],
    }).toArray();

    for (const s of students) {
      const candidates = structures.filter((st) => eligible(st, s, sessionName || ""));
      const chosen = candidates.find((st) => st.isDefault) || candidates[0];
      if (!chosen) { noStructure++; skippedNames.push(`${s.name} (${s.className || "?"})`); continue; }
      const effectiveDate = s.admissionDate || s.createdAt || new Date();
      const session = s.academicSessionName || sessionName || "";
      await db.collection("students").updateOne({ _id: s._id }, {
        $set: {
          feeStructureId: chosen._id,
          feeStructureTitle: chosen.title,
          concessionType: "FIXED",
          concessionValue: 0,
          concessionReason: "",
          feeStructureHistory: [{
            newFeeStructureId: chosen._id,
            newFeeStructureTitle: chosen.title,
            newConcessionType: "FIXED",
            newConcessionValue: 0,
            concessionReason: "",
            effectiveDate,
            academicSession: session,
            reason: "Initial assignment",
            changedBy: "system-backfill",
          }],
        },
      });
      assigned++;
    }
    console.log(`${school.name}: ${students.length} unassigned students processed`);
  }
  console.log(`\nAssigned: ${assigned}, no matching structure: ${noStructure}`);
  if (skippedNames.length) console.log("Skipped:", skippedNames.slice(0, 20).join(", "), skippedNames.length > 20 ? `… +${skippedNames.length - 20} more` : "");
  await mongoose.disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
