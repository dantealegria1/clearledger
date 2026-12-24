import { formatMinor } from "@/lib/money";
import type { SuggestedTransfer } from "@/lib/splits";

interface SummaryOptions {
  title: string;
  currency: string;
  totalSpentMinor: number;
  transfers: readonly SuggestedTransfer[];
  isDirect: boolean;
}

/**
 * Formats a clean, WhatsApp-ready markdown balance summary for a group or 1-on-1 ledger.
 */
export function buildWhatsAppSummary({
  title,
  currency,
  totalSpentMinor,
  transfers,
  isDirect,
}: SummaryOptions): string {
  const header = isDirect
    ? `*ClearLedger — 1-on-1 Balance (${title}, ${currency})*`
    : `*ClearLedger — ${title} (${currency})*`;

  const lines: string[] = [
    header,
    `Total logged: ${formatMinor(totalSpentMinor, currency)}`,
    "",
  ];

  if (transfers.length === 0) {
    lines.push("All settled up — no pending balances!");
  } else {
    lines.push("*Who owes whom:*");
    for (const transfer of transfers) {
      lines.push(
        `• ${transfer.from.display_name} owes ${transfer.to.display_name}: ${formatMinor(transfer.amountMinor, currency)}`
      );
    }
  }

  return lines.join("\n");
}
