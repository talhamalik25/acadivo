import rl from "express-rate-limit";
import type { Options } from "express-rate-limit";
import { env } from "../config/env";

// Outside production, rate limits are effectively disabled so local
// development and testing are never blocked by shared-IP budgets.
// Production keeps every configured limit unchanged.
export function rateLimit(options: Partial<Options>) {
  if (env.NODE_ENV === "production") return rl(options as Options);
  const { max: _max, limit: _limit, ...rest } = options as any;
  return rl({ ...rest, max: 1000000, limit: 1000000 } as Options);
}
