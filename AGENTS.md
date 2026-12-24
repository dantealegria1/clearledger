# AGENTS.md — Mandatory Guidelines for All AI Agents

This file defines the mandatory rules, architectural boundaries, and verification standards that **every AI coding agent** (Antigravity, Codex, Claude Code, Cursor, etc.) must follow when working in this repository.

> **Source of Truth:** Read [`docs/README.md`](./docs/README.md) and [`docs/architecture.md`](./docs/architecture.md) before proposing structural changes.

---

## 1. Project Context & Tech Stack

- **Product:** Multi-user Budget Progressive Web App (mobile + desktop web).
- **Framework:** Next.js (App Router), React, TypeScript (`strict: true`), Tailwind CSS.
- **Database & Auth:** Supabase (Free Tier — PostgreSQL + Supabase Auth + `@supabase/ssr`).
- **Hosting:** Vercel (Hobby Free Tier, HTTPS required for PWA).
- **Phase Discipline:** Respect the current phase in [`docs/roadmap.md`](./docs/roadmap.md). Do not invent unrequested product features or bloated abstractions.

---

## 2. Security & Multi-User Invariants (Non-Negotiable)

1. **Row-Level Security (RLS) is Mandatory:**
   - Every table in the `public` schema **MUST** enable RLS (`ALTER TABLE public.<name> ENABLE ROW LEVEL SECURITY;`).
   - Always create explicit `SELECT`, `INSERT`, `UPDATE`, and `DELETE` policies scoped to `auth.uid()` (or future household membership tables). Never leave a table publicly readable or writable.
2. **Server-Side Auth Verification:**
   - Always verify the authenticated user on the server with `supabase.auth.getUser()` — **never** trust `supabase.auth.getSession()` alone for authorization in Server Components, Route Handlers, or Server Actions.
   - Use `src/lib/supabase/server.ts` on the server and `src/lib/supabase/client.ts` in Client Components.
3. **Secrets Hygiene:**
   - Never commit `.env`, `.env.local`, credentials, or API keys. Only update `.env.example` with placeholder values.
   - Never expose `SUPABASE_SERVICE_ROLE_KEY` in client code, `NEXT_PUBLIC_*` variables, or browser bundles.

---

## 3. Financial Data Integrity Rules

1. **No Floating-Point Money:** Never store monetary values as `float`, `real`, `double precision`, or JavaScript floating-point math for persistent ledger values.
   - Use **integer minor units** (`BIGINT`, e.g., cents) or exact PostgreSQL `NUMERIC(12, 2)` paired with an ISO-4217 currency code (`CHAR(3)`).
2. **Timestamps in UTC:** Always use `TIMESTAMPTZ` in PostgreSQL and format to the user's local timezone only in the UI.
3. **Versioned Migrations Only:** Every database schema or RLS policy change **MUST** be added as a sequential SQL file in `supabase/migrations/` (e.g., `0002_create_accounts.sql`). Never make undocumented manual-only schema changes.

---

## 4. Progressive Web App (PWA) & Mobile-First Rules

1. **Never Cache Private Financial Data in the Service Worker:**
   - `public/sw.js` may cache static shell assets and `/offline`, but must **never** cache authenticated routes, Supabase API responses, or user-specific payloads.
2. **Mobile-First Design:**
   - Build layouts mobile-first (touch-friendly targets `>= 44px`, clean responsive breakpoints, safe-area padding for installed iOS/Android PWAs) and ensure desktop usability too.
3. **Keep PWA Metadata Valid:**
   - Do not remove or break `src/app/manifest.ts`, `public/icons/*`, `public/sw.js`, or `/offline`.

---

## 5. Code Architecture & Style Conventions

- **Server Components by Default:** Keep components as React Server Components unless browser APIs, event handlers, or client state require `"use client"`.
- **Strict TypeScript:** Avoid `any`. Validate untrusted external inputs (form data, request payloads, query params) at boundaries.
- **Directory Structure:**
  - `src/app/` — Next.js App Router routes, layouts, route handlers, and manifest.
  - `src/components/` — Reusable UI and infrastructure components.
  - `src/lib/` — Shared utilities and external service clients (e.g., `src/lib/supabase/`).
  - `supabase/migrations/` — Ordered PostgreSQL migrations and RLS policies.
  - `docs/` — Architecture docs, setup runbooks, and ADRs (`docs/adr/`).
  - `.agents/skills/` — On-demand procedural skills for AI agents.

---

## 6. Documentation & Decision Discipline

- Whenever you make or change a significant architectural, security, or infrastructure decision, **create a new ADR** in `docs/adr/NNNN-short-title.md` and register it in [`docs/README.md`](./docs/README.md).
- Whenever you add an environment variable, update both `.env.example` and [`docs/setup.md`](./docs/setup.md).
- Keep [`README.md`](./README.md) accurate if commands, stack, or setup steps change.

---

## 7. Required Verification Before Completing Any Task

Before declaring work complete, run and confirm all applicable checks pass:

```bash
npm run typecheck
npm run lint
npm run build
```

If a check cannot be run (for example, live Supabase tests without credentials), explicitly report what was verified and what remains for the user to verify.
