"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  getMinorUnitDigits,
  isSupportedCurrency,
  normalizeCurrencyCode,
  parseMajorToMinor,
} from "@/lib/money";
import { splitEquallyMinor } from "@/lib/splits";
import { requireAuthenticatedWorkspace } from "@/lib/workspace";

function revalidateGroupViews(groupId?: string) {
  revalidatePath("/dashboard");
  revalidatePath("/groups");
  if (groupId) {
    revalidatePath(`/groups/${groupId}`);
  }
}

export async function createGroup(formData: FormData) {
  const { supabase, currency } = await requireAuthenticatedWorkspace();

  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const rawCurrency = String(formData.get("currency") ?? currency).trim();

  if (name.length < 1 || name.length > 80) {
    redirect("/groups?error=Group+name+must+be+between+1+and+80+characters.");
  }

  if (!isSupportedCurrency(rawCurrency)) {
    redirect("/groups?error=Please+select+a+valid+currency.");
  }

  const { data: newGroupId, error } = await supabase.rpc(
    "create_group_with_owner",
    {
      group_name: name,
      group_description: description || null,
      group_currency: normalizeCurrencyCode(rawCurrency),
    }
  );

  if (error || !newGroupId) {
    redirect(
      `/groups?error=${encodeURIComponent(
        error?.message || "Could not create group."
      )}`
    );
  }

  revalidateGroupViews(String(newGroupId));
  redirect(
    `/groups/${String(newGroupId)}?message=Group+created.+Add+friends+and+split+your+first+expense!`
  );
}

export async function addGroupMember(formData: FormData) {
  const { supabase } = await requireAuthenticatedWorkspace();

  const groupId = String(formData.get("groupId") ?? "").trim();
  const name = String(formData.get("displayName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();

  if (!groupId) {
    redirect("/groups?error=Missing+group+ID.");
  }

  if (name.length < 1 && email.length < 1) {
    redirect(
      `/groups/${groupId}?error=Enter+a+friend+name+(or+their+email+address).`
    );
  }

  const { error } = await supabase.rpc("add_group_member", {
    target_group_id: groupId,
    member_name: name,
    member_email: email || null,
  });

  if (error) {
    redirect(`/groups/${groupId}?error=${encodeURIComponent(error.message)}`);
  }

  revalidateGroupViews(groupId);
  redirect(`/groups/${groupId}?message=Participant+added+to+the+group.`);
}

export async function removeGroupMember(formData: FormData) {
  const { supabase } = await requireAuthenticatedWorkspace();

  const groupId = String(formData.get("groupId") ?? "").trim();
  const memberId = String(formData.get("memberId") ?? "").trim();

  if (!groupId || !memberId) {
    redirect("/groups?error=Missing+group+or+member+ID.");
  }

  const { error } = await supabase
    .from("group_members")
    .delete()
    .eq("id", memberId)
    .eq("group_id", groupId);

  if (error) {
    const friendly =
      error.code === "23503"
        ? "Cannot remove a participant who is already part of expenses or settlements."
        : error.message;
    redirect(`/groups/${groupId}?error=${encodeURIComponent(friendly)}`);
  }

  revalidateGroupViews(groupId);
  redirect(`/groups/${groupId}?message=Participant+removed.`);
}

export async function createSharedExpense(formData: FormData) {
  const { supabase } = await requireAuthenticatedWorkspace();

  const groupId = String(formData.get("groupId") ?? "").trim();
  const groupCurrency = normalizeCurrencyCode(
    String(formData.get("currency") ?? "MXN")
  );
  const description = String(formData.get("description") ?? "").trim();
  const rawAmount = String(formData.get("amount") ?? "").trim();
  const paidByMemberId = String(formData.get("paidByMemberId") ?? "").trim();
  const expenseDate = String(formData.get("expenseDate") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim();
  const participantIds = formData
    .getAll("participantIds")
    .map((v) => String(v).trim())
    .filter(Boolean);

  if (!groupId) {
    redirect("/groups?error=Missing+group+ID.");
  }

  if (description.length < 1 || description.length > 140) {
    redirect(
      `/groups/${groupId}?error=Description+must+be+between+1+and+140+characters.`
    );
  }

  const amountMinor = parseMajorToMinor(rawAmount, groupCurrency);
  if (amountMinor === null || amountMinor <= 0) {
    const digits = getMinorUnitDigits(groupCurrency);
    redirect(
      `/groups/${groupId}?error=${encodeURIComponent(
        `Enter a valid positive amount using at most ${digits} decimal place${digits === 1 ? "" : "s"}.`
      )}`
    );
  }

  if (!paidByMemberId) {
    redirect(`/groups/${groupId}?error=Select+who+paid+for+this+expense.`);
  }

  if (participantIds.length === 0) {
    redirect(
      `/groups/${groupId}?error=Select+at+least+one+person+to+split+this+expense+with.`
    );
  }

  const splits = splitEquallyMinor(amountMinor, participantIds);

  const { error } = await supabase.rpc("create_shared_expense_with_splits", {
    target_group_id: groupId,
    expense_description: description,
    target_amount_minor: amountMinor,
    target_paid_by_member_id: paidByMemberId,
    target_split_type: "equal",
    target_expense_date: expenseDate || null,
    target_notes: notes || null,
    target_splits: splits,
  });

  if (error) {
    redirect(`/groups/${groupId}?error=${encodeURIComponent(error.message)}`);
  }

  revalidateGroupViews(groupId);
  redirect(`/groups/${groupId}?message=Expense+added+and+split+saved.`);
}

export async function deleteSharedExpense(formData: FormData) {
  const { supabase } = await requireAuthenticatedWorkspace();

  const groupId = String(formData.get("groupId") ?? "").trim();
  const expenseId = String(formData.get("expenseId") ?? "").trim();

  if (!groupId || !expenseId) {
    redirect("/groups?error=Missing+expense+ID.");
  }

  const { error } = await supabase
    .from("shared_expenses")
    .delete()
    .eq("id", expenseId)
    .eq("group_id", groupId);

  if (error) {
    redirect(`/groups/${groupId}?error=${encodeURIComponent(error.message)}`);
  }

  revalidateGroupViews(groupId);
  redirect(`/groups/${groupId}?message=Expense+deleted.`);
}

export async function recordSettlement(formData: FormData) {
  const { supabase, user } = await requireAuthenticatedWorkspace();

  const groupId = String(formData.get("groupId") ?? "").trim();
  const groupCurrency = normalizeCurrencyCode(
    String(formData.get("currency") ?? "MXN")
  );
  const fromMemberId = String(formData.get("fromMemberId") ?? "").trim();
  const toMemberId = String(formData.get("toMemberId") ?? "").trim();
  const rawAmount = String(formData.get("amount") ?? "").trim();
  const rawAmountMinor = String(formData.get("amountMinor") ?? "").trim();
  const settledAt = String(formData.get("settledAt") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim();

  if (!groupId) {
    redirect("/groups?error=Missing+group+ID.");
  }

  if (!fromMemberId || !toMemberId || fromMemberId === toMemberId) {
    redirect(
      `/groups/${groupId}?error=Choose+two+different+participants+for+a+settlement.`
    );
  }

  let amountMinor: number | null = null;
  if (rawAmountMinor) {
    const parsed = Number(rawAmountMinor);
    amountMinor =
      Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
  } else {
    amountMinor = parseMajorToMinor(rawAmount, groupCurrency);
  }

  if (amountMinor === null || amountMinor <= 0) {
    redirect(
      `/groups/${groupId}?error=Enter+a+valid+positive+settlement+amount.`
    );
  }

  const { error } = await supabase.from("settlements").insert({
    group_id: groupId,
    from_member_id: fromMemberId,
    to_member_id: toMemberId,
    amount_minor: amountMinor,
    settled_at: settledAt || undefined,
    notes: notes || null,
    created_by: user.id,
  });

  if (error) {
    redirect(`/groups/${groupId}?error=${encodeURIComponent(error.message)}`);
  }

  revalidateGroupViews(groupId);
  redirect(`/groups/${groupId}?message=Settlement+recorded.`);
}

export async function deleteSettlement(formData: FormData) {
  const { supabase } = await requireAuthenticatedWorkspace();

  const groupId = String(formData.get("groupId") ?? "").trim();
  const settlementId = String(formData.get("settlementId") ?? "").trim();

  if (!groupId || !settlementId) {
    redirect("/groups?error=Missing+settlement+ID.");
  }

  const { error } = await supabase
    .from("settlements")
    .delete()
    .eq("id", settlementId)
    .eq("group_id", groupId);

  if (error) {
    redirect(`/groups/${groupId}?error=${encodeURIComponent(error.message)}`);
  }

  revalidateGroupViews(groupId);
  redirect(`/groups/${groupId}?message=Settlement+deleted.`);
}
