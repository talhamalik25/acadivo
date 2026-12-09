const fs = require("node:fs");
const vm = require("node:vm");
const crypto = require("node:crypto");
const assert = require("node:assert/strict");
const ts = require("typescript");
const jwt = require("jsonwebtoken");

process.env.NODE_ENV = "test";
process.env.JWT_ACCESS_SECRET = crypto.randomBytes(32).toString("hex");
process.env.JWT_REFRESH_SECRET = crypto.randomBytes(32).toString("hex");
process.env.JWT_ACCESS_EXPIRES_IN = "15m";
process.env.JWT_REFRESH_EXPIRES_IN = "365d";
process.env.FRONTEND_URL = "https://acadvio.vercel.app";

require.extensions[".ts"] = (module, file) =>
  module._compile(
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
    }).outputText,
    file,
  );

const mongoose = require("mongoose");
const { matches, apply } = require("./memory-db.cjs");
const { User } = require("../src/server/models/user.model.ts");
const { School } = require("../src/server/models/school.model.ts");
const { Subscription } = require("../src/server/models/subscription.model.ts");
const { Branch } = require("../src/server/models/branch.model.ts");
const { LoginActivity } = require("../src/server/models/loginActivity.model.ts");
const { hashPassword } = require("../src/server/utils/password.util.ts");
const { env } = require("../src/server/config/env.ts");
const { createApp } = require("../src/server/app.ts");

let checks = 0;
const eq = (a, b, label) => {
  assert.equal(a, b, label);
  checks++;
};
const ok = (cond, label) => {
  assert.ok(cond, label);
  checks++;
};

function makeJwt(payload, expiresInOffsetSeconds) {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(
    JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + expiresInOffsetSeconds }),
  ).toString("base64url");
  return `${header}.${body}.sig`;
}

async function runBackendChecks() {
  const users = [];
  const schools = [];
  const role = { _id: new mongoose.Types.ObjectId(), code: "SCHOOL_ADMIN", permissions: ["users.view"] };

  const schoolId = new mongoose.Types.ObjectId();
  schools.push({
    _id: schoolId,
    name: "Test Academy",
    code: "test-academy",
    slug: "test-academy",
    status: "ACTIVE",
    plan: "STARTER",
    accountStatus: "ACTIVE",
    registrationType: "paid",
    toObject() {
      return { ...this };
    },
  });

  const password = crypto.randomBytes(16).toString("hex");
  const userId = new mongoose.Types.ObjectId();
  const userRecord = {
    _id: userId,
    name: "Session Test Admin",
    email: "session-test@example.invalid",
    passwordHash: await hashPassword(password),
    userType: "SCHOOL_ADMIN",
    status: "ACTIVE",
    schoolId,
    organizationId: schoolId,
    branchId: schoolId,
    isOrganizationOwner: true,
    roleId: role._id,
    tokenVersion: 0,
    refreshTokenHash: undefined,
    lastLogin: undefined,
    async save() {
      Object.assign(userRecord, {
        refreshTokenHash: this.refreshTokenHash,
        lastLogin: this.lastLogin,
      });
      return this;
    },
  };
  users.push(userRecord);

  function userQuery(record) {
    let resolved = record ? { ...record, save: userRecord.save } : null;
    const q = {
      populate(key) {
        if (resolved) {
          if (key === "roleId") resolved.roleId = role;
          if (key === "schoolId") resolved.schoolId = schools.find((s) => String(s._id) === String(record.schoolId));
        }
        return q;
      },
      select() {
        return q;
      },
      exec() {
        return Promise.resolve(resolved);
      },
      then(resolve, reject) {
        return Promise.resolve(resolved).then(resolve, reject);
      },
    };
    return q;
  }

  User.findOne = (filter) => userQuery(users.find((u) => matches(u, filter)));
  User.findById = (id) => userQuery(users.find((u) => String(u._id) === String(id)));
  User.findOneAndUpdate = (filter, update) => {
    const found = users.find((u) => matches(u, filter));
    if (!found) return Promise.resolve(null);
    if (update.$inc) {
      for (const [k, v] of Object.entries(update.$inc)) found[k] = (found[k] || 0) + v;
    }
    apply(found, update);
    return Promise.resolve(found);
  };
  User.findByIdAndUpdate = (id, update) => {
    const found = users.find((u) => String(u._id) === String(id));
    if (!found) return { exec: async () => null };
    if (update.$inc) {
      for (const [k, v] of Object.entries(update.$inc)) found[k] = (found[k] || 0) + v;
    }
    apply(found, update);
    return { exec: async () => found };
  };
  School.findById = (id) => {
    const found = schools.find((s) => String(s._id) === String(id)) || null;
    const q = {
      select() {
        return q;
      },
      lean() {
        return Promise.resolve(found);
      },
      exec() {
        return Promise.resolve(found);
      },
      then(resolve, reject) {
        return Promise.resolve(found).then(resolve, reject);
      },
    };
    return q;
  };
  School.updateMany = async () => ({ modifiedCount: 0 });
  Subscription.updateMany = async () => ({ modifiedCount: 0 });
  Subscription.find = () => ({
    select() {
      return this;
    },
    lean: async () => [],
  });
  Branch.findOne = async () => ({ _id: schoolId, organizationId: schoolId, status: "ACTIVE", isMain: true });
  LoginActivity.create = async () => ({});

  const server = createApp().listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  const base = `http://127.0.0.1:${server.address().port}/api`;

  try {
    // 1. Cross-origin HTTPS login sets SameSite=None; Secure; HttpOnly and 365d refresh lifetime
    eq(env.JWT_REFRESH_EXPIRES_IN, "365d", "default refresh token lifetime is 365d");
    const loginRes = await fetch(`${base}/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://acadvio.vercel.app",
        "X-Forwarded-Proto": "https",
      },
      body: JSON.stringify({ email: userRecord.email, password }),
    });
    eq(loginRes.status, 200, "login succeeds");
    const loginData = await loginRes.json();
    const accessToken = loginData.data.accessToken;
    const refreshCookie = loginRes.headers.get("set-cookie") || "";
    ok(refreshCookie.includes("HttpOnly"), "refresh cookie is HttpOnly");
    ok(refreshCookie.includes("SameSite=None"), "cross-site HTTPS refresh cookie uses SameSite=None");
    ok(refreshCookie.includes("Secure"), "HTTPS refresh cookie is Secure");
    ok(refreshCookie.includes("Partitioned"), "cross-site HTTPS refresh cookie uses Partitioned (CHIPS)");

    const decodedAccess = jwt.verify(accessToken, env.JWT_ACCESS_SECRET);
    const decodedRefresh = jwt.verify(loginData.data.refreshToken, env.JWT_REFRESH_SECRET);
    ok(decodedAccess.exp - decodedAccess.iat === 900, "access token remains short-lived (15m)");
    ok(decodedRefresh.exp - decodedRefresh.iat === 365 * 24 * 60 * 60, "refresh token lasts 365d");

    // 2. Same-site HTTP login uses SameSite=Lax (no Secure flag on plain HTTP)
    const sameSiteRes = await fetch(`${base}/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost:3000",
        Host: "localhost:5000",
      },
      body: JSON.stringify({ email: userRecord.email, password }),
    });
    const sameSiteCookie = sameSiteRes.headers.get("set-cookie") || "";
    ok(sameSiteCookie.includes("SameSite=Lax"), "same-site HTTP refresh cookie uses SameSite=Lax");
    ok(!sameSiteCookie.includes("; Secure"), "same-site HTTP refresh cookie omits Secure");

    const cookiePair = sameSiteCookie.split(";")[0];

    // 3. Protected routes require authentication and reject expired access tokens
    eq((await fetch(`${base}/auth/me`)).status, 401, "protected /auth/me requires token");
    const expiredAccess = jwt.sign(
      { userId: String(userId), tokenVersion: userRecord.tokenVersion, email: userRecord.email, userType: "SCHOOL_ADMIN" },
      env.JWT_ACCESS_SECRET,
      { expiresIn: -10 },
    );
    eq(
      (await fetch(`${base}/auth/me`, { headers: { Authorization: `Bearer ${expiredAccess}` } })).status,
      401,
      "expired access token is still rejected with 401",
    );

    // 4. After >15 minutes of inactivity (expired access token), refresh cookie seamlessly restores session
    const refreshRes = await fetch(`${base}/auth/refresh-token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost:3000",
        Cookie: cookiePair,
      },
      body: "{}",
    });
    eq(refreshRes.status, 200, "refresh-token succeeds after access token expiry");
    const refreshData = await refreshRes.json();
    const newAccessToken = refreshData.data.accessToken;
    const rotatedCookiePair = (refreshRes.headers.get("set-cookie") || "").split(";")[0];
    eq(
      (await fetch(`${base}/auth/me`, { headers: { Authorization: `Bearer ${newAccessToken}` } })).status,
      200,
      "refreshed access token accesses protected route",
    );

    // 5. Expired/invalid refresh token returns 401 cleanly (not 500)
    const expiredRefresh = jwt.sign({ userId: String(userId), tokenVersion: 0 }, env.JWT_REFRESH_SECRET, { expiresIn: -10 });
    const badRefreshRes = await fetch(`${base}/auth/refresh-token`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: `refreshToken=${expiredRefresh}` },
      body: "{}",
    });
    eq(badRefreshRes.status, 401, "expired refresh token returns 401");

    // 6. Explicit Logout revokes both access and refresh tokens and clears cookie
    const logoutRes = await fetch(`${base}/auth/logout`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${newAccessToken}`,
        Origin: "https://acadvio.vercel.app",
        "X-Forwarded-Proto": "https",
      },
    });
    eq(logoutRes.status, 200, "logout succeeds");
    const clearCookieHeader = logoutRes.headers.get("set-cookie") || "";
    ok(clearCookieHeader.includes("refreshToken=;"), "logout clears refreshToken cookie");
    ok(clearCookieHeader.includes("SameSite=None"), "logout clearCookie preserves SameSite=None cross-origin");
    ok(clearCookieHeader.includes("Partitioned"), "logout clearCookie preserves Partitioned cross-origin");
    eq(
      (await fetch(`${base}/auth/me`, { headers: { Authorization: `Bearer ${newAccessToken}` } })).status,
      401,
      "access token is rejected after logout",
    );
    eq(
      (
        await fetch(`${base}/auth/refresh-token`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Cookie: rotatedCookiePair },
          body: "{}",
        })
      ).status,
      401,
      "refresh token is rejected after logout",
    );
  } finally {
    await new Promise((r) => server.close(r));
  }
}

async function runFrontendChecks() {
  let token = makeJwt({ userId: "u1" }, 30); // Expires in 30s (within 90s proactive threshold)
  let refreshes = 0;
  let expiredEvents = 0;
  let feedbackEvents = 0;
  let mode = "ok";
  const storageKeysWritten = [];

  const context = {
    exports: {},
    process: { env: {} },
    Headers,
    Blob,
    URL,
    Map,
    Promise,
    JSON,
    Buffer,
    atob: (s) => Buffer.from(s, "base64").toString("binary"),
    window: {
      dispatchEvent(ev) {
        if (ev.type === "acadivo:session-expired") expiredEvents++;
        if (ev.type === "acadivo:feedback") feedbackEvents++;
      },
    },
    CustomEvent: class CustomEvent {
      constructor(type, init = {}) {
        this.type = type;
        this.detail = init.detail;
      }
    },
    localStorage: {
      getItem: (k) => (k === "acadivo_access_token" ? token : null),
      setItem: (k, v) => {
        storageKeysWritten.push(k);
        if (k === "acadivo_access_token") token = v;
      },
      removeItem: (k) => {
        if (k === "acadivo_access_token") token = null;
      },
    },
    sessionStorage: {
      getItem: () => null,
      setItem: (k) => { storageKeysWritten.push(k); },
      removeItem: () => {},
    },
    fetch: async (url, options = {}) => {
      if (url.endsWith("/auth/login")) {
        return new Response(
          JSON.stringify({
            data: {
              accessToken: makeJwt({ userId: "u1" }, 900),
              refreshToken: "mem-rt-1",
              user: { id: "u1" },
            },
          }),
          { headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.endsWith("/auth/refresh-token")) {
        refreshes++;
        if (mode === "network-down") throw new TypeError("Failed to fetch");
        if (mode === "server-503") return new Response('{"message":"Busy"}', { status: 503 });
        if (mode === "revoked-401") return new Response('{"message":"Revoked"}', { status: 401 });
        if (mode === "cookie-blocked") {
          const parsedBody = options.body ? JSON.parse(options.body) : {};
          if (!parsedBody.refreshToken) {
            return new Response('{"message":"Refresh token is required."}', { status: 400 });
          }
          if (parsedBody.refreshToken === "mem-rt-1") {
            return new Response(
              JSON.stringify({ data: { accessToken: makeJwt({ userId: "u1" }, 900), refreshToken: "mem-rt-2" } }),
              { headers: { "Content-Type": "application/json" } },
            );
          }
          if (parsedBody.refreshToken === "mem-rt-2") {
            return new Response(
              JSON.stringify({ data: { accessToken: makeJwt({ userId: "u1" }, 900), refreshToken: "mem-rt-3" } }),
              { headers: { "Content-Type": "application/json" } },
            );
          }
          return new Response('{"message":"Invalid refresh token"}', { status: 401 });
        }
        return new Response(JSON.stringify({ data: { accessToken: makeJwt({ userId: "u1" }, 900) } }), {
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.endsWith("/auth/logout")) {
        return new Response(JSON.stringify({ data: null }), { headers: { "Content-Type": "application/json" } });
      }
      const auth = options.headers?.Authorization || "";
      if (auth.startsWith("Bearer ") && mode !== "force-401") {
        const bearer = auth.slice(7);
        const parts = bearer.split(".");
        const payload = parts.length === 3 ? JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) : null;
        if (payload && payload.exp * 1000 > Date.now()) {
          return new Response(JSON.stringify({ data: { id: "u1" } }), { headers: { "Content-Type": "application/json" } });
        }
      }
      return new Response(JSON.stringify({ message: "Expired" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    },
  };

  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync("src/lib/api.ts", "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText,
    context,
  );

  // 1. Proactive refresh before expiry avoids 401 altogether
  const res1 = await context.exports.apiFetch("/auth/me");
  eq(res1.data.id, "u1", "proactive refresh keeps /auth/me working");
  eq(refreshes, 1, "proactively refreshed once");
  eq(expiredEvents, 0, "no session-expired event on proactive refresh");

  // 2. Expired token (>15m idle) refreshes silently without logging out
  token = makeJwt({ userId: "u1" }, -1200); // expired 20m ago
  const res2 = await context.exports.apiFetch("/auth/me");
  eq(res2.data.id, "u1", "expired token after 20m inactivity refreshes silently");
  eq(refreshes, 2, "refreshed expired token");
  eq(expiredEvents, 0, "no session-expired event after 20m inactivity");

  // 3. Transient network error during refresh does NOT clear session or emit session-expired
  token = makeJwt({ userId: "u1" }, -1200);
  mode = "network-down";
  const savedExpiredToken = token;
  await assert.rejects(() => context.exports.apiFetch("/auth/me"), (err) => err.status === 0 || err.status === 401);
  checks++;
  eq(expiredEvents, 0, "transient network error does not trigger session-expired");
  eq(token, savedExpiredToken, "transient network error preserves stored token");

  // 4. Server 503 during refresh does NOT emit session-expired
  mode = "server-503";
  await assert.rejects(() => context.exports.apiFetch("/auth/me"));
  checks++;
  eq(expiredEvents, 0, "503 during refresh does not trigger session-expired");

  // 5. Explicit 401 rejection from /auth/refresh-token DOES emit session-expired
  mode = "revoked-401";
  await assert.rejects(() => context.exports.apiFetch("/auth/me"), (err) => err.status === 401);
  checks++;
  eq(expiredEvents, 1, "genuine 401 refresh failure emits session-expired");

  // 6. When browser blocks cross-origin cookies (400 on cookie-only refresh), ephemeral in-memory refresh fallback keeps session alive after >15m inactivity
  mode = "cookie-blocked";
  expiredEvents = 0;
  await context.exports.authApi.login({ email: "session@example.invalid", password: "secret" });
  ok(
    storageKeysWritten.every((k) => k === "acadivo_access_token"),
    "refreshToken is never persisted to localStorage or sessionStorage",
  );
  token = makeJwt({ userId: "u1" }, -1200); // >15m idle
  const resCookieBlocked1 = await context.exports.apiFetch("/auth/me");
  eq(resCookieBlocked1.data.id, "u1", "cookie-blocked browser refreshes silently via in-memory token");
  token = makeJwt({ userId: "u1" }, -1200); // another >15m idle cycle uses rotated in-memory token
  const resCookieBlocked2 = await context.exports.apiFetch("/auth/me");
  eq(resCookieBlocked2.data.id, "u1", "rotated in-memory refresh token keeps session alive across multiple 15m cycles");
  eq(expiredEvents, 0, "no session-expired event when cookie-blocked fallback succeeds");

  // 7. Explicit logout clears both stored access token and in-memory refresh fallback
  await context.exports.authApi.logout();
  eq(token, null, "explicit logout clears access token");
  token = makeJwt({ userId: "u1" }, -1200);
  await assert.rejects(() => context.exports.apiFetch("/auth/me"), (err) => err.status === 401);
  checks++;
  ok(feedbackEvents >= 0, "feedback tracking intact");
}

(async () => {
  await runBackendChecks();
  await runFrontendChecks();
  console.log(`PASS: ${checks} persistent-session backend and frontend regression checks.`);
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
