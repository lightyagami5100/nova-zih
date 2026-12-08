import {
  IconArrowDownRight,
  IconArrowUpRight,
  IconDownload,
  IconHeartRateMonitor,
  IconPlus,
  IconSearch,
  IconSparkles,
  IconTarget,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { FC, useContext, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { v4 as uuidv4 } from 'uuid';

import HomeContext from '@/pages/api/home/home.context';
import { CategoryBudget, SavingsGoal, Transaction } from '@/types/finance';
import { DEFAULT_PERSONAS } from '@/types/persona';
import { getSettings } from '@/utils/app/settings';
import {
  computeFinancialHealth,
  computeFinancialMetrics,
  parseTransactionsCsv,
  transactionsToCsv,
} from '@/utils/app/financeContext';

import { CashFlowChart } from '../Finance/CashFlowChart';

interface Props {}

const QUICK_CATEGORIES = [
  'Dining',
  'Groceries',
  'Rent',
  'Transport',
  'Tuition & Study',
  'Utilities',
  'Subscriptions',
  'Scholarship',
  'Freelance',
];

const SEGMENT_COLORS = [
  'bg-tint-bronze',
  'bg-tint-champagne',
  'bg-tint-sage',
  'bg-tint-titanium',
  'bg-tint-rose',
];

export const FinancialDashboard: FC<Props> = () => {
  const {
    state: { financialData, budgets, savingsGoals, selectedConversation },
    dispatch: homeDispatch,
    handleUpdateConversation,
    setActiveView,
  } = useContext(HomeContext);

  const settings = getSettings();
  const currency = settings.currency || '$';
  const baseIncome = settings.monthlyIncome || 0;

  const [transactions, setTransactions] = useState<Transaction[]>(
    financialData || [],
  );
  const [timeframe, setTimeframe] = useState<'7d' | '30d' | 'all'>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Quick Add Form
  const [newType, setNewType] = useState<'income' | 'expense'>('expense');
  const [newCategory, setNewCategory] = useState('Dining');
  const [newAmount, setNewAmount] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newDate, setNewDate] = useState(() => new Date().toISOString().split('T')[0]);

  // Budget & Goal mini forms
  const [budgetCategory, setBudgetCategory] = useState('');
  const [budgetLimit, setBudgetLimit] = useState('');
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');

  const csvInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTransactions(financialData || []);
  }, [financialData]);

  const persistTransactions = (next: Transaction[]) => {
    setTransactions(next);
    homeDispatch({ field: 'financialData', value: next });
    localStorage.setItem('financialData', JSON.stringify(next));
  };

  const persistBudgets = (next: CategoryBudget[]) => {
    homeDispatch({ field: 'budgets', value: next });
    localStorage.setItem('novaBudgets', JSON.stringify(next));
  };

  const persistGoals = (next: SavingsGoal[]) => {
    homeDispatch({ field: 'savingsGoals', value: next });
    localStorage.setItem('novaSavingsGoals', JSON.stringify(next));
  };

  const handleAddTransaction = (e?: React.FormEvent) => {
    e?.preventDefault();
    const parsedAmount = parseFloat(newAmount);
    if (!newCategory.trim() || Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      toast.error('Enter a valid category and positive amount');
      return;
    }

    const item: Transaction = {
      id: uuidv4(),
      date: newDate || new Date().toISOString().split('T')[0],
      category: newCategory.trim(),
      amount: parsedAmount,
      type: newType,
      description: newDescription.trim(),
    };

    persistTransactions([...transactions, item]);
    setNewAmount('');
    setNewDescription('');
    toast.success(`Logged ${newType}: ${currency}${parsedAmount.toFixed(2)}`);
  };

  const handleDelete = (id: string) => {
    persistTransactions(transactions.filter((t) => t.id !== id));
    toast.success('Entry removed');
  };

  const handleAddBudget = (e: React.FormEvent) => {
    e.preventDefault();
    const limit = parseFloat(budgetLimit);
    if (!budgetCategory.trim() || Number.isNaN(limit) || limit <= 0) {
      toast.error('Enter a budget category and positive limit');
      return;
    }
    const cleanCat = budgetCategory.trim();
    const exists = budgets.some(
      (b) => b.category.toLowerCase() === cleanCat.toLowerCase(),
    );
    const next = exists
      ? budgets.map((b) =>
          b.category.toLowerCase() === cleanCat.toLowerCase()
            ? { category: b.category, limit }
            : b,
        )
      : [...budgets, { category: cleanCat, limit }];
    persistBudgets(next);
    setBudgetCategory('');
    setBudgetLimit('');
    toast.success(`Set ${cleanCat} budget to ${currency}${limit}`);
  };

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const target = parseFloat(goalTarget);
    if (!goalName.trim() || Number.isNaN(target) || target <= 0) {
      toast.error('Enter a goal name and target amount');
      return;
    }
    persistGoals([
      ...savingsGoals,
      { id: uuidv4(), name: goalName.trim(), target, saved: 0 },
    ]);
    setGoalName('');
    setGoalTarget('');
    toast.success(`Created savings goal: ${goalName.trim()}`);
  };

  const handleContributeGoal = (id: string, delta: number) => {
    persistGoals(
      savingsGoals.map((g) =>
        g.id === id ? { ...g, saved: Math.max(0, g.saved + delta) } : g,
      ),
    );
    toast.success(`Added ${currency}${delta} toward goal`);
  };

  const handleExportCsv = () => {
    const csv = transactionsToCsv(transactions);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nova-ledger-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success('Exported CSV ledger');
  };

  const handleImportCsv = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const parsed = parseTransactionsCsv(text, uuidv4);
      if (parsed.length === 0) {
        toast.error('No valid transactions found in CSV');
        return;
      }
      persistTransactions([...transactions, ...parsed]);
      toast.success(`Imported ${parsed.length} transactions`);
    };
    reader.readAsText(file);
  };

  const scopedTransactions = useMemo(() => {
    if (timeframe === 'all') return transactions;
    const days = timeframe === '7d' ? 7 : 30;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    const cutoffStr = cutoff.toISOString().split('T')[0];
    return transactions.filter((t) => (t.date || '') >= cutoffStr);
  }, [transactions, timeframe]);

  const metrics = useMemo(
    () => computeFinancialMetrics(scopedTransactions, settings),
    [scopedTransactions, settings],
  );

  const health = useMemo(
    () => computeFinancialHealth(scopedTransactions, budgets, savingsGoals, settings),
    [scopedTransactions, budgets, savingsGoals, settings],
  );

  const spentByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of scopedTransactions) {
      if (tx.type === 'expense') {
        const key = tx.category.toLowerCase();
        map.set(key, (map.get(key) || 0) + tx.amount);
      }
    }
    return map;
  }, [scopedTransactions]);

  const visibleLedger = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedTransactions
      .filter((t) => (typeFilter === 'all' ? true : t.type === typeFilter))
      .filter((t) => {
        if (!q) return true;
        return (
          t.category.toLowerCase().includes(q) ||
          (t.description || '').toLowerCase().includes(q) ||
          t.date.includes(q)
        );
      })
      .slice()
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [scopedTransactions, typeFilter, searchQuery]);

  const askNovaWithPrompt = (promptText: string) => {
    const advisor = DEFAULT_PERSONAS.find((p) => p.id === 'financial');
    if (selectedConversation && advisor) {
      handleUpdateConversation(selectedConversation, {
        key: 'prompt',
        value: advisor.prompt,
      });
    }
    homeDispatch({ field: 'financeContextEnabled', value: true });
    homeDispatch({ field: 'composerDraft', value: promptText });
    setActiveView('chat');
  };

  const savingsTarget = settings.savingsGoalPercent ?? 20;
  const withinRange = metrics.savingsRate >= savingsTarget;

  return (
    <div className="flex-1 h-full overflow-y-auto px-4 sm:px-6 py-4 sm:py-6 pb-24 sm:pb-8">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Top Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              Conversational Local Wealth Studio
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
              Wealth & Cash Flow
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="liquid-segment flex items-center text-xs font-medium">
              {(['7d', '30d', 'all'] as const).map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => setTimeframe(tf)}
                  className={`rounded-full px-3 py-1 uppercase transition-all ${
                    timeframe === tf
                      ? 'liquid-segment-active'
                      : 'text-slate-600 dark:text-zinc-400'
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>

            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleImportCsv(f);
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={() => csvInputRef.current?.click()}
              className="liquid-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-zinc-200"
            >
              <IconUpload size={14} />
              <span>Import CSV</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="liquid-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-zinc-200"
            >
              <IconDownload size={14} />
              <span>Export</span>
            </button>

            <button
              type="button"
              onClick={() =>
                askNovaWithPrompt(
                  'Review my live financial ledger, budgets, and savings goals, and give me specific actions to hit my target.',
                )
              }
              className="inline-flex items-center gap-1.5 rounded-full bg-apple-blue hover:bg-apple-blueHover px-4 py-1.5 text-xs font-medium text-white shadow-glass-pill transition-all"
            >
              <IconSparkles size={14} />
              <span>Ask Nova AI</span>
            </button>
          </div>
        </div>

        {/* Hero Bento Row: Balance + 4 Tinted Macro Tiles | Cash Flow Chart */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="liquid-glass rounded-3xl p-5 lg:col-span-6 flex flex-col justify-between gap-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                  Available Net Balance
                </div>
                <div className="mt-1 text-3xl sm:text-4xl font-semibold tracking-tight tabular-nums text-slate-900 dark:text-white">
                  {currency}
                  {metrics.netBalance.toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-zinc-400">
                  <span>
                    Base income: {currency}
                    {baseIncome.toLocaleString()}
                  </span>
                  <span>•</span>
                  <button
                    type="button"
                    onClick={() => homeDispatch({ field: 'isSettingsOpen', value: true })}
                    className="text-apple-blue hover:underline font-medium"
                  >
                    Adjust profile
                  </button>
                </div>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
                  withinRange
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    withinRange ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
                {withinRange
                  ? `Within target (${savingsTarget}%+)`
                  : `Below ${savingsTarget}% target`}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="glass-tile-bronze rounded-2xl p-3">
                <div className="text-[11px] font-medium text-amber-900/80 dark:text-amber-200/80">
                  Income
                </div>
                <div className="mt-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
                  {currency}
                  {metrics.totalIncome.toLocaleString(undefined, {
                    maximumFractionDigits: 0,
                  })}
                </div>
              </div>

              <div className="glass-tile-rose rounded-2xl p-3">
                <div className="text-[11px] font-medium text-rose-900/80 dark:text-rose-200/80">
                  Expenses
                </div>
                <div className="mt-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
                  {currency}
                  {metrics.totalExpense.toLocaleString(undefined, {
                    maximumFractionDigits: 0,
                  })}
                </div>
              </div>

              <div className="glass-tile-sage rounded-2xl p-3">
                <div className="text-[11px] font-medium text-emerald-900/80 dark:text-emerald-200/80">
                  Net Saved
                </div>
                <div className="mt-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
                  {currency}
                  {metrics.netBalance.toLocaleString(undefined, {
                    maximumFractionDigits: 0,
                  })}
                </div>
              </div>

              <div className="glass-tile-champagne rounded-2xl p-3">
                <div className="text-[11px] font-medium text-yellow-900/80 dark:text-amber-100/80">
                  Savings Rate
                </div>
                <div className="mt-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
                  {metrics.savingsRate.toFixed(1)}%
                </div>
              </div>
            </div>
          </div>

          <div className="liquid-glass rounded-3xl p-5 lg:col-span-6">
            <CashFlowChart
              transactions={scopedTransactions}
              baseIncome={baseIncome}
              currency={currency}
            />
          </div>
        </div>

        {/* Financial Health Score + Safe-to-Spend Daily Allowance + Budgets & Goals */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Health Score Card */}
          <div className="liquid-glass rounded-3xl p-5 lg:col-span-4 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-zinc-400">
                  <IconHeartRateMonitor size={15} className="text-apple-blue" />
                  <span>Financial Health Score</span>
                </div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-3xl font-semibold tabular-nums text-slate-900 dark:text-white">
                    {health.score}
                  </span>
                  <span className="text-xs text-slate-400 dark:text-zinc-500">/ 100</span>
                </div>
              </div>
              <span className="rounded-2xl bg-apple-blue/15 px-3 py-1 text-sm font-bold text-apple-blue">
                Grade {health.grade}
              </span>
            </div>

            <div className="glass-tile-sage rounded-2xl p-3">
              <div className="text-[11px] font-medium text-emerald-900/80 dark:text-emerald-200/80">
                Safe to Spend Today ({health.daysLeftInMonth}d left in month)
              </div>
              <div className="mt-0.5 text-xl font-semibold tabular-nums text-slate-900 dark:text-white">
                {currency}
                {health.safeToSpendDaily.toFixed(2)}{' '}
                <span className="text-xs font-normal opacity-75">/ day</span>
              </div>
            </div>

            <div className="space-y-2">
              {health.factors.map((f) => (
                <div key={f.label} className="text-xs">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-medium text-slate-700 dark:text-zinc-300">
                      {f.label}
                    </span>
                    <span className="tabular-nums text-slate-500 dark:text-zinc-400">
                      {f.score}/{f.max}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-black/5 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-apple-blue transition-all"
                      style={{ width: `${Math.round((f.score / f.max) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Monthly Category Budgets */}
          <div className="liquid-glass rounded-3xl p-5 lg:col-span-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Monthly Budgets
                </h2>
                <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                  Chat-editable
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mb-3">
                Try saying in chat: &ldquo;Set my Dining budget to $200&rdquo;
              </p>

              <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                {budgets.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-500 dark:text-zinc-400">
                    No category budgets configured yet.
                  </div>
                ) : (
                  budgets.map((b) => {
                    const spent = spentByCategory.get(b.category.toLowerCase()) || 0;
                    const pct = Math.min(100, Math.round((spent / Math.max(b.limit, 1)) * 100));
                    const barColor =
                      spent > b.limit
                        ? 'bg-rose-500'
                        : pct >= 80
                        ? 'bg-amber-400'
                        : 'bg-emerald-500';
                    return (
                      <div key={b.category} className="text-xs">
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-medium text-slate-800 dark:text-zinc-200">
                            {b.category}
                          </span>
                          <div className="flex items-center gap-2 tabular-nums">
                            <span
                              className={
                                spent > b.limit
                                  ? 'text-rose-500 font-semibold'
                                  : 'text-slate-600 dark:text-zinc-300'
                              }
                            >
                              {currency}
                              {spent.toFixed(0)} / {currency}
                              {b.limit.toFixed(0)}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                persistBudgets(
                                  budgets.filter((x) => x.category !== b.category),
                                )
                              }
                              aria-label={`Remove ${b.category} budget`}
                              className="text-slate-400 hover:text-rose-500"
                            >
                              <IconTrash size={12} />
                            </button>
                          </div>
                        </div>
                        <div className="h-2 w-full rounded-full bg-black/5 dark:bg-white/10 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${barColor}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <form onSubmit={handleAddBudget} className="flex items-center gap-1.5 pt-2 border-t border-black/5 dark:border-white/10">
              <input
                type="text"
                value={budgetCategory}
                onChange={(e) => setBudgetCategory(e.target.value)}
                placeholder="Category"
                className="min-w-0 flex-1 rounded-full border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.05] px-3 py-1.5 text-xs"
              />
              <input
                type="number"
                value={budgetLimit}
                onChange={(e) => setBudgetLimit(e.target.value)}
                placeholder="Limit"
                className="w-20 rounded-full border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.05] px-3 py-1.5 text-xs tabular-nums"
              />
              <button
                type="submit"
                aria-label="Add budget"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-apple-blue text-white"
              >
                <IconPlus size={14} />
              </button>
            </form>
          </div>

          {/* Savings Goals */}
          <div className="liquid-glass rounded-3xl p-5 lg:col-span-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <IconTarget size={15} className="text-tint-bronze" />
                  <span>Savings Goals</span>
                </h2>
                <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                  {savingsGoals.length} active
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mb-3">
                Or say: &ldquo;Put $50 toward Emergency Fund goal&rdquo;
              </p>

              <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                {savingsGoals.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-500 dark:text-zinc-400">
                    Add a savings milestone below.
                  </div>
                ) : (
                  savingsGoals.map((g) => {
                    const pct = Math.min(
                      100,
                      Math.round((g.saved / Math.max(g.target, 1)) * 100),
                    );
                    return (
                      <div
                        key={g.id}
                        className="rounded-2xl border border-black/5 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.03] p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="font-semibold text-slate-900 dark:text-white truncate">
                            {g.name}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleContributeGoal(g.id, 50)}
                              className="rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300"
                            >
                              +{currency}50
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                persistGoals(savingsGoals.filter((x) => x.id !== g.id))
                              }
                              aria-label={`Delete ${g.name}`}
                              className="text-slate-400 hover:text-rose-500 p-0.5"
                            >
                              <IconTrash size={12} />
                            </button>
                          </div>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-black/5 dark:bg-white/10 overflow-hidden mb-1">
                          <div
                            className="h-full rounded-full bg-tint-bronze transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-zinc-400 tabular-nums">
                          <span>
                            {currency}
                            {g.saved.toLocaleString()} / {currency}
                            {g.target.toLocaleString()}
                          </span>
                          <span>{pct}%</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <form onSubmit={handleAddGoal} className="flex items-center gap-1.5 pt-2 border-t border-black/5 dark:border-white/10">
              <input
                type="text"
                value={goalName}
                onChange={(e) => setGoalName(e.target.value)}
                placeholder="Goal name"
                className="min-w-0 flex-1 rounded-full border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.05] px-3 py-1.5 text-xs"
              />
              <input
                type="number"
                value={goalTarget}
                onChange={(e) => setGoalTarget(e.target.value)}
                placeholder="Target"
                className="w-20 rounded-full border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.05] px-3 py-1.5 text-xs tabular-nums"
              />
              <button
                type="submit"
                aria-label="Add savings goal"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-apple-blue text-white"
              >
                <IconPlus size={14} />
              </button>
            </form>
          </div>
        </div>

        {/* Middle Bento Row: Category Breakdown + Segmented Meter | Quick Log Transaction */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="liquid-glass rounded-3xl p-5 lg:col-span-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Spending Breakdown
                </h2>
                <span className="text-xs text-slate-500 dark:text-zinc-400 tabular-nums">
                  {metrics.topExpenseCategories.length} categories
                </span>
              </div>

              {metrics.topExpenseCategories.length > 0 ? (
                <>
                  <div className="flex h-3.5 w-full gap-1 rounded-full bg-black/5 dark:bg-white/5 p-0.5 mb-4">
                    {metrics.topExpenseCategories.map((cat, idx) => (
                      <div
                        key={cat.category}
                        style={{ width: `${Math.max(cat.share, 6)}%` }}
                        title={`${cat.category}: ${cat.share}%`}
                        className={`h-full rounded-full ${
                          SEGMENT_COLORS[idx % SEGMENT_COLORS.length]
                        }`}
                      />
                    ))}
                  </div>

                  <div className="space-y-2.5">
                    {metrics.topExpenseCategories.map((cat, idx) => (
                      <div
                        key={cat.category}
                        className="flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                              SEGMENT_COLORS[idx % SEGMENT_COLORS.length]
                            }`}
                          />
                          <span className="truncate font-medium text-slate-800 dark:text-zinc-200">
                            {cat.category}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0 tabular-nums">
                          <span className="text-slate-500 dark:text-zinc-400">
                            {cat.share}%
                          </span>
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {currency}
                            {cat.amount.toFixed(2)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="py-8 text-center text-xs text-slate-500 dark:text-zinc-400">
                  No expenses logged in this timeframe.
                </div>
              )}
            </div>

            <div className="mt-5 pt-4 border-t border-black/5 dark:border-white/10">
              <div className="text-[11px] font-medium text-slate-500 dark:text-zinc-400 mb-2">
                One-Click AI Analysis
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  {
                    label: 'Audit spending',
                    q: 'Audit my top spending categories and point out where I can cut 15% without hurting student life.',
                  },
                  {
                    label: '30-day savings plan',
                    q: 'Build a realistic 30-day savings plan based on my current income, budgets, and savings goals.',
                  },
                  {
                    label: 'Chat-log demo',
                    q: 'I spent $14.50 on campus lunch and $9 on Uber today.',
                  },
                ].map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => askNovaWithPrompt(chip.q)}
                    className="liquid-pill inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium text-slate-700 dark:text-zinc-200"
                  >
                    <IconSparkles size={12} className="text-apple-blue" />
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <form
            onSubmit={handleAddTransaction}
            className="liquid-glass rounded-3xl p-5 lg:col-span-7 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-4">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Log Transaction
                </h2>

                <div className="liquid-segment flex items-center text-xs font-medium">
                  <button
                    type="button"
                    onClick={() => setNewType('expense')}
                    className={`rounded-full px-3.5 py-1 transition-all ${
                      newType === 'expense'
                        ? 'liquid-segment-active'
                        : 'text-slate-600 dark:text-zinc-400'
                    }`}
                  >
                    Expense
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewType('income')}
                    className={`rounded-full px-3.5 py-1 transition-all ${
                      newType === 'income'
                        ? 'liquid-segment-active'
                        : 'text-slate-600 dark:text-zinc-400'
                    }`}
                  >
                    Income
                  </button>
                </div>
              </div>

              <div className="mb-3 flex flex-wrap gap-1.5">
                {QUICK_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setNewCategory(cat)}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition-all ${
                      newCategory === cat
                        ? 'bg-apple-blue text-white shadow-glass-sm'
                        : 'bg-black/5 dark:bg-white/[0.06] text-slate-600 dark:text-zinc-300 hover:bg-black/10 dark:hover:bg-white/15'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400 mb-1">
                    Category
                  </label>
                  <input
                    type="text"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    placeholder="e.g. Dining"
                    className="w-full rounded-2xl border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.05] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-apple-blue/60"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400 mb-1">
                    Amount ({currency})
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={newAmount}
                    onChange={(e) => setNewAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full rounded-2xl border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.05] px-3.5 py-2.5 text-sm tabular-nums text-slate-900 dark:text-white focus:border-apple-blue/60"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400 mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    className="w-full rounded-2xl border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.05] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-apple-blue/60"
                  />
                </div>
              </div>

              <div className="mt-3">
                <label className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400 mb-1">
                  Note (optional)
                </label>
                <input
                  type="text"
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Merchant, textbook title, or context..."
                  className="w-full rounded-2xl border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.05] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-apple-blue/60"
                />
              </div>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-full bg-apple-blue hover:bg-apple-blueHover px-5 py-2.5 text-xs font-semibold text-white shadow-glass-pill transition-all active:scale-[0.98]"
              >
                <IconPlus size={15} stroke={2.2} />
                Add Entry
              </button>
            </div>
          </form>
        </div>

        {/* Bottom Bento Row: Transaction Report Ledger */}
        <div className="liquid-glass rounded-3xl p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Transaction Report
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                {visibleLedger.length} entries shown
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex items-center">
                <IconSearch
                  size={14}
                  className="pointer-events-none absolute left-3 text-slate-400"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter category or note..."
                  className="rounded-full border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.05] py-1.5 pl-8 pr-3 text-xs text-slate-900 dark:text-white placeholder-slate-400"
                />
              </div>

              <div className="liquid-segment flex items-center text-xs font-medium">
                {(['all', 'income', 'expense'] as const).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => setTypeFilter(kind)}
                    className={`rounded-full px-3 py-1 capitalize transition-all ${
                      typeFilter === kind
                        ? 'liquid-segment-active'
                        : 'text-slate-600 dark:text-zinc-400'
                    }`}
                  >
                    {kind}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {visibleLedger.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-zinc-400">
              No matching transactions. Log an entry above, import CSV, or tell NOVA in chat!
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-black/5 dark:border-white/10">
              <table className="min-w-full divide-y divide-black/5 dark:divide-white/10 text-left text-xs">
                <thead className="bg-black/[0.02] dark:bg-white/[0.03] text-slate-500 dark:text-zinc-400">
                  <tr>
                    <th className="py-3 pl-4 font-medium">Date</th>
                    <th className="px-3 py-3 font-medium">Category</th>
                    <th className="px-3 py-3 font-medium">Note</th>
                    <th className="px-3 py-3 font-medium">Type</th>
                    <th className="px-3 py-3 text-right font-medium">Amount</th>
                    <th className="py-3 pr-4 text-right font-medium">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5 dark:divide-white/[0.06]">
                  {visibleLedger.map((tx) => (
                    <tr
                      key={tx.id}
                      className="hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="whitespace-nowrap py-3 pl-4 tabular-nums text-slate-600 dark:text-zinc-300">
                        {tx.date}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <span className="rounded-full bg-black/5 dark:bg-white/10 px-2.5 py-0.5 font-medium text-slate-800 dark:text-zinc-200">
                          {tx.category}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-slate-600 dark:text-zinc-400 max-w-[240px] truncate">
                        {tx.description || '—'}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-medium ${
                            tx.type === 'income'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {tx.type === 'income' ? (
                            <IconArrowUpRight size={12} />
                          ) : (
                            <IconArrowDownRight size={12} />
                          )}
                          {tx.type}
                        </span>
                      </td>
                      <td
                        className={`whitespace-nowrap px-3 py-3 text-right font-semibold tabular-nums ${
                          tx.type === 'income'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {currency}
                        {Number(tx.amount).toFixed(2)}
                      </td>
                      <td className="whitespace-nowrap py-3 pr-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(tx.id)}
                          aria-label="Delete transaction"
                          className="rounded-full p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                        >
                          <IconTrash size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
