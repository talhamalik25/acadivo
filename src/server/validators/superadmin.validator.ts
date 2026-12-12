import { z } from "zod";
import { SubscriptionStatus, SubscriptionPlan } from "../constants/subscription.constant";

export const ApproveSchoolSchema = z.object({
  schoolId: z.string().min(1, "School ID is required"),
  plan: z.nativeEnum(SubscriptionPlan).optional(),
  notes: z.string().trim().max(2000).optional(),
});

export const RejectSchoolSchema = z.object({
  schoolId: z.string().min(1, "School ID is required"),
  reason: z.string().optional(),
});

export const UpdateSchoolSubscriptionSchema = z.object({
  schoolId: z.string().min(1, "School ID is required"),
  status: z.nativeEnum(SubscriptionStatus),
  plan: z.nativeEnum(SubscriptionPlan).optional(),
});

export const ExtendTrialSchema = z.object({
  schoolId: z.string().min(1, "School ID is required"),
  days: z.coerce.number().int().min(1, "Trial extension must be at least 1 day").max(365, "Trial extension cannot exceed 365 days"),
});

export const ResetAdminPasswordSchema = z.object({
  userId: z.string().min(1, "User ID is required"),
  newPassword: z.string().min(8, "Password must be at least 8 characters").optional(),
});

const schoolStatusOnboarding = z.enum(["ACTIVE", "TRIAL", "PENDING_APPROVAL", "SUSPENDED", "EXPIRED"]);

export const CreateSchoolSchema = z.object({
  schoolName: z.string().trim().min(3, "School name must be at least 3 characters").max(180),
  schoolEmail: z.string().trim().email("Enter a valid school email address"),
  schoolPhone: z.string().trim().min(7, "Enter a valid school phone number").max(25),
  schoolAddress: z.string().trim().min(5, "Enter the school address").max(1000),
  studentCountRange: z.enum(["1-200", "201-500", "501-1000", "1000+"]).default("201-500"),
  teacherCount: z.coerce.number().int().min(0).max(10000).default(0),
  adminName: z.string().trim().min(3, "Admin name must be at least 3 characters").max(180),
  adminEmail: z.string().trim().email("Enter a valid admin email address"),
  adminPhone: z.string().trim().max(25).optional(),
  password: z.string().min(12, "Password must be at least 12 characters").max(72).optional(),
  plan: z.nativeEnum(SubscriptionPlan).default(SubscriptionPlan.STARTER),
  status: schoolStatusOnboarding.default("ACTIVE"),
  billingCycle: z.enum(["monthly", "annual"]).default("monthly"),
  trialDays: z.coerce.number().int().min(1).max(365).optional(),
  currentPeriodEnd: z.string().datetime({ offset: true }).optional(),
  price: z.coerce.number().min(0).optional(),
  adminNotes: z.string().trim().max(2000).optional(),
});

export const UpdateSchoolSchema = z.object({
  name: z.string().trim().min(3).max(180).optional(),
  email: z.string().trim().email().optional(),
  phone: z.string().trim().min(7).max(25).optional(),
  address: z.string().trim().min(5).max(1000).optional(),
  studentCountRange: z.enum(["1-200", "201-500", "501-1000", "1000+"]).optional(),
  teacherCount: z.coerce.number().int().min(0).max(10000).optional(),
  adminNotes: z.string().trim().max(2000).optional(),
  logoUrl: z.string().trim().url().max(500).optional(),
  dateFormat: z.enum(["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"]).optional(),
}).strict();

export const ManageSubscriptionSchema = z.object({
  plan: z.nativeEnum(SubscriptionPlan).optional(),
  status: z.nativeEnum(SubscriptionStatus).optional(),
  billingCycle: z.enum(["monthly", "annual"]).optional(),
  currentPeriodEnd: z.string().datetime({ offset: true }).nullable().optional(),
  price: z.coerce.number().min(0).optional(),
  extendDays: z.coerce.number().int().min(1).max(3650).optional(),
  paymentStatus: z.enum(["UNPAID", "PAID", "FAILED"]).optional(),
}).strict().refine((v) => Object.keys(v).length > 0, { message: "Provide at least one subscription change." });

export const UpdateUserEmailSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(254),
});

export const UpsertPlanSchema = z.object({
  code: z.nativeEnum(SubscriptionPlan),
  name: z.string().trim().min(2).max(120),
  priceMonthlyPKR: z.coerce.number().min(0),
  priceAnnualPKR: z.coerce.number().min(0),
  description: z.string().trim().max(1000).default(""),
  features: z.array(z.string().trim().min(1).max(160)).max(60).default([]),
  isActive: z.boolean().default(true),
});

export type ApproveSchoolInput = z.infer<typeof ApproveSchoolSchema>;
export type RejectSchoolInput = z.infer<typeof RejectSchoolSchema>;
export type UpdateSchoolSubscriptionInput = z.infer<typeof UpdateSchoolSubscriptionSchema>;
