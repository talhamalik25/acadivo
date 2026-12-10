import assert from "node:assert/strict";
import test from "node:test";
import {
  defaultReceiptSlipSettings,
  receiptSlipSettingsSchema,
  receiptSlipContentWidthMm,
  receiptSlipPageRule,
  shouldPrintReceiptSlip,
  RECEIPT_SLIP_BEHAVIORS,
  RECEIPT_SLIP_SIZES,
  RECEIPT_SLIP_LANGUAGES,
} from "../src/lib/challan-template";

test("receipt slip settings default to Ask / 80mm / 1 copy / English with opt-in photo and QR", () => {
  const settings = defaultReceiptSlipSettings();
  assert.equal(settings.behavior, "ASK");
  assert.equal(settings.slipSize, "80MM");
  assert.equal(settings.copies, 1);
  assert.equal(settings.language, "EN");
  assert.equal(settings.showStudentPhoto, false);
  assert.equal(settings.showQrCode, false);
  assert.equal(settings.showSignatureLine, false);
  assert.equal(settings.showLogo, true);
  assert.equal(settings.showAddress, true);
  assert.equal(settings.footerText, "Fee once paid is non-refundable.");
});

test("receipt slip settings schema is strict and rejects unknown fields", () => {
  assert.equal(receiptSlipSettingsSchema.safeParse({}).success, true);
  assert.equal(
    receiptSlipSettingsSchema.safeParse({ behavior: "ASK", surpriseField: true }).success,
    false,
  );
  // Out-of-range enum values are rejected.
  assert.equal(receiptSlipSettingsSchema.safeParse({ behavior: "MAYBE" }).success, false);
  assert.equal(receiptSlipSettingsSchema.safeParse({ slipSize: "70MM" }).success, false);
  assert.equal(receiptSlipSettingsSchema.safeParse({ copies: 3 }).success, false);
  assert.equal(receiptSlipSettingsSchema.safeParse({ language: "AR" }).success, false);
  assert.equal(
    receiptSlipSettingsSchema.safeParse({ footerText: "x".repeat(301) }).success,
    false,
  );
});

test("the supported slip enums are exactly the documented behaviour, size and language sets", () => {
  assert.deepEqual([...RECEIPT_SLIP_BEHAVIORS], ["ASK", "ALWAYS", "NEVER"]);
  assert.deepEqual([...RECEIPT_SLIP_SIZES], ["80MM", "58MM", "A5", "A4"]);
  assert.deepEqual([...RECEIPT_SLIP_LANGUAGES], ["EN", "UR", "BILINGUAL"]);
});

test("ASK honours the per-payment toggle while ALWAYS and NEVER lock the school-wide choice", () => {
  // ASK every time follows the payment-level checkbox.
  assert.equal(shouldPrintReceiptSlip("ASK", true), true);
  assert.equal(shouldPrintReceiptSlip("ASK", false), false);
  assert.equal(shouldPrintReceiptSlip("ASK", undefined), false);
  // ALWAYS prints even if the operator unticked the box.
  assert.equal(shouldPrintReceiptSlip("ALWAYS", false), true);
  assert.equal(shouldPrintReceiptSlip("ALWAYS", undefined), true);
  // NEVER never produces a slip, even if the box was ticked.
  assert.equal(shouldPrintReceiptSlip("NEVER", true), false);
  assert.equal(shouldPrintReceiptSlip("NEVER", undefined), false);
});

test("thermal content widths stay inside the printable area and sheet sizes report no thermal width", () => {
  assert.equal(receiptSlipContentWidthMm("80MM"), 72);
  assert.equal(receiptSlipContentWidthMm("58MM"), 48);
  assert.equal(receiptSlipContentWidthMm("A5"), 0);
  assert.equal(receiptSlipContentWidthMm("A4"), 0);
  // Thermal printable widths must remain strictly inside the paper width.
  assert.ok(receiptSlipContentWidthMm("80MM") < 80);
  assert.ok(receiptSlipContentWidthMm("58MM") < 58);
});

test("thermal sizes use a continuous-roll page rule and sheet sizes use their static page size", () => {
  assert.equal(receiptSlipPageRule("80MM"), "80mm auto");
  assert.equal(receiptSlipPageRule("58MM"), "58mm auto");
  assert.equal(receiptSlipPageRule("A5"), "A5");
  assert.equal(receiptSlipPageRule("A4"), "A4");
});

test("parsed settings are isolated per call so tenant documents never share mutable defaults", () => {
  const schoolA = receiptSlipSettingsSchema.parse({ behavior: "NEVER", slipSize: "58MM" });
  const schoolB = receiptSlipSettingsSchema.parse({});
  schoolA.behavior = "ALWAYS";
  assert.equal(schoolB.behavior, "ASK");
  assert.equal(defaultReceiptSlipSettings().behavior, "ASK");
});
