# ATLAS Career Copilot: Deployment & Production Guide

This guide details environment setup, database migrations, security configurations, and deployment procedures for the ATLAS Career Copilot backend services.

---

## 1. Environment Configurations

Make sure the following variables are configured in production:

### 1.1. Backend (`backend/.env`)
* `CONVEX_URL`: The production HTTP API endpoint for Convex (e.g., `https://genuine-dove-82.convex.cloud`).
* `CONVEX_DEPLOY_KEY`: Deployment key used to sign database write transactions from FastAPI.
* `GROQ_API_KEY`: API key for Groq Cloud (LiteLLM routing for career intelligence summaries).
* `CLERK_JWT_ISSUER`: Issuer URL for validating JWT tokens issued by Clerk.

### 1.2. Frontend (`ATLAS-Jobs-main/.env.local`)
* `NEXT_PUBLIC_CONVEX_URL`: URL pointing to the Convex deployment.
* `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`: Clerk client key.
* `CLERK_SECRET_KEY`: Clerk backend validation secret.

---

## 2. Convex Deployment & Schema Migrations

Convex database schemas are automatically pushed and validated without destructive migrations.

1. Install project dependencies in the frontend:
   ```bash
   cd ATLAS-Jobs-main
   npm install
   ```
2. Deploy the schemas and TypeScript functions to the production backend:
   ```bash
   npx convex deploy
   ```
This updates database validators and exposes the new queries and mutations defined in `convex/career.ts`.

---

## 3. Production FastAPI Deployment

The FastAPI application can be deployed via Docker or standard ASGI servers (e.g., Uvicorn + Gunicorn):

1. **Build Docker Container**:
   ```bash
   docker build -t atlas-backend:latest .
   ```
2. **Run Container**:
   ```bash
   docker run -d -p 8000:8000 --env-file .env atlas-backend:latest
   ```
Ensure standard API rate-limiting is set on the gateway proxy (Nginx or Cloudflare) to prevent DDoS attacks on the `/api/career/` endpoints.
