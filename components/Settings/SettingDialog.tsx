import { IconCheck, IconServer, IconSparkles, IconX } from '@tabler/icons-react';
import { FC, useContext, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'next-i18next';
import toast from 'react-hot-toast';

import { useCreateReducer } from '@/hooks/useCreateReducer';
import useApiService from '@/services/useApiService';
import { getSettings, saveSettings } from '@/utils/app/settings';
import { exportData } from '@/utils/app/importExport';
import { Settings } from '@/types/settings';
import HomeContext from '@/pages/api/home/home.context';

interface Props {
  open: boolean;
  onClose: () => void;
}

const CURRENCIES = ['PKR ', 'Rs. ', '$', '€', '£', '₹', 'AED ', '¥'];

export const SettingDialog: FC<Props> = ({ open, onClose }) => {
  const { t } = useTranslation('settings');
  const { getHealth } = useApiService();
  const {
    dispatch: homeDispatch,
    refetchModels,
    refetchHealth,
    loadDemoWorkspace,
  } = useContext(HomeContext);

  const { state, dispatch } = useCreateReducer<Settings>({
    initialState: getSettings(),
  });

  const [testingConn, setTestingConn] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      const latest = getSettings();
      const mem = localStorage.getItem('longTermMemory');
      (Object.keys(latest) as (keyof Settings)[]).forEach((k) => {
        dispatch({ field: k, value: latest[k] });
      });
      if (mem !== null && !latest.longTermMemory) {
        dispatch({ field: 'longTermMemory', value: mem });
      }
      setTestResult(null);
    }
  }, [open, dispatch]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const handleTestConnection = async () => {
    setTestingConn(true);
    setTestResult(null);
    try {
      const target =
        state.connectionMode === 'browser-local'
          ? state.browserLocalHost || 'http://127.0.0.1:11434'
          : state.ollamaHost || '';
      const health = await getHealth(target);
      if (health.ok) {
        setTestResult(`Connected • Ollama ${health.version || ''} (${health.host})`);
      } else {
        setTestResult(`Unreachable: ${health.error || 'Check Ollama service'}`);
      }
    } catch (e: any) {
      setTestResult(`Error: ${e?.message || 'Failed'}`);
    } finally {
      setTestingConn(false);
    }
  };

  const handleSave = () => {
    homeDispatch({ field: 'lightMode', value: state.theme });
    homeDispatch({ field: 'longTermMemory', value: state.longTermMemory || '' });
    if (state.longTermMemory !== undefined) {
      localStorage.setItem('longTermMemory', state.longTermMemory);
    }
    saveSettings(state);
    refetchHealth();
    refetchModels();
    toast.success('Settings saved');
    onClose();
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm px-4"
      onMouseDown={(e) => {
        if (modalRef.current && !modalRef.current.contains(e.target as Node)) {
          onClose();
        }
      }}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        className="liquid-glass-elevated w-full max-w-xl max-h-[85vh] overflow-y-auto rounded-3xl p-6 text-slate-900 dark:text-white animate-scale-in"
      >
        <div className="flex items-center justify-between pb-4 border-b border-black/10 dark:border-white/10">
          <div>
            <h2 className="text-lg font-semibold">{t('Settings') || 'Settings'}</h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Appearance, local AI engine, financial profile & demo presets
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-full p-1.5 text-slate-500 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <IconX size={18} />
          </button>
        </div>

        <div className="mt-5 space-y-5 text-sm">
          {/* Theme */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-2">
              Appearance
            </label>
            <div className="liquid-segment grid grid-cols-2 gap-1 text-xs font-medium">
              <button
                type="button"
                onClick={() => dispatch({ field: 'theme', value: 'dark' })}
                className={`rounded-full py-2 transition-all ${
                  state.theme === 'dark'
                    ? 'liquid-segment-active'
                    : 'text-[#5F5A54] dark:text-[#A69E94]'
                }`}
              >
                Obsidian &amp; Citron (Dark)
              </button>
              <button
                type="button"
                onClick={() => dispatch({ field: 'theme', value: 'light' })}
                className={`rounded-full py-2 transition-all ${
                  state.theme === 'light'
                    ? 'liquid-segment-active'
                    : 'text-[#5F5A54] dark:text-[#A69E94]'
                }`}
              >
                Warm Sand &amp; Ink (Light)
              </button>
            </div>
          </div>

          {/* Ollama Engine */}
          <div className="rounded-2xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.03] p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              <IconServer size={14} />
              <span>AI Engine Connection</span>
            </div>

            <div className="liquid-segment grid grid-cols-2 gap-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => dispatch({ field: 'connectionMode', value: 'server' })}
                className={`rounded-full py-2 transition-all ${
                  state.connectionMode !== 'browser-local'
                    ? 'liquid-segment-active'
                    : 'text-[#5F5A54] dark:text-[#A69E94]'
                }`}
              >
                Hosted / Cloud AI
              </button>
              <button
                type="button"
                onClick={() =>
                  dispatch({ field: 'connectionMode', value: 'browser-local' })
                }
                className={`rounded-full py-2 transition-all ${
                  state.connectionMode === 'browser-local'
                    ? 'liquid-segment-active'
                    : 'text-[#5F5A54] dark:text-[#A69E94]'
                }`}
              >
                My Device Local Ollama
              </button>
            </div>

            {state.connectionMode === 'browser-local' ? (
              <div>
                <label className="block text-xs text-[#5F5A54] dark:text-[#A69E94] mb-1">
                  Your Local Loopback Ollama URL (browser connects directly to your PC)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={state.browserLocalHost || 'http://127.0.0.1:11434'}
                    onChange={(e) =>
                      dispatch({ field: 'browserLocalHost', value: e.target.value })
                    }
                    placeholder="http://127.0.0.1:11434"
                    className="studio-card-subtle flex-1 rounded-2xl px-3.5 py-2 text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={handleTestConnection}
                    disabled={testingConn}
                    className="rounded-full bg-[#161514] text-[#FAF7F2] dark:bg-[#E8F042] dark:text-[#161514] px-4 py-2 text-xs font-bold shrink-0"
                  >
                    {testingConn ? 'Testing...' : 'Test'}
                  </button>
                </div>
                <p className="mt-1.5 text-[11px] text-[#5F5A54] dark:text-[#A69E94]">
                  Run Ollama on your device with{' '}
                  <code className="font-mono">OLLAMA_ORIGINS=&quot;*&quot; ollama serve</code>{' '}
                  to chat with your own local models from the live website.
                </p>
                {testResult && (
                  <div className="mt-1.5 text-xs font-semibold text-[#F48444]">
                    {testResult}
                  </div>
                )}
              </div>
            ) : (
              <div>
                <label className="block text-xs text-[#5F5A54] dark:text-[#A69E94] mb-1">
                  Ollama Host URL (leave blank for server default)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={state.ollamaHost || ''}
                    onChange={(e) =>
                      dispatch({ field: 'ollamaHost', value: e.target.value })
                    }
                    placeholder="http://127.0.0.1:11434"
                    className="studio-card-subtle flex-1 rounded-2xl px-3.5 py-2 text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={handleTestConnection}
                    disabled={testingConn}
                    className="rounded-full bg-[#161514] text-[#FAF7F2] dark:bg-[#E8F042] dark:text-[#161514] px-4 py-2 text-xs font-bold shrink-0"
                  >
                    {testingConn ? 'Testing...' : 'Test'}
                  </button>
                </div>
                <p className="mt-1.5 text-[11px] text-[#5F5A54] dark:text-[#A69E94]">
                  Cloud deployment uses server <code className="font-mono">OLLAMA_HOST</code> and{' '}
                  <code className="font-mono">OLLAMA_API_KEY</code>. Switch to{' '}
                  <strong>My Device Local Ollama</strong> above if you want your browser to use your own local models.
                </p>
                {testResult && (
                  <div className="mt-1.5 text-xs font-semibold text-[#F48444]">
                    {testResult}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Financial Profile */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">
                Currency
              </label>
              <select
                value={state.currency || 'PKR '}
                onChange={(e) =>
                  dispatch({ field: 'currency', value: e.target.value })
                }
                className="w-full rounded-2xl border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.05] px-3 py-2 text-xs"
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c} className="dark:bg-[#181A20]">
                    {c.trim()}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">
                Base Monthly Income
              </label>
              <input
                type="number"
                value={state.monthlyIncome ?? ''}
                onChange={(e) =>
                  dispatch({
                    field: 'monthlyIncome',
                    value: e.target.value ? parseFloat(e.target.value) : undefined,
                  })
                }
                placeholder="85000"
                className="w-full rounded-2xl border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.05] px-3 py-2 text-xs tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">
                Savings Goal (%)
              </label>
              <input
                type="number"
                min={0}
                max={95}
                value={state.savingsGoalPercent ?? 20}
                onChange={(e) =>
                  dispatch({
                    field: 'savingsGoalPercent',
                    value: e.target.value ? parseFloat(e.target.value) : 20,
                  })
                }
                className="w-full rounded-2xl border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.05] px-3 py-2 text-xs tabular-nums"
              />
            </div>
          </div>

          {/* Long Term Memory */}
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-zinc-300 mb-1">
              Long-Term Memory (injected privately into chat system prompts)
            </label>
            <textarea
              rows={3}
              value={state.longTermMemory || ''}
              onChange={(e) =>
                dispatch({ field: 'longTermMemory', value: e.target.value })
              }
              placeholder="Degree major, monthly budget goals, preferred tech stack, or context..."
              className="w-full resize-none rounded-2xl border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.05] p-3 text-xs font-mono"
            />
          </div>

          {/* Presentation & Demo Mode */}
          <div className="studio-card-coral rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold flex items-center gap-1.5">
                <IconSparkles size={14} />
                <span>College Presentation & Demo Mode</span>
              </div>
              <p className="mt-0.5 text-[11.5px] opacity-85">
                Load sample student finances, budgets, savings goals, and an indexed Operating Systems study note for live judging.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                loadDemoWorkspace();
                toast.success('Loaded College Demo Workspace');
                onClose();
              }}
              className="shrink-0 rounded-full bg-[#161514] text-[#FAF7F2] px-4 py-2 text-xs font-bold"
            >
              Load Demo Data
            </button>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between gap-3 pt-4 border-t border-black/10 dark:border-white/10">
          <button
            type="button"
            onClick={exportData}
            className="studio-card-subtle rounded-full px-4 py-2 text-xs font-semibold"
          >
            Export JSON Backup
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="studio-card-subtle rounded-full px-4 py-2 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#161514] text-[#FAF7F2] dark:bg-[#E8F042] dark:text-[#161514] px-5 py-2 text-xs font-bold"
            >
              <IconCheck size={15} />
              Save Changes
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
