import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { SUPPORTED_CURRENCIES } from "@/lib/money";
import { requireAuthenticatedWorkspace } from "@/lib/workspace";
import { updateSettings } from "./actions";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Settings",
};

type SearchParams = Promise<{
  saved?: string;
  error?: string;
}>;

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const [{ user, workspace, workspaceError, displayName, currency }, params] =
    await Promise.all([requireAuthenticatedWorkspace(), searchParams]);

  return (
    <AppShell workspaceName={workspace?.name ?? "Personal"} currency={currency}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Settings
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Manage your profile, workspace name, and primary currency.
          </p>
        </div>

        {!workspace && (
          <div className="rounded-2xl border border-amber-300/70 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-200">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>
                Run <code>supabase/migrations/0002_workspaces_and_accounts.sql</code> in
                Supabase SQL Editor to activate workspaces and accounts.
                {workspaceError ? ` (${workspaceError})` : ""}
              </p>
            </div>
          </div>
        )}

        {params.error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-300 bg-rose-50 p-3.5 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200"
          >
            {params.error}
          </div>
        )}

        {params.saved === "1" && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-200"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Settings saved.</span>
          </div>
        )}

        <form
          action={updateSettings}
          className="max-w-lg space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <div>
            <label
              htmlFor="email"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Account email
            </label>
            <input
              id="email"
              type="email"
              disabled
              value={user.email ?? ""}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400"
            />
          </div>

          <div>
            <label
              htmlFor="displayName"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Display name
            </label>
            <input
              id="displayName"
              name="displayName"
              type="text"
              required
              maxLength={80}
              defaultValue={displayName}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:text-white"
            />
          </div>

          {workspace && (
            <div>
              <label
                htmlFor="workspaceName"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Workspace name
              </label>
              <input
                id="workspaceName"
                name="workspaceName"
                type="text"
                required
                maxLength={80}
                defaultValue={workspace.name}
                disabled={workspace.role !== "owner"}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 disabled:opacity-60 dark:border-slate-700 dark:text-white"
              />
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Your finances live inside this workspace (ready for shared household
                invites in a future phase).
              </p>
            </div>
          )}

          <div>
            <label
              htmlFor="currency"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Primary currency
            </label>
            <select
              id="currency"
              name="currency"
              defaultValue={currency}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              {SUPPORTED_CURRENCIES.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.name}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Used for formatting balances across all accounts and budgets.
            </p>
          </div>

          <button
            type="submit"
            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-500 sm:w-auto sm:px-6"
          >
            Save changes
          </button>
        </form>
      </div>
    </AppShell>
  );
}
