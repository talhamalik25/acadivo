# Security Audit — initial static review

**Scope:** local source review only, December 9, 2026. No production system,
database, real credentials, or destructive operation was accessed. This is an
initial code-level audit, not a substitute for authenticated black-box testing
or infrastructure review.

## Architecture and trust boundaries

| Area | Observation |
|---|---|
| Front end | Next.js 15 / React 18 application. Client API calls are made through `src/lib/api.ts`. |
| API | Separate Express 4 API mounted under `/api` (`src/server/app.ts`, `src/server/routes/index.ts`). |
| Data | MongoDB through Mongoose 8 (`src/server/config/db.ts`, `src/server/models/*`). |
| Authentication | 15-minute HS256 bearer access JWT plus rotating refresh JWT. Refresh token is also sent as an HttpOnly cookie. |
| Tenant identity | `authenticate` reads the user by signed JWT subject and assigns `req.user.schoolId`; `enforceSchoolTenant` requires it for tenant routes. Branch selection is resolved server-side from the authenticated user and `X-Acadivo-Branch`. |
| Authorization | Route-level user-type / permission middleware plus subscription feature checks (`rbac.middleware.ts`, `auth.middleware.ts`). |
| Validation | Zod validators and global request complexity / Mongo operator blocking middleware. |
| Files / documents | Mongo-backed private document, media, and proof delivery routes; no external object-store integration was identified in this pass. |
| AI | Authenticated workspace assistant and AIE bridge routes; workspace assistant has a per-user rate limit. |

### Principal boundaries

* Public users: health/contact, trial and public verification endpoints only.
* Parents, students, teachers, receptionists, finance, exam staff, and school
  admins: authenticated API callers. Their tenant ID is expected to come from
  the server-side session user, not the request body.
* Super admins: permitted cross-tenant access by design. This is a privileged
  boundary and requires operational audit logging review.
* School/branch identity: authenticated user record plus branch resolver. The
  branch request header is an input to selection, but is resolved against that
  user by `resolveBranchContext`.

## Findings

| ID | Category | Severity | Status | Evidence | Impact / recommendation |
|---|---|---:|---|---|---|
| SEC-001 | B / D / F | High | **Fixed** | `src/lib/api.ts`; `src/server/controllers/auth.controller.ts`; `src/server/middlewares/csrf.middleware.ts`; `tests/security-sessions.cjs`; commit `125a40f` | Access JWTs are now memory-only. Refresh JWTs stay in an HttpOnly cookie and are omitted from login/refresh JSON. Cookie-bearing mutations require a matching double-submit CSRF header; the client sends it automatically. The regression test asserts response shape, cookie flags, and CSRF rejection/acceptance. |
| SEC-002 | A | Medium | **Partially confirmed** | `src/server/utils/branchScope.ts`; tenant-model plugin registrations in `src/server/models/*`; `tests/organization-security.cjs` | A Mongoose `branchScoped` plugin already scopes model queries, writes and aggregates through `AsyncLocalStorage`, binds references, and is covered by a disposable multi-school harness. It intentionally permits `withoutBranchScope` for system jobs and privileged workflows; these bypasses have no reason parameter or centralized audit event, so future bypass misuse remains a cross-tenant risk. Replace the silent bypass with a named, audited tenant-bypass API and extend coverage to all route families. |
| SEC-003 | E | Medium | **Likely** | `src/server/app.ts:38-58` | The global API limit is IP-only (300/15 minutes). It does not provide dedicated tenant/user quotas for all expensive reports, exports, bulk imports, PDFs, or upload-like operations. Add per-user and per-tenant limiters with lower caps for expensive routes, and bounded job/streaming limits. |
| SEC-004 | F / G | Medium | **Needs manual verification** | `src/server/config/db.ts:8-39`, deployment config not found in reviewed source | Encryption at rest, database least privilege, backup/restore, network exposure, monitoring, WAF, and production secret storage cannot be proven from this repository. Verify deployment/IAM/database configuration outside code. |
| SEC-005 | C / F | Medium | **Needs manual verification** | `src/server/routes/superadmin.routes.ts:20-40`; service audit implementations require deeper execution review | Super-admin cross-tenant operations are intentional, but append-only, queryable audit coverage for all privileged actions was not established by this pass. Require immutable audit-event coverage and perform a manual privileged-role test. |
| SEC-006 | D / E | Medium | **Needs manual verification** | `src/server/routes/universalImport.routes.ts:12-37`, `src/server/services/universalImport.service.ts` | Import routes are authenticated, role-gated, and rate-limited, but large-file memory use, spreadsheet formula neutralization in every export, and malicious-file processing need runtime fixtures and load tests. Enforce byte/row/cell limits and test formula prefixes. |
| SEC-007 | D / F | Medium | **Needs manual verification** | `src/server/routes/aieProxy.routes.ts`, `src/server/routes/aieBridge.routes.ts`, `src/server/routes/workspace.routes.ts:23-24` | AI routes are authenticated; the workspace prompt is size- and rate-limited. Tool allow-lists, tenant checks on every AI retrieval, prompt-injection resistance, and external model data-retention policy need dedicated service-level review and tests. |
| SEC-008 | G | Low | **Needs manual verification** | `next.config.mjs`, `src/server/app.ts` | Browser/API headers are present (CSP frame/base/object restrictions, HSTS in production, Helmet), but CSP lacks restrictive `default-src`/`script-src` directives. Validate deployed headers and evolve CSP with report-only testing. |

## Checklist results

| Area | Result | Evidence / caveat |
|---|---|---|
| A. Tenant isolation | Partial | Authentication derives school ID server-side. Tenant models use a `branchScoped` Mongoose plugin that scopes reads, writes, aggregates and references; existing disposable multi-school tests cover representative routes. Bypass governance and complete route-family coverage remain to be verified. |
| B. Auth/session | Partial | bcrypt cost 12, reset tokens hashed and one-hour expiring, JWT algorithm pinned to HS256, refresh rotation/token version present. Access JWTs are memory-only and refresh JWTs are HttpOnly-cookie-only; CSRF protection is applied to cookie-bearing mutations. MFA and production deployment cookie/header validation still need review. |
| C. Authorization/financial rules | Partial | RBAC and subscription checks exist server-side. Financial transaction and audit completeness need endpoint-by-endpoint tests. |
| D. Input/injection | Partial | Zod is widely used; request safety rejects Mongo operators/prototype keys; no static `dangerouslySetInnerHTML` result was observed in this pass. File/import/export/AI need targeted dynamic tests. |
| E. Availability | Partial | Global rate limit, 10 MB body limits, bounded examples found. Complete pagination/export/report bounds and indexes remain unverified. |
| F. Privacy | Partial | Cache-control is set private/no-store on API; password/reset/refresh fields are excluded in representative user list query. Infrastructure encryption, PII logging, retention and backups remain unverified. |
| G. Infrastructure/supply chain | Partial | `.env*` is ignored, runtime env validates JWT secret length, Next/Express security headers exist. `npm audit` could not run because the host npm installation is broken; dependency advisories and git history were not verified. |

## Positive controls observed

* JWT verification pins HS256 (`src/server/utils/jwt.util.ts`).
* Password hashes use bcrypt with cost 12 (`src/server/utils/password.util.ts`).
* Password reset token is stored hashed and invalidated atomically
  (`src/server/services/auth.service.ts`).
* Refresh tokens are rotated with a compare-and-update guard.
* Global request safety blocks nested operator keys, prototype pollution keys,
  excessive depth, and overly complex payloads (`requestSafety.middleware.ts`).
* API CORS has an allow-list and credentials support; API responses are private
  and no-store (`src/server/app.ts`).
* The repository's existing `node scripts/security-scan.cjs` scanned 758 files
  and reported no static secret findings.

## Prioritized remediation plan

1. **SEC-001:** Remove persistent browser access-token storage and avoid
   returning refresh tokens to browser JavaScript. This is the first code fix.
2. **SEC-002:** Replace unlabelled `withoutBranchScope` escapes with a named,
   audited tenant-bypass API and extend two-school regression coverage to every
   resource family.
3. **SEC-003/006:** Apply route-class rate limits and explicit row/byte caps to
   reports, imports, exports and document generation.
4. **SEC-005/007:** Audit super-admin and AI service calls, then add immutable
   audit events and tenant/permission tool-call tests.
5. **SEC-004/008:** Validate production database IAM, TLS, backups, CSP,
   monitoring, and network controls.

## Manual / external verification required

* Review Git history and CI secrets for historical exposure; rotate any found.
* Confirm production MongoDB uses TLS, encryption at rest, a least-privilege
  application user, private network access, backups, and restore drills.
* Test every resource family with two isolated schools and every portal role.
* Run dependency advisory scans after repairing the local npm installation.
* Perform authenticated external penetration testing before broad deployment.
