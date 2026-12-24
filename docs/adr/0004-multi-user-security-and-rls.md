# ADR-0004: Multi-User Security & Row-Level Security (RLS)

- **Status:** Accepted
- **Date:** 2026-12-24
- **Phase:** Phase 1 — Technical & Infrastructure Foundation

## Context

Multiple users will log into the same deployment and store sensitive personal financial data. Relying solely on `WHERE user_id = ...` clauses in application code creates a high risk of accidental cross-user data leaks.

## Decision

Enforce **defense in depth** across both the application and database layers:

1. **Cookie-based SSR authentication** via `@supabase/ssr` with automatic session refresh in Next.js request middleware.
2. **Server-side identity verification** using `supabase.auth.getUser()` (never relying solely on `getSession()` on the server).
3. **Mandatory PostgreSQL Row-Level Security (RLS)** on every table in the `public` schema, defaulting to deny-all until explicit policies are added.
4. **Never expose `SUPABASE_SERVICE_ROLE_KEY`** to client code or browser bundles (it bypasses RLS).

## Consequences

- **Positive:** Even if an application query omits a user filter, PostgreSQL prevents reading or mutating another user's rows.
- **Positive:** Future multi-user sharing (e.g., family/household budgets) can be layered cleanly with a `household_members` table referenced inside RLS policies.
- **Negative:** Every new table requires writing explicit RLS policies and testing them before shipping.
