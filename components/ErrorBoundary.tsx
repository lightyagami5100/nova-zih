import React, { Component, ErrorInfo, ReactNode } from 'react';
import { IconAlertCircle, IconRefresh } from '@tabler/icons-react';

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="nova-canvas flex h-screen w-full flex-col items-center justify-center p-6">
          <div className="liquid-glass-elevated max-w-md w-full rounded-3xl p-8 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-500/15 text-red-400">
              <IconAlertCircle size={32} stroke={1.6} />
            </div>

            <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white mb-2">
              Something went wrong
            </h1>

            <p className="mb-5 text-sm text-slate-600 dark:text-zinc-400">
              NOVA encountered an unexpected rendering error. Your local conversations and ledger remain safely stored.
            </p>

            {this.state.error && (
              <div className="mb-6 max-h-28 overflow-auto rounded-2xl border border-black/10 dark:border-white/10 bg-black/5 dark:bg-black/30 p-3 text-left font-mono text-xs text-red-500 dark:text-red-300">
                {this.state.error.toString()}
              </div>
            )}

            <button
              className="inline-flex items-center justify-center gap-2 rounded-full bg-apple-blue hover:bg-apple-blueHover px-6 py-2.5 text-sm font-medium text-white shadow-glass-pill transition-all"
              onClick={() => window.location.reload()}
            >
              <IconRefresh size={16} />
              Reload NOVA
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
