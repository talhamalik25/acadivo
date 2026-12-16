import { connectDB } from "../config/db";
import { Permission } from "../models/permission.model";
import { Role } from "../models/role.model";
import { User } from "../models/user.model";
import { PERMISSIONS, ROLE_PERMISSION_MAP } from "../constants/permissions.constant";
import { SYSTEM_ROLES, UserType, UserStatus } from "../constants/roles.constant";
import { hashPassword } from "./password.util";
import { env } from "../config/env";
import { isLocalMongoUri } from "./localMongoUri";

export const seedDatabase = async () => {
  if (process.env.SEED_FORCE_REMOTE !== "1" && !isLocalMongoUri(env.MONGODB_URI) && env.NODE_ENV !== "production") {
    throw new Error(
      "Refusing to seed: MONGODB_URI is not localhost. Copy .env.development.example to .env.development or set SEED_FORCE_REMOTE=1 only for a deliberate production seed.",
    );
  }
  await connectDB();
  console.log("[Seeder] Starting database initialization...");

  // 1. Seed Permissions
  for (const perm of PERMISSIONS) {
    await Permission.updateOne(
      { code: perm.code },
      { $set: perm },
      { upsert: true }
    );
  }
  console.log(`[Seeder] Seeded ${PERMISSIONS.length} system permissions.`);

  // 2. Seed System Roles
  for (const roleDef of SYSTEM_ROLES) {
    const permissions = ROLE_PERMISSION_MAP[roleDef.userType] || [];
    await Role.updateOne(
      { schoolId: null, code: roleDef.code },
      {
        $set: {
          ...roleDef,
          schoolId: null,
          permissions,
        },
      },
      { upsert: true }
    );
  }
  // Add notice permissions to existing built-in school roles without granting unrelated department permissions.
  await Role.updateMany({ code: "ROLE_SCHOOL_ADMIN" }, { $addToSet: { permissions: { $each: ["notices.view", "notices.manage", "organization.manage"] } } });
  await Role.updateMany({ code: { $in: ["ROLE_TEACHER", "ROLE_FINANCE", "ROLE_EXAM_STAFF", "ROLE_RECEPTIONIST"] } }, { $addToSet: { permissions: "notices.view" } });
  console.log(`[Seeder] Seeded ${SYSTEM_ROLES.length} system roles and synced permissions.`);

  // 3. Seed Platform Super Admin User
  const superAdminRole = await Role.findOne({ code: "ROLE_SUPER_ADMIN" });
  const superAdminEmail = process.env.SUPER_ADMIN_EMAIL || "superadmin@acadivo.com";
  let superAdminUser = await User.findOne({ email: superAdminEmail });

  if (!superAdminUser && process.env.SUPER_ADMIN_INITIAL_PASSWORD) {
    const passwordHash = await hashPassword(process.env.SUPER_ADMIN_INITIAL_PASSWORD!);
    superAdminUser = await User.create({
      schoolId: null,
      roleId: superAdminRole?._id,
      userType: UserType.SUPER_ADMIN,
      name: "AKTech Super Admin",
      email: superAdminEmail,
      passwordHash,
      status: UserStatus.ACTIVE,
      isEmailVerified: true,
    });
    console.log("[Seeder] Created configured Super Admin account.");
  }

  console.log("[Seeder] Complete database seeding finished successfully.");
};

if (require.main === module) {
  seedDatabase()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("[Seeder] Initialization failed. Review server configuration.");
      process.exit(1);
    });
}

