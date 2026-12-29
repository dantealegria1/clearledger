import { CheckCircle2 } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { SubscriptionsCalendar } from "@/components/subscriptions-calendar";
import { loadUserGroupsOverview } from "@/lib/groups-data";
import { normalizeCurrencyCode } from "@/lib/money";
import type { SubscriptionRow } from "@/lib/subscriptions";
import { requireAuthenticatedWorkspace } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Subscriptions",
};

type SearchParams = Promise<{
  message?: string;
  error?: string;
}>;

export default async function SubscriptionsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const [{ supabase, user, workspace, currency }, params] = await Promise.all([
    requireAuthenticatedWorkspace(),
    searchParams,
  ]);

  const [subsResult, groupsResult] = await Promise.all([
    workspace
      ? supabase
          .from("subscriptions")
          .select(
            "id, workspace_id, group_id, name, amount_minor, currency, cadence, billing_day, billing_month, badge_text, badge_color, notes, is_active, created_by, created_at, updated_at"
          )
          .eq("workspace_id", workspace.id)
          .order("billing_day", { ascending: true })
          .order("name", { ascending: true })
          .returns<SubscriptionRow[]>()
      : Promise.resolve({ data: [] as SubscriptionRow[], error: null }),
    loadUserGroupsOverview(supabase, user.id),
  ]);

  const subscriptions: SubscriptionRow[] = (subsResult.data ?? []).map((s) => ({
    ...s,
    currency: normalizeCurrencyCode(s.currency),
    amount_minor: Number(s.amount_minor),
  }));

  const linkedGroups = groupsResult.groups.map((g) => ({
    id: g.group.id,
    name: g.displayTitle,
    currency: g.group.currency,
    kind: g.group.kind,
  }));

  const now = new Date();

  return (
    <AppShell workspaceName={workspace?.name ?? "Personal"} currency={currency}>
      <div className="space-y-4">
        {(params.error || subsResult.error?.message) && (
          <div
            role="alert"
            className="mx-auto max-w-xl rounded-xl border border-rose-300 bg-rose-50 p-3.5 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200"
          >
            {params.error || subsResult.error?.message}
          </div>
        )}

        {params.message && (
          <div
            role="status"
            className="mx-auto flex max-w-xl items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-200"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{params.message}</span>
          </div>
        )}

        <SubscriptionsCalendar
          subscriptions={subscriptions}
          groups={linkedGroups}
          defaultCurrency={currency}
          initialYear={now.getUTCFullYear()}
          initialMonthIndex0={now.getUTCMonth()}
        />
      </div>
    </AppShell>
  );
}
