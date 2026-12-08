import {
  IconArrowDownRight,
  IconArrowUpRight,
  IconDownload,
  IconPlus,
  IconSearch,
  IconSparkles,
  IconTrash,
  IconUpload,
  IconX,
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
  'bg-[#F48444]',
  'bg-[#E8F042]',
  'bg-[#6D28D9]',
  'bg-[#38BDF8]',
  'bg-[#10B981]',
];

interface RingProps {
  label: string;
  percent: number;
  color: string;
}

const ProgressRing: FC<RingProps> = ({ label, percent, color }) => {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const radius = 25;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative h-16 w-16 flex items-center justify-center">
        <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64">
          <circle
            cx="32"
            cy="32"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.14)"
            strokeWidth="5.5"
          />
          <circle
            cx="32"
            cy="32"
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-all duration-500"
          />
        </svg>
        <span className="absolute text-[12.5px] font-bold text-[#FAF7F2] tabular-nums">
          {clamped}%
        </span>
      </div>
      <span className="text-[11.5px] font-medium text-white/70 text-center">
        {label}
      </span>
    </div>
  );
};

export const FinancialDashboard: FC<Props> = () => {
  const {
    state: { financialData, budgets, savingsGoals, selectedConversation },
    dispatch: homeDispatch,
    handleUpdateConversation,
    setActiveView,
  } = useContext(HomeContext);

  const settings = getSettings();
  const currency = settings.currency || 'PKR ';
  const baseIncome = settings.monthlyIncome || 0;
  const goalStep = currency.includes('PKR') || currency.includes('Rs') ? 1000 : 50;

  const [transactions, setTransactions] = useState<Transaction[]>(
    financialData || [],
  );
  const [timeframe, setTimeframe] = useState<'7d' | '30d' | 'all'>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [panelTab, setPanelTab] = useState<'budgets' | 'goals' | 'mix'>('budgets');
  const [activeModal, setActiveModal] = useState<'entry' | 'budget' | 'goal' | null>(
    null,
  );

  // Modal Form States
  const [newType, setNewType] = useState<'income' | 'expense'>('expense');
  const [newCategory, setNewCategory] = useState('Dining');
  const [newAmount, setNewAmount] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newDate, setNewDate] = useState(() => new Date().toISOString().split('T')[0]);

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
    setActiveModal(null);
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
    setActiveModal(null);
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
    setActiveModal(null);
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

  const budgetUsedPct = useMemo(() => {
    const totalLimit = budgets.reduce((sum, b) => sum + b.limit, 0);
    if (totalLimit <= 0) return 0;
    const totalSpent = budgets.reduce(
      (sum, b) => sum + (spentByCategory.get(b.category.toLowerCase()) || 0),
      0,
    );
    return Math.min(100, Math.round((totalSpent / totalLimit) * 100));
  }, [budgets, spentByCategory]);

  const goalsFundedPct = useMemo(() => {
    const totalTarget = savingsGoals.reduce((sum, g) => sum + g.target, 0);
    if (totalTarget <= 0) return 0;
    const totalSaved = savingsGoals.reduce((sum, g) => sum + g.saved, 0);
    return Math.min(100, Math.round((totalSaved / totalTarget) * 100));
  }, [savingsGoals]);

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

  return (
    <div className="flex-1 h-full overflow-y-auto px-5 sm:px-8 py-5 sm:py-7 pb-24 sm:pb-10">
      <div className="mx-auto max-w-[1220px] space-y-6">
        {/* Studio Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <div className="text-[12px] font-bold uppercase tracking-widest text-[#F48444]">
              Wealth Studio • Personal Intelligence
            </div>
            <h1 className="mt-1 text-3xl sm:text-[38px] font-bold tracking-[-0.025em] leading-tight">
              Wealth &amp; Cash Flow
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="studio-pill flex items-center rounded-full p-1 text-[12.5px] font-semibold">
              {(['7d', '30d', 'all'] as const).map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => setTimeframe(tf)}
                  className={`rounded-full px-3.5 py-1.5 uppercase transition-all ${
                    timeframe === tf
                      ? 'studio-pill-active'
                      : 'text-[#5F5A54] dark:text-[#A69E94]'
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
              title="Import CSV"
              className="studio-pill inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-semibold"
            >
              <IconUpload size={15} />
              <span>Import</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              title="Export CSV"
              className="studio-pill inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-semibold"
            >
              <IconDownload size={15} />
              <span>Export</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('entry')}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#161514] text-[#FAF7F2] dark:bg-[#E8F042] dark:text-[#161514] px-4 py-2 text-[13px] font-bold transition-transform hover:scale-[1.02]"
            >
              <IconPlus size={16} stroke={2.3} />
              <span>Log Entry</span>
            </button>

            <button
              type="button"
              onClick={() =>
                askNovaWithPrompt(
                  'Review my live financial ledger, budgets, and savings goals, and give me specific actions to hit my target.',
                )
              }
              className="inline-flex items-center gap-1.5 rounded-full bg-[#F48444] text-[#161514] px-4 py-2 text-[13px] font-bold transition-transform hover:scale-[1.02]"
            >
              <IconSparkles size={15} />
              <span>Ask Nova</span>
            </button>
          </div>
        </div>

        {/* Hero Studio Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Dark Anchor Net Balance Card + 3 Progress Rings */}
          <div className="studio-card-ink rounded-[30px] p-7 lg:col-span-4 flex flex-col justify-between gap-6">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[12.5px] font-bold uppercase tracking-wider text-white/60">
                  Net Balance
                </span>
                <button
                  type="button"
                  onClick={() => homeDispatch({ field: 'isSettingsOpen', value: true })}
                  className="text-[12px] font-semibold text-[#E8F042] hover:underline"
                >
                  Base {currency}
                  {baseIncome.toLocaleString()} ↗
                </button>
              </div>
              <div className="mt-2 text-4xl sm:text-[42px] font-extrabold tracking-tight tabular-nums text-[#FAF7F2]">
                {currency}
                {metrics.netBalance.toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10">
              <ProgressRing
                label="Savings"
                percent={metrics.savingsRate}
                color="#E8F042"
              />
              <ProgressRing
                label="Budget Used"
                percent={budgetUsedPct}
                color="#F48444"
              />
              <ProgressRing
                label="Goals Funded"
                percent={goalsFundedPct}
                color="#38BDF8"
              />
            </div>
          </div>

          {/* Enlarged Cash Flow Trajectory */}
          <div className="studio-card rounded-[30px] p-7 lg:col-span-5">
            <CashFlowChart
              transactions={scopedTransactions}
              baseIncome={baseIncome}
              currency={currency}
            />
          </div>

          {/* Stacked Coral + Citron Insight Cards */}
          <div className="lg:col-span-3 flex flex-col gap-5">
            <div className="studio-card-coral rounded-[28px] p-6 flex-1 flex flex-col justify-between">
              <div className="flex items-start justify-between gap-2">
                <span className="text-[12.5px] font-bold uppercase tracking-wider opacity-80">
                  Safe to Spend Today
                </span>
                <button
                  type="button"
                  onClick={() =>
                    askNovaWithPrompt(
                      'How should I optimize my daily safe-to-spend budget for the rest of this month?',
                    )
                  }
                  aria-label="Ask Nova about daily allowance"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[#161514] text-[#FAF7F2]"
                >
                  <IconArrowUpRight size={15} />
                </button>
              </div>
              <div>
                <div className="mt-2 text-3xl font-extrabold tabular-nums">
                  {currency}
                  {health.safeToSpendDaily.toFixed(2)}
                </div>
                <div className="mt-1 text-[12.5px] font-semibold opacity-80">
                  {health.daysLeftInMonth} days left this month
                </div>
              </div>
            </div>

            <div className="studio-card-citron rounded-[28px] p-6 flex-1 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-bold uppercase tracking-wider opacity-80">
                  Health Score
                </span>
                <span className="rounded-full bg-[#161514] text-[#FAF7F2] px-3 py-0.5 text-[12px] font-bold">
                  Grade {health.grade}
                </span>
              </div>
              <div>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <span className="text-3xl font-extrabold tabular-nums">
                    {health.score}
                  </span>
                  <span className="text-[14px] font-bold opacity-70">/ 100</span>
                </div>
                <div className="mt-1 text-[12.5px] font-semibold opacity-80">
                  Based on savings, budgets &amp; goals
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 4 Spacious Macro Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="studio-card rounded-3xl p-5">
            <div className="text-[12.5px] font-semibold text-[#5F5A54] dark:text-[#A69E94]">
              Total Inflow
            </div>
            <div className="mt-1.5 text-2xl font-bold tabular-nums">
              {currency}
              {metrics.totalIncome.toLocaleString(undefined, {
                maximumFractionDigits: 0,
              })}
            </div>
          </div>

          <div className="studio-card rounded-3xl p-5">
            <div className="text-[12.5px] font-semibold text-[#5F5A54] dark:text-[#A69E94]">
              Total Expenses
            </div>
            <div className="mt-1.5 text-2xl font-bold tabular-nums">
              {currency}
              {metrics.totalExpense.toLocaleString(undefined, {
                maximumFractionDigits: 0,
              })}
            </div>
          </div>

          <div className="studio-card rounded-3xl p-5">
            <div className="text-[12.5px] font-semibold text-[#5F5A54] dark:text-[#A69E94]">
              Transactions
            </div>
            <div className="mt-1.5 text-2xl font-bold tabular-nums">
              {scopedTransactions.length}
            </div>
          </div>

          <div className="studio-card rounded-3xl p-5">
            <div className="text-[12.5px] font-semibold text-[#5F5A54] dark:text-[#A69E94]">
              Savings Rate
            </div>
            <div className="mt-1.5 text-2xl font-bold tabular-nums">
              {metrics.savingsRate.toFixed(1)}%
            </div>
          </div>
        </div>

        {/* Bottom Workspace Row: Budgets / Goals / Breakdown | Recent Ledger */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Tabbed Planning Card */}
          <div className="studio-card rounded-[30px] p-6 lg:col-span-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                <div className="studio-card-subtle inline-flex items-center rounded-full p-1 text-[12.5px] font-semibold">
                  {(
                    [
                      { id: 'budgets', label: 'Budgets' },
                      { id: 'goals', label: 'Goals' },
                      { id: 'mix', label: 'Spending Mix' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setPanelTab(tab.id)}
                      className={`rounded-full px-3.5 py-1.5 transition-all ${
                        panelTab === tab.id
                          ? 'studio-pill-active'
                          : 'text-[#5F5A54] dark:text-[#A69E94]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {panelTab !== 'mix' && (
                  <button
                    type="button"
                    onClick={() =>
                      setActiveModal(panelTab === 'budgets' ? 'budget' : 'goal')
                    }
                    className="studio-card-subtle inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[12.5px] font-bold hover:opacity-85"
                  >
                    <IconPlus size={14} stroke={2.3} />
                    <span>{panelTab === 'budgets' ? 'Add Budget' : 'Add Goal'}</span>
                  </button>
                )}
              </div>

              {panelTab === 'budgets' && (
                <div className="space-y-4">
                  {budgets.length === 0 ? (
                    <div className="py-10 text-center text-[13.5px] text-[#5F5A54] dark:text-[#A69E94]">
                      No category budgets yet. Add one or tell chat: &ldquo;Set my Dining budget to PKR 8,000&rdquo;.
                    </div>
                  ) : (
                    budgets.map((b) => {
                      const spent = spentByCategory.get(b.category.toLowerCase()) || 0;
                      const pct = Math.min(
                        100,
                        Math.round((spent / Math.max(b.limit, 1)) * 100),
                      );
                      const barColor =
                        spent > b.limit
                          ? 'bg-rose-500'
                          : pct >= 80
                          ? 'bg-[#F48444]'
                          : 'bg-[#E8F042]';
                      return (
                        <div key={b.category}>
                          <div className="flex items-center justify-between text-[13.5px] mb-1.5">
                            <span className="font-bold">{b.category}</span>
                            <div className="flex items-center gap-2 tabular-nums">
                              <span
                                className={
                                  spent > b.limit
                                    ? 'text-rose-500 font-bold'
                                    : 'text-[#5F5A54] dark:text-[#A69E94] font-semibold'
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
                                className="text-[#5F5A54] hover:text-rose-500"
                              >
                                <IconTrash size={14} />
                              </button>
                            </div>
                          </div>
                          <div className="h-2.5 w-full rounded-full bg-black/[0.06] dark:bg-white/[0.08] overflow-hidden">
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
              )}

              {panelTab === 'goals' && (
                <div className="space-y-3">
                  {savingsGoals.length === 0 ? (
                    <div className="py-10 text-center text-[13.5px] text-[#5F5A54] dark:text-[#A69E94]">
                      No savings goals yet. Click + Add Goal or ask NOVA in chat.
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
                          className="studio-card-subtle rounded-2xl p-4"
                        >
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="text-[14px] font-bold truncate">
                              {g.name}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleContributeGoal(g.id, goalStep)}
                                className="rounded-full bg-[#E8F042] text-[#161514] px-2.5 py-0.5 text-[11.5px] font-bold"
                              >
                                +{currency}
                                {goalStep.toLocaleString()}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  persistGoals(
                                    savingsGoals.filter((x) => x.id !== g.id),
                                  )
                                }
                                aria-label={`Delete ${g.name}`}
                                className="text-[#5F5A54] hover:text-rose-500 p-1"
                              >
                                <IconTrash size={14} />
                              </button>
                            </div>
                          </div>
                          <div className="h-2 w-full rounded-full bg-black/[0.08] dark:bg-white/10 overflow-hidden mb-1.5">
                            <div
                              className="h-full rounded-full bg-[#F48444] transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[12px] font-semibold text-[#5F5A54] dark:text-[#A69E94] tabular-nums">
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
              )}

              {panelTab === 'mix' && (
                <div>
                  {metrics.topExpenseCategories.length > 0 ? (
                    <>
                      <div className="flex h-4 w-full gap-1.5 rounded-full bg-black/[0.06] dark:bg-white/[0.06] p-0.5 mb-5">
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
                      <div className="space-y-3">
                        {metrics.topExpenseCategories.map((cat, idx) => (
                          <div
                            key={cat.category}
                            className="flex items-center justify-between text-[13.5px]"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`h-3 w-3 rounded-full shrink-0 ${
                                  SEGMENT_COLORS[idx % SEGMENT_COLORS.length]
                                }`}
                              />
                              <span className="truncate font-semibold">
                                {cat.category}
                              </span>
                            </div>
                            <span className="font-bold tabular-nums">
                              {currency}
                              {cat.amount.toLocaleString()} ({cat.share}%)
                            </span>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="py-10 text-center text-[13.5px] text-[#5F5A54] dark:text-[#A69E94]">
                      Log expenses to visualize your spending breakdown.
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Spacious Recent Activity Ledger */}
          <div className="studio-card rounded-[30px] p-6 lg:col-span-7">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="text-lg font-bold tracking-tight">Recent Activity</h2>
                <div className="text-[12.5px] text-[#5F5A54] dark:text-[#A69E94] tabular-nums">
                  {visibleLedger.length} recorded entries
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex items-center">
                  <IconSearch
                    size={15}
                    className="pointer-events-none absolute left-3.5 text-[#5F5A54] dark:text-[#A69E94]"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search ledger..."
                    className="studio-card-subtle rounded-full py-2 pl-9 pr-4 text-[13px] font-medium w-44"
                  />
                </div>

                <div className="studio-card-subtle flex items-center rounded-full p-1 text-[12px] font-semibold">
                  {(['all', 'income', 'expense'] as const).map((tp) => (
                    <button
                      key={tp}
                      type="button"
                      onClick={() => setTypeFilter(tp)}
                      className={`rounded-full px-3 py-1 capitalize transition-all ${
                        typeFilter === tp
                          ? 'studio-pill-active'
                          : 'text-[#5F5A54] dark:text-[#A69E94]'
                      }`}
                    >
                      {tp}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {visibleLedger.length === 0 ? (
              <div className="py-14 text-center text-[14px] text-[#5F5A54] dark:text-[#A69E94]">
                No entries found. Click <span className="font-bold">+ Log Entry</span> or tell NOVA in chat.
              </div>
            ) : (
              <div className="max-h-[380px] overflow-y-auto space-y-2.5 pr-1">
                {visibleLedger.map((tx) => (
                  <div
                    key={tx.id}
                    className="studio-card-subtle flex items-center justify-between gap-3 rounded-2xl px-4 py-3.5 transition-colors"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
                          tx.type === 'income'
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                            : 'bg-[#F48444]/18 text-[#F48444]'
                        }`}
                      >
                        {tx.type === 'income' ? (
                          <IconArrowUpRight size={19} stroke={2.1} />
                        ) : (
                          <IconArrowDownRight size={19} stroke={2.1} />
                        )}
                      </span>

                      <div className="min-w-0">
                        <div className="text-[14px] font-bold truncate">
                          {tx.description || tx.category}
                        </div>
                        <div className="text-[12px] text-[#5F5A54] dark:text-[#A69E94] flex items-center gap-2 mt-0.5">
                          <span className="font-semibold">{tx.category}</span>
                          <span>•</span>
                          <span className="tabular-nums">{tx.date}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        className={`text-[15px] font-bold tabular-nums ${
                          tx.type === 'income'
                            ? 'text-emerald-600 dark:text-emerald-300'
                            : ''
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {currency}
                        {tx.amount.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </span>

                      <button
                        type="button"
                        onClick={() => handleDelete(tx.id)}
                        aria-label="Delete entry"
                        className="rounded-full p-1.5 text-[#5F5A54] hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                      >
                        <IconTrash size={15} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Studio Modals for Logging Transactions / Budgets / Goals */}
      {activeModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="studio-card w-full max-w-md rounded-[30px] p-6 sm:p-7 shadow-studio-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-xl font-bold tracking-tight">
                {activeModal === 'entry'
                  ? 'Log Transaction'
                  : activeModal === 'budget'
                  ? 'Set Category Budget'
                  : 'New Savings Goal'}
              </h3>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="studio-card-subtle flex h-9 w-9 items-center justify-center rounded-full"
              >
                <IconX size={17} />
              </button>
            </div>

            {activeModal === 'entry' && (
              <form onSubmit={handleAddTransaction} className="space-y-4">
                <div className="studio-card-subtle flex rounded-full p-1 text-[13px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setNewType('expense')}
                    className={`flex-1 rounded-full py-2 transition-all ${
                      newType === 'expense'
                        ? 'bg-[#F48444] text-[#161514] font-bold'
                        : 'text-[#5F5A54] dark:text-[#A69E94]'
                    }`}
                  >
                    Expense
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewType('income')}
                    className={`flex-1 rounded-full py-2 transition-all ${
                      newType === 'income'
                        ? 'bg-[#E8F042] text-[#161514] font-bold'
                        : 'text-[#5F5A54] dark:text-[#A69E94]'
                    }`}
                  >
                    Income
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {QUICK_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setNewCategory(cat)}
                      className={`rounded-full px-3 py-1 text-[12px] font-semibold transition-all ${
                        newCategory === cat
                          ? 'studio-pill-active'
                          : 'studio-card-subtle text-[#5F5A54] dark:text-[#A69E94]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12px] font-semibold mb-1.5 text-[#5F5A54] dark:text-[#A69E94]">
                      Category
                    </label>
                    <input
                      type="text"
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value)}
                      className="studio-card-subtle w-full rounded-2xl px-3.5 py-2.5 text-[14px] font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold mb-1.5 text-[#5F5A54] dark:text-[#A69E94]">
                      Amount ({currency})
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={newAmount}
                      onChange={(e) => setNewAmount(e.target.value)}
                      placeholder="0.00"
                      autoFocus
                      className="studio-card-subtle w-full rounded-2xl px-3.5 py-2.5 text-[14px] font-bold tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12px] font-semibold mb-1.5 text-[#5F5A54] dark:text-[#A69E94]">
                      Note
                    </label>
                    <input
                      type="text"
                      value={newDescription}
                      onChange={(e) => setNewDescription(e.target.value)}
                      placeholder="Campus coffee..."
                      className="studio-card-subtle w-full rounded-2xl px-3.5 py-2.5 text-[14px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold mb-1.5 text-[#5F5A54] dark:text-[#A69E94]">
                      Date
                    </label>
                    <input
                      type="date"
                      value={newDate}
                      onChange={(e) => setNewDate(e.target.value)}
                      className="studio-card-subtle w-full rounded-2xl px-3.5 py-2.5 text-[14px]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full rounded-full bg-[#161514] text-[#FAF7F2] dark:bg-[#E8F042] dark:text-[#161514] py-3 text-[14px] font-bold hover:opacity-90"
                >
                  Save Entry
                </button>
              </form>
            )}

            {activeModal === 'budget' && (
              <form onSubmit={handleAddBudget} className="space-y-4">
                <div>
                  <label className="block text-[12px] font-semibold mb-1.5 text-[#5F5A54] dark:text-[#A69E94]">
                    Category
                  </label>
                  <input
                    type="text"
                    value={budgetCategory}
                    onChange={(e) => setBudgetCategory(e.target.value)}
                    placeholder="e.g. Dining, Textbooks, Transit"
                    autoFocus
                    className="studio-card-subtle w-full rounded-2xl px-4 py-3 text-[14px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1.5 text-[#5F5A54] dark:text-[#A69E94]">
                    Monthly Limit ({currency})
                  </label>
                  <input
                    type="number"
                    value={budgetLimit}
                    onChange={(e) => setBudgetLimit(e.target.value)}
                    placeholder="8000"
                    className="studio-card-subtle w-full rounded-2xl px-4 py-3 text-[14px] font-bold tabular-nums"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-full bg-[#161514] text-[#FAF7F2] dark:bg-[#E8F042] dark:text-[#161514] py-3 text-[14px] font-bold"
                >
                  Save Budget
                </button>
              </form>
            )}

            {activeModal === 'goal' && (
              <form onSubmit={handleAddGoal} className="space-y-4">
                <div>
                  <label className="block text-[12px] font-semibold mb-1.5 text-[#5F5A54] dark:text-[#A69E94]">
                    Goal Name
                  </label>
                  <input
                    type="text"
                    value={goalName}
                    onChange={(e) => setGoalName(e.target.value)}
                    placeholder="e.g. Emergency Fund, Laptop Upgrade"
                    autoFocus
                    className="studio-card-subtle w-full rounded-2xl px-4 py-3 text-[14px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1.5 text-[#5F5A54] dark:text-[#A69E94]">
                    Target Amount ({currency})
                  </label>
                  <input
                    type="number"
                    value={goalTarget}
                    onChange={(e) => setGoalTarget(e.target.value)}
                    placeholder="100000"
                    className="studio-card-subtle w-full rounded-2xl px-4 py-3 text-[14px] font-bold tabular-nums"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-full bg-[#161514] text-[#FAF7F2] dark:bg-[#E8F042] dark:text-[#161514] py-3 text-[14px] font-bold"
                >
                  Create Goal
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
