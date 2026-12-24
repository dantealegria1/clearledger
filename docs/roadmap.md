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

### Milestone 2B — Categories & Transactions (Next)
- [ ] Starter & custom categories (`income` / `expense`)
- [ ] Income, expense, and account-to-account transfer logging
- [ ] Live computed account balances, transaction history, search, and filters

### Milestone 2C — Monthly Category Budgets & Summaries (Following)
- [ ] Monthly spending limits per category with progress bars and overspending alerts
- [ ] Monthly cashflow and category breakdown on `/dashboard`

---

## Phase 3+: Advanced & Collaborative Features (Future)

- Shared budgets / household member invitations (reusing `workspace_members` RLS)
- Recurring transactions & bills
- Optional offline transaction queueing & background sync
