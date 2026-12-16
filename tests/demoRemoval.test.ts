import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const root = join(__dirname, "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

test("public demo login surface is fully removed", () => {
  const publicRoutes = read("src/server/routes/public.routes.ts");
  const publicController = read("src/server/controllers/public.controller.ts");
  const publicService = read("src/server/services/public.service.ts");
  const loginPage = read("src/app/login/page.tsx");
  const authMiddleware = read("src/server/middlewares/auth.middleware.ts");

  for (const [name, source] of [
    ["public.routes.ts", publicRoutes],
    ["public.controller.ts", publicController],
    ["public.service.ts", publicService],
    ["login/page.tsx", loginPage],
    ["auth.middleware.ts", authMiddleware],
  ] as const) {
    assert.ok(!source.includes("demo-access"), `${name} must not reference demo-access`);
    assert.ok(!source.includes("demoAccess"), `${name} must not reference demoAccess`);
    assert.ok(!source.includes("DEMO_LOGIN"), `${name} must not reference DEMO_LOGIN`);
    assert.ok(!source.includes("DEMO_ACCOUNT"), `${name} must not reference DEMO_ACCOUNT`);
    assert.ok(!source.includes("Explore Live Demo"), `${name} must not render the demo panel`);
    assert.ok(!source.includes("useDemoLogin"), `${name} must not contain demo login logic`);
  }
});

test("demo seeding and tenant flag are removed", () => {
  const seed = read("src/server/utils/seed.ts");
  const schoolModel = read("src/server/models/school.model.ts");
  const envExample = read(".env.example");

  assert.ok(!seed.includes("SEED_DEMO_DATA"), "seed.ts must not gate on SEED_DEMO_DATA");
  assert.ok(!seed.includes("SEED_DEMO_PASSWORD"), "seed.ts must not read SEED_DEMO_PASSWORD");
  assert.ok(!seed.includes("isDemo"), "seed.ts must not create demo tenants");
  assert.ok(!schoolModel.includes("isDemo"), "School schema must not have an isDemo field");

  for (const name of ["SEED_DEMO_DATA", "SEED_DEMO_PASSWORD", "DEMO_LOGIN_ENABLED", "DEMO_ACCOUNT_EMAIL", "DEMO_ACCOUNT_PASSWORD", "DEMO_ACCOUNT_SCHOOL_SLUG"]) {
    assert.ok(!envExample.includes(name), `.env.example must not document ${name}`);
  }
});

test("cleanup script exists and is guarded", () => {
  const script = read("scripts/remove-demo-data.cjs");
  assert.ok(script.includes("--execute"), "cleanup script must require --execute");
  assert.ok(script.includes("--confirm-db"), "cleanup script must require --confirm-db");
  assert.ok(script.includes("isDemo"), "cleanup script must target isDemo tenants");
  assert.ok(!/\.dropDatabase\s*\(/.test(script), "cleanup script must not drop databases");
  assert.ok(!/\.dropCollection\s*\(/.test(script), "cleanup script must not drop collections");
});
