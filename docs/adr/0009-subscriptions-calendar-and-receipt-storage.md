# ADR-0009: Subscriptions Calendar & Private Receipt Storage

- **Status:** Accepted
- **Date:** 2026-12-28
- **Phase:** Phase 3 — Subscriptions Calendar & Expense Tickets/Locations

## Context

Users need a dedicated view to track recurring personal and shared subscriptions (such as ChatGPT Plus split with a friend, Google One, Claude Pro, or streaming services) on a monthly calendar with upcoming due totals, and need to enrich both new and existing shared expenses with a purchase date, location, and an attached ticket/receipt photo without exceeding Supabase's free-tier PostgreSQL limits.

## Decision

1. **Workspace-Scoped Subscriptions (`public.subscriptions`):**
   - Store recurring bills under `workspace_id` with exact `amount_minor BIGINT (> 0)`, ISO-4217 `currency CHAR(3)`, `cadence` (`weekly | monthly | yearly`), `billing_day` (1–31 or weekday 1–7), optional `billing_month` (1–12 for yearly), visual badge metadata (`badge_text`, `badge_color`), and an optional `group_id` reference so shared subscriptions can be posted to a group in one tap.
   - Enforce workspace RLS (`to authenticated`) with explicit `REVOKE ALL ... FROM anon` and `GRANT`s to `authenticated`.
2. **Private Supabase Storage for Receipts/Tickets (`receipts` bucket):**
   - Never store binary images inside PostgreSQL (`bytea`). Instead, create a **private** Supabase Storage bucket `receipts` (5 MB max per file; JPEG, PNG, WebP, HEIC/HEIF, PDF — covered by Supabase's 1 GB free storage tier).
   - Store only the object path (`<group_id>/<uuid>.<ext>`) in `public.shared_expenses.receipt_path`, alongside `public.shared_expenses.location`.
   - Enforce per-group RLS policies on `storage.objects` checking `public.is_group_member(((storage.foldername(name))[1])::uuid)` for `SELECT`, `INSERT`, `UPDATE`, and `DELETE`, and serve tickets strictly via short-lived signed URLs (`createSignedUrls`).
3. **Function Hardening:**
   - Pin `SET search_path = ''` on `public.set_updated_at()` and revoke `EXECUTE` from `public, anon, authenticated` on trigger-only `SECURITY DEFINER` functions (`handle_new_user`, `handle_new_profile_workspace`, `claim_invited_group_memberships`) to clear Supabase security advisor warnings.

## Alternatives Considered

1. **Public Storage bucket with random URLs:** Simpler to render, but exposes private receipts/tickets to anyone who obtains a URL. Private bucket + per-group Storage RLS + signed URLs protects financial receipts properly.
2. **Storing base64/bytea images in PostgreSQL:** Quickly consumes the 500 MB free database quota and slows down expense queries.

## Consequences

- **Positive:** Stays well within Supabase's free tier (1 GB Storage separate from 500 MB DB), enforces strict group-level access control on ticket images, and supports both personal and shared recurring subscriptions on one visual calendar.
- **Negative:** Receipt image URLs expire after 1 hour (regenerated automatically on page load) and must never be cached in `public/sw.js`.
