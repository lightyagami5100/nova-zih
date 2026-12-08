import React, { FC } from 'react';

interface Props {
  text: string;
  icon: React.ReactNode;
  onClick: () => void;
  active?: boolean;
}

export const SidebarButton: FC<Props> = ({ text, icon, onClick, active }) => {
  return (
    <button
      type="button"
      className={`flex w-full cursor-pointer select-none items-center gap-2.5 rounded-xl py-2 px-2.5 text-[13px] font-medium transition-all duration-150 ${
        active
          ? 'bg-apple-blue/15 text-apple-blue dark:text-sky-400'
          : 'text-slate-700 hover:bg-black/5 dark:text-zinc-300 dark:hover:bg-white/10'
      }`}
      onClick={onClick}
    >
      <span className="shrink-0 opacity-85">{icon}</span>
      <span className="truncate">{text}</span>
    </button>
  );
};
