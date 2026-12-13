import dotenv from "dotenv";
import fs from "node:fs";
import { z } from "zod";
import { isLocalMongoUri } from "../utils/localMongoUri";

const nodeEnv = process.env.NODE_ENV || "development";
// Precedence: real process env > `.env.<NODE_ENV>` > `.env`.
// The environment-specific file is loaded first so its isolated local
// MONGODB_URI wins over `.env` (which may still hold a remote cluster URI),
// while any value already exported by the shell still takes priority.
const shellMongoUri = process.env.MONGODB_URI;
dotenv.config({ path: `.env.${nodeEnv}` });
dotenv.config();

// Explicit opt-in for remote databases in development. With
// ALLOW_REMOTE_DB=true the MONGODB_URI from `.env` wins over the isolated
// `.env.<NODE_ENV>` override, so the Atlas URI there is used on purpose.
// Tests (NODE_ENV=test) always refuse remote URIs regardless of this flag.
const allowRemoteDb =
  nodeEnv === "development" &&
  /^(1|true|yes|on)$/i.test(process.env.ALLOW_REMOTE_DB || "");

if (allowRemoteDb && !shellMongoUri) {
  try {
    const envFile = dotenv.parse(fs.readFileSync(".env"));
    if (envFile.MONGODB_URI) process.env.MONGODB_URI = envFile.MONGODB_URI;
  } catch {
    // No readable .env — keep the already-loaded URI.
  }
}

const envSchema = z.object({
  PORT: z.string().default("5000"),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  MONGODB_URI: z.string().default("mongodb://127.0.0.1:27017/acadivo_school_crm"),
  ALLOW_REMOTE_DB: z.string().optional(),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  JWT_ACCESS_EXPIRES_IN: z.string().default("15m"),
  JWT_REFRESH_EXPIRES_IN: z.string().default("90d"),
  NEXT_PUBLIC_API_URL: z.string().default("http://localhost:5000/api"),
  FRONTEND_URL: z.string().default("http://localhost:3000"),
  SMTP_HOST: z.string().default("smtp.mailtrap.io"),
  SMTP_PORT: z.string().default("2525"),
  SMTP_USER: z.string().default("placeholder_user"),
  SMTP_PASS: z.string().default("placeholder_pass"),
  FROM_EMAIL: z.string().default("noreply@acadivo.com"),
}).refine(v=>v.JWT_ACCESS_SECRET!==v.JWT_REFRESH_SECRET,{message:"Access and refresh secrets must be different.",path:["JWT_REFRESH_SECRET"]});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) throw new Error("Invalid server configuration: " + parsed.error.issues.map(i => i.path.join(".")).join(", "));

if (parsed.data.NODE_ENV === "test" && !isLocalMongoUri(parsed.data.MONGODB_URI)) {
  throw new Error("Refusing to run tests against a remote MONGODB_URI; tests may only use a localhost database.");
}
if (
  parsed.data.NODE_ENV === "development" &&
  !allowRemoteDb &&
  !isLocalMongoUri(parsed.data.MONGODB_URI)
) {
  throw new Error(
    "Refusing to start the development server against a remote MONGODB_URI. " +
      "Use the isolated local URI (.env.development) or set ALLOW_REMOTE_DB=true to opt in.",
  );
}

if (parsed.data.NODE_ENV === "production") {
  // Production must not silently fall back to localhost development defaults.
  const missing = [
    ["MONGODB_URI", process.env.MONGODB_URI],
    ["FRONTEND_URL", process.env.FRONTEND_URL],
    ["JWT_ACCESS_SECRET", process.env.JWT_ACCESS_SECRET],
    ["JWT_REFRESH_SECRET", process.env.JWT_REFRESH_SECRET],
  ].filter(([, value]) => !value).map(([name]) => name);
  if (missing.length) {
    throw new Error("Missing required production environment variables: " + missing.join(", "));
  }
  if (!/^https:\/\//i.test(parsed.data.FRONTEND_URL)) {
    throw new Error("FRONTEND_URL must use https:// in production.");
  }
}

export const env = parsed.data;
