# ADR-0002: Free Database & Authentication Platform

- **Status:** Accepted
- **Date:** 2026-12-24
- **Phase:** Phase 1 — Technical & Infrastructure Foundation

## Context

The app needs a free-tier database connection and multi-user authentication. Because this is a **budgeting/financial application**, transactional integrity, relational queries (accounts, categories, transactions, budgets), and strict per-user data isolation are critical.

## Decision

Use **Supabase (Free Tier)** for both **PostgreSQL** and **Authentication**, integrated via `@supabase/supabase-js` and `@supabase/ssr`.

## Alternatives Considered

1. **Neon Postgres + Better Auth / Clerk:** Neon avoids 7-day free-tier pausing, but requires maintaining a separate authentication service/schema and loses Supabase's integrated Postgres Row-Level Security (`auth.uid()`) out of the box.
2. **Firebase (Firestore + Firebase Auth):** Strong offline sync, but NoSQL document modeling is awkward for relational budgeting queries, aggregations, and atomic balance/transfer transactions.

## Consequences

- **Positive:** Unified free tier (500 MB PostgreSQL, 50,000 MAU auth, native RLS); standard SQL migrations (`supabase/migrations/`); zero vendor lock-in for the database engine (standard PostgreSQL).
- **Negative:** Free-tier Supabase projects pause after **7 consecutive days of inactivity** (recoverable in one click from the dashboard). Moving to a paid plan or migrating the standard Postgres dump to another host remains straightforward if needed later.
- **Guardrail:** All future monetary columns must use `BIGINT` (minor units/cents) or `NUMERIC(12, 2)` — never floating-point types.
