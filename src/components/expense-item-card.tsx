"use client";

import { useState } from "react";
import { Pencil, Trash2, X } from "lucide-react";
import { deleteSharedExpense } from "@/app/groups/actions";
import { ExpenseForm } from "@/components/expense-form";
import { formatMinor } from "@/lib/money";
import type {
  GroupMemberRow,
  SharedExpenseRow,
  SharedExpenseSplitRow,
} from "@/lib/splits";

const SPLIT_LABELS: Record<string, string> = {
  equal: "Equal",
  exact: "Exact",
  percentage: "%",
  shares: "Shares",
};

interface ExpenseItemCardProps {
  groupId: string;
  currency: string;
  expense: SharedExpenseRow;
  splits: SharedExpenseSplitRow[];
  members: GroupMemberRow[];
  myMemberId: string | null;
  todayIso: string;
}

export function ExpenseItemCard({
  groupId,
  currency,
  expense,
  splits,
  members,
  myMemberId,
  todayIso,
}: ExpenseItemCardProps) {
  const [isEditing, setIsEditing] = useState(false);

  const memberById = new Map(members.map((m) => [m.id, m]));
  const payer = memberById.get(expense.paid_by_member_id);
  const mySplit = myMemberId
    ? splits.find((s) => s.member_id === myMemberId)
    : undefined;

  const splitSummary =
    expense.split_type === "equal"
      ? splits
          .map((s) => memberById.get(s.member_id)?.display_name ?? "?")
          .join(", ")
      : splits
          .map((s) => {
            const name = memberById.get(s.member_id)?.display_name ?? "?";
            return `${name} ${formatMinor(s.owed_minor, currency)}`;
          })
          .join(" · ");

  if (isEditing) {
    return (
      <div className="rounded-2xl border border-emerald-500/50 bg-white p-4 shadow-sm dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Edit expense
          </h3>
          <button
            type="button"
            onClick={() => setIsEditing(false)}
            aria-label="Close editor"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <ExpenseForm
          groupId={groupId}
          currency={currency}
          members={members}
          defaultPayerId={expense.paid_by_member_id}
          todayIso={todayIso}
          initialExpense={{ expense, splits }}
          onCancel={() => setIsEditing(false)}
          onSubmitted={() => setIsEditing(false)}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            {expense.description}
          </h3>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {SPLIT_LABELS[expense.split_type] ?? expense.split_type}
          </span>
          <span className="text-xs text-slate-400">{expense.expense_date}</span>
        </div>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
          Paid by{" "}
          <span className="font-medium text-slate-800 dark:text-slate-200">
            {payer?.id === myMemberId
              ? "You"
              : (payer?.display_name ?? "Unknown")}
          </span>{" "}
          &middot; {splitSummary}
        </p>
        {expense.notes && (
          <p className="mt-0.5 text-xs italic text-slate-500 dark:text-slate-400">
            {expense.notes}
          </p>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 sm:justify-end">
        <div className="mr-1 text-left sm:text-right">
          <p className="text-base font-bold tabular-nums text-slate-900 dark:text-white">
            {formatMinor(expense.amount_minor, currency)}
          </p>
          {mySplit && (
            <p className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
              Your share: {formatMinor(mySplit.owed_minor, currency)}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => setIsEditing(true)}
          aria-label={`Edit ${expense.description}`}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          <Pencil className="h-4 w-4" aria-hidden="true" />
        </button>

        <form action={deleteSharedExpense}>
          <input type="hidden" name="groupId" value={groupId} />
          <input type="hidden" name="expenseId" value={expense.id} />
          <button
            type="submit"
            aria-label={`Delete ${expense.description}`}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
      </div>
    </div>
  );
}
