import { branchScoped } from "../utils/branchScope";
import mongoose, { Document, Schema } from "mongoose";

// Bounded, resumable bulk generation of session-start vouchers.
// One active job per school; chunks of students are processed with a cursor
// so a restart resumes instead of duplicating work. Challan-level uniqueness
// (uniq_session_start_voucher) makes re-runs safe regardless.
export interface ISessionStartVoucherJob extends Document {
  schoolId: mongoose.Types.ObjectId;
  status: "PENDING" | "RUNNING" | "COMPLETED" | "FAILED" | "CANCELLED";
  kind: "PROMOTION" | "ADMISSION" | "MANUAL";
  filters: { academicSessionId?: string; classId?: string; sectionId?: string; studentIds?: string[] };
  totalStudents: number;
  processedStudents: number;
  created: number;
  skipped: number;
  failed: Array<{ studentId: string; studentName?: string; reason: string }>;
  cursor?: mongoose.Types.ObjectId;
  chunkSize: number;
  requestedByUserId?: mongoose.Types.ObjectId;
  requestedByName?: string;
  startedAt?: Date;
  finishedAt?: Date;
  error?: string;
  createdAt: Date;
  updatedAt: Date;
}

const SessionStartVoucherJobSchema = new Schema<ISessionStartVoucherJob>({
  schoolId: { type: Schema.Types.ObjectId, ref: "School", required: true, index: true },
  status: { type: String, enum: ["PENDING", "RUNNING", "COMPLETED", "FAILED", "CANCELLED"], default: "PENDING", index: true },
  kind: { type: String, enum: ["PROMOTION", "ADMISSION", "MANUAL"], default: "MANUAL" },
  filters: {
    academicSessionId: String,
    classId: String,
    sectionId: String,
    studentIds: [String],
  },
  totalStudents: { type: Number, default: 0, min: 0 },
  processedStudents: { type: Number, default: 0, min: 0 },
  created: { type: Number, default: 0, min: 0 },
  skipped: { type: Number, default: 0, min: 0 },
  failed: [{ studentId: String, studentName: String, reason: String }],
  cursor: Schema.Types.ObjectId,
  chunkSize: { type: Number, default: 100, min: 1, max: 500 },
  requestedByUserId: Schema.Types.ObjectId,
  requestedByName: String,
  startedAt: Date,
  finishedAt: Date,
  error: String,
}, { timestamps: true });

SessionStartVoucherJobSchema.index({ schoolId: 1, status: 1 });
SessionStartVoucherJobSchema.plugin(branchScoped);
export const SessionStartVoucherJob =
  mongoose.models.SessionStartVoucherJob ||
  mongoose.model<ISessionStartVoucherJob>("SessionStartVoucherJob", SessionStartVoucherJobSchema);
