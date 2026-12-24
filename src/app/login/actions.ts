"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSiteUrl } from "@/lib/supabase/env";

function getSafeRedirectPath(rawNext: FormDataEntryValue | null): string {
  if (typeof rawNext !== "string") return "/dashboard";
  if (!rawNext.startsWith("/") || rawNext.startsWith("//")) {
    return "/dashboard";
  }
  return rawNext;
}

export async function signIn(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const nextPath = getSafeRedirectPath(formData.get("next"));

  if (!email || !password) {
    redirect("/login?error=Please+enter+both+email+and+password.");
  }

  const supabase = await createClient();
  if (!supabase) {
    redirect(
      "/login?error=Supabase+is+not+configured+yet.+Check+.env.local+and+docs/setup.md."
    );
  }

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    redirect(`/login?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath("/", "layout");
  redirect(nextPath);
}

export async function signUp(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const displayName = String(formData.get("displayName") ?? "").trim();

  if (!email || password.length < 8) {
    redirect(
      "/login?mode=signup&error=Enter+a+valid+email+and+a+password+of+at+least+8+characters."
    );
  }

  const supabase = await createClient();
  if (!supabase) {
    redirect(
      "/login?mode=signup&error=Supabase+is+not+configured+yet.+Check+.env.local+and+docs/setup.md."
    );
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${getSiteUrl()}/auth/callback`,
      data: displayName ? { display_name: displayName } : undefined,
    },
  });

  if (error) {
    redirect(`/login?mode=signup&error=${encodeURIComponent(error.message)}`);
  }

  // If email confirmation is disabled, Supabase returns an active session immediately.
  if (data.session) {
    revalidatePath("/", "layout");
    redirect("/dashboard");
  }

  redirect(
    "/login?message=Account+created.+Check+your+email+to+confirm+your+account+before+signing+in."
  );
}

export async function signOut() {
  const supabase = await createClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  revalidatePath("/", "layout");
  redirect("/login?message=You+have+been+signed+out.");
}
