import { describe, expect, it } from 'vitest';
import {
  buildRagContextBlock,
  chunkDocument,
  retrieveRelevantChunks,
} from '@/utils/app/localRag';
import { KnowledgeDocument } from '@/types/rag';

describe('localRag BM25 engine', () => {
  it('chunks documents with overlapping windows', () => {
    const longText = Array.from({ length: 40 }, (_, i) =>
      `Sentence number ${i + 1} explains operating systems virtual memory paging and TLB caches.`,
    ).join(' ');

    const chunks = chunkDocument(longText, 'doc-1', 'OS_Notes.md', 300, 60);
    expect(chunks.length).toBeGreaterThan(2);
    expect(chunks[0].index).toBe(1);
    expect(chunks[1].index).toBe(2);
    expect(chunks[0].docName).toBe('OS_Notes.md');
  });

  it('retrieves relevant active chunks via BM25 and ignores inactive docs', () => {
    const doc1: KnowledgeDocument = {
      id: 'd1',
      name: 'OS_Lecture.md',
      kind: 'markdown',
      size: 200,
      createdAt: 1,
      active: true,
      wordCount: 30,
      chunks: chunkDocument(
        'Virtual memory uses page tables and a Translation Lookaside Buffer (TLB) to translate virtual addresses to physical frames. Thrashing occurs when working set exceeds physical RAM.',
        'd1',
        'OS_Lecture.md',
      ),
    };

    const doc2: KnowledgeDocument = {
      id: 'd2',
      name: 'Cooking.txt',
      kind: 'text',
      size: 120,
      createdAt: 2,
      active: true,
      wordCount: 15,
      chunks: chunkDocument(
        'Boil pasta for eight minutes with olive oil and roasted garlic.',
        'd2',
        'Cooking.txt',
      ),
    };

    const doc3: KnowledgeDocument = {
      id: 'd3',
      name: 'Archived_TLB.txt',
      kind: 'text',
      size: 120,
      createdAt: 3,
      active: false,
      wordCount: 15,
      chunks: chunkDocument('TLB cache hit latency.', 'd3', 'Archived_TLB.txt'),
    };

    const results = retrieveRelevantChunks('How does TLB prevent thrashing?', [
      doc1,
      doc2,
      doc3,
    ]);

    expect(results).toHaveLength(1);
    expect(results[0].docName).toBe('OS_Lecture.md');
    expect(results[0].matchPercent).toBeGreaterThan(50);

    const ctx = buildRagContextBlock(results);
    expect(ctx).toContain('[Source: OS_Lecture.md');
  });
});

