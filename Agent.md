Acadivo — Project Guide & AI Coding Agent Rules
Purpose: This is the handoff and operating manual for an AI coding agent continuing the existing Acadivo project. The user will provide the complete project source code directly. Read this file first, then use the supplied local project files as the source of truth.

Product: Acadivo — multi-school management / School ERP SaaS
Public site referenced by the project: https://acadvio.vercel.app
Codebase handoff: Complete project source is supplied to the agent; remote repository access is not part of the normal workflow.
Project analysis baseline: 2026-12-05
Important: This guide records the architecture and conventions identified during the initial project handoff. If the supplied source code differs from a detail in this guide, the actual source code takes precedence. Update this guide when architecture or conventions are deliberately changed.

1. Mandatory instructions for an AI coding agent
Source-code handoff rule
- The user supplies the complete Acadivo project folder/source code to the agent. Treat that local copy as the working codebase.
- Do not use GitHub browsing, remote repository inspection, cloning, or downloading as a prerequisite for understanding or changing the project.
- Do not tell the user to share the repository URL again when the source code is already available in the workspace.
- If a file, dependency, environment variable, or implementation detail is missing from the supplied copy, first check the local project and its documentation. Ask the user only when the required information genuinely is not present.
- The project may be provided as a folder, archive, or workspace. If files are not actually accessible, clearly state what is missing instead of pretending to have inspected them.
- AGENTS.md is guidance, not a substitute for reading implementation. Verify relevant details against the supplied source before changing code.
1. Read this file before planning or editing. The complete project source code is provided locally by the user. Do not ask the user to provide a GitHub URL, clone the repository, browse the remote repository, or depend on remote repository access. Inspect the supplied local project files relevant to the task; do not re-scan the entire codebase for every small task.
2. Treat the existing architecture, naming, API contracts, business rules, UI patterns, and data model as the source of truth. Extend them; do not replace them with a new architecture.
3. Make the smallest complete change that solves the request. Do not perform unrelated refactors, formatting sweeps, dependency upgrades, redesigns, or renames.
4. Never assume a feature is absent because it is not visible in one page. Search the supplied local source for the existing route, API helper, controller, service, model, validator, permission, and test before implementing it.
5. Before editing, trace the current flow end-to-end:
   - UI route/page and reusable component
   - frontend API helper
   - Express route and middleware
   - controller
   - service/business logic
   - Mongoose model/indexes
   - tests and related artifacts/docs
6. Preserve existing data and backward compatibility. Do not drop/rename fields, change enum values, alter IDs, or change API response shapes without tracing every caller and providing a safe migration/compatibility plan.
7. Never fabricate business rules, school data, API responses, permissions, pricing, or environment values. If requirements are ambiguous and the choice affects data/security/finance, ask before implementing.
8. Do not print, expose, commit, or paste secrets. Never read or output the real .env file. Use .env.example only to understand variable names.
9. Do not run destructive database commands, production migrations, bulk imports, seed operations, or data cleanup unless explicitly requested and the target environment is confirmed. Do not point test scripts at production data.
10. Do not commit, push, create branches, deploy, or change remote GitHub settings unless the user explicitly asks. Local read-only Git commands (such as git status and git diff) may be used when Git metadata exists. Do not claim a build/test passed unless it was actually run and its result checked.
11. Keep changes scoped. If a task requires multiple layers, update all layers consistently and add/update focused regression tests.
12. At completion, report: files changed, behavior changed, tests/checks actually run, results, and any unverified risks.
Task workflow
A. Understand
- Restate the requested behavior internally.
- Find the existing implementation using targeted search.
- Identify callers, dependencies, data shape, role/permission, tenant/branch scope, plan feature, and tests.
- Read the smallest relevant code ranges in full.
B. Plan
- List the exact files likely to change.
- Identify security, tenant isolation, financial, lifecycle, and compatibility risks.
- Prefer existing helpers and patterns over new abstractions.
- Do not start implementation if a key business rule is unknown.
C. Implement
- Make a minimal patch.
- Keep TypeScript strict and types accurate. Avoid any unless an existing boundary genuinely requires it; do not spread new any usage.
- Keep validation on the server. Client-side validation is only a UX aid.
- Do not duplicate business logic between UI, controller, and service.
- Preserve loading, empty, error, permission-denied, and success states in the UI.
D. Verify
- Run the narrowest relevant tests first.
- Run type-check/build/lint when practical and report any pre-existing failures separately.
- Review the final diff for accidental changes, secrets, generated files, unrelated edits, and unsafe data operations.
- For financial, attendance, examination, identity, and multi-tenant features, add regression coverage for the important edge cases.
2. Actual technology stack
The following is based on the checked-in package.json, lockfile, source, and configuration—not assumptions.
Frontend
- Next.js 15.5.28, App Router
- React 18.3.1
- TypeScript 5.6.x declared (lockfile resolves a newer compatible 5.9.x version)
- Tailwind CSS 3.4.x
- PostCSS + Autoprefixer
- lucide-react for icons
- clsx + tailwind-merge through src/lib/utils.ts (cn() helper)
- Browser-side API/auth helpers in src/lib/
- No separate frontend state-management framework was identified in the declared dependencies; existing React Context/hooks and local component state are used.
Backend
- Node.js (package engine: >=22 <25)
- Express 4.22.x
- TypeScript, executed with tsx
- Zod 4.x for request validation
- Mongoose 8.x ODM
- JWT (jsonwebtoken) for access/refresh authentication
- bcryptjs for password hashing
- helmet, cors, cookie-parser, express-rate-limit for HTTP security and request handling
- nodemailer for email delivery
- pdfkit for PDF generation
- xlsx from the SheetJS CDN tarball for spreadsheet workflows
- qrcode and sharp for QR/image workflows
Database and architecture
- MongoDB, accessed through Mongoose.
- Multi-tenant SaaS: school records are scoped by authenticated school context.
- Branch-aware data scoping exists in src/server/utils/branchScope.ts and src/server/services/branchContext.service.ts.
- Backend is a separate Express process; Next.js frontend and Express API are not the same server process.
- Main API prefix: /api.
- Default frontend URL: http://localhost:3000.
- Default backend URL: http://localhost:5000; frontend API base defaults to http://localhost:5000/api.
Styling / component approach
- Tailwind utility classes plus repository-owned React components and CSS files.
- Global and feature CSS are imported in src/app/layout.tsx.
- cn() is the shared class-merging utility.
- Do not assume shadcn/ui is installed just because an older README describes it. The inspected package.json does not declare the usual shadcn/Radix component dependencies. Inspect actual components before choosing a UI primitive.
Version source of truth
- package.json and pnpm-lock.yaml are authoritative.
- Do not upgrade Next, React, Mongoose, Tailwind, TypeScript, or any other dependency as part of a feature task unless specifically requested.
- Use pnpm; packageManager is pnpm@10.13.1.
3. Repository structure and where things belong
Root files
- package.json — scripts, runtime versions, dependencies.
- pnpm-lock.yaml — exact dependency resolution.
- next.config.mjs — canonical Next runtime config, headers, redirects, build directory.
- next.config.ts — typed wrapper that imports next.config.mjs; do not create a second independent config.
- tailwind.config.ts — theme extensions and content globs.
- postcss.config.mjs — Tailwind and Autoprefixer.
- tsconfig.json — strict TypeScript, @/* maps to ./src/*.
- .env.example — names and descriptions of environment variables; contains placeholders, not production secrets.
- README.md — product summary, setup notes, and selected operational behavior.
- connectors/attendance/ — attendance-device connector implementation/docs.
- config/ — configuration assets such as regional pricing.
- docs/ — maintained documentation.
- scripts/ — repository maintenance/security scripts.
- tests/ — automated and focused regression tests.
- public/ — static assets, fonts, marketing media, templates, product screenshots.
- artifacts/ — historical implementation evidence, test logs, screenshots, QA output, previews, and before/after snapshots. Treat as reference/evidence, not live source code.
src/app/ — Next.js App Router pages
- Public marketing/auth pages: /, /about, /features, /pricing, /contact, /demo, /guide, /login, /free-trial, /payment, /forgot-password, /reset-password.
- /super-admin/ — platform operator portal.
- /school-admin/ — school administration portal.
- /teacher/ — teacher portal.
- /finance/ — finance workspace.
- /exam-staff/ — examination staff workspace.
- /receptionist/ — reception/front-desk workspace.
- /parent/ — parent-facing portal routes exist in the current code, despite older README wording that says there are no student/parent portals. Verify current product behavior before relying on older documentation.
- /verify/ — public token-based verification pages for admit cards/certificates.
- /api/attendance-connector/ — Next route handler for the attendance connector integration.
- Portal route pages are generally thin route entry points; reusable portal shell/workspaces live under src/components/.
src/components/ — reusable UI
Contains shared portal shells/navigation, workspaces, forms, dialogs, document/print components, attendance, finance, examination, identity cards, imports, dashboards, and marketing sections.
Examples include:
- AppChrome.tsx, PortalShell.tsx, Navbar.tsx, Footer.tsx
- ConfirmationHost.tsx, Motion.tsx
- AdmissionsWorkspace.tsx, OrganizationWorkspace.tsx
- ChallanWorkspace.tsx, ExpenseManagementWorkspace.tsx, FinanceCollectionWorkspace.tsx
- MarksheetWorkspace.tsx, ExamSchedulesWorkspace.tsx
- BiometricDevices.tsx, IdentityCards.tsx
- BulkImportModal.tsx, DocumentTemplateManager.tsx
Do not create a second version of an existing shared component without first checking whether the current one can be extended.
src/lib/ — frontend shared logic
Important files:
- api.ts — shared fetch client, access-token attachment, refresh flow, request de-duplication, feedback events, and data-change events.
- auth-context.tsx — React authentication context/provider and session user.
- schoolAdminApi.ts, teacherApi.ts, financeApi.ts, examStaffApi.ts, receptionistApi.ts, superAdminApi.ts — role/module-specific API wrappers.
- portal-navigation.ts, pinned-navigation.ts — portal navigation logic.
- plan-features.ts, billing-access.ts, billing-date.ts, plan-capacity.ts, subscription-prices.ts, subscription-warning.ts — subscription/plan access logic shared across app layers.
- fee-math.ts, fee-collection-math.ts, fee-frequency.ts, student-fee-assignment.ts, challan-status.ts — fee domain helpers.
- universal-import-config.ts, universal-import-validation.ts, bulk-import.ts — import helpers.
- utils.ts — cn() utility (clsx + tailwind-merge).
- company.ts, website-guide.ts, market-pricing.ts, pricing-countries.ts — public website/company/pricing content.
- parent-context.tsx, use-record-refresh.ts, and other domain helpers.
Use the role-specific API wrapper where one exists. Avoid scattering raw fetch() calls through pages.
src/server/ — Express backend
- app.ts — Express app construction, security headers, CORS, rate limits, parsers, request safety, API mounting, 404, central error handler.
- index.ts — server startup, DB connection, seed/maintenance jobs, scheduled tasks, listen port.
- config/ — environment validation and MongoDB connection.
- constants/ — roles, permissions, subscription constants.
- middlewares/ — authentication, tenant enforcement, RBAC, billing, request safety, Zod validation, central error handling.
- models/ — Mongoose schemas and indexes.
- routes/ — Express route definitions and middleware composition.
- controllers/ — HTTP/controller orchestration.
- services/ — business logic, persistence workflows, calculations, PDFs, imports, reports, lifecycle.
- validators/ — Zod input schemas.
- utils/ — JWT/password/response/email/slug/search/seed helpers and branch-scope utility.
Backend route map
src/server/routes/index.ts mounts route groups beneath /api, including:
- /auth
- /public
- /super-admin
- /schools
- /users
- /subscriptions
- /subscription-payments
- /school-admin
- /teacher
- /finance
- /exams
- /receptionist
- /parent
- /organization
- /documents
- /school-documents
- /staff-certificates
- /student-media
- /id-cards
- /workforce
- /workspace, /workspace/aie
- /smart-reports
- /aie-bridge
- /universal-import
- /notices
A route prefix is not proof that every endpoint in it is safe or accessible to every role. Read the exact route middleware.
4. Request lifecycle and backend conventions
Express startup
src/server/index.ts:
1. Connects to MongoDB through connectDB().
2. In normal mode, runs seed/setup and maintenance/lifecycle operations, including branch scope migration, trial expiry synchronization, reminder scheduling, and bulk import recovery.
3. Creates the Express app with createApp().
4. Listens on configured PORT (default 5000).
There is a special --reports-audit startup path that disables normal maintenance behavior. Do not use or alter it casually.
Express middleware order
src/server/app.ts currently configures:
1. Helmet security headers.
2. CORS with configured frontend origin(s) and credentials.
3. Global API rate limiter.
4. API no-store cache policy and origin checks for mutating methods.
5. JSON/urlencoded parsers and cookie parser.
6. requestSafety.
7. Master API router.
8. JSON 404 handler.
9. Central error handler.
Keep middleware order intentional. Moving authentication, parsers, CORS, request-safety, or error middleware can change security and behavior.
Typical backend request pattern
The common pattern is:
- Route declares authentication and access middleware.
- Route validates untrusted request data with a Zod schema where appropriate.
- Controller handles HTTP request/response orchestration.
- Service owns business rules and database operations.
- Model owns persisted schema, constraints, and indexes.
- Response helpers standardize output.
Response helper contract in src/server/utils/response.util.ts:
- Success: { success: true, message, data }
- Error: { success: false, message, errors: [...] }
Use sendSuccess / sendError where consistent with the surrounding code. Pass unexpected errors to the central handler using the established next(error) pattern.
Frontend API convention
- Use apiFetch() from src/lib/api.ts through the appropriate module API helper.
- It attaches the access token from localStorage as a Bearer token.
- It sends credentials (refresh cookie), supports refresh-token retry, handles standard error feedback, and emits data-change events.
- It sends X-Acadivo-Branch from the selected branch in session storage when appropriate.
- GET requests may be de-duplicated in-flight.
- Successful mutations can emit feedback and cross-component/cross-tab data-change events.
- Do not bypass this helper for ordinary API requests. Special file downloads/uploads or binary flows may need a deliberate, existing specialized implementation—inspect first.
- Do not manually invent a second token-refresh mechanism.
5. Critical domain and security rules
These rules are central to the application. Treat changes here as high risk.
Multi-tenant isolation
- The authenticated user's schoolId is the tenant identity.
- Tenant context must come from verified authentication (req.user), not from a client-supplied schoolId.
- enforceSchoolTenant is used to require a school context for non-super-admin users.
- SUPER_ADMIN has explicit cross-tenant capability.
- Verify every query, update, delete, aggregation, populate, export, import, and background job for tenant scope.
- Do not accept a client-supplied school ID as authority.
- For every new school-owned record, persist the correct schoolId and query it together with the record identifier.
- Be careful with findById() alone on school-owned records. It may need a tenant-scoped query instead.
Branch scoping
- Branch-aware context is established in authentication using X-Acadivo-Branch and resolveBranchContext.
- branchContext / branchScope utilities are part of the data isolation mechanism.
- Preserve branch scoping in service queries and writes.
- Do not bypass the branch context with unscoped queries unless a reviewed platform-level operation explicitly requires it.
- Include branch-level test cases when the feature is branch-aware.
Authentication and session
- Access tokens are verified server-side.
- Authentication loads the user from MongoDB and checks current account status and token version.
- Refresh-token flow uses an HTTP-only cookie plus client access-token handling; inspect auth.routes.ts, auth.controller.ts, auth.service.ts, and src/lib/api.ts before changing it.
- Password changes invalidate prior sessions through token-version behavior.
- Do not store passwords, refresh tokens, JWT secrets, or private credentials in source, logs, local storage, test fixtures, or documentation.
RBAC and permissions
- Roles/user types include SUPER_ADMIN, SCHOOL_ADMIN, TEACHER, FINANCE, EXAM_STAFF, RECEPTIONIST, and PARENT in the current codebase.
- requireExactUserType, requireUserType, requireSuperAdmin, and requirePermission have different semantics. Read the implementation before choosing one.
- Super-admin override behavior is explicit in RBAC middleware.
- Permission codes are persisted/configured; use existing permission naming and role/permission seed conventions.
- If adding a new protected action, check whether it needs a new permission, seed/configuration updates, UI visibility rules, and tests.
- Hiding a button in the frontend is not authorization. Enforce access on the backend.
Subscription and billing access
- Authentication checks school subscription/account status.
- Plan features are shared through src/lib/plan-features.ts and enforced in relevant middleware/permission logic.
- Billing-only access has intentional exceptions for pending/expired/deactivated cases.
- Do not weaken trial expiry, suspended/cancelled restrictions, paid approval, or plan-capacity rules to make a UI flow work.
- For subscription/payment changes, trace both subscription and subscriptionPayment models/services, payment review flow, plan features, and tests.
Financial records
- Financial data must be treated as auditable and high impact.
- The repository documents a no-hard-delete approach for financial transactions: use status/voiding and audit reasons where the existing workflow does so.
- Do not silently delete, overwrite, or recalculate historical payments, challans, receipts, expenses, salary entries, or ledgers.
- Preserve atomicity, duplicate prevention, unique indexes, and idempotency behavior.
- Do not change money calculations without checking shared math helpers and regression tests.
- Keep currency/rounding and school calendar/date-boundary behavior consistent with existing helpers.
Examinations and academic records
- Marks, result processing, result publishing, rankings, certificates, and marksheets have audit and lifecycle implications.
- Preserve exam/session relationships, grading policies, locking/publishing states, and historical snapshots.
- Do not modify marks or published results through a shortcut that bypasses existing service workflows or audit trails.
- Verify PDF/print output and pagination when document layout changes.
Imports and bulk operations
- Import workflows have preview/commit/status/error phases and may resume after interruption.
- Do not bypass preview, validation, duplicate handling, or commit protections.
- Treat uploaded files and imported values as untrusted.
- Avoid loading an entire large import into memory unless the existing workflow requires it.
- Test duplicate, invalid row, partial failure, retry, and cross-tenant cases.
Personal/student/staff information
- Student and staff records contain sensitive personal information.
- Do not expose private photos, documents, payment proofs, biometric credentials, or personal identifiers through public URLs or unscoped endpoints.
- Preserve authenticated ownership checks and private storage behavior.
- Never add real student/staff personal data to screenshots, public assets, fixtures, logs, or documentation.
6. UI and frontend rules
1. Follow the current portal shell and navigation patterns. Check PortalShell, AppChrome, the relevant portal layout, and nearby pages before changing layout.
2. Keep the existing visual language: white/light surfaces, dark text, restrained brand red (#E0000B), subtle borders/shadows, and the current Tailwind theme. Do not globally repaint or redesign a page unless explicitly requested.
3. Use existing CSS files and component styles when relevant. src/app/layout.tsx imports multiple global CSS layers; CSS order matters.
4. Use Lucide React icons already used by the codebase. Do not introduce a new icon library.
5. Reuse existing modal, confirmation, toast/feedback, table, filter, form, print, and export components.
6. Preserve responsive behavior and touch usability. Check narrow/mobile layouts when changing tables, dialogs, navigation, attendance, or forms.
7. Every data-driven page should preserve loading, empty, error, and permission-restricted states.
8. Do not show fake metrics, fabricated records, pretend successful actions, or demo-only values in production paths.
9. Do not put server secrets or privileged decisions in client components.
10. Keep client components ("use client") limited to components that actually need browser APIs, state, effects, or event handlers.
11. Use semantic labels and accessible controls. Preserve keyboard and focus behavior in dialogs and interactive elements.
12. Avoid adding broad global CSS selectors that unexpectedly affect other portals.
Frontend route pattern
Portal route layouts commonly wrap children in PortalShell with a role. AppChrome handles global portal detection, auth redirects, route aliases, subscription restrictions, and global feedback. Do not duplicate or conflict with those responsibilities.
Frontend auth state
AuthProvider in src/lib/auth-context.tsx owns the current session user, loading state, refresh behavior, and session clearing. Use useAuth() rather than introducing parallel auth state.
7. Data model and business logic patterns
- Mongoose schemas live in src/server/models/.
- Many school-owned models include schoolId; some records are also branch-scoped.
- Compound indexes are important for tenant-safe lookups and uniqueness. Preserve and test them.
- Model fields often include revisions/history/status fields for concurrency, audit, or lifecycle behavior. Do not remove them because they appear unused in a single component.
- Domain calculations should live in the existing shared/service helper layer, not be duplicated inside React pages or route handlers.
- Zod validators live in src/server/validators/; domain-specific schemas are often in domain.validator.ts.
- Role/permission/subscription constants live under src/server/constants/ and shared plan-feature logic is under src/lib/.
- For a new persisted field, inspect:
  1. model schema/interface/default/indexes
  2. create/update validators
  3. controller/service reads and writes
  4. API response serialization
  5. frontend types/forms/tables/exports
  6. import/export/document flows
  7. existing records and migration/backfill requirements
  8. tests and seed fixtures
8. Environment and local development
Runtime requirements
- Node.js >=22 <25
- pnpm 10.13.1 (Corepack can be used to activate the package manager)
- MongoDB reachable at the configured MONGODB_URI
- Frontend default port: 3000
- Backend default port: 5000
Setup
pnpm install
Create .env from .env.example, then provide secure local values. At minimum:
- MONGODB_URI
- JWT_ACCESS_SECRET (at least 32 characters)
- JWT_REFRESH_SECRET (at least 32 characters and different from access secret)
- PORT (optional; default 5000)
- NEXT_PUBLIC_API_URL (default http://localhost:5000/api)
- FRONTEND_URL (default http://localhost:3000)
Other integrations may require SMTP, payment bank details, biometric encryption key, and optional assistant configuration. Only configure them when needed. Never use real production secrets in local development.
Commands from package.json
pnpm dev                 # Next.js frontend (port 3000)
pnpm dev:backend         # Express backend in watch mode (tsx)
pnpm backend             # Express backend once
pnpm build               # Next.js production build
pnpm start               # Serve the built Next.js app
pnpm test                # Configured focused TypeScript test set
pnpm test:import         # Universal import test script
pnpm lint                # Next lint command as currently declared
pnpm seed                # Seed/setup utility — potentially mutating; do not run casually
pnpm security:check      # Repository security scan
Run frontend and backend in separate terminals for local full-stack development:
pnpm dev
pnpm dev:backend
The README also mentions a seed command (pnpm tsx src/server/utils/seed.ts); the package script pnpm seed is the declared shortcut. Seeding can mutate the connected database, so inspect the script and confirm the database target before running it.
Test guidance
- pnpm test runs the configured test files from package.json; it is not necessarily every .cjs test in tests/.
- The repository contains additional standalone .cjs regression/integration scripts. Inspect the relevant script before running it; some may start local servers, create fixtures, or need a test database.
- For a TypeScript-only type check, use:
pnpm exec tsc --noEmit
- For a production build:
pnpm build
- For lint:
pnpm lint
If a command fails due to existing configuration/tool-version issues, report the exact failure; do not silently change project config just to make the command green.
9. Configuration and deployment-sensitive behavior
Next.js configuration
- next.config.mjs is the canonical config.
- It sets React strict mode, configurable distDir via NEXT_BUILD_DIR, disables X-Powered-By and production browser source maps, adds redirects for the school-admin migration URL, and sets security headers.
- next.config.ts imports the MJS config for typing. Keep them aligned; do not add duplicate runtime behavior.
Environment validation
- src/server/config/env.ts loads dotenv and validates required secrets with Zod at backend startup.
- Access and refresh secrets must be at least 32 characters and must differ.
- .env.example documents optional integration settings; check the actual schema and consuming code before adding a variable.
- A variable existing in .env.example does not guarantee it is read by the current runtime schema; verify the implementation.
Database connection
- src/server/config/db.ts connects to the configured MongoDB and performs selected index maintenance when maintenance mode is enabled.
- It deliberately fails closed rather than silently switching to another database.
- Index changes can affect production data; review carefully.
Timezone / date handling
- README and business workflows reference Asia/Karachi for some finance/revenue date boundaries.
- Do not use the machine's local timezone implicitly for business date calculations.
- Inspect existing date helpers and tests before changing date ranges, reminders, fee due dates, payroll, or reporting.
Email and external integrations
- Email is sent through the existing utility/service layer. SMTP failures may be intentionally non-fatal for some persisted workflows.
- AI/assistant configuration is optional and should remain server-side.
- Biometric/device credentials require encryption and private storage configuration. Never expose them to browser code.
10. Project hygiene and known cautions from the initial handoff
The initial project handoff included a large amount of non-runtime material:
- .next-design-preview/ build output and generated files
- .pnpm-store/ package-store content
- a large artifacts/ directory with screenshots, logs, before/after snapshots, QA scripts, PDFs, and implementation reports
The initial remote project metadata reported a size of roughly 161 MB. These generated/cache/artifact directories are not application source. Do not add more build output, local package caches, .env files, temporary logs, or personal data to the project.

Before cleaning or removing any existing generated content:
- check .gitignore,
- inspect local Git status/history if Git metadata is available,
- confirm the exact requested cleanup scope,
- never delete existing artifacts as part of an unrelated feature.
Check the supplied project's root .gitignore before adding generated output. Do not assume a path is ignored merely because it is a cache/build directory.
11. Feature-specific investigation checklist
Use this map to avoid wasting tokens and missing connected code.
Authentication / login / permissions
Read:
- src/lib/api.ts
- src/lib/auth-context.tsx
- src/server/routes/auth.routes.ts
- src/server/controllers/auth.controller.ts
- src/server/services/auth.service.ts
- src/server/middlewares/auth.middleware.ts
- src/server/middlewares/rbac.middleware.ts
- src/server/utils/jwt.util.ts
- src/server/utils/password.util.ts
- related tests
Student / teacher / parent / receptionist records
Read:
- the matching src/app/<portal>/.../page.tsx
- relevant component/workspace
- role-specific src/lib/*Api.ts
- matching route/controller/service/model/validator
- tenant and branch scope helpers
- import/export/photo/document helpers where relevant
Fees / challans / payments / expenses / payroll
Read:
- src/lib/fee-*, billing-*, challan-* helpers
- src/lib/financeApi.ts or the relevant role API helper
- src/server/routes/finance.routes.ts and/or school-admin route
- finance controller/service
- fee/payment/expense/salary models
- PDF/receipt/challan services
- finance/fee regression tests
  Never change money math without targeted regression tests.
Exams / marks / results / certificates / marksheets
Read:
- src/lib/examStaffApi.ts or role-specific API helper
- exam staff / school-admin pages and workspaces
- exam routes/controller/service
- assessment/marks persistence services
- exam/assessment models and validators
- PDF/print services and related tests
Attendance / biometric
Read:
- attendance pages/components
- src/app/api/attendance-connector/route.ts
- connectors/attendance/
- workforce/attendance routes, controller/service/model
- src/server/services/biometric.service.ts
- attendance settings, security and simulator tests
  Treat device credentials and attendance records as sensitive.
Subscription / free trial / payment review
Read:
- src/lib/plan-features.ts, billing-access.ts, pricing/capacity helpers
- subscription/payment pages
- subscription and subscription-payment routes/controllers/services/models
- trial lifecycle and entitlement services
- auth middleware exceptions
- subscription lifecycle/payment tests
Imports / migration / exports
Read:
- src/lib/universal-import-*, bulk-import.ts
- src/server/routes/universalImport.routes.ts
- import controllers/services/models/validators
- import scripts and tests
- any migration report/implementation doc in artifacts/
  Never bypass preview and commit phases.
Marketing / public website
Read:
- src/app/page.tsx and relevant public route
- src/components/Marketing*.tsx, Navbar.tsx, Footer.tsx, relevant sections
- src/lib/company.ts, market-pricing.ts, website-guide.ts
- relevant CSS files imported by root layout
- marketing tests/artifacts when relevant
  Do not invent contact details, prices, testimonials, product claims, or integrations.
12. Coding conventions
- TypeScript is the default for application code (.ts / .tsx).
- Follow the import alias @/* for src/* where consistent with nearby files.
- Preserve existing file naming: React components use PascalCase; backend model/service/controller/route files follow the current suffix conventions (*.model.ts, *.service.ts, *.controller.ts, *.routes.ts).
- Keep API wrappers grouped by portal/domain rather than creating scattered endpoint strings.
- Keep server business logic in services; keep route files focused on routing/middleware/validation.
- Validate path params, query params, and request bodies; do not rely on TypeScript types to validate network input.
- Use strict schemas where the existing workflow uses .strict().
- Keep response/error shapes consistent.
- Keep Mongoose query filters tenant- and branch-aware.
- Use transactions only where supported and required; do not assume standalone MongoDB supports multi-document transactions.
- Preserve unique/compound indexes and duplicate handling.
- Avoid N+1 queries and unbounded list endpoints; follow existing pagination/filter patterns.
- Avoid logging raw request bodies, tokens, credentials, payment proofs, or student/staff personal data.
- Add tests next to the established test strategy in tests/; do not invent a new runner without reason.
13. What not to do
An AI agent must not:
- Rebuild the project from scratch or migrate it to another framework.
- Convert TypeScript to JavaScript or vice versa without an explicit request.
- Replace MongoDB/Mongoose with SQL, Firebase, Supabase, Prisma, or another data layer.
- Replace Express with Next route handlers or a different backend framework.
- Change the auth/session system, tenant model, branch scope, RBAC, billing rules, or financial lifecycle as a side effect.
- Add a new UI framework or component library for a small UI change.
- Add dependencies when an existing library/helper already solves the problem.
- Rename routes, API fields, models, permission codes, or persisted enum values casually.
- Make client-side-only security checks.
- Hardcode secrets, bank details, production URLs, real student data, or credentials.
- Run seeds/migrations/cleanup against an unknown database.
- Delete tests or silence failing assertions to make a task pass.
- Commit generated .next output, package caches, local logs, temporary exports, or secrets.
- Claim unrun tests, browser checks, deployment checks, or production verification succeeded.
14. Definition of done
A change is complete only when:
- [ ] It solves the stated requirement and stays within scope.
- [ ] Existing architecture and naming patterns are followed.
- [ ] Tenant isolation, branch scoping, role permissions, plan entitlements, and data lifecycle are preserved.
- [ ] Validation and error handling are implemented at the correct layer.
- [ ] Loading/empty/error/success UI states are handled where relevant.
- [ ] Relevant regression tests are added or updated.
- [ ] Relevant tests/type-check/lint/build were run where practical; exact results are reported.
- [ ] The diff contains no unrelated files, secrets, generated output, or accidental data changes.
- [ ] Any remaining assumptions or unverified risks are explicitly stated.
15. First steps for a new agent session
For a normal feature request, do not dump the whole repository into context. Start with:
1. Read this AGENTS.md.
2. Confirm that the complete project folder supplied by the user is available locally. Do not fetch or clone the remote GitHub repository unless the user explicitly asks.
3. Review the local project structure once to understand where the frontend, backend, models, services, routes, shared components, tests, and documentation live.
4. For each task, search the supplied local source for the exact feature name, route, API method, model, or UI label; open only the relevant files.
5. Trace the current request/data flow before coding.
6. Implement the smallest safe change and run focused checks available in the supplied project.
7. Review the diff and summarize what changed.
The goal is continuity, not reinvention: understand the existing implementation first, preserve its working patterns, and make only deliberate, verifiable changes.
16. Public demo environment (added 2026-12-15)
- Demo tenant: School `code: "apex"` ("Apex International Institute"), `isDemo: true`, ENTERPRISE/ACTIVE subscription. Secondary demo school `code: "oakridge"` (TRIAL).
- Demo accounts are created by `src/server/utils/seed.ts` only when `SEED_DEMO_DATA=true` + `SEED_DEMO_PASSWORD` are set (e.g. `admin@apex.edu.pk`, SCHOOL_ADMIN). Seed is idempotent per-document.
- Read-only enforcement is centralized in `src/server/middlewares/auth.middleware.ts`: when `school.isDemo`, non-safe methods are rejected (403) except an explicit allowlist (auth/logout, workspace prefs/assistant, smart-reports, `*/preview|export|sheet|print|download|report|search|matrix|directory|summary|analytics|assistant`, `PATCH /notices/:id/read`). Password reset emails are skipped for demo users in `AuthService.forgotPassword`.
- `GET /api/public/demo-access` returns demo login details only when `DEMO_LOGIN_ENABLED=true` and a demo password env exists; the login page renders the "Explore Live Demo" panel from it. Never expose real credentials there.
- Deployment note: the Render web service must run `pnpm backend:node` (not `next start`) for the API; frontend on Vercel uses `NEXT_PUBLIC_API_URL` or the production fallback in `src/lib/api.ts`.
