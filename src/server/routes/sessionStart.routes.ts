import { Router } from "express";
import { SessionStartController } from "../controllers/sessionStart.controller";
import { requireUserType, requirePermission } from "../middlewares/rbac.middleware";
import { UserType } from "../constants/roles.constant";
import { validate } from "../middlewares/validate.middleware";
import { rateLimit } from "../utils/rateLimit.util";
import {
  VoucherSettingsSchema,
  VoucherWorklistQuerySchema,
  VoucherPreviewSchema,
  VoucherGenerateSchema,
  PromotionPreviewSchema,
  PromotionConfirmSchema,
} from "../validators/sessionStart.validator";
import { z } from "zod";

// Mounted under /api/finance/session-vouchers — inherits authenticate +
// enforceSchoolTenant from finance.routes. All endpoints are additive and
// gated by the per-school feeHeadsV2Enabled flag inside the service layer.
const router = Router();

const allowedRoles = [UserType.FINANCE, UserType.SCHOOL_ADMIN, UserType.SUPER_ADMIN];
const voucherLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30 });
const jobLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10 });

router.get("/settings", requireUserType(...allowedRoles), requirePermission("fees.view"), SessionStartController.getSettings);
router.put("/settings", requireUserType(...allowedRoles), requirePermission("settings.update"), validate(VoucherSettingsSchema), SessionStartController.updateSettings);

router.get("/worklist", requireUserType(...allowedRoles), requirePermission("fees.view"), validate(VoucherWorklistQuerySchema, "query"), SessionStartController.getWorklist);
router.post("/preview", requireUserType(...allowedRoles), requirePermission("fees.view"), voucherLimiter, validate(VoucherPreviewSchema), SessionStartController.preview);
router.post("/generate", requireUserType(...allowedRoles), requirePermission("fees.update"), jobLimiter, validate(VoucherGenerateSchema), SessionStartController.generate);
router.get("/jobs/:jobId", requireUserType(...allowedRoles), requirePermission("fees.view"), SessionStartController.jobStatus);
router.get("/challans", requireUserType(...allowedRoles), requirePermission("fees.view"), validate(z.object({
  academicSession: z.string().trim().max(120).optional(),
  classId: z.string().trim().max(64).optional(),
  sectionId: z.string().trim().max(64).optional(),
  status: z.enum(["PAID", "PENDING", "PARTIAL", "OVERDUE", "ZERO_BALANCE", "VOIDED"]).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
}).strict(), "query"), SessionStartController.listChallans);

router.get("/summary", requireUserType(...allowedRoles), requirePermission("fees.view"), SessionStartController.summary);
router.get("/challans/:challanId/print-data", requireUserType(...allowedRoles), requirePermission("fees.view"), SessionStartController.voucherPrintData);

// Promotion endpoints live under the same prefix for a single mount, but are
// gated by the academic permission — finance roles cannot promote students.
router.post("/promotion/preview", requireUserType(...allowedRoles), requirePermission("academics.promote"), voucherLimiter, validate(PromotionPreviewSchema), SessionStartController.promotionPreview);
router.post("/promotion/confirm", requireUserType(...allowedRoles), requirePermission("academics.promote"), jobLimiter, validate(PromotionConfirmSchema), SessionStartController.promotionConfirm);

export default router;
