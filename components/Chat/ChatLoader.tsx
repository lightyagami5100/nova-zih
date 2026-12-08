import { IconSparkles } from '@tabler/icons-react';
import { FC } from 'react';

interface Props {}

export const ChatLoader: FC<Props> = () => {
  return (
    <div className="mx-auto max-w-[820px] px-4 sm:px-6 py-2">
      <div className="studio-card inline-flex items-center gap-3 rounded-2xl px-4 py-3">
        <div className="nova-orb flex h-7 w-7 items-center justify-center">
          <div className="nova-orb-inner flex items-center justify-center">
            <IconSparkles size={12} className="text-[#E8F042] animate-pulse" />
          </div>
        </div>
        <div className="flex items-center gap-2 text-[13px] font-semibold text-[#5F5A54] dark:text-[#A69E94]">
          <span>NOVA is thinking</span>
          <span className="flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-[#F48444] animate-bounce [animation-delay:-0.2s]" />
            <span className="h-1.5 w-1.5 rounded-full bg-[#E8F042] animate-bounce [animation-delay:-0.1s]" />
            <span className="h-1.5 w-1.5 rounded-full bg-[#6D28D9] animate-bounce" />
          </span>
        </div>
      </div>
    </div>
  );
};
