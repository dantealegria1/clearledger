# ADR-0003: Hosting & Deployment Platform

- **Status:** Accepted
- **Date:** 2026-12-24
- **Phase:** Phase 1 — Technical & Infrastructure Foundation

## Context

Progressive Web Apps require **HTTPS** in production to register service workers and allow installation on iOS, Android, and desktop browsers. Hosting must be free for Phase 1 and easy to operate with Git-based workflows.

## Decision

Deploy to **Vercel (Hobby Free Tier)** connected directly to the project's Git repository.

## Alternatives Considered

1. **Cloudflare Pages / Workers:** Generous bandwidth, but Next.js App Router compatibility occasionally requires adapter workarounds.
2. **Netlify:** Good free tier, though Vercel provides first-party support for Next.js features (App Router, Server Actions, Middleware/Proxy).

## Consequences

- **Positive:** Zero-configuration Next.js builds, automatic SSL/HTTPS certificates, instant preview deployments per pull request, and clean environment variable management.
- **Negative:** Vercel Hobby tier is limited to non-commercial personal use; commercializing the product later requires upgrading to Vercel Pro or moving to a self-hosted Node/Docker container (supported via Next.js `output: "standalone"`).
