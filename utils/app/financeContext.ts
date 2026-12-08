import { CategoryBudget, SavingsGoal, Transaction } from '@/types/finance';
import { Settings } from '@/types/settings';

export interface FinancialMetrics {
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
  savingsRate: number;
  topExpenseCategories: { category: string; amount: number; share: number }[];
}

export interface HealthFactor {
  label: string;
  score: number;
  max: number;
  tip: string;
}

export interface FinancialHealthReport {
  score: number;
  grade: 'A+' | 'A' | 'B' | 'C' | 'D';
  safeToSpendDaily: number;
  daysLeftInMonth: number;
  factors: HealthFactor[];
}

export function computeFinancialMetrics(
  transactions: Transaction[],
  settings?: Partial<Settings>,
): FinancialMetrics {
  const baseIncome = Number(settings?.monthlyIncome) || 0;
  const txIncome = transactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  const totalIncome = baseIncome + txIncome;

  const expenseTx = transactions.filter((t) => t.type === 'expense');
  const totalExpense = expenseTx.reduce(
    (sum, t) => sum + (Number(t.amount) || 0),
    0,
  );
  const netBalance = totalIncome - totalExpense;
  const savingsRate =
    totalIncome > 0
      ? Math.round(((totalIncome - totalExpense) / totalIncome) * 1000) / 10
      : 0;

  const categoryMap = new Map<string, number>();
  for (const tx of expenseTx) {
    const key = (tx.category || 'Uncategorized').trim();
    categoryMap.set(key, (categoryMap.get(key) || 0) + (Number(tx.amount) || 0));
  }

  const topExpenseCategories = Array.from(categoryMap.entries())
    .map(([category, amount]) => ({
      category,
      amount,
      share: totalExpense > 0 ? Math.round((amount / totalExpense) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);

  return {
    totalIncome,
    totalExpense,
    netBalance,
    savingsRate,
    topExpenseCategories,
  };
}

export function computeFinancialHealth(
  transactions: Transaction[],
  budgets: CategoryBudget[] = [],
  goals: SavingsGoal[] = [],
  settings?: Partial<Settings>,
  referenceDate: Date = new Date(),
): FinancialHealthReport {
  const metrics = computeFinancialMetrics(transactions, settings);
  const targetRate = settings?.savingsGoalPercent ?? 20;

  // 1. Savings Rate (max 35)
  let savingsScore = 0;
  if (metrics.totalIncome > 0) {
    const ratio = Math.max(0, metrics.savingsRate / Math.max(targetRate, 1));
    savingsScore = Math.min(35, Math.round(ratio * 28 + (metrics.netBalance > 0 ? 7 : 0)));
  }

  // 2. Budget Discipline (max 25)
  const spentByCat = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.type === 'expense') {
      const key = tx.category.toLowerCase();
      spentByCat.set(key, (spentByCat.get(key) || 0) + tx.amount);
    }
  }
  let budgetScore = 20;
  let overBudgetCount = 0;
  if (budgets.length > 0) {
    let within = 0;
    for (const b of budgets) {
      const spent = spentByCat.get(b.category.toLowerCase()) || 0;
      if (spent <= b.limit) within++;
      else overBudgetCount++;
    }
    budgetScore = Math.round((within / budgets.length) * 25);
  }

  // 3. Expense Diversity / Balance (max 20)
  const topShare = metrics.topExpenseCategories[0]?.share ?? 0;
  const balanceScore =
    metrics.totalExpense === 0
      ? 18
      : topShare > 75
      ? 10
      : topShare > 55
      ? 15
      : 20;

  // 4. Savings Goal Momentum (max 20)
  let goalScore = 10;
  if (goals.length > 0) {
    const avgPct =
      goals.reduce((sum, g) => sum + Math.min(1, g.saved / Math.max(g.target, 1)), 0) /
      goals.length;
    goalScore = Math.min(20, Math.round(8 + avgPct * 12));
  }

  const totalScore = Math.max(
    0,
    Math.min(100, savingsScore + budgetScore + balanceScore + goalScore),
  );

  const grade: FinancialHealthReport['grade'] =
    totalScore >= 90
      ? 'A+'
      : totalScore >= 80
      ? 'A'
      : totalScore >= 68
      ? 'B'
      : totalScore >= 52
      ? 'C'
      : 'D';

  const daysInMonth = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth() + 1,
    0,
  ).getDate();
  const daysLeftInMonth = Math.max(1, daysInMonth - referenceDate.getDate() + 1);

  const reserveTarget =
    metrics.totalIncome > 0 ? metrics.totalIncome * (targetRate / 100) : 0;
  const spendablePool = Math.max(0, metrics.netBalance - reserveTarget);
  const safeToSpendDaily =
    Math.round((spendablePool / daysLeftInMonth) * 100) / 100;

  return {
    score: totalScore,
    grade,
    safeToSpendDaily,
    daysLeftInMonth,
    factors: [
      {
        label: 'Savings Rate',
        score: savingsScore,
        max: 35,
        tip:
          metrics.savingsRate >= targetRate
            ? `Exceeding your ${targetRate}% savings target.`
            : `Aim to save ${targetRate}% of monthly inflows.`,
      },
      {
        label: 'Budget Discipline',
        score: budgetScore,
        max: 25,
        tip:
          overBudgetCount === 0
            ? 'All tracked category budgets are within limits.'
            : `${overBudgetCount} category budget(s) exceeded.`,
      },
      {
        label: 'Expense Balance',
        score: balanceScore,
        max: 20,
        tip:
          topShare > 65
            ? 'Spending is concentrated in one category.'
            : 'Healthy distribution across categories.',
      },
      {
        label: 'Goal Momentum',
        score: goalScore,
        max: 20,
        tip:
          goals.length > 0
            ? `Tracking ${goals.length} active savings goal(s).`
            : 'Add a savings goal to track milestones.',
      },
    ],
  };
}

export function buildFinancialSummary(
  transactions: Transaction[],
  settings?: Partial<Settings>,
  budgets: CategoryBudget[] = [],
  goals: SavingsGoal[] = [],
): string {
  const currency = settings?.currency || 'PKR ';
  const metrics = computeFinancialMetrics(transactions, settings);
  const health = computeFinancialHealth(transactions, budgets, goals, settings);
  const recent = transactions
    .slice()
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    .slice(0, 10);

  const lines: string[] = [
    '[LIVE FINANCIAL LEDGER SUMMARY]',
    `Currency: ${currency}`,
    `Base Monthly Income Setting: ${currency}${(Number(settings?.monthlyIncome) || 0).toFixed(2)}`,
    `Total Income (incl. base): ${currency}${metrics.totalIncome.toFixed(2)}`,
    `Total Expenses: ${currency}${metrics.totalExpense.toFixed(2)}`,
    `Net Balance / Cash Flow: ${currency}${metrics.netBalance.toFixed(2)}`,
    `Savings Rate: ${metrics.savingsRate.toFixed(1)}%`,
    `Financial Health Score: ${health.score}/100 (Grade ${health.grade})`,
    `Safe-to-Spend Daily (${health.daysLeftInMonth} days left in month): ${currency}${health.safeToSpendDaily.toFixed(2)}/day`,
  ];

  if (metrics.topExpenseCategories.length > 0) {
    lines.push('Top Expense Categories:');
    for (const c of metrics.topExpenseCategories) {
      lines.push(`- ${c.category}: ${currency}${c.amount.toFixed(2)} (${c.share}%)`);
    }
  }

  if (budgets.length > 0) {
    lines.push('Category Budgets:');
    for (const b of budgets) {
      const spent = transactions
        .filter(
          (t) =>
            t.type === 'expense' &&
            t.category.toLowerCase() === b.category.toLowerCase(),
        )
        .reduce((s, t) => s + t.amount, 0);
      lines.push(
        `- ${b.category}: ${currency}${spent.toFixed(2)} / ${currency}${b.limit.toFixed(2)}`,
      );
    }
  }

  if (goals.length > 0) {
    lines.push('Savings Goals:');
    for (const g of goals) {
      lines.push(
        `- ${g.name}: ${currency}${g.saved.toFixed(2)} / ${currency}${g.target.toFixed(2)}`,
      );
    }
  }

  if (recent.length > 0) {
    lines.push(`Latest ${recent.length} Transactions:`);
    for (const tx of recent) {
      const desc = tx.description ? ` — ${tx.description}` : '';
      lines.push(
        `- ${tx.date} | ${tx.type.toUpperCase()} | ${tx.category}: ${currency}${Number(tx.amount).toFixed(2)}${desc}`,
      );
    }
  } else {
    lines.push('No transactions logged yet.');
  }

  lines.push('[END FINANCIAL LEDGER]');
  return lines.join('\n');
}

function escapeCsvCell(value: string, isNumericColumn = false): string {
  let str = String(value ?? '');
  if (!isNumericColumn && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function transactionsToCsv(transactions: Transaction[]): string {
  const header = ['id', 'date', 'type', 'category', 'amount', 'description'].join(',');
  const rows = transactions.map((t) =>
    [
      escapeCsvCell(t.id),
      escapeCsvCell(t.date),
      escapeCsvCell(t.type),
      escapeCsvCell(t.category),
      escapeCsvCell(Number(t.amount).toFixed(2), true),
      escapeCsvCell(t.description || ''),
    ].join(','),
  );
  return [header, ...rows].join('\n');
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseTransactionsCsv(
  csvText: string,
  createId: () => string,
): Transaction[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  const firstCols = parseCsvLine(lines[0]).map((c) => c.toLowerCase());
  const hasHeader =
    firstCols.includes('amount') ||
    firstCols.includes('category') ||
    firstCols.includes('date');

  const startIdx = hasHeader ? 1 : 0;
  const idx = {
    id: hasHeader ? firstCols.indexOf('id') : -1,
    date: hasHeader ? firstCols.indexOf('date') : 0,
    type: hasHeader ? firstCols.indexOf('type') : 1,
    category: hasHeader ? firstCols.indexOf('category') : 2,
    amount: hasHeader ? firstCols.indexOf('amount') : 3,
    description: hasHeader ? firstCols.indexOf('description') : 4,
  };

  const parsed: Transaction[] = [];
  const today = new Date().toISOString().split('T')[0];

  for (let i = startIdx; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const rawAmount = parseFloat((cols[idx.amount] || '').replace(/[^0-9.-]/g, ''));
    if (Number.isNaN(rawAmount)) continue;

    const rawType = (cols[idx.type] || '').toLowerCase();
    const type: 'income' | 'expense' =
      rawType === 'income' || (rawType !== 'expense' && rawAmount > 0 && idx.type === -1)
        ? 'income'
        : 'expense';

    const category = cols[idx.category] || 'General';
    const date =
      cols[idx.date] && /\d{4}-\d{2}-\d{2}/.test(cols[idx.date])
        ? cols[idx.date]
        : today;

    parsed.push({
      id: idx.id >= 0 && cols[idx.id] ? cols[idx.id] : createId(),
      date,
      type,
      category,
      amount: Math.abs(rawAmount),
      description: idx.description >= 0 ? cols[idx.description] || '' : '',
    });
  }

  return parsed;
}
