# In-Depth Code Review — `simple-finance`

Date: 2026-02-23
Reviewer: Codex (GPT-5.2-Codex)

## 1) Scope and methodology

This review covered:

- Project architecture and boundaries (App Router pages, hooks, services, contexts).
- Security posture for auth/data access and AI endpoints.
- Runtime correctness and React lifecycle quality.
- Static quality gates (`eslint`) and production build viability (`next build`).
- Maintainability signals (typing discipline, dead code, docs drift, layering).

Commands executed during review:

- `npm run lint`
- `npm run build`
- targeted file inspection via `sed`/`rg`

---

## 2) Executive summary

### Overall maturity: **Promising but not production-hard**

The project has strong feature breadth and good domain decomposition (hooks/services/types) but currently has foundational issues that block a high-confidence production rollout:

1. **Security boundary weakness on server AI routes** (client-provided `userId` accepted without server-side auth verification).
2. **Lint gate is red** with multiple actual errors (not just style warnings).
3. **Production build currently fails in this environment** due font fetch/TLS setup.
4. **Client-exposed Gemini key pattern exists** (`NEXT_PUBLIC_GEMINI_API_KEY`) in client service path.
5. **Some React effect patterns are brittle** and already flagged by React hooks lint rules.

---

## 3) High-priority findings

## P0 — API authorization model is weak on AI routes

### Evidence
- AI API routes accept a `userId` directly from request body and pass it to service layer.
- No route-level authentication or ownership verification is visible in:
  - `src/app/api/ai/categorize/route.ts`
  - `src/app/api/ai/categorize-batch/route.ts`
  - `src/app/api/ai/merchant/cleanup/route.ts`
  - `src/app/api/ai/merchant/cleanup-batch/route.ts`

### Why this matters
If an attacker can call these endpoints with another user’s `userId`, server-side logic may operate on data outside the caller’s identity boundary (depending on Firestore rules and server credentials). Even if downstream rules block writes, this is still an insecure trust model.

### Recommendation
- Add server-side identity verification in every AI route.
- Derive effective `userId` from verified auth token/session, not request payload.
- Reject body `userId` mismatches with `403`.

---

## P0 — Public Gemini API key usage pattern in client service

### Evidence
- `src/lib/services/geminiService.ts` initializes Gemini with `process.env.NEXT_PUBLIC_GEMINI_API_KEY`.

### Why this matters
`NEXT_PUBLIC_*` values are bundled to the client and are not secrets. This creates abuse/quota-exhaustion risk and removes backend governance over prompting volume and model use.

### Recommendation
- Keep Gemini key server-only (`GEMINI_API_KEY`) and call model only from API routes/server services.
- Remove direct client-side key usage paths.

---

## P1 — Lint quality gate currently fails (7 errors)

### Evidence (`npm run lint`)
Representative errors:
- `no-explicit-any` in `src/app/(dashboard)/tags/page.tsx`
- `react-hooks/set-state-in-effect` in:
  - `src/components/categories/CategoryItem.tsx`
  - `src/contexts/LayoutContext.tsx`
  - `src/lib/hooks/useRules.ts`
  - `src/lib/hooks/useTags.ts`
- `prefer-const` in `src/lib/services/aiPipelineService.ts`
- `no-require-imports` in `src/lib/utils/dateFormatDetector.ts`

### Why this matters
Red lint gates reduce confidence in merge quality and hide regressions behind known noise.

### Recommendation
- Fix all errors first; then burn down warnings in waves.
- Treat `react-hooks/set-state-in-effect` as correctness/perf bugs, not style.

---

## P1 — Build reliability issue in current environment

### Evidence (`npm run build`)
- Turbopack failed fetching Google Inter font due TLS-related issue while requesting `https://fonts.googleapis.com/...`.
- Import trace points to `src/app/layout.tsx` font path.

### Why this matters
Production build should be deterministic in CI and constrained environments.

### Recommendation
- Enable system TLS certs for Turbopack as suggested by build output or switch to a more deterministic font strategy (self-hosting where needed).
- Ensure CI/build docs include required env toggle.

---

## 4) Medium-priority findings

## P2 — Inconsistent AI architecture (client + server paths)

### Evidence
- A client-facing Gemini service exists (`src/lib/services/geminiService.ts`).
- A richer server AI pipeline exists (`src/lib/services/aiPipelineService.ts`).

### Risk
Split pathways increase drift, duplicated prompt logic, and inconsistent security controls.

### Recommendation
Standardize on server pipeline only; retain thin typed client wrappers to API routes.

---

## P2 — Typing and validation inconsistency across routes

### Evidence
- Cleanup routes use Zod schemas.
- Categorize routes manually parse and trust shape (no Zod parse).

### Risk
Inconsistent input hardening and more edge-case runtime failures.

### Recommendation
Use Zod (or equivalent) for all route inputs and unify error payload format.

---

## P2 — Auth context contains debug logging in lifecycle path

### Evidence
- `src/contexts/AuthContext.tsx` logs mount/unmount and auth transitions to console.

### Risk
Noisy production logs, possible data leakage in shared environments, and reduced signal-to-noise during incident triage.

### Recommendation
Gate with environment checks or remove after stabilization.

---

## P2 — README/documentation drift

### Evidence
- README claims Next.js 15 while package uses Next.js 16.1.0.
- README references `.env.local.example`, but this file is not present.

### Risk
Onboarding friction and setup confusion.

### Recommendation
Keep setup docs synchronized with package manifest and checked-in env templates.

---

## 5) Low-priority findings / polish

## P3 — Unused imports and vars are widespread

`eslint` reports many warnings for unused variables/imports across pages/components/hooks. This is low risk individually but high cumulative noise.

## P3 — Mixed import style consistency

There is mixed usage of single vs double quotes and require/import style (`dateFormatDetector` still uses `require`).

## P3 — Potential data-loading overfetch patterns

Several hooks re-fetch entire collections after mutations rather than optimistic/local updates. Acceptable for MVP, but may become costly at scale.

---

## 6) Architecture assessment

### What is good
- Clear domain partitioning (`types`, `hooks`, `services`, `components`).
- API route separation for AI operations.
- Firestore user-scoped collection strategy appears coherent (`users/{uid}/...`).
- Reasonably comprehensive feature set for finance workflows (transactions, categories, rules, budgets, import, AI).

### What needs hardening
- Enforce a single trust boundary at server edge.
- Reduce duplicated responsibility between client and server AI layers.
- Make lint/build truly green as release criteria.

---

## 7) Suggested remediation roadmap

### Phase 1 (must-do, short)
1. Add auth verification middleware/pattern for all `/api/ai/*` routes.
2. Remove client-side Gemini key usage; move all model invocations to server-only env.
3. Fix all lint **errors** and re-run `npm run lint` to green.
4. Make build deterministic in CI by addressing font TLS strategy.

### Phase 2 (stabilization)
1. Standardize request validation on Zod for all routes.
2. Remove lifecycle debug logs or gate by env flag.
3. Cleanup unused imports/variables and hook dependency issues.

### Phase 3 (quality growth)
1. Add automated tests around critical services (AI pipeline parsing, import flow, rules engine).
2. Add security regression checks for route auth boundaries.
3. Establish architecture doc for data flow: client -> API -> service -> Firestore.

---

## 8) Final verdict

This is a strong functional codebase with good product velocity, but it currently carries **security and quality-gate debt** that should be addressed before calling it production-ready. The highest-value improvements are auth hardening on AI routes, server-only secret handling, and getting lint/build reliably green.
