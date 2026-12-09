import { randomUUID } from "crypto";
import jwt, { Secret } from "jsonwebtoken";
import { env } from "../config/env";
import { UserType } from "../constants/roles.constant";

export interface JwtPayloadData {
  userId: string;
  tokenVersion?: number;
  email: string;
  userType: UserType;
  schoolId?: string | null;
  permissions?: string[];
}

export const durationToMs = (value: string, fallbackMs: number): number => {
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) return Number(trimmed) * 1000;
  const match = trimmed.match(/^(\d+)\s*(ms|s|m|h|d|w|y)$/i);
  if (!match) return fallbackMs;
  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const factors: Record<string, number> = {
    ms: 1,
    s: 1000,
    m: 60_000,
    h: 3_600_000,
    d: 86_400_000,
    w: 604_800_000,
    y: 31_536_000_000,
  };
  return amount * (factors[unit] || 1000);
};

export const generateAccessToken = (payload: JwtPayloadData): string => {
  const secret: Secret = env.JWT_ACCESS_SECRET;
  return jwt.sign(payload, secret, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions["expiresIn"],
  });
};

export const generateRefreshToken = (payload: { userId: string; tokenVersion?: number }): string => {
  const secret: Secret = env.JWT_REFRESH_SECRET;
  return jwt.sign(payload, secret, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as jwt.SignOptions["expiresIn"],
    jwtid: randomUUID(),
  });
};

export const verifyAccessToken = (token: string): JwtPayloadData => {
  const secret: Secret = env.JWT_ACCESS_SECRET;
  return jwt.verify(token, secret, { algorithms: ["HS256"] }) as JwtPayloadData;
};

export const verifyRefreshToken = (token: string): { userId: string; tokenVersion?: number } => {
  const secret: Secret = env.JWT_REFRESH_SECRET;
  return jwt.verify(token, secret, { algorithms: ["HS256"] }) as { userId: string; tokenVersion?: number };
};
