import { Request, Response, NextFunction } from "express";
import { env } from "../config/env";
import { AuthService } from "../services/auth.service";
import { durationToMs } from "../utils/jwt.util";
import { sendSuccess } from "../utils/response.util";
import { csrfCookieOptions } from "../middlewares/csrf.middleware";
import { randomBytes } from "node:crypto";

const DEFAULT_REFRESH_COOKIE_MS = 365 * 24 * 60 * 60 * 1000;

const issueCsrfToken = (req: Request, res: Response, reuseExisting = false) => {
  const existing = req.cookies?.acadivoCsrf;
  const token =
    reuseExisting && typeof existing === "string" && existing.length >= 16
      ? existing
      : randomBytes(32).toString("base64url");
  if (token !== existing) res.cookie("acadivoCsrf", token, csrfCookieOptions(req));
  return token;
};

const requestHostname = (value: string | undefined): string | null => {
  if (!value) return null;
  try {
    return new URL(value).hostname.toLowerCase();
  } catch {
    return null;
  }
};

const apiHostname = (req: Request): string => {
  const host = (req.get("x-forwarded-host") || req.get("host") || "").split(",")[0].trim();
  return host.replace(/:\d+$/, "").toLowerCase();
};

export const clearRefreshCookieOptions = (req: Request) => {
  const proto = (req.get("x-forwarded-proto") || "").split(",")[0].trim().toLowerCase();
  const isHttps = req.secure || proto === "https" || (env.NODE_ENV === "production" && !/^http:\/\//i.test(env.FRONTEND_URL));
  const originHost = requestHostname(req.get("origin"));
  const host = apiHostname(req);
  const crossOrigin = Boolean(originHost && host && originHost !== host);
  const crossSiteCookie = isHttps && crossOrigin;
  return {
    httpOnly: true,
    secure: isHttps,
    sameSite: (crossSiteCookie ? "none" : "lax") as "none" | "lax",
    ...(crossSiteCookie ? { partitioned: true } : {}),
    path: "/",
  };
};

export const refreshCookieOptions = (req: Request) => ({
  ...clearRefreshCookieOptions(req),
  maxAge: durationToMs(env.JWT_REFRESH_EXPIRES_IN, DEFAULT_REFRESH_COOKIE_MS),
});

export class AuthController {
  static async login(req: Request, res: Response, next: NextFunction) {
    try {
      const ipAddress = req.ip || req.socket.remoteAddress || "127.0.0.1";
      const userAgent = req.headers["user-agent"] || "Unknown";

      const result = await AuthService.login(req.body, ipAddress, userAgent);

      // Set httpOnly refresh cookie
      res.cookie("refreshToken", result.refreshToken, refreshCookieOptions(req));
      const csrfToken = issueCsrfToken(req, res);
      const { refreshToken: _refreshToken, ...publicResult } = result;
      return sendSuccess(res, { ...publicResult, csrfToken }, "Login successful.");
    } catch (error) {
      next(error);
    }
  }

  static async refreshToken(req: Request, res: Response, next: NextFunction) {
    try {
      const token = req.body.refreshToken || req.cookies?.refreshToken;
      if (!token) {
        throw { statusCode: 400, message: "Refresh token is required." };
      }

      const result = await AuthService.refreshToken(token);

      res.cookie("refreshToken", result.refreshToken, refreshCookieOptions(req));
      const csrfToken = issueCsrfToken(req, res, true);
      const { refreshToken: _refreshToken, ...publicResult } = result;
      return sendSuccess(res, { ...publicResult, csrfToken }, "Token refreshed successfully.");
    } catch (error) {
      next(error);
    }
  }

  static async logout(req: Request, res: Response, next: NextFunction) {
    try {
      if (req.user) {
        await AuthService.logout(req.user.userId);
      }
      res.clearCookie("refreshToken", clearRefreshCookieOptions(req));
      res.clearCookie("acadivoCsrf", csrfCookieOptions(req));
      return sendSuccess(res, null, "Logged out successfully.");
    } catch (error) {
      next(error);
    }
  }

  static async forgotPassword(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AuthService.forgotPassword(req.body.email);
      return sendSuccess(res, result, result.message);
    } catch (error) {
      next(error);
    }
  }

  static async resetPassword(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AuthService.resetPassword(req.body.token, req.body.newPassword);
      return sendSuccess(res, result, result.message);
    } catch (error) {
      next(error);
    }
  }

  static csrfToken(req: Request, res: Response) {
    const csrfToken = issueCsrfToken(req, res, true);
    return sendSuccess(res, { csrfToken }, "CSRF token issued.");
  }

  static async changePassword(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AuthService.changePassword(req.user!.userId, req.body.currentPassword, req.body.newPassword);
      res.cookie("refreshToken", result.refreshToken, refreshCookieOptions(req));
      const csrfToken = issueCsrfToken(req, res, true);
      return sendSuccess(res, { accessToken: result.accessToken, csrfToken }, result.message);
    } catch (error) {
      next(error);
    }
  }

  static async confirmEmailChange(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AuthService.confirmEmailChange(req.body.token);
      return sendSuccess(res, result, result.message);
    } catch (error) {
      next(error);
    }
  }

  static emailStatus(_req: Request, res: Response) {
    return sendSuccess(res, AuthService.emailStatus(), "Email status retrieved.");
  }

  static async getMe(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        throw { statusCode: 401, message: "Not authenticated." };
      }
      const user = await AuthService.getMe(req.user.userId);
      return sendSuccess(res, user, "User profile retrieved.");
    } catch (error) {
      next(error);
    }
  }
}
