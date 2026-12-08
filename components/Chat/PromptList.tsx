import { FC, MutableRefObject } from 'react';
import { Prompt } from '@/types/prompt';

interface Props {
  prompts: Prompt[];
  activePromptIndex: number;
  onSelect: () => void;
  onMouseOver: (index: number) => void;
  promptListRef: MutableRefObject<HTMLUListElement | null>;
}

export const PromptList: FC<Props> = ({
  prompts,
  activePromptIndex,
  onSelect,
  onMouseOver,
  promptListRef,
}) => {
  return (
    <ul
      ref={promptListRef}
      className="liquid-glass-elevated z-20 max-h-56 w-full overflow-y-auto rounded-2xl p-1.5 animate-slide-up"
    >
      {prompts.map((prompt, index) => (
        <li
          key={prompt.id}
          className={`cursor-pointer rounded-xl px-3 py-2 text-sm transition-colors ${
            index === activePromptIndex
              ? 'bg-apple-blue text-white'
              : 'text-slate-800 dark:text-zinc-200 hover:bg-black/5 dark:hover:bg-white/10'
          }`}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onSelect();
          }}
          onMouseEnter={() => onMouseOver(index)}
        >
          <div className="font-medium leading-tight">{prompt.name}</div>
          {prompt.description && (
            <div
              className={`mt-0.5 truncate text-xs ${
                index === activePromptIndex
                  ? 'text-white/80'
                  : 'text-slate-500 dark:text-zinc-400'
              }`}
            >
              {prompt.description}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
};
