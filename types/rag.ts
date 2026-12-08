export interface KnowledgeChunk {
  id: string;
  docId: string;
  docName: string;
  index: number;
  text: string;
  wordCount: number;
}

export interface KnowledgeDocument {
  id: string;
  name: string;
  kind: 'pdf' | 'markdown' | 'text' | 'note';
  size: number;
  createdAt: number;
  active: boolean;
  wordCount: number;
  chunks: KnowledgeChunk[];
}

export interface RagCitation {
  docId: string;
  docName: string;
  chunkIndex: number;
  excerpt: string;
  matchPercent: number;
}

export interface TurnTelemetry {
  timestamp: number;
  model: string;
  ttftMs?: number;
  durationMs?: number;
  tokensPerSec?: number;
  promptTokens?: number;
  evalCount?: number;
  numCtx: number;
  estimatedContextTokens: number;
  ragChunksUsed: number;
  financeInjected: boolean;
  actionsExecuted: number;
  host: string;
}

