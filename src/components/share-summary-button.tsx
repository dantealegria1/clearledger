"use client";

import { useState } from "react";
import { Check, Copy, MessageCircle } from "lucide-react";

interface ShareSummaryButtonsProps {
  summaryText: string;
}

export function ShareSummaryButtons({ summaryText }: ShareSummaryButtonsProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for older mobile webviews
      const textarea = document.createElement("textarea");
      textarea.value = summaryText;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(summaryText)}`;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        {copied ? (
          <>
            <Check
              className="h-3.5 w-3.5 text-emerald-500"
              aria-hidden="true"
            />
            <span>Copied</span>
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Copy summary</span>
          </>
        )}
      </button>

      <a
        href={whatsappHref}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#25D366]/15 px-3 text-xs font-semibold text-emerald-800 transition hover:bg-[#25D366]/25 dark:text-emerald-300"
      >
        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
        <span>WhatsApp</span>
      </a>
    </div>
  );
}
