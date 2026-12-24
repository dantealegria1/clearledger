import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Plus,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { loadUserGroupsOverview } from "@/lib/groups-data";
import { formatMinor, SUPPORTED_CURRENCIES } from "@/lib/money";
import { requireAuthenticatedWorkspace } from "@/lib/workspace";
import { createGroup } from "./actions";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Groups",
};

type SearchParams = Promise<{
  message?: string;
  error?: string;
}>;

export default async function GroupsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const [{ supabase, user, workspace, currency }, params] = await Promise.all([
    requireAuthenticatedWorkspace(),
    searchParams,
  ]);

  const { groups: allLedgers, error: loadError } = await loadUserGroupsOverview(
    supabase,
    user.id
  );
  const groups = allLedgers.filter((g) => g.group.kind === "group");

  const migrationMissing = Boolean(
    loadError &&
      (loadError.includes("42P01") ||
        loadError.includes("PGRST205") ||
        loadError.toLowerCase().includes("groups"))
  );

  return (
    <AppShell workspaceName={workspace?.name ?? "Personal"} currency={currency}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Groups &amp; Shared Tabs
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Create groups for dinners, trips, or roommates to split bills and
              always know who owes whom.
            </p>
          </div>
          <Link
            href="/friends"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <span>1-on-1 Friends &amp; IOUs</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {migrationMissing && (
          <div className="rounded-2xl border border-amber-300/70 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-200">
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold">Migration 0003 required</p>
                <p className="mt-1">
                  Run{" "}
                  <code>
                    supabase/migrations/0003_groups_and_shared_expenses.sql
                  </code>{" "}
                  in your Supabase SQL Editor and refresh to enable groups and
                  shared expenses.
                </p>
              </div>
            </div>
          </div>
        )}

        {(params.error || (loadError && !migrationMissing)) && (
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

        {/* Create Group Form */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Plus className="h-4 w-4 text-emerald-500" aria-hidden="true" />
            <span>Create a new group</span>
          </h2>
          <form
            action={createGroup}
            className="mt-4 grid gap-3 sm:grid-cols-12"
          >
            <div className="sm:col-span-5">
              <label
                htmlFor="group-name"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Group name
              </label>
              <input
                id="group-name"
                name="name"
                type="text"
                required
                maxLength={80}
                placeholder="e.g. Friday Dinner, Cancún Trip, Roommates"
                className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:text-white"
              />
            </div>

            <div className="sm:col-span-4">
              <label
                htmlFor="group-desc"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Description (optional)
              </label>
              <input
                id="group-desc"
                name="description"
                type="text"
                maxLength={240}
                placeholder="e.g. Weekend outing with friends"
                className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:text-white"
              />
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="group-currency"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Currency
              </label>
              <select
                id="group-currency"
                name="currency"
                defaultValue={currency}
                className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end sm:col-span-12">
              <button
                type="submit"
                disabled={migrationMissing}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Create group</span>
              </button>
            </div>
          </form>
        </section>

        {/* Groups List */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Your groups ({groups.length})
          </h2>

          {groups.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900/40">
              <Users
                className="mx-auto h-8 w-8 text-slate-400"
                aria-hidden="true"
              />
              <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
                No groups yet
              </h3>
              <p className="mx-auto mt-1 max-w-sm text-xs text-slate-600 dark:text-slate-400">
                Create your first group above, add friends (by name or email),
                and split expenses in seconds.
              </p>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {groups.map(
                ({
                  group,
                  members,
                  myNetMinor,
                  summary,
                  expenseCount,
                }) => (
                  <Link
                    key={group.id}
                    href={`/groups/${group.id}`}
                    className="group flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-emerald-500/50 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="truncate text-base font-semibold text-slate-900 dark:text-white">
                            {group.name}
                          </h3>
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {group.currency}
                          </span>
                        </div>
                        {group.description && (
                          <p className="mt-1 line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
                            {group.description}
                          </p>
                        )}
                      </div>
                      <ArrowRight
                        className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-emerald-500"
                        aria-hidden="true"
                      />
                    </div>

                    <div className="flex items-end justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        <p>
                          {members.length}{" "}
                          {members.length === 1 ? "person" : "people"} &middot;{" "}
                          {expenseCount}{" "}
                          {expenseCount === 1 ? "expense" : "expenses"}
                        </p>
                        <p className="mt-0.5 tabular-nums">
                          Total spent:{" "}
                          {formatMinor(summary.totalSpentMinor, group.currency)}
                        </p>
                      </div>

                      <div className="text-right">
                        {myNetMinor > 0 ? (
                          <>
                            <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                              You are owed
                            </p>
                            <p className="text-sm font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                              +{formatMinor(myNetMinor, group.currency)}
                            </p>
                          </>
                        ) : myNetMinor < 0 ? (
                          <>
                            <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                              You owe
                            </p>
                            <p className="text-sm font-bold tabular-nums text-rose-600 dark:text-rose-400">
                              {formatMinor(Math.abs(myNetMinor), group.currency)}
                            </p>
                          </>
                        ) : (
                          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            Settled up
                          </span>
                        )}
                      </div>
                    </div>
                  </Link>
                )
              )}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
