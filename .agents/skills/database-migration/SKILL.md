---
name: database-migration
description: >-
  Step-by-step workflow for safely adding PostgreSQL tables, columns, and
  mandatory Row-Level Security (RLS) policies in Supabase migrations.
---

# Database Migration Workflow

Follow this procedure whenever adding or modifying database tables in this project.

## Steps

1. **Pick the next migration number** in `supabase/migrations/` using 4-digit zero-padded prefixes (e.g., `0002_create_accounts.sql`).
2. **Enforce Financial & Time Standards**:
   - Monetary values: use `BIGINT` (minor units/cents) or `NUMERIC(12, 2)` + `currency CHAR(3) NOT NULL DEFAULT 'USD'`. Never use `FLOAT`/`DOUBLE PRECISION`.
   - Timestamps: always use `TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
   - Ownership: link user-owned rows via `user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE`.
3. **Enable Row-Level Security & Explicit Grants (Mandatory)**:
   ```sql
   ALTER TABLE public.<table_name> ENABLE ROW LEVEL SECURITY;
   REVOKE ALL ON TABLE public.<table_name> FROM anon;
   GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.<table_name> TO authenticated;
   ```
4. **Define Explicit Least-Privilege Policies**:
   - Add separate, clear `CREATE POLICY` statements for `SELECT`, `INSERT`, `UPDATE`, and `DELETE` checking `auth.uid() = user_id` (or household membership when shared budgets are added).
5. **Add Indexes** on `user_id` and frequent filter/sort columns (e.g., `(user_id, occurred_at DESC)`).
6. **Document & Verify**:
   - Update `docs/setup.md` if manual steps are needed.
   - Update TypeScript types in `src/lib/supabase/` to match the new schema.
   - Run `npm run typecheck && npm run lint && npm run build`.
