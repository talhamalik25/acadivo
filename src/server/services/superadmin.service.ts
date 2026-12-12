import { DEFAULT_SUBSCRIPTION_PRICES } from "../../lib/subscription-prices";
import {frontendLink} from "../utils/emailTemplate";
import {randomBytes} from "crypto";
import { PLAN_FEATURE_LABELS, PLAN_FEATURES } from "../../lib/plan-features";
import mongoose from "mongoose";
import { platformAnalytics } from "./platformAnalytics.service";
import { School } from "../models/school.model";
import { Role } from "../models/role.model";
import { Student } from "../models/student.model";
import { User } from "../models/user.model";
import { Subscription } from "../models/subscription.model";
import { AcademicSession } from "../models/academicSession.model";
import { AuditLog } from "../models/auditLog.model";
import { Plan } from "../models/plan.model";
import { UserStatus, UserType } from "../constants/roles.constant";
import { SubscriptionStatus, SubscriptionPlan, PLAN_PRICING_PKR, STANDARD_TRIAL_DAYS } from "../constants/subscription.constant";
import { hashPassword } from "../utils/password.util";
import { sendEmailNotification } from "../utils/email.util";
import { env } from "../config/env";
import { toUrlSlug } from "../utils/slug.util";

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function uniqueSchoolIdentifiers(schoolName: string) {
  const baseCode = schoolName.toLowerCase().replace(/[^a-z0-9]/g, "");
  let code = baseCode.length >= 3 ? baseCode : `sch${baseCode}`;
  let counter = 1;
  while (await School.exists({ code })) { code = `${baseCode}${counter}`; counter += 1; }
  const slugBase = toUrlSlug(schoolName);
  let slug = slugBase;
  let slugCounter = 1;
  while (await School.exists({ slug })) { slugCounter += 1; slug = `${slugBase}-${slugCounter}`; }
  return { code, slug };
}

async function schoolAdminRole() {
  let role = await Role.findOne({ code: "ROLE_SCHOOL_ADMIN" });
  if (!role) {
    role = await Role.create({
      schoolId: null,
      name: "School Principal / Admin",
      code: "ROLE_SCHOOL_ADMIN",
      userType: UserType.SCHOOL_ADMIN,
      description: "Full administrative access within the school campus",
      permissions: ["students.view", "students.create", "students.update", "students.delete", "teachers.view", "teachers.create", "teachers.update", "attendance.view", "attendance.manage", "fees.view", "fees.collect", "fees.update", "fees.delete", "exams.view", "exams.manage", "results.view", "results.enter", "results.publish", "settings.view", "settings.update", "users.view", "users.manage", "reports.view"],
      isSystemRole: true,
    });
  }
  return role;
}

export class SuperAdminService {
  static async changeAccountStatus(schoolId:string,input:{status:"ACTIVE"|"DEACTIVATED";expectedRevision:number;reason?:string},actor:{userId:string;email:string}){
    const session=await mongoose.startSession();let result:any;
    try{await session.withTransaction(async()=>{
      const existing=await School.findById(schoolId).session(session);
      if(!existing)throw {statusCode:404,message:"Organization not found."};
      if(existing.status==="PENDING_APPROVAL")throw {statusCode:409,message:"Review this registration through Applications first. Account activation cannot approve a pending school."};
      if((existing.accountRevision||0)!==input.expectedRevision)throw {statusCode:409,message:"Account status changed. Refresh before retrying."};
      if((existing.accountStatus||"ACTIVE")===input.status){result=existing;return;}
      result=await School.findOneAndUpdate({_id:schoolId,$or:[{accountRevision:input.expectedRevision},...(input.expectedRevision===0?[{accountRevision:{$exists:false}}]:[])]},{$set:{accountStatus:input.status,accountStatusReason:input.reason?.trim()||"",accountStatusChangedAt:new Date(),accountStatusChangedBy:actor.userId},$inc:{accountRevision:1}},{session,new:true,runValidators:true});
      if(!result)throw {statusCode:409,message:"Account status changed. Refresh before retrying."};
      await AuditLog.create([{actorName:actor.email,actorEmail:actor.email,actorRole:"SUPER_ADMIN",schoolId:result._id,schoolName:result.name,action:"ORGANIZATION_"+input.status,resource:`School:${result._id}`,details:JSON.stringify({actorId:actor.userId,previous:existing.accountStatus||"ACTIVE",next:input.status,reason:input.reason?.trim()||""})}],{session});
    });}finally{await session.endSession();}
    return {school:result,message:input.status==="ACTIVE"?"Organization activated successfully.":"Organization deactivated successfully."};
  }

  static async logAudit(data: {
    actorName: string;
    actorEmail: string;
    actorRole: string;
    action: string;
    schoolName?: string;
    schoolId?: any;
    resource: string;
    ipAddress?: string;
    details?: string;
  }) {
    return AuditLog.create(data);
  }

  static async approveSchool(schoolId: string, actor: any = { name: "Super Admin", email: "admin@acadivo.com" }, options: { plan?: SubscriptionPlan; notes?: string } = {}) {
    const session = await mongoose.startSession();
    let school: any;
    const paidPlan = options.plan && options.plan !== SubscriptionPlan.FREE_TRIAL ? options.plan : null;
    try {
      await session.withTransaction(async () => {
        const now = new Date(), trialEndsAt = new Date(now.getTime() + STANDARD_TRIAL_DAYS * 86400000);
        const approvedPlan = paidPlan || SubscriptionPlan.FREE_TRIAL;
        const approvedStatus = paidPlan ? SubscriptionStatus.ACTIVE : SubscriptionStatus.TRIAL;
        const periodEnd = paidPlan ? new Date(now.getTime() + 30 * 86400000) : undefined;
        school = await School.findOneAndUpdate({ _id: schoolId, status: SubscriptionStatus.PENDING_APPROVAL, registrationType: { $ne: "paid" }, trialStartedAt: null }, { $set: { status: approvedStatus, plan: approvedPlan, trialStartedAt: now, trialEndsAt: paidPlan ? undefined : trialEndsAt, ...(options.notes?.trim() ? { adminNotes: options.notes.trim() } : {}) } }, { new: true, runValidators: true, session });
        if (!school) throw { statusCode: 409, message: "This application was already reviewed or requires payment verification. Refresh and retry." };
        const admin = await User.findOne({ schoolId: school._id, userType: UserType.SCHOOL_ADMIN }).session(session);
        if (!admin) throw { statusCode: 409, message: "No registered school administrator exists. Approval was not applied." };
        await User.updateMany({ schoolId: school._id, status: UserStatus.PENDING_APPROVAL }, { $set: { status: UserStatus.ACTIVE }, $unset: { refreshTokenHash: 1 } }, { session });
        await Subscription.findOneAndUpdate({ schoolId: school._id }, { $set: { plan: approvedPlan, status: approvedStatus, price: paidPlan ? PLAN_PRICING_PKR[paidPlan] : 0, trialStartedAt: now, trialEndsAt: paidPlan ? undefined : trialEndsAt, ...(paidPlan ? { currentPeriodStart: now, currentPeriodEnd: periodEnd, paymentStatus: "PAID" as const } : {}) } }, { upsert: true, runValidators: true, session });
        if (!await AcademicSession.exists({ schoolId: school._id }).session(session)) {
          const year = now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1;
          await AcademicSession.create([{ schoolId: school._id, name: `${year}-${year + 1}`, startDate: new Date(year, 7, 1), endDate: new Date(year + 1, 5, 30), isCurrent: true }], { session });
        }
        await AuditLog.create([{ actorName: actor.name || "Super Admin", actorEmail: actor.email, actorRole: "SUPER_ADMIN", action: "SCHOOL_APPROVED", schoolName: school.name, schoolId: school._id, resource: `School:${school._id}`, details: `${paidPlan ? `${paidPlan} plan` : "Free trial request"} approved${options.notes?.trim() ? `. Notes: ${options.notes.trim()}` : ""}.` }], { session });
      });
    } finally { await session.endSession(); }
    // Only the winning manual approval sends mail, after the transaction commits.
    const admin = await User.findOne({ schoolId: school._id, userType: UserType.SCHOOL_ADMIN }).select("email name");
    if (admin?.email) await sendEmailNotification({ to: admin.email, subject: "School Registration Approved", greeting: `Hello ${admin.name || "School Admin"},`, text: paidPlan ? `Your school registration has been approved on the ${paidPlan} plan. Sign in using your existing account.` : "Your school registration has been approved. Your 14-day free trial is now active. Sign in using your existing account.", actionLabel:"Log In to Acadivo", actionUrl:frontendLink(env.FRONTEND_URL,`/${school.slug || school.code}/login`,env.NODE_ENV==="production") }).catch(() => console.error("[EMAIL] School approval notification failed."));
    return { schoolId: school._id, schoolName: school.name, status: school.status, trialStartedAt: school.trialStartedAt, trialEndsAt: school.trialEndsAt, message: paidPlan ? `School '${school.name}' approved on the ${paidPlan} plan.` : `School '${school.name}' approved. 14-Day Free Trial activated.` };
  }

  static async rejectSchool(schoolId: string, reason?: string, actor: any = { name: "Super Admin", email: "admin@acadivo.com" }) {
    if (!reason?.trim()) throw { statusCode: 400, message: "A rejection reason is required." };
    const session = await mongoose.startSession();
    let school: any;
    try { await session.withTransaction(async () => {
      school = await School.findOneAndUpdate({ _id: schoolId, status: SubscriptionStatus.PENDING_APPROVAL }, { $set: { status: SubscriptionStatus.SUSPENDED } }, { new: true, runValidators: true, session });
      if (!school) throw { statusCode: 409, message: "This application was already reviewed. Refresh and retry." };
      await User.updateMany({ schoolId: school._id }, { $set: { status: UserStatus.DEACTIVATED }, $unset: { refreshTokenHash: 1 } }, { session });
      await Subscription.updateOne({ schoolId: school._id }, { $set: { status: SubscriptionStatus.SUSPENDED } }, { session });
      await AuditLog.create([{ actorName: actor.name || "Super Admin", actorEmail: actor.email, actorRole: "SUPER_ADMIN", action: "SCHOOL_REJECTED", schoolName: school.name, schoolId: school._id, resource: `School:${school._id}`, details: `Reason: ${reason.trim()}` }], { session });
    }); } finally { await session.endSession(); }
    return { schoolId: school._id, message: `School '${school.name}' registration rejected.` };
  }

  static async extendTrial(schoolId: string, days: number = 7, actor: any = { name: "Super Admin", email: "admin@acadivo.com" }) {
    const school = await School.findById(schoolId);
    if (!school) {
      throw { statusCode: 404, message: "School not found." };
    }

    if (![SubscriptionStatus.TRIAL, SubscriptionStatus.TRIAL_EXPIRED].includes(school.status)) throw { statusCode: 409, message: "Only an existing free trial may be extended." };
    const currentExpiry = school.trialEndsAt && new Date(school.trialEndsAt) > new Date() ? new Date(school.trialEndsAt) : new Date();
    const newExpiry = new Date(currentExpiry.getTime() + days * 24 * 60 * 60 * 1000);

    school.trialEndsAt = newExpiry;
    school.status = SubscriptionStatus.TRIAL;
    await school.save();

    await Subscription.updateOne(
      { schoolId: school._id },
      { $set: { trialEndsAt: newExpiry, status: SubscriptionStatus.TRIAL } }
    );

    await this.logAudit({
      actorName: actor.name,
      actorEmail: actor.email,
      actorRole: "SUPER_ADMIN",
      action: "TRIAL_EXTENDED",
      schoolName: school.name,
      schoolId: school._id,
      resource: `School:${school._id}`,
      details: `Extended by ${days} days until ${newExpiry.toISOString().split("T")[0]}.`,
    });

    return {
      schoolId: school._id,
      trialEndsAt: school.trialEndsAt,
      message: `Trial for '${school.name}' extended by ${days} days until ${newExpiry.toISOString().split("T")[0]}.`,
    };
  }

  static async resetAdminPassword(userId: string, newPassword?: string, actor: any = { name: "Super Admin", email: "admin@acadivo.com" }) {
    const user = await User.findById(userId).select("+refreshTokenHash").populate("schoolId");
    if (!user) {
      throw { statusCode: 404, message: "User account not found." };
    }

    const tempPassword = newPassword || randomBytes(24).toString("base64url");
    user.passwordHash = await hashPassword(tempPassword);
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    user.refreshTokenHash = undefined;
    await user.save();

    const schoolName = (user.schoolId as any)?.name || "Platform";

    await this.logAudit({
      actorName: actor.name,
      actorEmail: actor.email,
      actorRole: "SUPER_ADMIN",
      action: "PASSWORD_RESET_BY_ADMIN",
      schoolName,
      schoolId: user.schoolId ? user.schoolId._id : undefined,
      resource: `User:${user._id}`,
      details: `Admin password reset for ${user.email}.`,
    });

    return {
      userId: user._id,
      email: user.email,
      tempPassword,
      message: `Password reset successfully for ${user.email}. (Temporary password generated safely).`,
    };
  }

  static async getSchoolDetails(schoolId: string) {
    const school = await School.findById(schoolId);
    if (!school) {
      throw { statusCode: 404, message: "School not found." };
    }

    const users = await User.find({ schoolId }).select("-passwordHash -refreshTokenHash").populate("roleId");
    const subscription = await Subscription.findOne({ schoolId });
    const academicSessions = await AcademicSession.find({ schoolId }).sort({ startDate: -1 });
    const auditLogs = await AuditLog.find({ schoolId }).sort({ createdAt: -1 }).limit(20);

    return {
      school,
      users,
      subscription,
      academicSessions,
      auditLogs,
    };
  }

  static async getPendingSchools() {
    const schools = await School.find({ status: SubscriptionStatus.PENDING_APPROVAL, isDemo: { $ne: true } }).sort({ createdAt: -1 }).lean();
    const admins = await User.find({ schoolId: { $in: schools.map(s => s._id) }, userType: UserType.SCHOOL_ADMIN }).select("schoolId name email").lean();
    return schools.map(school => { const admin = admins.find(user => String(user.schoolId) === String(school._id)); return { ...school, adminName: admin?.name, adminEmail: admin?.email }; });
  }

  static async getAllSchools(query: { search?: string; status?: string; plan?: string; accountStatus?: string; sort?: string; order?: string; page?: number; limit?: number } = {}) {
    const filter: any = {};
    if (query.status && Object.values(SubscriptionStatus).includes(query.status as SubscriptionStatus)) filter.status = query.status;
    if (query.plan && Object.values(SubscriptionPlan).includes(query.plan as SubscriptionPlan)) filter.plan = query.plan;
    if (query.accountStatus === "ACTIVE" || query.accountStatus === "DEACTIVATED") filter.accountStatus = query.accountStatus;
    if (query.search?.trim()) {
      const rx = new RegExp(escapeRegex(query.search.trim()), "i");
      filter.$or = [{ name: rx }, { email: rx }, { code: rx }];
    }
    const sortField = ["createdAt", "name", "status"].includes(query.sort || "") ? query.sort! : "createdAt";
    const sortDir = query.order === "asc" ? 1 : -1;
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 20));
    const [items, total] = await Promise.all([
      School.find(filter).sort({ [sortField]: sortDir }).skip((page - 1) * limit).limit(limit).lean(),
      School.countDocuments(filter),
    ]);
    return { items, total, page, limit, pages: Math.ceil(total / limit) };
  }

  static async getAllUsers(query: { search?: string; schoolId?: string; role?: string; status?: string; page?: number; limit?: number } = {}) {
    const filter: any = {};
    if (query.schoolId) filter.schoolId = query.schoolId;
    if (filterUserType(query.role)) filter.userType = query.role;
    if (query.status && Object.values(UserStatus).includes(query.status as UserStatus)) filter.status = query.status;
    if (query.search?.trim()) {
      const rx = new RegExp(escapeRegex(query.search.trim()), "i");
      filter.$or = [{ name: rx }, { email: rx }];
    }
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 25));
    const [items, total] = await Promise.all([
      User.find(filter).populate("schoolId", "name code").populate("roleId", "name code").select("-passwordHash -refreshTokenHash").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      User.countDocuments(filter),
    ]);
    return { items, total, page, limit, pages: Math.ceil(total / limit) };
  }

  static async updateSchoolStatus(schoolId: string, status: SubscriptionStatus, plan?: SubscriptionPlan, actor: any = { name: "Super Admin", email: "admin@acadivo.com" }) {
    const school = await School.findById(schoolId);
    if (!school) {
      throw { statusCode: 404, message: "School not found." };
    }

    if(school.status===SubscriptionStatus.PENDING_APPROVAL&&status!==SubscriptionStatus.PENDING_APPROVAL)throw {statusCode:409,message:"Use Applications or Payment Verification to approve pending schools."};
    school.status = status;
    if (plan) school.plan = plan;
    await school.save();

    await Subscription.updateOne(
      { schoolId: school._id },
      { $set: { status, ...(plan ? { plan, price: PLAN_PRICING_PKR[plan] } : {}) } }
    );

    await this.logAudit({
      actorName: actor.name,
      actorEmail: actor.email,
      actorRole: "SUPER_ADMIN",
      action: "SUBSCRIPTION_STATUS_UPDATED",
      schoolName: school.name,
      schoolId: school._id,
      resource: `School:${school._id}`,
      details: `Status set to ${status}${plan ? `, Plan set to ${plan}` : ""}`,
    });

    return {
      schoolId: school._id,
      status: school.status,
      plan: school.plan,
      message: `School '${school.name}' status updated to ${status}.`,
    };
  }

  static async getAuditLogs(query: { search?: string; action?: string; schoolId?: string; page?: number; limit?: number } = {}) {
    const filter: any = {};
    if (query.schoolId) filter.schoolId = query.schoolId;
    if (query.action?.trim()) filter.action = new RegExp(`^${escapeRegex(query.action.trim())}`, "i");
    if (query.search?.trim()) {
      const rx = new RegExp(escapeRegex(query.search.trim()), "i");
      filter.$or = [{ action: rx }, { actorEmail: rx }, { actorName: rx }, { schoolName: rx }, { resource: rx }];
    }
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 25));
    const [items, total] = await Promise.all([
      AuditLog.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      AuditLog.countDocuments(filter),
    ]);
    return { items, total, page, limit, pages: Math.ceil(total / limit) };
  }

  static async getPlans() {
    const defaultPlans = [
      {
        code: SubscriptionPlan.STARTER,
        name: "Starter Plan",
        priceMonthlyPKR: DEFAULT_SUBSCRIPTION_PRICES.STARTER.monthly,
        priceAnnualPKR: DEFAULT_SUBSCRIPTION_PRICES.STARTER.annualMonthly,
        description: "Essential administrative suite for growing single-campus schools.",
        features: ["Student Management", "Teacher Directory", "Classes & Sections", "Subjects", "Attendance Register", "Timetable Allocation", "Basic Overview Dashboard", "Standard Exportable Reports", "School Branding", "Standard Support"],
        isActive: true,
      },
      {
        code: SubscriptionPlan.PROFESSIONAL,
        name: "Professional Plan",
        priceMonthlyPKR: DEFAULT_SUBSCRIPTION_PRICES.PROFESSIONAL.monthly,
        priceAnnualPKR: DEFAULT_SUBSCRIPTION_PRICES.PROFESSIONAL.annualMonthly,
        description: "Complete ERP suite with automated Fee Challans, Exams & Marksheets.",
        features: ["Everything in Starter", "Fee Management", "Automated 3-Part Fee Challans", "Payment Receipts", "Expenses", "Exam Schedules", "Marks Entry", "Professional Marksheets", "Class Position Ranks", "Certificates", "Multiple Staff Roles", "Priority Support"],
        isActive: true,
      },
      {
        code: SubscriptionPlan.ENTERPRISE,
        name: "Enterprise Plan",
        priceMonthlyPKR: DEFAULT_SUBSCRIPTION_PRICES.ENTERPRISE.monthly,
        priceAnnualPKR: DEFAULT_SUBSCRIPTION_PRICES.ENTERPRISE.annualMonthly,
        description: "Full-scale ERP for multi-branch school networks & educational groups.",
        features: ["Everything in Professional", "Multi-Branch Centralized Dashboard", "Advanced Ledger Finance", "Staff Payroll", "Library Module", "Transport & Bus Routes", "Asset Inventory", "Executive Analytics", "Custom Roles", "Dedicated Support", "Custom Setup"],
        isActive: true,
      },
    ];

    const dbPlans = await Plan.find();
    if (dbPlans.length === 0) {
      try{await Plan.bulkWrite(defaultPlans.map(plan=>({updateOne:{filter:{code:plan.code},update:{$setOnInsert:plan},upsert:true}})),{ordered:false});}catch(e:any){if(e.code!==11000)throw e;}
      const created = await Plan.find();
      return created.map((p:any)=>({...p.toObject(),features:PLAN_FEATURE_LABELS[p.code]||[],enabledFeatures:PLAN_FEATURES[p.code]||[]}));
    }

    return dbPlans.map((p:any)=>({...(typeof p.toObject === "function" ? p.toObject() : p),features:PLAN_FEATURE_LABELS[p.code]||[],enabledFeatures:PLAN_FEATURES[p.code]||[]}));
  }

  static async createSchool(input: {
    schoolName: string; schoolEmail: string; schoolPhone: string; schoolAddress: string;
    studentCountRange: string; teacherCount: number;
    adminName: string; adminEmail: string; adminPhone?: string;
    password?: string; plan: SubscriptionPlan; status: string;
    billingCycle: "monthly" | "annual"; trialDays?: number;
    currentPeriodEnd?: string; price?: number; adminNotes?: string;
  }, actor: any) {
    const schoolEmail = input.schoolEmail.toLowerCase();
    const adminEmail = input.adminEmail.toLowerCase();
    if (await School.exists({ email: schoolEmail })) throw { statusCode: 409, message: "A school with this email is already registered." };
    if (await User.exists({ email: adminEmail })) throw { statusCode: 409, message: "A user with this admin email already exists." };

    const isTrial = input.status === "TRIAL";
    const plan = isTrial ? SubscriptionPlan.FREE_TRIAL : (input.plan === SubscriptionPlan.FREE_TRIAL ? SubscriptionPlan.STARTER : input.plan);
    const status = (Object.values(SubscriptionStatus) as string[]).includes(input.status) ? input.status as SubscriptionStatus : SubscriptionStatus.ACTIVE;
    const now = new Date();
    const trialEndsAt = isTrial ? new Date(now.getTime() + (input.trialDays || STANDARD_TRIAL_DAYS) * 86400000) : undefined;
    const periodEnd = !isTrial && status !== SubscriptionStatus.PENDING_APPROVAL && status !== SubscriptionStatus.SUSPENDED && status !== SubscriptionStatus.EXPIRED
      ? input.currentPeriodEnd ? new Date(input.currentPeriodEnd) : new Date(now.getTime() + (input.billingCycle === "annual" ? 365 : 30) * 86400000)
      : undefined;
    const price = input.price ?? PLAN_PRICING_PKR[plan];
    const { code, slug } = await uniqueSchoolIdentifiers(input.schoolName);
    const role = await schoolAdminRole();
    const generatedPassword = !input.password;
    const tempPassword = input.password || randomBytes(12).toString("base64url");
    const passwordHash = await hashPassword(tempPassword);

    const session = await mongoose.startSession();
    let school: any;
    try {
      await session.withTransaction(async () => {
        [school] = await School.create([{
          name: input.schoolName, code, slug, email: schoolEmail,
          phone: input.schoolPhone, address: input.schoolAddress,
          studentCountRange: input.studentCountRange, teacherCount: input.teacherCount,
          plan, status, registrationType: isTrial || status === SubscriptionStatus.PENDING_APPROVAL ? "trial" : "paid",
          trialStartedAt: isTrial ? now : undefined, trialEndsAt,
          adminNotes: input.adminNotes?.trim() || undefined,
        }], { session });

        await User.create([{
          schoolId: school._id, roleId: role._id, userType: UserType.SCHOOL_ADMIN,
          name: input.adminName, email: adminEmail, passwordHash,
          status: UserStatus.ACTIVE, isEmailVerified: true,
        }], { session });

        await Subscription.create([{
          schoolId: school._id, plan, status, price,
          billingCycle: input.billingCycle,
          trialStartedAt: isTrial ? now : undefined, trialEndsAt,
          currentPeriodStart: periodEnd ? now : undefined, currentPeriodEnd: periodEnd,
          paymentStatus: "PAID",
        }], { session });

        if (!await AcademicSession.exists({ schoolId: school._id }).session(session)) {
          const year = now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1;
          await AcademicSession.create([{ schoolId: school._id, name: `${year}-${year + 1}`, startDate: new Date(year, 7, 1), endDate: new Date(year + 1, 5, 30), isCurrent: true }], { session });
        }

        await AuditLog.create([{
          actorName: actor.name || "Super Admin", actorEmail: actor.email, actorRole: "SUPER_ADMIN",
          action: "SCHOOL_CREATED_MANUALLY", schoolName: school.name, schoolId: school._id,
          resource: `School:${school._id}`,
          details: JSON.stringify({ plan, status, adminEmail, code, slug, billingCycle: input.billingCycle, price }),
        }], { session });
      });
    } catch (error: any) {
      if (error.code === 11000) throw { statusCode: 409, message: "A school, administrator email or school identifier is already registered." };
      throw error;
    } finally { await session.endSession(); }

    if (adminEmail) await sendEmailNotification({
      to: adminEmail, subject: "Your Acadivo School Account Is Ready",
      greeting: `Hello ${input.adminName},`,
      text: `Your school '${school.name}' has been set up on the Acadivo platform. Sign in with your admin email${generatedPassword ? " using the temporary password provided to your platform administrator" : " using the password you provided"}.`,
      actionLabel: "Log In to Acadivo",
      actionUrl: frontendLink(env.FRONTEND_URL, `/${slug || code}/login`, env.NODE_ENV === "production"),
    }).catch(() => console.error("[EMAIL] Manual school onboarding notification failed."));

    return {
      school, adminEmail,
      credentials: generatedPassword ? { email: adminEmail, temporaryPassword: tempPassword } : undefined,
      message: `School '${school.name}' created with ${plan} plan (${status}).`,
    };
  }

  static async updateSchool(schoolId: string, input: Record<string, any>, actor: any) {
    const school = await School.findById(schoolId);
    if (!school) throw { statusCode: 404, message: "School not found." };
    if (input.email && input.email.toLowerCase() !== school.email) {
      if (await School.exists({ email: input.email.toLowerCase(), _id: { $ne: school._id } })) throw { statusCode: 409, message: "Another school already uses this email." };
    }
    const before = school.toObject();
    const allowed = ["name", "phone", "address", "studentCountRange", "teacherCount", "adminNotes", "logoUrl", "dateFormat"];
    const changes: Record<string, any> = {};
    for (const key of allowed) if (input[key] !== undefined) { school.set(key, input[key]); changes[key] = input[key]; }
    if (input.email !== undefined) { school.set("email", input.email.toLowerCase()); changes.email = input.email.toLowerCase(); }
    await school.save();
    const after = school.toObject();
    const diff = Object.keys(changes).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]));
    if (diff.length) {
      await AuditLog.create({
        actorName: actor.name || "Super Admin", actorEmail: actor.email, actorRole: "SUPER_ADMIN",
        action: "SCHOOL_UPDATED", schoolName: school.name, schoolId: school._id,
        resource: `School:${school._id}`,
        details: JSON.stringify({ changed: diff }), previousValue: before, newValue: after,
      });
    }
    return { school, message: `School '${school.name}' updated.` };
  }

  static async deleteSchool(schoolId: string, actor: any) {
    const school = await School.findById(schoolId);
    if (!school) throw { statusCode: 404, message: "School not found." };
    if (school.status !== SubscriptionStatus.PENDING_APPROVAL) {
      throw { statusCode: 409, message: "Only pending registration applications can be deleted. Active or reviewed schools must be deactivated instead." };
    }
    const snapshot = { name: school.name, code: school.code, email: school.email, status: school.status };
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        await User.deleteMany({ schoolId: school._id }, { session });
        await Subscription.deleteMany({ schoolId: school._id }, { session });
        await AcademicSession.deleteMany({ schoolId: school._id }, { session });
        await School.deleteOne({ _id: school._id }, { session });
        await AuditLog.create([{
          actorName: actor.name || "Super Admin", actorEmail: actor.email, actorRole: "SUPER_ADMIN",
          action: "SCHOOL_DELETED", schoolName: school.name, resource: `School:${school._id}`,
          details: JSON.stringify({ ...snapshot, reason: "Pending application permanently removed by superadmin." }),
        }], { session });
      });
    } finally { await session.endSession(); }
    return { message: `Pending application '${school.name}' deleted.` };
  }

  static async manageSubscription(schoolId: string, input: {
    plan?: SubscriptionPlan; status?: SubscriptionStatus; billingCycle?: "monthly" | "annual";
    currentPeriodEnd?: string | null; price?: number; extendDays?: number;
    paymentStatus?: "UNPAID" | "PAID" | "FAILED";
  }, actor: any) {
    const school = await School.findById(schoolId);
    if (!school) throw { statusCode: 404, message: "School not found." };
    if (school.status === SubscriptionStatus.PENDING_APPROVAL) throw { statusCode: 409, message: "Approve or reject this pending application before managing its subscription." };

    const subscription = await Subscription.findOne({ schoolId });
    if (!subscription && !input.plan && !input.status) throw { statusCode: 404, message: "No subscription record exists for this school." };

    const before = { schoolPlan: school.plan, schoolStatus: school.status, subscription: subscription ? subscription.toObject() : null };
    const now = new Date();

    if (input.plan) {
      school.plan = input.plan;
      if (subscription) { subscription.plan = input.plan; subscription.price = input.price ?? PLAN_PRICING_PKR[input.plan]; }
    } else if (input.price !== undefined && subscription) {
      subscription.price = input.price;
    }
    if (input.status) {
      school.status = input.status;
      if (subscription) subscription.status = input.status;
    }
    if (subscription) {
      if (input.billingCycle) subscription.billingCycle = input.billingCycle;
      if (input.paymentStatus) subscription.paymentStatus = input.paymentStatus;
      if (input.currentPeriodEnd !== undefined) subscription.currentPeriodEnd = input.currentPeriodEnd ? new Date(input.currentPeriodEnd) : undefined;
      if (input.extendDays) {
        if ([SubscriptionStatus.TRIAL, SubscriptionStatus.TRIAL_EXPIRED].includes(school.status)) {
          const base = school.trialEndsAt && new Date(school.trialEndsAt) > now ? new Date(school.trialEndsAt) : now;
          const extended = new Date(base.getTime() + input.extendDays * 86400000);
          school.trialEndsAt = extended;
          if (school.status === SubscriptionStatus.TRIAL_EXPIRED) school.status = SubscriptionStatus.TRIAL;
          if (subscription) { subscription.trialEndsAt = extended; if (subscription.status === SubscriptionStatus.TRIAL_EXPIRED) subscription.status = SubscriptionStatus.TRIAL; }
        } else {
          const base = subscription.currentPeriodEnd && new Date(subscription.currentPeriodEnd) > now ? new Date(subscription.currentPeriodEnd) : now;
          subscription.currentPeriodEnd = new Date(base.getTime() + input.extendDays * 86400000);
        }
      }
      if (!subscription.currentPeriodStart && subscription.currentPeriodEnd) subscription.currentPeriodStart = now;
      await subscription.save();
    }
    await school.save();

    const after = { schoolPlan: school.plan, schoolStatus: school.status, subscription: subscription ? subscription.toObject() : null };
    await AuditLog.create({
      actorName: actor.name || "Super Admin", actorEmail: actor.email, actorRole: "SUPER_ADMIN",
      action: "SUBSCRIPTION_MANAGED", schoolName: school.name, schoolId: school._id,
      resource: `School:${school._id}`,
      details: JSON.stringify(input), previousValue: before, newValue: after,
    });

    return { school, subscription, message: `Subscription for '${school.name}' updated.` };
  }

  static async getSubscriptions(query: { status?: string; plan?: string; search?: string; expiringWithinDays?: number } = {}) {
    const schoolFilter: any = {};
    if (query.search?.trim()) {
      const rx = new RegExp(escapeRegex(query.search.trim()), "i");
      schoolFilter.$or = [{ name: rx }, { code: rx }, { email: rx }];
    }
    const schoolIds = await School.distinct("_id", schoolFilter);
    const filter: any = { schoolId: { $in: schoolIds.length ? schoolIds : [new mongoose.Types.ObjectId("000000000000000000000000")] } };
    if (query.status && Object.values(SubscriptionStatus).includes(query.status as SubscriptionStatus)) filter.status = query.status;
    if (query.plan && Object.values(SubscriptionPlan).includes(query.plan as SubscriptionPlan)) filter.plan = query.plan;
    if (query.expiringWithinDays) {
      const horizon = new Date(Date.now() + query.expiringWithinDays * 86400000);
      filter.currentPeriodEnd = { $ne: null, $lte: horizon };
    }
    const items = await Subscription.find(filter)
      .populate({ path: "schoolId", select: "name code email status plan accountStatus" })
      .sort({ currentPeriodEnd: 1, updatedAt: -1 }).limit(500).lean();
    return { items, total: items.length };
  }

  static async upsertPlan(input: { code: SubscriptionPlan; name: string; priceMonthlyPKR: number; priceAnnualPKR: number; description: string; features: string[]; isActive: boolean }, actor: any) {
    const plan = await Plan.findOneAndUpdate(
      { code: input.code },
      { $set: { name: input.name, priceMonthlyPKR: input.priceMonthlyPKR, priceAnnualPKR: input.priceAnnualPKR, description: input.description, features: input.features, isActive: input.isActive, isCustom: true } },
      { upsert: true, new: true, runValidators: true }
    );
    await this.logAudit({
      actorName: actor.name || "Super Admin", actorEmail: actor.email, actorRole: "SUPER_ADMIN",
      action: "PLAN_UPDATED", resource: `Plan:${plan.code}`,
      details: JSON.stringify({ name: input.name, priceMonthlyPKR: input.priceMonthlyPKR, priceAnnualPKR: input.priceAnnualPKR, isActive: input.isActive }),
    });
    return plan;
  }

  static async updateUserEmail(userId: string, email: string, actor: any) {
    const normalized = email.toLowerCase();
    const user = await User.findById(userId);
    if (!user) throw { statusCode: 404, message: "User not found." };
    if (user.email === normalized) throw { statusCode: 400, message: "This is already the user's email." };
    if (await User.exists({ email: normalized })) throw { statusCode: 409, message: "Another account already uses this email." };
    const previousEmail = user.email;
    user.email = normalized;
    await user.save();
    await this.logAudit({
      actorName: actor.name || "Super Admin", actorEmail: actor.email, actorRole: "SUPER_ADMIN",
      action: "USER_EMAIL_CHANGED", schoolName: (user.schoolId as any)?.name, schoolId: user.schoolId,
      resource: `User:${user._id}`,
      details: JSON.stringify({ previousEmail, newEmail: normalized }),
    });
    return { userId: user._id, email: normalized, message: `Email updated to ${normalized}.` };
  }

  static async getPlatformAnalytics(period = "month") {
    return platformAnalytics(period);
  }
}

function filterUserType(role?: string) {
  return role && Object.values(UserType).includes(role as any);
}




