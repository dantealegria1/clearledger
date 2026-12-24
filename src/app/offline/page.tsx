import Link from "next/link";
import { WifiOff } from "lucide-react";

export const metadata = {
  title: "Offline",
};

export default function OfflinePage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6 py-12 text-center">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
          <WifiOff className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
          You&apos;re offline
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          ClearLedger needs an internet connection to securely sync your account
          and database. Reconnect and try again.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-500"
        >
          Try again
        </Link>
      </div>
    </main>
  );
}
