import { branchContext } from "../utils/branchScope";
import { resolveBranchContext } from "../services/branchContext.service";
import { routeFeature, hasFeature } from "../../lib/plan-features";
import { Request, Response, NextFunction } from "express";
import { verifyAccessToken, JwtPayloadData } from "../utils/jwt.util";
import { User } from "../models/user.model";
import { expireTrials } from "../services/trialLifecycle.service";
import { School } from "../models/school.model";
import { SubscriptionStatus } from "../constants/subscription.constant";
import { Role } from "../models/role.model";
import { UserStatus, UserType } from "../constants/roles.constant";
import { sendError } from "../utils/response.util";
import { rateLimit, rateLimitEnvInt } from "../utils/rateLimit.util";

// Generous per-user budget for authenticated API traffic. Keyed by user+tenant
// so many staff/parents behind one school NAT IP never share a bucket, while a
// single abusive account is still capped. Sensitive endpoints (login, password,
// email, imports, exports) keep their own stricter per-route limiters.
const authenticatedApiLimiter = rateLimit({
  windowMs: 60_000,
  max: rateLimitEnvInt("RATE_LIMIT_USER_PER_MINUTE", 600),
  keyGenerator: (req) => `${req.user?.userId || req.ip || "unknown"}:${req.user?.schoolId || "platform"}`,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests. Please wait a moment and try again.",
    errors: ["Rate limit exceeded."],
  },
});

export interface AuthenticatedUser extends JwtPayloadData {
  roleCode?: string;
  plan?: string;
  billingPlan?: string;
  organizationId?: string;
  branchId?: string | null;
  isOrganizationOwner?: boolean;
  isSuperAdmin: boolean;
  isDemo?: boolean;
}

// Demo tenants (School.isDemo) are publicly explorable but strictly read-only.
// Safe HTTP methods always pass; writes are limited to endpoints that cannot
// mutate school records (previews, exports, reports, assistant Q&A, personal
// preferences and session logout). Everything else is rejected centrally here
// so no individual route can accidentally allow demo writes.
const DEMO_SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const DEMO_READ_ONLY_POST = /^\/api\/(?:auth\/logout|workspace\/(?:pinned-pages|notifications\/|assistant)|smart-reports\/)/;
const DEMO_READ_ONLY_SEGMENT = /\/(?:preview|export|sheet|print|download|report|search|matrix|directory|summary|analytics|assistant)(?:\/|$)/;
const DEMO_READ_ONLY_PATCH = /^\/api\/notices\/[^/]+\/read$/;

function demoWriteAllowed(method: string, path: string): boolean {
  if (method === "POST") return DEMO_READ_ONLY_POST.test(path) || DEMO_READ_ONLY_SEGMENT.test(path);
  if (method === "PATCH") return DEMO_READ_ONLY_PATCH.test(path);
  return false;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export const authenticate = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return sendError(res, "Authentication required. Please provide a valid token.", 401);
    }

    const token = authHeader.split(" ")[1];
    const decoded = verifyAccessToken(token);

    // Fetch user from DB to ensure status is active
    const user = await User.findById(decoded.userId).populate("roleId");
    if (!user) {
      return sendError(res, "User account no longer exists.", 401);
    }

    if ((decoded.tokenVersion || 0) !== (user.tokenVersion || 0)) return sendError(res, "Your password changed. Please sign in again.", 401);

    const billingRoute = /^\/api\/subscription-payments(?:\/|$)/.test(req.originalUrl.split("?")[0]) || ["/api/auth/me", "/api/auth/logout", "/api/subscriptions/current"].includes(req.originalUrl.split("?")[0]);
    const pendingAdmin = user.userType === UserType.SCHOOL_ADMIN && user.status === UserStatus.PENDING_APPROVAL;
    if (user.status !== UserStatus.ACTIVE && !(pendingAdmin && billingRoute)) {
      return sendError(
        res,
        `Your account status is '${user.status}'. Access is restricted until approved.`,
        403
      );
    }

    let school: any;
    if (user.userType !== UserType.SUPER_ADMIN && user.schoolId) {
      await expireTrials(user.schoolId.toString());
      school = await School.findById(user.schoolId).select("status registrationType plan name address phone email accountStatus isDemo");
      if (!school) {
        return sendError(res, "Your school account could not be found. Contact your school administrator.", 403);
      }
      if(school.accountStatus==="DEACTIVATED" && !(billingRoute&&user.userType===UserType.SCHOOL_ADMIN))return sendError(res,"Your organization is deactivated. Contact Acadivo support; school administrators can still access billing.",403);
      if (school.status === SubscriptionStatus.PENDING_APPROVAL && school.registrationType !== "paid") return sendError(res, "Your free trial request is under review. You will receive an email once approved.", 403);
      if ((![SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIAL].includes(school.status)) && !(billingRoute && user.userType === UserType.SCHOOL_ADMIN) && ![SubscriptionStatus.SUSPENDED, SubscriptionStatus.CANCELLED].includes(school.status)) {
        return sendError(
          res,
          school.status === SubscriptionStatus.TRIAL_EXPIRED ? "Your free trial has ended. Upgrade your plan to continue using your School CRM." : "Your school subscription does not currently allow CRM access.",
          403
        );
      }
      if ([SubscriptionStatus.SUSPENDED, SubscriptionStatus.CANCELLED].includes(school.status)) {
        return sendError(res, "Your school account is currently restricted. Please contact Acadivo support.", 403);
      }
    }

    let userPermissions: string[] = [];
    let roleCode: string | undefined;

    if (user.roleId && typeof user.roleId === "object") {
      const roleObj = user.roleId as any;
      roleCode = roleObj.code;
      if (Array.isArray(roleObj.permissions)) {
        userPermissions = roleObj.permissions;
      }
    }

    req.user = {
      userId: user._id.toString(),
      email: user.email,
      userType: user.userType,
      schoolId: user.schoolId ? user.schoolId.toString() : null,
      permissions: userPermissions,
      roleCode,
      isSuperAdmin: user.userType === UserType.SUPER_ADMIN,
    };

    return authenticatedApiLimiter(req, res, () => {
      void (async () => {
        if (school) {
          const scope = await resolveBranchContext(user, school, req.get("X-Acadivo-Branch"));
          Object.assign(scope, { userId: String(user._id), userType: user.userType });
          const plan = school.status === "TRIAL" ? "FREE_TRIAL" : school.plan;
          scope.plan = plan;
          Object.assign(req.user!, { plan, billingPlan: school.plan, organizationId: scope.organizationId, branchId: scope.branchId, isOrganizationOwner: scope.owner, isDemo: school.isDemo === true });
          const requestPath = req.originalUrl.split("?")[0];
          if (school.isDemo === true && !DEMO_SAFE_METHODS.has(req.method.toUpperCase()) && !demoWriteAllowed(req.method.toUpperCase(), requestPath)) {
            return sendError(res, "You're exploring the public demo — this sample environment is read-only.", 403);
          }
          const schoolAdminCoreAdmissions = user.userType === UserType.SCHOOL_ADMIN && /^\/api\/receptionist\/(?:admissions(?:\/|$)|fee-structure-choices(?:\/|$)|class-categories(?:\/|$)|classes(?:\/|$)|academic-sessions(?:\/|$))/.test(requestPath);
          const feature = routeFeature(requestPath);
          if (feature && !schoolAdminCoreAdmissions && !hasFeature(plan, feature)) return sendError(res, `Your subscription does not include ${feature.toLowerCase().replaceAll("_", " ")}.`, 403);
          return branchContext.run(scope, next);
        }
        next();
      })().catch(next);
    });
  } catch (error: any) {
    if (error.statusCode) return sendError(res, error.message, error.statusCode);
    if (error.name === "TokenExpiredError") {
      return sendError(res, "Token expired. Please refresh your session.", 401);
    }
    return sendError(res, "Invalid or corrupted authentication token.", 401);
  }
};



