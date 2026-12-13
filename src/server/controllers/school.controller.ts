import sharp from "sharp";
import { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { decodePaymentImage } from "../services/paymentImage";
import { SchoolService } from "../services/school.service";
import { sendSuccess } from "../utils/response.util";
import { School } from "../models/school.model";
import { AuditLog } from "../models/auditLog.model";

export class SchoolController {
  static async updateLogo(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user?.schoolId) throw { statusCode: 403, message: "School context is required." };
      const parsed = z.object({ image: z.string().nullable() }).safeParse(req.body);
      if (!parsed.success) throw { statusCode: 400, message: "Choose a logo image, or remove the current logo." };
      let logoUrl = "";
      if (parsed.data.image !== null) {
        try{const image=decodePaymentImage(parsed.data.image,1024*1024);const bytes=await sharp(image.bytes,{limitInputPixels:16000000,failOn:"warning"}).rotate().resize({width:800,height:800,fit:"inside",withoutEnlargement:true}).webp({quality:90}).toBuffer();logoUrl="data:image/webp;base64,"+bytes.toString("base64");}catch{throw {statusCode:400,message:"Choose a valid JPEG, PNG or WebP school logo up to 1 MB."};}
      }
      const school = await SchoolService.updateSchoolBranding(req.user.schoolId, { logoUrl });
      return sendSuccess(res, { logoUrl: school.logoUrl }, parsed.data.image === null ? "School logo removed." : "School logo updated.");
    } catch (e) { next(e); }
  }
  static async getMySchool(req: Request, res: Response, next: NextFunction) {
    try {
      const schoolId = req.user?.schoolId;
      if (!schoolId) {
        throw { statusCode: 400, message: "No school context assigned to user." };
      }
      const school = await SchoolService.getSchoolProfile(schoolId);
      return sendSuccess(res, school, "School profile retrieved.");
    } catch (error) {
      next(error);
    }
  }

  static async updateTheme(req: Request, res: Response, next: NextFunction) {
    try {
      const schoolId = req.user?.schoolId;
      if (!schoolId) throw { statusCode: 400, message: "No school context assigned to user." };
      const color = req.body?.color === null ? null : String(req.body?.color || "").toLowerCase();
      if (color !== null && !/^#[0-9a-f]{6}$/.test(color)) throw { statusCode: 400, message: "Theme color must be a hex value like #1a73e8." };
      const previous = await School.findById(schoolId).select("portalThemeColor name").lean();
      const updated = await School.findByIdAndUpdate(schoolId, color === null ? { $unset: { portalThemeColor: 1 } } : { $set: { portalThemeColor: color } }, { new: true }).select("portalThemeColor").lean();
      if (!updated) throw { statusCode: 404, message: "School not found." };
      await AuditLog.create({
        actorUserId: req.user!.userId as any,
        actorName: "User",
        actorEmail: req.user?.email || "",
        actorRole: req.user?.userType || "USER",
        action: "THEME_UPDATED",
        schoolId,
        schoolName: (previous as any)?.name,
        resource: "School Settings",
        details: `Portal theme ${color === null ? "reset to default" : `set to ${color}`}.`,
      }).catch(() => undefined);
      return sendSuccess(res, { portalThemeColor: (updated as any).portalThemeColor || null }, color === null ? "Portal theme reset to the Acadivo default." : "Portal theme updated.");
    } catch (error) {
      next(error);
    }
  }

  static async updateBranding(req: Request, res: Response, next: NextFunction) {
    try {
      const schoolId = req.user?.schoolId;
      if (!schoolId) {
        throw { statusCode: 400, message: "No school context assigned to user." };
      }
      const updated = await SchoolService.updateSchoolBranding(schoolId, req.body);
      return sendSuccess(res, updated, "School branding & details updated.");
    } catch (error) {
      next(error);
    }
  }

  static async getAcademicSessions(req: Request, res: Response, next: NextFunction) {
    try {
      const schoolId = req.user?.schoolId;
      if (!schoolId) {
        throw { statusCode: 400, message: "No school context assigned to user." };
      }
      const sessions = await SchoolService.getAcademicSessions(schoolId);
      return sendSuccess(res, sessions, "Academic sessions retrieved.");
    } catch (error) {
      next(error);
    }
  }

  static async createAcademicSession(req: Request, res: Response, next: NextFunction) {
    try {
      const schoolId = req.user?.schoolId;
      if (!schoolId) {
        throw { statusCode: 400, message: "No school context assigned to user." };
      }
      const session = await SchoolService.createAcademicSession(schoolId, req.body);
      return sendSuccess(res, session, "Academic session created.", 201);
    } catch (error) {
      next(error);
    }
  }
}

