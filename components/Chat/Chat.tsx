import {
  IconActivityHeartbeat,
  IconAdjustmentsHorizontal,
  IconBrain,
  IconChartAreaLine,
  IconCheck,
  IconChevronDown,
  IconClearAll,
  IconClipboard,
  IconCpu,
  IconDownload,
  IconEye,
  IconPlayerPause,
  IconPlayerPlay,
  IconRefresh,
  IconSparkles,
} from '@tabler/icons-react';
import {
  MutableRefObject,
  memo,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import toast, { Toast } from 'react-hot-toast';
import { useTranslation } from 'next-i18next';
import { v4 as uuidv4 } from 'uuid';

import {
  DEFAULT_MAX_CONTEXT_MESSAGES,
  DEFAULT_NUM_CTX,
  DEFAULT_NUM_PREDICT,
  DEFAULT_REPEAT_PENALTY,
  DEFAULT_SYSTEM_PROMPT,
  DEFAULT_TOP_K,
  DEFAULT_TOP_P,
} from '@/utils/app/const';
import { getEndpoint } from '@/utils/app/api';
import { saveConversation, saveConversations } from '@/utils/app/conversation';
import {
  FINANCE_AGENT_INSTRUCTIONS,
  FinanceActionPayload,
  detectLocalFinanceActions,
  extractNovaActions,
  hasFinancialIntent,
} from '@/utils/app/financeAgent';
import { buildFinancialSummary } from '@/utils/app/financeContext';
import { buildRagContextBlock, retrieveRelevantChunks } from '@/utils/app/localRag';
import { getSettings, saveSettings } from '@/utils/app/settings';
import { parseNdjsonLines } from '@/utils/server/ndjson';
import { throttle } from '@/utils/data/throttle';

import { ChatApiMessage, ChatBody, Conversation, Message } from '@/types/chat';
import {
  CategoryBudget,
  ExecutedFinanceAction,
  SavingsGoal,
  Transaction,
} from '@/types/finance';
import { DEFAULT_PERSONAS } from '@/types/persona';
import { RagCitation } from '@/types/rag';
import HomeContext from '@/pages/api/home/home.context';
import { useSoundEffects } from '@/hooks/useSoundEffects';

import { ChatInput } from './ChatInput';
import { ChatLoader } from './ChatLoader';
import { ChatParametersPopover } from './ChatParametersPopover';
import { MemoizedChatMessage } from './MemoizedChatMessage';

interface Props {
  stopConversationRef: MutableRefObject<boolean>;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export const Chat = memo(({ stopConversationRef }: Props) => {
  const { t } = useTranslation('chat');
  const {
    state: {
      selectedConversation,
      conversations,
      models,
      ollamaHealth,
      messageIsStreaming,
      loading,
      longTermMemory,
      financeContextEnabled,
      financialData,
      budgets,
      savingsGoals,
      knowledgeDocs,
      ragEnabled,
      isTelemetryOpen,
      showChatbar,
    },
    handleUpdateConversation,
    dispatch: homeDispatch,
    setActiveView,
    refetchModels,
    refetchHealth,
  } = useContext(HomeContext);

  const [currentMessage, setCurrentMessage] = useState<Message>();
  const [autoScrollEnabled, setAutoScrollEnabled] = useState<boolean>(true);
  const [autoScrollLocked, setAutoScrollLocked] = useState<boolean>(false);
  const [showParamsPopover, setShowParamsPopover] = useState<boolean>(false);
  const [showModelPopover, setShowModelPopover] = useState<boolean>(false);
  const [modelSearch, setModelSearch] = useState<string>('');
  const [confirmClear, setConfirmClear] = useState<boolean>(false);
  const [showScrollDownButton, setShowScrollDownButton] = useState<boolean>(false);

  const { playReceive } = useSoundEffects();

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const modelPopoverRef = useRef<HTMLDivElement>(null);
  const paramsPopoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (
        modelPopoverRef.current &&
        !modelPopoverRef.current.contains(e.target as Node)
      ) {
        setShowModelPopover(false);
      }
      if (
        paramsPopoverRef.current &&
        !paramsPopoverRef.current.contains(e.target as Node)
      ) {
        setShowParamsPopover(false);
      }
    };
    window.addEventListener('mousedown', onOutside);
    return () => window.removeEventListener('mousedown', onOutside);
  }, []);

  useEffect(() => {
    if (!selectedConversation || models.length === 0) return;
    const match = models.find((m) => m.name === selectedConversation.model?.name);
    if (!match) {
      handleUpdateConversation(selectedConversation, {
        key: 'model',
        value: models[0],
      });
    }
  }, [models, selectedConversation?.id]);

  const executeFinanceActions = useCallback(
    (payloads: FinanceActionPayload[]): ExecutedFinanceAction[] => {
      if (!payloads || payloads.length === 0) return [];
      const settings = getSettings();
      const currency = settings.currency || '$';
      const today = new Date().toISOString().split('T')[0];

      let nextTransactions = [...financialData];
      let nextBudgets = [...budgets];
      let nextGoals = [...savingsGoals];
      const executed: ExecutedFinanceAction[] = [];

      for (const act of payloads) {
        if (act.type === 'add_transaction') {
          const id = uuidv4();
          const tx: Transaction = {
            id,
            date: act.date || today,
            category: act.category.trim(),
            amount: act.amount,
            type: act.txType,
            description: act.description || act.category,
          };
          nextTransactions = [...nextTransactions, tx];
          executed.push({
            id: uuidv4(),
            type: 'add_transaction',
            summary: `Added ${act.txType}: ${currency}${act.amount.toFixed(2)} • ${tx.category}`,
            amount: act.amount,
            category: tx.category,
            txType: act.txType,
            transactionId: id,
          });
        } else if (act.type === 'delete_transaction') {
          const idx = [...nextTransactions]
            .reverse()
            .findIndex((t) => {
              const catOk = act.category
                ? t.category.toLowerCase().includes(act.category.toLowerCase())
                : true;
              const amtOk = act.amount !== undefined ? Math.abs(t.amount - act.amount) < 0.01 : true;
              const descOk = act.description
                ? (t.description || '').toLowerCase().includes(act.description.toLowerCase())
                : true;
              return catOk && amtOk && descOk;
            });
          if (idx >= 0) {
            const realIdx = nextTransactions.length - 1 - idx;
            const removed = nextTransactions[realIdx];
            nextTransactions.splice(realIdx, 1);
            executed.push({
              id: uuidv4(),
              type: 'delete_transaction',
              summary: `Deleted ${removed.type}: ${currency}${removed.amount.toFixed(2)} • ${removed.category}`,
              previousValue: removed,
            });
          }
        } else if (act.type === 'set_monthly_income') {
          const prevIncome = settings.monthlyIncome;
          saveSettings({ ...settings, monthlyIncome: act.amount });
          executed.push({
            id: uuidv4(),
            type: 'set_monthly_income',
            summary: `Updated base monthly income to ${currency}${act.amount.toFixed(2)}`,
            amount: act.amount,
            previousValue: prevIncome,
          });
        } else if (act.type === 'set_budget') {
          const existing = nextBudgets.find(
            (b) => b.category.toLowerCase() === act.category.toLowerCase(),
          );
          const prevLimit = existing?.limit ?? null;
          if (existing) {
            nextBudgets = nextBudgets.map((b) =>
              b.category.toLowerCase() === act.category.toLowerCase()
                ? { ...b, limit: act.limit }
                : b,
            );
          } else {
            nextBudgets = [...nextBudgets, { category: act.category, limit: act.limit }];
          }
          executed.push({
            id: uuidv4(),
            type: 'set_budget',
            summary: `Set ${act.category} budget to ${currency}${act.limit.toFixed(2)}/mo`,
            category: act.category,
            amount: act.limit,
            previousValue: prevLimit,
          });
        } else if (act.type === 'add_goal') {
          const id = uuidv4();
          const goal: SavingsGoal = {
            id,
            name: act.name,
            target: act.target,
            saved: act.saved ?? 0,
          };
          nextGoals = [...nextGoals, goal];
          executed.push({
            id: uuidv4(),
            type: 'add_goal',
            summary: `Created goal "${act.name}" (${currency}${act.target.toFixed(0)} target)`,
            goalId: id,
            amount: act.target,
          });
        } else if (act.type === 'contribute_goal') {
          const idx = nextGoals.findIndex((g) =>
            g.name.toLowerCase().includes(act.name.toLowerCase()),
          );
          if (idx >= 0) {
            const targetGoal = nextGoals[idx];
            const prevSaved = targetGoal.saved;
            nextGoals = nextGoals.map((g, i) =>
              i === idx ? { ...g, saved: g.saved + act.amount } : g,
            );
            executed.push({
              id: uuidv4(),
              type: 'contribute_goal',
              summary: `Added ${currency}${act.amount.toFixed(2)} toward "${targetGoal.name}"`,
              goalId: targetGoal.id,
              amount: act.amount,
              previousValue: prevSaved,
            });
          }
        }
      }

      if (executed.length > 0) {
        homeDispatch({ field: 'financialData', value: nextTransactions });
        localStorage.setItem('financialData', JSON.stringify(nextTransactions));
        homeDispatch({ field: 'budgets', value: nextBudgets });
        localStorage.setItem('novaBudgets', JSON.stringify(nextBudgets));
        homeDispatch({ field: 'savingsGoals', value: nextGoals });
        localStorage.setItem('novaSavingsGoals', JSON.stringify(nextGoals));

        toast.success(
          executed.length === 1
            ? executed[0].summary
            : `Updated Wealth Dashboard (${executed.length} actions)`,
        );
      }

      return executed;
    },
    [budgets, financialData, homeDispatch, savingsGoals],
  );

  const undoFinanceAction = useCallback(
    (messageIndex: number, actionId: string) => {
      if (!selectedConversation) return;
      const targetMsg = selectedConversation.messages[messageIndex];
      const act = targetMsg?.executedActions?.find((a) => a.id === actionId);
      if (!act || act.undone) return;

      if (act.type === 'add_transaction' && act.transactionId) {
        const nextTx = financialData.filter((t) => t.id !== act.transactionId);
        homeDispatch({ field: 'financialData', value: nextTx });
        localStorage.setItem('financialData', JSON.stringify(nextTx));
      } else if (act.type === 'delete_transaction' && act.previousValue) {
        const nextTx = [...financialData, act.previousValue as Transaction];
        homeDispatch({ field: 'financialData', value: nextTx });
        localStorage.setItem('financialData', JSON.stringify(nextTx));
      } else if (act.type === 'set_monthly_income') {
        const settings = getSettings();
        saveSettings({
          ...settings,
          monthlyIncome: act.previousValue as number | undefined,
        });
      } else if (act.type === 'set_budget' && act.category) {
        const prevLimit = act.previousValue as number | null;
        const nextBudgets =
          prevLimit === null
            ? budgets.filter(
                (b) => b.category.toLowerCase() !== act.category!.toLowerCase(),
              )
            : budgets.map((b) =>
                b.category.toLowerCase() === act.category!.toLowerCase()
                  ? { ...b, limit: prevLimit }
                  : b,
              );
        homeDispatch({ field: 'budgets', value: nextBudgets });
        localStorage.setItem('novaBudgets', JSON.stringify(nextBudgets));
      } else if (act.type === 'add_goal' && act.goalId) {
        const nextGoals = savingsGoals.filter((g) => g.id !== act.goalId);
        homeDispatch({ field: 'savingsGoals', value: nextGoals });
        localStorage.setItem('novaSavingsGoals', JSON.stringify(nextGoals));
      } else if (act.type === 'contribute_goal' && act.goalId) {
        const nextGoals = savingsGoals.map((g) =>
          g.id === act.goalId
            ? { ...g, saved: Number(act.previousValue ?? 0) }
            : g,
        );
        homeDispatch({ field: 'savingsGoals', value: nextGoals });
        localStorage.setItem('novaSavingsGoals', JSON.stringify(nextGoals));
      }

      const nextMessages = selectedConversation.messages.map((m, idx) =>
        idx === messageIndex
          ? {
              ...m,
              executedActions: m.executedActions?.map((a) =>
                a.id === actionId ? { ...a, undone: true } : a,
              ),
            }
          : m,
      );
      const updatedConv = { ...selectedConversation, messages: nextMessages };
      const exists = conversations.some((c) => c.id === updatedConv.id);
      const nextConvs = exists
        ? conversations.map((c) => (c.id === updatedConv.id ? updatedConv : c))
        : [...conversations, updatedConv];
      saveConversation(updatedConv);
      saveConversations(nextConvs);
      homeDispatch({ field: 'selectedConversation', value: updatedConv });
      homeDispatch({ field: 'conversations', value: nextConvs });
      toast.success('Reverted dashboard action');
    },
    [budgets, conversations, financialData, homeDispatch, savingsGoals, selectedConversation],
  );

  const buildApiMessages = useCallback((messages: Message[]): ChatApiMessage[] => {
    const recent = messages.slice(-DEFAULT_MAX_CONTEXT_MESSAGES);
    return recent.map((m) => {
      let content = (m.content || '').trim();
      const attach = m?.file?.metadata?.contentText;
      const fname = m?.file?.name;
      if (attach && fname && m.role === 'user') {
        content = `${content}\n\n[Attached File: ${fname}]\n${attach}`;
      }
      const images =
        m.images && m.images.length > 0
          ? m.images.map((img) => (img.includes(',') ? img.split(',')[1] : img))
          : undefined;
      return {
        role: m.role,
        content,
        ...(images ? { images } : {}),
      };
    });
  }, []);

  const copyConversation = useCallback(async () => {
    try {
      if (!selectedConversation || selectedConversation.messages.length === 0) {
        toast('Nothing to copy yet');
        return;
      }
      const markdown = selectedConversation.messages
        .map((m) => `### ${m.role === 'assistant' ? 'NOVA' : 'You'}\n\n${m.content}`)
        .join('\n\n---\n\n');
      await navigator.clipboard.writeText(markdown);
      toast.success('Copied conversation as Markdown');
    } catch {
      toast.error('Failed to copy conversation');
    }
  }, [selectedConversation]);

  const exportStudyReport = useCallback(() => {
    if (!selectedConversation || selectedConversation.messages.length === 0) {
      toast('Start a conversation first to export a report');
      return;
    }
    const header = `# ${selectedConversation.name}\n_Exported from NOVA Local Studio • ${new Date().toLocaleString()}_\n\n`;
    const body = selectedConversation.messages
      .map((m) => {
        const cites =
          m.citations && m.citations.length > 0
            ? `\n\n> **Sources:** ${m.citations
                .map((c) => `${c.docName} (#${c.chunkIndex})`)
                .join(', ')}`
            : '';
        return `## ${m.role === 'assistant' ? 'NOVA' : 'You'}\n\n${m.content}${cites}`;
      })
      .join('\n\n---\n\n');

    const blob = new Blob([header + body], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${selectedConversation.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 32) || 'nova-notes'}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success('Exported Markdown notes');
  }, [selectedConversation]);

  const showErrorToast = useCallback(
    (title: string, detail?: string, onRetry?: () => void) => {
      toast.custom(
        (toastObj: Toast) => (
          <div
            className={`liquid-glass-elevated max-w-[460px] w-[92vw] rounded-3xl p-4 text-slate-900 dark:text-white ${
              toastObj.visible ? 'animate-scale-in' : 'opacity-0'
            }`}
          >
            <div className="text-sm font-semibold text-rose-500 mb-1">{title}</div>
            {detail && (
              <div className="text-xs text-slate-600 dark:text-zinc-300 break-words whitespace-pre-wrap">
                {detail}
              </div>
            )}
            <div className="mt-3 flex items-center gap-2">
              {onRetry && (
                <button
                  type="button"
                  className="rounded-full bg-apple-blue px-3.5 py-1 text-xs font-medium text-white"
                  onClick={() => {
                    toast.dismiss(toastObj.id);
                    onRetry();
                  }}
                >
                  Retry
                </button>
              )}
              <button
                type="button"
                className="liquid-pill rounded-full px-3.5 py-1 text-xs font-medium"
                onClick={() => toast.dismiss(toastObj.id)}
              >
                Dismiss
              </button>
            </div>
          </div>
        ),
        { duration: 7000 },
      );
    },
    [],
  );

  const persistConversationList = useCallback(
    (updated: Conversation) => {
      const exists = conversations.some((c) => c.id === updated.id);
      const nextList = exists
        ? conversations.map((c) => (c.id === updated.id ? updated : c))
        : [...conversations, updated];
      saveConversation(updated);
      saveConversations(nextList);
      homeDispatch({ field: 'conversations', value: nextList });
    },
    [conversations, homeDispatch],
  );

  const handleSend = useCallback(
    async (
      message: Message,
      deleteCount = 0,
      imagesBase64?: string[],
      forceFinanceContext?: boolean,
    ) => {
      if (!selectedConversation) return;

      const userMessage: Message = {
        ...message,
        timestamp: message.timestamp ?? Date.now(),
      };

      const baseMessages = [...selectedConversation.messages];
      if (deleteCount > 0) {
        baseMessages.splice(Math.max(0, baseMessages.length - deleteCount), deleteCount);
      }

      let updatedConversation: Conversation = {
        ...selectedConversation,
        messages: [...baseMessages, userMessage],
        updatedAt: Date.now(),
      };

      if (updatedConversation.messages.length === 1) {
        const cleanTitle = userMessage.content.trim().replace(/\s+/g, ' ');
        updatedConversation.name =
          cleanTitle.length > 36 ? cleanTitle.slice(0, 36) + '...' : cleanTitle || 'New Chat';
      }

      homeDispatch({ field: 'selectedConversation', value: updatedConversation });
      homeDispatch({ field: 'loading', value: true });
      homeDispatch({ field: 'messageIsStreaming', value: true });

      const settings = getSettings();
      const autoFinance = hasFinancialIntent(userMessage.content);
      const useFinance = Boolean(forceFinanceContext ?? (financeContextEnabled || autoFinance));

      let systemPrompt = updatedConversation.prompt || DEFAULT_SYSTEM_PROMPT;

      if (longTermMemory && longTermMemory.trim().length > 0) {
        systemPrompt += `\n\n[USER MEMORY / FACTS]\n${longTermMemory.trim()}\n[END MEMORY]`;
      }

      let citations: RagCitation[] = [];
      if (ragEnabled && knowledgeDocs.some((d) => d.active)) {
        citations = retrieveRelevantChunks(userMessage.content, knowledgeDocs, 4);
        if (citations.length > 0) {
          systemPrompt += `\n\n${buildRagContextBlock(citations)}`;
        }
      }

      if (useFinance) {
        systemPrompt += `\n\n${buildFinancialSummary(
          financialData,
          settings,
          budgets,
          savingsGoals,
        )}\n\n${FINANCE_AGENT_INSTRUCTIONS}`;
      }

      const apiMessages = buildApiMessages(updatedConversation.messages);
      if (
        imagesBase64 &&
        imagesBase64.length > 0 &&
        apiMessages.length > 0 &&
        !apiMessages[apiMessages.length - 1].images
      ) {
        apiMessages[apiMessages.length - 1].images = imagesBase64;
      }

      const convOpts = updatedConversation.options || {};
      const numCtx = convOpts.num_ctx ?? DEFAULT_NUM_CTX;
      const estimatedContextTokens = Math.ceil(
        (systemPrompt.length +
          apiMessages.reduce((s, m) => s + m.content.length, 0)) /
          4,
      );

      const chatBody: ChatBody = {
        model: updatedConversation.model?.name || models[0]?.name || '',
        system: systemPrompt,
        messages: apiMessages,
        options: {
          temperature: updatedConversation.temperature ?? 0.7,
          top_p: convOpts.top_p ?? DEFAULT_TOP_P,
          top_k: convOpts.top_k ?? DEFAULT_TOP_K,
          repeat_penalty: convOpts.repeat_penalty ?? DEFAULT_REPEAT_PENALTY,
          num_ctx: numCtx,
          num_predict: convOpts.num_predict ?? DEFAULT_NUM_PREDICT,
          ...(convOpts.seed !== undefined ? { seed: convOpts.seed } : {}),
        },
        ...(settings.ollamaHost?.trim() ? { ollamaHost: settings.ollamaHost.trim() } : {}),
      };

      const controller = new AbortController();
      const startedAt = Date.now();
      let ttftMs: number | undefined;

      const fallbackOfflineActions = (reason?: string) => {
        const localPayloads = detectLocalFinanceActions(userMessage.content);
        if (localPayloads.length === 0) return false;
        const executed = executeFinanceActions(localPayloads);
        if (executed.length === 0) return false;

        const reply = [
          `Updated your **Wealth & Cash Flow** dashboard locally${
            reason ? ` (${reason})` : ''
          }:`,
          ...executed.map((e) => `- ${e.summary}`),
        ].join('\n');

        const assistantMsg: Message = {
          role: 'assistant',
          content: reply,
          timestamp: Date.now(),
          model: 'Local Finance Parser',
          executedActions: executed,
        };
        updatedConversation = {
          ...updatedConversation,
          messages: [...updatedConversation.messages, assistantMsg],
        };
        homeDispatch({ field: 'selectedConversation', value: updatedConversation });
        persistConversationList(updatedConversation);
        homeDispatch({
          field: 'lastTelemetry',
          value: {
            timestamp: Date.now(),
            model: 'Local Finance Parser',
            ttftMs: Date.now() - startedAt,
            durationMs: Date.now() - startedAt,
            numCtx,
            estimatedContextTokens,
            ragChunksUsed: citations.length,
            financeInjected: useFinance,
            actionsExecuted: executed.length,
            host: settings.ollamaHost || ollamaHealth?.host || 'http://127.0.0.1:11434',
          },
        });
        return true;
      };

      try {
        const response = await fetch(getEndpoint(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify(chatBody),
        });

        if (!response.ok) {
          homeDispatch({ field: 'loading', value: false });
          homeDispatch({ field: 'messageIsStreaming', value: false });
          if (fallbackOfflineActions('Ollama offline')) return;

          let title = 'Unable to reach local model';
          let detail: string | undefined;
          try {
            const err = await response.json();
            title = err?.error || title;
            detail = [err?.message, err?.suggestion].filter(Boolean).join('\n');
          } catch {
            // ignore
          }
          showErrorToast(title, detail, () => handleSend(userMessage, 1, imagesBase64));
          return;
        }

        const bodyStream = response.body;
        if (!bodyStream) {
          homeDispatch({ field: 'loading', value: false });
          homeDispatch({ field: 'messageIsStreaming', value: false });
          if (fallbackOfflineActions('Empty stream')) return;
          showErrorToast('Empty response', 'No stream received from Ollama.', () =>
            handleSend(userMessage, 1, imagesBase64),
          );
          return;
        }

        homeDispatch({ field: 'loading', value: false });
        const reader = bodyStream.getReader();
        const decoder = new TextDecoder();

        let buffer = '';
        let isFirstToken = true;
        let accumulatedText = '';
        let accumulatedThinking = '';
        let assistantStats: Message['stats'] | undefined;

        const updateAssistantMessage = (
          finalActions?: ExecutedFinanceAction[],
          finalClean?: string,
        ) => {
          const assistantMsg: Message = {
            role: 'assistant',
            content: finalClean ?? accumulatedText,
            timestamp: Date.now(),
            model: chatBody.model,
            ...(accumulatedThinking ? { thinking: accumulatedThinking } : {}),
            ...(assistantStats ? { stats: assistantStats } : {}),
            ...(citations.length > 0 ? { citations } : {}),
            ...(finalActions && finalActions.length > 0
              ? { executedActions: finalActions }
              : {}),
          };

          if (isFirstToken) {
            isFirstToken = false;
            ttftMs = Date.now() - startedAt;
            playReceive();
            updatedConversation = {
              ...updatedConversation,
              messages: [...updatedConversation.messages, assistantMsg],
            };
          } else {
            updatedConversation = {
              ...updatedConversation,
              messages: updatedConversation.messages.map((m, idx) =>
                idx === updatedConversation.messages.length - 1 ? assistantMsg : m,
              ),
            };
          }

          homeDispatch({
            field: 'selectedConversation',
            value: updatedConversation,
          });
        };

        while (true) {
          if (stopConversationRef.current) {
            controller.abort();
            break;
          }
          const { value, done } = await reader.read();
          if (done) break;

          const decoded = decoder.decode(value, { stream: true });
          const { items, rest } = parseNdjsonLines(buffer, decoded);
          buffer = rest;

          let changed = false;
          for (const ev of items) {
            if (ev.type === 'thinking' && typeof ev.content === 'string') {
              accumulatedThinking += ev.content;
              changed = true;
            } else if (ev.type === 'token' && typeof ev.content === 'string') {
              accumulatedText += ev.content;
              changed = true;
            } else if (ev.type === 'meta') {
              assistantStats = {
                evalCount: ev.evalCount,
                promptTokens: ev.promptTokens,
                tokensPerSec: ev.tokensPerSec,
                durationMs: ev.durationMs,
              };
              changed = true;
            }
          }

          if (changed) {
            updateAssistantMessage();
          }
        }

        const tail = decoder.decode();
        const { items: tailItems } = parseNdjsonLines(buffer, tail + '\n');
        for (const ev of tailItems) {
          if (ev.type === 'thinking' && typeof ev.content === 'string') {
            accumulatedThinking += ev.content;
          } else if (ev.type === 'token' && typeof ev.content === 'string') {
            accumulatedText += ev.content;
          } else if (ev.type === 'meta') {
            assistantStats = {
              evalCount: ev.evalCount,
              promptTokens: ev.promptTokens,
              tokensPerSec: ev.tokensPerSec,
              durationMs: ev.durationMs,
            };
          }
        }

        // Extract tool actions from LLM or fallback to deterministic parser
        const { cleanText, actions: llmActions } = extractNovaActions(accumulatedText);
        const payloadsToRun =
          llmActions.length > 0
            ? llmActions
            : useFinance
            ? detectLocalFinanceActions(userMessage.content)
            : [];

        const executedActions = executeFinanceActions(payloadsToRun);

        if (accumulatedText || accumulatedThinking || executedActions.length > 0) {
          updateAssistantMessage(executedActions, cleanText || accumulatedText);
        }

        homeDispatch({
          field: 'lastTelemetry',
          value: {
            timestamp: Date.now(),
            model: chatBody.model,
            ttftMs,
            durationMs: assistantStats?.durationMs ?? Date.now() - startedAt,
            tokensPerSec: assistantStats?.tokensPerSec,
            promptTokens: assistantStats?.promptTokens,
            evalCount: assistantStats?.evalCount,
            numCtx,
            estimatedContextTokens,
            ragChunksUsed: citations.length,
            financeInjected: useFinance,
            actionsExecuted: executedActions.length,
            host: settings.ollamaHost || ollamaHealth?.host || 'http://127.0.0.1:11434',
          },
        });

        persistConversationList(updatedConversation);
        homeDispatch({ field: 'messageIsStreaming', value: false });
      } catch (err: any) {
        homeDispatch({ field: 'loading', value: false });
        homeDispatch({ field: 'messageIsStreaming', value: false });
        if (err?.name === 'AbortError') {
          persistConversationList(updatedConversation);
          return;
        }
        if (fallbackOfflineActions('Local execution')) return;
        showErrorToast(
          'Request error',
          err?.message || 'Unexpected streaming error',
          () => handleSend(userMessage, 1, imagesBase64),
        );
      }
    },
    [
      budgets,
      buildApiMessages,
      executeFinanceActions,
      financeContextEnabled,
      financialData,
      homeDispatch,
      knowledgeDocs,
      longTermMemory,
      models,
      ollamaHealth?.host,
      persistConversationList,
      playReceive,
      ragEnabled,
      savingsGoals,
      selectedConversation,
      showErrorToast,
      stopConversationRef,
    ],
  );

  const handleScroll = () => {
    if (!chatContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = chatContainerRef.current;
    if (scrollTop + clientHeight < scrollHeight - 40) {
      setAutoScrollEnabled(false);
      setShowScrollDownButton(true);
    } else {
      if (!autoScrollLocked) setAutoScrollEnabled(true);
      setShowScrollDownButton(false);
    }
  };

  const handleScrollDown = () => {
    chatContainerRef.current?.scrollTo({
      top: chatContainerRef.current.scrollHeight,
      behavior: 'smooth',
    });
  };

  const scrollDown = () => {
    if (autoScrollEnabled && !autoScrollLocked) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
    }
  };

  const throttledScrollDown = useMemo(() => throttle(scrollDown, 200), [
    autoScrollEnabled,
    autoScrollLocked,
  ]);

  useEffect(() => {
    throttledScrollDown();
    if (selectedConversation && selectedConversation.messages.length >= 2) {
      setCurrentMessage(
        selectedConversation.messages[selectedConversation.messages.length - 2],
      );
    }
  }, [selectedConversation, throttledScrollDown]);

  const handleInputSend = useCallback(
    (message: Message, imagesBase64?: string[]) => {
      setCurrentMessage(message);
      handleSend(message, 0, imagesBase64);
    },
    [handleSend],
  );

  const handleRegenerate = useCallback(() => {
    if (currentMessage) {
      handleSend(currentMessage, 2);
    } else if (selectedConversation?.messages.length) {
      const lastUser = selectedConversation.messages
        .slice()
        .reverse()
        .find((m) => m.role === 'user');
      if (lastUser) {
        const idx = selectedConversation.messages.lastIndexOf(lastUser);
        const delCount = selectedConversation.messages.length - idx;
        handleSend(lastUser, delCount);
      }
    }
  }, [currentMessage, handleSend, selectedConversation]);

  const filteredModels = useMemo(() => {
    const q = modelSearch.trim().toLowerCase();
    if (!q) return models;
    return models.filter((m) => m.name.toLowerCase().includes(q));
  }, [models, modelSearch]);

  const activeModel = useMemo(
    () =>
      models.find((m) => m.name === selectedConversation?.model?.name) ||
      selectedConversation?.model,
    [models, selectedConversation?.model],
  );

  const starterCards = [
    {
      title: 'Log expense & update Wealth',
      subtitle: 'Try: "I spent $14.50 on campus lunch and $9 on Uber"',
      finance: true,
      prompt: 'I spent $14.50 on campus lunch and $9 on Uber today.',
    },
    {
      title: 'Audit my financial health',
      subtitle: 'Evaluate Safe-to-Spend daily budget & savings goals',
      finance: true,
      prompt:
        'Audit my current financial ledger, budgets, and goals, and give me a 3-step plan to improve my Financial Health Score.',
    },
    {
      title: 'Quiz me from my notes',
      subtitle: 'On-device BM25 RAG + Socratic Study Tutor mode',
      finance: false,
      prompt:
        'Quiz me on key concepts from my indexed Knowledge Base documents and cite the sources.',
    },
    {
      title: 'Architect a clean module',
      subtitle: 'Design API boundaries, types & edge cases in TypeScript',
      finance: false,
      prompt:
        'Help me design a resilient TypeScript module architecture with clean error boundaries and testable pure functions.',
    },
  ];

  return (
    <div className="relative flex-1 flex flex-col h-full overflow-hidden">
      {/* Floating Liquid Glass Top Header */}
      <header className={`z-20 px-4 pt-3 pb-1 ${!showChatbar ? 'sm:pl-16' : ''}`}>
        <div className="liquid-glass mx-auto flex max-w-3xl items-center justify-between gap-2 rounded-full px-3 py-1.5">
          {/* Model Switcher Popover Trigger */}
          <div className="relative" ref={modelPopoverRef}>
            <button
              type="button"
              onClick={() => setShowModelPopover((v) => !v)}
              className="flex items-center gap-2 rounded-full px-2.5 py-1 text-xs font-medium text-slate-900 dark:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  activeModel?.isRunning
                    ? 'bg-emerald-500 animate-pulse'
                    : ollamaHealth?.ok
                    ? 'bg-sky-500'
                    : 'bg-amber-400'
                }`}
              />
              <span className="max-w-[130px] sm:max-w-[190px] truncate font-semibold">
                {activeModel?.name || 'Select Model'}
              </span>
              {activeModel?.details?.parameter_size && (
                <span className="hidden sm:inline rounded-full bg-black/5 dark:bg-white/10 px-2 py-0.5 text-[10px] font-mono text-slate-600 dark:text-zinc-300">
                  {activeModel.details.parameter_size}
                </span>
              )}
              {activeModel?.supportsVision && (
                <span title="Vision capable" className="text-sky-500">
                  <IconEye size={13} />
                </span>
              )}
              <IconChevronDown size={14} className="opacity-60" />
            </button>

            {showModelPopover && (
              <div className="liquid-glass-elevated absolute left-0 top-11 z-40 w-72 rounded-3xl p-2.5 animate-scale-in">
                <input
                  type="text"
                  value={modelSearch}
                  onChange={(e) => setModelSearch(e.target.value)}
                  placeholder="Filter installed models..."
                  className="mb-2 w-full rounded-2xl border border-black/10 dark:border-white/10 bg-black/[0.04] dark:bg-white/[0.05] px-3 py-1.5 text-xs text-slate-900 dark:text-white placeholder-slate-400"
                />

                <div className="max-h-60 overflow-y-auto space-y-1">
                  {filteredModels.length === 0 ? (
                    <div className="py-5 text-center text-xs text-slate-500 dark:text-zinc-400">
                      {models.length === 0
                        ? 'No local Ollama models detected.'
                        : 'No matching models'}
                    </div>
                  ) : (
                    filteredModels.map((m) => {
                      const selected = m.name === activeModel?.name;
                      return (
                        <button
                          key={m.name}
                          type="button"
                          onClick={() => {
                            if (selectedConversation) {
                              handleUpdateConversation(selectedConversation, {
                                key: 'model',
                                value: m,
                              });
                            }
                            setShowModelPopover(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-2xl px-3 py-2 text-left text-xs transition-colors ${
                            selected
                              ? 'bg-apple-blue text-white'
                              : 'text-slate-800 dark:text-zinc-200 hover:bg-black/5 dark:hover:bg-white/10'
                          }`}
                        >
                          <div className="min-w-0 flex-1 pr-2">
                            <div className="truncate font-medium">{m.name}</div>
                            <div
                              className={`text-[10px] ${
                                selected
                                  ? 'text-white/80'
                                  : 'text-slate-500 dark:text-zinc-400'
                              }`}
                            >
                              {m.details?.parameter_size || 'Local'}{' '}
                              {m.isRunning ? '• In VRAM' : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {m.supportsVision && <IconEye size={13} />}
                            {m.supportsReasoning && <IconBrain size={13} />}
                            {selected && <IconCheck size={14} />}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>

                <div className="mt-2 border-t border-black/5 dark:border-white/10 pt-2 flex items-center justify-between px-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowModelPopover(false);
                      setActiveView('models');
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-apple-blue hover:underline"
                  >
                    <IconCpu size={14} />
                    Manage Models Hub
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      refetchModels();
                      refetchHealth();
                    }}
                    title="Refresh models"
                    className="rounded-full p-1 text-slate-500 hover:bg-black/5 dark:hover:bg-white/10"
                  >
                    <IconRefresh size={13} />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right Header Controls */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() =>
                homeDispatch({ field: 'isTelemetryOpen', value: !isTelemetryOpen })
              }
              title="Neural Telemetry & Privacy Inspector"
              className={`rounded-full p-1.5 transition-colors ${
                isTelemetryOpen
                  ? 'bg-apple-blue/15 text-apple-blue'
                  : 'text-slate-600 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/10'
              }`}
            >
              <IconActivityHeartbeat size={15} />
            </button>

            <div className="relative" ref={paramsPopoverRef}>
              <button
                type="button"
                onClick={() => setShowParamsPopover((v) => !v)}
                title="Parameters & Persona"
                className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                  showParamsPopover
                    ? 'liquid-segment-active'
                    : 'text-slate-600 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/10'
                }`}
              >
                <IconAdjustmentsHorizontal size={15} />
                <span className="hidden sm:inline tabular-nums">
                  {(selectedConversation?.temperature ?? 0.7).toFixed(1)}
                </span>
              </button>

              {showParamsPopover && selectedConversation && (
                <div className="absolute right-0 top-11 z-40">
                  <ChatParametersPopover
                    conversation={selectedConversation}
                    onUpdateField={(key, value) =>
                      handleUpdateConversation(selectedConversation, { key, value })
                    }
                    onClose={() => setShowParamsPopover(false)}
                  />
                </div>
              )}
            </div>

            {selectedConversation && selectedConversation.messages.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={exportStudyReport}
                  title="Export Markdown study/chat notes"
                  className="rounded-full p-1.5 text-slate-600 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                >
                  <IconDownload size={15} />
                </button>

                <button
                  type="button"
                  onClick={copyConversation}
                  title="Copy conversation as Markdown"
                  className="rounded-full p-1.5 text-slate-600 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                >
                  <IconClipboard size={15} />
                </button>

                <button
                  type="button"
                  onClick={() => setAutoScrollLocked((v) => !v)}
                  title={autoScrollLocked ? 'Resume auto-scroll' : 'Pause auto-scroll'}
                  className={`rounded-full p-1.5 transition-colors ${
                    autoScrollLocked
                      ? 'bg-amber-500/15 text-amber-500'
                      : 'text-slate-600 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/10'
                  }`}
                >
                  {autoScrollLocked ? (
                    <IconPlayerPlay size={15} />
                  ) : (
                    <IconPlayerPause size={15} />
                  )}
                </button>

                {confirmClear ? (
                  <button
                    type="button"
                    onClick={() => {
                      handleUpdateConversation(selectedConversation, {
                        key: 'messages',
                        value: [],
                      });
                      setConfirmClear(false);
                      toast.success('Cleared messages');
                    }}
                    onMouseLeave={() => setConfirmClear(false)}
                    className="rounded-full bg-rose-500/15 px-2.5 py-1 text-[11px] font-medium text-rose-500"
                  >
                    Confirm Clear
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    title="Clear messages"
                    className="rounded-full p-1.5 text-slate-600 dark:text-zinc-300 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                  >
                    <IconClearAll size={15} />
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Message Scroll Region */}
      <div
        className="flex-1 overflow-y-auto overflow-x-hidden pt-4 pb-44 select-text"
        ref={chatContainerRef}
        onScroll={handleScroll}
      >
        {selectedConversation?.messages.length === 0 ? (
          <div className="mx-auto flex max-w-3xl flex-col items-center px-4 pt-6 sm:pt-12">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full liquid-pill px-3.5 py-1 text-xs font-medium text-slate-700 dark:text-zinc-300">
              <IconSparkles size={14} className="text-apple-blue" />
              <span>NOVA Local Intelligence</span>
              <span className="opacity-40">•</span>
              <span
                className={
                  ollamaHealth?.ok
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400'
                }
              >
                {ollamaHealth?.ok
                  ? `Ollama ${ollamaHealth.version || 'Ready'}`
                  : 'Offline Finance Mode Ready'}
              </span>
            </div>

            <h1 className="text-center text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-white">
              {getGreeting()}. What shall we build?
            </h1>
            <p className="mt-2 max-w-lg text-center text-sm text-slate-500 dark:text-zinc-400">
              Chat naturally to log expenses & budgets, query your local study PDFs with BM25 RAG, and run private models on your hardware.
            </p>

            {ollamaHealth && !ollamaHealth.ok && (
              <div className="mt-5 liquid-glass w-full max-w-xl rounded-3xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-amber-500/25">
                <div className="text-xs text-slate-700 dark:text-zinc-300">
                  <div className="font-semibold text-amber-600 dark:text-amber-300 mb-0.5">
                    Ollama is offline — local expense logging still works!
                  </div>
                  Run <code className="font-mono px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10">ollama serve</code> for full LLM replies, or try &ldquo;I spent $12 on coffee&rdquo; right now.
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      refetchHealth();
                      refetchModels();
                    }}
                    className="liquid-pill rounded-full px-3 py-1.5 text-xs font-medium"
                  >
                    Retry
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveView('finance')}
                    className="rounded-full bg-apple-blue px-3.5 py-1.5 text-xs font-medium text-white"
                  >
                    Open Wealth
                  </button>
                </div>
              </div>
            )}

            <div className="mt-7 flex flex-wrap items-center justify-center gap-2 max-w-2xl">
              {DEFAULT_PERSONAS.map((persona) => {
                const active = selectedConversation.prompt === persona.prompt;
                return (
                  <button
                    key={persona.id}
                    type="button"
                    onClick={() => {
                      handleUpdateConversation(selectedConversation, {
                        key: 'prompt',
                        value: persona.prompt,
                      });
                      if (persona.temperature !== undefined) {
                        handleUpdateConversation(selectedConversation, {
                          key: 'temperature',
                          value: persona.temperature,
                        });
                      }
                      if (persona.id === 'financial') {
                        homeDispatch({ field: 'financeContextEnabled', value: true });
                      }
                      if (persona.id === 'study') {
                        homeDispatch({ field: 'ragEnabled', value: true });
                      }
                      toast.success(`Persona: ${persona.name}`);
                    }}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                      active
                        ? 'bg-apple-blue text-white shadow-glass-pill'
                        : 'liquid-pill text-slate-700 dark:text-zinc-300'
                    }`}
                  >
                    {persona.name}
                  </button>
                );
              })}
            </div>

            <div className="mt-7 grid w-full max-w-2xl grid-cols-1 sm:grid-cols-2 gap-3">
              {starterCards.map((card) => (
                <button
                  key={card.title}
                  type="button"
                  onClick={() => {
                    if (card.finance) {
                      homeDispatch({ field: 'financeContextEnabled', value: true });
                    }
                    handleSend(
                      {
                        role: 'user',
                        content: card.prompt,
                        timestamp: Date.now(),
                      },
                      0,
                      undefined,
                      card.finance,
                    );
                  }}
                  className={`text-left rounded-3xl p-4 transition-all hover:-translate-y-0.5 ${
                    card.finance
                      ? 'glass-tile-bronze'
                      : 'liquid-glass hover:border-black/15 dark:hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {card.title}
                    </span>
                    {card.finance && (
                      <IconChartAreaLine
                        size={16}
                        className="text-amber-700 dark:text-amber-300 shrink-0"
                      />
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                    {card.subtitle}
                  </p>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="pt-2">
            {selectedConversation?.messages.map((message, index) => (
              <MemoizedChatMessage
                key={message.id || index}
                message={message}
                messageIndex={index}
                onEdit={(editedMessage) => {
                  const deleteCount = selectedConversation.messages.length - index;
                  handleSend(editedMessage, deleteCount);
                }}
                onSend={(msg) => handleSend(msg, 0)}
                onRegenerate={handleRegenerate}
                onUndoAction={undoFinanceAction}
              />
            ))}
            {loading && <ChatLoader />}
            <div className="h-6" ref={messagesEndRef} />
          </div>
        )}
      </div>

      <ChatInput
        stopConversationRef={stopConversationRef}
        textareaRef={textareaRef}
        onSend={handleInputSend}
        onScrollDownClick={handleScrollDown}
        onRegenerate={handleRegenerate}
        showScrollDownButton={showScrollDownButton}
      />
    </div>
  );
});
Chat.displayName = 'Chat';
