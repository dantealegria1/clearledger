-- Phase 2A Migration: Workspaces, Workspace Memberships, and Accounts
-- Run this script in your Supabase SQL Editor after 0001_initial_profiles.sql.

-- ============================================================================
-- 1. Workspaces (Personal now, shared-budget ready later)
-- ============================================================================
create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 80),
  currency char(3) not null default 'USD',
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists workspaces_set_updated_at on public.workspaces;
create trigger workspaces_set_updated_at
  before update on public.workspaces
  for each row
  execute function public.set_updated_at();

-- ============================================================================
-- 2. Workspace Memberships
-- ============================================================================
create table if not exists public.workspace_members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'editor', 'viewer')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create index if not exists workspace_members_user_id_idx
  on public.workspace_members (user_id, workspace_id);

-- ============================================================================
-- 3. RLS Helper Functions (SECURITY DEFINER to avoid recursive RLS lookups)
-- ============================================================================
create or replace function public.is_workspace_member(target_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = target_workspace_id
      and wm.user_id = auth.uid()
  );
$$;

create or replace function public.can_edit_workspace(target_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = target_workspace_id
      and wm.user_id = auth.uid()
      and wm.role in ('owner', 'editor')
  );
$$;

create or replace function public.is_workspace_owner(target_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = target_workspace_id
      and wm.user_id = auth.uid()
      and wm.role = 'owner'
  );
$$;

revoke all on function public.is_workspace_member(uuid) from public, anon;
revoke all on function public.can_edit_workspace(uuid) from public, anon;
revoke all on function public.is_workspace_owner(uuid) from public, anon;
grant execute on function public.is_workspace_member(uuid) to authenticated;
grant execute on function public.can_edit_workspace(uuid) to authenticated;
grant execute on function public.is_workspace_owner(uuid) to authenticated;

-- ============================================================================
-- 4. RLS & Explicit Grants for Workspaces and Workspace Members
-- ============================================================================
alter table public.workspaces enable row level security;
revoke all on table public.workspaces from anon;
grant select, insert, update, delete on table public.workspaces to authenticated;

drop policy if exists "Members can view workspaces" on public.workspaces;
create policy "Members can view workspaces"
  on public.workspaces
  for select
  using (public.is_workspace_member(id));

drop policy if exists "Authenticated users can create workspaces" on public.workspaces;
create policy "Authenticated users can create workspaces"
  on public.workspaces
  for insert
  with check (auth.uid() = created_by);

drop policy if exists "Owners can update workspaces" on public.workspaces;
create policy "Owners can update workspaces"
  on public.workspaces
  for update
  using (public.is_workspace_owner(id))
  with check (public.is_workspace_owner(id));

drop policy if exists "Owners can delete workspaces" on public.workspaces;
create policy "Owners can delete workspaces"
  on public.workspaces
  for delete
  using (public.is_workspace_owner(id));

alter table public.workspace_members enable row level security;
revoke all on table public.workspace_members from anon;
grant select, insert, update, delete on table public.workspace_members to authenticated;

drop policy if exists "Members can view workspace memberships" on public.workspace_members;
create policy "Members can view workspace memberships"
  on public.workspace_members
  for select
  using (public.is_workspace_member(workspace_id));

drop policy if exists "Owners can add workspace members" on public.workspace_members;
create policy "Owners can add workspace members"
  on public.workspace_members
  for insert
  with check (
    public.is_workspace_owner(workspace_id)
    or (
      auth.uid() = user_id
      and role = 'owner'
      and exists (
        select 1
        from public.workspaces w
        where w.id = workspace_id
          and w.created_by = auth.uid()
      )
    )
  );

drop policy if exists "Owners can update workspace members" on public.workspace_members;
create policy "Owners can update workspace members"
  on public.workspace_members
  for update
  using (public.is_workspace_owner(workspace_id))
  with check (public.is_workspace_owner(workspace_id));

drop policy if exists "Owners can remove members or users can leave" on public.workspace_members;
create policy "Owners can remove members or users can leave"
  on public.workspace_members
  for delete
  using (public.is_workspace_owner(workspace_id) or auth.uid() = user_id);

-- ============================================================================
-- 5. Accounts & Wallets (Exact BIGINT Minor Units)
-- ============================================================================
create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  type text not null check (type in ('cash', 'checking', 'savings', 'credit', 'investment')),
  initial_balance_minor bigint not null default 0,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists accounts_workspace_archived_idx
  on public.accounts (workspace_id, is_archived, created_at);

drop trigger if exists accounts_set_updated_at on public.accounts;
create trigger accounts_set_updated_at
  before update on public.accounts
  for each row
  execute function public.set_updated_at();

alter table public.accounts enable row level security;
revoke all on table public.accounts from anon;
grant select, insert, update, delete on table public.accounts to authenticated;

drop policy if exists "Members can view workspace accounts" on public.accounts;
create policy "Members can view workspace accounts"
  on public.accounts
  for select
  using (public.is_workspace_member(workspace_id));

drop policy if exists "Editors can create workspace accounts" on public.accounts;
create policy "Editors can create workspace accounts"
  on public.accounts
  for insert
  with check (public.can_edit_workspace(workspace_id));

drop policy if exists "Editors can update workspace accounts" on public.accounts;
create policy "Editors can update workspace accounts"
  on public.accounts
  for update
  using (public.can_edit_workspace(workspace_id))
  with check (public.can_edit_workspace(workspace_id));

drop policy if exists "Editors can delete workspace accounts" on public.accounts;
create policy "Editors can delete workspace accounts"
  on public.accounts
  for delete
  using (public.can_edit_workspace(workspace_id));

-- ============================================================================
-- 6. Auto-Provision Default "Personal" Workspace + Idempotent Backfill
-- ============================================================================
create or replace function public.handle_new_profile_workspace()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_workspace_id uuid;
begin
  if not exists (
    select 1
    from public.workspace_members wm
    where wm.user_id = new.id
  ) then
    insert into public.workspaces (name, currency, created_by)
    values ('Personal', coalesce(nullif(trim(new.default_currency), ''), 'USD'), new.id)
    returning id into new_workspace_id;

    insert into public.workspace_members (workspace_id, user_id, role)
    values (new_workspace_id, new.id, 'owner')
    on conflict (workspace_id, user_id) do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists on_profile_created_workspace on public.profiles;
create trigger on_profile_created_workspace
  after insert on public.profiles
  for each row
  execute function public.handle_new_profile_workspace();

-- Backfill a Personal workspace for any existing user without one
do $$
declare
  rec record;
  new_workspace_id uuid;
begin
  for rec in
    select p.id, p.default_currency
    from public.profiles p
    where not exists (
      select 1
      from public.workspace_members wm
      where wm.user_id = p.id
    )
  loop
    insert into public.workspaces (name, currency, created_by)
    values ('Personal', coalesce(nullif(trim(rec.default_currency), ''), 'USD'), rec.id)
    returning id into new_workspace_id;

    insert into public.workspace_members (workspace_id, user_id, role)
    values (new_workspace_id, rec.id, 'owner')
    on conflict (workspace_id, user_id) do nothing;
  end loop;
end;
$$;
