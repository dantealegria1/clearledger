import test from "node:test";
import assert from "node:assert/strict";
import {
  computeGroupBalances,
  parsePercentageToBps,
  parseShareWeight,
  splitByPercentagesMinor,
  splitBySharesMinor,
  splitEquallyMinor,
  splitExactMinor,
  type GroupMemberRow,
  type SettlementRow,
  type SharedExpenseRow,
  type SharedExpenseSplitRow,
} from "@/lib/splits";

test("splitEquallyMinor distributes remainder cents deterministically", () => {
  const splits = splitEquallyMinor(10000, ["a", "b", "c"]);
  assert.deepEqual(
    splits.map((s) => s.owed_minor),
    [3334, 3333, 3333]
  );
  assert.equal(
    splits.reduce((sum, s) => sum + s.owed_minor, 0),
    10000
  );
});

test("splitExactMinor validates exact totals", () => {
  const valid = splitExactMinor(42000, [
    { member_id: "a", owed_minor: 18000 },
    { member_id: "b", owed_minor: 24000 },
  ]);
  assert.equal(valid.length, 2);
  assert.throws(() =>
    splitExactMinor(42000, [
      { member_id: "a", owed_minor: 18000 },
      { member_id: "b", owed_minor: 20000 },
    ])
  );
});

test("splitByPercentagesMinor uses BigInt Largest Remainder to sum exactly", () => {
  assert.equal(parsePercentageToBps("33.33"), 3333);
  assert.equal(parsePercentageToBps("33.34%"), 3334);
  assert.equal(parsePercentageToBps("101"), null);

  const splits = splitByPercentagesMinor(10000, [
    { member_id: "a", basisPoints: 3333 },
    { member_id: "b", basisPoints: 3333 },
    { member_id: "c", basisPoints: 3334 },
  ]);
  assert.equal(
    splits.reduce((sum, s) => sum + s.owed_minor, 0),
    10000
  );
  assert.throws(() =>
    splitByPercentagesMinor(10000, [
      { member_id: "a", basisPoints: 5000 },
      { member_id: "b", basisPoints: 4000 },
    ])
  );
});

test("splitBySharesMinor allocates proportionally with exact integer sum", () => {
  const w2 = parseShareWeight("2");
  const w1 = parseShareWeight("1");
  assert.equal(w2, 200);
  assert.equal(w1, 100);

  const splits = splitBySharesMinor(10000, [
    { member_id: "a", weight: w2! },
    { member_id: "b", weight: w1! },
  ]);
  assert.deepEqual(
    splits.map((s) => s.owed_minor),
    [6667, 3333]
  );
  assert.equal(
    splits.reduce((sum, s) => sum + s.owed_minor, 0),
    10000
  );
});

test("computeGroupBalances maintains zero-sum invariant and simplifies debts", () => {
  const members: GroupMemberRow[] = [
    {
      id: "dante",
      group_id: "g1",
      user_id: "u1",
      display_name: "Dante",
      invited_email: null,
      role: "owner",
      created_at: "",
    },
    {
      id: "ana",
      group_id: "g1",
      user_id: null,
      display_name: "Ana",
      invited_email: null,
      role: "member",
      created_at: "",
    },
    {
      id: "carlos",
      group_id: "g1",
      user_id: null,
      display_name: "Carlos",
      invited_email: null,
      role: "member",
      created_at: "",
    },
  ];

  const expenses: SharedExpenseRow[] = [
    {
      id: "e1",
      group_id: "g1",
      description: "Dinner",
      amount_minor: 90000,
      paid_by_member_id: "dante",
      split_type: "equal",
      expense_date: "2026-12-28",
      notes: null,
      location: "Contramar",
      receipt_path: null,
      created_by: "u1",
      created_at: "",
    },
  ];

  const splits: SharedExpenseSplitRow[] = [
    { id: "s1", expense_id: "e1", member_id: "dante", owed_minor: 30000 },
    { id: "s2", expense_id: "e1", member_id: "ana", owed_minor: 30000 },
    { id: "s3", expense_id: "e1", member_id: "carlos", owed_minor: 30000 },
  ];

  const settlements: SettlementRow[] = [
    {
      id: "st1",
      group_id: "g1",
      from_member_id: "ana",
      to_member_id: "dante",
      amount_minor: 10000,
      settled_at: "2026-12-28",
      notes: null,
      created_by: "u1",
      created_at: "",
    },
  ];

  const summary = computeGroupBalances(members, expenses, splits, settlements);
  assert.equal(
    summary.balances.reduce((sum, b) => sum + b.netMinor, 0),
    0
  );
  assert.equal(summary.balanceByMemberId.get("dante")?.netMinor, 50000);
  assert.equal(summary.balanceByMemberId.get("ana")?.netMinor, -20000);
  assert.equal(summary.balanceByMemberId.get("carlos")?.netMinor, -30000);
  assert.equal(summary.transfers.length, 2);
  assert.equal(
    summary.transfers.reduce((sum, t) => sum + t.amountMinor, 0),
    50000
  );
});
