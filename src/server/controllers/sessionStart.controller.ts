import { Request, Response, NextFunction } from "express";
import { sendSuccess } from "../utils/response.util";
import {
  getSchoolVoucherSettings,
  listWorklist,
  previewVouchers,
  createGenerationJob,
  getJob,
  listSessionStartChallans,
  getVoucherPrintData,
  getVoucherSummary,
  normalizeVoucherSettings,
} from "../services/sessionStartVoucher.service";
import { previewPromotion, confirmPromotion } from "../services/promotion.service";
import { School } from "../models/school.model";
import { AuditLog } from "../models/auditLog.model";

export class SessionStartController {
  static async getSettings(req: Request, res: Response, next: NextFunction) {
    try {
      const settings = await getSchoolVoucherSettings(String(req.user!.schoolId));
      return sendSuccess(res, { settings }, "Voucher settings loaded.");
    } catch (e) { next(e); }
  }

  static async updateSettings(req: Request, res: Response, next: NextFunction) {
    try {
      const schoolId = String(req.user!.schoolId);
      const school: any = await School.findById(schoolId).select("voucherSettings").lean();
      if (!school) throw { statusCode: 404, message: "School not found." };
      const current = normalizeVoucherSettings(school);
      const merged = normalizeVoucherSettings({ voucherSettings: { ...current, ...req.body, feeHeads: req.body.feeHeads ?? current.feeHeads } });
      await School.updateOne({ _id: schoolId }, { $set: { voucherSettings: { ...merged, feeHeadsV2Enabled: req.body.feeHeadsV2Enabled ?? current.feeHeadsV2Enabled } } });
      await AuditLog.create({
        schoolId, action: "VOUCHER_SETTINGS_UPDATED", resource: "School",
        actorUserId: req.user!.userId, actorName: req.user!.email || "Staff", actorEmail: req.user!.email || "", actorRole: req.user!.userType || "STAFF",
        details: `Voucher settings updated (feeHeadsV2Enabled=${merged.feeHeadsV2Enabled}, heads=${merged.feeHeads.length}).`,
      });
      return sendSuccess(res, { settings: merged }, "Voucher settings saved.");
    } catch (e) { next(e); }
  }

  static async getWorklist(req: Request, res: Response, next: NextFunction) {
    try {
      return sendSuccess(res, await listWorklist(String(req.user!.schoolId), ((req as any).validatedQuery || req.query) as any), "Worklist loaded.");
    } catch (e) { next(e); }
  }

  static async preview(req: Request, res: Response, next: NextFunction) {
    try {
      return sendSuccess(res, await previewVouchers(String(req.user!.schoolId), req.body), "Preview generated.");
    } catch (e) { next(e); }
  }

  static async generate(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await createGenerationJob(String(req.user!.schoolId), req.user, req.body);
      return sendSuccess(res, result, "Voucher generation started.", 202);
    } catch (e) { next(e); }
  }

  static async jobStatus(req: Request, res: Response, next: NextFunction) {
    try {
      return sendSuccess(res, await getJob(String(req.user!.schoolId), String(req.params.jobId)), "Job status.");
    } catch (e) { next(e); }
  }

  static async listChallans(req: Request, res: Response, next: NextFunction) {
    try {
      return sendSuccess(res, await listSessionStartChallans(String(req.user!.schoolId), ((req as any).validatedQuery || req.query) as any), "Session-start challans loaded.");
    } catch (e) { next(e); }
  }

  static async summary(req: Request, res: Response, next: NextFunction) {
    try {
      return sendSuccess(res, await getVoucherSummary(String(req.user!.schoolId)), "Voucher summary.");
    } catch (e) { next(e); }
  }

  static async voucherPrintData(req: Request, res: Response, next: NextFunction) {
    try {
      return sendSuccess(res, await getVoucherPrintData(String(req.user!.schoolId), String(req.params.challanId)), "Voucher data loaded.");
    } catch (e) { next(e); }
  }

  static async promotionPreview(req: Request, res: Response, next: NextFunction) {
    try {
      return sendSuccess(res, await previewPromotion(String(req.user!.schoolId), req.body), "Promotion preview.");
    } catch (e) { next(e); }
  }

  static async promotionConfirm(req: Request, res: Response, next: NextFunction) {
    try {
      return sendSuccess(res, await confirmPromotion(String(req.user!.schoolId), req.user, req.body), "Promotion applied.");
    } catch (e) { next(e); }
  }
}
