import { useContext, useEffect } from 'react';
import { useTranslation } from 'next-i18next';
import { v4 as uuidv4 } from 'uuid';

import { useCreateReducer } from '@/hooks/useCreateReducer';
import { DEFAULT_SYSTEM_PROMPT, DEFAULT_TEMPERATURE } from '@/utils/app/const';
import { saveConversation, saveConversations } from '@/utils/app/conversation';
import { saveFolders } from '@/utils/app/folders';
import { exportData, importData } from '@/utils/app/importExport';

import { Conversation } from '@/types/chat';
import { LatestExportFormat, SupportedExportFormats } from '@/types/export';
import { OllamaModels } from '@/types/ollama';

import HomeContext from '@/pages/api/home/home.context';
import { ChatFolders } from './components/ChatFolders';
import { ChatbarSettings } from './components/ChatbarSettings';
import { Conversations } from './components/Conversations';

import Sidebar from '../Sidebar';
import ChatbarContext from './Chatbar.context';
import { ChatbarInitialState, initialState } from './Chatbar.state';

export const Chatbar = () => {
  const { t } = useTranslation('sidebar');

  const chatBarContextValue = useCreateReducer<ChatbarInitialState>({
    initialState,
  });

  const {
    state: {
      conversations,
      showChatbar,
      defaultModelId,
      folders,
      ollamaHealth,
    },
    dispatch: homeDispatch,
    handleCreateFolder,
    handleNewConversation,
    handleUpdateConversation,
  } = useContext(HomeContext);

  const {
    state: { searchTerm, filteredConversations },
    dispatch: chatDispatch,
  } = chatBarContextValue;

  const handleExportData = () => {
    exportData();
  };

  const handleImportConversations = (data: SupportedExportFormats) => {
    const { history, folders, prompts, financialData, settings }: LatestExportFormat =
      importData(data);
    homeDispatch({ field: 'conversations', value: history });
    if (history.length > 0) {
      homeDispatch({
        field: 'selectedConversation',
        value: history[history.length - 1],
      });
    }
    homeDispatch({ field: 'folders', value: folders });
    homeDispatch({ field: 'prompts', value: prompts });
    if (financialData) homeDispatch({ field: 'financialData', value: financialData });
    if (settings?.theme) homeDispatch({ field: 'lightMode', value: settings.theme });
    if (settings?.longTermMemory !== undefined) {
      homeDispatch({ field: 'longTermMemory', value: settings.longTermMemory });
    }
  };

  const handleClearConversations = () => {
    if (defaultModelId) {
      homeDispatch({
        field: 'selectedConversation',
        value: {
          id: uuidv4(),
          name: t('New Conversation') || 'New Conversation',
          messages: [],
          model: OllamaModels[defaultModelId] || {
            id: defaultModelId,
            name: defaultModelId,
            modified_at: new Date(0).toISOString(),
            size: 0,
          },
          prompt: DEFAULT_SYSTEM_PROMPT,
          temperature: DEFAULT_TEMPERATURE,
          folderId: null,
          updatedAt: Date.now(),
        },
      });
    }

    homeDispatch({ field: 'conversations', value: [] });
    localStorage.removeItem('conversationHistory');
    localStorage.removeItem('selectedConversation');

    const updatedFolders = folders.filter((f) => f.type !== 'chat');
    homeDispatch({ field: 'folders', value: updatedFolders });
    saveFolders(updatedFolders);
  };

  const handleDeleteConversation = (conversation: Conversation) => {
    const updatedConversations = conversations.filter(
      (c) => c.id !== conversation.id,
    );

    homeDispatch({ field: 'conversations', value: updatedConversations });
    chatDispatch({ field: 'searchTerm', value: '' });
    saveConversations(updatedConversations);

    if (updatedConversations.length > 0) {
      const next = updatedConversations[updatedConversations.length - 1];
      homeDispatch({ field: 'selectedConversation', value: next });
      saveConversation(next);
    } else if (defaultModelId) {
      homeDispatch({
        field: 'selectedConversation',
        value: {
          id: uuidv4(),
          name: t('New Conversation') || 'New Conversation',
          messages: [],
          model: OllamaModels[defaultModelId] || {
            id: defaultModelId,
            name: defaultModelId,
            modified_at: new Date(0).toISOString(),
            size: 0,
          },
          prompt: DEFAULT_SYSTEM_PROMPT,
          temperature: DEFAULT_TEMPERATURE,
          folderId: null,
          updatedAt: Date.now(),
        },
      });
      localStorage.removeItem('selectedConversation');
    }
  };

  const handleToggleChatbar = () => {
    homeDispatch({ field: 'showChatbar', value: !showChatbar });
    localStorage.setItem('showChatbar', JSON.stringify(!showChatbar));
  };

  const handleDrop = (e: any) => {
    if (e.dataTransfer) {
      const raw = e.dataTransfer.getData('conversation');
      if (!raw) return;
      const conversation = JSON.parse(raw);
      handleUpdateConversation(conversation, { key: 'folderId', value: null });
      chatDispatch({ field: 'searchTerm', value: '' });
      e.currentTarget.style.background = 'transparent';
    }
  };

  useEffect(() => {
    if (searchTerm) {
      chatDispatch({
        field: 'filteredConversations',
        value: conversations.filter((conversation) => {
          const searchable =
            conversation.name.toLowerCase() +
            ' ' +
            conversation.messages.map((message) => message.content).join(' ');
          return searchable.toLowerCase().includes(searchTerm.toLowerCase());
        }),
      });
    } else {
      chatDispatch({
        field: 'filteredConversations',
        value: conversations,
      });
    }
  }, [searchTerm, conversations, chatDispatch]);

  const headerSlot = (
    <div className="flex items-center justify-between px-1 pt-0.5 pb-1">
      <div className="flex items-center gap-2.5">
        <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-gradient-to-br from-apple-blue to-sky-400 text-xs font-bold text-white shadow-glass-sm">
          N
        </div>
        <div>
          <div className="text-sm font-semibold tracking-tight text-slate-900 dark:text-white leading-none">
            NOVA
          </div>
          <div className="text-[10px] font-medium text-slate-500 dark:text-zinc-400 mt-0.5">
            Local Neural Studio
          </div>
        </div>
      </div>

      <span
        className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-medium border ${
          ollamaHealth?.ok
            ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'
            : 'border-amber-500/25 bg-amber-500/10 text-amber-600 dark:text-amber-300'
        }`}
        title={ollamaHealth?.ok ? `Ollama ${ollamaHealth.version || ''}` : 'Ollama offline'}
      >
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            ollamaHealth?.ok ? 'bg-emerald-500' : 'bg-amber-400'
          }`}
        />
        {ollamaHealth?.ok ? 'Online' : 'Offline'}
      </span>
    </div>
  );

  return (
    <ChatbarContext.Provider
      value={{
        ...chatBarContextValue,
        handleDeleteConversation,
        handleClearConversations,
        handleImportConversations,
        handleExportData,
      }}
    >
      <Sidebar<Conversation>
        side={'left'}
        isOpen={showChatbar}
        addItemButtonTitle={t('New chat') || 'New chat'}
        headerSlot={headerSlot}
        itemComponent={<Conversations conversations={filteredConversations} />}
        folderComponent={<ChatFolders searchTerm={searchTerm} />}
        items={filteredConversations}
        searchTerm={searchTerm}
        handleSearchTerm={(term: string) =>
          chatDispatch({ field: 'searchTerm', value: term })
        }
        toggleOpen={handleToggleChatbar}
        handleCreateItem={handleNewConversation}
        handleCreateFolder={() => handleCreateFolder(t('New folder') || 'New folder', 'chat')}
        handleDrop={handleDrop}
        footerComponent={<ChatbarSettings />}
      />
    </ChatbarContext.Provider>
  );
};
