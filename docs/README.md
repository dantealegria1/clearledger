# Project Documentation

This folder captures all technical, infrastructure, and architectural decisions for the **Budget App** project. Every major technical choice is documented here so both human contributors and AI agents share a single source of truth.

## Contents

| Document | Purpose |
| :--- | :--- |
| [Architecture Overview](./architecture.md) | System topology, auth flow, PWA architecture, multi-user data isolation, and free-tier constraints. |
| [Setup & Deployment Runbook](./setup.md) | Step-by-step guide to configure local development, Supabase (DB + Auth), and Vercel hosting. |
| [Project Roadmap](./roadmap.md) | Phased delivery plan starting with Phase 1 (Technical & Infrastructure Foundation). |

## Architecture Decision Records (ADRs)

All significant technical decisions are recorded as immutable-by-default ADRs under [`docs/adr/`](./adr/). When a decision changes, create a new ADR that supersedes the previous one.

| ADR | Title | Status |
| :--- | :--- | :--- |
| [ADR-0001](./adr/0001-frontend-and-pwa-framework.md) | Frontend & PWA Framework (Next.js App Router + TypeScript + Tailwind CSS) | Accepted |
| [ADR-0002](./adr/0002-database-and-authentication.md) | Free Database & Authentication Platform (Supabase Free Tier) | Accepted |
| [ADR-0003](./adr/0003-hosting-and-deployment.md) | Hosting & Deployment Platform (Vercel Hobby Free Tier) | Accepted |
| [ADR-0004](./adr/0004-multi-user-security-and-rls.md) | Multi-User Security Model (SSR Auth + PostgreSQL Row-Level Security) | Accepted |
| [ADR-0005](./adr/0005-agent-governance.md) | AI Agent Governance (`AGENTS.md` & Project Skills) | Accepted |
| [ADR-0006](./adr/0006-workspace-data-model-and-money-representation.md) | Workspace Data Model & Exact Integer Money (`BIGINT` Minor Units) | Accepted |
| [ADR-0007](./adr/0007-shared-expenses-and-group-ledger.md) | Shared Expenses, Group Ledger & Debt Simplification | Accepted |
| [ADR-0008](./adr/0008-flexible-splits-and-direct-ious.md) | Flexible Split Modes & Direct 1-on-1 IOUs | Accepted |
| [ADR-0009](./adr/0009-subscriptions-calendar-and-receipt-storage.md) | Subscriptions Calendar & Private Receipt Storage | Accepted |
