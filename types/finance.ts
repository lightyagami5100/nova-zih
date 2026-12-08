export interface Transaction {
  id: string;
  date: string;
  category: string;
  amount: number;
  type: 'income' | 'expense';
  description?: string;
}

export interface CategoryBudget {
  category: string;
  limit: number;
}

export interface SavingsGoal {
  id: string;
  name: string;
  target: number;
  saved: number;
  deadline?: string;
}

export type FinanceActionType =
  | 'add_transaction'
  | 'delete_transaction'
  | 'set_monthly_income'
  | 'set_budget'
  | 'add_goal'
  | 'contribute_goal';

export interface ExecutedFinanceAction {
  id: string;
  type: FinanceActionType;
  summary: string;
  amount?: number;
  category?: string;
  txType?: 'income' | 'expense';
  transactionId?: string;
  goalId?: string;
  previousValue?: unknown;
  undone?: boolean;
}
