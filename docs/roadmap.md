# Project Roadmap

## Phase 1: Technical & Infrastructure Foundation (Current)

Goal: Establish a production-ready, zero-cost technical foundation before building domain features.

- [x] Next.js (App Router) + TypeScript + Tailwind CSS project scaffold
- [x] PWA foundation (Web App Manifest, app icons, Service Worker, offline fallback page)
- [x] Supabase PostgreSQL + Auth integration (`@supabase/ssr` cookie-based sessions)
- [x] Multi-user authentication flow (`/login`, sign-up, sign-in, sign-out, `/auth/callback`)
- [x] Protected route gate (`/dashboard`) and initial `profiles` schema with Row-Level Security
- [x] Architecture documentation, ADRs (`docs/adr/`), `README.md`, and AI agent guidelines (`AGENTS.md`)

---

## Phase 2: Core Budgeting Features (Current)

### Milestone 2A — Workspaces, Currency Settings & Accounts
- [x] Rebrand app & PWA manifest to **ClearLedger**
- [x] Workspace-scoped multi-user schema ready for future shared budgets (`workspaces`, `workspace_members`)
- [x] Configurable user/workspace currency & display name (`/settings`)
- [x] Accounts & wallets management (`cash`, `checking`, `savings`, `credit`, `investment`) with `BIGINT` minor units (`/accounts`)
- [x] Mobile-first authenticated navigation shell & live net worth overview (`/dashboard`)

### Milestone 2B — Shared Expenses, Groups & "Who Owes Whom" (Current)
- [x] Groups & unified participants (registered ClearLedger users + non-registered friends with auto-claim on sign-up)
- [x] Shared expense logging with equal split across all group members or any chosen subset (exact cent remainder distribution)
- [x] Per-group net balances, debt simplification ("who owes whom"), and settlement recording
- [x] Splitwise-first Dashboard overview ("You are owed / You owe / Net") with optional Accounts tab

### Milestone 2C — Flexible Splits, Direct IOUs & Sharing (Current)
- [x] Exact amounts, percentages, and shares per participant in the Add Expense form (using `BigInt` Largest Remainder allocation)
- [x] Direct 1-on-1 IOUs outside of groups (`/friends`) with automatic friend ledger reuse and settlement tracking
- [x] Inline shared-expense editing (atomic RPC) and one-tap WhatsApp / clipboard balance summary sharing
- [ ] Optional link between shared payments/settlements and personal Accounts/Wallets (upcoming)

---

## Phase 3: Subscriptions Calendar & Expense Tickets (Current)

- [x] Dedicated **Subscriptions** tab (`/subscriptions`) with visual monthly calendar, due totals, upcoming list, sorting, and optional shared-group posting
- [x] Purchase date, location (`shared_expenses.location`), and private receipt/ticket photo upload (`Supabase Storage` `receipts` bucket with per-group RLS + signed URLs) on new and existing shared expenses
- [x] Security hardening for database trigger functions (`search_path` + revoked `EXECUTE`)

---

## Phase 4+: Future Ideas

- Categories & monthly spending insights
- Optional link between shared payments/settlements and personal Accounts/Wallets
- Optional receipt OCR / itemized ticket scanning & offline queueing
