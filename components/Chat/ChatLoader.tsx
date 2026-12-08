import { IconSparkles } from '@tabler/icons-react';
import { FC } from 'react';

interface Props {}

export const ChatLoader: FC<Props> = () => {
  return (
    <div className="mx-auto max-w-3xl px-4 py-2">
      <div className="liquid-glass inline-flex items-center gap-3 rounded-2xl px-4 py-3">
        <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-apple-blue/15 text-apple-blue">
          <IconSparkles size={15} className="animate-pulse" />
        </div>
        <div className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-zinc-300">
          <span>NOVA is thinking</span>
          <span className="flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-apple-blue animate-bounce [animation-delay:-0.2s]" />
            <span className="h-1.5 w-1.5 rounded-full bg-apple-blue animate-bounce [animation-delay:-0.1s]" />
            <span className="h-1.5 w-1.5 rounded-full bg-apple-blue animate-bounce" />
          </span>
        </div>
      </div>
    </div>
  );
};
