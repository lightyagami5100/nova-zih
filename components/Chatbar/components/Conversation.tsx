import {
  IconCheck,
  IconMessage,
  IconPencil,
  IconPin,
  IconPinFilled,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import {
  DragEvent,
  KeyboardEvent,
  MouseEventHandler,
  useContext,
  useEffect,
  useState,
} from 'react';

import { Conversation } from '@/types/chat';

import HomeContext from '@/pages/api/home/home.context';
import SidebarActionButton from '@/components/Buttons/SidebarActionButton';
import ChatbarContext from '@/components/Chatbar/Chatbar.context';

interface Props {
  conversation: Conversation;
}

export const ConversationComponent = ({ conversation }: Props) => {
  const {
    state: { selectedConversation, messageIsStreaming },
    handleSelectConversation,
    handleUpdateConversation,
    setActiveView,
  } = useContext(HomeContext);

  const { handleDeleteConversation } = useContext(ChatbarContext);

  const [isDeleting, setIsDeleting] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState('');

  const isSelected = selectedConversation?.id === conversation.id;

  const handleEnterDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleRename(conversation);
    } else if (e.key === 'Escape') {
      setIsRenaming(false);
    }
  };

  const handleDragStart = (
    e: DragEvent<HTMLButtonElement>,
    conv: Conversation,
  ) => {
    if (e.dataTransfer) {
      e.dataTransfer.setData('conversation', JSON.stringify(conv));
    }
  };

  const handleRename = (conv: Conversation) => {
    if (renameValue.trim().length > 0) {
      handleUpdateConversation(conv, {
        key: 'name',
        value: renameValue.trim(),
      });
      setRenameValue('');
      setIsRenaming(false);
    }
  };

  const handleConfirm: MouseEventHandler<HTMLButtonElement> = (e) => {
    e.stopPropagation();
    if (isDeleting) {
      handleDeleteConversation(conversation);
    } else if (isRenaming) {
      handleRename(conversation);
    }
  };

  const handleCancel: MouseEventHandler<HTMLButtonElement> = (e) => {
    e.stopPropagation();
    setIsDeleting(false);
    setIsRenaming(false);
  };

  const togglePin: MouseEventHandler<HTMLButtonElement> = (e) => {
    e.stopPropagation();
    handleUpdateConversation(conversation, {
      key: 'pinned',
      value: !conversation.pinned,
    });
  };

  useEffect(() => {
    if (isRenaming) setIsDeleting(false);
    else if (isDeleting) setIsRenaming(false);
  }, [isRenaming, isDeleting]);

  return (
    <div className="group relative flex items-center">
      {isRenaming ? (
        <div className="flex w-full items-center gap-2.5 rounded-2xl studio-card-subtle border-[#F48444]/50 p-3 pr-14">
          <IconMessage size={16} className="shrink-0 text-[#F48444]" />
          <input
            className="flex-1 min-w-0 bg-transparent text-left text-[13.5px] font-medium outline-none"
            type="text"
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            onKeyDown={handleEnterDown}
            autoFocus
          />
        </div>
      ) : (
        <button
          type="button"
          className={`flex w-full cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-all duration-150 ${
            isSelected
              ? 'studio-pill-active'
              : 'hover:bg-black/[0.05] dark:hover:bg-white/[0.06]'
          }`}
          onClick={() => {
            handleSelectConversation(conversation);
            setActiveView('chat');
          }}
          disabled={messageIsStreaming}
          draggable="true"
          onDragStart={(e) => handleDragStart(e, conversation)}
        >
          <span
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors ${
              isSelected
                ? 'bg-white/15 dark:bg-black/15 text-current'
                : 'bg-black/[0.06] dark:bg-white/10 text-[#5F5A54] dark:text-[#A69E94]'
            }`}
          >
            {conversation.pinned ? (
              <IconPinFilled size={15} />
            ) : (
              <IconMessage size={15} stroke={1.8} />
            )}
          </span>

          <div className="min-w-0 flex-1 pr-14">
            <div className="truncate text-[13.5px] font-semibold leading-snug">
              {conversation.name}
            </div>
            <div
              className={`mt-0.5 flex items-center gap-1.5 text-[11.5px] truncate ${
                isSelected
                  ? 'opacity-75'
                  : 'text-[#5F5A54] dark:text-[#A69E94]'
              }`}
            >
              <span className="truncate">{conversation.model?.name || 'Local'}</span>
              {conversation.messages?.length > 0 && (
                <>
                  <span>•</span>
                  <span className="tabular-nums">{conversation.messages.length}</span>
                </>
              )}
            </div>
          </div>
        </button>
      )}

      {(isDeleting || isRenaming) ? (
        <div className="absolute right-1.5 z-10 flex items-center gap-0.5">
          <SidebarActionButton handleClick={handleConfirm}>
            <IconCheck size={15} stroke={2} />
          </SidebarActionButton>
          <SidebarActionButton handleClick={handleCancel}>
            <IconX size={15} stroke={2} />
          </SidebarActionButton>
        </div>
      ) : (
        <div
          className={`absolute right-1.5 z-10 flex items-center gap-0.5 transition-opacity ${
            isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
        >
          <button
            type="button"
            onClick={togglePin}
            title={conversation.pinned ? 'Unpin' : 'Pin conversation'}
            className="p-1 rounded-lg text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10"
          >
            {conversation.pinned ? <IconPinFilled size={14} /> : <IconPin size={14} />}
          </button>
          <SidebarActionButton
            handleClick={(e) => {
              e.stopPropagation();
              setIsRenaming(true);
              setRenameValue(conversation.name);
            }}
          >
            <IconPencil size={14} stroke={1.7} />
          </SidebarActionButton>
          <SidebarActionButton
            handleClick={(e) => {
              e.stopPropagation();
              setIsDeleting(true);
            }}
          >
            <IconTrash size={14} stroke={1.7} />
          </SidebarActionButton>
        </div>
      )}
    </div>
  );
};
