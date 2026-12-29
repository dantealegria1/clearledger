import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Handshake,
  Plus,
  Users,
  Wallet,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import type { AccountRow } from "@/lib/accounts";
import { loadUserGroupsOverview } from "@/lib/groups-data";
import { formatMinor } from "@/lib/money";
import { requireAuthenticatedWorkspace } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Dashboard",
};

interface CurrencyTotals {
  currency: string;
  owedToYouMinor: number;
  youOweMinor: number;
  netMinor: number;
}

export default async function DashboardPage() {
  const { supabase, user, workspace, displayName, currency } =
    await requireAuthenticatedWorkspace();

  const [groupsResult, accountsResult] = await Promise.all([
    loadUserGroupsOverview(supabase, user.id),
    workspace
      ? supabase
          .from("accounts")
          .select("id, initial_balance_minor")
          .eq("workspace_id", workspace.id)
          .eq("is_archived", false)
          .returns<Pick<AccountRow, "id" | "initial_balance_minor">[]>()
      : Promise.resolve({ data: [] as Pick<AccountRow, "id" | "initial_balance_minor">[] }),
  ]);

  const { groups, error: groupsError } = groupsResult;
  const accounts = accountsResult.data ?? [];

  const migrationMissing = Boolean(
    groupsError &&
      (groupsError.includes("42P01") ||
        groupsError.includes("PGRST205") ||
        groupsError.toLowerCase().includes("groups"))
  );

  // Aggregate shared balances per currency (never mix MXN + USD in one integer sum)
  const totalsByCurrency = new Map<string, CurrencyTotals>();
  for (const g of groups) {
    const cur = g.group.currency;
    const entry = totalsByCurrency.get(cur) ?? {
      currency: cur,
      owedToYouMinor: 0,
      youOweMinor: 0,
      netMinor: 0,
    };
    if (g.myNetMinor > 0) {
      entry.owedToYouMinor += g.myNetMinor;
    } else if (g.myNetMinor < 0) {
      entry.youOweMinor += Math.abs(g.myNetMinor);
    }
    entry.netMinor += g.myNetMinor;
    totalsByCurrency.set(cur, entry);
  }

  const primaryTotals: CurrencyTotals = totalsByCurrency.get(currency) ?? {
    currency,
    owedToYouMinor: 0,
    youOweMinor: 0,
    netMinor: 0,
  };
  const extraCurrencyTotals = Array.from(totalsByCurrency.values()).filter(
    (t) => t.currency !== currency
  );

  const openPersonalTransfers = groups.flatMap((g) =>
    g.myTransfers.map((transfer) => ({
      group: g.group,
      myMemberId: g.myMember?.id ?? "",
      transfer,
    }))
  );

  const personalAccountsNetMinor = accounts.reduce(
    (sum, acc) => sum + acc.initial_balance_minor,
    0
  );

  return (
    <AppShell workspaceName={workspace?.name ?? "Personal"} currency={currency}>
      <div className="space-y-6">
        {/* Greeting + Primary CTA */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Shared Ledger
            </p>
            <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Welcome back, {displayName}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/friends"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 px-3.5 text-sm font-medium text-slate-800 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Handshake className="h-4 w-4 text-emerald-500" aria-hidden="true" />
              <span>1-on-1 IOU</span>
            </Link>
            <Link
              href="/groups"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-500"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>New group</span>
            </Link>
          </div>
        </div>

        {migrationMissing && (
          <div className="rounded-2xl border border-amber-300/70 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-200">
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold">
                  Phase 2B database migration pending
                </p>
                <p className="mt-1">
                  Run{" "}
                  <code>
                    supabase/migrations/0003_groups_and_shared_expenses.sql
                  </code>{" "}
                  in your Supabase SQL Editor and refresh to enable groups,
                  shared expenses, and balances.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Shared Balance Hero */}
        <section className="rounded-2xl border border-slate-200 bg-slate-900 p-6 text-white shadow-sm dark:border-slate-800">
          <p className="text-xs font-medium uppercase tracking-wider text-emerald-400">
            Overall Shared Balance ({primaryTotals.currency})
          </p>
          <p
            className={`mt-2 text-3xl font-bold tabular-nums sm:text-4xl ${
              primaryTotals.netMinor > 0
                ? "text-emerald-400"
                : primaryTotals.netMinor < 0
                  ? "text-rose-400"
                  : "text-white"
            }`}
          >
            {primaryTotals.netMinor > 0
              ? `+${formatMinor(primaryTotals.netMinor, primaryTotals.currency)}`
              : formatMinor(primaryTotals.netMinor, primaryTotals.currency)}
          </p>

          <div className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-800 pt-4 text-sm sm:grid-cols-3">
            <div>
              <p className="text-xs text-slate-400">You are owed</p>
              <p className="mt-0.5 font-semibold tabular-nums text-emerald-400">
                {formatMinor(
                  primaryTotals.owedToYouMinor,
                  primaryTotals.currency
                )}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">You owe</p>
              <p className="mt-0.5 font-semibold tabular-nums text-rose-400">
                {formatMinor(primaryTotals.youOweMinor, primaryTotals.currency)}
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <p className="text-xs text-slate-400">Active groups</p>
              <p className="mt-0.5 font-semibold tabular-nums text-white">
                {groups.length}
              </p>
            </div>
          </div>

          {extraCurrencyTotals.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-3 border-t border-slate-800 pt-3 text-xs text-slate-300">
              {extraCurrencyTotals.map((t) => (
                <span
                  key={t.currency}
                  className="rounded-lg bg-slate-800 px-2.5 py-1 tabular-nums"
                >
                  {t.currency}:{" "}
                  {t.netMinor > 0
                    ? `+${formatMinor(t.netMinor, t.currency)}`
                    : formatMinor(t.netMinor, t.currency)}
                </span>
              ))}
            </div>
          )}
        </section>

        {/* Open Who Owes Whom involving You */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Handshake
                className="h-4 w-4 text-emerald-500"
                aria-hidden="true"
              />
              <span>Who owes whom</span>
            </h2>
            <Link
              href="/groups"
              className="text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
            >
              Manage groups
            </Link>
          </div>

          {openPersonalTransfers.length === 0 ? (
            <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
              You have no unsettled IOUs right now. Split a tab in any group to
              see exactly who owes you (or who you owe) here.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {openPersonalTransfers.map(({ group, myMemberId, transfer }) => {
                const owedToMe = transfer.to.id === myMemberId;
                return (
                  <li key={`${group.id}-${transfer.from.id}-${transfer.to.id}`}>
                    <Link
                      href={`/groups/${group.id}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-3 text-sm transition hover:border-emerald-500/40 dark:border-slate-800 dark:bg-slate-950/60"
                    >
                      <div className="min-w-0">
                        <p className="text-slate-900 dark:text-white">
                          {owedToMe ? (
                            <>
                              <span className="font-semibold">
                                {transfer.from.display_name}
                              </span>{" "}
                              owes you
                            </>
                          ) : (
                            <>
                              You owe{" "}
                              <span className="font-semibold">
                                {transfer.to.display_name}
                              </span>
                            </>
                          )}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {group.kind === "direct"
                            ? "Direct 1-on-1 IOU"
                            : group.name}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 font-bold tabular-nums ${
                          owedToMe
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {owedToMe ? "+" : "-"}
                        {formatMinor(transfer.amountMinor, group.currency)}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Your Groups Snapshot */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Groups &amp; 1-on-1 ledgers
            </h2>
            <Link
              href="/groups"
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
            >
              <span>View all</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {groups.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900/50">
              <Users
                className="mx-auto h-8 w-8 text-slate-400"
                aria-hidden="true"
              />
              <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
                Create your first group
              </h3>
              <p className="mx-auto mt-1 max-w-sm text-xs text-slate-600 dark:text-slate-400">
                Going out for dinner, planning a trip, or splitting rent? Create
                a group, add friends by name or email, and divide bills in one
                tap.
              </p>
              <Link
                href="/groups"
                className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-500"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Create group</span>
              </Link>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {groups.slice(0, 6).map(({ group, displayTitle, members, myNetMinor }) => (
                <Link
                  key={group.id}
                  href={`/groups/${group.id}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-emerald-500/40 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {displayTitle}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {group.kind === "direct"
                        ? "Direct 1-on-1"
                        : `${members.length} ${members.length === 1 ? "person" : "people"}`}{" "}
                      &middot; {group.currency}
                    </p>
                  </div>
                  <p
                    className={`shrink-0 text-sm font-bold tabular-nums ${
                      myNetMinor > 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : myNetMinor < 0
                          ? "text-rose-600 dark:text-rose-400"
                          : "text-slate-500 dark:text-slate-400"
                    }`}
                  >
                    {myNetMinor > 0
                      ? `+${formatMinor(myNetMinor, group.currency)}`
                      : myNetMinor < 0
                        ? formatMinor(myNetMinor, group.currency)
                        : "Settled"}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Optional Personal Wallets Strip */}
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 text-xs dark:border-slate-800 dark:bg-slate-900/40">
          <div className="flex items-center gap-3">
            <Wallet
              className="h-5 w-5 text-slate-500 dark:text-slate-400"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold text-slate-900 dark:text-white">
                Personal Wallets ({accounts.length})
              </p>
              <p className="text-slate-600 dark:text-slate-400">
                Optional wallet balance:{" "}
                <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                  {formatMinor(personalAccountsNetMinor, currency)}
                </span>
              </p>
            </div>
          </div>
          <Link
            href="/accounts"
            className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-300 px-3 font-medium text-slate-700 transition hover:bg-white dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <span>Open accounts</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </section>
      </div>
    </AppShell>
  );
}
