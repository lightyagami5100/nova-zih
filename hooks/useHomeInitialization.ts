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

        const financialData = localStorage.getItem('financialData');
        if (financialData) {
          try {
            dispatch({ field: 'financialData', value: JSON.parse(financialData) });
          } catch (e) {
            console.error('Failed to parse financial data', e);
          }
        } else {
          const todayMonth = new Date().toISOString().slice(0, 7);
          const sampleData: Transaction[] = [
            {
              id: 'seed-1',
              date: `${todayMonth}-02`,
              category: 'Scholarship',
              amount: 1800,
              type: 'income',
              description: 'Semester Stipend',
            },
            {
              id: 'seed-2',
              date: `${todayMonth}-03`,
              category: 'Rent',
              amount: 650,
              type: 'expense',
              description: 'Campus Housing',
            },
            {
              id: 'seed-3',
              date: `${todayMonth}-05`,
              category: 'Groceries',
              amount: 145,
              type: 'expense',
              description: 'Weekly Market & Produce',
            },
            {
              id: 'seed-4',
              date: `${todayMonth}-06`,
              category: 'Utilities',
              amount: 65,
              type: 'expense',
              description: 'Fiber & Mobile Plan',
            },
            {
              id: 'seed-5',
              date: `${todayMonth}-07`,
              category: 'Freelance',
              amount: 420,
              type: 'income',
              description: 'UI Design Sprint',
            },
            {
              id: 'seed-6',
              date: `${todayMonth}-08`,
              category: 'Dining',
              amount: 42,
              type: 'expense',
              description: 'Coffee & Campus Lunch',
            },
          ];
          dispatch({ field: 'financialData', value: sampleData });
          localStorage.setItem('financialData', JSON.stringify(sampleData));
        }

        const budgetsRaw = localStorage.getItem('novaBudgets');
        if (budgetsRaw) {
          try {
            dispatch({ field: 'budgets', value: JSON.parse(budgetsRaw) });
          } catch (e) {
            console.error('Failed to parse budgets', e);
          }
        } else {
          const defaultBudgets: CategoryBudget[] = [
            { category: 'Rent', limit: 700 },
            { category: 'Groceries', limit: 250 },
            { category: 'Dining', limit: 150 },
            { category: 'Utilities', limit: 100 },
          ];
          dispatch({ field: 'budgets', value: defaultBudgets });
          localStorage.setItem('novaBudgets', JSON.stringify(defaultBudgets));
        }

        const goalsRaw = localStorage.getItem('novaSavingsGoals');
        if (goalsRaw) {
          try {
            dispatch({ field: 'savingsGoals', value: JSON.parse(goalsRaw) });
          } catch (e) {
            console.error('Failed to parse savings goals', e);
          }
        } else {
          const defaultGoals: SavingsGoal[] = [
            {
              id: 'goal-emergency',
              name: 'Emergency Fund',
              target: 2000,
              saved: 850,
            },
            {
              id: 'goal-laptop',
              name: 'New Workstation',
              target: 1400,
              saved: 520,
            },
          ];
          dispatch({ field: 'savingsGoals', value: defaultGoals });
          localStorage.setItem('novaSavingsGoals', JSON.stringify(defaultGoals));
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
