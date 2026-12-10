import assert from "node:assert/strict";
import test from "node:test";
import {
  buildCollectPayload,
  formatMoney,
  initialSelections,
  MAX_COLLECTION_AMOUNT,
  newRequestId,
  parseAmount,
  sanitizeAmountInput,
  summarizeSelection,
  validateCollection,
  type ObligationRow,
} from "../src/lib/fee-collection-dialog";

const STUDENT_ID = "64b000000000000000000001";
const REQUEST_ID = "00000000-0000-4000-8000-0000000000aa";

const row = (over: Partial<ObligationRow> = {}): ObligationRow => ({
  _id: "row-nov",
  challanNumber: "CH-001",
  monthKey: "2026-11",
  dueDate: "2026-11-10",
  status: "PENDING",
  payableAmountPKR: 3500,
  principalOutstandingPKR: 3500,
  fineAdjustmentLimitPKR: 0,
  componentAllocationAvailable: false,
  components: [],
  ...over,
});

const validate = (rows: ObligationRow[], selections: any, selectedIds: string[], over: any = {}) =>
  validateCollection({ rows, selections, selectedIds, paymentMethod: "Cash", canAdjustFees: false, ...over });

test("full payment settles the selected obligation", () => {
  const target = row();
  const selections = initialSelections([target]);
  const selectedIds = [String(target._id)];

  const summary = summarizeSelection([target], selections, selectedIds);
  assert.equal(summary.outstandingPKR, 3500);
  assert.equal(summary.receivedPKR, 3500);
  assert.equal(summary.remainingPKR, 0);

  const result = validate([target], selections, selectedIds);
  assert.equal(result.valid, true);
  assert.equal(result.receivedPKR, 3500);
  assert.deepEqual(result.errors, []);
});

test("partial payment is allowed and preserves the remaining balance", () => {
  const target = row();
  const selections = initialSelections([target]);
  selections[target._id] = { ...selections[target._id], amountPKR: 1500 };

  const summary = summarizeSelection([target], selections, [String(target._id)]);
  assert.equal(summary.receivedPKR, 1500);
  assert.equal(summary.remainingPKR, 2000);
  assert.equal(validate([target], selections, [String(target._id)]).valid, true);
});

test("multi-month allocation collects across obligations and totals every amount", () => {
  const november = row();
  const december = row({ _id: "row-dec", challanNumber: "CH-002", monthKey: "2026-12", payableAmountPKR: 2500, principalOutstandingPKR: 2500 });
  const rows = [november, december];
  const selections = initialSelections(rows);
  const selectedIds = [String(november._id), String(december._id)];

  const summary = summarizeSelection(rows, selections, selectedIds);
  assert.equal(summary.outstandingPKR, 6000);
  assert.equal(summary.receivedPKR, 6000);

  const payload = buildCollectPayload({
    requestId: REQUEST_ID,
    studentId: STUDENT_ID,
    paymentDate: "2026-12-10",
    rows,
    selections,
    selectedIds,
    paymentMethod: "Cash",
    canAdjustFees: false,
  });
  assert.equal(payload.allocations.length, 2);
  assert.deepEqual(payload.allocations.map((allocation) => allocation.challanId), ["row-nov", "row-dec"]);
  assert.equal(payload.allocations.reduce((sum, allocation) => sum + allocation.amountPKR, 0), 6000);
});

test("a discount requires the fees.update permission and a reason before it can be submitted", () => {
  const target = row();
  const base = initialSelections([target]);
  const discounted = { ...base[target._id], amountPKR: 3000, discountPKR: 500, discountReason: "Approved scholarship" };
  const selections = { [target._id]: discounted };
  const selectedIds = [String(target._id)];

  const denied = validate([target], selections, selectedIds, { canAdjustFees: false });
  assert.equal(denied.valid, false);
  assert.ok(denied.fieldErrors[`discount:${target._id}`]);

  const noReason = validate([target], { [target._id]: { ...discounted, discountReason: "" } }, selectedIds, { canAdjustFees: true });
  assert.equal(noReason.valid, false);
  assert.ok(noReason.fieldErrors[`discount:${target._id}`]);

  const allowed = validate([target], selections, selectedIds, { canAdjustFees: true });
  assert.equal(allowed.valid, true);

  const payload = buildCollectPayload({
    requestId: REQUEST_ID,
    studentId: STUDENT_ID,
    paymentDate: "2026-12-10",
    rows: [target],
    selections,
    selectedIds,
    paymentMethod: "Cash",
    canAdjustFees: true,
  });
  assert.equal(payload.allocations[0].amountPKR, 3000);
  assert.equal(payload.allocations[0].discountPKR, 500);
  assert.equal(payload.allocations[0].discountReason, "Approved scholarship");
});

test("over-payment beyond the remaining balance is rejected with an inline amount error", () => {
  const target = row();
  const selections = initialSelections([target]);
  selections[target._id] = { ...selections[target._id], amountPKR: 4000 };

  const result = validate([target], selections, [String(target._id)]);
  assert.equal(result.valid, false);
  assert.ok(result.fieldErrors[`amount:${target._id}`]);
});

test("an unrealistically large amount is rejected before submission", () => {
  const target = row({ payableAmountPKR: MAX_COLLECTION_AMOUNT + 1, principalOutstandingPKR: MAX_COLLECTION_AMOUNT + 1 });
  const selections = initialSelections([target]);
  const result = validate([target], selections, [String(target._id)]);
  assert.equal(result.valid, false);
  assert.ok(result.fieldErrors[`amount:${target._id}`]);
});

test("cheque payments require a reference number", () => {
  const target = row();
  const selections = initialSelections([target]);
  const missing = validate([target], selections, [String(target._id)], { paymentMethod: "Cheque", transactionReference: "" });
  assert.equal(missing.valid, false);
  assert.ok(missing.fieldErrors.reference);

  const provided = validate([target], selections, [String(target._id)], { paymentMethod: "Cheque", transactionReference: "CHQ-123" });
  assert.equal(provided.valid, true);
});

test("collecting nothing without an adjustment is a validation error", () => {
  const target = row();
  const selections = initialSelections([target]);
  selections[target._id] = { ...selections[target._id], amountPKR: 0 };
  const result = validate([target], selections, [String(target._id)]);
  assert.equal(result.valid, false);
  assert.ok(result.fieldErrors.selection);
});

test("no selection is rejected", () => {
  const target = row();
  const result = validate([target], initialSelections([target]), []);
  assert.equal(result.valid, false);
  assert.ok(result.fieldErrors.selection);
});

test("the payload never carries a print directive; receipts are always recorded server-side", () => {
  const target = row();
  const selections = initialSelections([target]);
  const payload = buildCollectPayload({
    requestId: REQUEST_ID,
    studentId: STUDENT_ID,
    paymentDate: "2026-12-10",
    rows: [target],
    selections,
    selectedIds: [String(target._id)],
    paymentMethod: "Cash",
    transactionReference: "   ",
    remarks: "   ",
    canAdjustFees: false,
  });
  assert.equal(Object.prototype.hasOwnProperty.call(payload, "printSlip"), false);
  assert.equal(payload.transactionReference, undefined);
  assert.equal(payload.remarks, undefined);
  assert.deepEqual(Object.keys(payload).sort(), ["allocations", "paymentDate", "paymentMethod", "requestId", "studentId"]);
});

test("empty rows are dropped so only real payments are submitted", () => {
  const target = row();
  const selections = initialSelections([target]);
  selections[target._id] = { ...selections[target._id], amountPKR: 0 };
  const payload = buildCollectPayload({
    requestId: REQUEST_ID,
    studentId: STUDENT_ID,
    paymentDate: "2026-12-10",
    rows: [target],
    selections,
    selectedIds: [String(target._id)],
    paymentMethod: "Cash",
    canAdjustFees: false,
  });
  assert.deepEqual(payload.allocations, []);
});

test("the idempotency requestId is echoed verbatim so retries cannot double-charge", () => {
  const target = row();
  const selections = initialSelections([target]);
  const input = {
    requestId: REQUEST_ID,
    studentId: STUDENT_ID,
    paymentDate: "2026-12-10",
    rows: [target],
    selections,
    selectedIds: [String(target._id)],
    paymentMethod: "Cash" as const,
    canAdjustFees: false,
  };
  const first = buildCollectPayload(input);
  const second = buildCollectPayload(input);
  assert.equal(first.requestId, REQUEST_ID);
  assert.deepEqual(first, second);
  assert.match(newRequestId(), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
});

test("currency helpers format and parse counter-entered amounts", () => {
  assert.equal(formatMoney(3500), "PKR 3,500");
  assert.equal(formatMoney(3500.5), "PKR 3,500.50");
  assert.equal(sanitizeAmountInput("12a3,456.789"), "123,456.78");
  assert.equal(parseAmount("123,456.78"), 123456.78);
  assert.equal(parseAmount("not-a-number"), 0);
});
