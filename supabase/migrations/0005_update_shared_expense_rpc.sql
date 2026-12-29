-- Phase 2C Migration: Atomic Shared Expense + Splits Update RPC
-- Run this script in your Supabase SQL Editor after 0004_direct_ious.sql.

create or replace function public.update_shared_expense_with_splits(
  target_group_id uuid,
  target_expense_id uuid,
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
    notes = clean_notes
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

revoke all on function public.update_shared_expense_with_splits(uuid, uuid, text, bigint, uuid, text, date, text, jsonb) from public, anon;
grant execute on function public.update_shared_expense_with_splits(uuid, uuid, text, bigint, uuid, text, date, text, jsonb) to authenticated;
