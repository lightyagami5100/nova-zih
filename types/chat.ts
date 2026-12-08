import { ExecutedFinanceAction } from './finance';
import { OllamaModel } from './ollama';
import { RagCitation } from './rag';

export interface MessageStats {
  evalCount?: number;
  promptTokens?: number;
  tokensPerSec?: number;
  durationMs?: number;
}

export interface MessageFileAttachment {
  name: string;
  size: number;
  type: string;
  metadata?: {
    pages?: number;
    title?: string;
    author?: string;
    contentText?: string;
    preview?: string;
    kind?: 'pdf' | 'text' | 'markdown' | 'image' | 'other';
  };
}

export interface Message {
  id?: string;
  role: Role;
  content: string;
  timestamp?: number;
  model?: string;
  thinking?: string;
  images?: string[];
  rating?: 'up' | 'down' | null;
  stats?: MessageStats;
  file?: MessageFileAttachment;
  executedActions?: ExecutedFinanceAction[];
  citations?: RagCitation[];
}

export type Role = 'assistant' | 'user';

export interface GenerationOptions {
  temperature: number;
  top_p?: number;
  top_k?: number;
  repeat_penalty?: number;
  num_ctx?: number;
  num_predict?: number;
  seed?: number;
}

export interface ChatApiMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
  images?: string[];
}

export interface ChatBody {
  model: string;
  system: string;
  messages?: ChatApiMessage[];
  prompt?: string;
  images?: string[];
  options?: GenerationOptions;
  ollamaHost?: string;
}

export interface Conversation {
  id: string;
  name: string;
  messages: Message[];
  model: OllamaModel;
  prompt: string;
  temperature: number;
  folderId: string | null;
  options?: Partial<GenerationOptions>;
  pinned?: boolean;
  updatedAt?: number;
}
