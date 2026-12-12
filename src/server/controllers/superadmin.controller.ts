import { Request, Response, NextFunction } from "express";
import { SuperAdminService } from "../services/superadmin.service";
import { sendSuccess } from "../utils/response.util";

export class SuperAdminController {
  static async approveSchool(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = { name: req.user?.email || "Super Admin", email: req.user?.email || "admin@acadivo.com" };
      const result = await SuperAdminService.approveSchool(req.body.schoolId, actor, { plan: req.body.plan, notes: req.body.notes });
      return sendSuccess(res, result, result.message);
    } catch (error) {
      next(error);
    }
  }

  static async rejectSchool(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = { name: req.user?.email || "Super Admin", email: req.user?.email || "admin@acadivo.com" };
      const result = await SuperAdminService.rejectSchool(req.body.schoolId, req.body.reason, actor);
      return sendSuccess(res, result, result.message);
    } catch (error) {
      next(error);
    }
  }

  static async extendTrial(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = { name: req.user?.email || "Super Admin", email: req.user?.email || "admin@acadivo.com" };
      const result = await SuperAdminService.extendTrial(req.body.schoolId, req.body.days || 7, actor);
      return sendSuccess(res, result, result.message);
    } catch (error) {
      next(error);
    }
  }

  static async resetAdminPassword(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = { name: req.user?.email || "Super Admin", email: req.user?.email || "admin@acadivo.com" };
      const result = await SuperAdminService.resetAdminPassword(req.body.userId, req.body.newPassword, actor);
      return sendSuccess(res, result, result.message);
    } catch (error) {
      next(error);
    }
  }

  static async getSchoolDetails(req: Request, res: Response, next: NextFunction) {
    try {
      const schoolId = req.params.schoolId as string;
      const details = await SuperAdminService.getSchoolDetails(schoolId);
      return sendSuccess(res, details, "School tenant details retrieved.");
    } catch (error) {
      next(error);
    }
  }

  static async createSchool(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = { name: req.user?.email || "Super Admin", email: req.user?.email || "admin@acadivo.com" };
      const result = await SuperAdminService.createSchool(req.body, actor);
      return sendSuccess(res, result, result.message);
    } catch (error) {
      next(error);
    }
  }

  static async updateSchool(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = { name: req.user?.email || "Super Admin", email: req.user?.email || "admin@acadivo.com" };
      const result = await SuperAdminService.updateSchool(req.params.schoolId as string, req.body, actor);
      return sendSuccess(res, result.school, result.message);
    } catch (error) {
      next(error);
    }
  }

  static async deleteSchool(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = { name: req.user?.email || "Super Admin", email: req.user?.email || "admin@acadivo.com" };
      const result = await SuperAdminService.deleteSchool(req.params.schoolId as string, actor);
      return sendSuccess(res, result, result.message);
    } catch (error) {
      next(error);
    }
  }

  static async manageSubscription(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = { name: req.user?.email || "Super Admin", email: req.user?.email || "admin@acadivo.com" };
      const result = await SuperAdminService.manageSubscription(req.params.schoolId as string, req.body, actor);
      return sendSuccess(res, { school: result.school, subscription: result.subscription }, result.message);
    } catch (error) {
      next(error);
    }
  }

  static async updateUserEmail(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = { name: req.user?.email || "Super Admin", email: req.user?.email || "admin@acadivo.com" };
      const result = await SuperAdminService.updateUserEmail(req.params.userId as string, req.body.email, actor);
      return sendSuccess(res, result, result.message);
    } catch (error) {
      next(error);
    }
  }

  static async getSubscriptions(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await SuperAdminService.getSubscriptions({
        status: req.query.status as string | undefined,
        plan: req.query.plan as string | undefined,
        search: req.query.search as string | undefined,
        expiringWithinDays: req.query.expiringWithinDays ? Number(req.query.expiringWithinDays) : undefined,
      });
      return sendSuccess(res, result, "Subscriptions retrieved.");
    } catch (error) {
      next(error);
    }
  }

  static async upsertPlan(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = { name: req.user?.email || "Super Admin", email: req.user?.email || "admin@acadivo.com" };
      const plan = await SuperAdminService.upsertPlan(req.body, actor);
      return sendSuccess(res, plan, `Plan '${plan.name}' saved.`);
    } catch (error) {
      next(error);
    }
  }

  static async getPendingSchools(req: Request, res: Response, next: NextFunction) {
    try {
      const schools = await SuperAdminService.getPendingSchools();
      return sendSuccess(res, schools, "Pending school registrations retrieved.");
    } catch (error) {
      next(error);
    }
  }

  static async getAllSchools(req: Request, res: Response, next: NextFunction) {
    try {
      const schools = await SuperAdminService.getAllSchools({
        search: req.query.search as string | undefined,
        status: req.query.status as string | undefined,
        plan: req.query.plan as string | undefined,
        accountStatus: req.query.accountStatus as string | undefined,
        sort: req.query.sort as string | undefined,
        order: req.query.order as string | undefined,
        page: req.query.page ? Number(req.query.page) : undefined,
        limit: req.query.limit ? Number(req.query.limit) : undefined,
      });
      return sendSuccess(res, schools, "Platform schools retrieved.");
    } catch (error) {
      next(error);
    }
  }

  static async getAllUsers(req: Request, res: Response, next: NextFunction) {
    try {
      const schoolId = req.query.schoolId as string | undefined;
      const role = req.query.role as string | undefined;
      const status = req.query.status as string | undefined;

      const users = await SuperAdminService.getAllUsers({
        search: req.query.search as string | undefined,
        schoolId,
        role,
        status,
        page: req.query.page ? Number(req.query.page) : undefined,
        limit: req.query.limit ? Number(req.query.limit) : undefined,
      });
      return sendSuccess(res, users, "Cross-platform users retrieved.");
    } catch (error) {
      next(error);
    }
  }

  static async updateSubscriptionStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = { name: req.user?.email || "Super Admin", email: req.user?.email || "admin@acadivo.com" };
      const result = await SuperAdminService.updateSchoolStatus(
        req.body.schoolId,
        req.body.status,
        req.body.plan,
        actor
      );
      return sendSuccess(res, result, result.message);
    } catch (error) {
      next(error);
    }
  }

  static async getAuditLogs(req: Request, res: Response, next: NextFunction) {
    try {
      const logs = await SuperAdminService.getAuditLogs({
        search: req.query.search as string | undefined,
        action: req.query.action as string | undefined,
        schoolId: req.query.schoolId as string | undefined,
        page: req.query.page ? Number(req.query.page) : undefined,
        limit: req.query.limit ? Number(req.query.limit) : undefined,
      });
      return sendSuccess(res, logs, "Platform audit logs retrieved.");
    } catch (error) {
      next(error);
    }
  }

  static async getPlans(req: Request, res: Response, next: NextFunction) {
    try {
      const plans = await SuperAdminService.getPlans();
      return sendSuccess(res, plans, "Platform plans retrieved.");
    } catch (error) {
      next(error);
    }
  }

  static async getAnalytics(req: Request, res: Response, next: NextFunction) {
    try {
      const analytics = await SuperAdminService.getPlatformAnalytics(typeof req.query.period === "string" ? req.query.period : "month");
      return sendSuccess(res, analytics, "Platform analytics retrieved.");
    } catch (error) {
      next(error);
    }
  }
}

