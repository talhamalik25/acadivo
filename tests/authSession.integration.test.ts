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

    const [{ School }, { Role }, { User }, { Student }, { ClassModel }, { Subscription }, { hashPassword }, { createApp }, { AuthService }, { ROLE_PERMISSION_MAP }, { UserType, UserStatus }, { SubscriptionPlan, SubscriptionStatus }] =
      await Promise.all([
        import("../src/server/models/school.model"),
        import("../src/server/models/role.model"),
        import("../src/server/models/user.model"),
        import("../src/server/models/student.model"),
        import("../src/server/models/classSection.model"),
        import("../src/server/models/subscription.model"),
        import("../src/server/utils/password.util"),
        import("../src/server/app"),
        import("../src/server/services/auth.service"),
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
        parentInfo: { fatherName: "Fake Parent", fatherPhone: "+920000000001", fatherCnic: "35201-0000000-1" },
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

    // Keep account-email tests deterministic: dotenv has already loaded .env during
    // imports, so strip SMTP credentials now to prevent real delivery attempts.
    for (const key of ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "FROM_EMAIL"]) delete process.env[key];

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

    // --- Account security: password change keeps current session, revokes others ---
    const pwTarget = schoolA.users.teacher;
    const sessionOne = await login("teacher@fakeville.test");
    const sessionTwo = await login("teacher@fakeville.test");
    assert.equal(sessionOne.response.status, 200);
    assert.equal(sessionTwo.response.status, 200);

    const wrongPw = await fetch(`${base}/auth/change-password`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: origin,
        Authorization: `Bearer ${sessionOne.body.data.accessToken}`,
        Cookie: sessionOne.header,
        "X-CSRF-Token": sessionOne.body.data.csrfToken,
      },
      body: JSON.stringify({ currentPassword: "not-the-password", newPassword: "brand-new-pass-1", confirmPassword: "brand-new-pass-1" }),
    });
    assert.equal(wrongPw.status, 400, "wrong current password rejected");

    const reusePw = await fetch(`${base}/auth/change-password`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: origin,
        Authorization: `Bearer ${sessionOne.body.data.accessToken}`,
        Cookie: sessionOne.header,
        "X-CSRF-Token": sessionOne.body.data.csrfToken,
      },
      body: JSON.stringify({ currentPassword: password, newPassword: password, confirmPassword: password }),
    });
    assert.equal(reusePw.status, 400, "current password reuse rejected");

    const changePw = await fetch(`${base}/auth/change-password`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: origin,
        Authorization: `Bearer ${sessionOne.body.data.accessToken}`,
        Cookie: sessionOne.header,
        "X-CSRF-Token": sessionOne.body.data.csrfToken,
      },
      body: JSON.stringify({ currentPassword: password, newPassword: "brand-new-pass-1", confirmPassword: "brand-new-pass-1" }),
    });
    const changePwBody = await changePw.json();
    assert.equal(changePw.status, 200, "password change succeeds");
    assert.equal(typeof changePwBody.data.accessToken, "string", "fresh access token issued");
    const changePwCookies = parseCookies(changePw);
    assert.match(changePwCookies.raw.find((l) => l.startsWith("refreshToken=")) || "", /refreshToken=/, "new refresh cookie set");
    // The rotated session cookie set: fresh refresh token + the CSRF cookie from login.
    const rotatedCookie = `acadivoCsrf=${sessionOne.body.data.csrfToken}; refreshToken=${changePwCookies.jar.refreshToken}`;

    // The pre-change access token is dead (tokenVersion bumped).
    const staleMe = await fetch(`${base}/auth/me`, {
      headers: { Authorization: `Bearer ${sessionOne.body.data.accessToken}`, Origin: origin },
    });
    assert.equal(staleMe.status, 401, "old access token revoked after password change");

    // The fresh token keeps this session alive.
    const freshMe = await fetch(`${base}/auth/me`, {
      headers: { Authorization: `Bearer ${changePwBody.data.accessToken}`, Origin: origin, Cookie: rotatedCookie },
    });
    assert.equal(freshMe.status, 200, "current session survives password change");

    // The other session cannot refresh (its tokenVersion is stale).
    const otherRefresh = await fetch(`${base}/auth/refresh-token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: origin,
        Cookie: sessionTwo.header,
        "X-CSRF-Token": sessionTwo.body.data.csrfToken,
      },
      body: "{}",
    });
    assert.equal(otherRefresh.status, 401, "other sessions revoked after password change");

    // --- Email change: request requires SMTP, confirm requires valid single-use token ---
    const emailReq = await fetch(`${base}/auth/change-email`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Origin: origin,
        Authorization: `Bearer ${changePwBody.data.accessToken}`,
        Cookie: rotatedCookie,
        "X-CSRF-Token": changePwBody.data.csrfToken,
      },
      body: JSON.stringify({ newEmail: "teacher-new@fakeville.test", currentPassword: "brand-new-pass-1" }),
    });
    const emailReqBody = await emailReq.json();
    assert.equal(AuthService.smtpConfigured(), false, "test env has no SMTP");
    assert.equal(emailReq.status, 400, "email change refused when SMTP is not configured");
    assert.match(emailReqBody.message, /unavailable|not configured/i);

    const badConfirm = await fetch(`${base}/auth/confirm-email-change`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ token: "0".repeat(64) }),
    });
    assert.equal(badConfirm.status, 400, "invalid email-change token rejected");

    // Direct confirm path: a pending change only applies with the matching token.
    const rawToken = crypto.randomBytes(32).toString("hex");
    await User.updateOne(
      { _id: pwTarget._id },
      { $set: { pendingEmail: "teacher-new@fakeville.test", emailChangeTokenHash: crypto.createHash("sha256").update(rawToken).digest("hex"), emailChangeExpires: new Date(Date.now() + 600000) } },
    );
    const wrongTokenResult = await AuthService.confirmEmailChange("f".repeat(64)).then(() => "applied").catch((e: any) => e?.statusCode);
    assert.equal(wrongTokenResult, 400, "wrong token cannot confirm email change");
    const confirmed = await AuthService.confirmEmailChange(rawToken);
    assert.match(confirmed.message, /updated/i);
    const teacherAfter = await User.findById(pwTarget._id).select("email").lean();
    assert.equal((teacherAfter as any).email, "teacher-new@fakeville.test", "email applied only after token confirm");
    const reused = await AuthService.confirmEmailChange(rawToken).then(() => "applied").catch(() => "rejected");
    assert.equal(reused, "rejected", "email-change token is single-use");

    // adminA was logged out earlier; sign in again for the theme checks.
    const adminA2 = await login("admin@fakeville.test");
    assert.equal(adminA2.response.status, 200);

    // The teacher's password was changed above; sign in with the new one.
    const teacherLoginRes = await fetch(`${base}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ email: "teacher-new@fakeville.test", password: "brand-new-pass-1" }),
    });
    const teacherLoginBody = await teacherLoginRes.json();
    const teacherCookies = parseCookies(teacherLoginRes);
    assert.equal(teacherLoginRes.status, 200, "teacher can sign in with new password");
    const teacherSession = { body: teacherLoginBody, header: teacherCookies.header };

    // --- Portal theme: validation, permission gate, tenant isolation ---
    const themeBad = await fetch(`${base}/schools/theme`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Origin: origin,
        Authorization: `Bearer ${adminA2.body.data.accessToken}`,
        Cookie: adminA2.header,
        "X-CSRF-Token": adminA2.body.data.csrfToken,
      },
      body: JSON.stringify({ color: "red" }),
    });
    assert.equal(themeBad.status, 400, "invalid hex rejected");

    const themeDenied = await fetch(`${base}/schools/theme`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Origin: origin,
        Authorization: `Bearer ${teacherSession.body.data.accessToken}`,
        Cookie: teacherSession.header,
        "X-CSRF-Token": teacherSession.body.data.csrfToken,
      },
      body: JSON.stringify({ color: "#1e3a8a" }),
    });
    assert.equal(themeDenied.status, 403, "teacher without settings.update cannot set theme");

    const themeSet = await fetch(`${base}/schools/theme`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Origin: origin,
        Authorization: `Bearer ${adminA2.body.data.accessToken}`,
        Cookie: adminA2.header,
        "X-CSRF-Token": adminA2.body.data.csrfToken,
      },
      body: JSON.stringify({ color: "#1E3A8A" }),
    });
    assert.equal(themeSet.status, 200, "admin sets theme");
    const schoolAAfter = await School.findById(schoolA.school._id).select("portalThemeColor").lean();
    assert.equal((schoolAAfter as any).portalThemeColor, "#1e3a8a", "theme stored normalized lowercase");
    const schoolBBefore = await School.findById(schoolB.school._id).select("portalThemeColor").lean();
    assert.equal((schoolBBefore as any).portalThemeColor, undefined, "other school's theme untouched");

    const themeReset = await fetch(`${base}/schools/theme`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Origin: origin,
        Authorization: `Bearer ${adminA2.body.data.accessToken}`,
        Cookie: adminA2.header,
        "X-CSRF-Token": adminA2.body.data.csrfToken,
      },
      body: JSON.stringify({ color: null }),
    });
    assert.equal(themeReset.status, 200, "theme reset accepted");
    const schoolAReset = await School.findById(schoolA.school._id).select("portalThemeColor").lean();
    assert.equal((schoolAReset as any).portalThemeColor, undefined, "theme cleared on reset");

    // --- PII projection: guardian CNIC withheld when includeGuardianCnic=false ---
    const { SchoolAdminService } = await import("../src/server/services/schoolAdmin.service");
    const stripped: any[] = await SchoolAdminService.getStudents(String(schoolA.school._id), undefined, undefined, undefined, { includeGuardianCnic: false });
    const strippedRow = stripped.find((s: any) => String(s._id) === String(schoolA.student._id));
    assert.ok(strippedRow, "directory returns the fixture student");
    assert.equal(strippedRow.parentInfo?.fatherCnic, undefined, "guardian CNIC stripped for non-admin callers");
    const full: any[] = await SchoolAdminService.getStudents(String(schoolA.school._id));
    const fullRow = full.find((s: any) => String(s._id) === String(schoolA.student._id));
    assert.equal(fullRow?.parentInfo?.fatherCnic, "35201-0000000-1", "default keeps guardian CNIC for admin callers");
    const adminStudentsRes = await fetch(`${base}/school-admin/students`, {
      headers: { Authorization: `Bearer ${adminA2.body.data.accessToken}` },
    });
    assert.equal(adminStudentsRes.status, 200, "admin can list students");
    const adminStudentsBody = await adminStudentsRes.json();
    const adminRow = (adminStudentsBody.data || []).find((s: any) => String(s._id) === String(schoolA.student._id));
    assert.equal(adminRow?.parentInfo?.fatherCnic, "35201-0000000-1", "school admin still sees guardian CNIC");

    // --- Login brute-force limiter: 21st attempt for the same IP+email is rejected ---
    const probeEmail = "ratelimit-probe@example.invalid";
    let lastStatus = 0;
    for (let i = 0; i < 21; i++) {
      const res = await fetch(`${base}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: probeEmail, password: "wrong-password-1" }),
      });
      lastStatus = res.status;
      if (i === 20) assert.equal(res.status, 429, "21st login attempt within 15 minutes must be rate limited");
    }
    assert.equal(lastStatus, 429, "login limiter engaged");
  } finally {
    if (server) await new Promise<void>((resolve) => server!.close(() => resolve()));
    if (safeToDrop) await database.dropDatabase();
    await mongoose.disconnect();
  }
});
