"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  getMinorUnitDigits,
  isSupportedCurrency,
  normalizeCurrencyCode,
  parseMajorToMinor,
} from "@/lib/money";
import { splitEquallyMinor, type SplitAllocation, type SplitType } from "@/lib/splits";
import { requireAuthenticatedWorkspace } from "@/lib/workspace";

interface DirectLedgerRpcRow {
  group_id: string;
  my_member_id: string;
  friend_member_id: string;
}

export async function createDirectIou(formData: FormData) {
  const { supabase, currency } = await requireAuthenticatedWorkspace();

  const friendName = String(formData.get("friendName") ?? "").trim();
  const friendEmail = String(formData.get("friendEmail") ?? "").trim();
  const rawCurrency = String(formData.get("currency") ?? currency).trim();
  const description = String(formData.get("description") ?? "").trim();
  const rawAmount = String(formData.get("amount") ?? "").trim();
  const direction = String(formData.get("direction") ?? "they_owe_me").trim();
  const expenseDate = String(formData.get("expenseDate") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim();

  if (friendName.length < 1 && friendEmail.length < 1) {
    redirect("/friends?error=Enter+your+friend%27s+name+or+email.");
  }

  if (description.length < 1 || description.length > 140) {
    redirect("/friends?error=Enter+a+short+description+for+this+IOU.");
  }

  if (!isSupportedCurrency(rawCurrency)) {
    redirect("/friends?error=Select+a+valid+currency.");
  }

  const cleanCurrency = normalizeCurrencyCode(rawCurrency);
  const amountMinor = parseMajorToMinor(rawAmount, cleanCurrency);
  if (amountMinor === null || amountMinor <= 0) {
    const digits = getMinorUnitDigits(cleanCurrency);
    redirect(
      `/friends?error=${encodeURIComponent(
        `Enter a valid positive amount using at most ${digits} decimal place${digits === 1 ? "" : "s"}.`
      )}`
    );
  }

  const { data: ledgerRows, error: ledgerErr } = await supabase.rpc(
    "create_or_get_direct_ledger",
    {
      friend_name: friendName,
      friend_email: friendEmail || null,
      ledger_currency: cleanCurrency,
    }
  );

  if (ledgerErr || !Array.isArray(ledgerRows) || ledgerRows.length === 0) {
    redirect(
      `/friends?error=${encodeURIComponent(
        ledgerErr?.message ||
          "Could not create direct friend ledger. Make sure migration 0004_direct_ious.sql has been run."
      )}`
    );
  }

  const ledger = ledgerRows[0] as DirectLedgerRpcRow;

  let paidByMemberId = ledger.my_member_id;
  let splitType: SplitType = "exact";
  let splits: SplitAllocation[];

  if (direction === "they_owe_me") {
    paidByMemberId = ledger.my_member_id;
    splitType = "exact";
    splits = [{ member_id: ledger.friend_member_id, owed_minor: amountMinor }];
  } else if (direction === "i_owe_them") {
    paidByMemberId = ledger.friend_member_id;
    splitType = "exact";
    splits = [{ member_id: ledger.my_member_id, owed_minor: amountMinor }];
  } else if (direction === "split_i_paid") {
    paidByMemberId = ledger.my_member_id;
    splitType = "equal";
    splits = splitEquallyMinor(amountMinor, [
      ledger.my_member_id,
      ledger.friend_member_id,
    ]);
  } else if (direction === "split_they_paid") {
    paidByMemberId = ledger.friend_member_id;
    splitType = "equal";
    splits = splitEquallyMinor(amountMinor, [
      ledger.my_member_id,
      ledger.friend_member_id,
    ]);
  } else {
    redirect("/friends?error=Invalid+IOU+direction.");
  }

  const { error: expenseErr } = await supabase.rpc(
    "create_shared_expense_with_splits",
    {
      target_group_id: ledger.group_id,
      expense_description: description,
      target_amount_minor: amountMinor,
      target_paid_by_member_id: paidByMemberId,
      target_split_type: splitType,
      target_expense_date: expenseDate || null,
      target_notes: notes || null,
      target_splits: splits,
      target_location: null,
      target_receipt_path: null,
    }
  );

  if (expenseErr) {
    redirect(`/friends?error=${encodeURIComponent(expenseErr.message)}`);
  }

  revalidatePath("/dashboard");
  revalidatePath("/friends");
  revalidatePath(`/groups/${ledger.group_id}`);
  redirect("/friends?message=Direct+1-on-1+IOU+saved.");
}
