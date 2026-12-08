import { Conversation, Message } from './chat';
import { CategoryBudget, SavingsGoal, Transaction } from './finance';
import { FolderInterface } from './folder';
import { Prompt } from './prompt';
import { KnowledgeDocument } from './rag';
import { Settings } from './settings';

export type SupportedExportFormats =
  | ExportFormatV1
  | ExportFormatV2
  | ExportFormatV3
  | ExportFormatV4
  | ExportFormatV5;
export type LatestExportFormat = ExportFormatV5;

interface ConversationV1 {
  id: number;
  name: string;
  messages: Message[];
}

export type ExportFormatV1 = ConversationV1[];

interface ChatFolder {
  id: number;
  name: string;
}

export interface ExportFormatV2 {
  history: Conversation[] | null;
  folders: ChatFolder[] | null;
}

export interface ExportFormatV3 {
  version: 3;
  history: Conversation[];
  folders: FolderInterface[];
}

export interface ExportFormatV4 {
  version: 4;
  history: Conversation[];
  folders: FolderInterface[];
  prompts: Prompt[];
}

export interface ExportFormatV5 {
  version: 5;
  history: Conversation[];
  folders: FolderInterface[];
  prompts: Prompt[];
  financialData: Transaction[];
  settings: Settings;
  budgets?: CategoryBudget[];
  savingsGoals?: SavingsGoal[];
  knowledgeDocs?: KnowledgeDocument[];
}
