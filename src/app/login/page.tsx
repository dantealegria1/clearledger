import Link from "next/link";
import { AlertTriangle, CheckCircle2, Lock } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { signIn, signUp } from "./actions";

export const metadata = {
  title: "Sign In",
};

type SearchParams = Promise<{
  mode?: string;
  error?: string;
  message?: string;
  next?: string;
}>;

export default async function LoginPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const isSignUp = params.mode === "signup";
  const configured = isSupabaseConfigured();

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-5 py-12">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center">
          <Link
            href="/"
            className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-emerald-400 dark:bg-emerald-500/15"
            aria-label="Back to home"
          >
            <Lock className="h-6 w-6" aria-hidden="true" />
          </Link>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {isSignUp ? "Create your account" : "Sign in to ClearLedger"}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {isSignUp
              ? "Each member gets a private, isolated account."
              : "Access your personal workspace from web or mobile."}
          </p>
        </div>

        {!configured && (
          <div className="rounded-xl border border-amber-300/70 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-200">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Supabase credentials are not set in <code>.env.local</code> yet.
                Follow <code>docs/setup.md</code> to activate authentication.
              </span>
            </div>
          </div>
        )}

        {params.error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-300 bg-rose-50 p-3.5 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200"
          >
            {params.error}
          </div>
        )}

        {params.message && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-200"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{params.message}</span>
          </div>
        )}

        <form
          action={isSignUp ? signUp : signIn}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          {params.next && (
            <input type="hidden" name="next" value={params.next} />
          )}

          {isSignUp && (
            <div>
              <label
                htmlFor="displayName"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Display name
              </label>
              <input
                id="displayName"
                name="displayName"
                type="text"
                autoComplete="name"
                placeholder="Alex"
                className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:text-white"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="email"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              minLength={isSignUp ? 8 : undefined}
              autoComplete={isSignUp ? "new-password" : "current-password"}
              placeholder={isSignUp ? "At least 8 characters" : "••••••••"}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:text-white"
            />
          </div>

          <button
            type="submit"
            disabled={!configured}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSignUp ? "Create account" : "Sign in"}
          </button>
        </form>

        <p className="text-center text-sm text-slate-600 dark:text-slate-400">
          {isSignUp ? (
            <>
              Already have an account?{" "}
              <Link
                href="/login"
                className="font-medium text-emerald-600 hover:underline dark:text-emerald-400"
              >
                Sign in
              </Link>
            </>
          ) : (
            <>
              New here?{" "}
              <Link
                href="/login?mode=signup"
                className="font-medium text-emerald-600 hover:underline dark:text-emerald-400"
              >
                Create an account
              </Link>
            </>
          )}
        </p>
      </div>
    </main>
  );
}
