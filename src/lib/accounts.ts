export const ACCOUNT_TYPES = [
  "checking",
  "savings",
  "cash",
  "credit",
  "investment",
] as const;

export type AccountType = (typeof ACCOUNT_TYPES)[number];

export interface AccountTypeMeta {
  value: AccountType;
  label: string;
  description: string;
  isLiability: boolean;
}

export const ACCOUNT_TYPE_META: Record<AccountType, AccountTypeMeta> = {
  checking: {
    value: "checking",
    label: "Checking",
    description: "Everyday bank account or debit card",
    isLiability: false,
  },
  savings: {
    value: "savings",
    label: "Savings",
    description: "Emergency fund or goal savings",
    isLiability: false,
  },
  cash: {
    value: "cash",
    label: "Cash",
    description: "Physical wallet or cash on hand",
    isLiability: false,
  },
  credit: {
    value: "credit",
    label: "Credit Card",
    description: "Use negative balance for amount owed (e.g. -250.00)",
    isLiability: true,
  },
  investment: {
    value: "investment",
    label: "Investment",
    description: "Brokerage, retirement, or long-term holdings",
    isLiability: false,
  },
};

export interface AccountRow {
  id: string;
  workspace_id: string;
  name: string;
  type: AccountType;
  initial_balance_minor: number;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export function isAccountType(value: string): value is AccountType {
  return (ACCOUNT_TYPES as readonly string[]).includes(value);
}
