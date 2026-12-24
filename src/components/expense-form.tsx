"use client";

import { useMemo, useState } from "react";
import { Check, Receipt } from "lucide-react";
import { createSharedExpense } from "@/app/groups/actions";
import {
  formatMinor,
  getMinorUnitDigits,
  parseMajorToMinor,
} from "@/lib/money";
import { splitEquallyMinor, type GroupMemberRow } from "@/lib/splits";

interface ExpenseFormProps {
  groupId: string;
  currency: string;
  members: GroupMemberRow[];
  defaultPayerId: string;
  todayIso: string;
}

export function ExpenseForm({
  groupId,
  currency,
  members,
  defaultPayerId,
  todayIso,
}: ExpenseFormProps) {
  const [amountInput, setAmountInput] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    members.map((m) => m.id)
  );

  // Keep selectedIds synced with current member list
  const validMemberIds = useMemo(
    () => new Set(members.map((m) => m.id)),
    [members]
  );
  const activeSelectedIds = useMemo(
    () => selectedIds.filter((id) => validMemberIds.has(id)),
    [selectedIds, validMemberIds]
  );

  const toggleMember = (memberId: string) => {
    setSelectedIds((prev) =>
      prev.includes(memberId)
        ? prev.filter((id) => id !== memberId)
        : [...prev, memberId]
    );
  };

  const selectAll = () => {
    setSelectedIds(members.map((m) => m.id));
  };

  const previewText = useMemo(() => {
    if (activeSelectedIds.length === 0) {
      return "Select at least 1 person to split this expense.";
    }
    const parsedMinor = parseMajorToMinor(amountInput, currency);
    if (parsedMinor === null || parsedMinor <= 0) {
      return `Will split equally among ${activeSelectedIds.length} of ${members.length} ${members.length === 1 ? "person" : "people"}.`;
    }
    const splits = splitEquallyMinor(parsedMinor, activeSelectedIds);
    const minShare = Math.min(...splits.map((s) => s.owed_minor));
    const maxShare = Math.max(...splits.map((s) => s.owed_minor));
    const perPerson =
      minShare === maxShare
        ? `${formatMinor(minShare, currency)} each`
        : `${formatMinor(minShare, currency)}–${formatMinor(maxShare, currency)} each`;
    return `Split equally among ${activeSelectedIds.length} ${activeSelectedIds.length === 1 ? "person" : "people"} · ${perPerson}`;
  }, [activeSelectedIds, amountInput, currency, members.length]);

  const digits = getMinorUnitDigits(currency);
  const placeholder = digits === 0 ? "500" : "500.00";

  return (
    <form action={createSharedExpense} className="mt-4 space-y-4">
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="currency" value={currency} />

      <div className="grid gap-3 sm:grid-cols-12">
        <div className="sm:col-span-5">
          <label
            htmlFor="expense-desc"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            What was it for?
          </label>
          <input
            id="expense-desc"
            name="description"
            type="text"
            required
            maxLength={140}
            placeholder="e.g. Tacos & drinks, Uber, Groceries"
            className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:text-white"
          />
        </div>

        <div className="sm:col-span-3">
          <label
            htmlFor="expense-amount"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Total ({currency})
          </label>
          <input
            id="expense-amount"
            name="amount"
            type="text"
            inputMode="decimal"
            required
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
            placeholder={placeholder}
            className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:text-white"
          />
        </div>

        <div className="sm:col-span-4">
          <label
            htmlFor="expense-payer"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Paid by
          </label>
          <select
            id="expense-payer"
            name="paidByMemberId"
            defaultValue={defaultPayerId}
            className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            {members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.display_name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Participant subset selector */}
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Split equally among ({activeSelectedIds.length} of {members.length})
          </span>
          {activeSelectedIds.length < members.length && (
            <button
              type="button"
              onClick={selectAll}
              className="text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
            >
              Select all ({members.length})
            </button>
          )}
        </div>

        <div className="mt-2 flex flex-wrap gap-2">
          {members.map((member) => {
            const checked = activeSelectedIds.includes(member.id);
            return (
              <label
                key={member.id}
                className={`inline-flex min-h-11 cursor-pointer select-none items-center gap-2 rounded-xl border px-3.5 text-xs font-medium transition ${
                  checked
                    ? "border-emerald-500 bg-emerald-500/10 text-emerald-800 dark:border-emerald-500/70 dark:text-emerald-300"
                    : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400"
                }`}
              >
                <input
                  type="checkbox"
                  name="participantIds"
                  value={member.id}
                  checked={checked}
                  onChange={() => toggleMember(member.id)}
                  className="sr-only"
                />
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded border ${
                    checked
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-slate-300 dark:border-slate-600"
                  }`}
                >
                  {checked && <Check className="h-3 w-3" aria-hidden="true" />}
                </span>
                <span>{member.display_name}</span>
              </label>
            );
          })}
        </div>

        <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
          {previewText}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-12 sm:items-end">
        <div className="sm:col-span-4">
          <label
            htmlFor="expense-date"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Date
          </label>
          <input
            id="expense-date"
            name="expenseDate"
            type="date"
            defaultValue={todayIso}
            className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:text-white"
          />
        </div>

        <div className="sm:col-span-5">
          <label
            htmlFor="expense-notes"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Note (optional)
          </label>
          <input
            id="expense-notes"
            name="notes"
            type="text"
            maxLength={400}
            placeholder="Optional details"
            className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:text-white"
          />
        </div>

        <div className="sm:col-span-3">
          <button
            type="submit"
            disabled={activeSelectedIds.length === 0}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Receipt className="h-4 w-4" aria-hidden="true" />
            <span>Add expense</span>
          </button>
        </div>
      </div>
    </form>
  );
}
