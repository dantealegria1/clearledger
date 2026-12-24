import { redirect } from "next/navigation";
import { Database, LogOut, ShieldCheck, Smartphone } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/login/actions";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Dashboard",
};

interface ProfileRow {
  display_name: string | null;
  default_currency: string;
}

export default async function DashboardPage() {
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

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("display_name, default_currency")
    .eq("id", user.id)
    .maybeSingle<ProfileRow>();

  const displayName =
    profile?.display_name || user.email?.split("@")[0] || "Member";

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-5 py-8">
      <header className="flex items-center justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            Authenticated Workspace
          </p>
          <h1 className="mt-0.5 text-2xl font-bold text-slate-900 dark:text-white">
            Welcome, {displayName}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {user.email}
          </p>
        </div>

        <form action={signOut}>
          <button
            type="submit"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 px-3.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </form>
      </header>

      <section className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <ShieldCheck className="h-5 w-5 text-emerald-500" aria-hidden="true" />
          <h2 className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
            Auth Active
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Server-verified session via HTTP-only cookies.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <Database className="h-5 w-5 text-emerald-500" aria-hidden="true" />
          <h2 className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
            Database &amp; RLS
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            {profileError
              ? "Run supabase/migrations/0001_initial_profiles.sql to enable profiles."
              : `Connected (${profile?.default_currency ?? "USD"} default currency).`}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <Smartphone className="h-5 w-5 text-emerald-500" aria-hidden="true" />
          <h2 className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
            PWA Ready
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Installable on iOS, Android, and desktop browsers.
          </p>
        </div>
      </section>

      <section className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-6 text-center dark:border-slate-700 dark:bg-slate-900/50">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          Phase 1 Infrastructure Complete
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400">
          Your multi-user authentication, free PostgreSQL database connection,
          and PWA shell are wired up. Budgeting accounts, transactions, and
          categories will plug in cleanly here in Phase 2.
        </p>
      </section>
    </main>
  );
}
