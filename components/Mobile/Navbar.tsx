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
      : activeView === 'knowledge'
      ? 'Study Studio'
      : activeView === 'models'
      ? 'Models Hub'
      : activeView === 'prompts'
      ? 'Personas & Prompts'
      : selectedConversation.name;

  return (
    <nav className="studio-card flex w-full items-center justify-between px-4 py-2.5">
      <button
        type="button"
        aria-label="Toggle conversations drawer"
        onClick={() => dispatch({ field: 'showChatbar', value: !showChatbar })}
        className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-black/5 dark:hover:bg-white/10"
      >
        <IconMenu2 size={18} stroke={1.9} />
      </button>

      <div className="max-w-[200px] truncate text-[14px] font-bold tracking-tight">
        {viewTitle}
      </div>

      <button
        type="button"
        aria-label="New conversation"
        onClick={onNewConversation}
        className="flex h-9 w-9 items-center justify-center rounded-full bg-[#161514] text-[#FAF7F2] dark:bg-[#E8F042] dark:text-[#161514]"
      >
        <IconPlus size={16} stroke={2.2} />
      </button>
    </nav>
  );
};
