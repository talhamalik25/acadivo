import assert from "node:assert/strict";
import crypto from "node:crypto";
import test from "node:test";
import { isLocalMongoUri } from "../src/server/utils/localMongoUri";

const enabled = process.env.RUN_FINANCE_DIRECTORY_DB_TESTS === "1";
const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27018/acadivo_finance_directory_test";

test("generated challans appear in the pending directory, collection updates totals, generation stays idempotent", { skip: !enabled }, async () => {
  assert.equal(isLocalMongoUri(uri), true, "Finance directory tests may only use a localhost MongoDB URI.");
  process.env.JWT_ACCESS_SECRET ||= "local-finance-directory-access-secret-0001";
  process.env.JWT_REFRESH_SECRET ||= "local-finance-directory-refresh-secret-0002";

  const mongoose = (await import("mongoose")).default;
  const dbName = "acadivo_finance_dir_" + crypto.randomBytes(6).toString("hex");
  await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 8000 });
  const database = mongoose.connection.db!;
  let safeToDrop = false;

  try {
    const existing = await database.listCollections().toArray();
    assert.equal(existing.length, 0, "Refusing to use a non-empty finance directory test database.");
    safeToDrop = true;

    const [{ School }, { AcademicSession }, { ClassModel }, { Student }, { FeeStructure, FeeChallan }, { FinanceService }] = await Promise.all([
      import("../src/server/models/school.model"),
      import("../src/server/models/academicSession.model"),
      import("../src/server/models/classSection.model"),
      import("../src/server/models/student.model"),
      import("../src/server/models/fee.model"),
      import("../src/server/services/finance.service"),
    ]);

    const school = await School.create({ name: "Synthetic Directory School", code: "synthetic-directory", email: "directory@example.invalid", phone: "+923000000003", address: "Fixture only", studentCountRange: "1-100", teacherCount: 1, plan: "PROFESSIONAL", registrationType: "paid", status: "ACTIVE" });
    const schoolId = String(school._id);
    const sessionName = "2026–2027";
    const session = await AcademicSession.create({ schoolId, name: sessionName, startDate: new Date("2026-04-01"), endDate: new Date("2027-03-31"), isCurrent: true });
    const klass = await ClassModel.create({ schoolId, name: "Grade 5", code: "G5" });
    const structure = await FeeStructure.create({ schoolId, title: "Grade 5 Standard Fee", classId: klass._id, className: "Grade 5", academicSession: sessionName, tuitionFee: 1000, totalMonthlyFee: 1000, dueDateDay: 28 });

    const studentPayload = (index: number) => ({
      schoolId,
      studentId: `SYN-DIR-${index}`,
      admissionNumber: `SYN-DIR-${index}`,
      name: `Synthetic Student ${index}`,
      dob: new Date("2015-01-01"),
      gender: "Other",
      classId: klass._id,
      className: "Grade 5",
      rollNumber: String(index),
      admissionDate: new Date(),
      academicSessionId: session._id,
      academicSessionName: sessionName,
      address: "Fixture",
      parentInfo: { fatherName: `Synthetic Guardian ${index}`, fatherPhone: "03000000000" },
      emergencyContact: { name: "Synthetic Contact", phone: "03000000001", relation: "Parent" },
      feeStructureId: structure._id,
      status: "ACTIVE",
    });
    const students = await Student.create([studentPayload(1), studentPayload(2), studentPayload(3)]);

    // A legacy/imported challan whose month uses the "Month YYYY" format must still match the "2026-12" filter.
    const legacyChallan = await FeeChallan.create({
      schoolId, challanNumber: "SYN-DIR-LEGACY-001", studentId: students[1]._id, studentName: students[1].name, fatherName: "Synthetic Guardian 2",
      rollNumber: "2", admissionNumber: students[1].admissionNumber, classId: klass._id, className: "Grade 5", sectionName: "A",
      academicSession: sessionName, month: "December 2026", dueDate: new Date("2027-01-10T00:00:00Z"),
      feeBreakdown: { tuitionFee: 500 }, totalAmountPKR: 500, paidAmountPKR: 0, remainingAmountPKR: 500, status: "PENDING",
      lateFeeFinePolicy: { model: "DISABLED", type: "FIXED", amount: 0 },
    });

    const generated = await FinanceService.generateBulkChallans(schoolId, String(klass._id), "2026-12", { academicSessionId: String(session._id) });
    assert.equal(generated.createdCount, 2, "Two new challans expected; the legacy-month challan counts as existing for student 2.");
    assert.equal(generated.existingCount, 1);

    const repeated = await FinanceService.generateBulkChallans(schoolId, String(klass._id), "2026-12", { academicSessionId: String(session._id) });
    assert.equal(repeated.createdCount, 0);
    assert.equal(repeated.existingCount, 3);
    assert.equal(await FeeChallan.countDocuments({ schoolId, academicSession: sessionName }), 3, "Re-running generation must not duplicate challans.");

    const pendingAll = await FinanceService.getChallanDirectory(schoolId, { status: "OUTSTANDING" });
    assert.equal(pendingAll.total, 3);
    assert.equal(pendingAll.totals?.studentCount, 3);
    assert.equal(pendingAll.totals?.payableTotalPKR, 2500);
    assert.ok(pendingAll.items.every((item: any) => ["UNPAID", "OVERDUE", "PARTIALLY_PAID"].includes(item.directoryStatus)));

    const pendingMonth = await FinanceService.getChallanDirectory(schoolId, { status: "OUTSTANDING", month: "2026-12" });
    assert.equal(pendingMonth.total, 3, "Legacy 'December 2026' month value must match the 2026-12 filter.");
    assert.ok(pendingMonth.items.some((item: any) => String(item._id) === String(legacyChallan._id)));

    const unpaidOnly = await FinanceService.getChallanDirectory(schoolId, { status: "UNPAID", month: "2026-12" });
    assert.equal(unpaidOnly.total, 3);

    const firstChallan = await FeeChallan.findOne({ schoolId, studentId: students[0]._id, academicSession: sessionName });
    assert.ok(firstChallan);
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());
    await FinanceService.collectPayment(schoolId, String(firstChallan!._id), { amountPKR: 400, paymentMethod: "Cash", requestId: "00000000-0000-4000-8000-000000000011", paymentDate: today }, "Synthetic Collector");

    const afterCollect = await FinanceService.getChallanDirectory(schoolId, { status: "OUTSTANDING", month: "2026-12" });
    assert.equal(afterCollect.totals?.payableTotalPKR, 2100, "Partial payment must reduce the outstanding total.");
    assert.equal(afterCollect.totals?.studentCount, 3);
    const collectedRow = afterCollect.items.find((item: any) => String(item._id) === String(firstChallan!._id));
    assert.equal(collectedRow?.directoryStatus, "PARTIALLY_PAID");
    const unpaidAfter = await FinanceService.getChallanDirectory(schoolId, { status: "UNPAID", month: "2026-12" });
    assert.equal(unpaidAfter.total, 2, "Partially paid challan must leave the unpaid-only list.");

    const roster = await FinanceService.getCollectionDirectory(schoolId, { month: "2026-12", academicSessionId: String(session._id) });
    const legacyRow = roster.students.find((row: any) => String(row._id) === String(students[1]._id));
    assert.ok(legacyRow?.challanIds?.includes(String(legacyChallan._id)), "Collection directory must surface the legacy-month challan.");
    const partialRosterRow = roster.students.find((row: any) => String(row._id) === String(students[0]._id));
    assert.equal(partialRosterRow?.paymentStatus, "PARTIALLY_PAID");
    assert.equal(partialRosterRow?.paidAmountPKR, 400);
    assert.equal(partialRosterRow?.remainingAmountPKR, 600);

    await FinanceService.collectPayment(schoolId, String(firstChallan!._id), { amountPKR: 600, paymentMethod: "Cash", requestId: "00000000-0000-4000-8000-000000000012", paymentDate: today }, "Synthetic Collector");
    const afterFullCollect = await FinanceService.getChallanDirectory(schoolId, { status: "OUTSTANDING", month: "2026-12" });
    assert.equal(afterFullCollect.total, 2, "Fully paid challan must leave the pending directory.");
    assert.equal(afterFullCollect.totals?.payableTotalPKR, 1500);
    const rosterAfterFull = await FinanceService.getCollectionDirectory(schoolId, { month: "2026-12", academicSessionId: String(session._id) });
    const paidRosterRow = rosterAfterFull.students.find((row: any) => String(row._id) === String(students[0]._id));
    assert.equal(paidRosterRow?.paymentStatus, "PAID");
    assert.equal(paidRosterRow?.paidAmountPKR, 1000);
    assert.equal(paidRosterRow?.remainingAmountPKR, 0);

    const otherSchool = await School.create({ name: "Other Synthetic School", code: "synthetic-other", email: "other@example.invalid", phone: "+923000000004", address: "Fixture only", studentCountRange: "1-100", teacherCount: 1, plan: "PROFESSIONAL", registrationType: "paid", status: "ACTIVE" });
    const isolated = await FinanceService.getChallanDirectory(String(otherSchool._id), { status: "OUTSTANDING" });
    assert.equal(isolated.total, 0, "Another tenant must not see these challans.");
    const isolatedRoster = await FinanceService.getCollectionDirectory(String(otherSchool._id), { month: "2026-12", academicSessionId: String(session._id) }).then(() => null, (error: any) => error);
    assert.ok(isolatedRoster, "Collection directory must reject a session belonging to another school.");
  } finally {
    if (safeToDrop) await database.dropDatabase();
    await mongoose.disconnect();
  }
});
