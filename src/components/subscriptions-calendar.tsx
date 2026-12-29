"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Pencil,
  Play,
  Plus,
  Send,
  Trash2,
  X,
} from "lucide-react";
import {
  createSubscription,
  deleteSubscription,
  postSubscriptionToGroup,
  toggleSubscriptionActive,
  updateSubscription,
} from "@/app/subscriptions/actions";
import {
  formatMinor,
  minorToEditableInput,
  SUPPORTED_CURRENCIES,
} from "@/lib/money";
import {
  BADGE_COLOR_STYLES,
  buildCalendarCells,
  getSubscriptionOccurrencesForMonth,
  MONTH_NAMES,
  SUBSCRIPTION_BADGE_COLORS,
  WEEKDAY_FULL,
  WEEKDAY_SHORT,
  type SubscriptionBadgeColor,
  type SubscriptionCadence,
  type SubscriptionRow,
} from "@/lib/subscriptions";

interface LinkedGroupOption {
  id: string;
  name: string;
  currency: string;
  kind: "group" | "direct";
}

interface SubscriptionsCalendarProps {
  subscriptions: SubscriptionRow[];
  groups: LinkedGroupOption[];
  defaultCurrency: string;
  initialYear: number;
  initialMonthIndex0: number;
}

type SortMode = "date" | "amount";

const SPIRAL_PINS = Array.from({ length: 12 }, (_, i) => i);

export function SubscriptionsCalendar({
  subscriptions,
  groups,
  defaultCurrency,
  initialYear,
  initialMonthIndex0,
}: SubscriptionsCalendarProps) {
  const [year, setYear] = useState(initialYear);
  const [monthIndex0, setMonthIndex0] = useState(initialMonthIndex0);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<SortMode>("date");
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingSub, setEditingSub] = useState<SubscriptionRow | null>(null);

  const groupMap = useMemo(
    () => new Map(groups.map((g) => [g.id, g])),
    [groups]
  );

  const cells = useMemo(
    () => buildCalendarCells(year, monthIndex0),
    [year, monthIndex0]
  );

  const monthOccurrences = useMemo(
    () => getSubscriptionOccurrencesForMonth(subscriptions, year, monthIndex0),
    [subscriptions, year, monthIndex0]
  );

  const occurrencesByDay = useMemo(() => {
    const map = new Map<number, typeof monthOccurrences>();
    for (const occ of monthOccurrences) {
      const list = map.get(occ.day) ?? [];
      list.push(occ);
      map.set(occ.day, list);
    }
    return map;
  }, [monthOccurrences]);

  // Totals grouped by currency for the currently viewed month
  const monthTotals = useMemo(() => {
    const totals = new Map<string, number>();
    for (const occ of monthOccurrences) {
      const cur = occ.subscription.currency;
      totals.set(cur, (totals.get(cur) ?? 0) + occ.subscription.amount_minor);
    }
    return totals;
  }, [monthOccurrences]);

  const primaryTotalMinor = monthTotals.get(defaultCurrency) ?? 0;
  const extraCurrencyTotals = useMemo(
    () =>
      Array.from(monthTotals.entries()).filter(
        ([code]) => code !== defaultCurrency
      ),
    [monthTotals, defaultCurrency]
  );

  const displayedOccurrences = useMemo(() => {
    const filtered =
      selectedDay === null
        ? monthOccurrences
        : monthOccurrences.filter((o) => o.day === selectedDay);

    if (sortBy === "amount") {
      return [...filtered].sort(
        (a, b) => b.subscription.amount_minor - a.subscription.amount_minor
      );
    }
    return filtered;
  }, [monthOccurrences, selectedDay, sortBy]);

  const pausedSubscriptions = useMemo(
    () => subscriptions.filter((s) => !s.is_active),
    [subscriptions]
  );

  const shiftMonth = (delta: number) => {
    const next = new Date(Date.UTC(year, monthIndex0 + delta, 1));
    setYear(next.getUTCFullYear());
    setMonthIndex0(next.getUTCMonth());
    setSelectedDay(null);
  };

  const isViewingCurrentMonth =
    year === initialYear && monthIndex0 === initialMonthIndex0;

  return (
    <div className="space-y-6">
      {/* Hero Monthly Total (matching screenshot header) */}
      <section className="text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
          Subscriptions &amp; Recurring Bills
        </p>
        <p className="mt-2 text-4xl font-bold tracking-tight tabular-nums text-slate-900 sm:text-5xl dark:text-white">
          {formatMinor(primaryTotalMinor, defaultCurrency)}
        </p>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Due in {MONTH_NAMES[monthIndex0]} {year}
        </p>
        {extraCurrencyTotals.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
            {extraCurrencyTotals.map(([code, minor]) => (
              <span
                key={code}
                className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium tabular-nums text-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                + {formatMinor(minor, code)} ({code})
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Spiral-Notebook Visual Monthly Calendar Card */}
      <section className="relative mx-auto max-w-xl pt-3">
        {/* Metallic spiral binding pins */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-6 top-0 z-10 flex items-center justify-between"
        >
          {SPIRAL_PINS.map((pin) => (
            <div key={pin} className="flex flex-col items-center">
              <div className="h-5 w-1.5 rounded-full bg-gradient-to-b from-slate-300 via-slate-400 to-slate-600 shadow-sm dark:from-slate-400 dark:via-slate-500 dark:to-slate-700" />
              <div className="-mt-1 h-2 w-2.5 rounded-full bg-slate-950/60 dark:bg-black/80" />
            </div>
          ))}
        </div>

        <div className="rounded-3xl border border-slate-200 bg-slate-900 p-4 pt-6 text-white shadow-lg sm:p-5 sm:pt-7 dark:border-slate-800">
          {/* Month Switcher */}
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold tracking-tight text-white">
                {MONTH_NAMES[monthIndex0]}{" "}
                <span className="font-normal text-slate-400">{year}</span>
              </h2>
              {!isViewingCurrentMonth && (
                <button
                  type="button"
                  onClick={() => {
                    setYear(initialYear);
                    setMonthIndex0(initialMonthIndex0);
                    setSelectedDay(null);
                  }}
                  className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-emerald-400 transition hover:bg-slate-700"
                >
                  Today
                </button>
              )}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-300 transition hover:bg-slate-800 hover:text-white"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-300 transition hover:bg-slate-800 hover:text-white"
              >
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Weekday Row */}
          <div className="mt-4 grid grid-cols-7 text-center text-[11px] font-medium text-slate-400">
            {WEEKDAY_SHORT.map((wd) => (
              <div key={wd} className="py-1">
                {wd}
              </div>
            ))}
          </div>

          {/* Calendar Grid */}
          <div className="mt-1 grid grid-cols-7 gap-y-1.5">
            {cells.map((cell) => {
              if (!cell.inCurrentMonth) {
                return (
                  <div
                    key={cell.dateIso}
                    className="flex h-12 items-center justify-center text-sm text-slate-600"
                  >
                    {cell.day}
                  </div>
                );
              }

              const dayItems = occurrencesByDay.get(cell.day) ?? [];
              const isSelected = selectedDay === cell.day;
              const leadSub = dayItems[0]?.subscription;
              const extraCount = dayItems.length - 1;

              if (leadSub) {
                const badgeStyle = BADGE_COLOR_STYLES[leadSub.badge_color];
                return (
                  <button
                    key={cell.dateIso}
                    type="button"
                    onClick={() =>
                      setSelectedDay(isSelected ? null : cell.day)
                    }
                    title={dayItems.map((d) => d.subscription.name).join(", ")}
                    className={`relative mx-auto flex h-12 w-12 items-center justify-center rounded-2xl transition ${
                      isSelected
                        ? "ring-2 ring-emerald-400 ring-offset-2 ring-offset-slate-900"
                        : "hover:scale-105"
                    }`}
                  >
                    <span
                      className={`flex h-10 w-10 items-center justify-center rounded-xl text-sm font-bold shadow-sm ${badgeStyle.bg}`}
                    >
                      {leadSub.badge_text}
                    </span>

                    {extraCount > 0 && (
                      <span className="absolute -left-0.5 -top-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-white px-1 text-[10px] font-bold text-slate-950 shadow">
                        +{extraCount}
                      </span>
                    )}

                    <span className="absolute -bottom-0.5 -right-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-slate-950 px-1 text-[10px] font-semibold text-slate-200 ring-1 ring-slate-700">
                      {cell.day}
                    </span>
                  </button>
                );
              }

              return (
                <button
                  key={cell.dateIso}
                  type="button"
                  onClick={() => setSelectedDay(isSelected ? null : cell.day)}
                  className={`mx-auto flex h-12 w-10 items-center justify-center rounded-xl text-sm font-medium transition ${
                    isSelected
                      ? "bg-slate-800 text-emerald-400 ring-1 ring-emerald-500/50"
                      : "text-slate-200 hover:bg-slate-800/70"
                  }`}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Upcoming Header + Add Button + Sort Selector */}
      <section className="mx-auto max-w-xl space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {selectedDay !== null
                ? `Due on ${MONTH_NAMES[monthIndex0]} ${selectedDay}`
                : "Upcoming"}
            </h2>
            {selectedDay !== null && (
              <button
                type="button"
                onClick={() => setSelectedDay(null)}
                className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
              >
                Show all month
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setEditingSub(null);
                setShowAddForm((prev) => !prev);
              }}
              aria-label="Add subscription"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-slate-900 text-white shadow-sm transition hover:bg-emerald-600 dark:bg-white dark:text-slate-950 dark:hover:bg-emerald-400"
            >
              {showAddForm ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Plus className="h-5 w-5" aria-hidden="true" />
              )}
            </button>

            <select
              aria-label="Sort subscriptions"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortMode)}
              className="min-h-10 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
            >
              <option value="date">By date</option>
              <option value="amount">By amount</option>
            </select>
          </div>
        </div>

        {/* Add or Edit Subscription Form */}
        {(showAddForm || editingSub) && (
          <SubscriptionFormCard
            key={editingSub?.id ?? "new"}
            initialSub={editingSub}
            groups={groups}
            defaultCurrency={defaultCurrency}
            defaultMonth={monthIndex0 + 1}
            defaultDay={selectedDay ?? 1}
            onClose={() => {
              setShowAddForm(false);
              setEditingSub(null);
            }}
          />
        )}

        {/* Upcoming List */}
        {displayedOccurrences.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900/40">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              {selectedDay !== null
                ? "Nothing due on this day"
                : `No subscriptions due in ${MONTH_NAMES[monthIndex0]}`}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Tap the + button above to add personal or shared recurring bills
              like ChatGPT Plus, Google One, Netflix, or rent.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {displayedOccurrences.map((occ) => {
              const sub = occ.subscription;
              const badgeStyle = BADGE_COLOR_STYLES[sub.badge_color];
              const linkedGroup = sub.group_id
                ? groupMap.get(sub.group_id)
                : null;

              return (
                <div
                  key={occ.key}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-base font-bold shadow-sm ${badgeStyle.bg}`}
                    >
                      {sub.badge_text}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {sub.name}
                        </h3>
                        {linkedGroup && (
                          <Link
                            href={`/groups/${linkedGroup.id}`}
                            className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-700 hover:underline dark:text-emerald-300"
                          >
                            {linkedGroup.name}
                          </Link>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {occ.shortDateLabel}
                        {sub.cadence !== "monthly" ? ` · ${sub.cadence}` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 sm:justify-end">
                    <p className="mr-1 text-base font-bold tabular-nums text-slate-900 dark:text-white">
                      {formatMinor(sub.amount_minor, sub.currency)}
                    </p>

                    <div className="flex items-center gap-1">
                      {linkedGroup && (
                        <form action={postSubscriptionToGroup}>
                          <input
                            type="hidden"
                            name="subscriptionId"
                            value={sub.id}
                          />
                          <input
                            type="hidden"
                            name="occurrenceDate"
                            value={occ.dateIso}
                          />
                          <button
                            type="submit"
                            title={`Post this charge to ${linkedGroup.name}`}
                            className="inline-flex min-h-9 items-center gap-1 rounded-xl bg-emerald-600/15 px-2.5 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-600/25 dark:text-emerald-300"
                          >
                            <Send className="h-3 w-3" aria-hidden="true" />
                            <span>Log</span>
                          </button>
                        </form>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setShowAddForm(false);
                          setEditingSub(sub);
                        }}
                        aria-label={`Edit ${sub.name}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>

                      <form action={toggleSubscriptionActive}>
                        <input type="hidden" name="id" value={sub.id} />
                        <input type="hidden" name="isActive" value="false" />
                        <button
                          type="submit"
                          aria-label={`Pause ${sub.name}`}
                          title="Pause subscription"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                        >
                          <Pause className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </form>

                      <form action={deleteSubscription}>
                        <input type="hidden" name="id" value={sub.id} />
                        <button
                          type="submit"
                          aria-label={`Delete ${sub.name}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </form>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Paused Subscriptions */}
        {pausedSubscriptions.length > 0 && (
          <div className="space-y-2 pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Paused ({pausedSubscriptions.length})
            </h3>
            {pausedSubscriptions.map((sub) => {
              const badgeStyle = BADGE_COLOR_STYLES[sub.badge_color];
              return (
                <div
                  key={sub.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/70 bg-slate-50/70 p-3 opacity-75 dark:border-slate-800 dark:bg-slate-900/40"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${badgeStyle.bg}`}
                    >
                      {sub.badge_text}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-700 dark:text-slate-300">
                        {sub.name}
                      </p>
                      <p className="text-xs tabular-nums text-slate-500">
                        {formatMinor(sub.amount_minor, sub.currency)} &middot;{" "}
                        {sub.cadence}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <form action={toggleSubscriptionActive}>
                      <input type="hidden" name="id" value={sub.id} />
                      <input type="hidden" name="isActive" value="true" />
                      <button
                        type="submit"
                        aria-label={`Resume ${sub.name}`}
                        className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-300 px-2.5 text-xs font-medium text-slate-700 hover:bg-white dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Resume</span>
                      </button>
                    </form>
                    <form action={deleteSubscription}>
                      <input type="hidden" name="id" value={sub.id} />
                      <button
                        type="submit"
                        aria-label={`Delete ${sub.name}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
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
    </div>
  );
}

interface SubscriptionFormCardProps {
  initialSub: SubscriptionRow | null;
  groups: LinkedGroupOption[];
  defaultCurrency: string;
  defaultMonth: number;
  defaultDay: number;
  onClose: () => void;
}

function SubscriptionFormCard({
  initialSub,
  groups,
  defaultCurrency,
  defaultMonth,
  defaultDay,
  onClose,
}: SubscriptionFormCardProps) {
  const [cadence, setCadence] = useState<SubscriptionCadence>(
    initialSub?.cadence ?? "monthly"
  );
  const [badgeColor, setBadgeColor] = useState<SubscriptionBadgeColor>(
    initialSub?.badge_color ?? "emerald"
  );

  return (
    <form
      action={initialSub ? updateSubscription : createSubscription}
      onSubmit={onClose}
      className="space-y-4 rounded-2xl border border-emerald-500/40 bg-white p-5 shadow-sm dark:bg-slate-900"
    >
      {initialSub && <input type="hidden" name="id" value={initialSub.id} />}
      <input type="hidden" name="badgeColor" value={badgeColor} />

      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
          {initialSub ? "Edit subscription" : "New subscription"}
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close form"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-12">
        <div className="sm:col-span-6">
          <label
            htmlFor="sub-name"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Name
          </label>
          <input
            id="sub-name"
            name="name"
            type="text"
            required
            maxLength={80}
            defaultValue={initialSub?.name ?? ""}
            placeholder="e.g. ChatGPT Plus (mitad), Google One"
            className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:text-white"
          />
        </div>

        <div className="sm:col-span-3">
          <label
            htmlFor="sub-amount"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Amount
          </label>
          <input
            id="sub-amount"
            name="amount"
            type="text"
            inputMode="decimal"
            required
            defaultValue={
              initialSub
                ? minorToEditableInput(
                    initialSub.amount_minor,
                    initialSub.currency
                  )
                : ""
            }
            placeholder="10.00"
            className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:text-white"
          />
        </div>

        <div className="sm:col-span-3">
          <label
            htmlFor="sub-currency"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Currency
          </label>
          <select
            id="sub-currency"
            name="currency"
            defaultValue={initialSub?.currency ?? defaultCurrency}
            className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            {SUPPORTED_CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-4">
          <label
            htmlFor="sub-cadence"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Frequency
          </label>
          <select
            id="sub-cadence"
            name="cadence"
            value={cadence}
            onChange={(e) => setCadence(e.target.value as SubscriptionCadence)}
            className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            <option value="monthly">Monthly</option>
            <option value="yearly">Yearly</option>
            <option value="weekly">Weekly</option>
          </select>
        </div>

        {cadence === "yearly" && (
          <div className="sm:col-span-4">
            <label
              htmlFor="sub-month"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Billing month
            </label>
            <select
              id="sub-month"
              name="billingMonth"
              defaultValue={initialSub?.billing_month ?? defaultMonth}
              className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              {MONTH_NAMES.map((m, idx) => (
                <option key={m} value={idx + 1}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className={cadence === "yearly" ? "sm:col-span-4" : "sm:col-span-4"}>
          <label
            htmlFor="sub-day"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            {cadence === "weekly" ? "Day of week" : "Billing day (1–31)"}
          </label>
          {cadence === "weekly" ? (
            <select
              id="sub-day"
              name="billingDay"
              defaultValue={
                initialSub && initialSub.billing_day <= 7
                  ? initialSub.billing_day
                  : 1
              }
              className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              {WEEKDAY_FULL.map((w, idx) => (
                <option key={w} value={idx + 1}>
                  {w}
                </option>
              ))}
            </select>
          ) : (
            <input
              id="sub-day"
              name="billingDay"
              type="number"
              min={1}
              max={31}
              required
              defaultValue={initialSub?.billing_day ?? defaultDay}
              className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:text-white"
            />
          )}
        </div>

        <div className={cadence === "yearly" ? "sm:col-span-4" : "sm:col-span-4"}>
          <label
            htmlFor="sub-badge-text"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Calendar icon (1–2 chars)
          </label>
          <input
            id="sub-badge-text"
            name="badgeText"
            type="text"
            maxLength={3}
            defaultValue={initialSub?.badge_text ?? ""}
            placeholder="C, 1, N"
            className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm uppercase text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:text-white"
          />
        </div>

        <div className="sm:col-span-12">
          <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Badge color
          </span>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {SUBSCRIPTION_BADGE_COLORS.map((color) => {
              const selected = badgeColor === color;
              return (
                <button
                  key={color}
                  type="button"
                  onClick={() => setBadgeColor(color)}
                  aria-label={BADGE_COLOR_STYLES[color].label}
                  className={`h-8 w-8 rounded-full transition ${
                    BADGE_COLOR_STYLES[color].dot
                  } ${
                    selected
                      ? "ring-2 ring-slate-900 ring-offset-2 dark:ring-white dark:ring-offset-slate-900"
                      : "opacity-75 hover:opacity-100"
                  }`}
                />
              );
            })}
          </div>
        </div>

        <div className="sm:col-span-6">
          <label
            htmlFor="sub-group"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Linked group / friend (optional — for shared bills)
          </label>
          <select
            id="sub-group"
            name="groupId"
            defaultValue={initialSub?.group_id ?? ""}
            className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            <option value="">Personal only</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name} ({g.currency})
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-6">
          <label
            htmlFor="sub-notes"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Notes (optional)
          </label>
          <input
            id="sub-notes"
            name="notes"
            type="text"
            maxLength={240}
            defaultValue={initialSub?.notes ?? ""}
            placeholder="e.g. Split 50/50 with Carlos"
            className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:text-white"
          />
        </div>
      </div>

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 px-4 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white transition hover:bg-emerald-500"
        >
          {initialSub ? "Save changes" : "Add subscription"}
        </button>
      </div>
    </form>
  );
}
