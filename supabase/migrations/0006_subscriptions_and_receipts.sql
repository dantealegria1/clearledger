-- Phase 3 Migration: Subscriptions Calendar, Expense Location & Private Receipt Storage,
-- plus Security Advisor Hardening for Trigger Functions.
-- Run after 0005_update_shared_expense_rpc.sql.

-- ============================================================================
-- 1. Security Hardening (Supabase Advisors 0011 & 0028)
-- ============================================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.handle_new_profile_workspace() from public, anon, authenticated;
revoke all on function public.claim_invited_group_memberships() from public, anon, authenticated;

-- ============================================================================
-- 2. Expense Location & Private Receipt Path Columns + Updated Atomic RPCs
-- ============================================================================
alter table public.shared_expenses
  add column if not exists location text;

alter table public.shared_expenses
  add column if not exists receipt_path text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'shared_expenses_location_length_check'
      and conrelid = 'public.shared_expenses'::regclass
  ) then
    alter table public.shared_expenses
      add constraint shared_expenses_location_length_check
      check (location is null or char_length(trim(location)) <= 140);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'shared_expenses_receipt_path_length_check'
      and conrelid = 'public.shared_expenses'::regclass
  ) then
    alter table public.shared_expenses
      add constraint shared_expenses_receipt_path_length_check
      check (receipt_path is null or char_length(trim(receipt_path)) <= 300);
  end if;
end;
$$;

-- Drop old overloaded signatures before creating updated versions
drop function if exists public.create_shared_expense_with_splits(
  uuid, text, bigint, uuid, text, date, text, jsonb
);

create or replace function public.create_shared_expense_with_splits(
  target_group_id uuid,
  expense_description text,
  target_amount_minor bigint,
  target_paid_by_member_id uuid,
  target_split_type text,
  target_expense_date date,
  target_notes text,
  target_splits jsonb,
  target_location text default null,
  target_receipt_path text default null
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
  clean_location text := nullif(trim(coalesce(target_location, '')), '');
  clean_receipt_path text := nullif(trim(coalesce(target_receipt_path, '')), '');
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

  if clean_location is not null and char_length(clean_location) > 140 then
    raise exception 'Location must be 140 characters or fewer';
  end if;

  if clean_receipt_path is not null and left(clean_receipt_path, 37) <> (target_group_id::text || '/') then
    raise exception 'Receipt path must belong to this group';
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
    location,
    receipt_path,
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
    clean_location,
    clean_receipt_path,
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

drop function if exists public.update_shared_expense_with_splits(
  uuid, uuid, text, bigint, uuid, text, date, text, jsonb
);

create or replace function public.update_shared_expense_with_splits(
  target_group_id uuid,
  target_expense_id uuid,
  expense_description text,
  target_amount_minor bigint,
  target_paid_by_member_id uuid,
  target_split_type text,
  target_expense_date date,
  target_notes text,
  target_splits jsonb,
  target_location text default null,
  target_receipt_path text default null,
  clear_receipt boolean default false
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
  clean_location text := nullif(trim(coalesce(target_location, '')), '');
  clean_receipt_path text := nullif(trim(coalesce(target_receipt_path, '')), '');
  split_sum bigint;
  split_count int;
  invalid_members int;
begin
  if caller_id is null or not public.is_group_member(target_group_id) then
    raise exception 'Not authorized to edit expenses in this group';
  end if;

  if not exists (
    select 1
    from public.shared_expenses e
    where e.id = target_expense_id
      and e.group_id = target_group_id
  ) then
    raise exception 'Expense not found in this group';
  end if;

  if char_length(clean_desc) < 1 or char_length(clean_desc) > 140 then
    raise exception 'Expense description must be between 1 and 140 characters';
  end if;

  if clean_location is not null and char_length(clean_location) > 140 then
    raise exception 'Location must be 140 characters or fewer';
  end if;

  if clean_receipt_path is not null and left(clean_receipt_path, 37) <> (target_group_id::text || '/') then
    raise exception 'Receipt path must belong to this group';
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

  update public.shared_expenses
  set
    description = clean_desc,
    amount_minor = target_amount_minor,
    paid_by_member_id = target_paid_by_member_id,
    split_type = target_split_type,
    expense_date = coalesce(target_expense_date, expense_date),
    notes = clean_notes,
    location = clean_location,
    receipt_path = case
      when clear_receipt then null
      when clean_receipt_path is not null then clean_receipt_path
      else receipt_path
    end
  where id = target_expense_id
    and group_id = target_group_id;

  delete from public.shared_expense_splits
  where expense_id = target_expense_id;

  insert into public.shared_expense_splits (expense_id, member_id, owed_minor)
  select
    target_expense_id,
    (s ->> 'member_id')::uuid,
    (s ->> 'owed_minor')::bigint
  from jsonb_array_elements(target_splits) as s;

  return target_expense_id;
end;
$$;

revoke all on function public.create_shared_expense_with_splits(
  uuid, text, bigint, uuid, text, date, text, jsonb, text, text
) from public, anon;
grant execute on function public.create_shared_expense_with_splits(
  uuid, text, bigint, uuid, text, date, text, jsonb, text, text
) to authenticated;

revoke all on function public.update_shared_expense_with_splits(
  uuid, uuid, text, bigint, uuid, text, date, text, jsonb, text, text, boolean
) from public, anon;
grant execute on function public.update_shared_expense_with_splits(
  uuid, uuid, text, bigint, uuid, text, date, text, jsonb, text, text, boolean
) to authenticated;

-- ============================================================================
-- 3. Private Storage Bucket for Receipts / Tickets + Per-Group Storage RLS
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'receipts',
  'receipts',
  false,
  5242880,
  array[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/heic',
    'image/heif',
    'application/pdf'
  ]
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Group members can view receipts" on storage.objects;
create policy "Group members can view receipts"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and public.is_group_member(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "Group members can upload receipts" on storage.objects;
create policy "Group members can upload receipts"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and public.is_group_member(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "Group members can update receipts" on storage.objects;
create policy "Group members can update receipts"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and public.is_group_member(((storage.foldername(name))[1])::uuid)
  )
  with check (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and public.is_group_member(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "Group members can delete receipts" on storage.objects;
create policy "Group members can delete receipts"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and public.is_group_member(((storage.foldername(name))[1])::uuid)
  );

-- ============================================================================
-- 4. Subscriptions & Recurring Bills Table
-- ============================================================================
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  group_id uuid references public.groups (id) on delete set null,
  name text not null check (char_length(trim(name)) between 1 and 80),
  amount_minor bigint not null check (amount_minor > 0),
  currency char(3) not null default 'USD',
  cadence text not null default 'monthly' check (cadence in ('weekly', 'monthly', 'yearly')),
  billing_day smallint not null check (billing_day between 1 and 31),
  billing_month smallint check (billing_month is null or billing_month between 1 and 12),
  badge_text text not null default 'S' check (char_length(trim(badge_text)) between 1 and 3),
  badge_color text not null default 'emerald' check (
    badge_color in ('emerald', 'sky', 'amber', 'rose', 'violet', 'orange', 'teal', 'slate')
  ),
  notes text check (notes is null or char_length(trim(notes)) <= 240),
  is_active boolean not null default true,
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint subscriptions_weekly_day_check check (
    cadence <> 'weekly' or billing_day between 1 and 7
  ),
  constraint subscriptions_yearly_month_check check (
    cadence <> 'yearly' or billing_month is not null
  )
);

create index if not exists subscriptions_workspace_active_idx
  on public.subscriptions (workspace_id, is_active, billing_day);

create index if not exists subscriptions_group_id_idx
  on public.subscriptions (group_id)
  where group_id is not null;

drop trigger if exists subscriptions_set_updated_at on public.subscriptions;
create trigger subscriptions_set_updated_at
  before update on public.subscriptions
  for each row
  execute function public.set_updated_at();

alter table public.subscriptions enable row level security;
revoke all on table public.subscriptions from anon;
grant select, insert, update, delete on table public.subscriptions to authenticated;

drop policy if exists "Workspace members can view subscriptions" on public.subscriptions;
create policy "Workspace members can view subscriptions"
  on public.subscriptions
  for select
  to authenticated
  using (public.is_workspace_member(workspace_id));

drop policy if exists "Workspace editors can create subscriptions" on public.subscriptions;
create policy "Workspace editors can create subscriptions"
  on public.subscriptions
  for insert
  to authenticated
  with check (
    public.can_edit_workspace(workspace_id)
    and (select auth.uid()) = created_by
    and (group_id is null or public.is_group_member(group_id))
  );

drop policy if exists "Workspace editors can update subscriptions" on public.subscriptions;
create policy "Workspace editors can update subscriptions"
  on public.subscriptions
  for update
  to authenticated
  using (public.can_edit_workspace(workspace_id))
  with check (
    public.can_edit_workspace(workspace_id)
    and (group_id is null or public.is_group_member(group_id))
  );

drop policy if exists "Workspace editors can delete subscriptions" on public.subscriptions;
create policy "Workspace editors can delete subscriptions"
  on public.subscriptions
  for delete
  to authenticated
  using (public.can_edit_workspace(workspace_id));
