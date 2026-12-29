"use client";

import { useMemo, useState } from "react";
import { Check, MapPin, Paperclip, Receipt } from "lucide-react";
import {
  createSharedExpense,
  updateSharedExpense,
} from "@/app/groups/actions";
import {
  formatMinor,
  getMinorUnitDigits,
  minorToEditableInput,
  parseMajorToMinor,
} from "@/lib/money";
import {
  parsePercentageToBps,
  parseShareWeight,
  splitByPercentagesMinor,
  splitBySharesMinor,
  splitEquallyMinor,
  type GroupMemberRow,
  type SharedExpenseRow,
  type SharedExpenseSplitRow,
  type SplitType,
} from "@/lib/splits";

export interface EditableExpenseData {
  expense: SharedExpenseRow;
  splits: SharedExpenseSplitRow[];
  receiptUrl?: string | null;
}

interface ExpenseFormProps {
  groupId: string;
  currency: string;
  members: GroupMemberRow[];
  defaultPayerId: string;
  todayIso: string;
  initialExpense?: EditableExpenseData;
  onCancel?: () => void;
  onSubmitted?: () => void;
}

const SPLIT_TABS: readonly { value: SplitType; label: string }[] = [
  { value: "equal", label: "Equal" },
  { value: "exact", label: "Exact" },
  { value: "percentage", label: "%" },
  { value: "shares", label: "Shares" },
];

export function ExpenseForm({
  groupId,
  currency,
  members,
  defaultPayerId,
  todayIso,
  initialExpense,
  onCancel,
  onSubmitted,
}: ExpenseFormProps) {
  const isEditing = Boolean(initialExpense);
  const idPrefix = initialExpense ? `edit-${initialExpense.expense.id}` : "new";

  const [splitType, setSplitType] = useState<SplitType>(() => {
    if (!initialExpense) return "equal";
    // Preserve exact split values cleanly when editing non-equal expenses
    return initialExpense.expense.split_type === "equal" ? "equal" : "exact";
  });

  const [amountInput, setAmountInput] = useState(() =>
    initialExpense
      ? minorToEditableInput(initialExpense.expense.amount_minor, currency)
      : ""
  );

  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    if (initialExpense && initialExpense.splits.length > 0) {
      return initialExpense.splits.map((s) => s.member_id);
    }
    return members.map((m) => m.id);
  });

  const [exactInputs, setExactInputs] = useState<Record<string, string>>(() => {
    if (!initialExpense) return {};
    return Object.fromEntries(
      initialExpense.splits.map((s) => [
        s.member_id,
        minorToEditableInput(s.owed_minor, currency),
      ])
    );
  });

  const [pctInputs, setPctInputs] = useState<Record<string, string>>({});
  const [shareInputs, setShareInputs] = useState<Record<string, string>>(() =>
    Object.fromEntries(members.map((m) => [m.id, "1"]))
  );

  const validMemberIds = useMemo(
    () => new Set(members.map((m) => m.id)),
    [members]
  );
  const activeSelectedIds = useMemo(
    () => selectedIds.filter((id) => validMemberIds.has(id)),
    [selectedIds, validMemberIds]
  );

  const parsedTotalMinor = useMemo(() => {
    const val = parseMajorToMinor(amountInput, currency);
    return val !== null && val > 0 ? val : null;
  }, [amountInput, currency]);

  const toggleMember = (memberId: string) => {
    setSelectedIds((prev) =>
      prev.includes(memberId)
        ? prev.filter((id) => id !== memberId)
        : [...prev, memberId]
    );
  };

  const selectAll = () => {
    setSelectedIds(members.map((m) => m.id));
  };

  const fillExactEqually = () => {
    if (!parsedTotalMinor || members.length === 0) return;
    const eq = splitEquallyMinor(
      parsedTotalMinor,
      members.map((m) => m.id)
    );
    setExactInputs(
      Object.fromEntries(
        eq.map((s) => [s.member_id, minorToEditableInput(s.owed_minor, currency)])
      )
    );
  };

  const fillPctEqually = () => {
    if (members.length === 0) return;
    const eqBps = splitEquallyMinor(
      10000,
      members.map((m) => m.id)
    );
    setPctInputs(
      Object.fromEntries(
        eqBps.map((s) => {
          const intPart = Math.floor(s.owed_minor / 100);
          const fracPart = String(s.owed_minor % 100).padStart(2, "0");
          return [s.member_id, `${intPart}.${fracPart}`];
        })
      )
    );
  };

  const splitStatus = useMemo(() => {
    if (splitType === "equal") {
      if (activeSelectedIds.length === 0) {
        return {
          valid: false,
          tone: "error" as const,
          message: "Select at least 1 person to split this expense.",
          previewMap: new Map<string, number>(),
        };
      }
      if (!parsedTotalMinor) {
        return {
          valid: true,
          tone: "neutral" as const,
          message: `Will split equally among ${activeSelectedIds.length} of ${members.length} ${members.length === 1 ? "person" : "people"}.`,
          previewMap: new Map<string, number>(),
        };
      }
      const splits = splitEquallyMinor(parsedTotalMinor, activeSelectedIds);
      const minShare = Math.min(...splits.map((s) => s.owed_minor));
      const maxShare = Math.max(...splits.map((s) => s.owed_minor));
      const perPerson =
        minShare === maxShare
          ? `${formatMinor(minShare, currency)} each`
          : `${formatMinor(minShare, currency)}–${formatMinor(maxShare, currency)} each`;
      return {
        valid: true,
        tone: "ok" as const,
        message: `Split equally among ${activeSelectedIds.length} ${activeSelectedIds.length === 1 ? "person" : "people"} · ${perPerson}`,
        previewMap: new Map(splits.map((s) => [s.member_id, s.owed_minor])),
      };
    }

    if (splitType === "exact") {
      let sum = 0;
      let hasInvalid = false;
      const previewMap = new Map<string, number>();

      for (const m of members) {
        const raw = (exactInputs[m.id] ?? "").trim();
        if (!raw) {
          previewMap.set(m.id, 0);
          continue;
        }
        const minor = parseMajorToMinor(raw, currency);
        if (minor === null || minor < 0) {
          hasInvalid = true;
        } else {
          sum += minor;
          previewMap.set(m.id, minor);
        }
      }

      if (hasInvalid) {
        return {
          valid: false,
          tone: "error" as const,
          message: "Enter valid non-negative amounts for each person.",
          previewMap,
        };
      }
      if (!parsedTotalMinor) {
        return {
          valid: false,
          tone: "neutral" as const,
          message: "Enter the total expense amount above first.",
          previewMap,
        };
      }
      const diff = parsedTotalMinor - sum;
      if (diff === 0) {
        return {
          valid: true,
          tone: "ok" as const,
          message: `Exact split balanced (${formatMinor(sum, currency)}).`,
          previewMap,
        };
      }
      return {
        valid: false,
        tone: "error" as const,
        message:
          diff > 0
            ? `${formatMinor(diff, currency)} remaining to assign.`
            : `Over by ${formatMinor(Math.abs(diff), currency)}.`,
        previewMap,
      };
    }

    if (splitType === "percentage") {
      let totalBps = 0;
      let hasInvalid = false;
      const entries: { member_id: string; basisPoints: number }[] = [];

      for (const m of members) {
        const bps = parsePercentageToBps(pctInputs[m.id] ?? "");
        if (bps === null) {
          hasInvalid = true;
        } else {
          totalBps += bps;
          entries.push({ member_id: m.id, basisPoints: bps });
        }
      }

      if (hasInvalid) {
        return {
          valid: false,
          tone: "error" as const,
          message: "Enter valid percentages between 0 and 100 (max 2 decimals).",
          previewMap: new Map<string, number>(),
        };
      }

      if (totalBps !== 10000) {
        const diffBps = 10000 - totalBps;
        const absDiff = (Math.abs(diffBps) / 100).toFixed(2);
        return {
          valid: false,
          tone: "error" as const,
          message:
            diffBps > 0
              ? `${absDiff}% remaining (must total 100%).`
              : `Over by ${absDiff}% (must total 100%).`,
          previewMap: new Map<string, number>(),
        };
      }

      const previewMap = new Map<string, number>();
      if (parsedTotalMinor) {
        for (const s of splitByPercentagesMinor(parsedTotalMinor, entries)) {
          previewMap.set(s.member_id, s.owed_minor);
        }
      }

      return {
        valid: true,
        tone: "ok" as const,
        message: "Percentages balanced (100.00%).",
        previewMap,
      };
    }

    let totalWeight = 0;
    let hasInvalid = false;
    const entries: { member_id: string; weight: number }[] = [];

    for (const m of members) {
      const weight = parseShareWeight(shareInputs[m.id] ?? "0");
      if (weight === null) {
        hasInvalid = true;
      } else {
        totalWeight += weight;
        entries.push({ member_id: m.id, weight });
      }
    }

    if (hasInvalid) {
      return {
        valid: false,
        tone: "error" as const,
        message: "Enter valid non-negative share numbers (e.g. 1, 2, 1.5).",
        previewMap: new Map<string, number>(),
      };
    }

    if (totalWeight <= 0) {
      return {
        valid: false,
        tone: "error" as const,
        message: "Assign at least one positive share.",
        previewMap: new Map<string, number>(),
      };
    }

    const previewMap = new Map<string, number>();
    if (parsedTotalMinor) {
      for (const s of splitBySharesMinor(parsedTotalMinor, entries)) {
        previewMap.set(s.member_id, s.owed_minor);
      }
    }

    return {
      valid: true,
      tone: "ok" as const,
      message: `Splitting proportionally across ${(totalWeight / 100).toFixed(totalWeight % 100 === 0 ? 0 : 2)} total shares.`,
      previewMap,
    };
  }, [
    splitType,
    activeSelectedIds,
    parsedTotalMinor,
    members,
    currency,
    exactInputs,
    pctInputs,
    shareInputs,
  ]);

  const digits = getMinorUnitDigits(currency);
  const placeholder = digits === 0 ? "500" : "500.00";
  const zeroPlaceholder = digits === 0 ? "0" : "0.00";

  return (
    <form
      action={isEditing ? updateSharedExpense : createSharedExpense}
      onSubmit={() => onSubmitted?.()}
      className="mt-4 space-y-4"
    >
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="currency" value={currency} />
      <input type="hidden" name="splitType" value={splitType} />
      {initialExpense && (
        <input
          type="hidden"
          name="expenseId"
          value={initialExpense.expense.id}
        />
      )}
      {members.map((m) => (
        <input key={m.id} type="hidden" name="allMemberIds" value={m.id} />
      ))}

      <div className="grid gap-3 sm:grid-cols-12">
        <div className="sm:col-span-5">
          <label
            htmlFor={`${idPrefix}-desc`}
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            What was it for?
          </label>
          <input
            id={`${idPrefix}-desc`}
            name="description"
            type="text"
            required
            maxLength={140}
            defaultValue={initialExpense?.expense.description ?? ""}
            placeholder="e.g. Tacos & drinks, Uber, Groceries"
            className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:text-white"
          />
        </div>

        <div className="sm:col-span-3">
          <label
            htmlFor={`${idPrefix}-amount`}
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Total ({currency})
          </label>
          <input
            id={`${idPrefix}-amount`}
            name="amount"
            type="text"
            inputMode="decimal"
            required
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
            placeholder={placeholder}
            className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:text-white"
          />
        </div>

        <div className="sm:col-span-4">
          <label
            htmlFor={`${idPrefix}-payer`}
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Paid by
          </label>
          <select
            id={`${idPrefix}-payer`}
            name="paidByMemberId"
            defaultValue={
              initialExpense?.expense.paid_by_member_id ?? defaultPayerId
            }
            className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            {members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.display_name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Split mode selector */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
            How to split
          </span>
          <div
            role="tablist"
            aria-label="Split mode"
            className="grid grid-cols-4 gap-1 rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800"
          >
            {SPLIT_TABS.map((tab) => {
              const active = splitType === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSplitType(tab.value)}
                  className={`min-h-9 rounded-lg px-2.5 text-xs font-semibold transition ${
                    active
                      ? "bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-emerald-400"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Equal Mode */}
        {splitType === "equal" && (
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Tap people to include ({activeSelectedIds.length} of{" "}
                {members.length})
              </span>
              {activeSelectedIds.length < members.length && (
                <button
                  type="button"
                  onClick={selectAll}
                  className="text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
                >
                  Select all ({members.length})
                </button>
              )}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {members.map((member) => {
                const checked = activeSelectedIds.includes(member.id);
                return (
                  <label
                    key={member.id}
                    className={`inline-flex min-h-11 cursor-pointer select-none items-center gap-2 rounded-xl border px-3.5 text-xs font-medium transition ${
                      checked
                        ? "border-emerald-500 bg-emerald-500/10 text-emerald-800 dark:border-emerald-500/70 dark:text-emerald-300"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
                    }`}
                  >
                    <input
                      type="checkbox"
                      name="participantIds"
                      value={member.id}
                      checked={checked}
                      onChange={() => toggleMember(member.id)}
                      className="sr-only"
                    />
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded border ${
                        checked
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-slate-300 dark:border-slate-600"
                      }`}
                    >
                      {checked && (
                        <Check className="h-3 w-3" aria-hidden="true" />
                      )}
                    </span>
                    <span>{member.display_name}</span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {/* Exact Amounts Mode */}
        {splitType === "exact" && (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Enter each person&apos;s exact share ({currency})
              </span>
              {parsedTotalMinor && (
                <button
                  type="button"
                  onClick={fillExactEqually}
                  className="text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
                >
                  Fill equally
                </button>
              )}
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {members.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <label
                    htmlFor={`${idPrefix}-exact-${m.id}`}
                    className="truncate text-xs font-medium text-slate-800 dark:text-slate-200"
                  >
                    {m.display_name}
                  </label>
                  <input
                    id={`${idPrefix}-exact-${m.id}`}
                    name={`exact_${m.id}`}
                    type="text"
                    inputMode="decimal"
                    placeholder={zeroPlaceholder}
                    value={exactInputs[m.id] ?? ""}
                    onChange={(e) =>
                      setExactInputs((prev) => ({
                        ...prev,
                        [m.id]: e.target.value,
                      }))
                    }
                    className="min-h-10 w-28 rounded-lg border border-slate-300 bg-transparent px-2.5 text-right text-sm tabular-nums text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:text-white"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Percentages Mode */}
        {splitType === "percentage" && (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Enter percentages (must sum to 100%)
              </span>
              <button
                type="button"
                onClick={fillPctEqually}
                className="text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
              >
                Split % equally
              </button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {members.map((m) => {
                const previewMinor = splitStatus.previewMap.get(m.id);
                return (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="min-w-0">
                      <label
                        htmlFor={`${idPrefix}-pct-${m.id}`}
                        className="block truncate text-xs font-medium text-slate-800 dark:text-slate-200"
                      >
                        {m.display_name}
                      </label>
                      {previewMinor !== undefined && (
                        <span className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                          {formatMinor(previewMinor, currency)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <input
                        id={`${idPrefix}-pct-${m.id}`}
                        name={`pct_${m.id}`}
                        type="text"
                        inputMode="decimal"
                        placeholder="0"
                        value={pctInputs[m.id] ?? ""}
                        onChange={(e) =>
                          setPctInputs((prev) => ({
                            ...prev,
                            [m.id]: e.target.value,
                          }))
                        }
                        className="min-h-10 w-20 rounded-lg border border-slate-300 bg-transparent px-2 text-right text-sm tabular-nums text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:text-white"
                      />
                      <span className="text-xs font-medium text-slate-500">
                        %
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Shares Mode */}
        {splitType === "shares" && (
          <div className="space-y-2">
            <span className="block text-xs text-slate-500 dark:text-slate-400">
              Assign proportional shares (e.g. 2 for a couple, 1 for solo, 0 to
              exclude)
            </span>
            <div className="grid gap-2 sm:grid-cols-2">
              {members.map((m) => {
                const previewMinor = splitStatus.previewMap.get(m.id);
                return (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="min-w-0">
                      <label
                        htmlFor={`${idPrefix}-shares-${m.id}`}
                        className="block truncate text-xs font-medium text-slate-800 dark:text-slate-200"
                      >
                        {m.display_name}
                      </label>
                      {previewMinor !== undefined && (
                        <span className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                          {formatMinor(previewMinor, currency)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <input
                        id={`${idPrefix}-shares-${m.id}`}
                        name={`shares_${m.id}`}
                        type="text"
                        inputMode="decimal"
                        placeholder="1"
                        value={shareInputs[m.id] ?? "0"}
                        onChange={(e) =>
                          setShareInputs((prev) => ({
                            ...prev,
                            [m.id]: e.target.value,
                          }))
                        }
                        className="min-h-10 w-20 rounded-lg border border-slate-300 bg-transparent px-2 text-right text-sm tabular-nums text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:text-white"
                      />
                      <span className="text-xs font-medium text-slate-500">
                        &times;
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <p
          className={`text-xs font-medium ${
            splitStatus.tone === "ok"
              ? "text-emerald-700 dark:text-emerald-400"
              : splitStatus.tone === "error"
                ? "text-rose-600 dark:text-rose-400"
                : "text-slate-600 dark:text-slate-400"
          }`}
        >
          {splitStatus.message}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-12">
        <div className="sm:col-span-4">
          <label
            htmlFor={`${idPrefix}-date`}
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Purchase date
          </label>
          <input
            id={`${idPrefix}-date`}
            name="expenseDate"
            type="date"
            defaultValue={initialExpense?.expense.expense_date ?? todayIso}
            className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:text-white"
          />
        </div>

        <div className="sm:col-span-4">
          <label
            htmlFor={`${idPrefix}-location`}
            className="flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>Location (optional)</span>
          </label>
          <input
            id={`${idPrefix}-location`}
            name="location"
            type="text"
            maxLength={140}
            defaultValue={initialExpense?.expense.location ?? ""}
            placeholder="e.g. Contramar, Roma Norte"
            className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:text-white"
          />
        </div>

        <div className="sm:col-span-4">
          <label
            htmlFor={`${idPrefix}-notes`}
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Note (optional)
          </label>
          <input
            id={`${idPrefix}-notes`}
            name="notes"
            type="text"
            maxLength={400}
            defaultValue={initialExpense?.expense.notes ?? ""}
            placeholder="Optional details"
            className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:text-white"
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-12 sm:items-end">
        <div className="sm:col-span-9">
          <label
            htmlFor={`${idPrefix}-receipt`}
            className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            <Paperclip
              className="h-3.5 w-3.5 text-slate-400"
              aria-hidden="true"
            />
            <span>
              {initialExpense?.expense.receipt_path
                ? "Replace ticket / receipt (photo or PDF, max 5 MB)"
                : "Ticket / receipt photo (optional, JPG/PNG/WebP/PDF, max 5 MB)"}
            </span>
          </label>
          <input
            id={`${idPrefix}-receipt`}
            name="receiptFile"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf"
            className="mt-1 block w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-xs text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-slate-800 dark:border-slate-700 dark:text-slate-300 dark:file:bg-slate-800"
          />
          {initialExpense?.expense.receipt_path && (
            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs">
              {initialExpense.receiptUrl && (
                <a
                  href={initialExpense.receiptUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-emerald-600 hover:underline dark:text-emerald-400"
                >
                  View current ticket
                </a>
              )}
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-rose-600 dark:text-rose-400">
                <input
                  type="checkbox"
                  name="clearReceipt"
                  value="true"
                  className="h-3.5 w-3.5 rounded border-slate-300"
                />
                <span>Remove ticket</span>
              </label>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 sm:col-span-3">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={!splitStatus.valid}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Receipt className="h-4 w-4" aria-hidden="true" />
            <span>{isEditing ? "Save" : "Add expense"}</span>
          </button>
        </div>
      </div>
    </form>
  );
}
