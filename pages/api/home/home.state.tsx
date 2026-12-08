import { Conversation, Message } from '@/types/chat';
import { ErrorMessage } from '@/types/error';
import { CategoryBudget, SavingsGoal, Transaction } from '@/types/finance';
import { FolderInterface } from '@/types/folder';
import { OllamaHealth, OllamaModel, OllamaModelID } from '@/types/ollama';
import { Prompt } from '@/types/prompt';
import { KnowledgeDocument, TurnTelemetry } from '@/types/rag';

export type ActiveView = 'chat' | 'finance' | 'knowledge' | 'models' | 'prompts';

export interface HomeInitialState {
  loading: boolean;
  lightMode: 'light' | 'dark';
  messageIsStreaming: boolean;
  modelError: ErrorMessage | null;
  models: OllamaModel[];
  ollamaHealth: OllamaHealth | null;
  folders: FolderInterface[];
  conversations: Conversation[];
  selectedConversation: Conversation | undefined;
  currentMessage: Message | undefined;
  prompts: Prompt[];
  temperature: number;
  showChatbar: boolean;
  showPromptbar: boolean;
  currentFolder: FolderInterface | undefined;
  messageError: boolean;
  searchTerm: string;
  defaultModelId: OllamaModelID | undefined;
  financialData: Transaction[];
  budgets: CategoryBudget[];
  savingsGoals: SavingsGoal[];
  knowledgeDocs: KnowledgeDocument[];
  ragEnabled: boolean;
  lastTelemetry: TurnTelemetry | null;
  isTelemetryOpen: boolean;
  showDashboard: boolean;
  activeView: ActiveView;
  longTermMemory: string;
  financeContextEnabled: boolean;
  isCommandPaletteOpen: boolean;
  isSettingsOpen: boolean;
  composerDraft: string;
}

export const initialState: HomeInitialState = {
  loading: false,
  lightMode: 'dark',
  messageIsStreaming: false,
  modelError: null,
  models: [],
  ollamaHealth: null,
  folders: [],
  conversations: [],
  selectedConversation: undefined,
  currentMessage: undefined,
  prompts: [],
  temperature: 0.7,
  showPromptbar: false,
  showChatbar: true,
  currentFolder: undefined,
  messageError: false,
  searchTerm: '',
  defaultModelId: undefined,
  financialData: [],
  budgets: [],
  savingsGoals: [],
  knowledgeDocs: [],
  ragEnabled: true,
  lastTelemetry: null,
  isTelemetryOpen: false,
  showDashboard: false,
  activeView: 'chat',
  longTermMemory: '',
  financeContextEnabled: false,
  isCommandPaletteOpen: false,
  isSettingsOpen: false,
  composerDraft: '',
};
