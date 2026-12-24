# ADR-0005: AI Agent Governance (`AGENTS.md` & Project Skills)

- **Status:** Accepted
- **Date:** 2026-12-24
- **Phase:** Phase 1 — Technical & Infrastructure Foundation

## Context

Multiple AI coding agents (Antigravity, Cursor, Codex, Claude Code, etc.) and human developers may collaborate on this repository over time. Without explicit shared rules, agents can drift in architecture, break RLS security, introduce floating-point money bugs, or forget to update documentation.

## Decision

1. Maintain a root [`AGENTS.md`](../../AGENTS.md) file as the canonical, automatically discovered set of mandatory rules for all AI agents working in this repository.
2. Store optional on-demand, task-specific agent workflows under `.agents/skills/<skill-name>/SKILL.md` (following the standard Antigravity / open Agent Skills format).
3. Require agents to update `docs/` and create an ADR under `docs/adr/` whenever making or changing an architectural decision.

## Alternatives Considered

1. **A standalone `skills.md` file:** Human-readable, but not automatically loaded by most AI coding agents unless explicitly referenced. Using `AGENTS.md` (and `.agents/skills/`) ensures automatic discovery while staying fully readable for humans.

## Consequences

- **Positive:** Consistent code style, security invariants (RLS, no floating-point currency), PWA safety rules, and living documentation across every session and agent.
- **Negative:** `AGENTS.md` must be kept concise and up to date so it stays well within agent context budgets.
