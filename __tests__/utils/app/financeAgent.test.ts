import { describe, expect, it } from 'vitest';
import {
  detectLocalFinanceActions,
  extractNovaActions,
  hasFinancialIntent,
} from '@/utils/app/financeAgent';

describe('financeAgent', () => {
  describe('extractNovaActions', () => {
    it('extracts valid [NOVA_ACTION:...] blocks and strips them from prose', () => {
      const raw = `Logged your coffee purchase.\n[NOVA_ACTION:{"type":"add_transaction","txType":"expense","amount":5.5,"category":"Dining","description":"Coffee"}]\n\n[NOVA_ACTION:{"type":"set_budget","category":"Dining","limit":200}]`;
      const { cleanText, actions } = extractNovaActions(raw);
      expect(cleanText).toBe('Logged your coffee purchase.');
      expect(actions).toHaveLength(2);
      expect(actions[0]).toMatchObject({
        type: 'add_transaction',
        txType: 'expense',
        amount: 5.5,
        category: 'Dining',
      });
      expect(actions[1]).toMatchObject({
        type: 'set_budget',
        category: 'Dining',
        limit: 200,
      });
    });

    it('strips partial trailing [NOVA_ACTION: tag during streaming and ignores malformed JSON', () => {
      const partial = 'Sure, adding that now.\n[NOVA_ACTION:{"type":"add_transaction","amou';
      const { cleanText, actions } = extractNovaActions(partial);
      expect(cleanText).toBe('Sure, adding that now.');
      expect(actions).toHaveLength(0);

      const broken = 'Done.\n[NOVA_ACTION:{bad json}]';
      const res2 = extractNovaActions(broken);
      expect(res2.cleanText).toBe('Done.');
      expect(res2.actions).toHaveLength(0);
    });
  });

  describe('detectLocalFinanceActions', () => {
    it('parses multi-clause expenses with category inference', () => {
      const actions = detectLocalFinanceActions(
        'I spent $12.50 on coffee and $18 on uber today',
        '2026-12-08',
      );
      expect(actions).toHaveLength(2);
      expect(actions[0]).toMatchObject({
        type: 'add_transaction',
        txType: 'expense',
        amount: 12.5,
        category: 'Dining',
      });
      expect(actions[1]).toMatchObject({
        type: 'add_transaction',
        txType: 'expense',
        amount: 18,
        category: 'Transport',
      });
    });

    it('parses income, budgets, and savings goals accurately', () => {
      const inc = detectLocalFinanceActions('I earned PKR 15000 from tutoring');
      expect(inc).toHaveLength(1);
      expect(inc[0]).toMatchObject({
        type: 'add_transaction',
        txType: 'income',
        amount: 15000,
        category: 'Freelance',
      });

      const budget = detectLocalFinanceActions('Set my Dining budget to $250');
      expect(budget).toEqual([
        { type: 'set_budget', category: 'Dining', limit: 250 },
      ]);

      const goal = detectLocalFinanceActions('Add savings goal New Laptop 1400');
      expect(goal).toEqual([
        { type: 'add_goal', name: 'New Laptop', target: 1400 },
      ]);

      const contrib = detectLocalFinanceActions('Put $75 toward Emergency Fund goal');
      expect(contrib).toEqual([
        { type: 'contribute_goal', name: 'Emergency Fund', amount: 75 },
      ]);
    });

    it('returns empty array for non-financial or pure analytical questions', () => {
      expect(detectLocalFinanceActions('How does React useEffect work?')).toEqual([]);
      expect(detectLocalFinanceActions('What is my current savings rate?')).toEqual([]);
      expect(hasFinancialIntent('What is my current savings rate?')).toBe(true);
    });

    it('caps per-turn actions at 5 and rejects out-of-bounds payloads', () => {
      const spam = Array.from({ length: 8 }, (_, i) =>
        `[NOVA_ACTION:{"type":"add_transaction","txType":"expense","amount":${i + 1},"category":"Dining"}]`,
      ).join('\n');
      const capped = extractNovaActions(spam);
      expect(capped.actions).toHaveLength(5);

      const absurd = extractNovaActions(
        '[NOVA_ACTION:{"type":"add_transaction","txType":"expense","amount":9999999999,"category":"Dining"}]\n[NOVA_ACTION:{"type":"add_transaction","txType":"expense","amount":-50,"category":"Dining"}]',
      );
      expect(absurd.actions).toHaveLength(0);
    });

    it('parses PKR, Rs., and rupees amounts cleanly without leaving currency words in descriptions', () => {
      const actions = detectLocalFinanceActions(
        'I spent PKR 850 on biryani and Rs. 450 on Careem',
      );
      expect(actions).toHaveLength(2);
      expect(actions[0]).toMatchObject({
        type: 'add_transaction',
        txType: 'expense',
        amount: 850,
        category: 'Dining',
        description: 'Biryani',
      });
      expect(actions[1]).toMatchObject({
        type: 'add_transaction',
        txType: 'expense',
        amount: 450,
        category: 'Transport',
        description: 'Careem',
      });

      const rupeeActions = detectLocalFinanceActions(
        'I spent 1200 rupees on textbooks',
      );
      expect(rupeeActions[0]).toMatchObject({
        type: 'add_transaction',
        txType: 'expense',
        amount: 1200,
        category: 'Tuition & Study',
        description: 'Textbooks',
      });
    });
  });
});

