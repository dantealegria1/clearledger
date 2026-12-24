# ADR-0001: Frontend & PWA Framework

- **Status:** Accepted
- **Date:** 2026-12-24
- **Phase:** Phase 1 — Technical & Infrastructure Foundation

## Context

The Budget App must work seamlessly on both mobile devices and desktop browsers as an installable Progressive Web App (PWA). We also need secure server-side session handling for multi-user login and a fast developer workflow for upcoming budgeting features.

## Decision

Use **Next.js (App Router)** with **TypeScript (strict mode)** and **Tailwind CSS**, paired with native Next.js Web App Manifest (`src/app/manifest.ts`) and a lightweight, hand-audited Service Worker (`public/sw.js`).

## Alternatives Considered

1. **Vite + React (SPA):** Simpler client bundle, but requires managing client-only auth redirects and an extra backend layer if server-side logic or webhooks are needed later.
2. **SvelteKit:** Fast and clean, but smaller ecosystem of drop-in financial UI/charting libraries and Supabase SSR examples compared to React/Next.js.
3. **Heavy PWA build plugins (`next-pwa`):** Historically fragile across Next.js App Router & Turbopack upgrades; a minimal, explicit service worker is safer and gives full control over never caching authenticated financial data.

## Consequences

- **Positive:** Single codebase for UI, auth callbacks, Server Actions, and API routes; strong TypeScript safety; mobile-first styling with Tailwind; zero-config Vercel deployment.
- **Negative:** Requires discipline distinguishing Server Components vs Client Components (`"use client"`) and keeping the service worker cache rules strict so private user data is never cached unintentionally.
