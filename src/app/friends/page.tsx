import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Handshake,
  Plus,
  UserRound,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { recordSettlement } from "@/app/groups/actions";
import { loadUserGroupsOverview } from "@/lib/groups-data";
import {
  formatMinor,
  getMinorUnitDigits,
  SUPPORTED_CURRENCIES,
} from "@/lib/money";
import { requireAuthenticatedWorkspace } from "@/lib/workspace";
import { createDirectIou } from "./actions";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Friends & IOUs",
};

type SearchParams = Promise<{
  message?: string;
  error?: string;
}>;

export default async function FriendsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const [{ supabase, user, workspace, currency }, params] = await Promise.all([
    requireAuthenticatedWorkspace(),
    searchParams,
  ]);

  const { groups, directIousSupported, error: loadError } =
    await loadUserGroupsOverview(supabase, user.id);

  const directLedgers = groups.filter((g) => g.group.kind === "direct");
  const todayIso = new Date().toISOString().slice(0, 10);
  const digits = getMinorUnitDigits(currency);
  const amountPlaceholder = digits === 0 ? "500" : "500.00";

  return (
    <AppShell workspaceName={workspace?.name ?? "Personal"} currency={currency}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Friends &amp; 1-on-1 IOUs
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Track money lent to or borrowed from a friend outside of any group
            — and settle up in one tap.
          </p>
        </div>

        {!directIousSupported && (
          <div className="rounded-2xl border border-amber-300/70 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-200">
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold">Migration 0004 required</p>
                <p className="mt-1">
                  Run{" "}
                  <code>supabase/migrations/0004_direct_ious.sql</code> in your
                  Supabase SQL Editor and refresh to enable direct 1-on-1 friend
                  IOUs.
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

        {/* Log 1-on-1 IOU Form */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Plus className="h-4 w-4 text-emerald-500" aria-hidden="true" />
            <span>Log a 1-on-1 IOU</span>
          </h2>
          <form
            action={createDirectIou}
            className="mt-4 grid gap-3 sm:grid-cols-12"
          >
            <div className="sm:col-span-4">
              <label
                htmlFor="iou-friend-name"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Friend name
              </label>
              <input
                id="iou-friend-name"
                name="friendName"
                type="text"
                required
                maxLength={80}
                placeholder="e.g. Carlos"
                className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:text-white"
              />
            </div>

            <div className="sm:col-span-5">
              <label
                htmlFor="iou-friend-email"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Friend email (optional — links ClearLedger account)
              </label>
              <input
                id="iou-friend-email"
                name="friendEmail"
                type="email"
                placeholder="carlos@example.com"
                className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:text-white"
              />
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="iou-currency"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Currency
              </label>
              <select
                id="iou-currency"
                name="currency"
                defaultValue={currency}
                className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-5">
              <label
                htmlFor="iou-desc"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Description
              </label>
              <input
                id="iou-desc"
                name="description"
                type="text"
                required
                maxLength={140}
                placeholder="e.g. Lent cash, Uber ride, Concert ticket"
                className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:text-white"
              />
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="iou-amount"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Amount
              </label>
              <input
                id="iou-amount"
                name="amount"
                type="text"
                inputMode="decimal"
                required
                placeholder={amountPlaceholder}
                className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:text-white"
              />
            </div>

            <div className="sm:col-span-4">
              <label
                htmlFor="iou-direction"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Who owes whom?
              </label>
              <select
                id="iou-direction"
                name="direction"
                defaultValue="they_owe_me"
                className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                <option value="they_owe_me">
                  They owe me the full amount
                </option>
                <option value="i_owe_them">I owe them the full amount</option>
                <option value="split_i_paid">I paid — split 50/50</option>
                <option value="split_they_paid">They paid — split 50/50</option>
              </select>
            </div>

            <div className="sm:col-span-4">
              <label
                htmlFor="iou-date"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Date
              </label>
              <input
                id="iou-date"
                name="expenseDate"
                type="date"
                defaultValue={todayIso}
                className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:text-white"
              />
            </div>

            <div className="sm:col-span-5">
              <label
                htmlFor="iou-notes"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Note (optional)
              </label>
              <input
                id="iou-notes"
                name="notes"
                type="text"
                maxLength={400}
                placeholder="Optional details"
                className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:text-white"
              />
            </div>

            <div className="flex items-end sm:col-span-3">
              <button
                type="submit"
                disabled={!directIousSupported}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Handshake className="h-4 w-4" aria-hidden="true" />
                <span>Save IOU</span>
              </button>
            </div>
          </form>
        </section>

        {/* Direct 1-on-1 Friend Ledgers */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Your 1-on-1 balances ({directLedgers.length})
          </h2>

          {directLedgers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900/40">
              <UserRound
                className="mx-auto h-8 w-8 text-slate-400"
                aria-hidden="true"
              />
              <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
                No direct 1-on-1 IOUs yet
              </h3>
              <p className="mx-auto mt-1 max-w-sm text-xs text-slate-600 dark:text-slate-400">
                Lent a friend cash or split a quick Uber without creating a full
                group? Record it above and ClearLedger tracks your running
                balance with them.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {directLedgers.map(
                ({
                  group,
                  displayTitle,
                  otherMember,
                  myTransfers,
                  myNetMinor,
                  expenseCount,
                }) => {
                  const openTransfer = myTransfers[0];
                  return (
                    <div
                      key={group.id}
                      className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900"
                    >
                      <Link
                        href={`/groups/${group.id}`}
                        className="group flex min-w-0 flex-1 items-center gap-3.5"
                      >
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                          <UserRound className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="truncate text-sm font-semibold text-slate-900 group-hover:text-emerald-600 dark:text-white dark:group-hover:text-emerald-400">
                              {displayTitle}
                            </h3>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                              {group.currency}
                            </span>
                            {otherMember?.user_id && (
                              <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[11px] font-medium text-sky-700 dark:text-sky-300">
                                ClearLedger user
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {expenseCount}{" "}
                            {expenseCount === 1 ? "entry" : "entries"}
                            {otherMember?.invited_email
                              ? ` · ${otherMember.invited_email}`
                              : ""}
                          </p>
                        </div>
                      </Link>

                      <div className="flex items-center justify-between gap-3 sm:justify-end">
                        <div className="text-left sm:text-right">
                          {myNetMinor > 0 ? (
                            <>
                              <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                                Owes you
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
                                {formatMinor(
                                  Math.abs(myNetMinor),
                                  group.currency
                                )}
                              </p>
                            </>
                          ) : (
                            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                              Settled up
                            </span>
                          )}
                        </div>

                        {openTransfer ? (
                          <form action={recordSettlement}>
                            <input
                              type="hidden"
                              name="groupId"
                              value={group.id}
                            />
                            <input
                              type="hidden"
                              name="currency"
                              value={group.currency}
                            />
                            <input
                              type="hidden"
                              name="fromMemberId"
                              value={openTransfer.from.id}
                            />
                            <input
                              type="hidden"
                              name="toMemberId"
                              value={openTransfer.to.id}
                            />
                            <input
                              type="hidden"
                              name="amountMinor"
                              value={String(openTransfer.amountMinor)}
                            />
                            <input
                              type="hidden"
                              name="settledAt"
                              value={todayIso}
                            />
                            <button
                              type="submit"
                              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-semibold text-white transition hover:bg-emerald-500"
                            >
                              <CheckCircle2
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              <span>Settle</span>
                            </button>
                          </form>
                        ) : (
                          <Link
                            href={`/groups/${group.id}`}
                            className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                          >
                            <span>Open</span>
                            <ArrowRight
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                }
              )}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
