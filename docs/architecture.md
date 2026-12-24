# Architecture Overview

## 1. High-Level Stack

| Layer | Technology | Cost Tier | Rationale |
| :--- | :--- | :--- | :--- |
| **Web / PWA Framework** | Next.js (App Router) + React + TypeScript | Open Source | Unified frontend + server layer, native PWA manifest support, strict typing, fast mobile UX. |
| **Styling** | Tailwind CSS | Open Source | Mobile-first responsive design with minimal CSS payload. |
| **Database** | Supabase PostgreSQL | Free Tier (500 MB) | Relational ACID guarantees essential for financial/budget records; exact numeric types. |
| **Authentication** | Supabase Auth (`@supabase/ssr`) | Free Tier (50,000 MAU) | Email/password & OAuth support, cookie-based SSR sessions, tightly integrated with DB policies. |
| **Authorization** | PostgreSQL Row-Level Security (RLS) | Built into Postgres | Enforces per-user data isolation at the database layer, not just in application code. |
| **Hosting & CDN** | Vercel Hobby Plan | Free Tier | Automatic HTTPS (required for PWAs), Git-based CI/CD, and preview deployments per PR. |

## 2. System Topology

```mermaid
flowchart LR
    User["Mobile / Desktop User (PWA)"]
    SW["Service Worker (Offline Shell & Caching)"]
    Vercel["Vercel Edge & Next.js App Router"]
    Auth["Supabase Auth (JWT / HTTP-only Cookies)"]
    DB["Supabase PostgreSQL (RLS Enforced)"]

    User --> SW
    SW --> Vercel
    Vercel <--> Auth
    Vercel <--> DB
```

## 3. Authentication & Session Lifecycle

1. Users sign up or sign in at `/login` via Supabase Auth (email + password; OAuth providers can be added later without schema changes).
2. Sessions are stored in secure cookies managed by `@supabase/ssr` rather than `localStorage`, preventing XSS token theft and enabling server-side route protection.
3. Next.js request interception (`src/proxy.ts` -> `src/lib/supabase/proxy.ts`) refreshes expiring sessions transparently on navigation and redirects unauthenticated visitors away from protected routes (e.g., `/dashboard`).
4. Server Components and Server Actions always verify identity with `supabase.auth.getUser()` (which validates the token against Supabase Auth) instead of trusting `getSession()` alone.

## 4. Multi-User Isolation Strategy

Because multiple people use this application, **defense in depth** is mandatory:

- Every user-owned table MUST enable **Row-Level Security (RLS)** (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`).
- Policies restrict `SELECT`, `INSERT`, `UPDATE`, and `DELETE` using `auth.uid()`.
- In Phase 1, `public.profiles` is provisioned automatically via a PostgreSQL trigger whenever a new user signs up in `auth.users`.
- In future phases, shared/household budgets can be introduced cleanly via a `households` / `household_members` join table evaluated inside RLS policies without breaking existing user ownership.

## 5. Progressive Web App (PWA) Architecture

To work seamlessly as an installable app on both mobile (iOS/Android) and desktop browsers:

- **Web App Manifest** (`src/app/manifest.ts`): Declares app name, `display: "standalone"`, theme/background colors, `start_url`, and app icons.
- **Service Worker** (`public/sw.js` + `src/components/pwa-register.tsx`):
  - Caches static shell assets and an offline fallback page (`/offline`).
  - **Never caches authenticated API/database responses** by default, ensuring stale or private financial data is never leaked across sessions or shared devices.
- **HTTPS**: Served automatically over HTTPS in production via Vercel (required by browsers for service workers and "Add to Home Screen").
- **Mobile-first viewport**: Configured with safe-area awareness and responsive layouts.

## 6. Financial Data Modeling Guardrails (Ready for Phase 2+)

Even though budgeting features come later, the database foundation establishes strict rules now:

- **Never store money as floating-point (`float`, `real`, `double precision`)**. Store monetary amounts as **integer minor units** (`BIGINT` cents) or exact `NUMERIC(12, 2)` paired with an ISO-4217 currency code (`CHAR(3)`).
- Store all timestamps in UTC (`TIMESTAMPTZ`).
- Version every schema change as an ordered SQL migration in `supabase/migrations/`.

## 7. Free-Tier Limits & Operational Awareness

| Service | Free Tier Limit | Mitigation / Notes |
| :--- | :--- | :--- |
| **Supabase Free** | 500 MB Postgres storage, 5 GB egress/month, 50,000 MAU | Sufficient for personal & small multi-user usage. Keep media/attachments out of DB. |
| **Supabase Free Inactivity** | Free projects pause after **7 consecutive days of inactivity** | Active daily/weekly usage keeps it awake; paused projects can be restored in one click from the Supabase dashboard. Upgrade to Pro (\$25/mo) only if strict 24/7 uptime without activity is later required. |
| **Vercel Hobby** | Non-commercial personal use, generous bandwidth & serverless invocations | Ideal for Phase 1 & personal/family multi-user deployment. |
