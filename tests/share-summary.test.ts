import test from "node:test";
import assert from "node:assert/strict";
import { buildWhatsAppSummary } from "@/lib/share-summary";
import type { GroupMemberRow } from "@/lib/splits";

const dante: GroupMemberRow = {
  id: "m1",
  group_id: "g1",
  user_id: "u1",
  display_name: "Dante",
  invited_email: null,
  role: "owner",
  created_at: "",
};

const ana: GroupMemberRow = {
  id: "m2",
  group_id: "g1",
  user_id: null,
  display_name: "Ana",
  invited_email: null,
  role: "member",
  created_at: "",
};

test("buildWhatsAppSummary formats unsettled group balances cleanly", () => {
  const text = buildWhatsAppSummary({
    title: "Friday Dinner",
    currency: "MXN",
    totalSpentMinor: 120000,
    transfers: [{ from: ana, to: dante, amountMinor: 35000 }],
    isDirect: false,
  });

  assert.match(text, /\*ClearLedger — Friday Dinner \(MXN\)\*/);
  assert.match(text, /Ana owes Dante: MX\$350\.00/);
});

test("buildWhatsAppSummary formats settled direct 1-on-1 ledgers", () => {
  const text = buildWhatsAppSummary({
    title: "Ana",
    currency: "USD",
    totalSpentMinor: 5000,
    transfers: [],
    isDirect: true,
  });

  assert.match(text, /1-on-1 Balance \(Ana, USD\)/);
  assert.match(text, /All settled up/);
});
