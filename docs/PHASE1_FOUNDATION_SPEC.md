# ATLAS Phase 1: Foundation Implementation Specification & Contract

This document defines the technical implementation specification for **Phase 1: Foundation** of ATLAS. It serves as the final engineering contract to set up the workspace, configure routing proxy channels, establish Clerk/Convex connections, bootstrap the FastAPI worker, and secure the network layer.

---

# SECTION 1: Phase 1 Scope

Phase 1 is strictly restricted to building the visual, network, and data foundations of ATLAS. No AI parsing or pipeline ingestion logic is implemented in this phase.

### In Scope
1.  **Monorepo Setup:** Restructuring the workspace into `/frontend` (located in `ATLAS-Jobs-main/ATLAS-Jobs-main` shell) and `/backend` directories.
2.  **Next.js 15 Bootstrap:** Configuration of path mappings, CSS loading tokens, and API proxy rewrites routing `/api/*` to the FastAPI backend.
3.  **Clerk Client & Middleware Integration:** Initializing secure routing boundaries protecting dashboard workspaces while exposing the root landing views.
4.  **Convex Database Integration:** Initializing basic user tracking mutations and schemas to verify WebSocket database connections.
5.  **FastAPI Sidecar Bootstrap:** Creating a stateless FastAPI app with CORS protection, environment variables settings, and basic health metrics routers.
6.  **Error Boundaries & Standard Payload Interfaces:** Defining frontend error boundaries and standardized API error formats.
7.  **Testing Harness:** Setting up unit tests running pytest and Jest to run assertions on foundation checks.

### Out of Scope (Deferred to Phase 2+)
*   **Resume Parsing Services:** Integration of Microsoft MarkItDown parser or extractor services.
*   **Vector Models weight loads:** Instantiation of sentence-transformers (`all-MiniLM-L6-v2`) embedder loops.
*   **Simplify Ingest scrapers:** API crawlers and scheduler crons.
*   **Matching calculations:** Local vector similarity comparisons.
*   **Resume customizer ReportLab compilers:** Tailoring engines.
*   **Kanban tracker mutations:** Drag-and-drop state updates (dnd-kit logic).

### Rationale
Building business logic (AI parser, vector scorer) before validating the underlying network routing, Clerk JWT validation, and real-time database WebSocket connections introduces complex failure states that are difficult to debug. Establish a robust and secure pipeline first.

---

# SECTION 2: Development Environment & Tooling

To ensure consistency across engineer setups, the local environments MUST conform to these target specifications:

*   **Node.js Runtime:** `v20.12.2 LTS` (Minimum version: `v20.0.0`).
*   **Python Runtime:** `v3.11.9` (Minimum version: `v3.10.0`).
*   **Package Managers:**
    *   *Frontend:* `npm v10.5.0` (Native Node bundle).
    *   *Backend:* `pip v24.0` (Python standard) paired with `uv v0.1.45` for fast builds.
*   **Developer IDE Requirements:**
    *   VS Code containing extensions: ESLint (`dbaeumer.vscode-eslint`), Prettier (`esbenp.prettier-eslint`), Python Pylance (`ms-python.vscode-pylance`), Tailwind CSS IntelliSense (`bradlc.vscode-tailwindcss`).
*   **Local Development Packages:**
    *   Docker Desktop (v26.0.0+) for container verification.
    *   Convex CLI tool installed globally for database migrations.

---

# SECTION 3: Repository Structure After Phase 1

Upon completion of Phase 1, the repository directory layout MUST match the structure below.

```
ATLAS-Jobs-main/
├── docs/                               # Engineering spec files
│   ├── REPO_ANALYSIS.md
│   ├── ATLAS_MVP_IMPLEMENTATION_BLUEPRINT.md
│   ├── ATLAS_ENGINEERING_SPEC.md
│   └── PHASE1_FOUNDATION_SPEC.md
├── ATLAS-Jobs-main/                    # NEXT.JS FRONTEND ROOT (referred to as frontend/)
│   ├── convex/                         # Convex schema configurations
│   │   ├── _generated/                 # Auto-compiled DB types
│   │   ├── schema.ts                   # Relational DB Schema declarations
│   │   └── users.ts                    # Clerk user synchronization mutations
│   ├── src/
│   │   ├── app/                        # App Router routing layouts
│   │   │   ├── (app)/                  # Secure dashboard layouts
│   │   │   │   ├── layout.tsx          # Authed visual shell
│   │   │   │   ├── dashboard/          # Metric landing route
│   │   │   │   ├── upload/             # Resume PDF upload page
│   │   │   │   ├── results/            # Similarity matches dashboard
│   │   │   │   └── tracker/            # Kanban board application page
│   │   │   ├── (auth)/                 # Clerk authentication pages
│   │   │   │   ├── sign-in/
│   │   │   │   └── sign-up/
│   │   │   ├── system/                 # Health check dashboard page (public)
│   │   │   │   └── page.tsx
│   │   │   ├── globals.css             # Base CSS styles (GSAP setups)
│   │   │   ├── layout.tsx              # Public base HTML shell
│   │   │   ├── providers.tsx           # Clerk & Convex Provider wrapping
│   │   │   └── page.tsx                # Marketing landing view (UNTOUCHED VISUALS)
│   │   ├── components/                 # Shared UI elements
│   │   ├── lib/                        # Client helper modules
│   │   │   ├── api/                    # Shared API Client Layer
│   │   │   │   ├── client.ts           # Central fetch/axios configuration with base URL & headers
│   │   │   │   ├── resume.ts           # Resume processing API calls
│   │   │   │   ├── jobs.ts             # Ingestion & job query API calls
│   │   │   │   ├── matches.ts          # Matching scoring API calls
│   │   │   │   └── applications.ts     # Application pipeline API calls
│   │   └── types/                      # Common typescript declarations
│   │   │   ├── user.ts                 # User metadata interfaces
│   │   │   ├── resume.ts               # Resume schema interfaces (status, details)
│   │   │   ├── job.ts                  # Job description interfaces (ATS properties)
│   │   │   ├── match.ts                # Match details interfaces (scores, fitReasons)
│   │   │   ├── application.ts          # Kanban tracking status interfaces
│   │   │   └── api.ts                  # Standard HTTP request/response interfaces
│   ├── package.json
│   ├── next.config.ts                  # Backend proxy setup configurations
│   └── tsconfig.json                   # Path aliases (mock mappings removed)
└── backend/                            # FASTAPI BACKEND ROOT (referred to as backend/)
    ├── app/
    │   ├── main.py                     # App bootstrap and router configuration
    │   ├── config.py                   # Pydantic Settings models
    │   ├── routers/
    │   │   └── health.py               # Platform monitoring endpoints
    │   └── utils/
    │       └── security.py             # Clerk JWT verification dependencies
    ├── tests/                          # Pytest integration files
    ├── requirements.txt
    └── Dockerfile
```

### Folder Responsibilities & Ownership
*   `frontend/convex/`: Database logic layer. Owned by Convex V8 engines. Used to initialize baseline user schemas.
*   `frontend/src/app/(app)/`: Contains the core authenticated client routes. Protects future matching views behind Clerk redirect guards.
*   `backend/app/routers/`: Controls FastAPI routing and request validation layers.
*   `backend/app/utils/security.py`: Manages verification of incoming HTTP Authorization headers against Clerk public keys.

---

# SECTION 4: Next.js Foundation

The Next.js 15 client implements Server Components and redirects backend API requests through standard proxy configurations.

### 1. Route Proxy configuration (`next.config.ts`)
We route all backend calls starting with `/api/*` to the FastAPI backend.
```typescript
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: process.env.NODE_ENV === "development"
          ? "http://localhost:8000/api/:path*"
          : `${process.env.BACKEND_API_URL}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
```

### 2. Required Client Foundation Files
*   `src/app/providers.tsx`: Combines the `ClerkProvider` and `ConvexProviderWithClerk` wraps.
    *   *Dependencies:* `@clerk/nextjs`, `convex/react-clerk`.
    *   *Exports:* Default export `Providers({ children })` React Component.
*   `src/app/layout.tsx`: Root HTML wrapper loading custom font styles.
    *   *Exports:* RootLayout React shell.
*   `src/app/(app)/layout.tsx`: Dashboard App Shell. Renders a navigation sidebar and user status badges.
    *   *Dependencies:* Clerk hooks (`useUser`), Convex client hooks.

---

# SECTION 5: Convex Foundation

The database schema definition and TypeScript types are initialized to verify read/write connections.

### Required Files & Configurations
*   `convex/schema.ts`: Initializes database schema structures. In Phase 1, it defines a basic `users` metadata schema to verify synchronization.
```typescript
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  users: defineTable({
    clerkId: v.string(),
    email: v.string(),
    name: v.string(),
    createdAt: v.float(),
  })
  .index("by_clerkId", ["clerkId"]),
});
```

*   `convex/users.ts`: Exposes mutations to sync authenticated user profiles.
```typescript
import { mutation } from "./_generated/server";
import { v } from "convex/values";

export const syncClerkUser = mutation({
  args: {
    clerkId: v.string(),
    email: v.string(),
    name: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", args.clerkId))
      .unique();

    if (existing) {
      return existing._id;
    }

    return await ctx.db.insert("users", {
      clerkId: args.clerkId,
      email: args.email,
      name: args.name,
      createdAt: Date.now(),
    });
  },
});
```

---

# SECTION 6: Clerk Foundation & Authentication Flow

Clerk protects workspace screens while keeping marketing landing pages accessible.

```
                  ┌───────────────────────────────┐
                  │       Incoming Request        │
                  └───────────────┬───────────────┘
                                  │
                         Is route public? (/, /sign-in, /sign-up)
                         ┌────────┴────────┐
                     YES │                 │ NO
                         ▼                 ▼
                 [Serve Page]      Check Clerk JWT Session
                                   ┌───────┴───────┐
                             VALID │               │ INVALID
                                   ▼               ▼
                             [Serve Page]    [Redirect to /sign-in]
```

### Required Files
*   `src/middleware.ts`: Implements routing protection guidelines.
```typescript
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

const isProtectedRoute = createRouteMatcher(["/dashboard(.*)"]);

export default clerkMiddleware((auth, req) => {
  if (isProtectedRoute(req)) auth().protect();
});

export const config = {
  matcher: ["/((?!.*\\..*|_next).*)", "/", "/(api|trpc)(.*)"],
};
```

---

# SECTION 7: FastAPI Foundation

FastAPI boots as a stateless sidecar, checking auth tokens and returning basic health indicators.

### Required Files

*   `backend/app/main.py`: Handles bootstrap, CORS, middleware, and routers registration.
```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.routers import health

app = FastAPI(
    title="ATLAS Foundation Backend",
    version="1.0.0",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router, prefix="/api")
```

*   `backend/app/config.py`: Environment configurations parser.
```python
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    FRONTEND_URL: str = "http://localhost:3000"
    CLERK_JWT_ISSUER: str
    CLERK_JWKS_URL: str

    class Config:
        env_file = ".env"

settings = Settings()
```

*   `backend/app/routers/health.py`: Exposed health indicator.
```python
from fastapi import APIRouter

router = APIRouter(tags=["System health checks"])

@router.get("/health")
def read_health():
    return {"status": "healthy"}
```

---

# SECTION 8: Environment Variables

These configurations MUST be populated across local and deployment environments.

### Frontend Environment Variables (`frontend/.env.local`)
*   `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` (Required): Identifies Clerk client instances. Example: `pk_test_dGhlcmUt...`
*   `CLERK_SECRET_KEY` (Required): Signs server session calls. Example: `sk_test_NTRvY...`
*   `NEXT_PUBLIC_CLERK_SIGN_IN_URL` (Required): Sign-in redirect path. Value: `/sign-in`
*   `NEXT_PUBLIC_CLERK_SIGN_UP_URL` (Required): Sign-up redirect path. Value: `/sign-up`
*   `NEXT_PUBLIC_CONVEX_URL` (Required): Target Convex deployment. Example: `https://swift-otter-902.convex.cloud`

### Backend Environment Variables (`backend/.env`)
*   `FRONTEND_URL` (Required): CORS allowed origin link. Value: `http://localhost:3000`
*   `CLERK_JWT_ISSUER` (Required): Validates JWT payload issuer details. Example: `https://clerk.yourdomain.com`
*   `CLERK_JWKS_URL` (Required): Location of Clerk signature verification keys. Example: `https://clerk.yourdomain.com/.well-known/jwks.json`

---

# SECTION 9: Local Development Workflow

To boot the system locally, execute start actions in this exact sequence:

1.  **Start Convex Dev Engine:**
    *   *Path:* `ATLAS-Jobs-main/ATLAS-Jobs-main`
    *   *Command:* `npx convex dev`
    *   *Expected Port:* Port matches Convex backend configuration (displays deployment URL).
2.  **Start FastAPI Python Service:**
    *   *Path:* `ATLAS-Jobs-main/backend`
    *   *Command:* `venv/bin/uvicorn app.main:app --port 8000 --reload`
    *   *Health Check validation:* Run `curl http://localhost:8000/api/health`. Expected output: `{"status": "healthy"}`.
3.  **Start Next.js App:**
    *   *Path:* `ATLAS-Jobs-main/ATLAS-Jobs-main`
    *   *Command:* `npm run dev`
    *   *Expected Port:* `http://localhost:3000`
    *   *Health Check validation:* Visit `http://localhost:3000/api/health`. Rewrites route and returns `{"status": "healthy"}`.

---

# SECTION 10: Deployment Architecture

Phase 1 deployment establishes basic environments and promotions pipelines.

```
       [Local Git Dev Branch] ──► [Vercel Staging (Frontend Proxy)]
                                 [Render Staging (FastAPI Backend)]
                                 [Convex Dev Deployment]
                                            │
                                            ▼ (Approved Main Merge)
                                 [Vercel Production (Frontend Proxy)]
                                 [Render Production (FastAPI Backend)]
                                 [Convex Production Deployment]
```

### Environments Promotion Sequence
1.  **Convex Deployment:** run `npx convex deploy` to commit schemas to production.
2.  **FastAPI Backend Deploy:** Push code updates to Render, verify container boot sequences, and execute `/api/health` checks.
3.  **Vercel Frontend Deploy:** Push updates to Vercel, matching API rewrite paths to the production backend API URL.

---

# SECTION 11: Error Handling Foundation

Standardizing error outputs ensures consistent handling across the client and backend.

### Standard Backend Error Format (RFC 7807)
All FastAPI exception handlers MUST output this validation structure:
```json
{
  "errorCode": "UNAUTHORIZED_TOKEN_SIGNATURE",
  "message": "The auth credentials provided are invalid or expired.",
  "timestamp": 1718400000.0,
  "detail": "/api/v1/user/profile requires valid JWT"
}
```

### Next.js Client Error Boundary
The frontend uses standard Next.js error boundaries (`error.tsx`) to catch component crashes, display diagnostic indicators, and log issues to stderr.

---

# SECTION 12: Security Foundation

Securing our network layer prevents unauthorized operations.

*   **JWT Check Dependency:** FastAPI calls key checks using the Clerk JWKS key list before processing.
*   **Protected Routes:** Clerk middleware checks routes starting with `/dashboard` and redirects unauthenticated users to `/sign-in`.
*   **CORS Configuration:** Allow CORS origins only from the Next.js client URL. Reject wildcard (`*`) settings.

---

# SECTION 13: Testing Foundation

Verify the integrity of base services before marking Phase 1 complete.

### Baseline Requirements
*   **Frontend Compiles:** Next.js must build without compilation errors:
    *   *Command:* `npm run build`
*   **Backend Health Checks Pass:** Pytest execution verifies health endpoint responses:
    *   *Command:* `pytest tests/test_health.py`
*   **Convex Schema Checks Compiles:** Verify that the schema is valid:
    *   *Command:* `npx convex dev --dry-run`

---

# SECTION 14: Phase 1 Acceptance Criteria

A developer can mark Phase 1 complete ONLY when all checks pass:

- [ ] Next.js dev server boots on port 3000 without TypeScript errors.
- [ ] API rewrite configuration rewrites `/api/health` calls to the FastAPI backend successfully.
- [ ] Clerk protects routes matching `/dashboard/(.*)`.
- [ ] Root landing page visual styling (GSAP, custom cursor) remains untouched and compiles.
- [ ] Convex schema compiles and runs `syncClerkUser` mutations.
- [ ] FastAPI boots on port 8000, handles CORS correctly, and responds with `"healthy"` status.
- [ ] Pytest and lint checks compile successfully.

---

# SECTION 15: Deliverables Inventory

These items MUST exist at the end of Phase 1:

1.  **Frontend Config:** [next.config.ts](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/ATLAS-Jobs-main/next.config.ts) containing route rewrites.
2.  **Convex Config:** [convex/schema.ts](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/ATLAS-Jobs-main/convex/schema.ts) containing basic user tracking collections.
3.  **Convex Queries:** [convex/users.ts](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/ATLAS-Jobs-main/convex/users.ts) containing `syncClerkUser` mutation code.
4.  **Client Layouts:** [src/app/providers.tsx](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/ATLAS-Jobs-main/src/app/providers.tsx) wrapping Clerk and Convex.
5.  **Route Protection:** [src/middleware.ts](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/ATLAS-Jobs-main/src/middleware.ts) protecting dashboards.
6.  **Diagnostics Interface:** `src/app/system/page.tsx` rendering system health statuses.
7.  **Shared API Client:** `src/lib/api/` folder containing `client.ts`, `resume.ts`, `jobs.ts`, `matches.ts`, and `applications.ts`.
8.  **Global Type Definitions:** `src/types/` folder containing `user.ts`, `resume.ts`, `job.ts`, `match.ts`, `application.ts`, and `api.ts`.
9.  **Backend Core:** `backend/app/main.py` configuring startup routing.
10. **Backend Configuration:** `backend/app/config.py` loading target variables.
11. **Backend Health Check:** `backend/app/routers/health.py` returning health status.
12. **Integration Tests:** `backend/tests/test_health.py` checking system status.

---

# SECTION 16: Frontend Foundation Layout Specifications

To ensure seamless integration of backend services in Phase 2, we establish the routing structures and layout hierarchy for the dashboard screens during Phase 1.

### 1. Authenticated App Shell (`src/app/(app)/layout.tsx`)
*   **Purpose:** Renders the sidebar and top navigation components.
*   **Visual Requirements:** Dark layout matching the marketing page theme, featuring smooth GSAP side navigation animations.
*   **Future data dependencies:** User metadata fetched via `convex/users:getProfile`.

### 2. Dashboard Landing (`src/app/(app)/dashboard/page.tsx`)
*   **Purpose:** Displays user metrics, recent applications, and quick actions.
*   **Future data dependencies:** Active applications status, latest matching score records.
*   **Placeholder states:** Renders placeholder content blocks and empty state templates.

### 3. Upload Resume Interface (`src/app/(app)/upload/page.tsx`)
*   **Purpose:** Houses the drag-and-drop resume PDF upload component.
*   **Future data dependencies:** Convex storage mutations (`resumes:insertNewUpload`) and FastAPI parsing routes.
*   **Placeholder states:** Standard upload area UI.
*   **Loading states:** Progress indicators simulating parsing phases.

### 4. Matching Results Board (`src/app/(app)/results/page.tsx`)
*   **Purpose:** Displays ranked job matches sorted by AI compatibility score.
*   **Future data dependencies:** Convex `job_matches` query.
*   **Placeholder states:** Renders skeletons and empty match lists.

### 5. Kanban Applications Tracker (`src/app/(app)/tracker/page.tsx`)
*   **Purpose:** Displays active job applications in tracking columns (Applied, Interview, Offered, Rejected).
*   **Future data dependencies:** Convex application status updates.
*   **Placeholder states:** Standard Kanban column layouts.
*   **Loading states:** Renders page loaders during state transitions.

### 6. System Health Dashboard (`src/app/system/page.tsx`)
*   **Purpose:** Diagnostic layout verifying base connections status.
*   **Visual Requirements:** Minimal grid displaying checks for Convex, FastAPI, and Clerk.
*   **Data dependencies:** Proxied health checking queries on FastAPI `/health`.

---

# SECTION 17: Repository Extraction Plan

To ensure zero ambiguity when mining existing candidate codebases during implementation phases, the extraction rules are defined as follows:

### 1. Resume-Matcher-main (Resume Parsing & Diffs)
*   **Target Files to Adapt:**
    *   `Resume-Matcher-main/apps/backend/app/services/parser.py` -> Port and rewrite file-handling steps to read from Convex `fileStorageId` inputs instead of multipart parameters. Keep MarkItDown text cleaning rules.
    *   `Resume-Matcher-main/apps/backend/app/services/improver.py` -> Port diff generation and credential fabrication validation steps directly into `backend/app/services/tailor.py`.
    *   `Resume-Matcher-main/apps/backend/app/services/refiner.py` -> Extract core LLM prompts for mapping resume text fields into Pydantic models, migrating to `backend/app/services/extractor.py`.
*   **Target Files to Ignore:** All frontend React components inside `apps/web/` or similar folders, SQLite DB configs, and Alembic directory files.

### 2. jobsync-main (Tracker & DB Mappings)
*   **Target Files to Adapt:**
    *   `jobsync-main/prisma/schema.prisma` -> Port fields, keys, and indexes (e.g. `applications`, `resumes`, `job_matches`, `saved_jobs`) directly to Convex schemas in `frontend/convex/schema.ts`.
    *   `jobsync-main/src/lib/scraper/runner.ts` -> Extract Simplify list mappings and use them inside `backend/app/pipelines/simplify_crawler.py`.
*   **Target Files to Ignore:** Paid JSearch API integrations and Next.js Prisma Client hooks.

### 3. ATLAS-Jobs-main (Frontend Shell)
*   **Target Files to Remain Untouched:** Root marketing landing visual code (`src/app/page.tsx`), GSAP animations configurations, custom cursors components, WebGL three.js canvas files, and global CSS styling pages.
*   **Target Files to Replace:**
    *   Delete `tsconfig.json` path maps routing to `./src/mocks/*`.
    *   Replace local storage pub-sub calls inside page screens (`src/app/dashboard/`, etc.) with real reactive mutations and queries targeting the Convex engine.
