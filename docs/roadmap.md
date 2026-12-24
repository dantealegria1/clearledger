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

## Phase 2+: Product & Budgeting Features (Upcoming)

Features will be defined and scoped in future sessions. Anticipated building blocks this foundation is prepared to support:

- Accounts & wallets (checking, savings, credit cards, cash)
- Income & expense transactions with exact currency precision
- Categories, monthly budgets, and spending limits
- Shared budgets / households (multi-user collaborative access via RLS)
- Recurring transactions, reports, and visual dashboards
- Optional offline transaction queueing & background sync
