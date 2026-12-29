export type GroupKind = "group" | "direct";

export type SplitType = "equal" | "exact" | "percentage" | "shares";

export interface GroupRow {
  id: string;
  name: string;
  description: string | null;
  currency: string;
  kind: GroupKind;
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
  split_type: SplitType;
  expense_date: string;
  notes: string | null;
  location: string | null;
  receipt_path: string | null;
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
 * Parses a percentage string (e.g. "33.33", "50%", "0") into integer basis points
 * where 100.00% = 10000 bps. Returns null if invalid or outside [0, 100].
 */
export function parsePercentageToBps(raw: string): number | null {
  const cleaned = raw.trim().replace(/%$/g, "").replace(/\s+/g, "");
  if (!cleaned) return 0;

  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!match) return null;

  const intPart = Number(match[1]);
  const fracPart = (match[2] ?? "").padEnd(2, "0");
  const bps = intPart * 100 + Number(fracPart);

  if (!Number.isSafeInteger(bps) || bps < 0 || bps > 10000) {
    return null;
  }

  return bps;
}

/**
 * Parses a non-negative share weight (up to 2 decimal places, e.g. "2", "1.5")
 * into scaled integer hundredths (200, 150). Returns null if invalid.
 */
export function parseShareWeight(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s+/g, "");
  if (!cleaned) return 0;

  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!match) return null;

  const intPart = Number(match[1]);
  const fracPart = (match[2] ?? "").padEnd(2, "0");
  const weight = intPart * 100 + Number(fracPart);

  if (!Number.isSafeInteger(weight) || weight < 0 || weight > 10_000_000) {
    return null;
  }

  return weight;
}

/**
 * Allocates integer minor units proportionally by positive integer weights using
 * BigInt arithmetic + the Largest Remainder Method so SUM(owed_minor) === totalMinor.
 */
function allocateByIntegerWeights(
  totalMinor: number,
  entries: readonly { member_id: string; weight: number }[]
): SplitAllocation[] {
  const safeTotal = Math.trunc(totalMinor);
  if (!Number.isSafeInteger(safeTotal) || safeTotal <= 0) {
    throw new Error("Total amount must be a positive safe integer.");
  }

  const active = entries.filter((e) => e.member_id && e.weight > 0);
  if (active.length === 0) {
    throw new Error("At least one participant must have a positive share.");
  }

  const totalWeight = active.reduce((sum, e) => sum + BigInt(e.weight), BigInt(0));
  if (totalWeight <= BigInt(0)) {
    throw new Error("Total weight must be greater than zero.");
  }

  const totalBig = BigInt(safeTotal);
  const provisional = active.map((entry, index) => {
    const numerator = totalBig * BigInt(entry.weight);
    const floorShare = Number(numerator / totalWeight);
    const remainder = numerator % totalWeight;
    return {
      member_id: entry.member_id,
      floorShare,
      remainder,
      index,
    };
  });

  const floorSum = provisional.reduce((sum, item) => sum + item.floorShare, 0);
  const leftover = safeTotal - floorSum;

  const ranked = [...provisional].sort((a, b) => {
    if (b.remainder !== a.remainder) {
      return b.remainder > a.remainder ? 1 : -1;
    }
    return a.index - b.index;
  });

  const bonusSet = new Set(ranked.slice(0, leftover).map((r) => r.index));

  return provisional.map((item) => ({
    member_id: item.member_id,
    owed_minor: item.floorShare + (bonusSet.has(item.index) ? 1 : 0),
  }));
}

/**
 * Validates exact integer minor-unit splits and ensures SUM(owed_minor) === totalMinor.
 */
export function splitExactMinor(
  totalMinor: number,
  entries: readonly SplitAllocation[]
): SplitAllocation[] {
  const safeTotal = Math.trunc(totalMinor);
  if (!Number.isSafeInteger(safeTotal) || safeTotal <= 0) {
    throw new Error("Total amount must be a positive safe integer.");
  }

  const deduped = new Map<string, number>();
  for (const entry of entries) {
    if (!entry.member_id) continue;
    const val = Math.trunc(entry.owed_minor);
    if (!Number.isSafeInteger(val) || val < 0) {
      throw new Error("Exact amounts must be non-negative.");
    }
    if (val > 0) {
      deduped.set(entry.member_id, (deduped.get(entry.member_id) ?? 0) + val);
    }
  }

  const result: SplitAllocation[] = Array.from(deduped.entries()).map(
    ([member_id, owed_minor]) => ({ member_id, owed_minor })
  );

  if (result.length === 0) {
    throw new Error("Enter an amount for at least one participant.");
  }

  const sum = result.reduce((acc, s) => acc + s.owed_minor, 0);
  if (sum !== safeTotal) {
    throw new Error("Exact split amounts must add up to the total expense.");
  }

  return result;
}

/**
 * Splits totalMinor by integer basis-point percentages (must sum to 10000 = 100.00%).
 */
export function splitByPercentagesMinor(
  totalMinor: number,
  entries: readonly { member_id: string; basisPoints: number }[]
): SplitAllocation[] {
  const totalBps = entries.reduce((sum, e) => sum + Math.trunc(e.basisPoints), 0);
  if (totalBps !== 10000) {
    throw new Error("Percentages must add up to exactly 100%.");
  }

  return allocateByIntegerWeights(
    totalMinor,
    entries.map((e) => ({ member_id: e.member_id, weight: Math.trunc(e.basisPoints) }))
  );
}

/**
 * Splits totalMinor proportionally by scaled integer share weights.
 */
export function splitBySharesMinor(
  totalMinor: number,
  entries: readonly { member_id: string; weight: number }[]
): SplitAllocation[] {
  return allocateByIntegerWeights(
    totalMinor,
    entries.map((e) => ({ member_id: e.member_id, weight: Math.trunc(e.weight) }))
  );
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
