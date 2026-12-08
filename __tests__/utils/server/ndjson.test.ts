import { describe, expect, it } from 'vitest';
import { parseNdjsonLines } from '@/utils/server/ndjson';

describe('parseNdjsonLines', () => {
  it('handles complete single and multi-line chunks', () => {
    const chunk =
      '{"message":{"content":"Hello"}}\n{"message":{"content":" world"}}\n';
    const { items, rest } = parseNdjsonLines('', chunk);
    expect(items).toHaveLength(2);
    expect(items[0].message.content).toBe('Hello');
    expect(items[1].message.content).toBe(' world');
    expect(rest).toBe('');
  });

  it('buffers split JSON lines across chunk boundaries without dropping tokens', () => {
    const chunk1 = '{"message":{"content":"Hel';
    const chunk2 = 'lo"}}\n{"message":{"thinking":"hmm"},"done":false}\n{"done":true,"eval_count":12}\n';

    const first = parseNdjsonLines('', chunk1);
    expect(first.items).toHaveLength(0);
    expect(first.rest).toBe('{"message":{"content":"Hel');

    const second = parseNdjsonLines(first.rest, chunk2);
    expect(second.items).toHaveLength(3);
    expect(second.items[0].message.content).toBe('Hello');
    expect(second.items[1].message.thinking).toBe('hmm');
    expect(second.items[2].done).toBe(true);
    expect(second.items[2].eval_count).toBe(12);
    expect(second.rest).toBe('');
  });
});

