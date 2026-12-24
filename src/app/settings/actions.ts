"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isSupportedCurrency, normalizeCurrencyCode } from "@/lib/money";
import { requireAuthenticatedWorkspace } from "@/lib/workspace";

export async function updateSettings(formData: FormData) {
  const { supabase, user, workspace } = await requireAuthenticatedWorkspace();

  const displayName = String(formData.get("displayName") ?? "").trim();
  const workspaceName = String(formData.get("workspaceName") ?? "").trim();
  const rawCurrency = String(formData.get("currency") ?? "").trim();

  if (displayName.length < 1 || displayName.length > 80) {
    redirect("/settings?error=Display+name+must+be+between+1+and+80+characters.");
  }

  if (!isSupportedCurrency(rawCurrency)) {
    redirect("/settings?error=Please+select+a+valid+currency.");
  }

  const currency = normalizeCurrencyCode(rawCurrency);

  const { error: profileError } = await supabase
    .from("profiles")
    .update({
      display_name: displayName,
      default_currency: currency,
    })
    .eq("id", user.id);

  if (profileError) {
    redirect(`/settings?error=${encodeURIComponent(profileError.message)}`);
  }

  if (workspace && workspace.role === "owner") {
    const nextWorkspaceName =
      workspaceName.length >= 1 && workspaceName.length <= 80
        ? workspaceName
        : workspace.name;

    const { error: wsError } = await supabase
      .from("workspaces")
      .update({
        name: nextWorkspaceName,
        currency,
      })
      .eq("id", workspace.id);

    if (wsError) {
      redirect(`/settings?error=${encodeURIComponent(wsError.message)}`);
    }
  }

  revalidatePath("/dashboard");
  revalidatePath("/accounts");
  revalidatePath("/settings");
  redirect("/settings?saved=1");
}
