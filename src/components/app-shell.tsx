import Link from "next/link";
import { LogOut, Settings } from "lucide-react";
import { signOut } from "@/app/login/actions";
import { DesktopNav, MobileBottomNav } from "./app-nav";

interface AppShellProps {
  workspaceName: string;
  currency: string;
  children: React.ReactNode;
}

export function AppShell({
  workspaceName,
  currency,
  children,
}: AppShellProps) {
  return (
    <div className="min-h-dvh pb-20 sm:pb-10">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-4">
            <Link
              href="/dashboard"
              className="flex items-center gap-2.5 text-base font-bold tracking-tight text-slate-900 dark:text-white"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-xs font-bold text-emerald-400 dark:bg-emerald-500/20">
                CL
              </span>
              <span>ClearLedger</span>
            </Link>
            <span className="hidden rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 md:inline-block dark:bg-slate-800 dark:text-slate-300">
              {workspaceName} &middot; {currency}
            </span>
          </div>

          <DesktopNav />

          <div className="flex items-center gap-2">
            <Link
              href="/settings"
              aria-label="Settings"
              className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700 transition hover:bg-slate-100 md:hidden dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
            </Link>
            <form action={signOut}>
              <button
                type="submit"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6">
        {children}
      </main>

      <MobileBottomNav />
    </div>
  );
}
