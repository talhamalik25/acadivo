import { branchScoped } from "../utils/branchScope";
import mongoose, { Schema, Document } from "mongoose";

/**
 * Append-only audit trail for receipt-slip printing.
 *
 * The internal receipt RECORD (FeePayment) is always created on a payment; this
 * collection only tracks when a printable slip was produced, by whom, at what
 * size and whether it was a first print or a reprint (DUPLICATE).
 */
export interface IReceiptSlipAudit extends Document {
  schoolId: mongoose.Types.ObjectId;
  organizationId?: mongoose.Types.ObjectId;
  branchId?: mongoose.Types.ObjectId;
  receiptId: mongoose.Types.ObjectId;
  receiptNumber: string;
  challanId?: mongoose.Types.ObjectId;
  userId: string;
  userName?: string;
  size: "80MM" | "58MM" | "A5" | "A4";
  isDuplicate: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ReceiptSlipAuditSchema = new Schema<IReceiptSlipAudit>(
  {
    schoolId: { type: Schema.Types.ObjectId, ref: "School", required: true, index: true },
    receiptId: { type: Schema.Types.ObjectId, required: true, index: true },
    receiptNumber: { type: String, required: true },
    challanId: { type: Schema.Types.ObjectId },
    userId: { type: String, required: true },
    userName: { type: String, trim: true, maxlength: 160 },
    size: { type: String, enum: ["80MM", "58MM", "A5", "A4"], required: true },
    isDuplicate: { type: Boolean, default: false },
  },
  { timestamps: true },
);

ReceiptSlipAuditSchema.index({ schoolId: 1, receiptId: 1 });
ReceiptSlipAuditSchema.plugin(branchScoped);

export const ReceiptSlipAudit =
  mongoose.models.ReceiptSlipAudit ||
  mongoose.model<IReceiptSlipAudit>("ReceiptSlipAudit", ReceiptSlipAuditSchema);
