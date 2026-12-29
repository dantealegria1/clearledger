import { redirect } from "next/navigation";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { normalizeCurrencyCode } from "@/lib/money";

export interface ProfileRow {
  id: string;
  email: string;
  display_name: string | null;
  default_currency: string;
}

export interface WorkspaceRow {
  id: string;
  name: string;
  currency: string;
  role: "owner" | "editor" | "viewer";
}

interface WorkspaceMembershipJoin {
  role: "owner" | "editor" | "viewer";
  workspaces:
    | {
        id: string;
        name: string;
        currency: string;
      }
    | {
        id: string;
        name: string;
        currency: string;
      }[]
    | null;
}

export interface AuthenticatedContext {
  supabase: SupabaseClient;
  user: User;
  profile: ProfileRow | null;
  workspace: WorkspaceRow | null;
  workspaceError: string | null;
  displayName: string;
  currency: string;
}

export async function requireAuthenticatedWorkspace(): Promise<AuthenticatedContext> {
  const supabase = await createClient();
  if (!supabase) {
    redirect("/login?error=Supabase+is+not+configured+yet.");
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [{ data: profile }, { data: memberships, error: wsError }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("id, email, display_name, default_currency")
        .eq("id", user.id)
        .maybeSingle<ProfileRow>(),
      supabase
        .from("workspace_members")
        .select("role, workspaces ( id, name, currency )")
        .eq("user_id", user.id)
        .order("created_at", { ascending: true })
        .limit(1)
        .returns<WorkspaceMembershipJoin[]>(),
    ]);

  let workspace: WorkspaceRow | null = null;
  const firstMembership = memberships?.[0];
  if (firstMembership?.workspaces) {
    const ws = Array.isArray(firstMembership.workspaces)
      ? firstMembership.workspaces[0]
      : firstMembership.workspaces;
    if (ws) {
      workspace = {
        id: ws.id,
        name: ws.name,
        currency: normalizeCurrencyCode(ws.currency),
        role: firstMembership.role,
      };
    }
  }

  const workspaceError = wsError
    ? [wsError.code, wsError.message].filter(Boolean).join(" — ")
    : null;

  const displayName =
    profile?.display_name?.trim() ||
    user.email?.split("@")[0] ||
    "Member";

  const currency = normalizeCurrencyCode(
    workspace?.currency ?? profile?.default_currency ?? "USD"
  );

  return {
    supabase,
    user,
    profile: profile ?? null,
    workspace,
    workspaceError,
    displayName,
    currency,
  };
}
