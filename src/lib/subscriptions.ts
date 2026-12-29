export const SUBSCRIPTION_CADENCES = ["monthly", "yearly", "weekly"] as const;
export type SubscriptionCadence = (typeof SUBSCRIPTION_CADENCES)[number];

export const SUBSCRIPTION_BADGE_COLORS = [
  "emerald",
  "sky",
  "amber",
  "rose",
  "violet",
  "orange",
  "teal",
  "slate",
] as const;
export type SubscriptionBadgeColor = (typeof SUBSCRIPTION_BADGE_COLORS)[number];

export interface SubscriptionRow {
  id: string;
  workspace_id: string;
  group_id: string | null;
  name: string;
  amount_minor: number;
  currency: string;
  cadence: SubscriptionCadence;
  billing_day: number;
  billing_month: number | null;
  badge_text: string;
  badge_color: SubscriptionBadgeColor;
  notes: string | null;
  is_active: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface SubscriptionOccurrence {
  key: string;
  subscription: SubscriptionRow;
  day: number;
  dateIso: string;
  weekdayLabel: string;
  shortDateLabel: string;
}

export interface CalendarCell {
  day: number;
  inCurrentMonth: boolean;
  dateIso: string;
}

export const BADGE_COLOR_STYLES: Record<
  SubscriptionBadgeColor,
  { bg: string; label: string; dot: string }
> = {
  emerald: {
    bg: "bg-emerald-500 text-white",
    label: "Emerald",
    dot: "bg-emerald-500",
  },
  teal: {
    bg: "bg-teal-500 text-white",
    label: "Teal",
    dot: "bg-teal-500",
  },
  sky: {
    bg: "bg-sky-500 text-white",
    label: "Sky",
    dot: "bg-sky-500",
  },
  amber: {
    bg: "bg-amber-500 text-slate-950",
    label: "Amber",
    dot: "bg-amber-500",
  },
  orange: {
    bg: "bg-orange-500 text-white",
    label: "Orange",
    dot: "bg-orange-500",
  },
  rose: {
    bg: "bg-rose-500 text-white",
    label: "Rose",
    dot: "bg-rose-500",
  },
  violet: {
    bg: "bg-violet-500 text-white",
    label: "Violet",
    dot: "bg-violet-500",
  },
  slate: {
    bg: "bg-slate-600 text-white",
    label: "Slate",
    dot: "bg-slate-600",
  },
};

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export const SHORT_MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export const WEEKDAY_SHORT = [
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
  "Sun",
] as const;

export const WEEKDAY_FULL = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export function isSubscriptionCadence(val: string): val is SubscriptionCadence {
  return (SUBSCRIPTION_CADENCES as readonly string[]).includes(val);
}

export function isSubscriptionBadgeColor(
  val: string
): val is SubscriptionBadgeColor {
  return (SUBSCRIPTION_BADGE_COLORS as readonly string[]).includes(val);
}

export function getDaysInMonth(year: number, monthIndex0: number): number {
  return new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
}

/** Returns ISO weekday 1 (Mon) .. 7 (Sun) for a UTC calendar date. */
export function getIsoWeekday(
  year: number,
  monthIndex0: number,
  day: number
): number {
  const jsDay = new Date(Date.UTC(year, monthIndex0, day)).getUTCDay();
  return jsDay === 0 ? 7 : jsDay;
}

export function toIsoDate(
  year: number,
  monthIndex0: number,
  day: number
): string {
  const m = String(monthIndex0 + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

/**
 * Builds a Monday-first calendar grid (35 or 42 cells) for the given month.
 */
export function buildCalendarCells(
  year: number,
  monthIndex0: number
): CalendarCell[] {
  const daysInMonth = getDaysInMonth(year, monthIndex0);
  const firstWeekday = getIsoWeekday(year, monthIndex0, 1); // 1=Mon..7=Sun
  const leadingCount = firstWeekday - 1;

  const prevMonthDate = new Date(Date.UTC(year, monthIndex0 - 1, 1));
  const prevYear = prevMonthDate.getUTCFullYear();
  const prevMonth = prevMonthDate.getUTCMonth();
  const prevMonthDays = getDaysInMonth(prevYear, prevMonth);

  const cells: CalendarCell[] = [];

  for (let i = leadingCount - 1; i >= 0; i -= 1) {
    const day = prevMonthDays - i;
    cells.push({
      day,
      inCurrentMonth: false,
      dateIso: toIsoDate(prevYear, prevMonth, day),
    });
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({
      day,
      inCurrentMonth: true,
      dateIso: toIsoDate(year, monthIndex0, day),
    });
  }

  const nextMonthDate = new Date(Date.UTC(year, monthIndex0 + 1, 1));
  const nextYear = nextMonthDate.getUTCFullYear();
  const nextMonth = nextMonthDate.getUTCMonth();
  const trailingNeeded = (7 - (cells.length % 7)) % 7;

  for (let day = 1; day <= trailingNeeded; day += 1) {
    cells.push({
      day,
      inCurrentMonth: false,
      dateIso: toIsoDate(nextYear, nextMonth, day),
    });
  }

  return cells;
}

/**
 * Computes every active subscription billing occurrence within the given year/month.
 */
export function getSubscriptionOccurrencesForMonth(
  subscriptions: readonly SubscriptionRow[],
  year: number,
  monthIndex0: number
): SubscriptionOccurrence[] {
  const daysInMonth = getDaysInMonth(year, monthIndex0);
  const occurrences: SubscriptionOccurrence[] = [];

  for (const sub of subscriptions) {
    if (!sub.is_active) continue;

    if (sub.cadence === "monthly") {
      const clampedDay = Math.min(Math.max(1, sub.billing_day), daysInMonth);
      const isoW = getIsoWeekday(year, monthIndex0, clampedDay);
      occurrences.push({
        key: `${sub.id}-${clampedDay}`,
        subscription: sub,
        day: clampedDay,
        dateIso: toIsoDate(year, monthIndex0, clampedDay),
        weekdayLabel: WEEKDAY_FULL[isoW - 1],
        shortDateLabel: `${WEEKDAY_FULL[isoW - 1]}, ${SHORT_MONTH_NAMES[monthIndex0]} ${clampedDay}`,
      });
    } else if (sub.cadence === "yearly") {
      if (sub.billing_month === monthIndex0 + 1) {
        const clampedDay = Math.min(Math.max(1, sub.billing_day), daysInMonth);
        const isoW = getIsoWeekday(year, monthIndex0, clampedDay);
        occurrences.push({
          key: `${sub.id}-${clampedDay}`,
          subscription: sub,
          day: clampedDay,
          dateIso: toIsoDate(year, monthIndex0, clampedDay),
          weekdayLabel: WEEKDAY_FULL[isoW - 1],
          shortDateLabel: `${WEEKDAY_FULL[isoW - 1]}, ${SHORT_MONTH_NAMES[monthIndex0]} ${clampedDay}`,
        });
      }
    } else if (sub.cadence === "weekly") {
      const targetIsoWeekday = Math.min(Math.max(1, sub.billing_day), 7);
      for (let day = 1; day <= daysInMonth; day += 1) {
        if (getIsoWeekday(year, monthIndex0, day) === targetIsoWeekday) {
          occurrences.push({
            key: `${sub.id}-${day}`,
            subscription: sub,
            day,
            dateIso: toIsoDate(year, monthIndex0, day),
            weekdayLabel: WEEKDAY_FULL[targetIsoWeekday - 1],
            shortDateLabel: `${WEEKDAY_FULL[targetIsoWeekday - 1]}, ${SHORT_MONTH_NAMES[monthIndex0]} ${day}`,
          });
        }
      }
    }
  }

  occurrences.sort((a, b) => {
    if (a.day !== b.day) return a.day - b.day;
    return a.subscription.name.localeCompare(b.subscription.name);
  });

  return occurrences;
}
