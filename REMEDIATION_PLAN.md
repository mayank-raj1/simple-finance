# Remediation Plan — Security, Quality, and Business Rules

Date: 2026-02-23
Scope: `simple-finance`

This plan turns the previous review into an execution-ready roadmap with concrete tasks, acceptance criteria, and rollout order.

## 1) Objectives

1. Close security trust-boundary gaps on AI endpoints.
2. Make lint and build gates deterministic and green.
3. Resolve high-impact business-rule defects that can produce incorrect financial results.
4. Standardize validation, typing, and data semantics to reduce regression risk.

---

## 2) Confirmed issues to fix

## A. Security & trust boundaries

1. **AI API routes trust caller-provided `userId` without server-side identity verification.**
   - Seen in:
     - `src/app/api/ai/categorize/route.ts`
     - `src/app/api/ai/categorize-batch/route.ts`
     - `src/app/api/ai/merchant/cleanup/route.ts`
     - `src/app/api/ai/merchant/cleanup-batch/route.ts`

2. **Client-side Gemini key usage path exists (`NEXT_PUBLIC_GEMINI_API_KEY`).**
   - Seen in `src/lib/services/geminiService.ts`.

## B. Business-rule correctness

3. **Monthly totals may be incorrect because `getMonthlyTotals` uses `getTransactions` default limit (50).**
   - `getTransactions(..., limitCount = 50)` default can truncate month data.
   - `getMonthlyTotals` calls `getTransactions` without overriding limit.
   - Seen in `src/lib/services/transactionService.ts`.

4. **Inconsistent amount sign semantics across import layers.**
   - `ParsedTransaction` type comment says income is negative (`positive=expense, negative=income`).
   - Persistence normalizes with `Math.abs(tx.amount)` and relies on `type` for polarity.
   - Seen in `src/lib/types/import.ts` and `src/lib/services/transactionService.ts`.

5. **Potential stale category presentation fields when uncategorizing transactions.**
   - `updateTransaction` can set `categoryId` to null but only overwrites `categoryName` / `categoryColor` if truthy values are passed.
   - This can leave stale denormalized display data.
   - Seen in `src/lib/services/transactionService.ts`.

## C. Quality gates and maintainability

6. **Lint fails with existing errors and warnings.**
   - Includes `no-explicit-any`, `react-hooks/set-state-in-effect`, `no-require-imports`, etc.

7. **Build fails in constrained/TLS environments due remote font fetch behavior.**

8. **Validation approach is inconsistent (Zod on some routes, manual parsing on others).**

---

## 3) Execution plan by phase

## Phase 0 — Stabilize critical business correctness (Day 1)

### Tasks
- [ ] Fix `getMonthlyTotals` to query complete month dataset (remove default-limit truncation in totals path).
- [ ] Normalize amount semantics contract:
  - choose one canonical representation (recommended: stored positive cents + explicit `type`),
  - update type comments/docs and import parsing adapters accordingly.
- [ ] Fix `updateTransaction` denormalized category fields:
  - when category is cleared, force `categoryName` and `categoryColor` to `null`.

### Acceptance criteria
- Monthly totals test case with >50 records returns mathematically correct totals.
- Import pipeline and manual transaction creation produce same persisted amount semantics.
- Uncategorizing a transaction leaves no stale category label/color.

---

## Phase 1 — Security hardening (Day 1–2)

### Tasks
- [ ] Add server-side auth verification utility for App Router API handlers.
- [ ] Apply auth checks to all `/api/ai/*` routes.
- [ ] Derive effective user identity from verified token/session (ignore body `userId` as source of truth).
- [ ] Return `401` (unauthenticated) and `403` (identity mismatch) consistently.
- [ ] Remove or deprecate client Gemini SDK path using `NEXT_PUBLIC_GEMINI_API_KEY`; route all model calls through server-only `GEMINI_API_KEY`.

### Acceptance criteria
- Requests without valid auth token are rejected.
- Token/user mismatch is rejected with `403`.
- No production path requires public Gemini key.

---

## Phase 2 — Quality gate cleanup (Day 2–3)

### Tasks
- [ ] Fix all lint **errors** first, then warnings.
  - Replace `any` with typed form payloads.
  - Refactor effect patterns flagged by `react-hooks/set-state-in-effect`.
  - Replace `require` in `dateFormatDetector` with static import.
  - Resolve `prefer-const` and unused code.
- [ ] Add deterministic build strategy for fonts/TLS constraints:
  - configure Turbopack system TLS cert option and/or self-host font asset.

### Acceptance criteria
- `npm run lint` passes cleanly.
- `npm run build` passes in CI and local dev environment.

---

## Phase 3 — Contract consistency and regression protection (Day 3–4)

### Tasks
- [ ] Standardize request validation to Zod on all AI routes.
- [ ] Standardize error envelope shape across API endpoints.
- [ ] Add targeted automated tests:
  - transaction totals and category-clearing behavior,
  - AI route auth guard behavior,
  - import amount normalization contract.
- [ ] Update docs (`README`, env template references, architecture notes) to match actual behavior.

### Acceptance criteria
- Route contracts are schema-validated and consistent.
- Critical business and security behavior has regression tests.
- Setup documentation matches codebase reality.

---

## 4) Work breakdown (ticket-ready)

## Epic 1: Financial correctness
- T1.1 Fix `getMonthlyTotals` unbounded/month-bounded retrieval.
- T1.2 Align `ParsedTransaction` amount semantics docs + parser behavior.
- T1.3 Ensure category denormalized fields null out on uncategorization.
- T1.4 Add tests for totals and uncategorization scenarios.

## Epic 2: AI endpoint security
- T2.1 Implement API auth helper for App Router.
- T2.2 Harden all `/api/ai/*` routes with auth + identity derivation.
- T2.3 Remove/deprecate client Gemini direct usage path.
- T2.4 Add auth negative/positive path tests.

## Epic 3: Reliability gates
- T3.1 Resolve eslint errors/warnings backlog.
- T3.2 Fix build/font TLS determinism.
- T3.3 Introduce CI gate policy: fail merge on lint/build/test failures.

## Epic 4: API and docs consistency
- T4.1 Move categorize routes to Zod validation.
- T4.2 Unify API error shape.
- T4.3 Update README + add `.env.local.example` if required by docs.

---

## 5) Rollout and risk management

- Land in small PRs by epic to simplify review and rollback.
- Deploy order:
  1) correctness fixes,
  2) security enforcement,
  3) lint/build cleanup,
  4) contract/docs standardization.
- For auth hardening, coordinate front-end token propagation before strict enforcement to avoid accidental user lockout.

---

## 6) Definition of done (program level)

- Security: all AI routes authenticate and authorize identity server-side.
- Business correctness: totals and import/category semantics verified by tests.
- Quality gates: lint/build/test all pass in CI.
- Documentation: setup and architecture docs reflect real implementation.
