import assert from "node:assert/strict";
import test from "node:test";
import { receiptSlipSettingsSchema } from "../src/lib/challan-template";

/**
 * Isolated, replica-set-backed test proving that:
 *  - receipt-slip settings are tenant-scoped (School A never affects School B),
 *  - a payment is recorded even when slip printing is off,
 *  - the first slip print is audited and a later print is marked DUPLICATE,
 *  - double-submitting a payment never creates two receipts.
 *
 * Skipped unless the dedicated isolated database is available.
 */
const enabled = process.env.RUN_RECEIPT_SLIP_DB_TESTS === "1";

test("receipt slip print audit, tenant scoping and idempotent collection", { skip: !enabled }, async () => {
  const uri = process.env.MONGODB_URI || "";
  assert.equal(
    uri,
    "mongodb://127.0.0.1:27018/acadivo_receipt_slip_tx_test?replicaSet=rsFinanceTest",
    "Receipt slip integration test requires its named isolated replica-set database.",
  );
  process.env.JWT_ACCESS_SECRET ||= "local-receipt-slip-test-access-secret-0001";
  process.env.JWT_REFRESH_SECRET ||= "local-receipt-slip-test-refresh-secret-0002";
  const mongoose = (await import("mongoose")).default;
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  const db = mongoose.connection.db!;
  let safeToDrop = false;
  try {
    const existing = await db.listCollections().toArray();
    const nonEmpty = await Promise.all(
      existing.map(async (c) => ({ name: c.name, count: await db.collection(c.name).countDocuments({}) })),
    );
    assert.deepEqual(nonEmpty.filter((c) => c.count > 0), [], "Refusing to run against a non-empty receipt slip test database.");
    safeToDrop = true;

    const [{ School }, { FeeChallan, FeePayment }, { FinanceService }, { ReceiptSlipAudit }, { AuditLog }] =
      await Promise.all([
        import("../src/server/models/school.model"),
        import("../src/server/models/fee.model"),
        import("../src/server/services/finance.service"),
        import("../src/server/models/receiptSlipAudit.model"),
        import("../src/server/models/auditLog.model"),
      ]);

    const makeSchool = (name: string, code: string) =>
      School.create({
        name,
        code,
        email: `${code}@example.invalid`,
        phone: "+923000000010",
        address: "Fixture only",
        studentCountRange: "1-100",
        teacherCount: 1,
        plan: "PROFESSIONAL",
        registrationType: "paid",
        status: "ACTIVE",
      });

    const schoolA = await makeSchool("Receipt Slip School A", "receipt-slip-a");
    const schoolB = await makeSchool("Receipt Slip School B", "receipt-slip-b");
    const schoolAId = String(schoolA._id);
    const schoolBId = String(schoolB._id);

    // --- Tenant scoping: School A's slip settings never leak into School B. ---
    const settingsA = receiptSlipSettingsSchema.parse({ behavior: "NEVER", slipSize: "58MM", copies: 2 });
    await School.findOneAndUpdate(
      { _id: schoolA._id },
      { $set: { "documentSettings.receiptSlipSettings": settingsA }, $inc: { documentSettingsRevision: 1 } },
      { new: true },
    );
    const storedA: any = await School.findById(schoolA._id).lean();
    const storedB: any = await School.findById(schoolB._id).lean();
    assert.equal(storedA.documentSettings?.receiptSlipSettings?.behavior, "NEVER");
    assert.equal(storedA.documentSettings?.receiptSlipSettings?.slipSize, "58MM");
    assert.equal(storedB.documentSettings?.receiptSlipSettings, undefined, "School B must not inherit School A's setting.");

    // --- Payment is recorded even when slip printing is off (behavior NEVER). ---
    const challan = await FeeChallan.create({
      schoolId: schoolAId,
      challanNumber: "RECEIPT-SLIP-001",
      studentId: new mongoose.Types.ObjectId(),
      studentName: "Synthetic Student",
      fatherName: "Synthetic Guardian",
      rollNumber: "1",
      admissionNumber: "RS-001",
      classId: new mongoose.Types.ObjectId(),
      className: "Synthetic Class",
      sectionName: "A",
      academicSession: "2026-27",
      month: "2026-11",
      dueDate: new Date("2027-01-20T00:00:00Z"),
      feeBreakdown: { tuitionFee: 100 },
      totalAmountPKR: 100,
      paidAmountPKR: 0,
      remainingAmountPKR: 100,
      status: "PENDING",
      lateFinePolicyModel: "DISABLED",
      lateFeeFinePolicy: { model: "DISABLED", type: "FIXED", amount: 0 },
      documentSnapshot: { school: { name: schoolA.name }, student: { name: "Synthetic Student" } },
    });
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());

    const blocked = await FinanceService.collectPayment(
      schoolAId,
      String(challan._id),
      { amountPKR: 100, paymentMethod: "Cash", requestId: "00000000-0000-4000-8000-0000000000a1", paymentDate: today },
      "Synthetic Collector",
    );
    assert.equal(blocked.remainingAmountPKR, 0);
    const recorded: any = await FeePayment.findOne({ schoolId: schoolAId, challanId: challan._id }).lean();
    assert.ok(recorded?.receiptNumber, "A receipt record must exist even though slip printing is NEVER.");
    assert.equal(await ReceiptSlipAudit.countDocuments({ schoolId: schoolAId, receiptId: recorded!._id }), 0, "No slip print audit until a slip is actually printed.");

    // --- First print is audited; a later print is marked DUPLICATE. ---
    const firstPrint = await FinanceService.recordReceiptSlipPrint(schoolAId, String(recorded!._id), "80MM", {
      userId: "synthetic-user",
      name: "Synthetic Finance",
    });
    assert.equal(firstPrint.isDuplicate, false);
    assert.equal(firstPrint.printCount, 1);

    const reprint = await FinanceService.recordReceiptSlipPrint(schoolAId, String(recorded!._id), "A4", {
      userId: "synthetic-user",
      name: "Synthetic Finance",
    });
    assert.equal(reprint.isDuplicate, true, "A second print of the same receipt is a DUPLICATE.");
    assert.equal(reprint.printCount, 2);

    const audits = await ReceiptSlipAudit.find({ schoolId: schoolAId, receiptId: recorded!._id }).sort({ createdAt: 1 }).lean();
    assert.equal(audits.length, 2);
    assert.deepEqual(audits.map((a) => a.size), ["80MM", "A4"]);
    assert.deepEqual(audits.map((a) => a.isDuplicate), [false, true]);
    assert.equal(audits[0].userId, "synthetic-user");
    assert.ok(await AuditLog.exists({ schoolId: schoolAId, action: "FEE_RECEIPT_SLIP_PRINTED" }), "Slip printing must be mirrored into the audit log.");

    // The recorded payment is never modified by printing a slip.
    const untouched: any = await FeePayment.findById(recorded!._id).lean();
    assert.equal(untouched?.amountPKR, 100);
    assert.equal(untouched?.receiptNumber, recorded!.receiptNumber);

    // --- Double-submit with the same requestId must not create two receipts. ---
    const challan2 = await FeeChallan.create({
      schoolId: schoolBId,
      challanNumber: "RECEIPT-SLIP-002",
      studentId: new mongoose.Types.ObjectId(),
      studentName: "Synthetic Student B",
      fatherName: "Synthetic Guardian",
      rollNumber: "1",
      admissionNumber: "RS-002",
      classId: new mongoose.Types.ObjectId(),
      className: "Synthetic Class",
      sectionName: "A",
      academicSession: "2026-27",
      month: "2026-11",
      dueDate: new Date("2027-01-20T00:00:00Z"),
      feeBreakdown: { tuitionFee: 100 },
      totalAmountPKR: 100,
      paidAmountPKR: 0,
      remainingAmountPKR: 100,
      status: "PENDING",
      lateFinePolicyModel: "DISABLED",
      lateFeeFinePolicy: { model: "DISABLED", type: "FIXED", amount: 0 },
      documentSnapshot: { school: { name: schoolB.name }, student: { name: "Synthetic Student B" } },
    });
    const requestId = "00000000-0000-4000-8000-0000000000b2";
    await FinanceService.collectPayment(
      schoolBId,
      String(challan2._id),
      { amountPKR: 30, paymentMethod: "Cash", requestId, paymentDate: today },
      "Synthetic Collector",
    );
    await FinanceService.collectPayment(
      schoolBId,
      String(challan2._id),
      { amountPKR: 30, paymentMethod: "Cash", requestId, paymentDate: today },
      "Synthetic Collector",
    );
    assert.equal(await FeePayment.countDocuments({ schoolId: schoolBId, challanId: challan2._id }), 1, "A double-submit must yield exactly one receipt.");
  } finally {
    if (safeToDrop) await db.dropDatabase();
    await mongoose.disconnect();
  }
});
