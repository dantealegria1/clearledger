"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  formatMinor,
  getMinorUnitDigits,
  isSupportedCurrency,
  normalizeCurrencyCode,
  parseMajorToMinor,
} from "@/lib/money";

const MAX_RECEIPT_BYTES = 5 * 1024 * 1024; // 5 MB
const RECEIPT_MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
  "application/pdf": "pdf",
};

async function uploadReceiptIfProvided(
  supabase: SupabaseClient,
  groupId: string,
  formData: FormData
): Promise<string | null> {
  const entry = formData.get("receiptFile");
  if (!(entry instanceof File) || entry.size === 0) {
    return null;
  }

  if (entry.size > MAX_RECEIPT_BYTES) {
    redirect(
      `/groups/${groupId}?error=Receipt+file+must+be+5+MB+or+smaller.`
    );
  }

  const ext = RECEIPT_MIME_TO_EXT[entry.type];
  if (!ext) {
    redirect(
      `/groups/${groupId}?error=Unsupported+ticket+file+type.+Upload+JPG,+PNG,+WebP,+HEIC,+or+PDF.`
    );
  }

  const storagePath = `${groupId}/${crypto.randomUUID()}.${ext}`;
  const buffer = Buffer.from(await entry.arrayBuffer());

  const { error } = await supabase.storage
    .from("receipts")
    .upload(storagePath, buffer, {
      contentType: entry.type,
      upsert: false,
    });

  if (error) {
    redirect(
      `/groups/${groupId}?error=${encodeURIComponent(
        `Ticket upload failed: ${error.message}`
      )}`
    );
  }

  return storagePath;
}
import {
  parsePercentageToBps,
  parseShareWeight,
  splitByPercentagesMinor,
  splitBySharesMinor,
  splitEquallyMinor,
  splitExactMinor,
  type SplitAllocation,
  type SplitType,
} from "@/lib/splits";
import { requireAuthenticatedWorkspace } from "@/lib/workspace";

function revalidateGroupViews(groupId?: string) {
  revalidatePath("/dashboard");
  revalidatePath("/groups");
  revalidatePath("/friends");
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

interface ParsedExpenseSubmission {
  groupId: string;
  groupCurrency: string;
  description: string;
  amountMinor: number;
  paidByMemberId: string;
  splitType: SplitType;
  expenseDate: string | null;
  location: string | null;
  notes: string | null;
  clearReceipt: boolean;
  splits: SplitAllocation[];
}

function parseExpenseSubmission(formData: FormData): ParsedExpenseSubmission {
  const groupId = String(formData.get("groupId") ?? "").trim();
  const groupCurrency = normalizeCurrencyCode(
    String(formData.get("currency") ?? "MXN")
  );
  const rawSplitType = String(formData.get("splitType") ?? "equal").trim();
  const splitType: SplitType =
    rawSplitType === "exact" ||
    rawSplitType === "percentage" ||
    rawSplitType === "shares"
      ? rawSplitType
      : "equal";
  const description = String(formData.get("description") ?? "").trim();
  const rawAmount = String(formData.get("amount") ?? "").trim();
  const paidByMemberId = String(formData.get("paidByMemberId") ?? "").trim();
  const expenseDate = String(formData.get("expenseDate") ?? "").trim();
  const location = String(formData.get("location") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim();
  const clearReceipt = String(formData.get("clearReceipt") ?? "") === "true";
  const allMemberIds = Array.from(
    new Set(
      formData
        .getAll("allMemberIds")
        .map((v) => String(v).trim())
        .filter(Boolean)
    )
  );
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

  let splits: SplitAllocation[];

  try {
    if (splitType === "equal") {
      if (participantIds.length === 0) {
        throw new Error(
          "Select at least one person to split this expense with."
        );
      }
      splits = splitEquallyMinor(amountMinor, participantIds);
    } else if (splitType === "exact") {
      const entries: SplitAllocation[] = [];
      for (const memberId of allMemberIds) {
        const raw = String(formData.get(`exact_${memberId}`) ?? "").trim();
        if (!raw) continue;
        const owed = parseMajorToMinor(raw, groupCurrency);
        if (owed === null || owed < 0) {
          throw new Error("Enter valid non-negative exact amounts.");
        }
        entries.push({ member_id: memberId, owed_minor: owed });
      }
      const sum = entries.reduce((acc, e) => acc + e.owed_minor, 0);
      if (sum !== amountMinor) {
        throw new Error(
          `Exact amounts must total ${formatMinor(amountMinor, groupCurrency)} (currently ${formatMinor(sum, groupCurrency)}).`
        );
      }
      splits = splitExactMinor(amountMinor, entries);
    } else if (splitType === "percentage") {
      const entries: { member_id: string; basisPoints: number }[] = [];
      for (const memberId of allMemberIds) {
        const raw = String(formData.get(`pct_${memberId}`) ?? "").trim();
        const bps = parsePercentageToBps(raw);
        if (bps === null) {
          throw new Error(
            "Enter valid percentages between 0 and 100 (up to 2 decimal places)."
          );
        }
        entries.push({ member_id: memberId, basisPoints: bps });
      }
      splits = splitByPercentagesMinor(amountMinor, entries);
    } else {
      const entries: { member_id: string; weight: number }[] = [];
      for (const memberId of allMemberIds) {
        const raw = String(formData.get(`shares_${memberId}`) ?? "0").trim();
        const weight = parseShareWeight(raw);
        if (weight === null) {
          throw new Error(
            "Enter valid non-negative share numbers (e.g. 1, 2, 1.5)."
          );
        }
        entries.push({ member_id: memberId, weight });
      }
      splits = splitBySharesMinor(amountMinor, entries);
    }
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Invalid expense split values.";
    redirect(`/groups/${groupId}?error=${encodeURIComponent(msg)}`);
  }

  if (location.length > 140) {
    redirect(
      `/groups/${groupId}?error=Location+must+be+140+characters+or+fewer.`
    );
  }

  return {
    groupId,
    groupCurrency,
    description,
    amountMinor,
    paidByMemberId,
    splitType,
    expenseDate: expenseDate || null,
    location: location || null,
    notes: notes || null,
    clearReceipt,
    splits,
  };
}

export async function createSharedExpense(formData: FormData) {
  const { supabase } = await requireAuthenticatedWorkspace();
  const parsed = parseExpenseSubmission(formData);
  const uploadedReceiptPath = await uploadReceiptIfProvided(
    supabase,
    parsed.groupId,
    formData
  );

  const { error } = await supabase.rpc("create_shared_expense_with_splits", {
    target_group_id: parsed.groupId,
    expense_description: parsed.description,
    target_amount_minor: parsed.amountMinor,
    target_paid_by_member_id: parsed.paidByMemberId,
    target_split_type: parsed.splitType,
    target_expense_date: parsed.expenseDate,
    target_notes: parsed.notes,
    target_splits: parsed.splits,
    target_location: parsed.location,
    target_receipt_path: uploadedReceiptPath,
  });

  if (error) {
    if (uploadedReceiptPath) {
      await supabase.storage.from("receipts").remove([uploadedReceiptPath]);
    }
    redirect(
      `/groups/${parsed.groupId}?error=${encodeURIComponent(error.message)}`
    );
  }

  revalidateGroupViews(parsed.groupId);
  redirect(`/groups/${parsed.groupId}?message=Expense+added+and+split+saved.`);
}

export async function updateSharedExpense(formData: FormData) {
  const { supabase } = await requireAuthenticatedWorkspace();
  const expenseId = String(formData.get("expenseId") ?? "").trim();
  const parsed = parseExpenseSubmission(formData);

  if (!expenseId) {
    redirect(`/groups/${parsed.groupId}?error=Missing+expense+ID.`);
  }

  const { data: existing } = await supabase
    .from("shared_expenses")
    .select("receipt_path")
    .eq("id", expenseId)
    .eq("group_id", parsed.groupId)
    .maybeSingle<{ receipt_path: string | null }>();

  const uploadedReceiptPath = await uploadReceiptIfProvided(
    supabase,
    parsed.groupId,
    formData
  );

  const shouldClearReceipt = parsed.clearReceipt && !uploadedReceiptPath;

  const { error } = await supabase.rpc("update_shared_expense_with_splits", {
    target_group_id: parsed.groupId,
    target_expense_id: expenseId,
    expense_description: parsed.description,
    target_amount_minor: parsed.amountMinor,
    target_paid_by_member_id: parsed.paidByMemberId,
    target_split_type: parsed.splitType,
    target_expense_date: parsed.expenseDate,
    target_notes: parsed.notes,
    target_splits: parsed.splits,
    target_location: parsed.location,
    target_receipt_path: uploadedReceiptPath,
    clear_receipt: shouldClearReceipt,
  });

  if (error) {
    if (uploadedReceiptPath) {
      await supabase.storage.from("receipts").remove([uploadedReceiptPath]);
    }
    redirect(
      `/groups/${parsed.groupId}?error=${encodeURIComponent(error.message)}`
    );
  }

  // Clean up replaced or cleared ticket file from private Storage
  if (existing?.receipt_path && (uploadedReceiptPath || shouldClearReceipt)) {
    await supabase.storage.from("receipts").remove([existing.receipt_path]);
  }

  revalidateGroupViews(parsed.groupId);
  redirect(`/groups/${parsed.groupId}?message=Expense+updated.`);
}

export async function deleteSharedExpense(formData: FormData) {
  const { supabase } = await requireAuthenticatedWorkspace();

  const groupId = String(formData.get("groupId") ?? "").trim();
  const expenseId = String(formData.get("expenseId") ?? "").trim();

  if (!groupId || !expenseId) {
    redirect("/groups?error=Missing+expense+ID.");
  }

  const { data: existing } = await supabase
    .from("shared_expenses")
    .select("receipt_path")
    .eq("id", expenseId)
    .eq("group_id", groupId)
    .maybeSingle<{ receipt_path: string | null }>();

  const { error } = await supabase
    .from("shared_expenses")
    .delete()
    .eq("id", expenseId)
    .eq("group_id", groupId);

  if (error) {
    redirect(`/groups/${groupId}?error=${encodeURIComponent(error.message)}`);
  }

  if (existing?.receipt_path) {
    await supabase.storage.from("receipts").remove([existing.receipt_path]);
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
