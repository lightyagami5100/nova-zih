export type FinanceActionPayload =
  | {
      type: 'add_transaction';
      txType: 'income' | 'expense';
      amount: number;
      category: string;
      description?: string;
      date?: string;
    }
  | {
      type: 'delete_transaction';
      category?: string;
      description?: string;
      amount?: number;
    }
  | {
      type: 'set_monthly_income';
      amount: number;
    }
  | {
      type: 'set_budget';
      category: string;
      limit: number;
    }
  | {
      type: 'add_goal';
      name: string;
      target: number;
      saved?: number;
    }
  | {
      type: 'contribute_goal';
      name: string;
      amount: number;
    };

export const FINANCE_AGENT_INSTRUCTIONS = `
[FINANCIAL DASHBOARD TOOL PROTOCOL]
You can directly update the user's live Wealth & Cash Flow Dashboard.
Whenever the user explicitly tells you they spent money, earned/received money, bought something, wants to delete an entry, wants to set monthly income, wants to set a category budget, or wants to create/contribute to a savings goal, output ONE line per action using this exact format (single-line valid JSON):
[NOVA_ACTION:{"type":"add_transaction","txType":"expense","amount":850,"category":"Dining","description":"Campus lunch and chai"}]
[NOVA_ACTION:{"type":"add_transaction","txType":"income","amount":15000,"category":"Freelance","description":"Tutoring session"}]
[NOVA_ACTION:{"type":"set_monthly_income","amount":85000}]
[NOVA_ACTION:{"type":"set_budget","category":"Dining","limit":12000}]
[NOVA_ACTION:{"type":"add_goal","name":"New Laptop","target":180000,"saved":40000}]
[NOVA_ACTION:{"type":"contribute_goal","name":"Emergency Fund","amount":5000}]
[NOVA_ACTION:{"type":"delete_transaction","category":"Dining","amount":850}]

Rules:
- Only emit [NOVA_ACTION:...] when the user is recording/modifying financial state (NOT for pure analysis or questions).
- Keep your natural-language reply friendly, concise, and helpful after or before the tag.
`.trim();

const MAX_ACTIONS_PER_TURN = 5;
const MAX_FINANCE_AMOUNT = 100_000_000;

function isValidActionPayload(obj: any): obj is FinanceActionPayload {
  if (!obj || typeof obj !== 'object' || typeof obj.type !== 'string') return false;
  switch (obj.type) {
    case 'add_transaction':
      return (
        (obj.txType === 'income' || obj.txType === 'expense') &&
        typeof obj.amount === 'number' &&
        Number.isFinite(obj.amount) &&
        obj.amount > 0 &&
        obj.amount <= MAX_FINANCE_AMOUNT &&
        typeof obj.category === 'string' &&
        obj.category.trim().length > 0 &&
        obj.category.trim().length <= 48 &&
        (obj.description === undefined ||
          (typeof obj.description === 'string' && obj.description.length <= 160))
      );
    case 'delete_transaction':
      return (
        (typeof obj.category === 'string' && obj.category.length <= 48) ||
        (typeof obj.description === 'string' && obj.description.length <= 160) ||
        (typeof obj.amount === 'number' &&
          Number.isFinite(obj.amount) &&
          obj.amount > 0 &&
          obj.amount <= MAX_FINANCE_AMOUNT)
      );
    case 'set_monthly_income':
      return (
        typeof obj.amount === 'number' &&
        Number.isFinite(obj.amount) &&
        obj.amount >= 0 &&
        obj.amount <= MAX_FINANCE_AMOUNT
      );
    case 'set_budget':
      return (
        typeof obj.category === 'string' &&
        obj.category.trim().length > 0 &&
        obj.category.trim().length <= 48 &&
        typeof obj.limit === 'number' &&
        Number.isFinite(obj.limit) &&
        obj.limit > 0 &&
        obj.limit <= MAX_FINANCE_AMOUNT
      );
    case 'add_goal':
      return (
        typeof obj.name === 'string' &&
        obj.name.trim().length > 0 &&
        obj.name.trim().length <= 64 &&
        typeof obj.target === 'number' &&
        Number.isFinite(obj.target) &&
        obj.target > 0 &&
        obj.target <= MAX_FINANCE_AMOUNT
      );
    case 'contribute_goal':
      return (
        typeof obj.name === 'string' &&
        obj.name.trim().length > 0 &&
        obj.name.trim().length <= 64 &&
        typeof obj.amount === 'number' &&
        Number.isFinite(obj.amount) &&
        obj.amount > 0 &&
        obj.amount <= MAX_FINANCE_AMOUNT
      );
    default:
      return false;
  }
}

/**
 * Extracts `[NOVA_ACTION:{...}]` directives from model output and strips them
 * cleanly from visible markdown prose (including partial trailing tags during streaming).
 */
export function extractNovaActions(rawText: string): {
  cleanText: string;
  actions: FinanceActionPayload[];
} {
  const actions: FinanceActionPayload[] = [];
  if (!rawText) return { cleanText: '', actions };

  // Strip complete [NOVA_ACTION:{...}] tags
  let cleanText = rawText.replace(/\[NOVA_ACTION:\s*(\{[^\n]*?\})\s*\]/g, (_full, jsonStr) => {
    try {
      const parsed = JSON.parse(jsonStr);
      if (isValidActionPayload(parsed) && actions.length < MAX_ACTIONS_PER_TURN) {
        actions.push(parsed);
      }
    } catch {
      // Ignore malformed JSON blocks
    }
    return '';
  });

  // Also strip partial trailing [NOVA_ACTION:... while streaming
  cleanText = cleanText.replace(/\[NOVA_ACTION:[^\]]*$/g, '');
  cleanText = cleanText.replace(/\n{3,}/g, '\n\n').trim();

  return { cleanText, actions };
}

const FINANCIAL_INTENT_REGEX =
  /\b(spent|spend|paid|bought|purchase[ds]?|cost|earned|received|got paid|stipend|scholarship|salary|income|freelance|budget|savings? goal|save|contribute|log expense|add expense|add income|record|ledger|transaction|cash flow|savings rate|financial|how much can i spend|safe to spend)\b/i;

export function hasFinancialIntent(userText: string): boolean {
  return FINANCIAL_INTENT_REGEX.test(userText || '');
}

const CATEGORY_RULES: { pattern: RegExp; category: string }[] = [
  {
    pattern:
      /\b(coffee|latte|espresso|lunch|dinner|breakfast|food|pizza|burger|snack|tea|cafe|restaurant|starbucks|takeout|meal|biryani|shawarma|soda|drink)\b/i,
    category: 'Dining',
  },
  {
    pattern:
      /\b(uber|lyft|careem|indrive|bus|metro|subway|train|cab|taxi|gas|fuel|petrol|parking|transit|commute|rickshaw|flight|ticket)\b/i,
    category: 'Transport',
  },
  {
    pattern:
      /\b(textbooks?|tuition|course|lab|exam|books?|stationery|notebooks?|print|printing|campus|library|workshop|semester|fee)\b/i,
    category: 'Tuition & Study',
  },
  {
    pattern: /\b(rent|hostel|dorm|apartment|lease|housing|room)\b/i,
    category: 'Rent',
  },
  {
    pattern:
      /\b(groceries|grocery|market|supermarket|vegetables|fruit|milk|bread|eggs|walmart|mart)\b/i,
    category: 'Groceries',
  },
  {
    pattern:
      /\b(netflix|spotify|youtube|subscription|subscriptions|gym|icloud|chatgpt|software|membership)\b/i,
    category: 'Subscriptions',
  },
  {
    pattern:
      /\b(electricity|electric|water|internet|wifi|fiber|phone|mobile|bill|utilities|utility)\b/i,
    category: 'Utilities',
  },
  {
    pattern: /\b(scholarship|stipend|grant)\b/i,
    category: 'Scholarship',
  },
  {
    pattern: /\b(salary|payroll|paycheck|wage)\b/i,
    category: 'Salary',
  },
  {
    pattern: /\b(freelance|client|tutoring|tutor|project|gig|side hustle|consulting)\b/i,
    category: 'Freelance',
  },
  {
    pattern: /\b(doctor|pharmacy|medicine|medical|health|clinic|dentist)\b/i,
    category: 'Health',
  },
];

function inferCategory(text: string, txType: 'income' | 'expense'): string {
  for (const rule of CATEGORY_RULES) {
    if (rule.pattern.test(text)) {
      return rule.category;
    }
  }
  return txType === 'income' ? 'Income' : 'General';
}

function cleanClauseDescription(clause: string): string {
  return clause
    .replace(
      /^(?:i\s+)?(?:just\s+)?(?:also\s+)?(?:spent|paid|bought|earned|received|got paid|logged?|added?|recorded?)\s+/i,
      '',
    )
    .replace(/(?:pkr|rs\.?|rupees?|usd|eur|gbp|inr|\$|€|£|₹)\s*\d+(?:[.,]\d{1,2})?/gi, '')
    .replace(/\d+(?:[.,]\d{1,2})?\s*(?:pkr|rs\.?|rupees?|bucks|dollars?|usd|eur|gbp|inr)\b/gi, '')
    .replace(/\b(?:on|for|at|from|today|yesterday)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function titleCase(str: string): string {
  return str
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

function extractAmount(text: string): number | null {
  const match = text.match(
    /(?:(?:\$|€|£|₹|pkr|rs\.?)\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?))|(?:(\d+(?:,\d{3})*(?:\.\d{1,2})?)\s*(?:pkr|rs\.?|rupees?|bucks|dollars?|usd|eur|gbp|inr)?\b)/i,
  );
  if (!match) return null;
  const raw = (match[1] || match[2] || '').replace(/,/g, '');
  const num = parseFloat(raw);
  return Number.isFinite(num) && num > 0 ? num : null;
}

/**
 * Deterministic natural-language parser fallback for financial commands.
 * Works offline and complements small local LLMs that may omit tool tags.
 */
export function detectLocalFinanceActions(
  userText: string,
  todayIso?: string,
): FinanceActionPayload[] {
  const input = (userText || '').trim();
  if (!input) return [];

  // Skip pure questions ("how much did I spend...", "what is my...")
  if (
    /^(?:what|how|why|when|where|which|who|can you|could you|please analyze|analyze|audit|show|explain)\b/i.test(
      input,
    ) &&
    !/\b(?:add|log|record|set|create)\b/i.test(input)
  ) {
    return [];
  }

  const actions: FinanceActionPayload[] = [];
  const clauses = input
    .split(/(?:\band\b|[,;\n])+/i)
    .map((c) => c.trim())
    .filter(Boolean);

  for (const clause of clauses) {
    if (actions.length >= MAX_ACTIONS_PER_TURN) break;
    // 1. Set monthly income
    const incomeSettingMatch = clause.match(
      /\b(?:set|update|change)\s+(?:my\s+)?(?:base\s+)?monthly\s+income\s+(?:to|as|=)\s*[^\d]*(\d+(?:,\d{3})*(?:\.\d{1,2})?)/i,
    );
    if (incomeSettingMatch) {
      const amount = parseFloat(incomeSettingMatch[1].replace(/,/g, ''));
      if (amount >= 0) {
        actions.push({ type: 'set_monthly_income', amount });
        continue;
      }
    }

    // 2. Set category budget
    const budgetMatch = clause.match(
      /\b(?:set|create|update)\s+(?:a\s+|my\s+)?([a-zA-Z &]{2,24}?)\s+budget\s+(?:to|at|for|=)\s*[^\d]*(\d+(?:,\d{3})*(?:\.\d{1,2})?)/i,
    );
    if (budgetMatch) {
      const category = titleCase(budgetMatch[1]);
      const limit = parseFloat(budgetMatch[2].replace(/,/g, ''));
      if (category && limit > 0) {
        actions.push({ type: 'set_budget', category, limit });
        continue;
      }
    }

    // 3. Add savings goal
    const addGoalMatch = clause.match(
      /\b(?:add|create|new|set)\s+(?:a\s+)?(?:savings?\s+)?goal\s+(?:called\s+|named\s+)?(.+?)\s+(?:(?:for|of|target|at)\s+)?(?:\$|€|£|₹|pkr|rs\.?)?\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?)\s*(?:rupees?|pkr|rs\.?)?\s*$/i,
    );
    if (addGoalMatch) {
      const rawName = addGoalMatch[1].replace(/\s+(?:for|of|target|at)$/i, '');
      const name = titleCase(rawName);
      const target = parseFloat(addGoalMatch[2].replace(/,/g, ''));
      if (name && target > 0) {
        actions.push({ type: 'add_goal', name, target });
        continue;
      }
    }

    // 4. Contribute to savings goal
    const contributeMatch = clause.match(
      /\b(?:save|saved|put|add|contribute)\s+[^\d]*(\d+(?:,\d{3})*(?:\.\d{1,2})?)\s+(?:toward|towards|to|into|for)\s+(?:my\s+)?([a-zA-Z0-9 \-]{2,32}?)(?:\s+goal)?$/i,
    );
    if (contributeMatch) {
      const amount = parseFloat(contributeMatch[1].replace(/,/g, ''));
      const name = titleCase(contributeMatch[2]);
      if (amount > 0 && name) {
        actions.push({ type: 'contribute_goal', name, amount });
        continue;
      }
    }

    // 5. Income vs Expense transaction
    const isIncomeVerb =
      /\b(earned|received|got paid|income|salary|stipend|scholarship|freelance payment|deposited|add income|log income)\b/i.test(
        clause,
      );
    const isExpenseVerb =
      /\b(spent|spend|paid|bought|purchased|cost me|ordered|add expense|log expense|record expense)\b/i.test(
        clause,
      );

    // Inherit verb from whole input when user writes "I spent $12 on coffee and $18 on uber"
    const inheritedExpense =
      !isIncomeVerb &&
      !isExpenseVerb &&
      /\b(spent|paid|bought|purchased)\b/i.test(input);
    const inheritedIncome =
      !isIncomeVerb &&
      !isExpenseVerb &&
      /\b(earned|received|got paid)\b/i.test(input);

    if (isIncomeVerb || isExpenseVerb || inheritedExpense || inheritedIncome) {
      const amount = extractAmount(clause);
      if (!amount) continue;

      const txType: 'income' | 'expense' =
        isIncomeVerb || inheritedIncome ? 'income' : 'expense';
      const category = inferCategory(clause, txType);
      const desc = cleanClauseDescription(clause);

      actions.push({
        type: 'add_transaction',
        txType,
        amount,
        category,
        description: desc ? titleCase(desc) : category,
        ...(todayIso ? { date: todayIso } : {}),
      });
    }
  }

  return actions;
}
