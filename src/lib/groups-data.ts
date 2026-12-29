import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeCurrencyCode } from "@/lib/money";
import {
  computeGroupBalances,
  type GroupBalanceSummary,
  type GroupKind,
  type GroupMemberRow,
  type GroupRow,
  type SettlementRow,
  type SharedExpenseRow,
  type SharedExpenseSplitRow,
  type SuggestedTransfer,
} from "@/lib/splits";

export interface GroupOverview {
  group: GroupRow;
  members: GroupMemberRow[];
  myMember: GroupMemberRow | null;
  otherMember: GroupMemberRow | null;
  displayTitle: string;
  summary: GroupBalanceSummary;
  myNetMinor: number;
  myTransfers: SuggestedTransfer[];
  expenseCount: number;
}

export interface GroupDetailData {
  group: GroupRow;
  members: GroupMemberRow[];
  myMember: GroupMemberRow | null;
  otherMember: GroupMemberRow | null;
  displayTitle: string;
  expenses: SharedExpenseRow[];
  splitsByExpenseId: Map<string, SharedExpenseSplitRow[]>;
  receiptUrlByExpenseId: Map<string, string>;
  settlements: SettlementRow[];
  summary: GroupBalanceSummary;
  myNetMinor: number;
}

type RawGroupWithOptionalKind = Omit<GroupRow, "kind"> & { kind?: GroupKind };

export async function loadUserGroupsOverview(
  supabase: SupabaseClient,
  userId: string
): Promise<{
  groups: GroupOverview[];
  directIousSupported: boolean;
  error: string | null;
}> {
  let directIousSupported = true;
  let rawGroups: RawGroupWithOptionalKind[] | null = null;

  const firstQuery = await supabase
    .from("groups")
    .select(
      "id, name, description, currency, kind, created_by, is_archived, created_at, updated_at"
    )
    .eq("is_archived", false)
    .order("updated_at", { ascending: false })
    .returns<RawGroupWithOptionalKind[]>();

  if (firstQuery.error) {
    // Gracefully fall back if migration 0004 (groups.kind) has not been run yet
    if (
      firstQuery.error.code === "42703" ||
      firstQuery.error.message.toLowerCase().includes("kind")
    ) {
      directIousSupported = false;
      const fallback = await supabase
        .from("groups")
        .select(
          "id, name, description, currency, created_by, is_archived, created_at, updated_at"
        )
        .eq("is_archived", false)
        .order("updated_at", { ascending: false })
        .returns<RawGroupWithOptionalKind[]>();

      if (fallback.error) {
        return {
          groups: [],
          directIousSupported: false,
          error: [fallback.error.code, fallback.error.message]
            .filter(Boolean)
            .join(" — "),
        };
      }
      rawGroups = fallback.data;
    } else {
      return {
        groups: [],
        directIousSupported: false,
        error: [firstQuery.error.code, firstQuery.error.message]
          .filter(Boolean)
          .join(" — "),
      };
    }
  } else {
    rawGroups = firstQuery.data;
  }

  const groups: GroupRow[] = (rawGroups ?? []).map((g) => ({
    ...g,
    kind: g.kind === "direct" ? "direct" : "group",
    currency: normalizeCurrencyCode(g.currency),
  }));

  if (groups.length === 0) {
    return { groups: [], directIousSupported, error: null };
  }

  const groupIds = groups.map((g) => g.id);

  const [
    { data: allMembers, error: membersErr },
    { data: allExpenses, error: expensesErr },
    { data: allSettlements, error: settlementsErr },
  ] = await Promise.all([
    supabase
      .from("group_members")
      .select("id, group_id, user_id, display_name, invited_email, role, created_at")
      .in("group_id", groupIds)
      .order("created_at", { ascending: true })
      .returns<GroupMemberRow[]>(),
    supabase
      .from("shared_expenses")
      .select(
        "id, group_id, description, amount_minor, paid_by_member_id, split_type, expense_date, notes, location, receipt_path, created_by, created_at"
      )
      .in("group_id", groupIds)
      .returns<SharedExpenseRow[]>(),
    supabase
      .from("settlements")
      .select(
        "id, group_id, from_member_id, to_member_id, amount_minor, settled_at, notes, created_by, created_at"
      )
      .in("group_id", groupIds)
      .returns<SettlementRow[]>(),
  ]);

  const firstErr = membersErr || expensesErr || settlementsErr;
  if (firstErr) {
    return {
      groups: [],
      directIousSupported,
      error: [firstErr.code, firstErr.message].filter(Boolean).join(" — "),
    };
  }

  const expenses = allExpenses ?? [];
  const expenseIds = expenses.map((e) => e.id);
  let splits: SharedExpenseSplitRow[] = [];

  if (expenseIds.length > 0) {
    const { data: rawSplits, error: splitsErr } = await supabase
      .from("shared_expense_splits")
      .select("id, expense_id, member_id, owed_minor")
      .in("expense_id", expenseIds)
      .returns<SharedExpenseSplitRow[]>();

    if (splitsErr) {
      return {
        groups: [],
        directIousSupported,
        error: [splitsErr.code, splitsErr.message].filter(Boolean).join(" — "),
      };
    }
    splits = rawSplits ?? [];
  }

  const membersByGroup = new Map<string, GroupMemberRow[]>();
  for (const m of allMembers ?? []) {
    const list = membersByGroup.get(m.group_id) ?? [];
    list.push(m);
    membersByGroup.set(m.group_id, list);
  }

  const expensesByGroup = new Map<string, SharedExpenseRow[]>();
  const expenseGroupMap = new Map<string, string>();
  for (const e of expenses) {
    const list = expensesByGroup.get(e.group_id) ?? [];
    list.push(e);
    expensesByGroup.set(e.group_id, list);
    expenseGroupMap.set(e.id, e.group_id);
  }

  const splitsByGroup = new Map<string, SharedExpenseSplitRow[]>();
  for (const s of splits) {
    const gid = expenseGroupMap.get(s.expense_id);
    if (!gid) continue;
    const list = splitsByGroup.get(gid) ?? [];
    list.push(s);
    splitsByGroup.set(gid, list);
  }

  const settlementsByGroup = new Map<string, SettlementRow[]>();
  for (const st of allSettlements ?? []) {
    const list = settlementsByGroup.get(st.group_id) ?? [];
    list.push(st);
    settlementsByGroup.set(st.group_id, list);
  }

  const overviews: GroupOverview[] = groups.map((group) => {
    const gMembers = membersByGroup.get(group.id) ?? [];
    const gExpenses = expensesByGroup.get(group.id) ?? [];
    const gSplits = splitsByGroup.get(group.id) ?? [];
    const gSettlements = settlementsByGroup.get(group.id) ?? [];

    const summary = computeGroupBalances(
      gMembers,
      gExpenses,
      gSplits,
      gSettlements
    );
    const myMember = gMembers.find((m) => m.user_id === userId) ?? null;
    const otherMember =
      group.kind === "direct"
        ? (gMembers.find((m) => m.id !== myMember?.id) ?? null)
        : null;
    const displayTitle =
      group.kind === "direct" && otherMember
        ? otherMember.display_name
        : group.name;

    const myNetMinor = myMember
      ? (summary.balanceByMemberId.get(myMember.id)?.netMinor ?? 0)
      : 0;
    const myTransfers = myMember
      ? summary.transfers.filter(
          (t) => t.from.id === myMember.id || t.to.id === myMember.id
        )
      : [];

    return {
      group,
      members: gMembers,
      myMember,
      otherMember,
      displayTitle,
      summary,
      myNetMinor,
      myTransfers,
      expenseCount: gExpenses.length,
    };
  });

  return { groups: overviews, directIousSupported, error: null };
}

export async function loadGroupDetail(
  supabase: SupabaseClient,
  groupId: string,
  userId: string
): Promise<{ data: GroupDetailData | null; error: string | null }> {
  let rawGroup: RawGroupWithOptionalKind | null = null;

  const firstQuery = await supabase
    .from("groups")
    .select(
      "id, name, description, currency, kind, created_by, is_archived, created_at, updated_at"
    )
    .eq("id", groupId)
    .maybeSingle<RawGroupWithOptionalKind>();

  if (firstQuery.error) {
    if (
      firstQuery.error.code === "42703" ||
      firstQuery.error.message.toLowerCase().includes("kind")
    ) {
      const fallback = await supabase
        .from("groups")
        .select(
          "id, name, description, currency, created_by, is_archived, created_at, updated_at"
        )
        .eq("id", groupId)
        .maybeSingle<RawGroupWithOptionalKind>();
      if (fallback.error) {
        return {
          data: null,
          error: [fallback.error.code, fallback.error.message]
            .filter(Boolean)
            .join(" — "),
        };
      }
      rawGroup = fallback.data;
    } else {
      return {
        data: null,
        error: [firstQuery.error.code, firstQuery.error.message]
          .filter(Boolean)
          .join(" — "),
      };
    }
  } else {
    rawGroup = firstQuery.data;
  }

  if (!rawGroup) {
    return { data: null, error: null };
  }

  const group: GroupRow = {
    ...rawGroup,
    kind: rawGroup.kind === "direct" ? "direct" : "group",
    currency: normalizeCurrencyCode(rawGroup.currency),
  };

  const [
    { data: members, error: membersErr },
    { data: expenses, error: expensesErr },
    { data: settlements, error: settlementsErr },
  ] = await Promise.all([
    supabase
      .from("group_members")
      .select("id, group_id, user_id, display_name, invited_email, role, created_at")
      .eq("group_id", groupId)
      .order("created_at", { ascending: true })
      .returns<GroupMemberRow[]>(),
    supabase
      .from("shared_expenses")
      .select(
        "id, group_id, description, amount_minor, paid_by_member_id, split_type, expense_date, notes, location, receipt_path, created_by, created_at"
      )
      .eq("group_id", groupId)
      .order("expense_date", { ascending: false })
      .order("created_at", { ascending: false })
      .returns<SharedExpenseRow[]>(),
    supabase
      .from("settlements")
      .select(
        "id, group_id, from_member_id, to_member_id, amount_minor, settled_at, notes, created_by, created_at"
      )
      .eq("group_id", groupId)
      .order("settled_at", { ascending: false })
      .order("created_at", { ascending: false })
      .returns<SettlementRow[]>(),
  ]);

  const firstErr = membersErr || expensesErr || settlementsErr;
  if (firstErr) {
    return {
      data: null,
      error: [firstErr.code, firstErr.message].filter(Boolean).join(" — "),
    };
  }

  const safeMembers = members ?? [];
  const safeExpenses = expenses ?? [];
  const safeSettlements = settlements ?? [];

  let allSplits: SharedExpenseSplitRow[] = [];
  if (safeExpenses.length > 0) {
    const { data: splitsData, error: splitsErr } = await supabase
      .from("shared_expense_splits")
      .select("id, expense_id, member_id, owed_minor")
      .in(
        "expense_id",
        safeExpenses.map((e) => e.id)
      )
      .returns<SharedExpenseSplitRow[]>();

    if (splitsErr) {
      return {
        data: null,
        error: [splitsErr.code, splitsErr.message].filter(Boolean).join(" — "),
      };
    }
    allSplits = splitsData ?? [];
  }

  const splitsByExpenseId = new Map<string, SharedExpenseSplitRow[]>();
  for (const split of allSplits) {
    const list = splitsByExpenseId.get(split.expense_id) ?? [];
    list.push(split);
    splitsByExpenseId.set(split.expense_id, list);
  }

  // Batch-generate short-lived signed URLs for private receipt/ticket files
  const receiptUrlByExpenseId = new Map<string, string>();
  const expensesWithReceipts = safeExpenses.filter(
    (e): e is SharedExpenseRow & { receipt_path: string } =>
      Boolean(e.receipt_path)
  );
  if (expensesWithReceipts.length > 0) {
    const paths = expensesWithReceipts.map((e) => e.receipt_path);
    const { data: signedList } = await supabase.storage
      .from("receipts")
      .createSignedUrls(paths, 3600);

    if (signedList) {
      for (let i = 0; i < expensesWithReceipts.length; i += 1) {
        const signed = signedList[i]?.signedUrl;
        if (signed) {
          receiptUrlByExpenseId.set(expensesWithReceipts[i].id, signed);
        }
      }
    }
  }

  const summary = computeGroupBalances(
    safeMembers,
    safeExpenses,
    allSplits,
    safeSettlements
  );
  const myMember = safeMembers.find((m) => m.user_id === userId) ?? null;
  const otherMember =
    group.kind === "direct"
      ? (safeMembers.find((m) => m.id !== myMember?.id) ?? null)
      : null;
  const displayTitle =
    group.kind === "direct" && otherMember
      ? otherMember.display_name
      : group.name;

  const myNetMinor = myMember
    ? (summary.balanceByMemberId.get(myMember.id)?.netMinor ?? 0)
    : 0;

  return {
    data: {
      group,
      members: safeMembers,
      myMember,
      otherMember,
      displayTitle,
      expenses: safeExpenses,
      splitsByExpenseId,
      receiptUrlByExpenseId,
      settlements: safeSettlements,
      summary,
      myNetMinor,
    },
    error: null,
  };
}
