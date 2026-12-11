// One-time production setup: system data + a single superadmin account.
//
// Creates ONLY: permissions, system roles, and one SUPER_ADMIN user.
// It never creates schools, demo data, or any tenant records. Safe to re-run
// (all writes are upserts); refuses to touch a database that already has
// users unless --force is passed.
//
// Usage:
//   SUPER_ADMIN_EMAIL=you@example.com SUPER_ADMIN_PASSWORD='...' pnpm setup-prod
//   pnpm setup-prod -- --force        # allow non-empty users collection
//
// The target is read from MONGODB_URI (.env.<NODE_ENV> then .env, same
// precedence as the server). The masked host/db is printed and the exact
// database name must be typed back to confirm before anything is written.
import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import mongoose from "mongoose";
import { PERMISSIONS, ROLE_PERMISSION_MAP } from "../src/server/constants/permissions.constant";
import { SYSTEM_ROLES, UserType, UserStatus } from "../src/server/constants/roles.constant";
import { Permission } from "../src/server/models/permission.model";
import { Role } from "../src/server/models/role.model";
import { User } from "../src/server/models/user.model";
import { hashPassword } from "../src/server/utils/password.util";

const root = path.resolve(__dirname, "..");
const nodeEnv = process.env.NODE_ENV || "production";
dotenv.config({ path: path.join(root, `.env.${nodeEnv}`) });
dotenv.config({ path: path.join(root, ".env") });

const force = process.argv.includes("--force");
const uri = process.env.MONGODB_URI || "";
if (!uri) {
  console.error("MONGODB_URI is not set. Put the new cluster URI in .env first.");
  process.exit(1);
}

function maskUri(value: string): string {
  return value.replace(/(mongodb(?:\+srv)?:\/\/)[^@\s/]+@/gi, "$1[REDACTED]@");
}

async function confirmTarget(dbName: string) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer = await rl.question(
      `Type the database name "${dbName}" to confirm setup target: `,
    );
    if (answer.trim() !== dbName) {
      console.error("Confirmation did not match. Aborted, nothing was written.");
      process.exit(1);
    }
  } finally {
    rl.close();
  }
}

async function main() {
  const parsed = new URL(uri.replace("mongodb+srv://", "https://").replace("mongodb://", "http://"));
  const host = parsed.host;
  const dbName = parsed.pathname.replace(/^\//, "") || "test";

  console.log("=======================================================");
  console.log("Production setup target");
  console.log(`Host: ${host}`);
  console.log(`Database: ${dbName}`);
  console.log("=======================================================");

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  const db = mongoose.connection.db!;

  const userCount = await db.collection("users").countDocuments({});
  const schoolCount = await db.collection("schools").countDocuments({});
  console.log(`Existing documents: users=${userCount}, schools=${schoolCount}`);

  if ((userCount > 0 || schoolCount > 0) && !force) {
    console.error(
      "Refusing to run setup: the target database already contains users or schools. " +
        "This script is for a NEW empty database. Re-run with --force only if you are sure.",
    );
    await mongoose.disconnect();
    process.exit(1);
  }

  await confirmTarget(dbName);

  // 1. Permissions (system)
  for (const perm of PERMISSIONS) {
    await Permission.updateOne({ code: perm.code }, { $set: perm }, { upsert: true });
  }
  console.log(`[Setup] ${PERMISSIONS.length} permissions upserted.`);

  // 2. System roles (same notice-permission sync as the startup seeder)
  for (const roleDef of SYSTEM_ROLES) {
    const permissions = ROLE_PERMISSION_MAP[roleDef.userType] || [];
    await Role.updateOne(
      { schoolId: null, code: roleDef.code },
      { $set: { ...roleDef, schoolId: null, permissions } },
      { upsert: true },
    );
  }
  await Role.updateMany(
    { code: "ROLE_SCHOOL_ADMIN" },
    { $addToSet: { permissions: { $each: ["notices.view", "notices.manage", "organization.manage"] } } },
  );
  await Role.updateMany(
    { code: { $in: ["ROLE_TEACHER", "ROLE_FINANCE", "ROLE_EXAM_STAFF", "ROLE_RECEPTIONIST"] } },
    { $addToSet: { permissions: "notices.view" } },
  );
  console.log(`[Setup] ${SYSTEM_ROLES.length} system roles upserted.`);

  // 3. Superadmin
  const email = (process.env.SUPER_ADMIN_EMAIL || process.env.SUPERADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.SUPER_ADMIN_PASSWORD || process.env.SUPERADMIN_PASSWORD || "";
  if (!email || !password) {
    console.error("Set SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD before running setup.");
    await mongoose.disconnect();
    process.exit(1);
  }
  if (password.length < 12) {
    console.error("SUPER_ADMIN_PASSWORD must be at least 12 characters.");
    await mongoose.disconnect();
    process.exit(1);
  }

  const superAdminRole = await Role.findOne({ code: "ROLE_SUPER_ADMIN" });
  const existing = await User.findOne({ email });
  if (existing) {
    console.log(`[Setup] Superadmin ${email} already exists — left unchanged.`);
  } else {
    await User.create({
      schoolId: null,
      roleId: superAdminRole?._id,
      userType: UserType.SUPER_ADMIN,
      name: process.env.SUPER_ADMIN_NAME || "Super Admin",
      email,
      passwordHash: await hashPassword(password),
      status: UserStatus.ACTIVE,
      isEmailVerified: true,
    });
    console.log(`[Setup] Superadmin ${email} created.`);
  }

  // Summary counts (system collections only)
  const counts: Record<string, number> = {};
  for (const name of ["permissions", "roles", "users", "schools", "plans", "branches"]) {
    counts[name] = await db.collection(name).countDocuments({});
  }
  console.log("[Setup] Collection counts:", JSON.stringify(counts));
  console.log("[Setup] Done. No demo or tenant data was created.");

  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error("[Setup] Failed:", error instanceof Error ? error.message : error);
  try {
    await mongoose.disconnect();
  } catch {}
  process.exit(1);
});
