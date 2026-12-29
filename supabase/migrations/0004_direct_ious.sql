-- Phase 2C Migration: Direct 1-on-1 Friend IOUs on the Unified Group Ledger
-- Run this script in your Supabase SQL Editor after 0003_groups_and_shared_expenses.sql.

-- ============================================================================
-- 1. Distinguish Multi-Person Groups vs Direct 1-on-1 Friend Ledgers
-- ============================================================================
alter table public.groups
  add column if not exists kind text not null default 'group';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'groups_kind_check'
      and conrelid = 'public.groups'::regclass
  ) then
    alter table public.groups
      add constraint groups_kind_check check (kind in ('group', 'direct'));
  end if;
end;
$$;

create index if not exists groups_kind_archived_idx
  on public.groups (kind, is_archived, updated_at desc);

-- ============================================================================
-- 2. Atomic RPC: Create or Reuse a Direct 1-on-1 Friend Ledger
-- ============================================================================
create or replace function public.create_or_get_direct_ledger(
  friend_name text,
  friend_email text default null,
  ledger_currency char(3) default 'MXN'
)
returns table (
  group_id uuid,
  my_member_id uuid,
  friend_member_id uuid
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  caller_name text;
  caller_email text;
  clean_friend_name text := trim(coalesce(friend_name, ''));
  clean_friend_email text := nullif(lower(trim(coalesce(friend_email, ''))), '');
  clean_currency char(3) := upper(coalesce(nullif(trim(coalesce(ledger_currency, '')), ''), 'MXN'));
  matched_user_id uuid;
  matched_display_name text;
  final_friend_name text;
  existing_group_id uuid;
  existing_my_member_id uuid;
  existing_friend_member_id uuid;
  new_group_id uuid;
  new_my_member_id uuid;
  new_friend_member_id uuid;
begin
  if caller_id is null then
    raise exception 'Authentication required';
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

  if clean_friend_email is not null then
    if caller_email is not null and clean_friend_email = caller_email then
      raise exception 'You cannot create a 1-on-1 IOU with yourself';
    end if;

    select p.id, nullif(trim(p.display_name), '')
    into matched_user_id, matched_display_name
    from public.profiles p
    where lower(p.email) = clean_friend_email
    limit 1;
  end if;

  final_friend_name := coalesce(nullif(clean_friend_name, ''), matched_display_name);
  if final_friend_name is null or char_length(final_friend_name) < 1 or char_length(final_friend_name) > 80 then
    raise exception 'Friend name must be between 1 and 80 characters';
  end if;

  -- Check if an active direct ledger already exists between caller and this friend in the same currency
  select g.id, me.id, other_m.id
  into existing_group_id, existing_my_member_id, existing_friend_member_id
  from public.groups g
  join public.group_members me
    on me.group_id = g.id
   and me.user_id = caller_id
  join public.group_members other_m
    on other_m.group_id = g.id
   and other_m.id <> me.id
  where g.kind = 'direct'
    and g.is_archived = false
    and upper(trim(g.currency)) = trim(clean_currency)
    and (
      (matched_user_id is not null and other_m.user_id = matched_user_id)
      or (clean_friend_email is not null and lower(other_m.invited_email) = clean_friend_email)
      or (
        matched_user_id is null
        and clean_friend_email is null
        and other_m.user_id is null
        and other_m.invited_email is null
        and lower(trim(other_m.display_name)) = lower(final_friend_name)
      )
    )
  order by g.created_at asc
  limit 1;

  if existing_group_id is not null then
    return query select existing_group_id, existing_my_member_id, existing_friend_member_id;
    return;
  end if;

  -- Otherwise create a new direct 1-on-1 ledger atomically
  insert into public.groups (name, description, currency, kind, created_by)
  values (final_friend_name, 'Direct 1-on-1 ledger', clean_currency, 'direct', caller_id)
  returning id into new_group_id;

  insert into public.group_members (group_id, user_id, display_name, invited_email, role)
  values (new_group_id, caller_id, caller_name, caller_email, 'owner')
  returning id into new_my_member_id;

  insert into public.group_members (group_id, user_id, display_name, invited_email, role)
  values (new_group_id, matched_user_id, final_friend_name, clean_friend_email, 'member')
  returning id into new_friend_member_id;

  return query select new_group_id, new_my_member_id, new_friend_member_id;
end;
$$;

revoke all on function public.create_or_get_direct_ledger(text, text, char) from public, anon;
grant execute on function public.create_or_get_direct_ledger(text, text, char) to authenticated;
