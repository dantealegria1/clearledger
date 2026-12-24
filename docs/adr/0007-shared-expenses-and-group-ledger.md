# ADR-0007: Shared Expenses, Group Ledger & Debt Simplification

- **Status:** Accepted
- **Date:** 2026-12-24
- **Phase:** Phase 2B — Splitwise-Style Groups, Shared Expenses & Settlements

## Context

ClearLedger's primary value proposition is tracking how money flows between multiple people — such as splitting a restaurant tab, trip costs, or shared bills across all group members or a chosen subset of people, seeing clearly who owes whom, and recording settlements. Participants may either already have ClearLedger accounts or be non-registered friends added by name right away.

## Decision

1. **Unified Group Participants (`public.group_members`):**
   - Every participant in a group has a stable `id` UUID (`group_members.id`), with a nullable `user_id` referencing `auth.users(id)` and an optional normalized `invited_email`.
   - Shared expenses (`paid_by_member_id`), splits (`member_id`), and settlements (`from_member_id`, `to_member_id`) all reference `group_members(id)` rather than `auth.users(id)` directly.
   - Adding a friend with an email calls a `SECURITY DEFINER` RPC (`public.add_group_member`) that automatically links `user_id` if a matching `public.profiles` account already exists, without exposing other users' profiles over RLS.
   - When an invited non-registered friend later signs up, a trigger on `public.profiles` automatically links `group_members.user_id` for matching `invited_email` rows so they inherit all historical group expenses and balances seamlessly.
2. **Explicit Split Ledger in Integer Minor Units (`BIGINT`):**
   - `public.shared_expenses` stores `amount_minor BIGINT (> 0)`, `paid_by_member_id`, and `split_type`.
   - `public.shared_expense_splits` stores exact `owed_minor BIGINT (>= 0)` per participating member.
   - Equal splits distribute any remainder minor units deterministically (e.g., `10000 / 3` -> `3334, 3333, 3333`) so `SUM(owed_minor) === amount_minor` always holds with zero floating-point drift.
   - Because each split row stores an explicit `owed_minor`, supporting exact amounts, percentages, or shares in future iterations requires zero schema changes.
3. **Settlements & Greedy Debt Simplification:**
   - `public.settlements` records explicit payments from debtor (`from_member_id`) to creditor (`to_member_id`) in `amount_minor BIGINT (> 0)`.
   - Per-member net balances (`paid - owed + settlements_paid - settlements_received`) always sum to `0` across a group.
   - `src/lib/splits.ts` runs a deterministic two-pointer debt simplification pass to present the minimum set of clear "A owes B \$X" transfers.
4. **Row-Level Security & Atomic RPCs:**
   - Every table enables RLS, revokes all `anon` privileges, grants only needed privileges to `authenticated`, and checks membership via `SECURITY DEFINER` helper `public.is_group_member(group_id)`.
   - Creating a group (`public.create_group_with_owner`) and adding a member (`public.add_group_member`) execute atomically inside PostgreSQL functions with explicit permission checks.

## Alternatives Considered

1. **Requiring all participants to register before splitting a bill:** Creates friction at a dinner table when a friend does not have an account yet.
2. **Computing equal splits dynamically on read instead of storing `shared_expense_splits`:** Breaks when group membership changes later (a newly added friend would retroactively be charged for older dinners) and prevents subset splits or exact-amount splits.

## Consequences

- **Positive:** Instant usability with non-registered friends, zero-friction claim on sign-up, exact cent-level balance integrity, and easy extensibility to exact/percentage/share splits.
- **Negative:** Removing a member who already participates in expenses or settlements is restricted (`ON DELETE RESTRICT`) to preserve ledger history integrity.
