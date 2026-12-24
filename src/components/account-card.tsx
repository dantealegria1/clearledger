"use client";

import { useState } from "react";
import {
  Archive,
  Banknote,
  CreditCard,
  Landmark,
  Pencil,
  PiggyBank,
  RotateCcw,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import {
  ACCOUNT_TYPES,
  ACCOUNT_TYPE_META,
  type AccountRow,
  type AccountType,
} from "@/lib/accounts";
import { formatMinor, minorToEditableInput } from "@/lib/money";
import {
  deleteAccount,
  setAccountArchived,
  updateAccount,
} from "@/app/accounts/actions";

const TYPE_ICONS: Record<AccountType, typeof Landmark> = {
  checking: Landmark,
  savings: PiggyBank,
  cash: Banknote,
  credit: CreditCard,
  investment: TrendingUp,
};

interface AccountCardProps {
  account: AccountRow;
  currency: string;
}

export function AccountCard({ account, currency }: AccountCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const Icon = TYPE_ICONS[account.type];
  const meta = ACCOUNT_TYPE_META[account.type];
  const isNegative = account.initial_balance_minor < 0;

  if (isEditing) {
    return (
      <form
        action={updateAccount}
        onSubmit={() => setIsEditing(false)}
        className="space-y-4 rounded-2xl border border-emerald-500/40 bg-white p-4 shadow-sm dark:bg-slate-900"
      >
        <input type="hidden" name="id" value={account.id} />
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Edit account
          </h3>
          <button
            type="button"
            onClick={() => setIsEditing(false)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Cancel editing"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label
              htmlFor={`name-${account.id}`}
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Name
            </label>
            <input
              id={`name-${account.id}`}
              name="name"
              type="text"
              required
              maxLength={80}
              defaultValue={account.name}
              className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor={`type-${account.id}`}
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Type
            </label>
            <select
              id={`type-${account.id}`}
              name="type"
              defaultValue={account.type}
              className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              {ACCOUNT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {ACCOUNT_TYPE_META[t].label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor={`balance-${account.id}`}
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Starting balance ({currency})
            </label>
            <input
              id={`balance-${account.id}`}
              name="initialBalance"
              type="text"
              inputMode="decimal"
              required
              defaultValue={minorToEditableInput(
                account.initial_balance_minor,
                currency
              )}
              className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:text-white"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="submit"
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-500"
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => setIsEditing(false)}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 px-4 text-sm font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
        </div>
      </form>
    );
  }

  return (
    <div
      className={`flex flex-col justify-between gap-4 rounded-2xl border p-4 shadow-sm sm:flex-row sm:items-center ${
        account.is_archived
          ? "border-slate-200/80 bg-slate-50/70 opacity-80 dark:border-slate-800/80 dark:bg-slate-900/50"
          : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
      }`}
    >
      <div className="flex items-center gap-3.5">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
            account.type === "credit"
              ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
              : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
          }`}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-white">
              {account.name}
            </h3>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {meta.label}
            </span>
            {account.is_archived && (
              <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                Archived
              </span>
            )}
          </div>
          <p
            className={`mt-0.5 text-lg font-bold tabular-nums ${
              isNegative
                ? "text-rose-600 dark:text-rose-400"
                : "text-slate-900 dark:text-white"
            }`}
          >
            {formatMinor(account.initial_balance_minor, currency)}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 self-end sm:self-center">
        {!account.is_archived && (
          <button
            type="button"
            onClick={() => setIsEditing(true)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Edit</span>
          </button>
        )}

        <form action={setAccountArchived}>
          <input type="hidden" name="id" value={account.id} />
          <input
            type="hidden"
            name="archived"
            value={account.is_archived ? "false" : "true"}
          />
          <button
            type="submit"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {account.is_archived ? (
              <>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Restore</span>
              </>
            ) : (
              <>
                <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Archive</span>
              </>
            )}
          </button>
        </form>

        {account.is_archived && (
          <form action={deleteAccount}>
            <input type="hidden" name="id" value={account.id} />
            <button
              type="submit"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-rose-200 px-3 text-xs font-medium text-rose-600 transition hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-400 dark:hover:bg-rose-950/40"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Delete</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
