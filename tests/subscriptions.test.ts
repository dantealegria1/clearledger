import test from "node:test";
import assert from "node:assert/strict";
import {
  buildCalendarCells,
  getSubscriptionOccurrencesForMonth,
  type SubscriptionRow,
} from "@/lib/subscriptions";

function makeSub(overrides: Partial<SubscriptionRow>): SubscriptionRow {
  return {
    id: "sub-1",
    workspace_id: "ws-1",
    group_id: null,
    name: "ChatGPT Plus",
    amount_minor: 1000,
    currency: "USD",
    cadence: "monthly",
    billing_day: 1,
    billing_month: null,
    badge_text: "C",
    badge_color: "emerald",
    notes: null,
    is_active: true,
    created_by: "u1",
    created_at: "",
    updated_at: "",
    ...overrides,
  };
}

test("buildCalendarCells produces a complete Monday-first week grid", () => {
  // January 2027 starts on Friday (4 leading days from Dec 28..31)
  const cells = buildCalendarCells(2027, 0);
  assert.equal(cells.length % 7, 0);
  assert.equal(cells[0].day, 28);
  assert.equal(cells[0].inCurrentMonth, false);
  assert.equal(cells[4].day, 1);
  assert.equal(cells[4].inCurrentMonth, true);
});

test("getSubscriptionOccurrencesForMonth clamps day 31 in February and respects cadence/active status", () => {
  const subs: SubscriptionRow[] = [
    makeSub({ id: "m31", name: "Rent", billing_day: 31, cadence: "monthly" }),
    makeSub({
      id: "yr",
      name: "Domain",
      cadence: "yearly",
      billing_month: 2,
      billing_day: 14,
    }),
    makeSub({
      id: "wk",
      name: "Gym",
      cadence: "weekly",
      billing_day: 1, // Mondays
    }),
    makeSub({ id: "paused", name: "Paused Plan", is_active: false }),
  ];

  // February 2027 (non-leap year, 28 days, 4 Mondays: 1, 8, 15, 22)
  const feb = getSubscriptionOccurrencesForMonth(subs, 2027, 1);
  const rent = feb.find((o) => o.subscription.id === "m31");
  const domain = feb.find((o) => o.subscription.id === "yr");
  const gymDays = feb
    .filter((o) => o.subscription.id === "wk")
    .map((o) => o.day);

  assert.equal(rent?.day, 28);
  assert.equal(domain?.day, 14);
  assert.deepEqual(gymDays, [1, 8, 15, 22]);
  assert.equal(
    feb.some((o) => o.subscription.id === "paused"),
    false
  );

  // March 2027 should NOT include the February yearly domain renewal
  const mar = getSubscriptionOccurrencesForMonth(subs, 2027, 2);
  assert.equal(
    mar.some((o) => o.subscription.id === "yr"),
    false
  );
});
