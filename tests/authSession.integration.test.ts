import assert from "node:assert/strict";
import crypto from "node:crypto";
import test from "node:test";
import { isLocalMongoUri } from "../src/server/utils/localMongoUri";

const enabled = process.env.RUN_AUTH_DB_TESTS === "1";
const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27018/acadivo_auth_session_test";

test("login per role, /auth/me, refresh, logout, CSRF and cross-tenant isolation", { skip: !enabled }, async () => {
  assert.equal(isLocalMongoUri(uri), true, "Auth integration tests may only use a localhost MongoDB URI.");
  process.env.JWT_ACCESS_SECRET ||= "local-auth-session-access-secret-do-not-use-01";
  process.env.JWT_REFRESH_SECRET ||= "local-auth-session-refresh-secret-do-not-use-02";
  // Next.js types NODE_ENV as read-only; the test runner already sets it to "test".
  (process.env as Record<string, string>).NODE_ENV = "test";

  const mongoose = (await import("mongoose")).default;
  const dbName = "acadivo_auth_session_" + crypto.randomBytes(6).toString("hex");
  await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 8000 });
  const database = mongoose.connection.db!;
  let safeToDrop = false;
  let server: import("node:http").Server | undefined;

  try {
    const existing = await database.listCollections().toArray();
    assert.equal(existing.length, 0, "Refusing to use a non-empty auth test database.");
    safeToDrop = true;

    const [{ School }, { Role }, { User }, { Student }, { ClassModel }, { Subscription }, { hashPassword }, { createApp }, { ROLE_PERMISSION_MAP }, { UserType, UserStatus }, { SubscriptionPlan, SubscriptionStatus }] =
      await Promise.all([
        import("../src/server/models/school.model"),
        import("../src/server/models/role.model"),
        import("../src/server/models/user.model"),
        import("../src/server/models/student.model"),
        import("../src/server/models/classSection.model"),
        import("../src/server/models/subscription.model"),
        import("../src/server/utils/password.util"),
        import("../src/server/app"),
        import("../src/server/constants/permissions.constant"),
        import("../src/server/constants/roles.constant"),
        import("../src/server/constants/subscription.constant"),
      ]);

    const password = "throwaway-Demo-2026";
    const passwordHash = await hashPassword(password);
    const roles: Record<string, any> = {};
    for (const type of Object.keys(ROLE_PERMISSION_MAP)) {
      roles[type] = await Role.create({
        name: type,
        code: "ROLE_" + type,
        userType: type,
        isSystemRole: true,
        permissions: ROLE_PERMISSION_MAP[type as keyof typeof ROLE_PERMISSION_MAP],
        schoolId: null,
      });
    }

    const makeSchool = async (name: string, code: string) => {
      const school = await School.create({
        name,
        code,
        slug: code,
        email: `office@${code}.test`,
        phone: "+92 000 0000000",
        address: "1 Fake Street",
        studentCountRange: "1-100",
        teacherCount: 1,
        plan: SubscriptionPlan.PROFESSIONAL,
        status: SubscriptionStatus.ACTIVE,
        registrationType: "paid",
        accountStatus: "ACTIVE",
      });
      await Subscription.create({
        schoolId: school._id,
        plan: SubscriptionPlan.PROFESSIONAL,
        status: SubscriptionStatus.ACTIVE,
        price: 0,
        billingCycle: "monthly",
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 86400000 * 365),
        paymentStatus: "PAID",
      });
      const klass = await ClassModel.create({
        schoolId: school._id,
        name: "Grade 1",
        code: "G1",
        numericLevel: 1,
      });
      const student = await Student.create({
        schoolId: school._id,
        name: "Demo Student",
        dob: new Date("2015-01-01"),
        gender: "Other",
        classId: klass._id,
        className: klass.name,
        rollNumber: "1",
        admissionDate: new Date(),
        address: "1 Fake Street",
        parentInfo: { fatherName: "Fake Parent", fatherPhone: "+920000000001" },
        emergencyContact: { name: "Fake Parent", phone: "+920000000001", relation: "Father" },
        status: "ACTIVE",
      });
      const portal = [
        { key: "admin", userType: UserType.SCHOOL_ADMIN },
        { key: "teacher", userType: UserType.TEACHER },
        { key: "parent", userType: UserType.PARENT },
        { key: "finance", userType: UserType.FINANCE },
      ] as const;
      const users: Record<string, any> = {};
      for (const role of portal) {
        users[role.key] = await User.create({
          schoolId: school._id,
          roleId: roles[role.userType]._id,
          userType: role.userType,
          name: `Fake ${role.key}`,
          email: `${role.key}@${code}.test`,
          passwordHash,
          status: UserStatus.ACTIVE,
          isEmailVerified: true,
        });
      }
      return { school, student, users };
    };

    const schoolA = await makeSchool("Fakeville Public School", "fakeville");
    const schoolB = await makeSchool("Exampleville Academy", "exampleville");

    server = createApp().listen(0, "127.0.0.1");
    await new Promise<void>((resolve) => server!.once("listening", () => resolve()));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Expected TCP listen address");
    const base = `http://127.0.0.1:${address.port}/api`;
    const origin = "http://localhost:3000";

    const parseCookies = (response: Response) => {
      const raw = typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie() : [];
      const jar: Record<string, string> = {};
      for (const line of raw) {
        const [pair] = line.split(";");
        const idx = pair.indexOf("=");
        jar[pair.slice(0, idx).trim()] = pair.slice(idx + 1).trim();
      }
      return { raw, jar, header: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ") };
    };

    const login = async (email: string) => {
      const response = await fetch(`${base}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: origin },
        body: JSON.stringify({ email, password }),
      });
      const body = await response.json();
      return { response, body, ...parseCookies(response) };
    };

    for (const email of [
      "admin@fakeville.test",
      "teacher@fakeville.test",
      "parent@fakeville.test",
      "finance@fakeville.test",
    ]) {
      const session = await login(email);
      assert.equal(session.response.status, 200, `${email} login`);
      assert.equal(Boolean(session.body.data.accessToken), true);
      assert.equal("refreshToken" in session.body.data, false);
      assert.equal(typeof session.body.data.csrfToken, "string");
      assert.match(session.raw.find((line) => line.startsWith("refreshToken=")) || "", /HttpOnly/i);
      assert.match(session.raw.find((line) => line.startsWith("acadivoCsrf=")) || "", /SameSite=Lax/i);

      const me = await fetch(`${base}/auth/me`, {
        headers: {
          Authorization: `Bearer ${session.body.data.accessToken}`,
          Origin: origin,
          Cookie: session.header,
        },
      });
      const meBody = await me.json();
      assert.equal(me.status, 200, `${email} /auth/me`);
      assert.equal(meBody.data.email, email);

      const csrfProbe = await fetch(`${base}/auth/csrf`, {
        headers: { Origin: origin, Cookie: session.header },
      });
      const csrfBody = await csrfProbe.json();
      assert.equal(csrfProbe.status, 200);
      assert.equal(csrfBody.data.csrfToken, session.body.data.csrfToken);

      const missingCsrf = await fetch(`${base}/auth/refresh-token`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: origin, Cookie: session.header },
        body: "{}",
      });
      assert.equal(missingCsrf.status, 403, `${email} refresh without CSRF`);

      const refresh = await fetch(`${base}/auth/refresh-token`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: origin,
          Cookie: session.header,
          "X-CSRF-Token": csrfBody.data.csrfToken,
        },
        body: "{}",
      });
      const refreshBody = await refresh.json();
      assert.equal(refresh.status, 200, `${email} refresh`);
      assert.equal(Boolean(refreshBody.data.accessToken), true);
      assert.equal("refreshToken" in refreshBody.data, false);
      assert.equal(typeof refreshBody.data.csrfToken, "string");

      const meAfterRefresh = await fetch(`${base}/auth/me`, {
        headers: { Authorization: `Bearer ${refreshBody.data.accessToken}`, Origin: origin },
      });
      assert.equal(meAfterRefresh.status, 200, `${email} /auth/me after refresh`);
    }

    const bad = await fetch(`${base}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ email: "admin@fakeville.test", password: "wrong-password-value" }),
    });
    const badBody = await bad.json();
    assert.equal(bad.status, 401);
    assert.equal(badBody.message, "Invalid email or password credentials.");

    const adminA = await login("admin@fakeville.test");
    const adminBStudentId = String(schoolB.student._id);
    const cross = await fetch(`${base}/school-admin/students/${adminBStudentId}/history`, {
      headers: {
        Authorization: `Bearer ${adminA.body.data.accessToken}`,
        Origin: origin,
      },
    });
    assert.equal(cross.status, 404, "school A admin cannot read school B student history");

    const logout = await fetch(`${base}/auth/logout`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${adminA.body.data.accessToken}`,
        Origin: origin,
        Cookie: adminA.header,
        "X-CSRF-Token": adminA.body.data.csrfToken,
      },
    });
    assert.equal(logout.status, 200);
    const logoutCookies = parseCookies(logout);
    const refreshCookie = logoutCookies.raw.find((line) => line.startsWith("refreshToken=")) || "";
    assert.match(refreshCookie, /Max-Age=0|Expires=Thu, 01 Jan 1970/i);

    const afterLogout = await fetch(`${base}/auth/refresh-token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: origin,
        Cookie: adminA.header,
        "X-CSRF-Token": adminA.body.data.csrfToken,
      },
      body: "{}",
    });
    assert.ok(afterLogout.status === 401 || afterLogout.status === 400);
  } finally {
    if (server) await new Promise<void>((resolve) => server!.close(() => resolve()));
    if (safeToDrop) await database.dropDatabase();
    await mongoose.disconnect();
  }
});
