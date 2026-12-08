import { IconMenu2, IconPlus } from '@tabler/icons-react';
import { FC, useContext } from 'react';

import { Conversation } from '@/types/chat';
import HomeContext from '@/pages/api/home/home.context';

interface Props {
  selectedConversation: Conversation;
  onNewConversation: () => void;
}

export const Navbar: FC<Props> = ({
  selectedConversation,
  onNewConversation,
}) => {
  const {
    state: { showChatbar, activeView },
    dispatch,
  } = useContext(HomeContext);

  const viewTitle =
    activeView === 'finance'
      ? 'Wealth & Cash Flow'
      : activeView === 'models'
      ? 'Models Hub'
      : activeView === 'prompts'
      ? 'Personas & Prompts'
      : selectedConversation.name;

  return (
    <nav className="liquid-glass flex w-full items-center justify-between px-4 py-2.5 text-slate-900 dark:text-white">
      <button
        type="button"
        aria-label="Toggle conversations drawer"
        onClick={() => dispatch({ field: 'showChatbar', value: !showChatbar })}
        className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-black/5 dark:hover:bg-white/10"
      >
        <IconMenu2 size={18} stroke={1.8} />
      </button>

      <div className="max-w-[200px] truncate text-sm font-semibold tracking-tight">
        {viewTitle}
      </div>

      <button
        type="button"
        aria-label="New conversation"
        onClick={onNewConversation}
        className="flex h-8 w-8 items-center justify-center rounded-full bg-apple-blue text-white"
      >
        <IconPlus size={16} stroke={2} />
      </button>
    </nav>
  );
};
