import assert from "node:assert/strict";
import crypto from "node:crypto";
import test from "node:test";
import { isLocalMongoUri } from "../src/server/utils/localMongoUri";

const enabled = process.env.RUN_AUTH_DB_TESTS === "1";
const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27018/acadivo_rate_limit_test";

test("rate limits: per-IP unauth bucket, per-user auth bucket, strict login guard, XFF trust", { skip: !enabled }, async () => {
  assert.equal(isLocalMongoUri(uri), true, "Rate-limit tests may only use a localhost MongoDB URI.");
  process.env.JWT_ACCESS_SECRET ||= "local-rate-limit-access-secret-do-not-use-01";
  process.env.JWT_REFRESH_SECRET ||= "local-rate-limit-refresh-secret-do-not-use-02";
  process.env.RATE_LIMIT_STRICT = "1";
  process.env.TRUST_PROXY_HOPS = "1";
  // Module-level limiters read these once at import; per-app createApp() calls
  // re-read RATE_LIMIT_UNAUTH_PER_15MIN for the global bucket.
  process.env.RATE_LIMIT_USER_PER_MINUTE = "6";
  process.env.RATE_LIMIT_LOGIN_PER_15MIN = "3";
  for (const key of ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "FROM_EMAIL"]) delete process.env[key];

  const mongoose = (await import("mongoose")).default;
  const dbName = "acadivo_rate_limit_" + crypto.randomBytes(6).toString("hex");
  await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 8000 });
  const database = mongoose.connection.db!;
  const servers: import("node:http").Server[] = [];
  let safeToDrop = false;

  const listen = async () => {
    const { createApp } = await import("../src/server/app");
    const server = createApp().listen(0, "127.0.0.1");
    servers.push(server);
    await new Promise<void>((resolve) => server.once("listening", () => resolve()));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Expected TCP listen address");
    return `http://127.0.0.1:${address.port}/api`;
  };

  try {
    const existing = await database.listCollections().toArray();
    assert.equal(existing.length, 0, "Refusing to use a non-empty rate-limit test database.");
    safeToDrop = true;

    const [{ School }, { Role }, { User }, { Subscription }, { hashPassword }, { generateAccessToken }, { ROLE_PERMISSION_MAP }, { UserType, UserStatus }, { SubscriptionPlan, SubscriptionStatus }] =
      await Promise.all([
        import("../src/server/models/school.model"),
        import("../src/server/models/role.model"),
        import("../src/server/models/user.model"),
        import("../src/server/models/subscription.model"),
        import("../src/server/utils/password.util"),
        import("../src/server/utils/jwt.util"),
        import("../src/server/constants/permissions.constant"),
        import("../src/server/constants/roles.constant"),
        import("../src/server/constants/subscription.constant"),
      ]);

    const password = "throwaway-RateLimit-2026";
    const passwordHash = await hashPassword(password);
    const role = await Role.create({
      name: "School Admin",
      code: "ROLE_SCHOOL_ADMIN",
      userType: UserType.SCHOOL_ADMIN,
      isSystemRole: true,
      permissions: ROLE_PERMISSION_MAP[UserType.SCHOOL_ADMIN],
      schoolId: null,
    });
    const school = await School.create({
      name: "Rate Limit Test School",
      code: "ratelimit",
      slug: "ratelimit",
      email: "office@ratelimit.test",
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
    const mkUser = (email: string) =>
      User.create({
        schoolId: school._id,
        roleId: role._id,
        userType: UserType.SCHOOL_ADMIN,
        name: email,
        email,
        passwordHash,
        status: UserStatus.ACTIVE,
        isEmailVerified: true,
      });
    const userA = await mkUser("alpha@ratelimit.test");
    const userB = await mkUser("beta@ratelimit.test");
    const tokenA = generateAccessToken({ userId: userA._id.toString(), email: userA.email, userType: UserType.SCHOOL_ADMIN, schoolId: school._id.toString() });
    const tokenB = generateAccessToken({ userId: userB._id.toString(), email: userB.email, userType: UserType.SCHOOL_ADMIN, schoolId: school._id.toString() });

    const get = (base: string, path: string, headers: Record<string, string> = {}) =>
      fetch(base + path, { headers });

    // --- App 1: unauthenticated per-IP bucket + X-Forwarded-For separation ---
    process.env.RATE_LIMIT_UNAUTH_PER_15MIN = "3";
    const base1 = await listen();

    // Same spoofable header value must NOT matter: trust proxy=1 takes the
    // rightmost XFF entry (what the proxy appended = real client).
    for (let i = 0; i < 3; i++) {
      const r = await get(base1, "/public/demo-access", { "x-forwarded-for": "203.0.113.10" });
      assert.equal(r.status, 200, `request ${i + 1} should pass`);
    }
    const limited = await get(base1, "/public/demo-access", { "x-forwarded-for": "203.0.113.10" });
    assert.equal(limited.status, 429, "4th unauthenticated request from same IP should be limited");
    assert.ok(Number(limited.headers.get("retry-after")) > 0, "429 must carry Retry-After");
    // A different client IP gets its own counter.
    const otherIp = await get(base1, "/public/demo-access", { "x-forwarded-for": "198.51.100.20, 10.0.0.1" });
    assert.equal(otherIp.status, 200, "different client IP must have a separate counter");
    // /health is exempt.
    const health = await get(base1, "/health", { "x-forwarded-for": "203.0.113.10" });
    assert.equal(health.status, 200, "/health must be exempt from the limiter");

    // --- App 2: authenticated per-user bucket, shared IP ---
    process.env.RATE_LIMIT_UNAUTH_PER_15MIN = "100000";
    const base2 = await listen();
    const authed = (base: string, token: string, ip: string) =>
      get(base, "/auth/me", { authorization: `Bearer ${token}`, "x-forwarded-for": ip });

    for (let i = 0; i < 6; i++) {
      const r = await authed(base2, tokenA, "192.0.2.55");
      assert.equal(r.status, 200, `user A request ${i + 1} should pass`);
    }
    // Same-IP isolation: user B is unaffected by user A's exhausted budget.
    const b1 = await authed(base2, tokenB, "192.0.2.55");
    assert.equal(b1.status, 200, "user B on same IP must not share user A's bucket");
    const a7 = await authed(base2, tokenA, "192.0.2.55");
    assert.equal(a7.status, 429, "user A exceeding per-user budget gets 429");
    assert.ok(Number(a7.headers.get("retry-after")) > 0, "user 429 must carry Retry-After");
    // User B keeps working on the same IP.
    for (let i = 0; i < 3; i++) {
      const r = await authed(base2, tokenB, "192.0.2.55");
      assert.equal(r.status, 200);
    }

    // --- App 3: strict login limiter (IP + account), other accounts unaffected ---
    const base3 = await listen();
    const login = (email: string, ip: string) =>
      fetch(base3 + "/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": ip },
        body: JSON.stringify({ email, password: "wrong-password-000", schoolSlug: "ratelimit" }),
      });
    for (let i = 0; i < 3; i++) {
      const r = await login(userA.email, "203.0.113.99");
      assert.equal(r.status, 401, `wrong login ${i + 1} should be 401`);
    }
    const blocked = await login(userA.email, "203.0.113.99");
    assert.equal(blocked.status, 429, "4th wrong login for same account+IP must be 429");
    const otherAccount = await login(userB.email, "203.0.113.99");
    assert.equal(otherAccount.status, 401, "different account on same IP must not be limited by account A");
    // Correct credentials for user B still work (fresh IP to stay clear of buckets).
    const good = await fetch(base3 + "/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.100" },
      body: JSON.stringify({ email: userB.email, password, schoolSlug: "ratelimit" }),
    });
    assert.equal(good.status, 200, "valid login for another account must succeed");
  } finally {
    for (const server of servers) await new Promise<void>((resolve) => server.close(() => resolve()));
    if (safeToDrop) await database.dropDatabase();
    await mongoose.disconnect();
  }
});
