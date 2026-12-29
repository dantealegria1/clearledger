# ADR-0006: Workspace Data Model & Exact Integer Money

- **Status:** Accepted
- **Date:** 2026-12-24
- **Phase:** Phase 2A — Workspaces, Currency Settings & Accounts

## Context

ClearLedger starts as a personal multi-user budgeting app where each user manages their own accounts, transactions, and monthly category budgets, while staying ready to add shared/household budgets in a future phase without migrating every financial table. Additionally, financial ledgers require exact monetary arithmetic without floating-point rounding drift.

## Decision

1. **Workspace-Scoped Ownership:**
   - Introduce `public.workspaces` and `public.workspace_members` (`owner`, `editor`, `viewer`).
   - Every new user automatically receives a default `"Personal"` workspace via trigger (with an idempotent backfill for existing users).
   - All financial entities (`accounts`, and upcoming `categories`, `transactions`, `monthly_budgets`) reference `workspace_id` rather than `user_id` directly.
   - Row-Level Security policies delegate membership/role checks to `SECURITY DEFINER` helpers (`public.is_workspace_member`, `public.can_edit_workspace`, `public.is_workspace_owner`) with `SET search_path = ''` to avoid recursive RLS policy lookups.
2. **Single Workspace Currency + `BIGINT` Minor Units:**
   - Each workspace holds a configurable ISO-4217 currency code (`currency CHAR(3)`), editable in Settings and kept in sync with `profiles.default_currency`.
   - All monetary values (`initial_balance_minor`, and future `amount_minor`, `limit_minor`) are stored as `BIGINT` integer minor units (e.g., `12550` represents `125.50` for 2-decimal currencies).
   - User input strings are parsed directly into integer minor units using string manipulation in `src/lib/money.ts` rather than floating-point multiplication.
3. **Explicit Least-Privilege Grants:**
   - Every migration explicitly executes `REVOKE ALL ... FROM anon;` and `GRANT`s only required privileges to `authenticated`, paired with RLS policies.

## Alternatives Considered

1. **Direct `user_id` foreign keys on every table:** Slightly simpler initially, but requires painful schema rewrites and data backfills when adding shared household budgets.
2. **PostgreSQL `NUMERIC(12, 2)`:** Exact in PostgreSQL, but JavaScript/JSON returns `NUMERIC` as strings or floats across PostgREST, requiring decimal parsing everywhere. `BIGINT` minor units stay exact integers end-to-end (within JS safe integer bounds up to ±90 trillion minor units).

## Consequences

- **Positive:** Adding shared budgets later only needs an invitation UI into `workspace_members` — zero changes to financial table schemas.
- **Positive:** Zero floating-point rounding errors in balance totals or budget calculations.
- **Negative:** Currencies with non-2 decimal places (e.g., `JPY`, `CLP`) must be handled via currency exponent lookup in `src/lib/money.ts` when formatting and parsing.
