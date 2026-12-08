import {
  IconActivity,
  IconBolt,
  IconChartAreaLine,
  IconChevronDown,
  IconCommand,
  IconCpu,
  IconLayoutSidebarLeftExpand,
  IconMessageCircle,
  IconMoon,
  IconNotebook,
  IconSettings,
  IconSparkles,
  IconSun,
} from '@tabler/icons-react';
import { useContext, useEffect, useRef, useState } from 'react';

import { saveConversation } from '@/utils/app/conversation';

import { ActiveView } from '@/pages/api/home/home.state';
import HomeContext from '@/pages/api/home/home.context';

interface NavTab {
  id: ActiveView;
  label: string;
  icon: typeof IconMessageCircle;
}

const NAV_TABS: NavTab[] = [
  { id: 'chat', label: 'Studio', icon: IconMessageCircle },
  { id: 'finance', label: 'Wealth', icon: IconChartAreaLine },
  { id: 'knowledge', label: 'Study', icon: IconNotebook },
  { id: 'models', label: 'Models', icon: IconCpu },
  { id: 'prompts', label: 'Personas', icon: IconSparkles },
];

export const StudioTopBar = () => {
  const {
    state: {
      activeView,
      lightMode,
      models,
      selectedConversation,
      ollamaHealth,
      showChatbar,
      lastTelemetry,
      isTelemetryOpen,
      conversations,
    },
    dispatch,
    setActiveView,
  } = useContext(HomeContext);

  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const modelMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutsideClick = (e: MouseEvent) => {
      if (
        modelMenuRef.current &&
        !modelMenuRef.current.contains(e.target as Node)
      ) {
        setModelMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, []);

  const toggleTheme = () => {
    const next = lightMode === 'dark' ? 'light' : 'dark';
    dispatch({ field: 'lightMode', value: next });
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', next === 'dark');
    }
    try {
      const raw = localStorage.getItem('settings');
      const parsed = raw ? JSON.parse(raw) : {};
      localStorage.setItem('settings', JSON.stringify({ ...parsed, theme: next }));
    } catch {
      // ignore storage errors
    }
  };

  const activeModel = selectedConversation?.model;

  return (
    <>
      {/* Desktop Top Studio Bar */}
      <header className="hidden sm:flex h-[74px] w-full shrink-0 items-center justify-between gap-4 px-5 pt-2 z-30">
        {/* Left: History Toggle + Brand + Active Model Switcher */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              const next = !showChatbar;
              dispatch({ field: 'showChatbar', value: next });
              localStorage.setItem('showChatbar', String(next));
            }}
            title={showChatbar ? 'Hide history drawer' : 'Open history drawer'}
            className={`studio-pill flex h-10 items-center gap-2 rounded-full px-3.5 text-[13px] font-semibold transition-all hover:scale-[1.02] ${
              showChatbar
                ? 'bg-[#161514] text-[#FAF7F2] dark:bg-[#E8F042] dark:text-[#161514]'
                : 'text-[#161514] dark:text-[#FAF7F2]'
            }`}
          >
            <IconLayoutSidebarLeftExpand size={17} stroke={1.9} />
            <span className="hidden md:inline">History</span>
            {conversations.length > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                  showChatbar
                    ? 'bg-white/15 text-current dark:bg-black/15'
                    : 'bg-black/[0.07] dark:bg-white/10 text-[#5F5A54] dark:text-[#A69E94]'
                }`}
              >
                {conversations.length}
              </span>
            )}
          </button>

          <div ref={modelMenuRef} className="relative min-w-0">
            <button
              type="button"
              onClick={() => setModelMenuOpen((v) => !v)}
              className="studio-pill flex h-10 max-w-[240px] items-center gap-2.5 rounded-full pl-2.5 pr-3.5 text-[13px] font-semibold text-[#161514] dark:text-[#FAF7F2] transition-all hover:scale-[1.01]"
            >
              <span className="nova-orb flex h-5 w-5 shrink-0 items-center justify-center">
                <span className="nova-orb-inner block" />
              </span>
              <span className="truncate">{activeModel?.name || 'Select Model'}</span>
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  ollamaHealth?.ok ? 'bg-emerald-500' : 'bg-[#F48444]'
                }`}
                title={
                  ollamaHealth?.ok
                    ? `Connected (${ollamaHealth.version || 'Live'})`
                    : 'Ollama offline or standby'
                }
              />
              <IconChevronDown size={14} className="shrink-0 opacity-60" />
            </button>

            {modelMenuOpen && (
              <div className="studio-card absolute left-0 top-12 z-50 w-72 rounded-3xl p-2 shadow-studio-lg">
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#5F5A54] dark:text-[#A69E94]">
                    Switch Model
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setModelMenuOpen(false);
                      setActiveView('models');
                    }}
                    className="text-[12px] font-semibold text-[#F48444] hover:underline"
                  >
                    Manage all ↗
                  </button>
                </div>

                <div className="max-h-64 overflow-y-auto space-y-1 p-1">
                  {models.length > 0 ? (
                    models.map((m) => {
                      const isCurrent = m.id === activeModel?.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            if (selectedConversation) {
                              const updated = {
                                ...selectedConversation,
                                model: m,
                                updatedAt: Date.now(),
                              };
                              dispatch({
                                field: 'selectedConversation',
                                value: updated,
                              });
                              saveConversation(updated);
                            }
                            setModelMenuOpen(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-left text-[13px] transition-colors ${
                            isCurrent
                              ? 'studio-pill-active'
                              : 'hover:bg-black/[0.05] dark:hover:bg-white/[0.06]'
                          }`}
                        >
                          <div className="min-w-0 flex-1 pr-2">
                            <div className="truncate font-semibold">{m.name}</div>
                            {m.details?.parameter_size && (
                              <div className="text-[11px] opacity-70">
                                {m.details.parameter_size}
                              </div>
                            )}
                          </div>
                          {m.isRunning && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-300">
                              <IconBolt size={11} />
                              Live
                            </span>
                          )}
                        </button>
                      );
                    })
                  ) : (
                    <div className="px-3 py-4 text-center text-[13px] text-[#5F5A54] dark:text-[#A69E94]">
                      No models loaded yet. Open Models Hub to inspect endpoint.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Center: Planet-Clock-Inspired Pill Capsule */}
        <nav
          aria-label="Workspace views"
          className="studio-pill flex items-center gap-1 rounded-full p-1.5"
        >
          {NAV_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveView(tab.id)}
                title={tab.label}
                aria-current={isActive ? 'page' : undefined}
                className={`flex h-9 items-center justify-center gap-2 rounded-full transition-all duration-200 ${
                  isActive
                    ? 'studio-pill-active px-4 text-[13.5px]'
                    : 'w-9 xl:w-auto xl:px-3.5 text-[#5F5A54] dark:text-[#A69E94] hover:bg-black/[0.05] dark:hover:bg-white/[0.07] hover:text-[#161514] dark:hover:text-[#FAF7F2] text-[13px] font-medium'
                }`}
              >
                <Icon size={17} stroke={isActive ? 2.1 : 1.8} />
                <span className={isActive ? 'inline' : 'hidden xl:inline'}>
                  {tab.label}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Right: Command, Telemetry, Theme, Settings */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              dispatch({ field: 'isCommandPaletteOpen', value: true })
            }
            title="Command Palette (⌘K)"
            className="studio-pill flex h-10 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-semibold text-[#5F5A54] dark:text-[#A69E94] hover:text-[#161514] dark:hover:text-[#FAF7F2] transition-all hover:scale-[1.02]"
          >
            <IconCommand size={15} stroke={1.9} />
            <span className="hidden lg:inline">K</span>
          </button>

          <button
            type="button"
            onClick={() =>
              dispatch({ field: 'isTelemetryOpen', value: !isTelemetryOpen })
            }
            title="Neural Telemetry Drawer"
            className={`studio-pill flex h-10 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-semibold transition-all hover:scale-[1.02] ${
              isTelemetryOpen
                ? 'bg-[#F48444] text-[#161514]'
                : 'text-[#5F5A54] dark:text-[#A69E94] hover:text-[#161514] dark:hover:text-[#FAF7F2]'
            }`}
          >
            <IconActivity size={16} stroke={1.9} />
            {lastTelemetry?.tokensPerSec ? (
              <span className="hidden md:inline tabular-nums">
                {lastTelemetry.tokensPerSec.toFixed(0)} t/s
              </span>
            ) : null}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            title={
              lightMode === 'dark'
                ? 'Switch to Warm Sand light theme'
                : 'Switch to Obsidian dark theme'
            }
            className="studio-pill flex h-10 w-10 items-center justify-center rounded-full text-[#161514] dark:text-[#E8F042] transition-all hover:scale-[1.04]"
          >
            {lightMode === 'dark' ? (
              <IconSun size={18} stroke={1.9} />
            ) : (
              <IconMoon size={18} stroke={1.9} />
            )}
          </button>

          <button
            type="button"
            onClick={() => dispatch({ field: 'isSettingsOpen', value: true })}
            aria-label="Open Studio Settings"
            title="Settings"
            className="studio-pill flex h-10 w-10 items-center justify-center rounded-full text-[#161514] dark:text-[#FAF7F2] transition-all hover:scale-[1.04]"
          >
            <IconSettings size={18} stroke={1.8} />
          </button>
        </div>
      </header>

      {/* Mobile Floating Bottom Navigation */}
      <nav
        aria-label="Mobile view switcher"
        className="sm:hidden fixed bottom-3 left-3 right-3 z-40 studio-pill flex items-center justify-around rounded-full p-1.5"
      >
        {NAV_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveView(tab.id)}
              className={`flex h-9 items-center gap-1.5 rounded-full px-3 text-[12px] transition-all ${
                isActive
                  ? 'studio-pill-active'
                  : 'text-[#5F5A54] dark:text-[#A69E94]'
              }`}
            >
              <Icon size={17} stroke={1.9} />
              {isActive && <span>{tab.label}</span>}
            </button>
          );
        })}
      </nav>
    </>
  );
};
