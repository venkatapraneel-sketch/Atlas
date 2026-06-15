# Phase 1.5: Stabilization Plan

This plan establishes the specific stabilization steps required to resolve the issues identified in [PHASE_1_AUDIT.md](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/docs/PHASE_1_AUDIT.md). The objective is to raise the Phase 1 readiness score from **72/100** to **95+/100** and secure the codebase foundation before proceeding.

---

## 1. Stabilization Deliverables Checklist & Issue Resolution

### P0: Must Fix Immediately (Blocked/Security)

#### Issue 1: Convex Compilation Failure (`v.float()` Validator Error)
*   **Root Cause:** The Convex framework does not support `v.float()` as a validator type. It uses `v.number()` to represent all floating-point and integer numbers. The calls to `v.float()` in the resume arguments definitions throw a runtime exception during the push parsing phase.
*   **Affected Files:**
    *   [convex/resumes.ts](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/ATLAS-Jobs-main/convex/resumes.ts#L21) (line 21: `experienceYears: v.float()`, and line 39: `embedding: v.array(v.float())`)
*   **Required Changes:** Replace all occurrences of `v.float()` validator definitions with `v.number()`.
*   **Validation Method:** Run the Convex codegen command `$env:CONVEX_DEPLOY_KEY="..."; npx convex codegen` or `npx convex dev --once` using the backend deploy key.
*   **Acceptance Criteria:** Convex compilation compiles without any analysis errors, generating complete type maps inside the `convex/_generated` folder with exit code 0.

#### Issue 2: Plaintext Exposed Secret Keys (Security Vulnerability)
*   **Root Cause:** Production and staging secret keys (Groq API, Clerk secret, Convex deploy key) were mistakenly committed in plaintext in the project's completed documentation.
*   **Affected Files:**
    *   [docs/PHASE1_COMPLETED.md](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/docs/PHASE1_COMPLETED.md#L25-L48)
*   **Required Changes:** 
    1.  Redact the plaintext secrets in `docs/PHASE1_COMPLETED.md` using secure generic placeholders (e.g. `<CLERK_SECRET_KEY_PLACEHOLDER>`).
    2.  Revoke the compromised credentials in the Clerk dashboard, Convex dev settings, and Groq management panels.
    3.  Generate new API credentials and distribute them through git-ignored `.env` and `.env.local` configuration templates.
*   **Validation Method:** Search the entire project directory for plain text keys to ensure no keys remain committed. Check that the application runs locally with the new rotated secrets.
*   **Acceptance Criteria:** No active API secret strings exist in the codebase documentation or repository logs. Rotated secrets are loaded exclusively from local `.env` and `.env.local` configurations.

---

### P1: Must Fix Before Next Stage

#### Issue 3: Missing Authentication Screens
*   **Root Cause:** Next.js route configurations for login and signup flows were omitted from the App Router folder structures, causing 404 errors when Clerk prompts redirection.
*   **Affected Files:**
    *   `src/app/(auth)/sign-in/page.tsx` (To be created)
    *   `src/app/(auth)/sign-up/page.tsx` (To be created)
    *   [ATLAS-Jobs-main/.env.local](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/ATLAS-Jobs-main/.env.local#L6-L7)
*   **Required Changes:**
    1.  Create `src/app/(auth)/sign-in/page.tsx` rendering Clerk's `<SignIn />` component.
    2.  Create `src/app/(auth)/sign-up/page.tsx` rendering Clerk's `<SignUp />` component.
    3.  Configure Clerk URL parameters in `.env.local` to point to `/sign-in` and `/sign-up` respectively (changing from `/auth/login` and `/auth/signup`).
*   **Validation Method:** Visit `/sign-in` and `/sign-up` in the browser dev environment.
*   **Acceptance Criteria:** Login and signup forms render correctly via Clerk's custom wrappers, blocking dashboard routes and redirecting to `/dashboard` upon verification.

#### Issue 4: ESLint Code Quality Failures (71 Errors / 26 Warnings)
*   **Root Cause:** Next.js 16/React 19 strict rendering rules are violated. The codebase accesses component refs during render phase, updates component states synchronously inside `useEffect`, and invokes impure functions (`Date.now()`) directly in render contexts.
*   **Affected Files:**
    *   [src/app/(app)/results/page.tsx](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/ATLAS-Jobs-main/src/app/%28app%29/results/page.tsx#L188) (useEffect setState)
    *   [src/app/(app)/tracker/page.tsx](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/ATLAS-Jobs-main/src/app/%28app%29/tracker/page.tsx#L146) (useEffect setState)
    *   [src/app/system/page.tsx](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/ATLAS-Jobs-main/src/app/system/page.tsx#L44) (useEffect setState)
    *   [src/app/(app)/upload/page.tsx](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/ATLAS-Jobs-main/src/app/%28app%29/upload/page.tsx#L176) (Ref accessed during render)
    *   [src/components/three/AICoreCanvas.tsx](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/ATLAS-Jobs-main/src/components/three/AICoreCanvas.tsx#L55) (Date.now() impure function in render)
    *   [src/components/ui/MatchScoreRing.tsx](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/ATLAS-Jobs-main/src/components/ui/MatchScoreRing.tsx#L25) (useEffect setState)
    *   [src/components/ui/floating-dock.tsx](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/ATLAS-Jobs-main/src/components/ui/floating-dock.tsx#L106) (`prefer-const` violations)
*   **Required Changes:**
    1.  Refactor state setters to resolve the `react-hooks/set-state-in-effect` errors (e.g. compute states during rendering where possible or wrap in state transition events).
    2.  Move impure initialization computations (like `Date.now()`) to lazy initializers or `useEffect` states.
    3.  Avoid accessing `.current` ref parameters directly inside return components or render invocations.
    4.  Resolve all `prefer-const` warnings by changing variables initialized with `let` to `const`.
*   **Validation Method:** Run `npm run lint` in the frontend root directory.
*   **Acceptance Criteria:** Linter execution completes with exit code 0 and reports no errors or warnings in the repository files.

#### Issue 5: Convex Files Excluded from TypeScript Compilation
*   **Root Cause:** Next.js tsconfig.json explicitly excludes Convex files (`convex/resumes.ts`, `convex/users.ts`) to avoid failing compilation checks on type conflicts.
*   **Affected Files:**
    *   [tsconfig.json](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/ATLAS-Jobs-main/tsconfig.json#L33) (line 33)
*   **Required Changes:** Remove `convex/resumes.ts` and `convex/users.ts` from the `exclude` configuration array in `tsconfig.json`. Ensure they are properly type-checked during build.
*   **Validation Method:** Run `npm run build` or `npx tsc --noEmit` after editing the schema validation mapping.
*   **Acceptance Criteria:** Frontend compilation type checks all Convex database handlers without throwing build-time errors.

---

### P2: Can Be Deferred (Optional / Non-Blocking)

#### Issue 6: Next.js/React Dependency Version Alignment
*   **Root Cause:** The codebase was initialized using Next.js `16.2.9` and React `19.2.4` which deviates from the specified Next.js `15` target framework stack.
*   **Affected Files:**
    *   [package.json](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/ATLAS-Jobs-main/package.json#L25-L28)
*   **Required Changes:** Keep Next.js 16/React 19 since it compiles successfully, but document the version mismatch as acceptable given that ESLint errors (Issue 4) are successfully corrected. Alternatively, downgrade dependencies to Next.js 15.x and React 18/19.
*   **Validation Method:** Perform regression checks on the Three.js and GSAP canvas integrations.
*   **Acceptance Criteria:** UI animations (GSAP staggers and Canvas particles) operate smoothly with no deprecated warnings.

---

## 2. Order of Execution

To resolve these dependencies sequentially without creating broken states:

```mermaid
graph TD
    Step1["1. Redact & Rotate Secrets (P0)"] --> Step2["2. Correct convex/resumes.ts validators (P0)"]
    Step2 --> Step3["3. Execute Convex Codegen (P0)"]
    Step3 --> Step4["4. Include Convex files in tsconfig.json (P1)"]
    Step4 --> Step5["5. Implement (auth) screens (P1)"]
    Step5 --> Step6["6. Fix React 19 ESLint render/state issues (P1)"]
    Step6 --> Step7["7. Run npm run lint validation (P1)"]
    Step7 --> Step8["8. Run next build production check (P1)"]
    Step8 --> Step9["9. Verify Pytest backend health check (P1)"]
```

1.  **Redact & Rotate Secrets (P0):** Instantly remove plaintext secrets to prevent active credentials exposure.
2.  **Correct convex/resumes.ts validators (P0):** Convert `v.float()` calls to `v.number()` to eliminate the Convex compilation bottleneck.
3.  **Execute Convex Codegen (P0):** Run generation to rebuild the type definitions mapping.
4.  **Include Convex files in tsconfig.json (P1):** Remove the bypass exclusions and ensure complete strict type coverage.
5.  **Implement (auth) screens (P1):** Build the sign-in/sign-up page files using Clerk wrappers and align environmental login route configs.
6.  **Fix React 19 ESLint render/state issues (P1):** Refactor the React components to satisfy the state updater, ref access, and rendering purity rules.
7.  **Run npm run lint validation (P1):** Verify the frontend has clean code quality stats.
8.  **Run next build production check (P1):** Execute build to guarantee clean static optimization.
9.  **Verify Pytest backend health check (P1):** Run Pytest suite in backend directory.
