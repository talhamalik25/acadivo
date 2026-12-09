import assert from "node:assert/strict";
import test from "node:test";
import { admissionStudentPayload } from "../src/server/services/receptionist.service";

test("admission enrollment preserves scholarship and fee choices in the shared student payload", () => {
  const payload = admissionStudentPayload(
    {
      studentName: "Test Student",
      applyingClassId: "class-id",
      academicSessionId: "session-id",
      guardianName: "Test Guardian",
      guardianPhone: "03000000000",
      guardianEmail: "guardian@example.test",
      previousSchool: "Previous School",
      previousClass: "Grade 4",
    },
    "section-id",
    {
      dob: new Date("2016-01-02"),
      gender: "Female",
      address: "Test address",
      feeStructureId: "fee-id",
      concessionType: "PERCENTAGE",
      concessionValue: "15",
      scholarship: {
        percentage: 25,
        eligibleComponents: ["tuitionFee", "admissionFee"],
        reason: "Merit",
      },
    },
    "ADM-TEST-001",
  );

  assert.equal(payload.feeStructureId, "fee-id");
  assert.equal(payload.concessionValue, 15);
  assert.deepEqual(payload.scholarship, {
    percentage: 25,
    eligibleComponents: ["tuitionFee", "admissionFee"],
    reason: "Merit",
  });
  assert.equal(payload.parentInfo.guardianEmail, "guardian@example.test");
});
