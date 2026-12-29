-- Phase 2B Migration: Groups, Unified Participants, Shared Expenses, Splits & Settlements
-- Run this script in your Supabase SQL Editor after 0002_workspaces_and_accounts.sql.

-- ============================================================================
-- 1. Groups
-- ============================================================================
create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 80),
  description text check (description is null or char_length(trim(description)) <= 240),
  currency char(3) not null default 'MXN',
  created_by uuid not null references auth.users (id) on delete cascade,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists groups_set_updated_at on public.groups;
create trigger groups_set_updated_at
  before update on public.groups
  for each row
  execute function public.set_updated_at();

-- ============================================================================
-- 2. Group Members (Registered ClearLedger users + non-registered friends)
-- ============================================================================
create table if not exists public.group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  display_name text not null check (char_length(trim(display_name)) between 1 and 80),
  invited_email text,
  role text not null default 'member' check (role in ('owner', 'member')),
  created_at timestamptz not null default now()
);

create unique index if not exists group_members_group_user_uidx
  on public.group_members (group_id, user_id)
  where user_id is not null;

create unique index if not exists group_members_group_email_uidx
  on public.group_members (group_id, lower(invited_email))
  where invited_email is not null;

create index if not exists group_members_user_id_idx
  on public.group_members (user_id)
  where user_id is not null;

create index if not exists group_members_group_created_idx
  on public.group_members (group_id, created_at);

create index if not exists group_members_pending_email_idx
  on public.group_members (lower(invited_email))
  where invited_email is not null and user_id is null;

-- ============================================================================
-- 3. Shared Expenses (Exact BIGINT Minor Units)
-- ============================================================================
create table if not exists public.shared_expenses (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  description text not null check (char_length(trim(description)) between 1 and 140),
  amount_minor bigint not null check (amount_minor > 0),
  paid_by_member_id uuid not null references public.group_members (id) on delete restrict,
  split_type text not null default 'equal' check (split_type in ('equal', 'exact', 'shares', 'percentage')),
  expense_date date not null default current_date,
  notes text check (notes is null or char_length(trim(notes)) <= 400),
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists shared_expenses_group_date_idx
  on public.shared_expenses (group_id, expense_date desc, created_at desc);

drop trigger if exists shared_expenses_set_updated_at on public.shared_expenses;
create trigger shared_expenses_set_updated_at
  before update on public.shared_expenses
  for each row
  execute function public.set_updated_at();

-- ============================================================================
-- 4. Shared Expense Splits (Explicit owed_minor per participant)
-- ============================================================================
create table if not exists public.shared_expense_splits (
  id uuid primary key default gen_random_uuid(),
  expense_id uuid not null references public.shared_expenses (id) on delete cascade,
  member_id uuid not null references public.group_members (id) on delete restrict,
  owed_minor bigint not null check (owed_minor >= 0),
  unique (expense_id, member_id)
);

create index if not exists shared_expense_splits_expense_idx
  on public.shared_expense_splits (expense_id);

create index if not exists shared_expense_splits_member_idx
  on public.shared_expense_splits (member_id);

-- ============================================================================
-- 5. Settlements (Payments between two members in a group)
-- ============================================================================
create table if not exists public.settlements (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  from_member_id uuid not null references public.group_members (id) on delete restrict,
  to_member_id uuid not null references public.group_members (id) on delete restrict,
  amount_minor bigint not null check (amount_minor > 0),
  settled_at date not null default current_date,
  notes text check (notes is null or char_length(trim(notes)) <= 240),
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (from_member_id <> to_member_id)
);

create index if not exists settlements_group_date_idx
  on public.settlements (group_id, settled_at desc, created_at desc);

-- ============================================================================
-- 6. RLS Helper Functions
-- ============================================================================
create or replace function public.is_group_member(target_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.group_members gm
    where gm.group_id = target_group_id
      and gm.user_id = auth.uid()
  );
$$;

create or replace function public.is_group_owner(target_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.group_members gm
    where gm.group_id = target_group_id
      and gm.user_id = auth.uid()
      and gm.role = 'owner'
  );
$$;

revoke all on function public.is_group_member(uuid) from public, anon;
revoke all on function public.is_group_owner(uuid) from public, anon;
grant execute on function public.is_group_member(uuid) to authenticated;
grant execute on function public.is_group_owner(uuid) to authenticated;

-- ============================================================================
-- 7. Row-Level Security & Explicit Grants (All 5 Tables)
-- ============================================================================
alter table public.groups enable row level security;
revoke all on table public.groups from anon;
grant select, insert, update, delete on table public.groups to authenticated;

drop policy if exists "Group members can view groups" on public.groups;
create policy "Group members can view groups"
  on public.groups
  for select
  using (public.is_group_member(id));

drop policy if exists "Authenticated users can create groups" on public.groups;
create policy "Authenticated users can create groups"
  on public.groups
  for insert
  with check (auth.uid() = created_by);

drop policy if exists "Group members can update groups" on public.groups;
create policy "Group members can update groups"
  on public.groups
  for update
  using (public.is_group_member(id))
  with check (public.is_group_member(id));

drop policy if exists "Group owners can delete groups" on public.groups;
create policy "Group owners can delete groups"
  on public.groups
  for delete
  using (public.is_group_owner(id));

alter table public.group_members enable row level security;
revoke all on table public.group_members from anon;
grant select, insert, update, delete on table public.group_members to authenticated;

drop policy if exists "Group members can view participants" on public.group_members;
create policy "Group members can view participants"
  on public.group_members
  for select
  using (public.is_group_member(group_id));

drop policy if exists "Group members can add participants" on public.group_members;
create policy "Group members can add participants"
  on public.group_members
  for insert
  with check (
    public.is_group_member(group_id)
    or (
      auth.uid() = user_id
      and role = 'owner'
      and exists (
        select 1
        from public.groups g
        where g.id = group_id
          and g.created_by = auth.uid()
      )
    )
  );

drop policy if exists "Group members can update participants" on public.group_members;
create policy "Group members can update participants"
  on public.group_members
  for update
  using (public.is_group_member(group_id))
  with check (public.is_group_member(group_id));

drop policy if exists "Owners can remove participants or users can leave" on public.group_members;
create policy "Owners can remove participants or users can leave"
  on public.group_members
  for delete
  using (public.is_group_owner(group_id) or auth.uid() = user_id);

alter table public.shared_expenses enable row level security;
revoke all on table public.shared_expenses from anon;
grant select, insert, update, delete on table public.shared_expenses to authenticated;

drop policy if exists "Group members can view shared expenses" on public.shared_expenses;
create policy "Group members can view shared expenses"
  on public.shared_expenses
  for select
  using (public.is_group_member(group_id));

drop policy if exists "Group members can insert shared expenses" on public.shared_expenses;
create policy "Group members can insert shared expenses"
  on public.shared_expenses
  for insert
  with check (
    public.is_group_member(group_id)
    and auth.uid() = created_by
  );

drop policy if exists "Group members can update shared expenses" on public.shared_expenses;
create policy "Group members can update shared expenses"
  on public.shared_expenses
  for update
  using (public.is_group_member(group_id))
  with check (public.is_group_member(group_id));

drop policy if exists "Group members can delete shared expenses" on public.shared_expenses;
create policy "Group members can delete shared expenses"
  on public.shared_expenses
  for delete
  using (public.is_group_member(group_id));

alter table public.shared_expense_splits enable row level security;
revoke all on table public.shared_expense_splits from anon;
grant select, insert, update, delete on table public.shared_expense_splits to authenticated;

drop policy if exists "Group members can view expense splits" on public.shared_expense_splits;
create policy "Group members can view expense splits"
  on public.shared_expense_splits
  for select
  using (
    exists (
      select 1
      from public.shared_expenses e
      where e.id = expense_id
        and public.is_group_member(e.group_id)
    )
  );

drop policy if exists "Group members can insert expense splits" on public.shared_expense_splits;
create policy "Group members can insert expense splits"
  on public.shared_expense_splits
  for insert
  with check (
    exists (
      select 1
      from public.shared_expenses e
      where e.id = expense_id
        and public.is_group_member(e.group_id)
    )
  );

drop policy if exists "Group members can update expense splits" on public.shared_expense_splits;
create policy "Group members can update expense splits"
  on public.shared_expense_splits
  for update
  using (
    exists (
      select 1
      from public.shared_expenses e
      where e.id = expense_id
        and public.is_group_member(e.group_id)
    )
  )
  with check (
    exists (
      select 1
      from public.shared_expenses e
      where e.id = expense_id
        and public.is_group_member(e.group_id)
    )
  );

drop policy if exists "Group members can delete expense splits" on public.shared_expense_splits;
create policy "Group members can delete expense splits"
  on public.shared_expense_splits
  for delete
  using (
    exists (
      select 1
      from public.shared_expenses e
      where e.id = expense_id
        and public.is_group_member(e.group_id)
    )
  );

alter table public.settlements enable row level security;
revoke all on table public.settlements from anon;
grant select, insert, update, delete on table public.settlements to authenticated;

drop policy if exists "Group members can view settlements" on public.settlements;
create policy "Group members can view settlements"
  on public.settlements
  for select
  using (public.is_group_member(group_id));

drop policy if exists "Group members can record settlements" on public.settlements;
create policy "Group members can record settlements"
  on public.settlements
  for insert
  with check (
    public.is_group_member(group_id)
    and auth.uid() = created_by
    and exists (
      select 1
      from public.group_members fm
      where fm.id = from_member_id
        and fm.group_id = settlements.group_id
    )
    and exists (
      select 1
      from public.group_members tm
      where tm.id = to_member_id
        and tm.group_id = settlements.group_id
    )
  );

drop policy if exists "Group members can delete settlements" on public.settlements;
create policy "Group members can delete settlements"
  on public.settlements
  for delete
  using (public.is_group_member(group_id));

-- ============================================================================
-- 8. Atomic RPCs (Group Creation, Member Linking, Atomic Expense + Splits)
-- ============================================================================

-- Create a group and add the caller as owner in one atomic transaction
create or replace function public.create_group_with_owner(
  group_name text,
  group_description text default null,
  group_currency char(3) default 'MXN'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  caller_name text;
  caller_email text;
  clean_name text := trim(coalesce(group_name, ''));
  clean_desc text := nullif(trim(coalesce(group_description, '')), '');
  clean_currency char(3) := upper(coalesce(nullif(trim(coalesce(group_currency, '')), ''), 'MXN'));
  new_group_id uuid;
begin
  if caller_id is null then
    raise exception 'Authentication required';
  end if;

  if char_length(clean_name) < 1 or char_length(clean_name) > 80 then
    raise exception 'Group name must be between 1 and 80 characters';
  end if;

  select
    coalesce(nullif(trim(p.display_name), ''), split_part(p.email, '@', 1), 'Member'),
    nullif(lower(trim(p.email)), '')
  into caller_name, caller_email
  from public.profiles p
  where p.id = caller_id;

  if caller_name is null then
    caller_name := 'Member';
  end if;

  insert into public.groups (name, description, currency, created_by)
  values (clean_name, clean_desc, clean_currency, caller_id)
  returning id into new_group_id;

  insert into public.group_members (group_id, user_id, display_name, invited_email, role)
  values (new_group_id, caller_id, caller_name, caller_email, 'owner');

  return new_group_id;
end;
$$;

-- Add a participant (existing ClearLedger user matched by email OR non-registered friend)
create or replace function public.add_group_member(
  target_group_id uuid,
  member_name text,
  member_email text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  clean_name text := trim(coalesce(member_name, ''));
  clean_email text := nullif(lower(trim(coalesce(member_email, ''))), '');
  matched_user_id uuid;
  matched_display_name text;
  final_name text;
  new_member_id uuid;
begin
  if caller_id is null or not public.is_group_member(target_group_id) then
    raise exception 'Not authorized to add members to this group';
  end if;

  if clean_email is not null then
    select p.id, nullif(trim(p.display_name), '')
    into matched_user_id, matched_display_name
    from public.profiles p
    where lower(p.email) = clean_email
    limit 1;
  end if;

  final_name := coalesce(nullif(clean_name, ''), matched_display_name);
  if final_name is null or char_length(final_name) < 1 or char_length(final_name) > 80 then
    raise exception 'Participant name must be between 1 and 80 characters';
  end if;

  if matched_user_id is not null and exists (
    select 1
    from public.group_members gm
    where gm.group_id = target_group_id
      and gm.user_id = matched_user_id
  ) then
    raise exception 'This user is already in the group';
  end if;

  if clean_email is not null and exists (
    select 1
    from public.group_members gm
    where gm.group_id = target_group_id
      and lower(gm.invited_email) = clean_email
  ) then
    raise exception 'A participant with that email is already in the group';
  end if;

  insert into public.group_members (group_id, user_id, display_name, invited_email, role)
  values (target_group_id, matched_user_id, final_name, clean_email, 'member')
  returning id into new_member_id;

  return new_member_id;
end;
$$;

-- Atomically insert a shared expense + all its splits while verifying exact sum invariant
create or replace function public.create_shared_expense_with_splits(
  target_group_id uuid,
  expense_description text,
  target_amount_minor bigint,
  target_paid_by_member_id uuid,
  target_split_type text,
  target_expense_date date,
  target_notes text,
  target_splits jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  clean_desc text := trim(coalesce(expense_description, ''));
  clean_notes text := nullif(trim(coalesce(target_notes, '')), '');
  new_expense_id uuid;
  split_sum bigint;
  split_count int;
  invalid_members int;
begin
  if caller_id is null or not public.is_group_member(target_group_id) then
    raise exception 'Not authorized to add expenses to this group';
  end if;

  if char_length(clean_desc) < 1 or char_length(clean_desc) > 140 then
    raise exception 'Expense description must be between 1 and 140 characters';
  end if;

  if target_amount_minor is null or target_amount_minor <= 0 then
    raise exception 'Expense amount must be greater than zero';
  end if;

  if target_split_type not in ('equal', 'exact', 'shares', 'percentage') then
    raise exception 'Invalid split type';
  end if;

  if not exists (
    select 1
    from public.group_members gm
    where gm.id = target_paid_by_member_id
      and gm.group_id = target_group_id
  ) then
    raise exception 'Payer must be a member of this group';
  end if;

  if target_splits is null or jsonb_typeof(target_splits) <> 'array' then
    raise exception 'Splits must be a non-empty JSON array';
  end if;

  select
    count(*),
    coalesce(sum((s ->> 'owed_minor')::bigint), 0),
    count(*) filter (
      where (s ->> 'owed_minor')::bigint < 0
         or not exists (
           select 1
           from public.group_members gm
           where gm.id = (s ->> 'member_id')::uuid
             and gm.group_id = target_group_id
         )
    )
  into split_count, split_sum, invalid_members
  from jsonb_array_elements(target_splits) as s;

  if split_count < 1 then
    raise exception 'Select at least one participant to split the expense';
  end if;

  if invalid_members > 0 then
    raise exception 'All split participants must belong to this group with non-negative amounts';
  end if;

  if split_sum <> target_amount_minor then
    raise exception 'Split amounts (%) must equal total expense amount (%)', split_sum, target_amount_minor;
  end if;

  insert into public.shared_expenses (
    group_id,
    description,
    amount_minor,
    paid_by_member_id,
    split_type,
    expense_date,
    notes,
    created_by
  )
  values (
    target_group_id,
    clean_desc,
    target_amount_minor,
    target_paid_by_member_id,
    target_split_type,
    coalesce(target_expense_date, current_date),
    clean_notes,
    caller_id
  )
  returning id into new_expense_id;

  insert into public.shared_expense_splits (expense_id, member_id, owed_minor)
  select
    new_expense_id,
    (s ->> 'member_id')::uuid,
    (s ->> 'owed_minor')::bigint
  from jsonb_array_elements(target_splits) as s;

  return new_expense_id;
end;
$$;

revoke all on function public.create_group_with_owner(text, text, char) from public, anon;
revoke all on function public.add_group_member(uuid, text, text) from public, anon;
revoke all on function public.create_shared_expense_with_splits(uuid, text, bigint, uuid, text, date, text, jsonb) from public, anon;

grant execute on function public.create_group_with_owner(text, text, char) to authenticated;
grant execute on function public.add_group_member(uuid, text, text) to authenticated;
grant execute on function public.create_shared_expense_with_splits(uuid, text, bigint, uuid, text, date, text, jsonb) to authenticated;

-- ============================================================================
-- 9. Auto-Claim Invited Group Memberships When a Friend Signs Up
-- ============================================================================
create or replace function public.claim_invited_group_memberships()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is not null and trim(new.email) <> '' then
    update public.group_members gm
    set user_id = new.id
    where gm.user_id is null
      and lower(gm.invited_email) = lower(trim(new.email))
      and not exists (
        select 1
        from public.group_members existing
        where existing.group_id = gm.group_id
          and existing.user_id = new.id
      );
  end if;

  return new;
end;
$$;

drop trigger if exists on_profile_claim_group_memberships on public.profiles;
create trigger on_profile_claim_group_memberships
  after insert on public.profiles
  for each row
  execute function public.claim_invited_group_memberships();
