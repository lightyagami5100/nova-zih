import { describe, expect, it } from 'vitest';
import {
  buildFinancialSummary,
  computeFinancialHealth,
  computeFinancialMetrics,
  parseTransactionsCsv,
  transactionsToCsv,
} from '@/utils/app/financeContext';
import { Transaction } from '@/types/finance';

const sample: Transaction[] = [
  { id: '1', date: '2026-01-01', type: 'income', category: 'Freelance', amount: 1000, description: 'Audit' },
  { id: '2', date: '2026-01-02', type: 'expense', category: 'Rent', amount: 1200, description: 'Monthly rent' },
  { id: '3', date: '2026-01-03', type: 'expense', category: 'Groceries', amount: 300, description: 'Market, fresh' },
];

describe('financeContext utilities', () => {
  it('computes metrics including base monthly income', () => {
    const metrics = computeFinancialMetrics(sample, { monthlyIncome: 4000 });
    expect(metrics.totalIncome).toBe(5000);
    expect(metrics.totalExpense).toBe(1500);
    expect(metrics.netBalance).toBe(3500);
    expect(metrics.savingsRate).toBe(70);
    expect(metrics.topExpenseCategories[0]).toEqual({
      category: 'Rent',
      amount: 1200,
      share: 80,
    });
  });

  it('computes financial health score and safe-to-spend daily allowance', () => {
    const health = computeFinancialHealth(
      sample,
      [
        { category: 'Rent', limit: 1500 },
        { category: 'Groceries', limit: 400 },
      ],
      [{ id: 'g1', name: 'Emergency Fund', target: 2000, saved: 1000 }],
      { monthlyIncome: 4000, savingsGoalPercent: 20 },
      new Date('2026-01-21T12:00:00Z'),
    );

    expect(health.score).toBeGreaterThanOrEqual(80);
    expect(['A+', 'A']).toContain(health.grade);
    expect(health.daysLeftInMonth).toBe(11);
    expect(health.safeToSpendDaily).toBeCloseTo(2500 / 11, 1);
  });

  it('builds structured summary for LLM injection', () => {
    const summary = buildFinancialSummary(sample, {
      monthlyIncome: 4000,
      currency: '$',
    });
    expect(summary).toContain('[LIVE FINANCIAL LEDGER SUMMARY]');
    expect(summary).toContain('Total Income (incl. base): $5000.00');
    expect(summary).toContain('Net Balance / Cash Flow: $3500.00');
    expect(summary).toContain('Financial Health Score:');
    expect(summary).toContain('Rent: $1200.00 (80%)');
  });

  it('round-trips transactions through CSV safely with commas in descriptions', () => {
    const csv = transactionsToCsv(sample);
    let seq = 0;
    const parsed = parseTransactionsCsv(csv, () => `gen-${++seq}`);
    expect(parsed).toHaveLength(3);
    expect(parsed[2].description).toBe('Market, fresh');
    expect(parsed[1].amount).toBe(1200);
    expect(parsed[0].type).toBe('income');
  });

  it('neutralizes CSV formula injection payloads', () => {
    const evil: Transaction[] = [
      { id: 'x1', date: '2026-01-01', type: 'expense', category: '=CMD()', amount: 10, description: '+SUM(A1:A2)' },
    ];
    const csv = transactionsToCsv(evil);
    expect(csv).toContain("'=CMD()");
    expect(csv).toContain("'+SUM(A1:A2)");
  });
});
