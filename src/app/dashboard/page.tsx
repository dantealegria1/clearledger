import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Plus,
  Settings,
  Wallet,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { ACCOUNT_TYPE_META, type AccountRow } from "@/lib/accounts";
import { formatMinor } from "@/lib/money";
import { requireAuthenticatedWorkspace } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Dashboard",
};

export default async function DashboardPage() {
  const { supabase, workspace, workspaceError, displayName, currency } =
    await requireAuthenticatedWorkspace();

  let activeAccounts: AccountRow[] = [];
  if (workspace) {
    const { data } = await supabase
      .from("accounts")
      .select(
        "id, workspace_id, name, type, initial_balance_minor, is_archived, created_at, updated_at"
      )
      .eq("workspace_id", workspace.id)
      .eq("is_archived", false)
      .order("created_at", { ascending: true })
      .returns<AccountRow[]>();
    activeAccounts = data ?? [];
  }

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

  return (
    <AppShell workspaceName={workspace?.name ?? "Personal"} currency={currency}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              {workspace?.name ?? "Personal"} Workspace
            </p>
            <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Welcome back, {displayName}
            </h1>
          </div>

          <Link
            href="/accounts"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-500"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Manage accounts</span>
          </Link>
        </div>

        {!workspace && (
          <div className="rounded-2xl border border-amber-300/70 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-200">
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold">
                  Phase 2A database migration pending
                </p>
                <p className="mt-1">
                  Run{" "}
                  <code>
                    supabase/migrations/0002_workspaces_and_accounts.sql
                  </code>{" "}
                  in your Supabase SQL Editor and refresh to enable workspaces
                  and accounts.
                  {workspaceError ? ` (${workspaceError})` : ""}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Net Worth Hero */}
        <section className="rounded-2xl border border-slate-200 bg-slate-900 p-6 text-white shadow-sm dark:border-slate-800">
          <p className="text-xs font-medium uppercase tracking-wider text-emerald-400">
            Total Net Balance ({currency})
          </p>
          <p className="mt-2 text-3xl font-bold tabular-nums sm:text-4xl">
            {formatMinor(netBalanceMinor, currency)}
          </p>
          <div className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-800 pt-4 text-sm sm:grid-cols-3">
            <div>
              <p className="text-xs text-slate-400">Assets</p>
              <p className="mt-0.5 font-semibold tabular-nums text-emerald-400">
                {formatMinor(assetsMinor, currency)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Credit / Debt</p>
              <p className="mt-0.5 font-semibold tabular-nums text-rose-400">
                {formatMinor(liabilitiesMinor, currency)}
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <p className="text-xs text-slate-400">Active accounts</p>
              <p className="mt-0.5 font-semibold tabular-nums text-white">
                {activeAccounts.length}
              </p>
            </div>
          </div>
        </section>

        {/* Accounts Overview */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Your accounts
            </h2>
            <Link
              href="/accounts"
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
            >
              <span>View all</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {activeAccounts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900/50">
              <Wallet
                className="mx-auto h-8 w-8 text-slate-400"
                aria-hidden="true"
              />
              <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
                Set up your first account
              </h3>
              <p className="mx-auto mt-1 max-w-sm text-xs text-slate-600 dark:text-slate-400">
                Add your checking account, cash wallet, savings, or credit card
                to see your live balance here. You can also change your currency
                anytime in Settings.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href="/accounts"
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-500"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Add account</span>
                </Link>
                <Link
                  href="/settings"
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 px-4 text-sm font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Settings className="h-4 w-4" aria-hidden="true" />
                  <span>Currency ({currency})</span>
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {activeAccounts.slice(0, 6).map((account) => (
                <Link
                  key={account.id}
                  href="/accounts"
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-emerald-500/40 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {account.name}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {ACCOUNT_TYPE_META[account.type].label}
                    </p>
                  </div>
                  <p
                    className={`shrink-0 text-sm font-bold tabular-nums ${
                      account.initial_balance_minor < 0
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-slate-900 dark:text-white"
                    }`}
                  >
                    {formatMinor(account.initial_balance_minor, currency)}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Up Next Strip */}
        <section className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400">
          <span className="font-semibold text-slate-900 dark:text-white">
            Up next (Phase 2B &amp; 2C):
          </span>{" "}
          Income/expense transactions, categories, and monthly category budget
          limits will plug directly into these accounts.
        </section>
      </div>
    </AppShell>
  );
}
