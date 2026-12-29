import { AlertTriangle, CheckCircle2, Plus, Wallet } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { AccountCard } from "@/components/account-card";
import {
  ACCOUNT_TYPES,
  ACCOUNT_TYPE_META,
  type AccountRow,
} from "@/lib/accounts";
import { formatMinor, getMinorUnitDigits } from "@/lib/money";
import { requireAuthenticatedWorkspace } from "@/lib/workspace";
import { createAccount } from "./actions";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Accounts",
};

type SearchParams = Promise<{
  message?: string;
  error?: string;
}>;

export default async function AccountsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const [{ supabase, workspace, workspaceError, currency }, params] =
    await Promise.all([requireAuthenticatedWorkspace(), searchParams]);

  let accounts: AccountRow[] = [];
  let loadError: string | null = null;

  if (workspace) {
    const { data, error } = await supabase
      .from("accounts")
      .select(
        "id, workspace_id, name, type, initial_balance_minor, is_archived, created_at, updated_at"
      )
      .eq("workspace_id", workspace.id)
      .order("is_archived", { ascending: true })
      .order("created_at", { ascending: true })
      .returns<AccountRow[]>();

    if (error) {
      loadError = error.message;
    } else {
      accounts = data ?? [];
    }
  }

  const activeAccounts = accounts.filter((a) => !a.is_archived);
  const archivedAccounts = accounts.filter((a) => a.is_archived);

  const netBalanceMinor = activeAccounts.reduce(
    (sum, acc) => sum + acc.initial_balance_minor,
    0
  );
  const assetsMinor = activeAccounts.reduce(
    (sum, acc) =>
      acc.initial_balance_minor > 0 ? sum + acc.initial_balance_minor : sum,
    0
  );
  const liabilitiesMinor = activeAccounts.reduce(
    (sum, acc) =>
      acc.initial_balance_minor < 0 ? sum + acc.initial_balance_minor : sum,
    0
  );

  const digits = getMinorUnitDigits(currency);
  const balancePlaceholder = digits === 0 ? "0" : "0.00";

  return (
    <AppShell workspaceName={workspace?.name ?? "Personal"} currency={currency}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Accounts &amp; Wallets
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Track your cash, bank accounts, savings, investments, and credit
            cards in {currency}.
          </p>
        </div>

        {!workspace && (
          <div className="rounded-2xl border border-amber-300/70 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-200">
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold">Migration 0002 required</p>
                <p className="mt-1">
                  Run{" "}
                  <code>
                    supabase/migrations/0002_workspaces_and_accounts.sql
                  </code>{" "}
                  in your Supabase SQL Editor, then refresh this page.
                  {workspaceError ? ` (${workspaceError})` : ""}
                </p>
              </div>
            </div>
          </div>
        )}

        {(params.error || loadError) && (
          <div
            role="alert"
            className="rounded-xl border border-rose-300 bg-rose-50 p-3.5 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200"
          >
            {params.error || loadError}
          </div>
        )}

        {params.message && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-200"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{params.message}</span>
          </div>
        )}

        {/* Summary KPI Strip */}
        <section className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total Net Balance
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
              {formatMinor(netBalanceMinor, currency)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total Assets
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatMinor(assetsMinor, currency)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Credit / Debt
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
              {formatMinor(liabilitiesMinor, currency)}
            </p>
          </div>
        </section>

        {/* Add Account Form */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Plus className="h-4 w-4 text-emerald-500" aria-hidden="true" />
            <span>Add account</span>
          </h2>
          <form
            action={createAccount}
            className="mt-4 grid gap-3 sm:grid-cols-12"
          >
            <div className="sm:col-span-5">
              <label
                htmlFor="account-name"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Account name
              </label>
              <input
                id="account-name"
                name="name"
                type="text"
                required
                maxLength={80}
                placeholder="e.g. BBVA Checking, Cash Wallet"
                className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:text-white"
              />
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="account-type"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Type
              </label>
              <select
                id="account-type"
                name="type"
                defaultValue="checking"
                className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {ACCOUNT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {ACCOUNT_TYPE_META[t].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-4">
              <label
                htmlFor="account-balance"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Starting balance ({currency})
              </label>
              <input
                id="account-balance"
                name="initialBalance"
                type="text"
                inputMode="decimal"
                placeholder={balancePlaceholder}
                defaultValue={balancePlaceholder}
                className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:text-white"
              />
            </div>

            <div className="flex flex-col justify-between gap-2 sm:col-span-12 sm:flex-row sm:items-center">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tip: enter a negative balance (e.g. <code>-350.00</code>) for
                credit card balances you currently owe.
              </p>
              <button
                type="submit"
                disabled={!workspace}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add account</span>
              </button>
            </div>
          </form>
        </section>

        {/* Active Accounts List */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Active accounts ({activeAccounts.length})
            </h2>
          </div>

          {activeAccounts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center dark:border-slate-700 dark:bg-slate-900/40">
              <Wallet
                className="mx-auto h-8 w-8 text-slate-400"
                aria-hidden="true"
              />
              <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
                No accounts yet
              </h3>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Add your first checking, savings, cash, or credit card account
                above to start tracking your balance.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {activeAccounts.map((account) => (
                <AccountCard
                  key={account.id}
                  account={account}
                  currency={currency}
                />
              ))}
            </div>
          )}
        </section>

        {/* Archived Accounts */}
        {archivedAccounts.length > 0 && (
          <section className="space-y-3 pt-2">
            <h2 className="text-sm font-semibold text-slate-500 dark:text-slate-400">
              Archived accounts ({archivedAccounts.length})
            </h2>
            <div className="space-y-3">
              {archivedAccounts.map((account) => (
                <AccountCard
                  key={account.id}
                  account={account}
                  currency={currency}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
