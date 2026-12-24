import Link from "next/link";
import { redirect } from "next/navigation";
import {
  CheckCircle2,
  Database,
  Lock,
  Smartphone,
  AlertTriangle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const configured = isSupabaseConfigured();

  if (configured) {
    const supabase = await createClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        redirect("/dashboard");
      }
    }
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-5 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="space-y-2 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-900 text-emerald-400 shadow-sm dark:bg-emerald-500/15">
            <Smartphone className="h-7 w-7" aria-hidden="true" />
          </div>
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
            Phase 1 &middot; Infrastructure Ready
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Budget App
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Multi-user Progressive Web App backed by PostgreSQL &amp;
            Row-Level Security.
          </p>
        </div>

        {!configured && (
          <div className="rounded-2xl border border-amber-300/70 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-200">
            <div className="flex items-start gap-3">
              <AlertTriangle
                className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold">Supabase connection not configured</p>
                <p className="mt-1 text-xs leading-relaxed opacity-90">
                  Copy <code className="rounded bg-amber-200/60 px-1 dark:bg-amber-900/60">.env.example</code> to{" "}
                  <code className="rounded bg-amber-200/60 px-1 dark:bg-amber-900/60">.env.local</code>, add your free Supabase URL &amp; Publishable Key, and run the SQL migration in{" "}
                  <code className="rounded bg-amber-200/60 px-1 dark:bg-amber-900/60">docs/setup.md</code>.
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Foundation Checklist
          </h2>
          <ul className="mt-4 space-y-3 text-sm">
            <li className="flex items-center gap-3 text-slate-700 dark:text-slate-200">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" aria-hidden="true" />
              <span>Installable PWA (Manifest, Icons, Offline Shell)</span>
            </li>
            <li className="flex items-center gap-3 text-slate-700 dark:text-slate-200">
              <Lock className="h-5 w-5 shrink-0 text-emerald-500" aria-hidden="true" />
              <span>Multi-user Cookie SSR Auth (@supabase/ssr)</span>
            </li>
            <li className="flex items-center gap-3 text-slate-700 dark:text-slate-200">
              <Database className="h-5 w-5 shrink-0 text-emerald-500" aria-hidden="true" />
              <span>Free PostgreSQL + Row-Level Security Schema</span>
            </li>
          </ul>

          <div className="mt-6 flex flex-col gap-3">
            <Link
              href="/login"
              className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-500"
            >
              Sign in or Create Account
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
