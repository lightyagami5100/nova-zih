import {
  IconBook2,
  IconChartAreaLine,
  IconCpu,
  IconDatabase,
  IconMessageCircle,
  IconMoon,
  IconSearch,
  IconSettings,
  IconSun,
} from '@tabler/icons-react';
import { FC, useContext } from 'react';

import { saveSettings, getSettings } from '@/utils/app/settings';
import HomeContext from '@/pages/api/home/home.context';
import { ActiveView } from '@/pages/api/home/home.state';

export const FloatingRail: FC = () => {
  const {
    state: { activeView, lightMode, ollamaHealth, knowledgeDocs },
    dispatch,
    setActiveView,
  } = useContext(HomeContext);

  const toggleTheme = () => {
    const next = lightMode === 'dark' ? 'light' : 'dark';
    dispatch({ field: 'lightMode', value: next });
    const current = getSettings();
    saveSettings({ ...current, theme: next });
  };

  const activeDocsCount = knowledgeDocs.filter((d) => d.active).length;

  const navItems: {
    id: ActiveView;
    label: string;
    icon: React.ReactNode;
    badge?: 'online' | 'offline';
    count?: number;
  }[] = [
    {
      id: 'chat',
      label: 'Chat Studio',
      icon: <IconMessageCircle size={19} stroke={1.7} />,
    },
    {
      id: 'finance',
      label: 'Wealth & Cash Flow',
      icon: <IconChartAreaLine size={19} stroke={1.7} />,
    },
    {
      id: 'knowledge',
      label: 'Knowledge Base (RAG)',
      icon: <IconDatabase size={19} stroke={1.7} />,
      count: activeDocsCount,
    },
    {
      id: 'models',
      label: 'Models Hub',
      icon: <IconCpu size={19} stroke={1.7} />,
      badge: ollamaHealth?.ok ? 'online' : 'offline',
    },
    {
      id: 'prompts',
      label: 'Personas & Prompts',
      icon: <IconBook2 size={19} stroke={1.7} />,
    },
  ];

  return (
    <>
      {/* Desktop right-edge floating capsule rail */}
      <aside
        aria-label="Primary workspace navigation"
        className="hidden sm:flex flex-col items-center justify-center pr-3 pl-1 z-30 select-none"
      >
        <div className="liquid-glass-elevated flex flex-col items-center gap-1.5 rounded-full p-2">
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                title={item.label}
                aria-label={item.label}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex h-10 w-10 items-center justify-center rounded-full transition-all duration-200 ${
                  isActive
                    ? 'liquid-segment-active scale-[1.04]'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10'
                }`}
              >
                {item.icon}
                {item.badge && (
                  <span
                    className={`absolute top-1.5 right-1.5 h-2 w-2 rounded-full ring-2 ring-white/80 dark:ring-[#181A20] ${
                      item.badge === 'online' ? 'bg-emerald-500' : 'bg-amber-400'
                    }`}
                  />
                )}
                {item.count !== undefined && item.count > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-apple-blue px-1 text-[9px] font-bold text-white">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}

          <div className="my-1 h-px w-6 bg-black/10 dark:bg-white/10" />

          <button
            type="button"
            onClick={() => dispatch({ field: 'isCommandPaletteOpen', value: true })}
            title="Spotlight Search (⌘K)"
            aria-label="Spotlight Search"
            className="flex h-10 w-10 items-center justify-center rounded-full text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-all duration-200"
          >
            <IconSearch size={18} stroke={1.7} />
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            title={lightMode === 'dark' ? 'Switch to Daylight Glass' : 'Switch to Obsidian Glass'}
            aria-label="Toggle theme"
            className="flex h-10 w-10 items-center justify-center rounded-full text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-all duration-200"
          >
            {lightMode === 'dark' ? (
              <IconSun size={18} stroke={1.7} />
            ) : (
              <IconMoon size={18} stroke={1.7} />
            )}
          </button>

          <button
            type="button"
            onClick={() => dispatch({ field: 'isSettingsOpen', value: true })}
            title="Settings"
            aria-label="Open Settings"
            className="flex h-10 w-10 items-center justify-center rounded-full text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-all duration-200"
          >
            <IconSettings size={18} stroke={1.7} />
          </button>
        </div>
      </aside>

      {/* Mobile bottom floating capsule dock */}
      <nav
        aria-label="Mobile navigation"
        className="sm:hidden fixed bottom-3 left-1/2 -translate-x-1/2 z-40"
      >
        <div className="liquid-glass-elevated flex items-center gap-1 rounded-full px-2 py-1.5">
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                aria-label={item.label}
                className={`relative flex h-9 w-9 items-center justify-center rounded-full transition-all ${
                  isActive
                    ? 'liquid-segment-active'
                    : 'text-slate-600 dark:text-zinc-400'
                }`}
              >
                {item.icon}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => dispatch({ field: 'isSettingsOpen', value: true })}
            aria-label="Settings"
            className="flex h-9 w-9 items-center justify-center rounded-full text-slate-600 dark:text-zinc-400"
          >
            <IconSettings size={18} stroke={1.7} />
          </button>
        </div>
      </nav>
    </>
  );
};
