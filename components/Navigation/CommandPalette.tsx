import {
  IconActivityHeartbeat,
  IconBook2,
  IconChartAreaLine,
  IconCpu,
  IconDatabase,
  IconMessageCircle,
  IconMoon,
  IconPlus,
  IconSearch,
  IconSettings,
  IconSparkles,
  IconSun,
} from '@tabler/icons-react';
import { FC, useContext, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';

import HomeContext from '@/pages/api/home/home.context';
import { getSettings, saveSettings } from '@/utils/app/settings';

interface PaletteItem {
  id: string;
  group: 'Actions' | 'Models' | 'Conversations';
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  onSelect: () => void;
}

export const CommandPalette: FC = () => {
  const {
    state: {
      isCommandPaletteOpen,
      conversations,
      selectedConversation,
      models,
      lightMode,
      isTelemetryOpen,
    },
    dispatch,
    handleNewConversation,
    handleSelectConversation,
    handleUpdateConversation,
    setActiveView,
    loadDemoWorkspace,
  } = useContext(HomeContext);

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isCommandPaletteOpen) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isCommandPaletteOpen]);

  const close = () => dispatch({ field: 'isCommandPaletteOpen', value: false });

  const items: PaletteItem[] = useMemo(() => {
    const list: PaletteItem[] = [
      {
        id: 'action-new-chat',
        group: 'Actions',
        title: 'New Conversation',
        subtitle: 'Start a fresh chat session',
        icon: <IconPlus size={16} />,
        onSelect: () => {
          handleNewConversation();
          setActiveView('chat');
          close();
        },
      },
      {
        id: 'action-finance',
        group: 'Actions',
        title: 'Open Wealth & Cash Flow',
        subtitle: 'Health score, safe-to-spend, budgets & goals',
        icon: <IconChartAreaLine size={16} />,
        onSelect: () => {
          setActiveView('finance');
          close();
        },
      },
      {
        id: 'action-knowledge',
        group: 'Actions',
        title: 'Open Knowledge Base & Study Studio',
        subtitle: 'On-device BM25 RAG documents & quiz generator',
        icon: <IconDatabase size={16} />,
        onSelect: () => {
          setActiveView('knowledge');
          close();
        },
      },
      {
        id: 'action-quick-expense',
        group: 'Actions',
        title: 'Quick-Log Expense in Chat',
        subtitle: 'Pre-fill a conversational expense entry',
        icon: <IconSparkles size={16} />,
        onSelect: () => {
          dispatch({ field: 'financeContextEnabled', value: true });
          dispatch({
            field: 'composerDraft',
            value: 'I spent $12.50 on campus coffee and $18 on Uber today.',
          });
          setActiveView('chat');
          close();
        },
      },
      {
        id: 'action-telemetry',
        group: 'Actions',
        title: 'Toggle Neural Telemetry Inspector',
        subtitle: 'Inspect TTFT, tokens/sec, RAG chunks & zero-trust proof',
        icon: <IconActivityHeartbeat size={16} />,
        onSelect: () => {
          dispatch({ field: 'isTelemetryOpen', value: !isTelemetryOpen });
          close();
        },
      },
      {
        id: 'action-demo',
        group: 'Actions',
        title: 'Load College Demo Workspace',
        subtitle: 'Populate student ledger, budgets, goals & study notes',
        icon: <IconSparkles size={16} />,
        onSelect: () => {
          loadDemoWorkspace();
          toast.success('Loaded College Demo Workspace');
          close();
        },
      },
      {
        id: 'action-models',
        group: 'Actions',
        title: 'Open Models Hub',
        subtitle: 'Inspect, pull, or remove local Ollama models',
        icon: <IconCpu size={16} />,
        onSelect: () => {
          setActiveView('models');
          close();
        },
      },
      {
        id: 'action-prompts',
        group: 'Actions',
        title: 'Open Personas & Prompts',
        subtitle: 'Browse Study Tutor, Financial Advisor & custom prompts',
        icon: <IconBook2 size={16} />,
        onSelect: () => {
          setActiveView('prompts');
          close();
        },
      },
      {
        id: 'action-theme',
        group: 'Actions',
        title:
          lightMode === 'dark'
            ? 'Switch to Daylight Glass Theme'
            : 'Switch to Obsidian Glass Theme',
        subtitle: 'Toggle light / dark appearance',
        icon: lightMode === 'dark' ? <IconSun size={16} /> : <IconMoon size={16} />,
        onSelect: () => {
          const next = lightMode === 'dark' ? 'light' : 'dark';
          dispatch({ field: 'lightMode', value: next });
          const curr = getSettings();
          saveSettings({ ...curr, theme: next });
          close();
        },
      },
      {
        id: 'action-settings',
        group: 'Actions',
        title: 'Open Settings',
        subtitle: 'Ollama host, financial profile & demo loader',
        icon: <IconSettings size={16} />,
        onSelect: () => {
          close();
          dispatch({ field: 'isSettingsOpen', value: true });
        },
      },
    ];

    for (const model of models) {
      list.push({
        id: `model-${model.name}`,
        group: 'Models',
        title: `Switch model to ${model.name}`,
        subtitle: model.details?.parameter_size
          ? `${model.details.parameter_size}${model.isRunning ? ' • Loaded in VRAM' : ''}`
          : model.isRunning
          ? 'Loaded in VRAM'
          : 'Local Ollama model',
        icon: <IconCpu size={16} />,
        onSelect: () => {
          if (selectedConversation) {
            handleUpdateConversation(selectedConversation, {
              key: 'model',
              value: model,
            });
          }
          setActiveView('chat');
          close();
        },
      });
    }

    for (const conv of conversations.slice().reverse().slice(0, 15)) {
      list.push({
        id: `conv-${conv.id}`,
        group: 'Conversations',
        title: conv.name,
        subtitle: `${conv.messages.length} messages • ${conv.model?.name || 'Local model'}`,
        icon: <IconMessageCircle size={16} />,
        onSelect: () => {
          handleSelectConversation(conv);
          setActiveView('chat');
          close();
        },
      });
    }

    return list;
  }, [
    conversations,
    dispatch,
    handleNewConversation,
    handleSelectConversation,
    handleUpdateConversation,
    isTelemetryOpen,
    lightMode,
    loadDemoWorkspace,
    models,
    selectedConversation,
    setActiveView,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 12);
    return items.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        (item.subtitle && item.subtitle.toLowerCase().includes(q)) ||
        item.group.toLowerCase().includes(q),
    );
  }, [items, query]);

  useEffect(() => {
    if (activeIndex >= filtered.length) {
      setActiveIndex(0);
    }
  }, [filtered.length, activeIndex]);

  if (!isCommandPaletteOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => (filtered.length > 0 ? (i + 1) % filtered.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) =>
        filtered.length > 0 ? (i - 1 + filtered.length) % filtered.length : 0,
      );
    } else if (e.key === 'Enter' && filtered[activeIndex]) {
      e.preventDefault();
      filtered[activeIndex].onSelect();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 backdrop-blur-sm pt-[14vh] px-4 animate-fade-in"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="NOVA Spotlight"
    >
      <div
        className="liquid-glass-elevated w-full max-w-xl overflow-hidden rounded-3xl animate-scale-in"
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 border-b border-black/10 dark:border-white/10 px-4 py-3.5">
          <IconSearch size={18} className="text-slate-400 dark:text-zinc-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Search actions, local models, or conversations..."
            className="w-full bg-transparent text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none"
          />
          <kbd className="hidden sm:inline-flex items-center rounded-md border border-black/10 dark:border-white/15 px-1.5 py-0.5 text-[11px] font-mono text-slate-500 dark:text-zinc-400">
            ESC
          </kbd>
        </div>

        <div className="max-h-[360px] overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-zinc-400">
              No matching commands or conversations
            </div>
          ) : (
            filtered.map((item, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={item.onSelect}
                  className={`flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left transition-all ${
                    active
                      ? 'bg-apple-blue/15 text-slate-950 dark:bg-white/12 dark:text-white'
                      : 'text-slate-700 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                      active
                        ? 'bg-apple-blue text-white'
                        : 'bg-black/5 dark:bg-white/10 text-slate-600 dark:text-zinc-300'
                    }`}
                  >
                    {item.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{item.title}</div>
                    {item.subtitle && (
                      <div className="truncate text-xs text-slate-500 dark:text-zinc-400">
                        {item.subtitle}
                      </div>
                    )}
                  </div>
                  <span className="text-[11px] font-medium text-slate-400 dark:text-zinc-500">
                    {item.group}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
