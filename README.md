# ClearLedger

A multi-user **Progressive Web App (PWA)** for splitting shared expenses, tracking who owes whom, and managing group and personal balances on a zero-cost infrastructure stack.

> **Current Phase:** Phase 2B — Splitwise-Style Groups, Shared Expenses, Balances & Settlements.

---

## Tech Stack

- **Frontend & PWA:** [Next.js](https://nextjs.org/) (App Router), React, TypeScript (strict), Tailwind CSS
- **Database & Auth:** [Supabase](https://supabase.com/) (Free Tier — PostgreSQL + built-in Auth + Row-Level Security)
- **Hosting:** [Vercel](https://vercel.com/) (Hobby Free Tier with automatic HTTPS for PWA support)

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env.local
# Fill in NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

# 3. Run the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

For full Supabase database setup, RLS migration instructions, and Vercel deployment steps, see **[`docs/setup.md`](./docs/setup.md)**.

---

## Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the local Next.js development server |
| `npm run build` | Build the production bundle |
| `npm run start` | Run the production server locally |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm run lint` | Run ESLint across the codebase |
| `npm test` | Run unit tests for money, split math, subscriptions calendar, and summaries |

---

## Project Structure

```text
.
├── AGENTS.md                        # Mandatory rules for all AI coding agents
├── .agents/skills/                  # On-demand procedural skills for AI agents
├── docs/                            # Architecture docs, setup runbook, roadmap & ADRs
│   ├── README.md
│   ├── architecture.md
│   ├── setup.md
│   ├── roadmap.md
│   └── adr/                         # Architecture Decision Records
├── public/
│   ├── icons/                       # PWA app icons
│   └── sw.js                        # Service Worker (offline shell only; never caches private data)
├── src/
│   ├── app/                         # Next.js App Router pages, routes, and PWA manifest
│   ├── components/                  # Shared UI & PWA components
│   ├── lib/supabase/                # Browser, Server, and Proxy Supabase clients
│   └── proxy.ts                     # Next.js 16 request proxy (session refresh & route protection)
└── supabase/
    └── migrations/                  # Versioned PostgreSQL migrations & RLS policies
```

---

## Documentation & Agent Rules

- **Documentation Index:** [`docs/README.md`](./docs/README.md)
- **Architecture Overview:** [`docs/architecture.md`](./docs/architecture.md)
- **Setup & Deployment:** [`docs/setup.md`](./docs/setup.md)
- **Roadmap:** [`docs/roadmap.md`](./docs/roadmap.md)
- **AI Agent Guidelines:** [`AGENTS.md`](./AGENTS.md)
