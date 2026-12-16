/**
 * Reproduction seed.
 *
 * Creates TWO obviously-fake schools, each with one user account per portal
 * role, plus a linked student for the parent account. All data is synthetic and
 * all passwords are throwaway. It refuses to run against a non-local database.
 *
 * Run:  pnpm seed:repro
 */
import mongoose from "mongoose";
import { connectDB } from "../config/db";
import { env } from "../config/env";
import { assertLocalMongoUri } from "./localMongoUri";
import { Permission } from "../models/permission.model";
import { Role } from "../models/role.model";
import { User } from "../models/user.model";
import { School } from "../models/school.model";
import { Subscription } from "../models/subscription.model";
import { ClassModel } from "../models/classSection.model";
import { Student } from "../models/student.model";
import { ParentProfile } from "../models/parentProfile.model";
import { PERMISSIONS, ROLE_PERMISSION_MAP } from "../constants/permissions.constant";
import { SYSTEM_ROLES, UserType, UserStatus } from "../constants/roles.constant";
import { SubscriptionStatus, SubscriptionPlan } from "../constants/subscription.constant";
import { hashPassword } from "./password.util";

const THROWAWAY_PASSWORD = process.env.SEED_REPRO_PASSWORD || "throwaway-local-only";

const PORTAL_ROLES = [
  { key: "admin", userType: UserType.SCHOOL_ADMIN, roleCode: "ROLE_SCHOOL_ADMIN", name: "Fake School Admin" },
  { key: "teacher", userType: UserType.TEACHER, roleCode: "ROLE_TEACHER", name: "Fake Teacher" },
  { key: "parent", userType: UserType.PARENT, roleCode: "ROLE_PARENT", name: "Fake Parent" },
  { key: "finance", userType: UserType.FINANCE, roleCode: "ROLE_FINANCE", name: "Fake Finance Officer" },
  { key: "exam", userType: UserType.EXAM_STAFF, roleCode: "ROLE_EXAM_STAFF", name: "Fake Exam Controller" },
  { key: "reception", userType: UserType.RECEPTIONIST, roleCode: "ROLE_RECEPTIONIST", name: "Fake Receptionist" },
] as const;
// There is no UserType.STUDENT portal login in this codebase. Each school still
// gets a linked Demo Student so the parent role has a child record.

const SCHOOLS = [
  {
    name: "Fakeville Public School",
    code: "fakeville",
    slug: "fakeville",
    plan: SubscriptionPlan.PROFESSIONAL,
    status: SubscriptionStatus.ACTIVE,
  },
  {
    name: "Exampleville Academy",
    code: "exampleville",
    slug: "exampleville",
    plan: SubscriptionPlan.ENTERPRISE,
    status: SubscriptionStatus.ACTIVE,
  },
] as const;

const seedRoles = async () => {
  for (const perm of PERMISSIONS) {
    await Permission.updateOne({ code: perm.code }, { $set: perm }, { upsert: true });
  }
  for (const roleDef of SYSTEM_ROLES) {
    const permissions = ROLE_PERMISSION_MAP[roleDef.userType] || [];
    await Role.updateOne(
      { schoolId: null, code: roleDef.code },
      { $set: { ...roleDef, schoolId: null, permissions } },
      { upsert: true },
    );
  }
  // Mirror the production seed so admin/notice permissions match.
  await Role.updateMany(
    { code: "ROLE_SCHOOL_ADMIN" },
    { $addToSet: { permissions: { $each: ["notices.view", "notices.manage", "organization.manage"] } } },
  );
  await Role.updateMany(
    { code: { $in: ["ROLE_TEACHER", "ROLE_FINANCE", "ROLE_EXAM_STAFF", "ROLE_RECEPTIONIST"] } },
    { $addToSet: { permissions: "notices.view" } },
  );
};

export const seedReproduction = async () => {
  assertLocalMongoUri(env.MONGODB_URI, "seed the reproduction dataset");
  await connectDB();
  console.log("[ReproSeed] Seeding permissions and system roles...");
  await seedRoles();

  const passwordHash = await hashPassword(THROWAWAY_PASSWORD);
  const rows: string[] = [];

  for (const schoolDef of SCHOOLS) {
    let school = await School.findOne({ code: schoolDef.code });
    if (!school) {
      school = await School.create({
        name: schoolDef.name,
        code: schoolDef.code,
        slug: schoolDef.slug,
        email: `office@${schoolDef.code}.test`,
        phone: "+92 000 0000000",
        address: `${schoolDef.name} campus, nowhere`,
        studentCountRange: "1-100",
        teacherCount: PORTAL_ROLES.length,
        plan: schoolDef.plan,
        status: schoolDef.status,
        registrationType: "paid",
        accountStatus: "ACTIVE",
      });
    }

    await Subscription.updateOne(
      { schoolId: school._id },
      {
        $set: {
          plan: schoolDef.plan,
          status: schoolDef.status,
          price: 0,
          billingCycle: "monthly",
          currentPeriodStart: new Date(),
          currentPeriodEnd: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
          paymentStatus: "PAID",
        },
      },
      { upsert: true },
    );

    let klass = await ClassModel.findOne({ schoolId: school._id, name: "Grade 1" });
    if (!klass) {
      klass = await ClassModel.create({ schoolId: school._id, name: "Grade 1", code: "G1", numericLevel: 1 });
    }

    for (const role of PORTAL_ROLES) {
      const email = `${role.key}@${school.code}.test`;
      let user = await User.findOne({ email });
      if (!user) {
        const roleDoc = await Role.findOne({ schoolId: null, code: role.roleCode });
        user = await User.create({
          schoolId: school._id,
          roleId: roleDoc?._id,
          userType: role.userType,
          name: role.name,
          email,
          passwordHash,
          status: UserStatus.ACTIVE,
          isEmailVerified: true,
        });
      }
      rows.push(`${role.userType.padEnd(12)} ${email}`);
    }

    // One synthetic student, linked to the parent account so the parent portal has a child.
    let student = await Student.findOne({ schoolId: school._id, name: "Demo Student" });
    if (!student) {
      student = await Student.create({
        schoolId: school._id,
        name: "Demo Student",
        dob: new Date("2015-01-01"),
        gender: "Other",
        classId: klass._id,
        className: klass.name,
        rollNumber: "1",
        admissionDate: new Date(),
        address: "1 Fake Street, Nowhere",
        parentInfo: {
          fatherName: "Fake Parent",
          fatherPhone: "+92 000 0000001",
          guardianEmail: `parent@${school.code}.test`,
        },
        emergencyContact: { name: "Fake Parent", phone: "+92 000 0000001", relation: "Father" },
        status: "ACTIVE",
      });
    }
    const parentUser = await User.findOne({ email: `parent@${school.code}.test` });
    if (parentUser) {
      await ParentProfile.updateOne(
        { userId: parentUser._id },
        { $set: { schoolId: school._id, studentIds: [student._id] } },
        { upsert: true },
      );
    }
  }

  console.log("[ReproSeed] Done. Throwaway logins (password for ALL accounts):", THROWAWAY_PASSWORD);
  console.log("[ReproSeed] No student portal user exists (UserType has no STUDENT). Use parent@<school>.test to open the guardian view of Demo Student.");
  for (const schoolDef of SCHOOLS) {
    console.log(`\n  ${schoolDef.name} (code "${schoolDef.code}", plan ${schoolDef.plan})`);
    for (const row of rows.filter((r) => r.includes(`@${schoolDef.code}.test`))) console.log(`    ${row}`);
  }
};

if (require.main === module) {
  seedReproduction()
    .then(async () => {
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch((err) => {
      console.error("[ReproSeed] Failed:", err?.message || err);
      process.exit(1);
    });
}
