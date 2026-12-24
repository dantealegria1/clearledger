import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Handshake,
  Receipt,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { ExpenseForm } from "@/components/expense-form";
import {
  addGroupMember,
  deleteSettlement,
  deleteSharedExpense,
  recordSettlement,
  removeGroupMember,
} from "@/app/groups/actions";
import { loadGroupDetail } from "@/lib/groups-data";
import { formatMinor, getMinorUnitDigits } from "@/lib/money";
import { requireAuthenticatedWorkspace } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Group Ledger",
};

type Params = Promise<{ id: string }>;
type SearchParams = Promise<{ message?: string; error?: string }>;

export default async function GroupDetailPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const [{ id: groupId }, query, { supabase, user, workspace, currency }] =
    await Promise.all([
      params,
      searchParams,
      requireAuthenticatedWorkspace(),
    ]);

  const { data: detail, error: loadError } = await loadGroupDetail(
    supabase,
    groupId,
    user.id
  );

  if (loadError) {
    return (
      <AppShell workspaceName={workspace?.name ?? "Personal"} currency={currency}>
        <div className="space-y-4">
          <Link
            href="/groups"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-600 hover:underline dark:text-emerald-400"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to groups</span>
          </Link>
          <div className="rounded-2xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200">
            Could not load group: {loadError}
          </div>
        </div>
      </AppShell>
    );
  }

  if (!detail) {
    notFound();
  }

  const {
    group,
    members,
    myMember,
    displayTitle,
    expenses,
    splitsByExpenseId,
    settlements,
    summary,
    myNetMinor,
  } = detail;

  const isDirect = group.kind === "direct";
  const backHref = isDirect ? "/friends" : "/groups";
  const backLabel = isDirect ? "All friends" : "All groups";

  const SPLIT_LABELS: Record<string, string> = {
    equal: "Equal",
    exact: "Exact",
    percentage: "%",
    shares: "Shares",
  };

  const memberById = new Map(members.map((m) => [m.id, m]));
  const usedMemberIds = new Set<string>();
  for (const exp of expenses) {
    usedMemberIds.add(exp.paid_by_member_id);
    for (const sp of splitsByExpenseId.get(exp.id) ?? []) {
      usedMemberIds.add(sp.member_id);
    }
  }
  for (const st of settlements) {
    usedMemberIds.add(st.from_member_id);
    usedMemberIds.add(st.to_member_id);
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const digits = getMinorUnitDigits(group.currency);
  const amountPlaceholder = digits === 0 ? "250" : "250.00";
  const defaultPayerId = myMember?.id ?? members[0]?.id ?? "";

  return (
    <AppShell workspaceName={workspace?.name ?? "Personal"} currency={currency}>
      <div className="space-y-6">
        {/* Back & Group Header */}
        <div>
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{backLabel}</span>
          </Link>

          <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {displayTitle}
                </h1>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {group.currency}
                </span>
                {isDirect && (
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                    Direct 1-on-1
                  </span>
                )}
              </div>
              {group.description && !isDirect && (
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  {group.description}
                </p>
              )}
            </div>

            <div className="text-right">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isDirect ? "Total logged" : "Total group spend"}
              </p>
              <p className="text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                {formatMinor(summary.totalSpentMinor, group.currency)}
              </p>
            </div>
          </div>
        </div>

        {/* Alerts */}
        {query.error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-300 bg-rose-50 p-3.5 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200"
          >
            {query.error}
          </div>
        )}

        {query.message && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-200"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{query.message}</span>
          </div>
        )}

        {/* Your Position Hero */}
        <section className="rounded-2xl border border-slate-200 bg-slate-900 p-5 text-white shadow-sm dark:border-slate-800">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            {isDirect
              ? `Your balance with ${displayTitle}`
              : `Your balance in ${displayTitle}`}
          </p>
          <p
            className={`mt-1.5 text-2xl font-bold tabular-nums sm:text-3xl ${
              myNetMinor > 0
                ? "text-emerald-400"
                : myNetMinor < 0
                  ? "text-rose-400"
                  : "text-white"
            }`}
          >
            {myNetMinor > 0
              ? `You are owed ${formatMinor(myNetMinor, group.currency)}`
              : myNetMinor < 0
                ? `You owe ${formatMinor(Math.abs(myNetMinor), group.currency)}`
                : "You are all settled up"}
          </p>
        </section>

        {/* Who Owes Whom (Simplified Settlements) */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Handshake
                className="h-4 w-4 text-emerald-500"
                aria-hidden="true"
              />
              <span>Who owes whom</span>
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Simplified balances
            </span>
          </div>

          {summary.transfers.length === 0 ? (
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
              Everyone in this group is settled up — no pending balances.
            </p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {summary.transfers.map((transfer) => {
                const isFromMe = myMember?.id === transfer.from.id;
                const isToMe = myMember?.id === transfer.to.id;
                return (
                  <li
                    key={`${transfer.from.id}-${transfer.to.id}`}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-950/60"
                  >
                    <div className="flex flex-wrap items-center gap-1.5 text-sm">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {isFromMe ? "You" : transfer.from.display_name}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {isFromMe ? "owe" : "owes"}
                      </span>
                      <ArrowRight
                        className="h-3.5 w-3.5 text-slate-400"
                        aria-hidden="true"
                      />
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {isToMe ? "You" : transfer.to.display_name}
                      </span>
                      <span
                        className={`ml-1 font-bold tabular-nums ${
                          isToMe
                            ? "text-emerald-600 dark:text-emerald-400"
                            : isFromMe
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-slate-900 dark:text-white"
                        }`}
                      >
                        {formatMinor(transfer.amountMinor, group.currency)}
                      </span>
                    </div>

                    <form action={recordSettlement}>
                      <input type="hidden" name="groupId" value={group.id} />
                      <input
                        type="hidden"
                        name="currency"
                        value={group.currency}
                      />
                      <input
                        type="hidden"
                        name="fromMemberId"
                        value={transfer.from.id}
                      />
                      <input
                        type="hidden"
                        name="toMemberId"
                        value={transfer.to.id}
                      />
                      <input
                        type="hidden"
                        name="amountMinor"
                        value={String(transfer.amountMinor)}
                      />
                      <input type="hidden" name="settledAt" value={todayIso} />
                      <button
                        type="submit"
                        className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-semibold text-white transition hover:bg-emerald-500 sm:w-auto"
                      >
                        <CheckCircle2
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        <span>Settle up</span>
                      </button>
                    </form>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Custom / Partial Payment Form */}
          {members.length >= 2 && (
            <details className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
              <summary className="cursor-pointer text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400">
                Record a custom or partial payment
              </summary>
              <form
                action={recordSettlement}
                className="mt-3 grid gap-3 sm:grid-cols-12 sm:items-end"
              >
                <input type="hidden" name="groupId" value={group.id} />
                <input type="hidden" name="currency" value={group.currency} />
                <input type="hidden" name="settledAt" value={todayIso} />

                <div className="sm:col-span-3">
                  <label
                    htmlFor="settle-from"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Who paid?
                  </label>
                  <select
                    id="settle-from"
                    name="fromMemberId"
                    defaultValue={members[0]?.id}
                    className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.display_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <label
                    htmlFor="settle-to"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Paid to
                  </label>
                  <select
                    id="settle-to"
                    name="toMemberId"
                    defaultValue={members[1]?.id ?? members[0]?.id}
                    className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.display_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <label
                    htmlFor="settle-amount"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Amount ({group.currency})
                  </label>
                  <input
                    id="settle-amount"
                    name="amount"
                    type="text"
                    inputMode="decimal"
                    required
                    placeholder={amountPlaceholder}
                    className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm text-slate-900 dark:border-slate-700 dark:text-white"
                  />
                </div>

                <div className="sm:col-span-3">
                  <button
                    type="submit"
                    className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                  >
                    Save payment
                  </button>
                </div>
              </form>
            </details>
          )}
        </section>

        {/* Add Shared Expense */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Receipt className="h-4 w-4 text-emerald-500" aria-hidden="true" />
            <span>Add &amp; split an expense</span>
          </h2>
          <ExpenseForm
            groupId={group.id}
            currency={group.currency}
            members={members}
            defaultPayerId={defaultPayerId}
            todayIso={todayIso}
          />
        </section>

        {/* Participants / Friends */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Users className="h-4 w-4 text-emerald-500" aria-hidden="true" />
            <span>Participants ({members.length})</span>
          </h2>

          <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {summary.balances.map(({ member, netMinor, totalPaidMinor }) => {
              const isMe = member.user_id === user.id;
              const canRemove =
                !isMe && !usedMemberIds.has(member.id) && member.role !== "owner";
              return (
                <div
                  key={member.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-slate-900 dark:text-white">
                        {member.display_name}
                      </span>
                      {isMe && (
                        <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                          You
                        </span>
                      )}
                      {member.user_id && !isMe && (
                        <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[11px] font-medium text-sky-700 dark:text-sky-300">
                          ClearLedger user
                        </span>
                      )}
                      {!member.user_id && (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                          Friend{member.invited_email ? ` · ${member.invited_email}` : ""}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Paid {formatMinor(totalPaidMinor, group.currency)}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`text-sm font-semibold tabular-nums ${
                        netMinor > 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : netMinor < 0
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-slate-500 dark:text-slate-400"
                      }`}
                    >
                      {netMinor > 0
                        ? `+${formatMinor(netMinor, group.currency)}`
                        : netMinor < 0
                          ? formatMinor(netMinor, group.currency)
                          : "Settled"}
                    </span>

                    {canRemove && (
                      <form action={removeGroupMember}>
                        <input type="hidden" name="groupId" value={group.id} />
                        <input
                          type="hidden"
                          name="memberId"
                          value={member.id}
                        />
                        <button
                          type="submit"
                          aria-label={`Remove ${member.display_name}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Add friend / member (multi-person groups only) */}
          {!isDirect && (
            <form
              action={addGroupMember}
              className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-12 sm:items-end dark:border-slate-800"
            >
              <input type="hidden" name="groupId" value={group.id} />
              <div className="sm:col-span-4">
                <label
                  htmlFor="member-name"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Friend name
                </label>
                <input
                  id="member-name"
                  name="displayName"
                  type="text"
                  required
                  maxLength={80}
                  placeholder="e.g. Carlos"
                  className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:text-white"
                />
              </div>

              <div className="sm:col-span-5">
                <label
                  htmlFor="member-email"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Email (optional — links ClearLedger account)
                </label>
                <input
                  id="member-email"
                  name="email"
                  type="email"
                  placeholder="carlos@example.com"
                  className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:text-white"
                />
              </div>

              <div className="sm:col-span-3">
                <button
                  type="submit"
                  className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-100 dark:border-slate-700 dark:text-white dark:hover:bg-slate-800"
                >
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  <span>Add person</span>
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Expense History */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Shared expenses ({expenses.length})
          </h2>

          {expenses.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-400">
              No shared expenses recorded yet. Add your first tab above!
            </div>
          ) : (
            <div className="space-y-2.5">
              {expenses.map((expense) => {
                const payer = memberById.get(expense.paid_by_member_id);
                const expSplits = splitsByExpenseId.get(expense.id) ?? [];
                const splitSummary =
                  expense.split_type === "equal"
                    ? expSplits
                        .map(
                          (s) =>
                            memberById.get(s.member_id)?.display_name ?? "?"
                        )
                        .join(", ")
                    : expSplits
                        .map((s) => {
                          const name =
                            memberById.get(s.member_id)?.display_name ?? "?";
                          return `${name} ${formatMinor(s.owed_minor, group.currency)}`;
                        })
                        .join(" · ");
                const mySplit = myMember
                  ? expSplits.find((s) => s.member_id === myMember.id)
                  : undefined;

                return (
                  <div
                    key={expense.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                          {expense.description}
                        </h3>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {SPLIT_LABELS[expense.split_type] ?? expense.split_type}
                        </span>
                        <span className="text-xs text-slate-400">
                          {expense.expense_date}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                        Paid by{" "}
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {payer?.id === myMember?.id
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

                    <div className="flex items-center justify-between gap-3 sm:justify-end">
                      <div className="text-left sm:text-right">
                        <p className="text-base font-bold tabular-nums text-slate-900 dark:text-white">
                          {formatMinor(expense.amount_minor, group.currency)}
                        </p>
                        {mySplit && (
                          <p className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                            Your share:{" "}
                            {formatMinor(mySplit.owed_minor, group.currency)}
                          </p>
                        )}
                      </div>

                      <form action={deleteSharedExpense}>
                        <input type="hidden" name="groupId" value={group.id} />
                        <input
                          type="hidden"
                          name="expenseId"
                          value={expense.id}
                        />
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
              })}
            </div>
          )}
        </section>

        {/* Settlements History */}
        {settlements.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Recorded settlements ({settlements.length})
            </h2>
            <div className="space-y-2">
              {settlements.map((st) => {
                const from = memberById.get(st.from_member_id);
                const to = memberById.get(st.to_member_id);
                return (
                  <div
                    key={st.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200/70 bg-emerald-50/40 px-4 py-3 text-sm dark:border-emerald-900/50 dark:bg-emerald-950/20"
                  >
                    <div>
                      <p className="text-slate-800 dark:text-slate-200">
                        <span className="font-semibold">
                          {from?.id === myMember?.id
                            ? "You"
                            : (from?.display_name ?? "?")}
                        </span>{" "}
                        paid{" "}
                        <span className="font-semibold">
                          {to?.id === myMember?.id
                            ? "You"
                            : (to?.display_name ?? "?")}
                        </span>{" "}
                        <span className="font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                          {formatMinor(st.amount_minor, group.currency)}
                        </span>
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {st.settled_at}
                        {st.notes ? ` · ${st.notes}` : ""}
                      </p>
                    </div>

                    <form action={deleteSettlement}>
                      <input type="hidden" name="groupId" value={group.id} />
                      <input
                        type="hidden"
                        name="settlementId"
                        value={st.id}
                      />
                      <button
                        type="submit"
                        aria-label="Delete settlement"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </form>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
