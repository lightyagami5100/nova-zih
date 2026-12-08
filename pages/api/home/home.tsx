import { useCallback, useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';

import { GetServerSideProps } from 'next';
import { useTranslation } from 'next-i18next';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import dynamic from 'next/dynamic';
import Head from 'next/head';

import { useCreateReducer } from '@/hooks/useCreateReducer';
import { useHomeInitialization } from '@/hooks/useHomeInitialization';
import useErrorService from '@/services/errorService';
import useApiService from '@/services/useApiService';

import { DEFAULT_SYSTEM_PROMPT, DEFAULT_TEMPERATURE } from '@/utils/app/const';
import {
  saveConversation,
  saveConversations,
  updateConversation,
} from '@/utils/app/conversation';
import { saveFolders } from '@/utils/app/folders';
import { chunkDocument } from '@/utils/app/localRag';
import { savePrompts } from '@/utils/app/prompts';

import { Conversation } from '@/types/chat';
import { KeyValuePair } from '@/types/data';
import { CategoryBudget, SavingsGoal, Transaction } from '@/types/finance';
import { FolderInterface, FolderType } from '@/types/folder';
import { OllamaModelID, OllamaModels, fallbackModelID } from '@/types/ollama';
import { Prompt } from '@/types/prompt';
import { KnowledgeDocument } from '@/types/rag';

import { Chat } from '@/components/Chat/Chat';
import { TelemetryDrawer } from '@/components/Chat/TelemetryDrawer';
import { Chatbar } from '@/components/Chatbar/Chatbar';
import { KnowledgeView } from '@/components/Knowledge/KnowledgeView';
import { Navbar } from '@/components/Mobile/Navbar';
import { ModelsHub } from '@/components/Models/ModelsHub';
import { CommandPalette } from '@/components/Navigation/CommandPalette';
import { StudioTopBar } from '@/components/Navigation/StudioTopBar';
import { PromptsView } from '@/components/Prompts/PromptsView';
import { FinancialDashboard } from '@/components/Settings/FinancialDashboard';

import HomeContext from './home.context';
import { ActiveView, HomeInitialState, initialState } from './home.state';

import { v4 as uuidv4 } from 'uuid';

const SettingDialog = dynamic(
  () => import('@/components/Settings/SettingDialog').then((m) => m.SettingDialog),
  { ssr: false },
);

interface Props {
  defaultModelId: OllamaModelID;
}

const Home = ({ defaultModelId }: Props) => {
  const { t } = useTranslation('chat');
  const { getModels, getHealth } = useApiService();
  const { getModelsError } = useErrorService();

  const contextValue = useCreateReducer<HomeInitialState>({
    initialState,
  });

  const {
    state: {
      lightMode,
      folders,
      conversations,
      selectedConversation,
      prompts,
      activeView,
      isSettingsOpen,
    },
    dispatch,
  } = contextValue;

  const stopConversationRef = useRef<boolean>(false);

  useHomeInitialization(dispatch, defaultModelId);

  const {
    data: modelsData,
    error: modelsError,
    refetch: refetchModels,
  } = useQuery({
    queryKey: ['GetModels'],
    queryFn: () => getModels(),
    enabled: true,
    refetchOnMount: false,
  });

  const {
    data: healthData,
    refetch: refetchHealth,
  } = useQuery({
    queryKey: ['GetOllamaHealth'],
    queryFn: () => getHealth(),
    enabled: true,
    refetchInterval: 30000,
  });

  useEffect(() => {
    if (modelsData) dispatch({ field: 'models', value: modelsData });
  }, [modelsData, dispatch]);

  useEffect(() => {
    if (healthData) dispatch({ field: 'ollamaHealth', value: healthData });
  }, [healthData, dispatch]);

  useEffect(() => {
    dispatch({ field: 'modelError', value: getModelsError(modelsError) });
  }, [dispatch, modelsError, getModelsError]);

  useEffect(() => {
    if (defaultModelId) {
      dispatch({ field: 'defaultModelId', value: defaultModelId });
    }
  }, [defaultModelId, dispatch]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', lightMode === 'dark');
    }
  }, [lightMode]);

  const setActiveView = useCallback(
    (view: ActiveView) => {
      dispatch({ field: 'activeView', value: view });
      dispatch({ field: 'showDashboard', value: view === 'finance' });
    },
    [dispatch],
  );

  const handleSelectConversation = useCallback(
    (conversation: Conversation) => {
      dispatch({ field: 'selectedConversation', value: conversation });
      saveConversation(conversation);
    },
    [dispatch],
  );

  const handleCreateFolder = useCallback(
    (name: string, type: FolderType) => {
      const newFolder: FolderInterface = {
        id: uuidv4(),
        name,
        type,
      };
      const updatedFolders = [...folders, newFolder];
      dispatch({ field: 'folders', value: updatedFolders });
      saveFolders(updatedFolders);
    },
    [dispatch, folders],
  );

  const handleDeleteFolder = useCallback(
    (folderId: string) => {
      const updatedFolders = folders.filter((f) => f.id !== folderId);
      dispatch({ field: 'folders', value: updatedFolders });
      saveFolders(updatedFolders);

      const updatedConversations = conversations.map((c) =>
        c.folderId === folderId ? { ...c, folderId: null } : c,
      );
      dispatch({ field: 'conversations', value: updatedConversations });
      saveConversations(updatedConversations);

      const updatedPrompts: Prompt[] = prompts.map((p) =>
        p.folderId === folderId ? { ...p, folderId: null } : p,
      );
      dispatch({ field: 'prompts', value: updatedPrompts });
      savePrompts(updatedPrompts);
    },
    [conversations, dispatch, folders, prompts],
  );

  const handleUpdateFolder = useCallback(
    (folderId: string, name: string) => {
      const updatedFolders = folders.map((f) =>
        f.id === folderId ? { ...f, name } : f,
      );
      dispatch({ field: 'folders', value: updatedFolders });
      saveFolders(updatedFolders);
    },
    [dispatch, folders],
  );

  const handleNewConversation = useCallback(() => {
    const lastConversation = conversations[conversations.length - 1];
    const fallbackModel =
      lastConversation?.model ||
      OllamaModels[defaultModelId] || {
        id: defaultModelId,
        name: defaultModelId,
        modified_at: new Date(0).toISOString(),
        size: 0,
      };

    const newConversation: Conversation = {
      id: uuidv4(),
      name: t('New Conversation') || 'New Conversation',
      messages: [],
      model: fallbackModel,
      prompt: DEFAULT_SYSTEM_PROMPT,
      temperature: lastConversation?.temperature ?? DEFAULT_TEMPERATURE,
      folderId: null,
      updatedAt: Date.now(),
    };

    const updatedConversations = [...conversations, newConversation];
    dispatch({ field: 'selectedConversation', value: newConversation });
    dispatch({ field: 'conversations', value: updatedConversations });
    saveConversation(newConversation);
    saveConversations(updatedConversations);
    dispatch({ field: 'loading', value: false });
    setActiveView('chat');
  }, [conversations, defaultModelId, dispatch, setActiveView, t]);

  const handleUpdateConversation = useCallback(
    (conversation: Conversation, data: KeyValuePair) => {
      const updatedConversation = {
        ...conversation,
        [data.key]: data.value,
        updatedAt: Date.now(),
      };
      const { single, all } = updateConversation(
        updatedConversation,
        conversations,
      );
      dispatch({ field: 'selectedConversation', value: single });
      dispatch({ field: 'conversations', value: all });
    },
    [conversations, dispatch],
  );

  const loadDemoWorkspace = useCallback(() => {
    const month = new Date().toISOString().slice(0, 7);
    const demoTx: Transaction[] = [
      { id: 'demo-1', date: `${month}-01`, category: 'Scholarship', amount: 50000, type: 'income', description: 'Merit Grant & Stipend' },
      { id: 'demo-2', date: `${month}-02`, category: 'Rent', amount: 18000, type: 'expense', description: 'Student Housing' },
      { id: 'demo-3', date: `${month}-04`, category: 'Tuition & Study', amount: 4500, type: 'expense', description: 'Algorithms Textbook & Lab Kit' },
      { id: 'demo-4', date: `${month}-05`, category: 'Groceries', amount: 6800, type: 'expense', description: 'Weekly Groceries' },
      { id: 'demo-5', date: `${month}-06`, category: 'Freelance', amount: 24000, type: 'income', description: 'Campus Web Portal Freelance' },
      { id: 'demo-6', date: `${month}-07`, category: 'Dining', amount: 1650, type: 'expense', description: 'Campus Lunch & Chai' },
      { id: 'demo-7', date: `${month}-08`, category: 'Transport', amount: 2200, type: 'expense', description: 'Careem & Metro Commute' },
    ];
    const demoBudgets: CategoryBudget[] = [
      { category: 'Rent', limit: 20000 },
      { category: 'Groceries', limit: 12000 },
      { category: 'Dining', limit: 8000 },
      { category: 'Transport', limit: 5000 },
      { category: 'Tuition & Study', limit: 8000 },
    ];
    const demoGoals: SavingsGoal[] = [
      { id: 'demo-g1', name: 'Emergency Fund', target: 120000, saved: 55000 },
      { id: 'demo-g2', name: 'Graduation Capstone Hardware', target: 180000, saved: 85000 },
    ];

    try {
      const rawSettings = localStorage.getItem('settings');
      const parsedSettings = rawSettings ? JSON.parse(rawSettings) : {};
      localStorage.setItem(
        'settings',
        JSON.stringify({ ...parsedSettings, currency: 'PKR ' }),
      );
    } catch {
      // ignore storage errors
    }

    const studyText = [
      'Operating Systems & Local AI Architecture Notes:',
      '1. Virtual Memory & Paging: Operating systems map virtual pages to physical frames via page tables. To avoid costly memory lookups on every instruction, CPUs cache recent translations in the Translation Lookaside Buffer (TLB). When a process working set exceeds physical RAM, excessive page faults cause thrashing.',
      '2. Local-First Privacy (Zero-Trust Inference): Running quantized GGUF models via Ollama on 127.0.0.1 keeps sensitive financial transactions and personal documents entirely on-device with zero third-party telemetry.',
      '3. Hybrid BM25 Retrieval-Augmented Generation: Documents are split into overlapping chunks and scored using term-frequency and inverse-document-frequency (BM25) so relevant excerpts can be injected into a bounded context window without needing cloud vector databases.',
    ].join('\n\n');

    const docId = 'demo-os-ai-notes';
    const demoDoc: KnowledgeDocument = {
      id: docId,
      name: 'CS_Local_AI_and_OS_Notes.md',
      kind: 'markdown',
      size: studyText.length,
      createdAt: Date.now(),
      active: true,
      wordCount: studyText.split(/\s+/).length,
      chunks: chunkDocument(studyText, docId, 'CS_Local_AI_and_OS_Notes.md'),
    };

    dispatch({ field: 'financialData', value: demoTx });
    localStorage.setItem('financialData', JSON.stringify(demoTx));
    dispatch({ field: 'budgets', value: demoBudgets });
    localStorage.setItem('novaBudgets', JSON.stringify(demoBudgets));
    dispatch({ field: 'savingsGoals', value: demoGoals });
    localStorage.setItem('novaSavingsGoals', JSON.stringify(demoGoals));
    dispatch({ field: 'knowledgeDocs', value: [demoDoc] });
    localStorage.setItem('novaKnowledgeDocs', JSON.stringify([demoDoc]));
    dispatch({ field: 'ragEnabled', value: true });
    dispatch({ field: 'financeContextEnabled', value: true });
  }, [dispatch]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        dispatch({
          field: 'isCommandPaletteOpen',
          value: !contextValue.state.isCommandPaletteOpen,
        });
      } else if (
        (e.metaKey || e.ctrlKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === 'n'
      ) {
        e.preventDefault();
        handleNewConversation();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [contextValue.state.isCommandPaletteOpen, dispatch, handleNewConversation]);

  return (
    <HomeContext.Provider
      value={{
        ...contextValue,
        handleNewConversation,
        handleCreateFolder,
        handleDeleteFolder,
        handleUpdateFolder,
        handleSelectConversation,
        handleUpdateConversation,
        setActiveView,
        refetchModels,
        refetchHealth,
        loadDemoWorkspace,
      }}
    >
      <Head>
        <title>NOVA — Local AI, Study & Wealth Studio</title>
        <meta
          name="description"
          content="Local-first AI assistant, on-device RAG study studio, and conversational personal wealth intelligence powered by Ollama."
        />
        <meta
          name="viewport"
          content="height=device-height, width=device-width, initial-scale=1"
        />
        <link rel="icon" href="/favicon.png" />
      </Head>

      {selectedConversation && (
        <main
          className={`studio-canvas flex h-screen w-screen flex-col overflow-hidden text-sm ${lightMode}`}
        >
          <div className="fixed top-0 left-0 right-0 z-30 sm:hidden">
            <Navbar
              selectedConversation={selectedConversation}
              onNewConversation={handleNewConversation}
            />
          </div>

          <StudioTopBar />

          <div className="relative z-10 flex flex-1 min-h-0 w-full pt-[56px] pb-[66px] sm:pt-0 sm:pb-0 overflow-hidden">
            <Chatbar />

            <div className="flex flex-1 min-w-0 h-full overflow-hidden">
              {activeView === 'finance' && <FinancialDashboard />}
              {activeView === 'knowledge' && <KnowledgeView />}
              {activeView === 'models' && <ModelsHub />}
              {activeView === 'prompts' && <PromptsView />}
              {activeView === 'chat' && (
                <Chat stopConversationRef={stopConversationRef} />
              )}
            </div>
          </div>

          <TelemetryDrawer />
          <CommandPalette />
          <SettingDialog
            open={isSettingsOpen}
            onClose={() => dispatch({ field: 'isSettingsOpen', value: false })}
          />
        </main>
      )}
    </HomeContext.Provider>
  );
};

export default Home;

export const getServerSideProps: GetServerSideProps = async ({ locale }) => {
  const defaultModelId = process.env.DEFAULT_MODEL || fallbackModelID;

  return {
    props: {
      defaultModelId,
      ...(await serverSideTranslations(locale ?? 'en', ['common'])),
    },
  };
};
