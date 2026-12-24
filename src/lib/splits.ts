export interface GroupRow {
  id: string;
  name: string;
  description: string | null;
  currency: string;
  created_by: string;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface GroupMemberRow {
  id: string;
  group_id: string;
  user_id: string | null;
  display_name: string;
  invited_email: string | null;
  role: "owner" | "member";
  created_at: string;
}

export interface SharedExpenseRow {
  id: string;
  group_id: string;
  description: string;
  amount_minor: number;
  paid_by_member_id: string;
  split_type: "equal" | "exact" | "shares" | "percentage";
  expense_date: string;
  notes: string | null;
  created_by: string;
  created_at: string;
}

export interface SharedExpenseSplitRow {
  id: string;
  expense_id: string;
  member_id: string;
  owed_minor: number;
}

export interface SettlementRow {
  id: string;
  group_id: string;
  from_member_id: string;
  to_member_id: string;
  amount_minor: number;
  settled_at: string;
  notes: string | null;
  created_by: string;
  created_at: string;
}

export interface SplitAllocation {
  member_id: string;
  owed_minor: number;
}

export interface MemberBalance {
  member: GroupMemberRow;
  totalPaidMinor: number;
  totalOwedMinor: number;
  settlementsPaidMinor: number;
  settlementsReceivedMinor: number;
  /** Positive = is owed money; Negative = owes money */
  netMinor: number;
}

export interface SuggestedTransfer {
  from: GroupMemberRow;
  to: GroupMemberRow;
  amountMinor: number;
}

export interface GroupBalanceSummary {
  balances: MemberBalance[];
  balanceByMemberId: Map<string, MemberBalance>;
  transfers: SuggestedTransfer[];
  totalSpentMinor: number;
}

/**
 * Splits a positive integer minor-unit total equally across participantIds.
 * Any remainder cents are distributed deterministically (+1 minor unit to the
 * first `remainder` participants), guaranteeing sum(owed_minor) === totalMinor.
 */
export function splitEquallyMinor(
  totalMinor: number,
  participantIds: readonly string[]
): SplitAllocation[] {
  const safeTotal = Math.trunc(totalMinor);
  if (!Number.isSafeInteger(safeTotal) || safeTotal <= 0) {
    throw new Error("Total amount must be a positive safe integer.");
  }

  const uniqueIds = Array.from(new Set(participantIds.filter(Boolean)));
  if (uniqueIds.length === 0) {
    throw new Error("At least one participant is required.");
  }

  const count = uniqueIds.length;
  const baseShare = Math.floor(safeTotal / count);
  const remainder = safeTotal - baseShare * count;

  return uniqueIds.map((memberId, index) => ({
    member_id: memberId,
    owed_minor: baseShare + (index < remainder ? 1 : 0),
  }));
}

/**
 * Computes exact per-member net balances and minimum suggested transfers
 * ("who owes whom") for a group using integer minor units only.
 */
export function computeGroupBalances(
  members: readonly GroupMemberRow[],
  expenses: readonly SharedExpenseRow[],
  splits: readonly SharedExpenseSplitRow[],
  settlements: readonly SettlementRow[]
): GroupBalanceSummary {
  const map = new Map<string, MemberBalance>();

  for (const member of members) {
    map.set(member.id, {
      member,
      totalPaidMinor: 0,
      totalOwedMinor: 0,
      settlementsPaidMinor: 0,
      settlementsReceivedMinor: 0,
      netMinor: 0,
    });
  }

  let totalSpentMinor = 0;

  for (const expense of expenses) {
    const amount = Math.trunc(Number(expense.amount_minor));
    totalSpentMinor += amount;
    const payer = map.get(expense.paid_by_member_id);
    if (payer) {
      payer.totalPaidMinor += amount;
    }
  }

  for (const split of splits) {
    const owed = Math.trunc(Number(split.owed_minor));
    const entry = map.get(split.member_id);
    if (entry) {
      entry.totalOwedMinor += owed;
    }
  }

  for (const settlement of settlements) {
    const amount = Math.trunc(Number(settlement.amount_minor));
    const fromEntry = map.get(settlement.from_member_id);
    const toEntry = map.get(settlement.to_member_id);
    if (fromEntry) {
      fromEntry.settlementsPaidMinor += amount;
    }
    if (toEntry) {
      toEntry.settlementsReceivedMinor += amount;
    }
  }

  const balances: MemberBalance[] = [];
  for (const entry of map.values()) {
    entry.netMinor =
      entry.totalPaidMinor -
      entry.totalOwedMinor +
      entry.settlementsPaidMinor -
      entry.settlementsReceivedMinor;
    balances.push(entry);
  }

  balances.sort((a, b) => b.netMinor - a.netMinor);

  // Greedy two-pointer debt simplification
  const creditors = balances
    .filter((b) => b.netMinor > 0)
    .map((b) => ({ member: b.member, remaining: b.netMinor }))
    .sort((a, b) => b.remaining - a.remaining);

  const debtors = balances
    .filter((b) => b.netMinor < 0)
    .map((b) => ({ member: b.member, remaining: -b.netMinor }))
    .sort((a, b) => b.remaining - a.remaining);

  const transfers: SuggestedTransfer[] = [];
  let cIdx = 0;
  let dIdx = 0;

  while (cIdx < creditors.length && dIdx < debtors.length) {
    const creditor = creditors[cIdx];
    const debtor = debtors[dIdx];
    const transferMinor = Math.min(creditor.remaining, debtor.remaining);

    if (transferMinor > 0) {
      transfers.push({
        from: debtor.member,
        to: creditor.member,
        amountMinor: transferMinor,
      });
    }

    creditor.remaining -= transferMinor;
    debtor.remaining -= transferMinor;

    if (creditor.remaining === 0) cIdx += 1;
    if (debtor.remaining === 0) dIdx += 1;
  }

  return {
    balances,
    balanceByMemberId: map,
    transfers,
    totalSpentMinor,
  };
}
