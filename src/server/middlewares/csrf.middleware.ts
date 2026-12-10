import { timingSafeEqual } from "node:crypto";
import { Request, Response, NextFunction } from "express";
import { env } from "../config/env";
import { sendError } from "../utils/response.util";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const EXEMPT_PATHS = new Set([
  "/api/auth/login",
  "/api/auth/forgot-password",
  "/api/auth/reset-password",
  "/api/public/contact",
  "/api/public/register-school",
]);

// Double-submit: the cookie is sent automatically to the API host. Clients on a
// different subdomain cannot read it via document.cookie; they must use the
// csrfToken from login/refresh or GET /api/auth/csrf and send X-CSRF-Token.
export const csrfCookieOptions = (req: Request) => {
  const proto = (req.get("x-forwarded-proto") || "").split(",")[0].trim().toLowerCase();
  const isHttps = req.secure || proto === "https" || (env.NODE_ENV === "production" && !/^http:\/\//i.test(env.FRONTEND_URL));
  let originHost: string | null = null;
  try { originHost = new URL(req.get("origin") || "").hostname.toLowerCase(); } catch { /* no browser Origin header */ }
  const host = (req.get("x-forwarded-host") || req.get("host") || "").split(",")[0].trim().replace(/:\d+$/, "").toLowerCase();
  const crossOrigin = Boolean(originHost && host && originHost !== host);
  const crossSiteCookie = isHttps && crossOrigin;
  return { httpOnly: false, secure: isHttps, sameSite: (crossSiteCookie ? "none" : "lax") as "none" | "lax", ...(crossSiteCookie ? { partitioned: true } : {}), path: "/" };
};

export const csrfProtection = (req: Request, res: Response, next: NextFunction) => {
  const requestPath = req.originalUrl.split("?")[0];
  if (SAFE_METHODS.has(req.method) || EXEMPT_PATHS.has(requestPath) || !req.cookies?.refreshToken) return next();
  const cookieToken = req.cookies?.acadivoCsrf;
  const headerToken = req.get("X-CSRF-Token");
  if (typeof cookieToken !== "string" || typeof headerToken !== "string") {
    return sendError(res, "CSRF validation failed.", 403);
  }
  const expected = Buffer.from(cookieToken);
  const actual = Buffer.from(headerToken);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    return sendError(res, "CSRF validation failed.", 403);
  }
  next();
};
