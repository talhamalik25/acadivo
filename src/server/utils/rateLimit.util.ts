import rl from "express-rate-limit";
import type { Options } from "express-rate-limit";
import { env } from "../config/env";

// Outside production, rate limits are effectively disabled so local
// development and testing are never blocked by shared-IP budgets.
// Production keeps every configured limit unchanged.
export function rateLimit(options: Partial<Options>, alwaysEnforce = false) {
  // RATE_LIMIT_STRICT=1 lets tests exercise real limits outside production.
  if (env.NODE_ENV === "production" || alwaysEnforce || process.env.RATE_LIMIT_STRICT === "1") return rl(options as Options);
  const { max: _max, limit: _limit, ...rest } = options as any;
  return rl({ ...rest, max: 1000000, limit: 1000000 } as Options);
}

// Positive-integer env override for limiter budgets; invalid/missing values
// fall back to the safe default.
export function rateLimitEnvInt(name: string, fallback: number): number {
  const raw = process.env[name];
  const value = raw === undefined ? NaN : Number(raw);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
}
