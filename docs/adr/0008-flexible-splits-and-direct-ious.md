# ADR-0008: Flexible Split Modes & Direct 1-on-1 IOUs

- **Status:** Accepted
- **Date:** 2026-12-24
- **Phase:** Phase 2C — Flexible Splits & Direct 1-on-1 IOUs

## Context

Users frequently need to split a shared expense unevenly (for example, exact amounts per person when someone ordered extra items, percentage splits like 60/40 for couples, or share weights like 2x/1x), and also need to record direct 1-on-1 IOUs outside of any group (e.g., lending a friend \$500 MXN or splitting a single Uber ride).

## Decision

1. **Exact Integer Split Calculators (`src/lib/splits.ts`):**
   - Reuse the existing `shared_expenses.split_type` (`equal`, `exact`, `percentage`, `shares`) and `shared_expense_splits.owed_minor` (`BIGINT`) schema without any schema changes.
   - **Exact amounts:** Parse each participant's major-unit string directly into integer minor units and require `SUM(owed_minor) === amount_minor`.
   - **Percentages:** Parse percentage strings into integer basis points (`100.00% = 10000 bps`) and allocate minor units using `BigInt` math + the Largest Remainder Method (Hamilton method) so `SUM(owed_minor) === amount_minor` with zero floating-point drift.
   - **Shares:** Parse positive share weights (up to 2 decimal places, scaled as integer hundredths) and allocate minor units via `BigInt` + the Largest Remainder Method.
2. **Direct 1-on-1 IOUs via `groups.kind = 'direct'` (`0004_direct_ious.sql`):**
   - Add a `kind text not null default 'group' check (kind in ('group', 'direct'))` column to `public.groups`.
   - Add an atomic `SECURITY DEFINER` RPC `public.create_or_get_direct_ledger(friend_name, friend_email, ledger_currency)` that reuses an existing 1-on-1 direct ledger with that friend in the same currency (matching by registered user ID, normalized email, or friend name) or creates a new 2-member `direct` group atomically.
   - All existing RLS policies, `shared_expenses`, `shared_expense_splits`, `settlements`, auto-claim triggers, and balance/simplification logic work identically for direct 1-on-1 IOUs with zero duplicated tables.

## Alternatives Considered

1. **Creating separate `direct_ious` and `direct_settlements` tables:** Would duplicate balance computation, settlement recording, RLS policies, and friend auto-claiming logic across two parallel schemas.

## Consequences

- **Positive:** Unified ledger across groups and 1-on-1 friend balances; dashboard "Overall Shared Balance" and "Who owes whom" automatically aggregate both.
- **Positive:** Zero floating-point arithmetic across all 4 split modes (`equal`, `exact`, `percentage`, `shares`).
- **Negative:** UI queries for `/groups` vs `/friends` must filter on `groups.kind` (`'group'` vs `'direct'`).
