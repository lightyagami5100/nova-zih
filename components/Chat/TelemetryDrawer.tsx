import {
  IconActivityHeartbeat,
  IconArrowRight,
  IconShieldLock,
  IconX,
} from '@tabler/icons-react';
import { FC, useContext } from 'react';
import HomeContext from '@/pages/api/home/home.context';

export const TelemetryDrawer: FC = () => {
  const {
    state: { isTelemetryOpen, lastTelemetry, ollamaHealth },
    dispatch,
  } = useContext(HomeContext);

  if (!isTelemetryOpen) return null;

  const ctxPct = lastTelemetry
    ? Math.min(
        100,
        Math.round(
          (lastTelemetry.estimatedContextTokens / Math.max(lastTelemetry.numCtx, 1)) *
            100,
        ),
      )
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-end bg-black/35 backdrop-blur-xs p-3 sm:p-5 animate-fade-in"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          dispatch({ field: 'isTelemetryOpen', value: false });
        }
      }}
    >
      <div
        role="dialog"
        aria-label="Neural Telemetry & Privacy Inspector"
        className="liquid-glass-elevated h-full w-full max-w-sm overflow-y-auto rounded-3xl p-5 text-slate-900 dark:text-white flex flex-col justify-between gap-5 animate-scale-in"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-black/10 dark:border-white/10">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-2xl bg-apple-blue/15 text-apple-blue">
                <IconActivityHeartbeat size={18} />
              </span>
              <div>
                <h2 className="text-sm font-semibold">Neural Telemetry</h2>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                  Local Runtime & Pipeline Inspector
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => dispatch({ field: 'isTelemetryOpen', value: false })}
              aria-label="Close telemetry"
              className="rounded-full p-1.5 text-slate-500 hover:bg-black/5 dark:hover:bg-white/10"
            >
              <IconX size={16} />
            </button>
          </div>

          {/* Zero-Trust Privacy Card */}
          <div className="glass-tile-sage rounded-2xl p-3.5 text-xs">
            <div className="flex items-center gap-2 font-semibold text-emerald-900 dark:text-emerald-200 mb-1">
              <IconShieldLock size={15} />
              <span>Zero-Trust Local Execution</span>
            </div>
            <div className="text-[11px] text-emerald-900/80 dark:text-emerald-200/80 space-y-0.5">
              <div>External Cloud API Calls: 0</div>
              <div className="truncate font-mono">
                Endpoint: {lastTelemetry?.host || ollamaHealth?.host || 'http://127.0.0.1:11434'}
              </div>
              <div>Storage: Browser LocalStorage (On-Device)</div>
            </div>
          </div>

          {/* Last Turn Metrics */}
          {lastTelemetry ? (
            <>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-2">
                  Latest Inference Turn
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-2xl border border-black/5 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.04] p-3">
                    <div className="text-[10px] text-slate-500 dark:text-zinc-400">
                      TTFT (First Token)
                    </div>
                    <div className="mt-0.5 text-base font-semibold tabular-nums">
                      {lastTelemetry.ttftMs !== undefined
                        ? `${lastTelemetry.ttftMs} ms`
                        : '—'}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-black/5 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.04] p-3">
                    <div className="text-[10px] text-slate-500 dark:text-zinc-400">
                      Generation Speed
                    </div>
                    <div className="mt-0.5 text-base font-semibold tabular-nums">
                      {lastTelemetry.tokensPerSec !== undefined
                        ? `${lastTelemetry.tokensPerSec} tok/s`
                        : '—'}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-black/5 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.04] p-3">
                    <div className="text-[10px] text-slate-500 dark:text-zinc-400">
                      Tokens Generated
                    </div>
                    <div className="mt-0.5 text-base font-semibold tabular-nums">
                      {lastTelemetry.evalCount ?? '—'}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-black/5 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.04] p-3">
                    <div className="text-[10px] text-slate-500 dark:text-zinc-400">
                      Total Duration
                    </div>
                    <div className="mt-0.5 text-base font-semibold tabular-nums">
                      {lastTelemetry.durationMs !== undefined
                        ? `${(lastTelemetry.durationMs / 1000).toFixed(2)}s`
                        : '—'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Context Window Budget */}
              <div className="rounded-2xl border border-black/5 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.04] p-3.5 text-xs">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-medium">Context Window Usage</span>
                  <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-zinc-400">
                    ~{lastTelemetry.estimatedContextTokens.toLocaleString()} /{' '}
                    {lastTelemetry.numCtx.toLocaleString()} ({ctxPct}%)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-apple-blue transition-all"
                    style={{ width: `${ctxPct}%` }}
                  />
                </div>
              </div>

              {/* Pipeline Trace */}
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-2">
                  Orchestration Pipeline Trace
                </div>
                <div className="space-y-1.5 text-xs">
                  {[
                    `1. User Prompt (~${lastTelemetry.estimatedContextTokens} est. tok)`,
                    `2. Local BM25 RAG: ${lastTelemetry.ragChunksUsed} chunk(s) retrieved`,
                    `3. Wealth Ledger Context: ${
                      lastTelemetry.financeInjected ? 'Active' : 'Skipped'
                    }`,
                    `4. Local Inference: ${lastTelemetry.model}`,
                    `5. Dashboard Tool Actions: ${lastTelemetry.actionsExecuted} executed`,
                  ].map((step) => (
                    <div
                      key={step}
                      className="flex items-center gap-2 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] px-3 py-2 font-mono text-[11px]"
                    >
                      <IconArrowRight size={12} className="text-apple-blue shrink-0" />
                      <span className="truncate">{step}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-2xl border border-black/5 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.03] p-6 text-center text-xs text-slate-500 dark:text-zinc-400">
              Send a message in Chat Studio to inspect live TTFT, throughput, RAG retrieval, and action execution metrics.
            </div>
          )}
        </div>

        <div className="text-[11px] text-slate-400 dark:text-zinc-500 text-center pt-2 border-t border-black/5 dark:border-white/10">
          NOVA Local Architecture • Zero Telemetry Leakage
        </div>
      </div>
    </div>
  );
};

