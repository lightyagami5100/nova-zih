import {
  IconBrain,
  IconCheck,
  IconCpu,
  IconDownload,
  IconEye,
  IconInfoCircle,
  IconMessageCircle,
  IconRefresh,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { FC, useContext, useRef, useState } from 'react';
import toast from 'react-hot-toast';

import HomeContext from '@/pages/api/home/home.context';
import useApiService, { PullProgressEvent } from '@/services/useApiService';
import { OllamaModel, OllamaModelDetail } from '@/types/ollama';

const RECOMMENDED_MODELS = [
  {
    name: 'gemma3:4b',
    label: 'Gemma 3 4B',
    badge: 'Fast + Vision',
    desc: 'Balanced multimodal model for everyday reasoning and image analysis.',
  },
  {
    name: 'llama3.2:3b',
    label: 'Llama 3.2 3B',
    badge: 'Lightweight',
    desc: 'Crisp, ultra-fast local responses on modest laptops.',
  },
  {
    name: 'qwen3:8b',
    label: 'Qwen 3 8B',
    badge: 'Reasoning',
    desc: 'Strong coding, math, and structured thinking traces.',
  },
  {
    name: 'deepseek-r1:8b',
    label: 'DeepSeek R1 8B',
    badge: 'Deep Thinking',
    desc: 'Dedicated chain-of-thought reasoning with collapsible traces.',
  },
  {
    name: 'mistral:latest',
    label: 'Mistral 7B',
    badge: 'Classic',
    desc: 'Reliable general-purpose model with strong instruction following.',
  },
  {
    name: 'llava:7b',
    label: 'LLaVA 7B',
    badge: 'Vision',
    desc: 'Specialized visual understanding for screenshots and photos.',
  },
];

function formatBytes(bytes: number): string {
  if (!bytes) return '0 MB';
  const gb = bytes / 1e9;
  if (gb >= 1) return `${gb.toFixed(2)} GB`;
  return `${(bytes / 1e6).toFixed(0)} MB`;
}

export const ModelsHub: FC = () => {
  const {
    state: { models, ollamaHealth, selectedConversation },
    handleUpdateConversation,
    setActiveView,
    refetchModels,
    refetchHealth,
  } = useContext(HomeContext);

  const { pullModelStream, deleteModel, getModelDetails } = useApiService();

  const [pullName, setPullName] = useState('');
  const [pullingModel, setPullingModel] = useState<string | null>(null);
  const [pullProgress, setPullProgress] = useState<PullProgressEvent | null>(null);
  const [confirmDeleteName, setConfirmDeleteName] = useState<string | null>(null);
  const [inspectModel, setInspectModel] = useState<string | null>(null);
  const [modelDetail, setModelDetail] = useState<OllamaModelDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  const handlePull = async (targetName: string) => {
    const clean = targetName.trim();
    if (!clean) {
      toast.error('Enter an Ollama model tag (e.g. gemma3:4b)');
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setPullingModel(clean);
    setPullProgress({ status: 'Connecting to registry...' });

    try {
      await pullModelStream(
        clean,
        (ev) => setPullProgress(ev),
        controller.signal,
      );
      toast.success(`Installed ${clean}`);
      setPullName('');
      await Promise.all([refetchModels(), refetchHealth()]);
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        toast.error(err?.message || `Failed to pull ${clean}`);
      }
    } finally {
      setPullingModel(null);
      setPullProgress(null);
      abortRef.current = null;
    }
  };

  const handleDelete = async (name: string) => {
    try {
      await deleteModel(name);
      toast.success(`Removed ${name}`);
      setConfirmDeleteName(null);
      await Promise.all([refetchModels(), refetchHealth()]);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete model');
    }
  };

  const handleInspect = async (name: string) => {
    setInspectModel(name);
    setModelDetail(null);
    setLoadingDetail(true);
    try {
      const details = await getModelDetails(name);
      setModelDetail(details);
    } catch {
      toast.error('Could not load model details');
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleChatWithModel = (model: OllamaModel) => {
    if (selectedConversation) {
      handleUpdateConversation(selectedConversation, {
        key: 'model',
        value: model,
      });
    }
    setActiveView('chat');
  };

  const pct =
    pullProgress?.total && pullProgress?.completed
      ? Math.min(100, Math.round((pullProgress.completed / pullProgress.total) * 100))
      : null;

  return (
    <div className="flex-1 h-full overflow-y-auto px-4 sm:px-6 py-4 sm:py-6 pb-24 sm:pb-8">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              Local Inference Engine
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
              Models Hub
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`liquid-pill inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium ${
                ollamaHealth?.ok
                  ? 'text-emerald-600 dark:text-emerald-300'
                  : 'text-amber-600 dark:text-amber-300'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  ollamaHealth?.ok ? 'bg-emerald-500' : 'bg-amber-400'
                }`}
              />
              {ollamaHealth?.ok
                ? `Ollama ${ollamaHealth.version || ''} • ${ollamaHealth.host}`
                : `Offline (${ollamaHealth?.host || 'http://127.0.0.1:11434'})`}
            </span>

            <button
              type="button"
              onClick={() => {
                refetchHealth();
                refetchModels();
              }}
              className="liquid-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-zinc-200"
            >
              <IconRefresh size={14} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Pull / Install Model Card */}
        <div className="liquid-glass rounded-3xl p-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Install Local Model
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
                Pull any GGUF model from the Ollama library directly onto this machine.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handlePull(pullName);
              }}
              className="flex items-center gap-2 w-full md:w-auto"
            >
              <input
                type="text"
                value={pullName}
                onChange={(e) => setPullName(e.target.value)}
                placeholder="e.g. gemma3:4b or qwen3:8b"
                disabled={Boolean(pullingModel)}
                className="flex-1 md:w-64 rounded-full border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.05] px-4 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400"
              />
              {pullingModel ? (
                <button
                  type="button"
                  onClick={() => abortRef.current?.abort()}
                  className="rounded-full bg-rose-500 px-4 py-2 text-xs font-medium text-white"
                >
                  Cancel
                </button>
              ) : (
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-full bg-apple-blue hover:bg-apple-blueHover px-4 py-2 text-xs font-medium text-white shadow-glass-sm"
                >
                  <IconDownload size={14} />
                  <span>Pull Model</span>
                </button>
              )}
            </form>
          </div>

          {pullingModel && (
            <div className="mt-4 rounded-2xl border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.04] p-3.5">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-medium text-slate-800 dark:text-zinc-200">
                  Pulling {pullingModel}: {pullProgress?.status || 'Starting...'}
                </span>
                {pct !== null && (
                  <span className="font-mono tabular-nums text-apple-blue font-semibold">
                    {pct}%
                  </span>
                )}
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                <div
                  className="h-full rounded-full bg-apple-blue transition-all duration-200"
                  style={{ width: `${pct ?? 18}%` }}
                />
              </div>
            </div>
          )}

          {/* Curated Quick Install Chips */}
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {RECOMMENDED_MODELS.map((rec) => {
              const installed = models.some((m) => m.name === rec.name);
              return (
                <div
                  key={rec.name}
                  className="liquid-glass-subtle rounded-2xl p-3 flex flex-col justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white">
                        {rec.label}
                      </span>
                      <span className="rounded-full bg-black/5 dark:bg-white/10 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:text-zinc-300">
                        {rec.badge}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed">
                      {rec.desc}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="font-mono text-[10px] text-slate-400 dark:text-zinc-500">
                      {rec.name}
                    </span>
                    {installed ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                        <IconCheck size={13} />
                        Installed
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={Boolean(pullingModel)}
                        onClick={() => handlePull(rec.name)}
                        className="inline-flex items-center gap-1 rounded-full bg-black/5 dark:bg-white/10 hover:bg-apple-blue hover:text-white px-2.5 py-1 text-[11px] font-medium transition-colors"
                      >
                        <IconDownload size={12} />
                        Install
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Installed Local Models */}
        <div>
          <div className="flex items-center justify-between mb-3 px-1">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Installed Models ({models.length})
            </h2>
            {ollamaHealth?.runningModels && ollamaHealth.runningModels.length > 0 && (
              <span className="text-xs text-emerald-600 dark:text-emerald-400">
                {ollamaHealth.runningModels.length} loaded in VRAM
              </span>
            )}
          </div>

          {models.length === 0 ? (
            <div className="liquid-glass rounded-3xl p-10 text-center">
              <IconCpu
                size={34}
                stroke={1.5}
                className="mx-auto mb-3 text-slate-400 dark:text-zinc-500"
              />
              <div className="text-sm font-medium text-slate-800 dark:text-zinc-200">
                No local models found
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400 max-w-md mx-auto">
                Start Ollama (`ollama serve`) and install a recommended model above, or configure a remote Ollama host in Settings.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {models.map((model) => (
                <div
                  key={model.name}
                  className="liquid-glass rounded-3xl p-4 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`h-2 w-2 rounded-full shrink-0 ${
                              model.isRunning
                                ? 'bg-emerald-500 animate-pulse'
                                : 'bg-slate-400/50'
                            }`}
                          />
                          <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {model.name}
                          </h3>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-zinc-400">
                          {model.details?.family && (
                            <span className="capitalize">{model.details.family}</span>
                          )}
                          {model.details?.parameter_size && (
                            <span>• {model.details.parameter_size}</span>
                          )}
                          {model.details?.quantization_level && (
                            <span>• {model.details.quantization_level}</span>
                          )}
                        </div>
                      </div>

                      <span className="rounded-full bg-black/5 dark:bg-white/10 px-2.5 py-0.5 text-[11px] font-mono tabular-nums text-slate-700 dark:text-zinc-300 shrink-0">
                        {formatBytes(model.size)}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {model.isRunning && (
                        <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-300">
                          Loaded in VRAM
                        </span>
                      )}
                      {model.supportsVision && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-medium text-sky-600 dark:text-sky-300">
                          <IconEye size={11} />
                          Vision
                        </span>
                      )}
                      {model.supportsReasoning && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300">
                          <IconBrain size={11} />
                          Reasoning
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/5 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => handleChatWithModel(model)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-apple-blue hover:bg-apple-blueHover px-3.5 py-1.5 text-xs font-medium text-white transition-colors"
                    >
                      <IconMessageCircle size={13} />
                      <span>Use in Chat</span>
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleInspect(model.name)}
                        title="Inspect model details"
                        className="rounded-full p-1.5 text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10"
                      >
                        <IconInfoCircle size={16} />
                      </button>

                      {confirmDeleteName === model.name ? (
                        <button
                          type="button"
                          onClick={() => handleDelete(model.name)}
                          onMouseLeave={() => setConfirmDeleteName(null)}
                          className="rounded-full bg-rose-500 px-2.5 py-1 text-[11px] font-medium text-white"
                        >
                          Delete
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteName(model.name)}
                          title="Delete model"
                          className="rounded-full p-1.5 text-slate-500 hover:text-rose-500 dark:text-zinc-400 dark:hover:text-rose-400 hover:bg-rose-500/10"
                        >
                          <IconTrash size={15} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Inspect Model Modal */}
      {inspectModel && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm px-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setInspectModel(null);
          }}
        >
          <div className="liquid-glass-elevated w-full max-w-2xl max-h-[80vh] overflow-y-auto rounded-3xl p-6 text-slate-900 dark:text-white animate-scale-in">
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="text-xs text-slate-500 dark:text-zinc-400">
                  Model Manifest & Parameters
                </div>
                <h3 className="text-lg font-semibold">{inspectModel}</h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectModel(null)}
                className="rounded-full p-1.5 hover:bg-black/5 dark:hover:bg-white/10"
              >
                <IconX size={18} />
              </button>
            </div>

            {loadingDetail ? (
              <div className="py-12 text-center text-sm text-slate-500 dark:text-zinc-400">
                Loading model details...
              </div>
            ) : modelDetail ? (
              <div className="space-y-4 text-xs">
                {modelDetail.parameters && (
                  <div>
                    <div className="font-semibold mb-1 text-slate-600 dark:text-zinc-300">
                      Parameters
                    </div>
                    <pre className="rounded-2xl bg-black/5 dark:bg-black/40 p-3 overflow-x-auto font-mono">
                      {modelDetail.parameters}
                    </pre>
                  </div>
                )}
                {modelDetail.system && (
                  <div>
                    <div className="font-semibold mb-1 text-slate-600 dark:text-zinc-300">
                      Default System Prompt
                    </div>
                    <pre className="rounded-2xl bg-black/5 dark:bg-black/40 p-3 overflow-x-auto whitespace-pre-wrap font-mono">
                      {modelDetail.system}
                    </pre>
                  </div>
                )}
                {modelDetail.template && (
                  <div>
                    <div className="font-semibold mb-1 text-slate-600 dark:text-zinc-300">
                      Chat Template
                    </div>
                    <pre className="rounded-2xl bg-black/5 dark:bg-black/40 p-3 overflow-x-auto whitespace-pre-wrap font-mono max-h-48">
                      {modelDetail.template}
                    </pre>
                  </div>
                )}
              </div>
            ) : (
              <div className="py-8 text-center text-sm text-slate-500">
                No details available.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

