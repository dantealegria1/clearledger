"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAccountType } from "@/lib/accounts";
import { getMinorUnitDigits, parseMajorToMinor } from "@/lib/money";
import { requireAuthenticatedWorkspace } from "@/lib/workspace";

function revalidateFinancialViews() {
  revalidatePath("/dashboard");
  revalidatePath("/accounts");
}

export async function createAccount(formData: FormData) {
  const { supabase, workspace, currency } = await requireAuthenticatedWorkspace();

  if (!workspace) {
    redirect(
      "/accounts?error=Run+migration+0002_workspaces_and_accounts.sql+before+creating+accounts."
    );
  }

  const name = String(formData.get("name") ?? "").trim();
  const type = String(formData.get("type") ?? "").trim();
  const rawBalance = String(formData.get("initialBalance") ?? "0").trim() || "0";

  if (name.length < 1 || name.length > 80) {
    redirect("/accounts?error=Account+name+must+be+between+1+and+80+characters.");
  }

  if (!isAccountType(type)) {
    redirect("/accounts?error=Please+choose+a+valid+account+type.");
  }

  const minorBalance = parseMajorToMinor(rawBalance, currency);
  if (minorBalance === null) {
    const digits = getMinorUnitDigits(currency);
    redirect(
      `/accounts?error=${encodeURIComponent(
        `Enter a valid balance using at most ${digits} decimal place${digits === 1 ? "" : "s"}.`
      )}`
    );
  }

  const { error } = await supabase.from("accounts").insert({
    workspace_id: workspace.id,
    name,
    type,
    initial_balance_minor: minorBalance,
  });

  if (error) {
    redirect(`/accounts?error=${encodeURIComponent(error.message)}`);
  }

  revalidateFinancialViews();
  redirect("/accounts?message=Account+created.");
}

export async function updateAccount(formData: FormData) {
  const { supabase, workspace, currency } = await requireAuthenticatedWorkspace();

  if (!workspace) {
    redirect("/accounts?error=Workspace+not+available.");
  }

  const id = String(formData.get("id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const type = String(formData.get("type") ?? "").trim();
  const rawBalance = String(formData.get("initialBalance") ?? "0").trim() || "0";

  if (!id) {
    redirect("/accounts?error=Missing+account+ID.");
  }

  if (name.length < 1 || name.length > 80) {
    redirect("/accounts?error=Account+name+must+be+between+1+and+80+characters.");
  }

  if (!isAccountType(type)) {
    redirect("/accounts?error=Please+choose+a+valid+account+type.");
  }

  const minorBalance = parseMajorToMinor(rawBalance, currency);
  if (minorBalance === null) {
    const digits = getMinorUnitDigits(currency);
    redirect(
      `/accounts?error=${encodeURIComponent(
        `Enter a valid balance using at most ${digits} decimal place${digits === 1 ? "" : "s"}.`
      )}`
    );
  }

  const { error } = await supabase
    .from("accounts")
    .update({
      name,
      type,
      initial_balance_minor: minorBalance,
    })
    .eq("id", id)
    .eq("workspace_id", workspace.id);

  if (error) {
    redirect(`/accounts?error=${encodeURIComponent(error.message)}`);
  }

  revalidateFinancialViews();
  redirect("/accounts?message=Account+updated.");
}

export async function setAccountArchived(formData: FormData) {
  const { supabase, workspace } = await requireAuthenticatedWorkspace();

  if (!workspace) {
    redirect("/accounts?error=Workspace+not+available.");
  }

  const id = String(formData.get("id") ?? "").trim();
  const archived = String(formData.get("archived") ?? "") === "true";

  if (!id) {
    redirect("/accounts?error=Missing+account+ID.");
  }

  const { error } = await supabase
    .from("accounts")
    .update({ is_archived: archived })
    .eq("id", id)
    .eq("workspace_id", workspace.id);

  if (error) {
    redirect(`/accounts?error=${encodeURIComponent(error.message)}`);
  }

  revalidateFinancialViews();
  redirect(
    archived
      ? "/accounts?message=Account+archived."
      : "/accounts?message=Account+restored."
  );
}

export async function deleteAccount(formData: FormData) {
  const { supabase, workspace } = await requireAuthenticatedWorkspace();

  if (!workspace) {
    redirect("/accounts?error=Workspace+not+available.");
  }

  const id = String(formData.get("id") ?? "").trim();
  if (!id) {
    redirect("/accounts?error=Missing+account+ID.");
  }

  const { error } = await supabase
    .from("accounts")
    .delete()
    .eq("id", id)
    .eq("workspace_id", workspace.id);

  if (error) {
    redirect(`/accounts?error=${encodeURIComponent(error.message)}`);
  }

  revalidateFinancialViews();
  redirect("/accounts?message=Account+deleted.");
}
