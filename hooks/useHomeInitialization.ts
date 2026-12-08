import { useEffect, useState } from 'react';
import { useTranslation } from 'next-i18next';
import { v4 as uuidv4 } from 'uuid';

import {
  cleanConversationHistory,
  cleanSelectedConversation,
} from '@/utils/app/clean';
import { DEFAULT_SYSTEM_PROMPT, DEFAULT_TEMPERATURE } from '@/utils/app/const';
import { getSettings } from '@/utils/app/settings';

import { Conversation } from '@/types/chat';
import { CategoryBudget, SavingsGoal, Transaction } from '@/types/finance';
import { OllamaModelID, OllamaModels } from '@/types/ollama';
import { DEFAULT_PERSONAS } from '@/types/persona';
import { Prompt } from '@/types/prompt';

export const useHomeInitialization = (
  dispatch: React.Dispatch<any>,
  defaultModelId: OllamaModelID,
) => {
  const { t } = useTranslation('chat');
  const [isInitialized, setIsInitialized] = useState(false);

  useEffect(() => {
    if (isInitialized) return;

    const initialize = () => {
      try {
        const settings = getSettings();
        if (settings.theme) {
          dispatch({ field: 'lightMode', value: settings.theme });
        }
        if (settings.longTermMemory) {
          dispatch({ field: 'longTermMemory', value: settings.longTermMemory });
        }

        if (window.innerWidth < 1280) {
          dispatch({ field: 'showChatbar', value: false });
        } else {
          const showChatbar = localStorage.getItem('showChatbar');
          if (showChatbar !== null) {
            dispatch({ field: 'showChatbar', value: showChatbar === 'true' });
          } else {
            dispatch({ field: 'showChatbar', value: false });
          }
        }

        const longTermMemory = localStorage.getItem('longTermMemory');
        if (longTermMemory) {
          dispatch({ field: 'longTermMemory', value: longTermMemory });
        }

        const folders = localStorage.getItem('folders');
        if (folders) {
          try {
            dispatch({ field: 'folders', value: JSON.parse(folders) });
          } catch (e) {
            console.error('Failed to parse folders', e);
          }
        }

        const defaultModel = OllamaModels[defaultModelId] || {
          id: defaultModelId,
          name: defaultModelId,
          modified_at: new Date(0).toISOString(),
          size: 0,
        };

        const promptsRaw = localStorage.getItem('prompts');
        if (promptsRaw) {
          try {
            dispatch({ field: 'prompts', value: JSON.parse(promptsRaw) });
          } catch (e) {
            console.error('Failed to parse prompts', e);
          }
        } else {
          const seededPrompts: Prompt[] = DEFAULT_PERSONAS.slice(1, 5).map((p) => ({
            id: `preset-${p.id}`,
            name: p.name,
            description: p.tagline,
            content: p.prompt,
            model: defaultModel,
            folderId: null,
          }));
          dispatch({ field: 'prompts', value: seededPrompts });
          localStorage.setItem('prompts', JSON.stringify(seededPrompts));
        }

        let loadedConversations: Conversation[] = [];
        const conversationHistory = localStorage.getItem('conversationHistory');
        if (conversationHistory) {
          try {
            const parsed = JSON.parse(conversationHistory);
            loadedConversations = cleanConversationHistory(parsed);
            dispatch({ field: 'conversations', value: loadedConversations });
          } catch (e) {
            console.error('Failed to parse conversation history', e);
          }
        }

        const todayMonth = new Date().toISOString().slice(0, 7);
        const pkrSampleData: Transaction[] = [
          {
            id: 'seed-1',
            date: `${todayMonth}-02`,
            category: 'Scholarship',
            amount: 45000,
            type: 'income',
            description: 'Semester Stipend',
          },
          {
            id: 'seed-2',
            date: `${todayMonth}-03`,
            category: 'Rent',
            amount: 18000,
            type: 'expense',
            description: 'Student Hostel & Housing',
          },
          {
            id: 'seed-3',
            date: `${todayMonth}-05`,
            category: 'Groceries',
            amount: 6500,
            type: 'expense',
            description: 'Weekly Market & Produce',
          },
          {
            id: 'seed-4',
            date: `${todayMonth}-06`,
            category: 'Utilities',
            amount: 3200,
            type: 'expense',
            description: 'Fiber & Mobile Plan',
          },
          {
            id: 'seed-5',
            date: `${todayMonth}-07`,
            category: 'Freelance',
            amount: 22000,
            type: 'income',
            description: 'UI Design Sprint',
          },
          {
            id: 'seed-6',
            date: `${todayMonth}-08`,
            category: 'Dining',
            amount: 1450,
            type: 'expense',
            description: 'Campus Lunch & Chai',
          },
        ];

        const pkrDefaultBudgets: CategoryBudget[] = [
          { category: 'Rent', limit: 20000 },
          { category: 'Groceries', limit: 12000 },
          { category: 'Dining', limit: 8000 },
          { category: 'Transport', limit: 5000 },
          { category: 'Utilities', limit: 4500 },
        ];

        const pkrDefaultGoals: SavingsGoal[] = [
          {
            id: 'goal-emergency',
            name: 'Emergency Fund',
            target: 100000,
            saved: 42000,
          },
          {
            id: 'goal-laptop',
            name: 'New Workstation',
            target: 185000,
            saved: 65000,
          },
        ];

        // One-time currency migration to PKR Rupees (preserves custom user entries)
        if (!localStorage.getItem('novaPkrMigrated_v1')) {
          localStorage.setItem('novaPkrMigrated_v1', '1');
          try {
            const rawSettings = localStorage.getItem('settings');
            const parsedSettings = rawSettings ? JSON.parse(rawSettings) : {};
            if (!parsedSettings.currency || parsedSettings.currency === '$') {
              localStorage.setItem(
                'settings',
                JSON.stringify({ ...parsedSettings, currency: 'PKR ' }),
              );
            }
          } catch {
            // ignore settings migration error
          }

          try {
            const rawTx = localStorage.getItem('financialData');
            const parsedTx = rawTx ? (JSON.parse(rawTx) as Transaction[]) : null;
            const onlySampleRows =
              !parsedTx ||
              parsedTx.length === 0 ||
              parsedTx.every(
                (t) =>
                  typeof t.id === 'string' &&
                  (t.id.startsWith('seed-') || t.id.startsWith('demo-')),
              );
            if (onlySampleRows) {
              localStorage.setItem('financialData', JSON.stringify(pkrSampleData));
              localStorage.setItem('novaBudgets', JSON.stringify(pkrDefaultBudgets));
              localStorage.setItem('novaSavingsGoals', JSON.stringify(pkrDefaultGoals));
            }
          } catch {
            // ignore financial migration error
          }
        }

        const financialData = localStorage.getItem('financialData');
        if (financialData) {
          try {
            dispatch({ field: 'financialData', value: JSON.parse(financialData) });
          } catch (e) {
            console.error('Failed to parse financial data', e);
          }
        } else {
          dispatch({ field: 'financialData', value: pkrSampleData });
          localStorage.setItem('financialData', JSON.stringify(pkrSampleData));
        }

        const budgetsRaw = localStorage.getItem('novaBudgets');
        if (budgetsRaw) {
          try {
            dispatch({ field: 'budgets', value: JSON.parse(budgetsRaw) });
          } catch (e) {
            console.error('Failed to parse budgets', e);
          }
        } else {
          dispatch({ field: 'budgets', value: pkrDefaultBudgets });
          localStorage.setItem('novaBudgets', JSON.stringify(pkrDefaultBudgets));
        }

        const goalsRaw = localStorage.getItem('novaSavingsGoals');
        if (goalsRaw) {
          try {
            dispatch({ field: 'savingsGoals', value: JSON.parse(goalsRaw) });
          } catch (e) {
            console.error('Failed to parse savings goals', e);
          }
        } else {
          dispatch({ field: 'savingsGoals', value: pkrDefaultGoals });
          localStorage.setItem('novaSavingsGoals', JSON.stringify(pkrDefaultGoals));
        }

        const docsRaw = localStorage.getItem('novaKnowledgeDocs');
        if (docsRaw) {
          try {
            dispatch({ field: 'knowledgeDocs', value: JSON.parse(docsRaw) });
          } catch (e) {
            console.error('Failed to parse knowledge docs', e);
          }
        }

        const selectedRaw = localStorage.getItem('selectedConversation');
        if (selectedRaw) {
          try {
            const parsed = JSON.parse(selectedRaw);
            const cleaned = cleanSelectedConversation(parsed);
            dispatch({ field: 'selectedConversation', value: cleaned });
          } catch (e) {
            console.error('Failed to parse selected conversation', e);
          }
        } else {
          const lastConversation =
            loadedConversations[loadedConversations.length - 1];
          dispatch({
            field: 'selectedConversation',
            value: {
              id: uuidv4(),
              name: t('New Conversation') || 'New Conversation',
              messages: [],
              model: lastConversation?.model || defaultModel,
              prompt: DEFAULT_SYSTEM_PROMPT,
              temperature: lastConversation?.temperature ?? DEFAULT_TEMPERATURE,
              folderId: null,
              updatedAt: Date.now(),
            },
          });
        }
      } catch (error) {
        console.error('Critical initialization error:', error);
      } finally {
        setIsInitialized(true);
      }
    };

    initialize();
  }, [defaultModelId, dispatch, t, isInitialized]);

  return isInitialized;
};
