import { createHash } from "node:crypto";
import { rateLimit, rateLimitEnvInt } from "../utils/rateLimit.util";
import { z } from "zod";
import { AuthService } from "../services/auth.service";
import { sendSuccess } from "../utils/response.util";
import { Router } from "express";
import { AuthController, clearRefreshCookieOptions } from "../controllers/auth.controller";
import { authenticate } from "../middlewares/auth.middleware";
import { validate } from "../middlewares/validate.middleware";
import {
  LoginSchema,
  RefreshTokenSchema,
  ForgotPasswordSchema,
  ResetPasswordSchema,
} from "../validators/auth.validator";

const router = Router();
// Narrower than the global API limit; failed authentication attempts consume the budget.
const recoveryLimiter = rateLimit({windowMs:15*60*1000,max:5,standardHeaders:true,legacyHeaders:false,message:{success:false,message:"Too many account recovery requests. Please wait before trying again.",errors:["Recovery rate limit exceeded."]}});
// Brute-force guard for credential attempts: per client IP and per email address.
const loginLimiter = rateLimit({windowMs:15*60*1000,max:rateLimitEnvInt("RATE_LIMIT_LOGIN_PER_15MIN",10),keyGenerator:req=>{const email=typeof req.body?.email==="string"?req.body.email.trim().toLowerCase():"";return `${req.ip||"unknown"}:${email?createHash("sha256").update(email).digest("hex").slice(0,16):"-"}`;},standardHeaders:true,legacyHeaders:false,message:{success:false,message:"Too many sign-in attempts. Please wait before trying again.",errors:["Sign-in rate limit exceeded."]}}, true);


router.post("/login", loginLimiter, validate(LoginSchema), AuthController.login);
router.get("/csrf", AuthController.csrfToken);
router.post("/refresh-token", rateLimit({windowMs:15*60*1000,max:60,keyGenerator:req=>{const token=req.body?.refreshToken||req.cookies?.refreshToken;return typeof token==="string"?createHash("sha256").update(token).digest("hex"):req.ip||"unknown";},standardHeaders:true,legacyHeaders:false}), validate(RefreshTokenSchema), AuthController.refreshToken);
router.post("/logout", authenticate, AuthController.logout);
router.post("/forgot-password", recoveryLimiter, validate(ForgotPasswordSchema), AuthController.forgotPassword);
router.post("/reset-password", recoveryLimiter, validate(ResetPasswordSchema), AuthController.resetPassword);
router.post("/change-password", authenticate, rateLimit({windowMs:15*60*1000,max:10,keyGenerator:req=>req.user!.userId,standardHeaders:true,legacyHeaders:false}), validate(z.object({ currentPassword: z.string().min(1).max(128), newPassword: z.string().min(10).max(72).refine(v=>Buffer.byteLength(v,"utf8")<=72,"Password must be at most 72 bytes."), confirmPassword: z.string().min(10).max(72) }).strict().refine(v => v.newPassword === v.confirmPassword, "Passwords must match.")), AuthController.changePassword);
router.patch("/profile", authenticate, rateLimit({windowMs:15*60*1000,max:30,keyGenerator:req=>req.user!.userId,standardHeaders:true,legacyHeaders:false}), validate(z.object({ name: z.string().trim().min(2,"Enter your full name.").max(120) }).strict()), async (req,res,next) => { try { const result = await AuthService.updateProfile(req.user!.userId, req.body.name); return sendSuccess(res, result, "Profile name updated."); } catch(e) { next(e); } });
router.patch("/change-email", authenticate, rateLimit({windowMs:15*60*1000,max:10,keyGenerator:req=>req.user!.userId,standardHeaders:true,legacyHeaders:false}), validate(z.object({ newEmail: z.string().trim().email("Enter a valid email address").max(254), currentPassword: z.string().min(1).max(128) }).strict()), async (req,res,next) => { try { const result = await AuthService.changeEmail(req.user!.userId, req.body.currentPassword, req.body.newEmail); return sendSuccess(res, result, result.message); } catch(e) { next(e); } });
router.post("/confirm-email-change", recoveryLimiter, validate(z.object({ token: z.string().min(20).max(200) }).strict()), AuthController.confirmEmailChange);
router.get("/email-status", authenticate, AuthController.emailStatus);
router.get("/me", authenticate, AuthController.getMe);

export default router;
