import { z } from "zod";

const id = z.string().trim().min(1).max(64);
const headKey = z.string().trim().min(1).max(40).regex(/^[A-Z0-9_]+$/, "Fee head keys use uppercase letters, numbers and underscores.");
const money = z.coerce.number().min(0).max(100_000_000).multipleOf(0.01);

export const VoucherHeadSchema = z.object({
  key: headKey,
  label: z.string().trim().min(1).max(80),
  type: z.enum(["RECURRING_MONTHLY", "ONE_TIME_SESSION_START", "ONE_TIME_ADMISSION", "ANNUAL", "CUSTOM"]),
  optional: z.boolean().default(false),
  active: z.boolean().default(true),
  displayOrder: z.number().int().min(0).max(10000).default(0),
}).strict();

export const VoucherSettingsSchema = z.object({
  feeHeadsV2Enabled: z.boolean().optional(),
  feeHeads: z.array(VoucherHeadSchema).max(50).optional(),
  newAdmissionCourseCopies: z.enum(["OPTIONAL", "REQUIRED"]).optional(),
  midSessionAdmission: z.enum(["FULL", "PRORATED", "MANUAL"]).optional(),
  voucherCopies: z.union([z.literal(2), z.literal(3), z.literal(4)]).optional(),
  voucherLabels: z.array(z.string().trim().min(1).max(60)).max(4).optional(),
  paymentInstructions: z.string().trim().max(1000).optional(),
  autoGenerateOnAdmission: z.boolean().optional(),
}).strict();

export const VoucherWorklistQuerySchema = z.object({
  academicSessionId: id.optional(),
  classId: id.optional(),
  sectionId: id.optional(),
  origin: z.enum(["PROMOTED", "NEW_ADMISSION", "ALL"]).default("ALL"),
  search: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
}).strict();

const HeadOverrideSchema = z.object({
  headKey,
  action: z.enum(["WAIVE", "OPT_OUT", "DISCOUNT"]),
  discountType: z.enum(["FIXED", "PERCENTAGE"]).optional(),
  discountValue: money.optional(),
  reason: z.string().trim().min(3).max(500),
}).strict();

export const VoucherPreviewSchema = z.object({
  academicSessionId: id.optional(),
  studentIds: z.array(id).min(1).max(200).optional(),
  classId: id.optional(),
  sectionId: id.optional(),
  includeExisting: z.boolean().default(false),
}).strict();

export const VoucherGenerateSchema = z.object({
  academicSessionId: id.optional(),
  classId: id.optional(),
  sectionId: id.optional(),
  studentIds: z.array(id).min(1).max(500).optional(),
  origin: z.enum(["PROMOTED", "NEW_ADMISSION", "ALL"]).default("ALL"),
  // Per-student head selections/overrides applied at generation time (audited).
  studentOverrides: z.array(z.object({
    studentId: id,
    excludedHeads: z.array(headKey).max(50).default([]),
    overrides: z.array(HeadOverrideSchema).max(50).default([]),
  }).strict()).max(200).optional(),
}).strict();

export const PromotionPreviewSchema = z.object({
  fromSessionId: id,
  toSessionId: id,
  classId: id.optional(),
  sectionId: id.optional(),
  studentIds: z.array(id).min(1).max(2000).optional(),
  search: z.string().trim().max(120).optional(),
}).strict();

export const PromotionDecisionSchema = z.object({
  studentId: id,
  action: z.enum(["PROMOTE", "REPEAT", "LEFT"]),
  toClassId: id.optional(),
  toSectionId: id.optional(),
}).strict();

export const PromotionConfirmSchema = z.object({
  toSessionId: id,
  reason: z.string().trim().min(3).max(500),
  voidUnpaidSessionVouchers: z.boolean().default(false),
  decisions: z.array(PromotionDecisionSchema).min(1).max(2000),
}).strict();

export const SessionStartChargeSchema = z.object({
  headKey,
  label: z.string().trim().min(1).max(80),
  amount: money,
  optional: z.boolean().default(false),
  installments: z.array(z.object({
    label: z.string().trim().min(1).max(60),
    amountPKR: money,
    dueDate: z.string().date().optional(),
  }).strict()).max(12).optional(),
}).strict();
