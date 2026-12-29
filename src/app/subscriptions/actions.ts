"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  getMinorUnitDigits,
  isSupportedCurrency,
  normalizeCurrencyCode,
  parseMajorToMinor,
} from "@/lib/money";
import { splitEquallyMinor, type GroupMemberRow } from "@/lib/splits";
import {
  isSubscriptionBadgeColor,
  isSubscriptionCadence,
} from "@/lib/subscriptions";
import { requireAuthenticatedWorkspace } from "@/lib/workspace";

function revalidateSubscriptionViews(groupId?: string | null) {
  revalidatePath("/subscriptions");
  revalidatePath("/dashboard");
  if (groupId) {
    revalidatePath("/groups");
    revalidatePath(`/groups/${groupId}`);
  }
}

function parseSubscriptionForm(formData: FormData, fallbackCurrency: string) {
  const name = String(formData.get("name") ?? "").trim();
  const rawAmount = String(formData.get("amount") ?? "").trim();
  const rawCurrency = String(formData.get("currency") ?? fallbackCurrency).trim();
  const rawCadence = String(formData.get("cadence") ?? "monthly").trim();
  const rawBillingDay = Number(String(formData.get("billingDay") ?? "1").trim());
  const rawBillingMonth = String(formData.get("billingMonth") ?? "").trim();
  const rawBadgeText = String(formData.get("badgeText") ?? "").trim();
  const rawBadgeColor = String(formData.get("badgeColor") ?? "emerald").trim();
  const groupId = String(formData.get("groupId") ?? "").trim() || null;
  const notes = String(formData.get("notes") ?? "").trim() || null;

  if (name.length < 1 || name.length > 80) {
    redirect(
      "/subscriptions?error=Subscription+name+must+be+between+1+and+80+characters."
    );
  }

  if (!isSupportedCurrency(rawCurrency)) {
    redirect("/subscriptions?error=Please+select+a+valid+currency.");
  }

  const currency = normalizeCurrencyCode(rawCurrency);
  const amountMinor = parseMajorToMinor(rawAmount, currency);
  if (amountMinor === null || amountMinor <= 0) {
    const digits = getMinorUnitDigits(currency);
    redirect(
      `/subscriptions?error=${encodeURIComponent(
        `Enter a valid positive amount using at most ${digits} decimal place${digits === 1 ? "" : "s"}.`
      )}`
    );
  }

  if (!isSubscriptionCadence(rawCadence)) {
    redirect("/subscriptions?error=Invalid+billing+cadence.");
  }

  const maxDay = rawCadence === "weekly" ? 7 : 31;
  if (
    !Number.isInteger(rawBillingDay) ||
    rawBillingDay < 1 ||
    rawBillingDay > maxDay
  ) {
    redirect(
      `/subscriptions?error=${encodeURIComponent(
        rawCadence === "weekly"
          ? "Select a valid weekday (Monday–Sunday)."
          : "Billing day must be between 1 and 31."
      )}`
    );
  }

  let billingMonth: number | null = null;
  if (rawCadence === "yearly") {
    const parsedMonth = Number(rawBillingMonth);
    if (!Number.isInteger(parsedMonth) || parsedMonth < 1 || parsedMonth > 12) {
      redirect("/subscriptions?error=Select+a+billing+month+for+yearly+plans.");
    }
    billingMonth = parsedMonth;
  }

  const badgeText = (rawBadgeText || name.slice(0, 1)).toUpperCase().slice(0, 3);
  const badgeColor = isSubscriptionBadgeColor(rawBadgeColor)
    ? rawBadgeColor
    : "emerald";

  return {
    name,
    amountMinor,
    currency,
    cadence: rawCadence,
    billingDay: rawBillingDay,
    billingMonth,
    badgeText,
    badgeColor,
    groupId,
    notes,
  };
}

export async function createSubscription(formData: FormData) {
  const { supabase, user, workspace, currency } =
    await requireAuthenticatedWorkspace();

  if (!workspace) {
    redirect(
      "/subscriptions?error=Workspace+not+available.+Check+migrations."
    );
  }

  const parsed = parseSubscriptionForm(formData, currency);

  const { error } = await supabase.from("subscriptions").insert({
    workspace_id: workspace.id,
    group_id: parsed.groupId,
    name: parsed.name,
    amount_minor: parsed.amountMinor,
    currency: parsed.currency,
    cadence: parsed.cadence,
    billing_day: parsed.billingDay,
    billing_month: parsed.billingMonth,
    badge_text: parsed.badgeText,
    badge_color: parsed.badgeColor,
    notes: parsed.notes,
    created_by: user.id,
  });

  if (error) {
    redirect(`/subscriptions?error=${encodeURIComponent(error.message)}`);
  }

  revalidateSubscriptionViews(parsed.groupId);
  redirect("/subscriptions?message=Subscription+added.");
}

export async function updateSubscription(formData: FormData) {
  const { supabase, workspace, currency } =
    await requireAuthenticatedWorkspace();

  if (!workspace) {
    redirect("/subscriptions?error=Workspace+not+available.");
  }

  const id = String(formData.get("id") ?? "").trim();
  if (!id) {
    redirect("/subscriptions?error=Missing+subscription+ID.");
  }

  const parsed = parseSubscriptionForm(formData, currency);

  const { error } = await supabase
    .from("subscriptions")
    .update({
      group_id: parsed.groupId,
      name: parsed.name,
      amount_minor: parsed.amountMinor,
      currency: parsed.currency,
      cadence: parsed.cadence,
      billing_day: parsed.billingDay,
      billing_month: parsed.billingMonth,
      badge_text: parsed.badgeText,
      badge_color: parsed.badgeColor,
      notes: parsed.notes,
    })
    .eq("id", id)
    .eq("workspace_id", workspace.id);

  if (error) {
    redirect(`/subscriptions?error=${encodeURIComponent(error.message)}`);
  }

  revalidateSubscriptionViews(parsed.groupId);
  redirect("/subscriptions?message=Subscription+updated.");
}

export async function toggleSubscriptionActive(formData: FormData) {
  const { supabase, workspace } = await requireAuthenticatedWorkspace();

  if (!workspace) {
    redirect("/subscriptions?error=Workspace+not+available.");
  }

  const id = String(formData.get("id") ?? "").trim();
  const nextActive = String(formData.get("isActive") ?? "") === "true";

  if (!id) {
    redirect("/subscriptions?error=Missing+subscription+ID.");
  }

  const { error } = await supabase
    .from("subscriptions")
    .update({ is_active: nextActive })
    .eq("id", id)
    .eq("workspace_id", workspace.id);

  if (error) {
    redirect(`/subscriptions?error=${encodeURIComponent(error.message)}`);
  }

  revalidateSubscriptionViews();
  redirect(
    nextActive
      ? "/subscriptions?message=Subscription+resumed."
      : "/subscriptions?message=Subscription+paused."
  );
}

export async function deleteSubscription(formData: FormData) {
  const { supabase, workspace } = await requireAuthenticatedWorkspace();

  if (!workspace) {
    redirect("/subscriptions?error=Workspace+not+available.");
  }

  const id = String(formData.get("id") ?? "").trim();
  if (!id) {
    redirect("/subscriptions?error=Missing+subscription+ID.");
  }

  const { error } = await supabase
    .from("subscriptions")
    .delete()
    .eq("id", id)
    .eq("workspace_id", workspace.id);

  if (error) {
    redirect(`/subscriptions?error=${encodeURIComponent(error.message)}`);
  }

  revalidateSubscriptionViews();
  redirect("/subscriptions?message=Subscription+deleted.");
}

export async function postSubscriptionToGroup(formData: FormData) {
  const { supabase, user, workspace } = await requireAuthenticatedWorkspace();

  if (!workspace) {
    redirect("/subscriptions?error=Workspace+not+available.");
  }

  const subscriptionId = String(formData.get("subscriptionId") ?? "").trim();
  const occurrenceDate = String(formData.get("occurrenceDate") ?? "").trim();

  if (!subscriptionId) {
    redirect("/subscriptions?error=Missing+subscription+ID.");
  }

  const { data: sub, error: subErr } = await supabase
    .from("subscriptions")
    .select("id, name, amount_minor, group_id, notes")
    .eq("id", subscriptionId)
    .eq("workspace_id", workspace.id)
    .maybeSingle<{
      id: string;
      name: string;
      amount_minor: number;
      group_id: string | null;
      notes: string | null;
    }>();

  if (subErr || !sub || !sub.group_id) {
    redirect(
      "/subscriptions?error=Link+this+subscription+to+a+group+first+to+log+it+as+a+shared+expense."
    );
  }

  const { data: members, error: membersErr } = await supabase
    .from("group_members")
    .select("id, group_id, user_id, display_name, invited_email, role, created_at")
    .eq("group_id", sub.group_id)
    .order("created_at", { ascending: true })
    .returns<GroupMemberRow[]>();

  if (membersErr || !members || members.length === 0) {
    redirect("/subscriptions?error=Could+not+load+linked+group+members.");
  }

  const myMember = members.find((m) => m.user_id === user.id) ?? members[0];
  const splits = splitEquallyMinor(
    Number(sub.amount_minor),
    members.map((m) => m.id)
  );

  const { error: rpcErr } = await supabase.rpc(
    "create_shared_expense_with_splits",
    {
      target_group_id: sub.group_id,
      expense_description: sub.name,
      target_amount_minor: Number(sub.amount_minor),
      target_paid_by_member_id: myMember.id,
      target_split_type: "equal",
      target_expense_date: occurrenceDate || null,
      target_notes: sub.notes || "Posted from Subscriptions calendar",
      target_splits: splits,
      target_location: null,
      target_receipt_path: null,
    }
  );

  if (rpcErr) {
    redirect(`/subscriptions?error=${encodeURIComponent(rpcErr.message)}`);
  }

  revalidateSubscriptionViews(sub.group_id);
  redirect(
    `/subscriptions?message=${encodeURIComponent(
      `Posted "${sub.name}" to the linked group.`
    )}`
  );
}
