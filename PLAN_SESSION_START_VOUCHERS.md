# PLAN — Session-Start Vouchers (Course/Books, Copies Set, fee heads)

Baseline recorded 2026-12-14: `tsc` = 1 known unrelated error
(`tests/financeExpenses.integration.test.ts` TS2345); `pnpm test` = 74 pass /
0 fail / 5 env-gated skips; `test:auth` = 3/3; eslint = 0 errors.

## Feature flag

`School.voucherSettings.feeHeadsV2Enabled` (boolean, default `false`).
Flag OFF ⇒ every new endpoint returns 404-style "not enabled" only where the
route is new; all existing screens/APIs untouched. New routes are additive.

## What is reused (no rebuild)

- `FeeChallan` + `FeePayment` + collection/receipt pipeline (allocation,
  idempotency via `paymentRequestId`, receipt numbers) — session-start
  vouchers ARE challans with `voucherKind: "SESSION_START"`.
- `FeeStructure` per class/section/session — gains optional
  `sessionStartCharges` (amounts per fee head). Historical structures are
  never rewritten; new sessions get new structures (existing pattern).
- `StudentLifecycleEvent` (PLACEMENT_CHANGED) — promotion history.
- `AcademicSession`, `ClassModel`, `SectionModel`, `Student` — placement fields
  already exist (`classId/sectionId/academicSessionId` + names).
- `branchScoped` plugin + `branchContext`/`withoutBranchScope` — all new
  models plug into the same tenant layer. `requestSafety`, `csrfProtection`,
  `authenticate`, `requirePermission`, `enforceSchoolTenant`, rate-limit
  wrapper — used unchanged.
- `AuditLog` for promotions, overrides, voids, reprints, settings.
- `safeSpreadsheet` for any new export; challan unique index
  `{schoolId, challanNumber}` stays the numbering authority.
- `ChallanWorkspace`/`FeeRecordsTabs`/`FeeSetupTabs` UI shells; new tab is
  additive (`initialTab` pattern already exists).

## Data model changes (all optional, defaults keep legacy docs valid)

1. `School.voucherSettings` (Mixed→typed subdocument, optional):
   - `feeHeadsV2Enabled: false`
   - `feeHeads: [{ key, label, type, optional, active, displayOrder }]`
     seeded defaults: `COURSE` (ONE_TIME_SESSION_START), `COPIES_SET`
     (ONE_TIME_SESSION_START), `ADMISSION` (ONE_TIME_ADMISSION),
     `OTHER` (CUSTOM). `tuitionFee` stays recurring via existing fields.
   - `newAdmissionCourseCopies: "OPTIONAL"|"REQUIRED"` (default OPTIONAL)
   - `midSessionAdmission: "FULL"|"PRORATED"|"MANUAL"` (default FULL)
   - `voucherCopies: 2|3|4`, `voucherLabels: string[]`, `paymentInstructions`
   - `autoGenerateOnAdmission: false` (default: appears in worklist)
2. `FeeStructure.sessionStartCharges: [{ headKey, label, amount, optional, installments?: [{label,amountPKR,dueDate}] }]` — optional, default `[]`.
3. `FeeChallan` additive fields (all optional):
   - `voucherKind: "MONTHLY"|"SESSION_START"` (default undefined ⇒ monthly)
   - `sessionStartKey: string` e.g. `SESSION_START:{sessionId}` for dedupe
   - `feeHeadLines: [{ headKey, label, amountPKR, discountPKR, waived, optional, installmentIndex? }]`
   - `issuedByName`, `voucherSettingsSnapshot` (Mixed)
4. New indexes:
   - `FeeChallan`: partial unique `{schoolId:1, studentId:1, sessionStartKey:1}` where `voucherKind="SESSION_START"` → hard duplicate prevention.
   - `FeeChallan`: `{schoolId:1, voucherKind:1, academicSession:1, classId:1}` for worklist/filters.
   - `StudentLifecycleEvent` already indexed.
5. New model `SessionStartVoucherJob` (bounded background generation):
   `{schoolId, status, totalChunks, doneChunks, created, skipped, failed[], cursor, requestedBy, startedAt, finishedAt}` + branchScoped. Chunked (250 students/chunk), resumable via cursor, per-school concurrency guard (one active job per school).

## New endpoints (all additive, authenticated + permissioned)

- `GET/PUT /api/finance/voucher-settings` — `settings.update` (school admin);
  finance read via `fees.view`.
- `POST /api/finance/session-vouchers/preview` — `fees.view`; strict Zod.
- `POST /api/finance/session-vouchers/generate` — `fees.update`, rate-limited,
  creates/resumes job (idempotent per student+session via unique index).
- `GET /api/finance/session-vouchers/jobs/:id` — progress polling.
- `GET /api/finance/session-vouchers/worklist` — promoted/admitted students
  without a session-start voucher; filters session/class/section, paginated.
- `GET /api/finance/session-vouchers/summary` — overview card counts.
- `POST /api/academics/promotion/preview|confirm` — new permission
  `academics.promote` (added to permission catalog + SCHOOL_ADMIN role map);
  confirm is transactional per chunk, writes lifecycle events + audit.
- `POST /api/finance/session-vouchers/:challanId/reprint` — `fees.view`,
  increments copiesPrintedCount, audit DUPLICATE reprint.
- Mirror under `/api/school-admin/...` only if the existing dual-mount
  pattern requires it (schoolAdmin.routes already proxies finance batch).

## UI additions (additive)

- `ChallanWorkspace`: third tab "Session-start vouchers" (worklist + preview
  + generate + progress). `initialTab` extended with `"session-start"`.
- `FeeVoucher.tsx`: A4 print component, N copies, dynamic lines, amount in
  words (reuse existing util if present else small English converter),
  QR via existing verification link if available.
- `Academics -> Promotion` page (`/school-admin/academics/promotion`):
  transition picker → per-student Promote/Repeat/Left → preview → confirm →
  deep-link button to `/school-admin/finance/generate?tab=session-start`.
- Fee setup: new "Session-start charges" section inside existing structures
  page (per-structure amounts) + voucher settings card. Flag OFF hides all.
- Admissions: "Select fee items" step storing `selectedFeeItems` on the
  admission record (optional field) shown in voucher preview.
- Sidebar: reorder/labels/icons per spec; "Promotion" under Academics.
- Finance overview card (flag-gated).

## Migration

No data migration required — all fields optional. Optional idempotent local
script `scripts/seed-session-start-fee-heads.ts` derives COURSE/COPIES_SET/OTHER
heads from existing `customCharges`/labels for schools that enable the flag;
local DB only, refuses remote URIs.

## Risks

- mongoose 9 just landed — new code must use promise-style hooks only.
- FeeChallan is heavily used; new fields must not alter existing calculations
  (`totalAmountPKR` etc. computed by existing paths; session-start challans
  set them explicitly and bypass monthly fine logic via `voucherKind`).
- Partial unique index creation on large collections — run at deploy, monitor.
- Scope is large; phases land as independent commits; anything unfinished is
  reported as TODO, never silently stubbed in prod paths.


## Implementation status (2026-12-14)

DONE: flag + settings, fee heads, per-structure sessionStartCharges, voucher
engine (worklist/preview/chunked idempotent job), unique dedupe index,
promotion preview/confirm with lifecycle events + LEFT voucher voiding,
session-start tab UI, FeeVoucher A4 print, overview card, sidebar polish,
integration tests (flag gate, idempotency, promotion, tenant isolation,
finance 403).

TODO (not implemented): admission "Select fee items" UI step +
selectedFeeItems persistence (engine supports isNewAdmission + overrides;
issueVoucherNow exists but is not yet wired into the admission flow),
challans-tab voucherKind filter + bulk reprint/void UI, copy-structure-from-
previous-session helper, installment-plan UI (schema supports installments;
generation does not split — existing part-payment covers collection),
per-student override editor in worklist UI (API supports studentOverrides),
sibling discount, Urdu amount-in-words, QR verification, import mapping for
legacy COURSE/COPIES SET/OTHER columns, mid-session MANUAL pricing editor.
